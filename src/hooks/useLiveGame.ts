import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, type Draw, type Game } from '../lib/supabase'

export type Connection = 'connecting' | 'online' | 'offline'

const POLL_MS = 15_000

/**
 * Partida actual + números cantados, sincronizados en tiempo real.
 * Usa Supabase Realtime y, como respaldo, vuelve a consultar cada 15 s
 * y cada vez que el celular recupera la conexión o la pantalla vuelve a estar visible.
 */
export function useLiveGame() {
  const [game, setGame] = useState<Game | null>(null)
  const [draws, setDraws] = useState<Draw[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [connection, setConnection] = useState<Connection>('connecting')

  const gameIdRef = useRef<string | null>(null)
  const setupTriedRef = useRef(false)

  const refresh = useCallback(async () => {
    let { data: g, error: gErr } = await supabase.from('games').select('*').eq('is_current', true).maybeSingle()
    if (gErr && !setupTriedRef.current && /schema cache|does not exist|PGRST205|42P01/i.test(`${gErr.code ?? ''} ${gErr.message}`)) {
      // Primera visita a una base nueva: el servidor crea las tablas del bingo.
      setupTriedRef.current = true
      try {
        await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'health' }) })
      } catch { /* sin conexión */ }
      ;({ data: g, error: gErr } = await supabase.from('games').select('*').eq('is_current', true).maybeSingle())
    }
    if (gErr) {
      setLoadError(gErr.message)
      setLoading(false)
      return
    }
    setLoadError(null)
    const current = (g as Game | null) ?? null
    gameIdRef.current = current?.id ?? null
    setGame(current)
    if (current) {
      const { data: d, error: dErr } = await supabase
        .from('draws')
        .select('number, seq, drawn_at')
        .eq('game_id', current.id)
        .order('seq', { ascending: true })
      if (!dErr && d) {
        // Solo reemplaza si la consulta sigue siendo de la partida actual.
        if (gameIdRef.current === current.id) setDraws(d as Draw[])
      }
    } else {
      setDraws([])
    }
    setLoading(false)
  }, [])

  // Canal en tiempo real
  useEffect(() => {
    refresh()
    const channel = supabase.channel('bingo-live')

    channel
      // Realtime confirma la suscripción a la base de datos un instante después de conectar.
      .on('system', {}, (payload: { extension?: string; status?: string }) => {
        if (payload?.extension === 'postgres_changes' && payload?.status === 'ok') refresh()
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'draws' }, (payload) => {
        const row = payload.new as Draw & { game_id: string }
        if (row.game_id !== gameIdRef.current) return
        setDraws((prev) => {
          if (prev.some((d) => d.number === row.number)) return prev
          return [...prev, { number: row.number, seq: row.seq, drawn_at: row.drawn_at }].sort((a, b) => a.seq - b.seq)
        })
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'games' }, (payload) => {
        const row = payload.new as Game | undefined
        if (row && row.id === gameIdRef.current && row.is_current) {
          setGame(row)
        } else {
          refresh()
        }
      })

    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        setConnection('online')
        refresh() // recupera lo que haya salido mientras no había conexión
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        setConnection('offline')
      }
    })

    return () => {
      supabase.removeChannel(channel)
    }
  }, [refresh])

  // Respaldo: consulta periódica, al volver la conexión y al volver a la pestaña
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, POLL_MS)
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    const onOnline = () => { setConnection((c) => (c === 'offline' ? 'connecting' : c)); refresh() }
    const onOffline = () => setConnection('offline')
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [refresh])

  return { game, draws, loading, loadError, connection, refresh }
}
