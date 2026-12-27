import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanText, isTrackId, isCoverUrl, sanitizeSave, cspFor, scriptHash } from '../src/security.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const html = readFileSync(join(root, 'public/index.html'), 'utf8')
const distPath = join(root, 'dist/worker.js')

test('cleanText removes control characters and caps length', () => {
  assert.equal(cleanText('  a\u0000b\nc\u2028  '), 'abc')
  assert.equal(cleanText(null), '')
  assert.equal(cleanText('x'.repeat(200), 24).length, 24)
})

test('isTrackId accepts game ids and rejects markup or spaces', () => {
  for (const ok of ['fur-elise', 'dz1109731', 'u_mb12.ab', 'gold']) assert.equal(isTrackId(ok), true, ok)
  for (const bad of ['<img src=x>', 'a b', '', 'x'.repeat(65), "a'b", null, 12]) assert.equal(isTrackId(bad), false, String(bad))
})

test('isCoverUrl allows only Deezer cover hosts over https', () => {
  assert.equal(isCoverUrl('https://cdn-images.dzcdn.net/images/cover/abc/250x250-000000-80-0-0.jpg'), true)
  assert.equal(isCoverUrl('https://e-cdns-images.dzcdn.net/images/cover/abc/250x250.jpg'), true)
  for (const bad of ['javascript:alert(1)', 'http://cdn-images.dzcdn.net/x.jpg', 'https://cdn-images.dzcdn.net.evil.com/x.jpg', 'https://evil.com/cdn-images.dzcdn.net/x.jpg', '', null]) {
    assert.equal(isCoverUrl(bad), false, String(bad))
  }
})

test('sanitizeSave keeps known fields, clamps numbers and strips bad ids', () => {
  const s = sanitizeSave({
    app: 'bufftiles', v: 1, best: [12.9, -3, '80', 1e9], gems: 500000,
    favs: ['gold', '<script>', 'gold', 'dz12', 'u_1'], unlock: ['iron-gate-anthem', 'a b'],
    lang: 'de', df: 9, theme: -2, tut: 'x', song: '<img src=x onerror=1>', admin: true, savedAt: 1700000000000,
  })
  assert.deepEqual(s.best, [12, 0, 80])
  assert.equal(s.gems, 99999)
  assert.deepEqual(s.favs, ['gold', 'dz12', 'u_1'])
  assert.deepEqual(s.unlock, ['iron-gate-anthem'])
  assert.equal(s.lang, 'en')
  assert.equal(s.df, 3)
  assert.equal(s.theme, 0)
  assert.equal(s.tut, '')
  assert.equal(s.song, '')
  assert.equal('admin' in s, false)
  assert.equal(s.savedAt, 1700000000000, 'the original save time is kept')
})

test('sanitizeSave rejects malformed payloads and fills defaults', () => {
  for (const bad of [null, [], 'x', {}, { app: 'other', v: 1 }, { app: 'bufftiles', v: 2 }]) assert.equal(sanitizeSave(bad), null)
  const ok = sanitizeSave({ app: 'bufftiles', v: 1 })
  assert.deepEqual(ok.best, [0, 0, 0])
  assert.equal(ok.df, 1)
  assert.equal(ok.theme, 0)
  assert.equal(ok.lang, 'en')
  assert.deepEqual(ok.favs, [])
  assert.ok(Math.abs(ok.savedAt - Date.now()) < 5000, 'a missing save time is filled with now')
})

test('CSP allows the game script by hash only', async () => {
  const hash = await scriptHash(html)
  assert.match(hash, /^'sha256-[A-Za-z0-9+/]{43}='$/)
  const csp = cspFor(hash)
  assert.ok(csp.includes("script-src 'self' " + hash))
  assert.equal(/script-src[^;]*unsafe-inline/.test(csp), false)
  for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'", 'https://cdn-images.dzcdn.net']) assert.ok(csp.includes(d), d)
  assert.equal(await scriptHash('<p>no script</p>'), '')
})

test('game page has one inline script, no inline handlers and no HTML string sinks', () => {
  assert.equal((html.match(/<script\b/g) || []).length, 1)
  assert.equal(/<script\b[^>]*\bsrc=/.test(html), false)
  const markup = html.slice(0, html.indexOf('<script>'))
  assert.equal(/\son[a-z]+\s*=/i.test(markup), false)
  assert.equal(/javascript:/i.test(markup), false)
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'))
  for (const bad of ['eval(', 'new Function(', 'document.write(', 'insertAdjacentHTML', 'outerHTML']) assert.equal(script.includes(bad), false, bad)
  const sinks = [...script.matchAll(/([A-Za-z0-9_$.]+)\.innerHTML\s*=\s*([^;}\n]+)/g)].map((m) => m[1] + '=' + m[2].trim()).sort()
  assert.deepEqual(sinks, ['bpm=EQSVG', 'e=T(e.dataset.ih)'], 'innerHTML is allowed only for the constant EQ icon and the built-in dictionary')
})

test('game page has the save UI wired to /api/save', () => {
  for (const id of ['svSave', 'svLoad', 'svExp', 'svImp', 'svFile', 'svMsg']) assert.ok(html.includes(`id="${id}"`), id)
  assert.ok(html.includes('function applySave('))
  assert.ok(html.includes("fetch('/api/save'"))
})

test('built worker carries the security headers and save routes', () => {
  assert.ok(existsSync(distPath), 'run npm run build first')
  const w = readFileSync(distPath, 'utf8')
  for (const s of ['Content-Security-Policy', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', '/api/save']) assert.ok(w.includes(s), s)
})
