import { createFreebuffAuth, isSameOriginRequest } from '@freebuff/auth'
import { baseHeaders, cleanText, cspFor, isCoverUrl, sanitizeSave, scriptHash } from './security.js'

let auth
let app
let schemaDone = false
const DZ = 'https://api.deezer.com'
const SAVE_MAX = 20000

function setup(env) {
  auth ??= createFreebuffAuth({
    clientId: env.FREEBUFF_CLIENT_ID,
    issuer: env.FREEBUFF_ISSUER,
    baseUrl: env.APP_ORIGIN,
    allowInsecureLocalhost: env.APP_ORIGIN.startsWith('http://localhost'),
  })
  const a = auth
  app ??= a.wrap(async (request, env) => {
    const url = new URL(request.url)
    const p = url.pathname
    if (p === '/api/leaderboard' && request.method === 'GET') return leaderboard(request, env, url, a)
    if (p === '/api/score' && request.method === 'POST') return postScore(request, env, a)
    if (p === '/api/save' && request.method === 'GET') return getSave(request, env, a)
    if (p === '/api/save' && request.method === 'POST') return putSave(request, env, a)
    if (p === '/api/music/search' && request.method === 'GET') return musicSearch(url)
    if (p === '/api/music/audio' && request.method === 'GET') return musicAudio(url)
    if (p.startsWith('/api/')) return json({ error: 'not found' }, 404)
    return env.ASSETS.fetch(request)
  })
  return app
}

async function musicSearch(url) {
  const q = cleanText(url.searchParams.get('q') || '', 80)
  if (!q) return json({ tracks: [] })
  try {
    const r = await fetch(`${DZ}/search?q=${encodeURIComponent(q)}&limit=12`, { signal: AbortSignal.timeout(8000) })
    if (!r.ok) return json({ error: 'search' }, 502)
    const j = await r.json()
    const tracks = (Array.isArray(j && j.data) ? j.data : [])
      .filter((t) => t && Number.isInteger(t.id) && t.id > 0 && t.preview)
      .map((t) => ({
        id: t.id,
        title: cleanText(t.title, 80),
        artist: cleanText(t.artist && t.artist.name, 80),
        album: cleanText(t.album && t.album.title, 80),
        cover: isCoverUrl(t.album && t.album.cover_medium) ? t.album.cover_medium : '',
        dur: Number(t.duration) || 0,
      }))
    return json({ tracks })
  } catch (e) {
    return json({ error: 'search' }, 502)
  }
}

async function musicAudio(url) {
  const id = url.searchParams.get('id') || ''
  if (!/^\d{1,12}$/.test(id)) return json({ error: 'id' }, 400)
  try {
    const tr = await fetch(`${DZ}/track/${id}`, { signal: AbortSignal.timeout(8000) })
    if (!tr.ok) return json({ error: 'track' }, 502)
    const j = await tr.json()
    const pv = j && typeof j.preview === 'string' ? j.preview : ''
    if (!/^https:\/\/(cdns|cdnt)-preview\.dzcdn\.net\//.test(pv)) return json({ error: 'preview' }, 502)
    const ar = await fetch(pv, { signal: AbortSignal.timeout(15000) })
    if (!ar.ok || !ar.body) return json({ error: 'audio' }, 502)
    return new Response(ar.body, { status: 200, headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=3600' } })
  } catch (e) {
    return json({ error: 'audio' }, 502)
  }
}

async function ensureSchema(env) {
  if (schemaDone) return
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS scores (sub TEXT NOT NULL, diff INTEGER NOT NULL, name TEXT NOT NULL, score INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (sub, diff))'),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_scores_board ON scores (diff, score DESC, updated_at ASC)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS saves (sub TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)'),
  ])
  schemaDone = true
}

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

async function rankOf(env, diff, score) {
  const r = await env.DB.prepare('SELECT COUNT(*) + 1 AS rank FROM scores WHERE diff = ? AND score > ?').bind(diff, score).first()
  return r ? r.rank : 1
}

async function leaderboard(request, env, url, a) {
  await ensureSchema(env)
  const raw = parseInt(url.searchParams.get('diff') || '1', 10)
  const diff = Number.isInteger(raw) && raw >= 0 && raw <= 2 ? raw : 1
  const user = await a.getUser(request)
  const res = await env.DB.prepare('SELECT name, score, sub FROM scores WHERE diff = ? ORDER BY score DESC, updated_at ASC LIMIT 10').bind(diff).all()
  const top = (res.results || []).map((r) => ({ name: r.name, score: r.score, me: !!user && r.sub === user.sub }))
  let me = null
  if (user) {
    const row = await env.DB.prepare('SELECT score FROM scores WHERE sub = ? AND diff = ?').bind(user.sub, diff).first()
    if (row) me = { score: row.score, rank: await rankOf(env, diff, row.score) }
  }
  return json({ diff, top, me })
}

async function postScore(request, env, a) {
  if (!isSameOriginRequest(request, env.APP_ORIGIN)) return json({ error: 'origin' }, 403)
  const user = await a.getUser(request)
  if (!user) return json({ error: 'signin' }, 401)
  let body
  try {
    body = await request.json()
  } catch {
    return json({ error: 'json' }, 400)
  }
  const diff = body && body.diff
  const score = body && body.score
  if (!Number.isInteger(diff) || diff < 0 || diff > 2 || !Number.isInteger(score) || score < 1 || score > 5000) {
    return json({ error: 'data' }, 400)
  }
  await ensureSchema(env)
  const name = cleanText(user.name, 24) || 'Joueur'
  await env.DB.prepare(
    'INSERT INTO scores (sub, diff, name, score, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(sub, diff) DO UPDATE SET name = excluded.name, score = excluded.score, updated_at = excluded.updated_at WHERE excluded.score > scores.score'
  ).bind(user.sub, diff, name, score, Date.now()).run()
  const row = await env.DB.prepare('SELECT score FROM scores WHERE sub = ? AND diff = ?').bind(user.sub, diff).first()
  const best = row ? row.score : score
  return json({ ok: true, best, rank: await rankOf(env, diff, best) })
}

async function getSave(request, env, a) {
  const user = await a.getUser(request)
  if (!user) return json({ error: 'signin' }, 401)
  await ensureSchema(env)
  const row = await env.DB.prepare('SELECT data, updated_at FROM saves WHERE sub = ?').bind(user.sub).first()
  let save = null
  if (row) {
    try {
      save = sanitizeSave(JSON.parse(row.data)) || null
    } catch {
      save = null
    }
  }
  return json({ save, updatedAt: row ? row.updated_at : null })
}

async function putSave(request, env, a) {
  if (!isSameOriginRequest(request, env.APP_ORIGIN)) return json({ error: 'origin' }, 403)
  const user = await a.getUser(request)
  if (!user) return json({ error: 'signin' }, 401)
  let raw
  try {
    raw = await request.text()
  } catch {
    return json({ error: 'body' }, 400)
  }
  if (raw.length > SAVE_MAX) return json({ error: 'size' }, 413)
  let body
  try {
    body = JSON.parse(raw)
  } catch {
    return json({ error: 'json' }, 400)
  }
  const save = sanitizeSave(body)
  if (!save) return json({ error: 'data' }, 400)
  await ensureSchema(env)
  const now = Date.now()
  await env.DB.prepare(
    'INSERT INTO saves (sub, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(sub) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at'
  ).bind(user.sub, JSON.stringify(save), now).run()
  return json({ ok: true, updatedAt: now })
}

// Add security headers. HTML pages get a CSP whose script hash matches the served page.
async function harden(res, headOnly) {
  const ct = res.headers.get('content-type') || ''
  const isHtml = ct.includes('text/html')
  let body = res.body
  if (isHtml && body && !headOnly) {
    const html = await res.text()
    const h = baseHeaders(res)
    h.set('Content-Security-Policy', cspFor(await scriptHash(html)))
    h.delete('Content-Length')
    return new Response(html, { status: res.status, statusText: res.statusText, headers: h })
  }
  return new Response(body, { status: res.status, statusText: res.statusText, headers: baseHeaders(res) })
}

export default {
  async fetch(request, env) {
    const res = await setup(env)(request, env)
    return harden(res, request.method === 'HEAD')
  },
}
