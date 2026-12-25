const TOKEN_KEY = 'bsb.device-token'
const RECOVERY_KEY = 'bsb.recovery-code'
const NAME_KEY = 'bsb.player-name'
const MARKS_PREFIX = 'bsb.marks.'

const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes)
  crypto.getRandomValues(arr)
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('')
}

function randomCode(len: number): string {
  const arr = new Uint32Array(len)
  crypto.getRandomValues(arr)
  return Array.from(arr, (v) => RECOVERY_ALPHABET[v % RECOVERY_ALPHABET.length]).join('')
}

function safeGet(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}
function safeSet(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* modo privado: seguimos sin guardar */ }
}

/** Identificador secreto y persistente de este dispositivo (32 bytes aleatorios). */
export function getDeviceToken(): string {
  let t = safeGet(TOKEN_KEY)
  if (!t || t.length < 32) {
    t = randomHex(32)
    safeSet(TOKEN_KEY, t)
  }
  return t
}

/** Para recuperar un cartón en otro navegador se usa un identificador nuevo. */
export function newDeviceToken(): string {
  return randomHex(32)
}
export function setDeviceToken(t: string) {
  safeSet(TOKEN_KEY, t)
}

export function getRecoveryCode(): string {
  let c = safeGet(RECOVERY_KEY)
  if (!c || c.length < 8) {
    c = randomCode(8)
    safeSet(RECOVERY_KEY, c)
  }
  return c
}

export function setRecoveryCode(code: string) {
  safeSet(RECOVERY_KEY, normalizeRecovery(code))
}

export function normalizeRecovery(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function formatRecovery(code: string): string {
  const c = normalizeRecovery(code)
  return c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c
}

export function getSavedName(): string {
  return safeGet(NAME_KEY) ?? ''
}
export function saveName(name: string) {
  safeSet(NAME_KEY, name)
}

export type LocalMarks = { marks: boolean[]; dirty: boolean }

export function loadLocalMarks(playerId: string): LocalMarks | null {
  const raw = safeGet(MARKS_PREFIX + playerId)
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as LocalMarks
    if (Array.isArray(v.marks) && v.marks.length === 25) return v
  } catch { /* ignorar */ }
  return null
}

export function saveLocalMarks(playerId: string, value: LocalMarks) {
  safeSet(MARKS_PREFIX + playerId, JSON.stringify(value))
}
