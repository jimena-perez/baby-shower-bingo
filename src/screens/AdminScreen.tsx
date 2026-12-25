import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useLiveGame } from '../hooks/useLiveGame'
import { useOnlinePlayers } from '../hooks/usePresence'
import { AdminError, adminApi, loadAdminSession, saveAdminSession, type AdminSession } from '../lib/adminApi'
import { TOTAL_NUMBERS, formatBall } from '../lib/bingo'
import { friendlyError } from '../lib/supabase'
import { Tombola, type TombolaPhase } from '../components/Tombola'
import { NumberBoard } from '../components/NumberBoard'
import { Ball } from '../components/Ball'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { ConnectionBadge, GameStatusPill, OfflineBanner, Spinner } from '../components/StatusBits'
import { BowIcon, Pacifier, Teddy } from '../components/Decorations'
import { BackBar } from '../components/BackBar'
import { QrImage, QrOverlay } from '../components/QrCode'

export function AdminScreen() {
  const [session, setSession] = useState<AdminSession | null>(loadAdminSession)
  const [notice, setNotice] = useState<string | null>(null)

  const logout = useCallback((message?: string) => {
    saveAdminSession(null)
    setSession(null)
    setNotice(message ?? null)
  }, [])

  if (!session) {
    return (
      <AdminLogin
        notice={notice}
        onLogin={(s) => {
          saveAdminSession(s)
          setSession(s)
          setNotice(null)
        }}
      />
    )
  }
  return <AdminPanel token={session.token} onLogout={logout} />
}

/* ---------------------------------------------------------------- */

function AdminLogin({ onLogin, notice }: { onLogin: (s: AdminSession) => void; notice: string | null }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(notice)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!password) return
    setBusy(true)
    setError(null)
    try {
      const s = await adminApi.login(password)
      if (s.setup === 'missing_no_db_url' || s.setup === 'error') {
        setError(
          s.setup === 'error'
            ? 'No pude preparar la base de datos. Revisa la conexión de Supabase en Vercel.'
            : 'La base de datos todavía no tiene las tablas del bingo. Corre supabase/schema.sql en el SQL Editor de Supabase.',
        )
        return
      }
      onLogin(s)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <BackBar />
      <form onSubmit={submit} className="card-surface animate-fade-up p-7 text-center">
        <Pacifier size={64} className="mx-auto" />
        <h1 className="mt-2 font-display text-3xl font-bold">Panel del administrador</h1>
        <p className="mt-1 text-cocoa-soft">Ingresa la contraseña para controlar la tómbola.</p>
        <div className="gold-divider my-5" />
        <label className="block text-left">
          <span className="mb-2 block font-bold">Contraseña</span>
          <input type="password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" autoFocus />
        </label>
        {error && <p className="mt-4 rounded-xl bg-blush-100 px-3 py-2 text-sm font-semibold text-rose-600" role="alert">{error}</p>}
        <button className="btn-gold mt-6 w-full py-4 text-lg" disabled={busy || !password}>
          {busy ? 'Verificando…' : 'ENTRAR'}
        </button>
      </form>
    </div>
  )
}

/* ---------------------------------------------------------------- */

type PlayerRow = { id: string; name: string; created_at: string }

function AdminPanel({ token, onLogout }: { token: string; onLogout: (msg?: string) => void }) {
  const live = useLiveGame()
  const { game, draws, connection } = live
  const online = useOnlinePlayers(game?.id ?? null)
  const [players, setPlayers] = useState<PlayerRow[]>([])
  const [phase, setPhase] = useState<TombolaPhase>('idle')
  const [current, setCurrent] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [dialog, setDialog] = useState<null | 'finish' | 'new' | 'restart'>(null)
  const [newName, setNewName] = useState('Bingo Baby Shower')

  const numbers = draws.map((d) => d.number)
  const drawnSet = useMemo(() => new Set(numbers), [numbers.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps
  const last = numbers.length ? numbers[numbers.length - 1] : null
  const remaining = useMemo(() => {
    const r: number[] = []
    for (let n = 1; n <= TOTAL_NUMBERS; n++) if (!drawnSet.has(n)) r.push(n)
    // Orden mezclado (fijo) para que el globo se vea variado.
    return r.sort((a, b) => ((a * 37) % 75) - ((b * 37) % 75))
  }, [drawnSet])
  const exhausted = numbers.length >= TOTAL_NUMBERS

  const handleError = useCallback(
    (err: unknown) => {
      if (err instanceof AdminError && err.code === 'unauthorized') {
        onLogout('Tu sesión venció. Vuelve a ingresar la contraseña.')
        return
      }
      setToast(friendlyError(err))
    },
    [onLogout],
  )

  // Lista de participantes registrados
  const loadPlayers = useCallback(async () => {
    try {
      const s = await adminApi.state(token)
      setPlayers(s.players)
    } catch (err) {
      if (err instanceof AdminError && err.code === 'unauthorized') handleError(err)
    }
  }, [token, handleError])

  useEffect(() => {
    loadPlayers()
    const id = window.setInterval(loadPlayers, 4000)
    return () => window.clearInterval(id)
  }, [loadPlayers, game?.id])

  // Muestra el último número si se abrió el panel con la partida avanzada
  useEffect(() => {
    if (phase === 'spinning') return
    if (last != null && last !== current) {
      setCurrent(last)
      setPhase('reveal')
    }
    if (last == null && current != null) {
      setCurrent(null)
      setPhase('idle')
    }
  }, [last]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(t)
  }, [toast])

  const draw = async () => {
    if (busy || phase === 'spinning') return
    setBusy(true)
    setPhase('spinning')
    const started = Date.now()
    try {
      await wait(1500)
      const res = await adminApi.draw(token)
      await wait(Math.max(0, 2100 - (Date.now() - started)))
      setCurrent(res.number)
      setPhase('reveal')
      live.refresh()
    } catch (err) {
      setPhase(current != null ? 'reveal' : 'idle')
      handleError(err)
      live.refresh()
    } finally {
      setBusy(false)
    }
  }

  const setStatus = async (status: 'in_progress' | 'paused' | 'finished') => {
    setBusy(true)
    try {
      await adminApi.setStatus(token, status)
      await live.refresh()
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
      setDialog(null)
    }
  }

  const newGame = async () => {
    setBusy(true)
    try {
      await adminApi.newGame(token, newName)
      setCurrent(null)
      setPhase('idle')
      await live.refresh()
      setPlayers([])
      setToast('¡Nueva partida lista! Los jugadores recibirán un cartón nuevo.')
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
      setDialog(null)
    }
  }

  const restart = async () => {
    setBusy(true)
    try {
      await adminApi.restart(token)
      setCurrent(null)
      setPhase('idle')
      await live.refresh()
      setToast('¡Partida reiniciada! Ya puedes sacar números.')
    } catch (err) {
      handleError(err)
    } finally {
      setBusy(false)
      setDialog(null)
    }
  }

  if (live.loading) return <Spinner label="Abriendo el panel…" />

  const status = game?.status ?? 'waiting'
  const canDraw = status === 'in_progress' && !exhausted && !busy
  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/` : ''

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <BackBar
        right={
          <button className="rounded-full border-2 border-gold-300 bg-white px-4 py-2.5 text-sm font-extrabold text-gold-600 shadow-sm active:scale-95" onClick={() => onLogout()}>
            Cerrar sesión
          </button>
        }
      />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Teddy size={52} />
          <div>
            <p className="flex items-center gap-1 text-xs font-bold tracking-widest text-gold-600 uppercase">
              <BowIcon size={16} /> Administrador
            </p>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">{game?.name ?? 'Sin partida'}</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <GameStatusPill status={status} />
          <ConnectionBadge connection={connection} />
        </div>
      </header>

      <OfflineBanner connection={connection} />

      <div className="grid gap-4 lg:grid-cols-[290px_minmax(0,1fr)_380px]">
        {/* Columna izquierda: estado y jugadores */}
        <aside className="order-2 space-y-4 lg:order-1">
          <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
            <Stat label="Conectados ahora" value={online.length} accent="text-emerald-600" />
            <Stat label="Registrados" value={players.length} accent="text-rose-600" />
            <Stat label="Números cantados" value={`${numbers.length}/75`} accent="text-gold-600" />
          </div>

          <div className="card-surface p-4">
            <h2 className="mb-2 font-display text-lg font-bold">Participantes</h2>
            {players.length === 0 ? (
              <p className="text-sm text-cocoa-soft">Todavía no hay jugadores. Comparte el enlace para que entren.</p>
            ) : (
              <ul className="max-h-72 space-y-1 overflow-y-auto pr-1 text-sm">
                {players.map((p, i) => {
                  const isOn = online.some((o) => o.playerId === p.id)
                  return (
                    <li key={p.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5 odd:bg-blush-50">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${isOn ? 'bg-emerald-400' : 'bg-cocoa-soft/30'}`} title={isOn ? 'Conectado' : 'Desconectado'} />
                      <span className="w-6 text-right text-xs text-cocoa-soft">{i + 1}.</span>
                      <span className="truncate font-semibold">{p.name}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <ShareCard url={shareUrl} />
        </aside>

        {/* Centro: tómbola */}
        <section className="order-1 card-surface flex flex-col items-center p-4 sm:p-6 lg:order-2">
          <Tombola phase={phase} current={current} remaining={remaining} />

          {exhausted && (
            <p className="mb-3 rounded-2xl bg-blush-100 px-4 py-2 text-center font-bold text-rose-600" role="status">
              Se agotaron los números: ya salieron los 75.
            </p>
          )}
          {status === 'waiting' && <p className="mb-3 text-center text-sm font-semibold text-cocoa-soft">Primero inicia la partida para poder sacar números.</p>}
          {status === 'paused' && <p className="mb-3 text-center text-sm font-semibold text-gold-600">Juego en pausa. Reanuda para seguir sacando números.</p>}

          <button className="btn-gold w-full max-w-sm py-5 text-xl" onClick={draw} disabled={!canDraw}>
            {phase === 'spinning' ? 'GIRANDO…' : 'SACAR NÚMERO'}
          </button>

          <div className="mt-4 flex w-full max-w-md flex-wrap justify-center gap-2">
            {status === 'waiting' && (
              <button className="btn-primary" onClick={() => setStatus('in_progress')} disabled={busy}>▶ INICIAR PARTIDA</button>
            )}
            {status === 'in_progress' && (
              <button className="btn-sky" onClick={() => setStatus('paused')} disabled={busy}>⏸ PAUSAR JUEGO</button>
            )}
            {status === 'paused' && (
              <button className="btn-primary" onClick={() => setStatus('in_progress')} disabled={busy}>▶ REANUDAR JUEGO</button>
            )}
            {status !== 'finished' && (
              <button className="btn-danger" onClick={() => setDialog('finish')} disabled={busy}>■ FINALIZAR PARTIDA</button>
            )}
          </div>

          <div className="mt-4 w-full max-w-md border-t-2 border-dashed border-blush-200 pt-4">
            <button className="btn-primary w-full py-4 text-lg" onClick={() => setDialog('restart')} disabled={busy}>
              ↻ REINICIAR PARTIDA
            </button>
            <p className="mt-2 text-center text-xs font-semibold text-cocoa-soft">
              Borra los números y las marcas. Todos siguen con su mismo cartón.
            </p>
            <button className="mt-3 w-full text-center text-sm font-bold text-rose-600 underline underline-offset-4" onClick={() => setDialog('new')} disabled={busy}>
              Empezar con cartones nuevos
            </button>
          </div>
        </section>

        {/* Derecha: último número e historial */}
        <aside className="order-3 space-y-4">
          <div className="card-surface flex items-center gap-4 p-4">
            {last != null ? <Ball n={last} size={84} key={last} className="new-number" /> : (
              <div className="flex h-[84px] w-[84px] items-center justify-center rounded-full border-2 border-dashed border-blush-300 text-xs font-bold text-cocoa-soft">—</div>
            )}
            <div>
              <p className="text-xs font-extrabold tracking-widest text-cocoa-soft uppercase">Último número</p>
              <p className="font-display text-4xl font-bold">{last != null ? formatBall(last) : '—'}</p>
            </div>
          </div>
          <div className="card-surface p-4">
            <h2 className="mb-3 font-display text-lg font-bold">Historial de números</h2>
            <NumberBoard drawn={drawnSet} last={last} />
            {numbers.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-extrabold tracking-widest text-cocoa-soft uppercase">En orden de salida</p>
                <ol className="flex flex-wrap gap-1.5">
                  {[...numbers].reverse().map((n, i) => (
                    <li key={n} className="rounded-full bg-white px-2 py-0.5 text-xs font-bold shadow-sm">
                      <span className="text-cocoa-soft">{numbers.length - i}.</span> {formatBall(n)}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </aside>
      </div>

      {toast && (
        <div className="fixed inset-x-0 bottom-6 z-40 flex justify-center px-4" role="status">
          <div className="animate-pop rounded-full bg-cocoa px-5 py-3 text-sm font-semibold text-white shadow-soft">{toast}</div>
        </div>
      )}

      <ConfirmDialog
        open={dialog === 'finish'}
        title="¿Finalizar la partida?"
        confirmLabel="Sí, finalizar"
        tone="danger"
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={() => setStatus('finished')}
      >
        Ya no se podrán sacar más números en esta partida. Los jugadores verán que terminó.
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === 'restart'}
        title="¿Reiniciar la partida?"
        confirmLabel="Sí, reiniciar"
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={restart}
      >
        Se borran los números que salieron y las marcas de todos. Cada jugador conserva su nombre y su mismo cartón, sin registrarse otra vez. La tómbola queda lista para sacar números.
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === 'new'}
        title="¿Empezar con cartones nuevos?"
        confirmLabel="Sí, nueva partida"
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={newGame}
      >
        <p>La partida actual se cierra y la lista de jugadores queda vacía. Cada invitado vuelve a entrar con su nombre y recibe un cartón nuevo.</p>
        <label className="mt-4 block text-left text-sm font-bold text-cocoa">
          Nombre de la nueva partida
          <input className="field mt-1 py-3 text-base" value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={80} />
        </label>
      </ConfirmDialog>
    </div>
  )
}

function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

function Stat({ label, value, accent }: { label: string; value: number | string; accent: string }) {
  return (
    <div className="card-surface p-3 text-center lg:flex lg:items-center lg:justify-between lg:px-4 lg:text-left">
      <p className="text-[11px] font-extrabold tracking-wider text-cocoa-soft uppercase">{label}</p>
      <p className={`font-display text-3xl font-bold tabular-nums ${accent}`}>{value}</p>
    </div>
  )
}

function ShareCard({ url }: { url: string }) {
  const [copied, setCopied] = useState(false)
  const [showQr, setShowQr] = useState(false)
  const message = `🎀 ¡Bingo Baby Shower! 🎀\nEntra aquí, toca «Soy jugador» y escribe tu nombre para recibir tu cartón:\n${url}`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch { /* el navegador no permitió copiar */ }
  }
  return (
    <div className="card-surface p-4">
      <h2 className="font-display text-lg font-bold">Enlace para invitados</h2>
      <div className="mt-3 flex justify-center"><QrImage url={url} size={180} /></div>
      <button className="btn-primary mt-3 w-full px-3 py-3 text-sm" onClick={() => setShowQr(true)}>Mostrar QR en grande</button>
      <p className="mt-3 break-all rounded-xl bg-beige-100 px-3 py-2 font-mono text-xs">{url}</p>
      <div className="mt-3 flex gap-2">
        <button className="btn-soft flex-1 px-3 py-2 text-sm" onClick={copy}>{copied ? '¡Copiado!' : 'Copiar'}</button>
        <a className="btn flex-1 bg-[#25D366] px-3 py-2 text-sm text-white" href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
      </div>
      {showQr && <QrOverlay url={url} onClose={() => setShowQr(false)} />}
    </div>
  )
}
