import type { VercelRequest, VercelResponse } from '@vercel/node'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import pg from 'pg'

/**
 * Único punto de entrada para las acciones del administrador.
 * La contraseña (ADMIN_PASSWORD) y la clave secreta de Supabase
 * (SUPABASE_SERVICE_ROLE_KEY) viven solo aquí, en el servidor de Vercel.
 */

const SESSION_HOURS = 12

function env(name: string): string | undefined {
  const v = process.env[name]
  return v && v.trim() ? v.trim() : undefined
}

function config() {
  // Acepta los nombres que crea la integración Supabase de Vercel y los manuales.
  const url = env('SUPABASE_URL') ?? env('VITE_SUPABASE_URL') ?? env('NEXT_PUBLIC_SUPABASE_URL')
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY') ?? env('SUPABASE_SECRET_KEY')
  const password = env('ADMIN_PASSWORD')
  if (!url || !serviceKey || !password) return null
  return { url, serviceKey, password }
}

/**
 * Si la base de datos todavía no tiene las tablas del bingo, las crea con
 * supabase/schema.sql usando la conexión directa que la integración de
 * Supabase en Vercel agrega (POSTGRES_URL). Así no hace falta abrir el SQL Editor.
 */
function dbUrl(): string | undefined {
  return env('POSTGRES_URL') ?? env('POSTGRES_URL_NON_POOLING') ?? env('DATABASE_URL')
}

async function runSqlFile(url: string, file: string) {
  const sql = readFileSync(join(process.cwd(), 'supabase', file), 'utf8')
  // Supabase usa su propio certificado; la conexión va cifrada igual.
  const clean = url.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, '')
  const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(clean)
  const client = new pg.Client({ connectionString: clean, ssl: isLocal ? false : { rejectUnauthorized: false } })
  await client.connect()
  try {
    await client.query(sql)
  } finally {
    await client.end()
  }
}

/** Aplica supabase/upgrade.sql (funciones nuevas) a una base que ya existía. */
async function applyUpgrade(): Promise<boolean> {
  const url = dbUrl()
  if (!url) return false
  await runSqlFile(url, 'upgrade.sql')
  return true
}

async function ensureSchema(db: SupabaseClient): Promise<'ready' | 'created' | 'missing_no_db_url'> {
  const { error } = await db.from('games').select('id').limit(1)
  if (!error) return 'ready'
  const missing = /does not exist|schema cache|PGRST205|42P01/i.test(`${error.code ?? ''} ${error.message}`)
  if (!missing) throw new Error(error.message)

  const url = dbUrl()
  if (!url) return 'missing_no_db_url'

  await runSqlFile(url, 'schema.sql')
  // Espera a que la API de Supabase vea las tablas nuevas.
  for (let i = 0; i < 20; i++) {
    const check = await db.from('games').select('id').limit(1)
    if (!check.error) return 'created'
    await new Promise((r) => setTimeout(r, 500))
  }
  return 'created'
}

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString('base64url')
}

function signingKey(password: string, serviceKey: string): Buffer {
  // Si cambias la contraseña, todas las sesiones anteriores dejan de servir.
  return createHash('sha256').update(`bingo-admin|${password}|${serviceKey}`).digest()
}

function makeToken(key: Buffer): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + SESSION_HOURS * 3600_000
  const payload = b64url(JSON.stringify({ exp: expiresAt, v: 1 }))
  const sig = b64url(createHmac('sha256', key).update(payload).digest())
  return { token: `${payload}.${sig}`, expiresAt }
}

function verifyToken(token: string | undefined, key: Buffer): boolean {
  if (!token) return false
  const [payload, sig] = token.split('.')
  if (!payload || !sig) return false
  const expected = createHmac('sha256', key).update(payload).digest()
  let given: Buffer
  try { given = Buffer.from(sig, 'base64url') } catch { return false }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false
  try {
    const { exp } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { exp: number }
    return typeof exp === 'number' && exp > Date.now()
  } catch {
    return false
  }
}

function samePassword(given: string, real: string): boolean {
  const a = createHash('sha256').update(given).digest()
  const b = createHash('sha256').update(real).digest()
  return timingSafeEqual(a, b)
}

function rpcError(res: VercelResponse, message: string) {
  const known = ['game_not_running', 'no_numbers_left', 'invalid_transition', 'no_game', 'invalid_name']
  const code = known.find((k) => message.includes(k))
  if (code) return res.status(409).json({ error: code })
  console.error('[admin] supabase error:', message)
  return res.status(500).json({ error: 'server_error' })
}

async function rpc(db: SupabaseClient, fn: string, args?: Record<string, unknown>) {
  const { data, error } = await db.rpc(fn, args ?? {})
  return { data, error: error?.message }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'method_not_allowed' })
  }

  const cfg = config()
  if (!cfg) return res.status(500).json({ error: 'server_not_configured' })

  const body = (typeof req.body === 'string' ? safeJson(req.body) : req.body) as Record<string, unknown> | undefined
  const action = typeof body?.action === 'string' ? body.action : ''
  const key = signingKey(cfg.password, cfg.serviceKey)

  // Sin contraseña: solo revisa que existan las tablas y, si faltan, las crea.
  // Es seguro repetirlo y no devuelve ningún dato.
  if (action === 'health') {
    const db = createClient(cfg.url, cfg.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    try {
      return res.status(200).json({ setup: await ensureSchema(db) })
    } catch (err) {
      console.error('[admin] health error:', err)
      return res.status(500).json({ error: 'setup_failed' })
    }
  }

  if (action === 'login') {
    const password = typeof body?.password === 'string' ? body.password : ''
    if (!password || !samePassword(password, cfg.password)) {
      await new Promise((r) => setTimeout(r, 700)) // frena intentos repetidos
      return res.status(401).json({ error: 'wrong_password' })
    }
    const db = createClient(cfg.url, cfg.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    let setup: string
    try {
      setup = await ensureSchema(db)
    } catch (err) {
      console.error('[admin] setup error:', err)
      setup = 'error'
    }
    if (setup === 'ready' || setup === 'created') {
      try {
        await applyUpgrade()
      } catch (err) {
        console.error('[admin] upgrade error:', err)
      }
    }
    return res.status(200).json({ ...makeToken(key), setup })
  }

  const auth = req.headers.authorization
  const token = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7) : undefined
  if (!verifyToken(token, key)) return res.status(401).json({ error: 'unauthorized' })

  const db = createClient(cfg.url, cfg.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

  switch (action) {
    case 'state': {
      const { data, error } = await rpc(db, 'admin_state')
      return error ? rpcError(res, error) : res.status(200).json(data)
    }
    case 'draw': {
      const { data, error } = await rpc(db, 'admin_draw')
      return error ? rpcError(res, error) : res.status(200).json(data)
    }
    case 'status': {
      const status = body?.status
      if (status !== 'in_progress' && status !== 'paused' && status !== 'finished') {
        return res.status(400).json({ error: 'invalid_status' })
      }
      const { data, error } = await rpc(db, 'admin_set_status', { p_status: status })
      return error ? rpcError(res, error) : res.status(200).json(data)
    }
    case 'new_game': {
      const name = typeof body?.name === 'string' ? body.name.slice(0, 80) : ''
      const { data, error } = await rpc(db, 'admin_new_game', { p_name: name })
      return error ? rpcError(res, error) : res.status(200).json(data)
    }
    case 'restart': {
      let { data, error } = await rpc(db, 'admin_restart_game')
      if (error && /admin_restart_game|PGRST202|could not find the function/i.test(error)) {
        // La base es de antes de esta función: se agrega sola y se reintenta.
        try {
          if (await applyUpgrade()) {
            for (let i = 0; i < 10; i++) {
              await new Promise((r) => setTimeout(r, 600))
              ;({ data, error } = await rpc(db, 'admin_restart_game'))
              if (!error || !/admin_restart_game|PGRST202|could not find the function/i.test(error)) break
            }
          }
        } catch (err) {
          console.error('[admin] upgrade error:', err)
        }
      }
      return error ? rpcError(res, error) : res.status(200).json(data)
    }
    default:
      return res.status(400).json({ error: 'unknown_action' })
  }
}

function safeJson(s: string): unknown {
  try { return JSON.parse(s) } catch { return undefined }
}
