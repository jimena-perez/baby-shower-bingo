import type { Draw, Game } from './supabase'

const KEY = 'bsb.admin-session'

export type AdminSession = { token: string; expiresAt: number; setup?: string }

export function loadAdminSession(): AdminSession | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as AdminSession
    if (!s.token || s.expiresAt < Date.now() + 60_000) return null
    return s
  } catch {
    return null
  }
}

export function saveAdminSession(s: AdminSession | null) {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s))
    else localStorage.removeItem(KEY)
  } catch { /* ignorar */ }
}

export class AdminError extends Error {
  code: string
  status: number
  constructor(code: string, status: number) {
    super(code)
    this.code = code
    this.status = status
  }
}

async function call<T>(body: Record<string, unknown>, token?: string): Promise<T> {
  const res = await fetch('/api/admin', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  })
  let data: unknown = null
  try { data = await res.json() } catch { /* respuesta vacía */ }
  if (!res.ok) {
    const code = (data as { error?: string } | null)?.error ?? `http_${res.status}`
    throw new AdminError(code, res.status)
  }
  return data as T
}

export const adminApi = {
  login: (password: string) => call<AdminSession>({ action: 'login', password }),
  state: (token: string) =>
    call<{ game: Game | null; players: { id: string; name: string; created_at: string }[]; draws: Draw[] }>({ action: 'state' }, token),
  draw: (token: string) => call<{ number: number; seq: number; game_id: string }>({ action: 'draw' }, token),
  setStatus: (token: string, status: 'in_progress' | 'paused' | 'finished') => call<Game>({ action: 'status', status }, token),
  newGame: (token: string, name: string) => call<Game>({ action: 'new_game', name }, token),
  restart: (token: string) => call<Game>({ action: 'restart' }, token),
}
