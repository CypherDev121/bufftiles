import { isSameOriginRequest } from '@freebuff/auth'
import { sanitizeSave } from './security.js'

export const SAVE_MAX = 20000

function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

let tableDone = false

export async function ensureSaveTable(env) {
  if (tableDone) return
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS saves (sub TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)').run()
  tableDone = true
}

export async function getSave(request, env, a) {
  const user = await a.getUser(request)
  if (!user) return json({ error: 'signin' }, 401)
  await ensureSaveTable(env)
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

export async function putSave(request, env, a) {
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
  await ensureSaveTable(env)
  const now = Date.now()
  await env.DB.prepare(
    'INSERT INTO saves (sub, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(sub) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at'
  ).bind(user.sub, JSON.stringify(save), now).run()
  return json({ ok: true, updatedAt: now })
}
