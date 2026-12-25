import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useLiveGame } from '../hooks/useLiveGame'
import { useTrackPresence } from '../hooks/usePresence'
import { usePlayer, type SaveState } from '../hooks/usePlayer'
import { BALL_STYLES, FREE_INDEX, LETTERS, TOTAL_NUMBERS, formatBall, letterFor } from '../lib/bingo'
import { friendlyError, type Game, type Player } from '../lib/supabase'
import { formatRecovery, getRecoveryCode, getSavedName } from '../lib/session'
import { go } from '../lib/router'
import { Ball } from '../components/Ball'
import { NumberBoard } from '../components/NumberBoard'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { ConnectionBadge, GameStatusPill, OfflineBanner, Spinner } from '../components/StatusBits'
import { BowIcon, Duck, Heart, Teddy } from '../components/Decorations'
import { InstallPrompt } from '../components/InstallPrompt'

export function PlayerScreen() {
  const live = useLiveGame()
  const pl = usePlayer(live.game?.id ?? null)

  if (live.loading || (live.game && pl.checking)) {
    return <Spinner label="Preparando tu cartón…" />
  }
  if (live.loadError) {
    return (
      <Centered>
        <p className="font-semibold text-rose-600">No pudimos conectarnos con el juego.</p>
        <button className="btn-primary mt-4" onClick={() => live.refresh()}>Reintentar</button>
      </Centered>
    )
  }
  if (!live.game) {
    return <Centered><p className="text-lg">Todavía no hay una partida abierta. Espera un momento 💕</p></Centered>
  }
  if (!pl.player) {
    return <JoinForm game={live.game} onJoin={pl.join} onRecover={pl.recover} />
  }
  return <PlayerGame live={live} pl={pl} player={pl.player} />
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="mx-auto mt-20 max-w-md card-surface p-8 text-center">{children}</div>
}

/* ---------------------------------------------------------------- */

function JoinForm({ game, onJoin, onRecover }: { game: Game; onJoin: (name: string) => Promise<Player>; onRecover: (code: string) => Promise<Player> }) {
  const savedName = getSavedName()
  const [name, setName] = useState(savedName)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'join' | 'recover'>('join')
  const [code, setCode] = useState('')

  if (game.status === 'finished') {
    return (
      <Centered>
        <Teddy size={90} className="mx-auto" />
        <h2 className="mt-3 font-display text-2xl font-bold">La partida terminó</h2>
        <p className="mt-2 text-cocoa-soft">Espera a que el administrador abra una nueva partida. Esta pantalla se actualiza sola.</p>
      </Centered>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (mode === 'join' && !name.trim()) return setError('Escribe tu nombre para entrar.')
    setBusy(true)
    try {
      if (mode === 'join') await onJoin(name)
      else await onRecover(code)
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto mt-6 max-w-md sm:mt-14">
      <button onClick={() => go('home')} className="mb-4 text-sm font-bold text-rose-500 hover:underline">← Volver</button>
      <form onSubmit={submit} className="card-surface animate-fade-up p-7 text-center">
        <Duck size={78} className="mx-auto" />
        <h1 className="mt-2 font-display text-3xl font-bold">¡Bienvenida, bienvenido!</h1>
        <p className="mt-1 text-cocoa-soft">{game.name}</p>
        <div className="gold-divider my-5" />

        {savedName && mode === 'join' && (
          <p className="mb-4 rounded-2xl bg-sky-100 px-4 py-3 text-sm font-semibold text-cocoa">
            ¡Comenzó una nueva partida! Toca «Entrar al bingo» para recibir tu nuevo cartón.
          </p>
        )}

        {mode === 'join' ? (
          <label className="block text-left">
            <span className="mb-2 block font-bold">Nombre del participante</span>
            <input
              className="field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              autoComplete="given-name"
              autoCapitalize="words"
              placeholder="Ej.: Tía Carmen"
              autoFocus
              enterKeyHint="go"
            />
          </label>
        ) : (
          <label className="block text-left">
            <span className="mb-2 block font-bold">Código de recuperación</span>
            <input
              className="field text-center font-mono tracking-[0.3em] uppercase"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              maxLength={12}
              placeholder="ABCD-2345"
              autoCapitalize="characters"
              autoComplete="off"
              autoFocus
            />
            <span className="mt-2 block text-xs text-cocoa-soft">Lo encuentras al final de la pantalla de tu cartón, en el otro celular o navegador.</span>
          </label>
        )}

        {error && <p className="mt-4 rounded-xl bg-blush-100 px-3 py-2 text-sm font-semibold text-rose-600" role="alert">{error}</p>}

        <button type="submit" className="btn-primary mt-6 w-full py-4 text-lg" disabled={busy}>
          {busy ? 'Un momento…' : mode === 'join' ? 'ENTRAR AL BINGO' : 'RECUPERAR MI CARTÓN'}
        </button>

        <button
          type="button"
          className="mt-4 text-sm font-semibold text-rose-500 underline-offset-2 hover:underline"
          onClick={() => { setMode(mode === 'join' ? 'recover' : 'join'); setError(null) }}
        >
          {mode === 'join' ? '¿Ya tenías un cartón en otro navegador? Usa tu código' : 'Mejor entrar con mi nombre'}
        </button>
      </form>
    </div>
  )
}

/* ---------------------------------------------------------------- */

type LiveState = ReturnType<typeof useLiveGame>
type PlayerState = ReturnType<typeof usePlayer>

function PlayerGame({ live, pl, player }: { live: LiveState; pl: PlayerState; player: Player }) {
  // Avisa al administrador que este jugador está conectado.
  const presence = useMemo(() => ({ playerId: player.id, name: player.name, gameId: player.game_id }), [player.id, player.name, player.game_id])
  useTrackPresence(presence)

  const { game, draws, connection } = live
  const numbers = draws.map((d) => d.number)
  const drawnSet = useMemo(() => new Set(numbers), [numbers.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps
  const last = numbers.length ? numbers[numbers.length - 1] : null
  const recent = numbers.slice(-6, -1).reverse()

  const [confirmReset, setConfirmReset] = useState(false)
  const [showOrder, setShowOrder] = useState(false)
  const [flash, setFlash] = useState<number | null>(null)

  // Efecto cuando llega un número nuevo (no al cargar la pantalla).
  const seenRef = useRef<number | null>(null)
  useEffect(() => {
    if (seenRef.current === null) {
      seenRef.current = numbers.length
      return
    }
    if (numbers.length > seenRef.current && last != null) {
      setFlash(last)
      try { navigator.vibrate?.(60) } catch { /* no soportado */ }
      const t = window.setTimeout(() => setFlash(null), 2600)
      seenRef.current = numbers.length
      return () => window.clearTimeout(t)
    }
    seenRef.current = numbers.length
  }, [numbers.length, last])

  return (
    <div className="mx-auto max-w-lg space-y-4">
      {/* Encabezado */}
      <header className="flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <p className="flex items-center gap-1 text-xs font-bold tracking-widest text-gold-600 uppercase">
            <BowIcon size={18} /> {game?.name}
          </p>
          <h1 className="truncate font-display text-2xl font-bold">¡Hola, {player.name}!</h1>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <ConnectionBadge connection={connection} />
          {game && <GameStatusPill status={game.status} />}
        </div>
      </header>

      <OfflineBanner connection={connection} />
      <StatusMessage status={game?.status} />

      {/* Último número */}
      <section className="card-surface flex items-center gap-4 p-4">
        <div className={`rounded-full ${last != null ? 'new-number' : ''}`} key={last ?? 'none'}>
          {last != null ? (
            <Ball n={last} size={92} />
          ) : (
            <div className="flex h-[92px] w-[92px] items-center justify-center rounded-full border-2 border-dashed border-blush-300 text-center text-xs font-bold text-cocoa-soft">
              Aún no sale
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold tracking-widest text-cocoa-soft uppercase">Último número</p>
          <p className="font-display text-4xl font-bold leading-tight">{last != null ? formatBall(last) : '—'}</p>
          <p className="text-sm font-semibold text-cocoa-soft">
            Han salido <span className="text-rose-600">{numbers.length}</span> de {TOTAL_NUMBERS}
          </p>
          {recent.length > 0 && (
            <div className="mt-2 flex gap-1.5" aria-label="Números anteriores">
              {recent.map((n) => <Ball key={n} n={n} size={30} withLetter={false} />)}
            </div>
          )}
        </div>
      </section>

      {/* Cartón */}
      <section className="card-surface p-3 sm:p-4">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="font-display text-xl font-bold">Mi cartón</h2>
          <div className="flex items-center gap-2">
            <SaveIndicator state={pl.saveState} />
            <button
              onClick={() => setConfirmReset(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-rose-300 bg-white text-xl text-rose-500 shadow-sm transition hover:bg-blush-100 active:rotate-[-90deg]"
              aria-label="Quitar todas mis marcas"
              title="Quitar todas mis marcas"
            >
              ↻
            </button>
          </div>
        </div>
        <BingoCard card={player.card} marks={pl.marks} onToggle={pl.toggle} />
        <p className="mt-2 text-center text-xs text-cocoa-soft">Toca un número para marcarlo y vuelve a tocarlo para desmarcarlo.</p>
      </section>

      {/* Historial */}
      <section className="card-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Números que han salido</h2>
          <span className="rounded-full bg-blush-100 px-3 py-1 text-sm font-extrabold text-rose-600">{numbers.length}/75</span>
        </div>
        <NumberBoard drawn={drawnSet} last={last} compact />
        <button className="mt-4 w-full text-sm font-bold text-rose-500 hover:underline" onClick={() => setShowOrder((v) => !v)}>
          {showOrder ? 'Ocultar orden de salida' : 'Ver en orden de salida'}
        </button>
        {showOrder && (
          <ol className="mt-3 flex flex-wrap gap-2">
            {numbers.length === 0 && <li className="text-sm text-cocoa-soft">Todavía no ha salido ningún número.</li>}
            {numbers.map((n, i) => (
              <li key={n} className="flex items-center gap-1 rounded-full bg-white px-2 py-1 text-xs font-bold shadow-sm">
                <span className="text-cocoa-soft">{i + 1}.</span> {formatBall(n)}
              </li>
            ))}
          </ol>
        )}
      </section>

      <RecoveryInfo />
      <InstallPrompt />

      {flash != null && <NewNumberToast n={flash} />}

      <ConfirmDialog
        open={confirmReset}
        title="¿Quitar todas tus marcas?"
        confirmLabel="Sí, limpiar mi cartón"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => { pl.resetMarks(); setConfirmReset(false) }}
      >
        Tu cartón y tus números se quedan igual. Solo se borran las marcas que hiciste.
      </ConfirmDialog>
    </div>
  )
}

function StatusMessage({ status }: { status?: string }) {
  if (!status || status === 'in_progress') return null
  const text: Record<string, string> = {
    waiting: 'La partida comenzará pronto. Ve mirando tu cartón 💕',
    paused: 'Juego en pausa. Esperen un momentito…',
    finished: 'La partida terminó. ¡Gracias por jugar!',
  }
  return (
    <div className="animate-fade-up rounded-2xl border border-gold-300 bg-gold-200/40 px-4 py-3 text-center font-semibold text-gold-600">
      {text[status]}
    </div>
  )
}

function SaveIndicator({ state }: { state: SaveState }) {
  const map: Record<SaveState, string> = {
    saved: 'Guardado ✓',
    saving: 'Guardando…',
    pending: 'Se guardará al reconectar',
  }
  return <span className={`text-[11px] font-bold ${state === 'saved' ? 'text-emerald-600' : 'text-gold-600'}`}>{map[state]}</span>
}

function BingoCard({ card, marks, onToggle }: { card: number[]; marks: boolean[]; onToggle: (i: number) => void }) {
  return (
    <div className="rounded-2xl bg-gradient-to-b from-blush-100 to-beige-100 p-2 ring-1 ring-gold-300/60 sm:p-3">
      <div className="mb-2 grid grid-cols-5 gap-1.5 sm:gap-2">
        {LETTERS.map((l) => (
          <div key={l} className="flex h-10 items-center justify-center rounded-xl font-display text-2xl font-bold text-white shadow-sm" style={{ background: BALL_STYLES[l].ring }}>
            {l}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
        {card.map((n, i) => {
          if (i === FREE_INDEX) {
            return (
              <div key="free" className="flex aspect-square flex-col items-center justify-center rounded-xl bg-gradient-to-b from-gold-200 to-gold-300 shadow-inner ring-1 ring-gold-400">
                <BowIcon size={30} color="#f6d6dc" />
                <span className="text-[10px] font-extrabold tracking-wider text-gold-600">LIBRE</span>
              </div>
            )
          }
          const on = marks[i]
          const s = BALL_STYLES[letterFor(n)]
          return (
            <button
              key={i}
              onClick={() => onToggle(i)}
              aria-pressed={on}
              aria-label={`${letterFor(n)} ${n}${on ? ', marcado' : ''}`}
              className="relative flex aspect-square items-center justify-center rounded-xl bg-white text-[1.45rem] font-extrabold tabular-nums text-cocoa shadow-sm ring-1 ring-blush-200 transition active:scale-90 sm:text-3xl"
            >
              {on && (
                <span
                  className="stamp absolute inset-[9%] rounded-full"
                  style={{ background: `radial-gradient(circle at 35% 30%, #ffffff, ${s.bg} 55%, ${s.ring})`, boxShadow: `0 0 0 3px ${s.ring}` }}
                  aria-hidden
                />
              )}
              <span className="relative" style={on ? { color: s.text } : undefined}>{n}</span>
              {on && <Heart size={11} color={s.ring} className="absolute right-[10%] top-[8%]" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function NewNumberToast({ n }: { n: number }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-40 flex justify-center px-4" role="status" aria-live="polite">
      <div className="flex animate-pop items-center gap-3 rounded-full bg-white/95 py-2 pl-2 pr-5 shadow-soft ring-2 ring-gold-300">
        <Ball n={n} size={46} />
        <div>
          <p className="text-[11px] font-extrabold tracking-widest text-gold-600 uppercase">¡Nuevo número!</p>
          <p className="font-display text-2xl font-bold leading-none">{formatBall(n)}</p>
        </div>
      </div>
    </div>
  )
}

function RecoveryInfo() {
  const [open, setOpen] = useState(false)
  return (
    <section className="px-2 text-center text-sm text-cocoa-soft">
      <button className="font-semibold underline-offset-2 hover:underline" onClick={() => setOpen((v) => !v)}>
        ¿Necesitas abrir tu cartón en otro celular o navegador?
      </button>
      {open && (
        <div className="mx-auto mt-3 max-w-xs animate-fade-up rounded-2xl bg-white/80 p-4 shadow-sm">
          <p>Tu código de recuperación es:</p>
          <p className="my-2 select-all font-mono text-2xl font-bold tracking-[0.25em] text-cocoa">{formatRecovery(getRecoveryCode())}</p>
          <p className="text-xs">En el otro navegador entra al enlace, toca «Soy jugador» y luego «Usa tu código».</p>
        </div>
      )}
    </section>
  )
}
