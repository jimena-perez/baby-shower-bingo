/**
 * Pruebas de integración contra un Supabase real (local o en la nube) y el
 * servidor de la app (/api/admin). Ejecutar con:
 *   SUPABASE_URL=... SUPABASE_ANON_KEY=... SUPABASE_SERVICE_ROLE_KEY=... \
 *   APP_URL=http://127.0.0.1:5173 ADMIN_PASSWORD=... npx vitest run tests/integration.test.ts
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'
import { validateCard } from '../src/lib/bingo'

const URL = process.env.SUPABASE_URL!
const ANON = process.env.SUPABASE_ANON_KEY!
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!
const APP = process.env.APP_URL ?? 'http://127.0.0.1:5173'
const PASSWORD = process.env.ADMIN_PASSWORD!

const PLAYERS = 60

const anon = () => createClient(URL, ANON, { auth: { persistSession: false } })
const token = () => randomBytes(32).toString('hex')
const code = () => randomBytes(6).toString('base64url').toUpperCase().replace(/[^A-Z0-9]/g, 'X').slice(0, 8)

async function admin(action: string, extra: Record<string, unknown> = {}, tok?: string) {
  const res = await fetch(`${APP}/api/admin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: `Bearer ${tok}` } : {}) },
    body: JSON.stringify({ action, ...extra }),
  })
  return { status: res.status, body: (await res.json()) as any }
}

let adminToken = ''
let db: SupabaseClient

type Joined = { token: string; recovery: string; player: any }
const joined: Joined[] = []

beforeAll(async () => {
  db = anon()
  const login = await admin('login', { password: PASSWORD })
  expect(login.status).toBe(200)
  adminToken = login.body.token
  const g = await admin('new_game', { name: 'Prueba automática' }, adminToken)
  expect(g.status).toBe(200)
})

describe('seguridad del administrador', () => {
  it('rechaza contraseña incorrecta', async () => {
    const r = await admin('login', { password: 'equivocada' })
    expect(r.status).toBe(401)
    expect(r.body.token).toBeUndefined()
  })
  it('rechaza acciones sin token o con token falso', async () => {
    expect((await admin('draw')).status).toBe(401)
    expect((await admin('draw', {}, 'abc.def')).status).toBe(401)
    const forged = Buffer.from(JSON.stringify({ exp: Date.now() + 1e9, v: 1 })).toString('base64url') + '.AAAA'
    expect((await admin('draw', {}, forged)).status).toBe(401)
  })
  it('la clave pública no puede ejecutar funciones de administrador', async () => {
    for (const fn of ['admin_draw', 'admin_state', 'admin_new_game', 'admin_set_status']) {
      const { error } = await db.rpc(fn, fn === 'admin_set_status' ? { p_status: 'finished' } : fn === 'admin_new_game' ? { p_name: 'x' } : {})
      expect(error, fn).toBeTruthy()
    }
  })
  it('la clave pública no puede leer ni escribir tablas protegidas', async () => {
    const { data: players, error: pErr } = await db.from('players').select('*')
    expect(pErr || (players ?? []).length === 0).toBeTruthy()
    const { data: g } = await db.from('games').select('id').eq('is_current', true).single()
    const ins = await db.from('draws').insert({ game_id: g!.id, number: 5, seq: 1 })
    expect(ins.error).toBeTruthy()
    const upd = await db.from('games').update({ status: 'finished' }).eq('id', g!.id).select()
    expect(upd.error || (upd.data ?? []).length === 0).toBeTruthy()
    const { data: still } = await db.from('games').select('status').eq('id', g!.id).single()
    expect(still!.status).toBe('waiting')
  })
})

describe(`registro de ${PLAYERS} jugadores simultáneos`, () => {
  it('todos se registran a la vez y reciben cartones distintos y válidos', async () => {
    const t0 = Date.now()
    const results = await Promise.all(
      Array.from({ length: PLAYERS }, async (_, i) => {
        const t = token()
        const r = code()
        const { data, error } = await anon().rpc('join_game', { p_token: t, p_name: `Invitado ${i + 1}`, p_recovery: r })
        expect(error).toBeNull()
        return { token: t, recovery: r, player: data }
      }),
    )
    joined.push(...results)
    console.log(`  ${PLAYERS} registros simultáneos en ${Date.now() - t0} ms`)
    const keys = new Set(results.map((r) => JSON.stringify(r.player.card)))
    expect(keys.size).toBe(PLAYERS)
    for (const r of results) expect(validateCard(r.player.card)).toEqual([])
    const st = await admin('state', {}, adminToken)
    expect(st.body.players.length).toBe(PLAYERS)
  })

  it('el mismo dispositivo no se registra dos veces (ni con solicitudes simultáneas)', async () => {
    const t = token()
    const r = code()
    const many = await Promise.all(Array.from({ length: 8 }, () => anon().rpc('join_game', { p_token: t, p_name: 'Repetida', p_recovery: r })))
    const ids = new Set(many.map((m) => m.data?.id))
    expect(many.every((m) => !m.error)).toBe(true)
    expect(ids.size).toBe(1)
    joined.push({ token: t, recovery: r, player: many[0].data })
  })

  it('valida nombres en el servidor', async () => {
    const { error } = await db.rpc('join_game', { p_token: token(), p_name: '   ', p_recovery: code() })
    expect(error?.message).toContain('invalid_name')
    const long = await db.rpc('join_game', { p_token: token(), p_name: 'x'.repeat(41), p_recovery: code() })
    expect(long.error?.message).toContain('invalid_name')
  })
})

describe('marcas personales', () => {
  it('se guardan y se recuperan al volver a entrar', async () => {
    const me = joined[0]
    const marks = Array.from({ length: 25 }, (_, i) => i % 3 === 0)
    const { error } = await db.rpc('set_marks', { p_token: me.token, p_marks: marks })
    expect(error).toBeNull()
    const { data } = await anon().rpc('get_my_player', { p_token: me.token })
    expect(data.marks).toEqual(marks)
    expect(data.card).toEqual(me.player.card)
  })
  it('reiniciar solo afecta al propio cartón', async () => {
    const a = joined[1]
    const b = joined[2]
    const marked = Array.from({ length: 25 }, (_, i) => i < 10)
    await db.rpc('set_marks', { p_token: a.token, p_marks: marked })
    await db.rpc('set_marks', { p_token: b.token, p_marks: marked })
    await db.rpc('set_marks', { p_token: a.token, p_marks: Array(25).fill(false) })
    const ra = (await db.rpc('get_my_player', { p_token: a.token })).data
    const rb = (await db.rpc('get_my_player', { p_token: b.token })).data
    expect(ra.marks.every((m: boolean) => !m)).toBe(true)
    expect(ra.card).toEqual(a.player.card) // mismo cartón
    expect(ra.id).toBe(a.player.id) // misma identidad
    expect(rb.marks).toEqual(marked)
    const { data: g } = await db.from('games').select('status').eq('is_current', true).single()
    expect(g!.status).toBe('waiting') // la partida no se reinició
  })
  it('no se puede tocar el cartón de otro sin su identificador', async () => {
    const { error } = await db.rpc('set_marks', { p_token: token(), p_marks: Array(25).fill(true) })
    expect(error?.message).toContain('player_not_found')
    const bad = await db.rpc('set_marks', { p_token: joined[0].token, p_marks: [true, false] })
    expect(bad.error?.message).toContain('invalid_marks')
  })
  it('el código de recuperación pasa el cartón a otro navegador', async () => {
    const me = joined[3]
    const newTok = token()
    const { data, error } = await anon().rpc('recover_player', { p_recovery: me.recovery.toLowerCase(), p_new_token: newTok })
    expect(error).toBeNull()
    expect(data.id).toBe(me.player.id)
    expect((await db.rpc('get_my_player', { p_token: newTok })).data.id).toBe(me.player.id)
    expect((await db.rpc('get_my_player', { p_token: me.token })).data).toBeNull()
    me.token = newTok
    const wrong = await db.rpc('recover_player', { p_recovery: 'ZZZZZZZZ', p_new_token: token() })
    expect(wrong.error?.message).toContain('recovery_not_found')
  })
})

describe('tómbola y sincronización en tiempo real', () => {
  const listeners: { client: SupabaseClient; got: number[] }[] = []

  beforeAll(async () => {
    // 50 "celulares" escuchando en tiempo real, como en la app.
    await Promise.all(
      Array.from({ length: 50 }, async () => {
        const client = anon()
        const entry = { client, got: [] as number[] }
        // Espera a que Realtime confirme la suscripción a la base de datos.
        await new Promise<void>((resolve, reject) => {
          client
            .channel('bingo-live')
            .on('system', {}, (p: any) => p?.extension === 'postgres_changes' && p?.status === 'ok' && resolve())
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'draws' }, (p) => entry.got.push((p.new as any).number))
            .subscribe((s) => (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' ? reject(new Error(s)) : null))
        })
        listeners.push(entry)
      }),
    )
  }, 60_000)

  afterAll(async () => {
    await Promise.all(listeners.map((l) => l.client.removeAllChannels()))
  })

  it('no se puede sacar número antes de iniciar', async () => {
    const r = await admin('draw', {}, adminToken)
    expect(r.status).toBe(409)
    expect(r.body.error).toBe('game_not_running')
  })

  it('cada número llega a los 50 jugadores en tiempo real', async () => {
    expect((await admin('status', { status: 'in_progress' }, adminToken)).status).toBe(200)
    await new Promise((r) => setTimeout(r, 1500))
    const t0 = Date.now()
    const r = await admin('draw', {}, adminToken)
    expect(r.status).toBe(200)
    const n = r.body.number
    const deadline = Date.now() + 8000
    while (Date.now() < deadline && listeners.some((l) => !l.got.includes(n))) await new Promise((res) => setTimeout(res, 50))
    const ok = listeners.filter((l) => l.got.includes(n)).length
    console.log(`  número ${n}: lo recibieron ${ok}/50 jugadores en ${Date.now() - t0} ms`)
    expect(ok).toBe(50)
  }, 20_000)

  it('pausa bloquea la tómbola y reanudar la habilita', async () => {
    expect((await admin('status', { status: 'paused' }, adminToken)).status).toBe(200)
    expect((await admin('draw', {}, adminToken)).body.error).toBe('game_not_running')
    expect((await admin('status', { status: 'in_progress' }, adminToken)).status).toBe(200)
  })

  it('saca los 75 números sin repetir, aun con clics simultáneos, y luego se bloquea', async () => {
    // 10 extracciones a la vez para probar la concurrencia
    const burst = await Promise.all(Array.from({ length: 10 }, () => admin('draw', {}, adminToken)))
    expect(burst.every((b) => b.status === 200)).toBe(true)
    for (;;) {
      const r = await admin('draw', {}, adminToken)
      if (r.status !== 200) {
        expect(r.body.error).toBe('no_numbers_left')
        break
      }
    }
    const st = await admin('state', {}, adminToken)
    const nums: number[] = st.body.draws.map((d: any) => d.number)
    expect(nums.length).toBe(75)
    expect(new Set(nums).size).toBe(75)
    expect([...nums].sort((a, b) => a - b)).toEqual(Array.from({ length: 75 }, (_, i) => i + 1))
    expect(st.body.draws.map((d: any) => d.seq)).toEqual(Array.from({ length: 75 }, (_, i) => i + 1))
    // Las marcas no se tocaron solas (no hay marcado automático)
    const p = (await db.rpc('get_my_player', { p_token: joined[5].token })).data
    expect(p.marks.every((m: boolean) => !m)).toBe(true)
    await new Promise((r) => setTimeout(r, 2000))
    const complete = listeners.filter((l) => new Set(l.got).size === 75).length
    console.log(`  ${complete}/50 jugadores recibieron los 75 números en tiempo real`)
    expect(complete).toBe(50)
  }, 60_000)

  it('finalizar y nueva partida: los cartones viejos no pasan a la nueva', async () => {
    expect((await admin('status', { status: 'finished' }, adminToken)).status).toBe(200)
    const late = await db.rpc('join_game', { p_token: token(), p_name: 'Tarde', p_recovery: code() })
    expect(late.error?.message).toContain('game_finished')
    expect((await admin('new_game', { name: 'Segunda ronda' }, adminToken)).status).toBe(200)
    expect((await db.rpc('get_my_player', { p_token: joined[0].token })).data).toBeNull()
    const again = await db.rpc('join_game', { p_token: joined[0].token, p_name: 'Invitado 1', p_recovery: joined[0].recovery })
    expect(again.error).toBeNull()
    expect(again.data.id).not.toBe(joined[0].player.id)
    expect(validateCard(again.data.card)).toEqual([])
    const st = await admin('state', {}, adminToken)
    expect(st.body.game.name).toBe('Segunda ronda')
    expect(st.body.draws.length).toBe(0)
  })
})
