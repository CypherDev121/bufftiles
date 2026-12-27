import test from 'node:test'
import assert from 'node:assert/strict'
import { getSave, putSave, SAVE_MAX } from '../src/save.js'

const ORIGIN = 'https://game.example'
const user = { sub: 'user-1', name: 'Tester' }

// Small in-memory stand-in for the D1 table used by src/save.js.
function fakeDB() {
  const rows = new Map()
  return {
    rows,
    prepare(sql) {
      let args = []
      const st = {
        bind(...a) { args = a; return st },
        async run() {
          if (/CREATE TABLE/i.test(sql)) return { success: true }
          if (/INSERT INTO saves/i.test(sql)) {
            rows.set(args[0], { data: args[1], updated_at: args[2] })
            return { success: true }
          }
          throw new Error('unexpected run: ' + sql)
        },
        async first() {
          if (/SELECT data, updated_at FROM saves/i.test(sql)) return rows.get(args[0]) || null
          throw new Error('unexpected first: ' + sql)
        },
      }
      return st
    },
  }
}

const env = { APP_ORIGIN: ORIGIN, DB: fakeDB() }
const authUser = { getUser: async () => user }
const authAnon = { getUser: async () => null }
const GET = () => new Request(ORIGIN + '/api/save')
const POST = (body, headers = {}) => new Request(ORIGIN + '/api/save', {
  method: 'POST',
  headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...headers },
  body: typeof body === 'string' ? body : JSON.stringify(body),
})

test('save routes refuse signed-out users', async () => {
  assert.equal((await getSave(GET(), env, authAnon)).status, 401)
  assert.equal((await putSave(POST({ app: 'bufftiles', v: 1 }), env, authAnon)).status, 401)
})

test('putSave refuses a foreign origin before reading the body', async () => {
  const r = await putSave(POST({ app: 'bufftiles', v: 1 }, { Origin: 'https://evil.example' }), env, authUser)
  assert.equal(r.status, 403)
})

test('putSave rejects bad, oversized and unknown payloads', async () => {
  assert.equal((await putSave(POST('{not json'), env, authUser)).status, 400)
  assert.equal((await putSave(POST({ app: 'other', v: 1 }), env, authUser)).status, 400)
  assert.equal((await putSave(POST({ app: 'bufftiles', v: 1, pad: 'x'.repeat(SAVE_MAX + 10) }), env, authUser)).status, 413)
})

test('save round-trip stores sanitized data and keeps the save time', async () => {
  const empty = await (await getSave(GET(), env, authUser)).json()
  assert.equal(empty.save, null)

  const savedAt = 1700000000000
  const r = await putSave(POST({
    app: 'bufftiles', v: 1, savedAt,
    best: [120, 80, 40], gems: 999999, favs: ['gold', '<img src=x onerror=1>', 'dz123', 'gold'],
    unlock: ['iron-gate-anthem', 'bad id'], lang: 'fr', df: 3, theme: 2, tut: '1', song: 'gold',
    injected: '<script>window.xss=1</script>',
  }), env, authUser)
  assert.equal(r.status, 200)
  const ok = await r.json()
  assert.equal(ok.ok, true)
  assert.equal(typeof ok.updatedAt, 'number')
  assert.equal(env.DB.rows.size, 1)

  const loaded = await (await getSave(GET(), env, authUser)).json()
  assert.deepEqual(loaded.save, {
    app: 'bufftiles', v: 1, savedAt,
    best: [120, 80, 40], gems: 99999, favs: ['gold', 'dz123'], unlock: ['iron-gate-anthem'],
    lang: 'fr', df: 3, theme: 2, tut: '1', song: 'gold',
  })
  assert.equal(typeof loaded.updatedAt, 'number')
  const raw = env.DB.rows.get('user-1').data
  assert.equal(raw.includes('script'), false)
  assert.equal(raw.includes('injected'), false)

  // A second save overwrites the first one (one save per account).
  const r2 = await putSave(POST({ app: 'bufftiles', v: 1, best: [5, 0, 0], gems: 1 }), env, authUser)
  assert.equal(r2.status, 200)
  assert.equal(env.DB.rows.size, 1)
  const again = await (await getSave(GET(), env, authUser)).json()
  assert.deepEqual(again.save.best, [5, 0, 0])
  assert.equal(again.save.gems, 1)
})

test('save responses are private and not cached', async () => {
  const r = await getSave(GET(), env, authUser)
  assert.equal(r.headers.get('cache-control'), 'private, no-store')
})
