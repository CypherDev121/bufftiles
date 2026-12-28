# Security

## Report a vulnerability

Do not open a public issue for a vulnerability.
Open a private report: https://github.com/CypherDev121/bufftiles/security/advisories/new

## Game XSS defenses

- **Safe rendering**: all text from outside (song names, Deezer search results, leaderboard names, save files) is shown with `textContent` or `replaceChildren`. The game never uses `eval`, `new Function`, `document.write` or inline HTML event handlers.
- **Content-Security-Policy**: the worker adds a CSP header to every HTML page. The inline game script is allowed by its exact SHA-256 hash, not by `'unsafe-inline'`. So an injected script or an `onerror=` attribute is blocked by the browser. Images are limited to the site and official Deezer artwork (`cdn-images.dzcdn.net`, `e-cdns-images.dzcdn.net`).
- **Other headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`.
- **Server validation** (`src/security.js`): length and control characters cleaned, song ids limited to `[A-Za-z0-9_.-]`, artwork limited to Deezer hosts over HTTPS, saves filtered and bounded (max 20 KB), score limited to 5000.
- **Saves**: `POST /api/save` requires a Freebuff session and the same origin (`Origin`), `GET /api/save` requires a session. Responses are `Cache-Control: private, no-store`. Imported save files are limited to 50 KB and validated field by field.
- **Music server**: Deezer audio is fetched only from `cdns-preview.dzcdn.net` / `cdnt-preview.dzcdn.net`. No API key is exposed.
- **Tests**: `npm run check` checks the game script syntax, the security functions and the static guards (no new unauthorized `innerHTML`, no inline handler).

## Versions

The latest version of the `main` branch gets security fixes.
