# 🎵 BuffTiles

**Open-source arcade rhythm game (Tiles Hop style) for PC and mobile browsers.**

Hop from tile to tile on the beat of the music. 38 songs (classics, EDM, country, rap, reggae, hardstyle, BPM Rush 200–900 BPM), 3 difficulties, an interactive tutorial, Perfect / Great / Good / Bad / Miss judgments, gems, 5 game themes, an online leaderboard and a music search. Play: **https://bufftiles-vhqjrw.freebuff.site**

License: [MIT](LICENSE) for the code. The songs in `public/songs/` are CC0 tracks and original tracks (WSOS Live Studio, wsos.app), free to reuse.

## Features

- 🎮 38 songs + import your own MP3 files (stored in the browser) + music search (official 30 s Deezer previews).
- 🌐 English / French interface.
- 🏆 Online leaderboard with a Freebuff account.
- 💾 Saves: JSON file export / import and save on the Freebuff account (scores, gems, favorites, unlocked songs, settings).
- 🛡️ XSS security: hash-based strict CSP, `textContent` rendering, all inputs validated. See [SECURITY.md](SECURITY.md).

## Run the project

```bash
npm install
npm run dev        # http://localhost:8787
```

The game is a single file `public/index.html` (inline HTML + CSS + JS). The server is a Cloudflare Worker (`src/worker.js`, `src/save.js` + `src/security.js`), built into `dist/worker.js`.

```bash
npm run build      # esbuild src/worker.js -> dist/worker.js
npm run check      # build + game script syntax + security tests
```

## Worker API

| Route | Method | Role |
| --- | --- | --- |
| `/api/leaderboard?diff=0..2` | GET | Top 10 and the player's rank |
| `/api/score` | POST | Send a score (Freebuff session, same origin, 1–5000) |
| `/api/save` | GET | Load the account save (Freebuff session) |
| `/api/save` | POST | Save to the account (session + same origin, 20 KB max, filtered fields) |
| `/api/music/search?q=` | GET | Deezer search (12 tracks, cleaned text, checked artwork) |
| `/api/music/audio?id=` | GET | 30 s Deezer preview (official preview hosts only) |

## Structure

```
public/            game (index.html), songs, artwork, icons, manifest
src/worker.js      Cloudflare Worker: routes, leaderboard, music, headers
src/save.js        account save routes (/api/save)
src/security.js    pure security functions (validation, CSP, hash)
tests/             node:test tests (security, XSS guards)
tools/bt.mjs       project CLI (build, check, feature, fix, pr, release)
.github/           CI, issue and pull request templates, Dependabot
```

## Contributing

Every change and every new feature goes through a GitHub issue and a pull request.
Read [CONTRIBUTING.md](CONTRIBUTING.md). The `tools/bt.mjs` CLI automates everything:

```bash
npm run feature -- my-feature "My new feature"   # branch + GitHub issue
# ... code, then:
npm run check
git add -A && git commit -m "feat: my feature"
npm run pr -- "My new feature"                    # push + pull request
npm run release -- 1.1.0                          # tag + GitHub release
```

## Security

See [SECURITY.md](SECURITY.md). To report a vulnerability: GitHub private report, no public issue.
