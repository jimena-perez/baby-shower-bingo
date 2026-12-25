import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export type PresenceInfo = { playerId: string; name: string; gameId: string }

const CHANNEL = 'bingo-presence'

/** El jugador avisa que está conectado (el administrador lo cuenta). */
export function useTrackPresence(info: PresenceInfo | null) {
  const key = info ? `${info.playerId}|${info.gameId}|${info.name}` : ''
  useEffect(() => {
    if (!info) return
    const ch = supabase.channel(CHANNEL, { config: { presence: { key: info.playerId } } })
    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') ch.track(info)
    })
    return () => { supabase.removeChannel(ch) }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** El administrador ve quiénes están conectados ahora mismo. */
export function useOnlinePlayers(gameId: string | null) {
  const [online, setOnline] = useState<PresenceInfo[]>([])
  useEffect(() => {
    const ch = supabase.channel(CHANNEL, { config: { presence: { key: `admin-${Math.random().toString(36).slice(2)}` } } })
    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState<PresenceInfo>()
      const list: PresenceInfo[] = []
      for (const entries of Object.values(state)) {
        const e = entries[0]
        if (e?.playerId) list.push({ playerId: e.playerId, name: e.name, gameId: e.gameId })
      }
      setOnline(list)
    }).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])
  return gameId ? online.filter((p) => p.gameId === gameId) : []
}
