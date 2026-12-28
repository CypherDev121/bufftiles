# Contributing

Thanks for helping improve BuffTiles. Every change and every new feature goes through GitHub.

## 1. Set up

```bash
gh auth login          # once, with the GitHub CLI
npm install
npm run dev            # http://localhost:8787
```

## 2. Open a request

- Bug: **Issues → Bug report** tab.
- New feature: **Issues → Feature request**.
- Security vulnerability: see [SECURITY.md](SECURITY.md), never in a public issue.

Or with the project CLI:

```bash
npm run feature -- my-feature "My new feature"    # branch feat/my-feature + issue
npm run fix -- my-bug "Fix my bug"                 # branch fix/my-bug + issue
```

## 3. Make changes

- One branch = one change.
- The game is in `public/index.html` (inline HTML + CSS + JS, minified). The server is in `src/worker.js`, `src/save.js` and `src/security.js`.
- After any change in `src/`, rebuild: `npm run build` (or `npm run check`, which builds and tests).
- XSS rule: never put external text in `innerHTML`. Use `mk()` / `textContent` / `replaceChildren`.
- Every new value sent to the worker is validated in `src/security.js` and tested in `tests/`.

## 4. Check

```bash
npm run check
```

This command builds `dist/worker.js`, checks the syntax of the game script and runs the security tests.

## 5. Propose

```bash
git add -A
git commit -m "feat: my feature"
npm run pr -- "My new feature"     # push + GitHub pull request
```

GitHub CI (`.github/workflows/ci.yml`) runs `npm run check` on every pull request. Merge into `main` after a green CI.

## 6. Publish a release

```bash
npm run release -- 1.1.0        # tag v1.1.0 + GitHub release with generated notes
```

## CLI commands

| Command | Effect |
| --- | --- |
| `node tools/bt.mjs build` | Build `dist/worker.js` |
| `node tools/bt.mjs check` | Build + syntax + tests |
| `node tools/bt.mjs feature <slug> "Title"` | Branch `feat/<slug>` + GitHub issue |
| `node tools/bt.mjs fix <slug> "Title"` | Branch `fix/<slug>` + GitHub issue |
| `node tools/bt.mjs pr "Title"` | Push + pull request |
| `node tools/bt.mjs release <version>` | Tag + GitHub release |
| `node tools/bt.mjs status` | Git status + GitHub repository |
