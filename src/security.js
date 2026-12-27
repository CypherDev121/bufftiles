// BuffTiles security helpers. Pure functions shared by the worker and the tests.

export const SAVE_APP = 'bufftiles'
const ID_RE = /^[A-Za-z0-9_.-]{1,64}$/
const COVER_RE = /^https:\/\/(cdn-images|e-cdns-images)\.dzcdn\.net\/[A-Za-z0-9/_.=-]{1,240}$/

// Text that comes from users or third parties: drop control characters, trim and cap the length.
export function cleanText(v, max = 80) {
  return String(v == null ? '' : v)
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, '')
    .trim()
    .slice(0, max)
}

export function isTrackId(v) {
  return typeof v === 'string' && ID_RE.test(v)
}

// Only Deezer cover images are allowed, on the two official cover hosts.
export function isCoverUrl(u) {
  return typeof u === 'string' && COVER_RE.test(u)
}

export function clampInt(v, lo, hi, dflt) {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.floor(n))) : dflt
}

export function sanitizeList(a, max = 300) {
  if (!Array.isArray(a)) return []
  const out = []
  const seen = new Set()
  for (const x of a) {
    if (!isTrackId(x) || seen.has(x)) continue
    seen.add(x)
    out.push(x)
    if (out.length >= max) break
  }
  return out
}

// Return a new save with only known fields and safe values. Unknown fields are dropped.
export function sanitizeSave(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null
  if (body.app !== SAVE_APP || body.v !== 1) return null
  const best = Array.isArray(body.best) ? body.best : []
  return {
    app: SAVE_APP,
    v: 1,
    savedAt: Number.isFinite(Number(body.savedAt)) && Number(body.savedAt) > 0 ? Math.floor(Number(body.savedAt)) : Date.now(),
    best: [0, 1, 2].map((i) => clampInt(best[i], 0, 5000, 0)),
    gems: clampInt(body.gems, 0, 99999, 0),
    favs: sanitizeList(body.favs),
    unlock: sanitizeList(body.unlock),
    lang: body.lang === 'fr' ? 'fr' : 'en',
    df: clampInt(body.df, 1, 3, 1),
    theme: clampInt(body.theme, 0, 4, 0),
    tut: body.tut === '1' ? '1' : '',
    song: isTrackId(body.song) ? body.song : '',
  }
}

// Content-Security-Policy for the game page. The inline <script> is allowed by its SHA-256 hash only.
export function cspFor(scriptHash) {
  const h = scriptHash ? ' ' + scriptHash : ''
  return [
    "default-src 'self'",
    "script-src 'self'" + h,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://cdn-images.dzcdn.net https://e-cdns-images.dzcdn.net",
    "media-src 'self' data: blob:",
    "connect-src 'self'",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "manifest-src 'self'",
  ].join('; ')
}

export async function scriptHash(html) {
  const m = /<script>([\s\S]*?)<\/script>/.exec(html || '')
  if (!m) return ''
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m[1]))
  const bytes = new Uint8Array(d)
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return "'sha256-" + btoa(bin) + "'"
}

export function baseHeaders(res) {
  const h = new Headers(res.headers)
  h.set('X-Content-Type-Options', 'nosniff')
  h.set('X-Frame-Options', 'DENY')
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()')
  h.set('Cross-Origin-Opener-Policy', 'same-origin')
  return h
}
