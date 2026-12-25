import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase, type Player } from '../lib/supabase'
import { FREE_INDEX } from '../lib/bingo'
import {
  getDeviceToken,
  getRecoveryCode,
  loadLocalMarks,
  normalizeRecovery,
  newDeviceToken,
  saveLocalMarks,
  saveName,
  setDeviceToken,
  setRecoveryCode,
} from '../lib/session'

export type SaveState = 'saved' | 'saving' | 'pending'

const EMPTY_MARKS = () => Array.from({ length: 25 }, () => false)

function normalizeMarks(m: unknown): boolean[] {
  if (Array.isArray(m) && m.length === 25) return m.map(Boolean)
  return EMPTY_MARKS()
}

/**
 * Jugador de este dispositivo en la partida actual: registro, recuperación
 * y marcas guardadas a la vez en el celular y en la base de datos.
 */
export function usePlayer(gameId: string | null) {
  const [player, setPlayer] = useState<Player | null>(null)
  const [marks, setMarks] = useState<boolean[]>(EMPTY_MARKS)
  const [checking, setChecking] = useState(true)
  const [saveState, setSaveState] = useState<SaveState>('saved')

  const marksRef = useRef(marks)
  const playerRef = useRef<Player | null>(null)
  const timerRef = useRef<number | undefined>(undefined)
  const inFlightRef = useRef(false)
  const versionRef = useRef(0)

  const adopt = useCallback((p: Player) => {
    playerRef.current = p
    setPlayer(p)
    const local = loadLocalMarks(p.id)
    // Si el celular tiene cambios sin enviar, valen esos; si no, lo del servidor.
    const next = local?.dirty ? normalizeMarks(local.marks) : normalizeMarks(p.marks)
    marksRef.current = next
    setMarks(next)
    saveLocalMarks(p.id, { marks: next, dirty: Boolean(local?.dirty) })
    if (local?.dirty) setSaveState('pending')
  }, [])

  const flush = useCallback(async () => {
    const p = playerRef.current
    if (!p || inFlightRef.current) return
    const version = versionRef.current
    const snapshot = marksRef.current
    inFlightRef.current = true
    setSaveState('saving')
    const { error } = await supabase.rpc('set_marks', { p_token: getDeviceToken(), p_marks: snapshot })
    inFlightRef.current = false
    if (error) {
      setSaveState('pending') // se reintenta solo
      return
    }
    if (version === versionRef.current) {
      saveLocalMarks(p.id, { marks: snapshot, dirty: false })
      setSaveState('saved')
    } else {
      flush() // hubo cambios mientras se guardaba
    }
  }, [])

  const scheduleSave = useCallback(() => {
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(flush, 350)
  }, [flush])

  const updateMarks = useCallback(
    (next: boolean[]) => {
      const p = playerRef.current
      if (!p) return
      next[FREE_INDEX] = false
      versionRef.current += 1
      marksRef.current = next
      setMarks(next)
      saveLocalMarks(p.id, { marks: next, dirty: true })
      setSaveState('pending')
      scheduleSave()
    },
    [scheduleSave],
  )

  const toggle = useCallback(
    (index: number) => {
      if (index === FREE_INDEX) return
      const next = [...marksRef.current]
      next[index] = !next[index]
      updateMarks(next)
    },
    [updateMarks],
  )

  const resetMarks = useCallback(() => updateMarks(EMPTY_MARKS()), [updateMarks])

  // Busca el cartón de este dispositivo cada vez que cambia la partida
  useEffect(() => {
    let cancelled = false
    if (!gameId) {
      setChecking(false)
      return
    }
    if (playerRef.current?.game_id === gameId) return
    setChecking(true)
    supabase.rpc('get_my_player', { p_token: getDeviceToken() }).then(({ data, error }) => {
      if (cancelled) return
      if (!error && data) adopt(data as Player)
      else {
        playerRef.current = null
        setPlayer(null)
      }
      setChecking(false)
    })
    return () => { cancelled = true }
  }, [gameId, adopt])

  // Reintenta guardar marcas pendientes cuando vuelve la conexión
  useEffect(() => {
    const retry = () => {
      if (saveState === 'pending' && !inFlightRef.current) flush()
    }
    const id = window.setInterval(retry, 5000)
    window.addEventListener('online', retry)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('online', retry)
    }
  }, [saveState, flush])

  const join = useCallback(
    async (name: string) => {
      const clean = name.trim().replace(/\s+/g, ' ')
      const { data, error } = await supabase.rpc('join_game', {
        p_token: getDeviceToken(),
        p_name: clean,
        p_recovery: getRecoveryCode(),
      })
      if (error) throw error
      saveName(clean)
      adopt(data as Player)
      return data as Player
    },
    [adopt],
  )

  const recover = useCallback(
    async (code: string) => {
      const normalized = normalizeRecovery(code)
      const newToken = newDeviceToken()
      const { data, error } = await supabase.rpc('recover_player', { p_recovery: normalized, p_new_token: newToken })
      if (error) throw error
      setDeviceToken(newToken)
      setRecoveryCode(normalized)
      const p = data as Player
      saveName(p.name)
      adopt(p)
      return p
    },
    [adopt],
  )

  return { player, marks, checking, saveState, toggle, resetMarks, join, recover }
}
