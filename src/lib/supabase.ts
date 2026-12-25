import { createClient } from '@supabase/supabase-js'

const e = import.meta.env
// Acepta los nombres manuales (VITE_) y los que crea la integración Supabase de Vercel (NEXT_PUBLIC_).
const url = (e.VITE_SUPABASE_URL || e.NEXT_PUBLIC_SUPABASE_URL) as string | undefined
const anonKey = (e.VITE_SUPABASE_ANON_KEY ||
  e.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  e.VITE_SUPABASE_PUBLISHABLE_KEY) as string | undefined

export const isConfigured = Boolean(url && anonKey)

export const supabase = createClient(url ?? 'http://localhost:54321', anonKey ?? 'missing-key', {
  auth: { persistSession: false, autoRefreshToken: false },
  realtime: { params: { eventsPerSecond: 20 } },
})

export type Game = {
  id: string
  name: string
  status: 'waiting' | 'in_progress' | 'paused' | 'finished'
  is_current: boolean
  created_at: string
  started_at: string | null
  finished_at: string | null
}

export type Draw = { number: number; seq: number; drawn_at?: string }

export type Player = {
  id: string
  game_id: string
  name: string
  card: number[]
  marks: boolean[]
  created_at: string
}

const ERROR_TEXT: Record<string, string> = {
  invalid_name: 'Escribe un nombre de 1 a 40 letras.',
  game_finished: 'Esta partida ya terminó. Espera a que el administrador abra una nueva.',
  game_full: 'La partida llegó al máximo de jugadores.',
  no_game: 'Todavía no hay una partida abierta.',
  recovery_not_found: 'No encontramos ese código en la partida actual. Revísalo e inténtalo de nuevo.',
  player_not_found: 'No encontramos tu cartón en la partida actual.',
  could_not_assign_card: 'No pudimos asignarte un cartón. Inténtalo otra vez.',
  game_not_running: 'La partida no está en curso.',
  no_numbers_left: 'Ya salieron los 75 números.',
  invalid_transition: 'Esa acción no está disponible ahora.',
  unauthorized: 'Tu sesión de administrador venció. Vuelve a ingresar la contraseña.',
  wrong_password: 'Contraseña incorrecta.',
  server_not_configured: 'Falta configurar las variables del servidor en Vercel.',
}

export function friendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : typeof err === 'object' && err && 'message' in err ? String((err as { message: unknown }).message) : String(err)
  for (const [code, text] of Object.entries(ERROR_TEXT)) {
    if (raw.includes(code)) return text
  }
  if (/fetch|network|Failed to fetch|Load failed/i.test(raw)) return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.'
  return 'Algo salió mal. Inténtalo de nuevo.'
}
