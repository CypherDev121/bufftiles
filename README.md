# 🎵 BuffTiles

**Open-source arcade rhythm game (Tiles Hop style) for PC and mobile browsers.**

Hop from tile to tile on the beat of the music. 38 songs (classics, EDM, country, rap, reggae, hardstyle, BPM Rush 200–900 BPM), 3 difficulties, an interactive tutorial, Perfect / Great / Good / Bad / Miss judgments, gems, 5 game themes, an online leaderboard and a music search. Play: **https://bufftiles-vhqjrw.freebuff.site**

Licence : [MIT](LICENSE) pour le code. Les musiques de `public/songs/` sont des morceaux CC0 et des morceaux originaux (WSOS Live Studio, wsos.app), libres à réutiliser.

## Fonctionnalités

- 🎮 38 morceaux + import de ses propres MP3 (stockés dans le navigateur) + recherche de musiques (extraits officiels Deezer de 30 s).
- 🌐 Interface English / Français.
- 🏆 Classement en ligne avec le compte Freebuff.
- 💾 Sauvegardes : export / import de fichier JSON et sauvegarde sur le compte Freebuff (scores, diamants, favoris, morceaux débloqués, réglages).
- 🛡️ Sécurité XSS : CSP stricte avec hash du script, rendu `textContent`, validation de toutes les entrées. Voir [SECURITY.md](SECURITY.md).

## Lancer le projet

```bash
npm install
npm run dev        # http://localhost:8787
```

Le jeu est un seul fichier `public/index.html` (HTML + CSS + JS inline). Le serveur est un Cloudflare Worker (`src/worker.js`, `src/save.js` + `src/security.js`), construit dans `dist/worker.js`.

```bash
npm run build      # esbuild src/worker.js -> dist/worker.js
npm run check      # build + syntaxe du script du jeu + tests de sécurité
```

## API du worker

| Route | Méthode | Rôle |
| --- | --- | --- |
| `/api/leaderboard?diff=0..2` | GET | Top 10 et rang du joueur |
| `/api/score` | POST | Envoie un score (session Freebuff, même origine, 1–5000) |
| `/api/save` | GET | Charge la sauvegarde du compte (session Freebuff) |
| `/api/save` | POST | Enregistre la sauvegarde du compte (session + même origine, 20 Ko max, champs filtrés) |
| `/api/music/search?q=` | GET | Recherche Deezer (12 titres, texte nettoyé, pochettes vérifiées) |
| `/api/music/audio?id=` | GET | Extrait 30 s Deezer (hôtes de prévisualisation officiels seulement) |

## Structure

```
public/            jeu (index.html), musiques, pochettes, icônes, manifest
src/worker.js      Cloudflare Worker : routes, classement, musique, en-têtes
src/save.js        routes de sauvegarde du compte (/api/save)
src/security.js    fonctions de sécurité pures (validation, CSP, hash)
tests/             tests node:test (sécurité, garde-fous XSS)
tools/bt.mjs       CLI du projet (build, check, feature, fix, pr, release)
.github/           CI, modèles d'issues et de pull request, Dependabot
```

## Contribuer

Toute modification et toute nouvelle fonctionnalité passe par une issue et une pull request GitHub.
Lis [CONTRIBUTING.md](CONTRIBUTING.md). Le CLI `tools/bt.mjs` automatise le tout :

```bash
npm run feature -- ma-fonction "Ma nouvelle fonctionnalité"   # branche + issue GitHub
# ... coder, puis :
npm run check
git add -A && git commit -m "feat: ma fonctionnalité"
npm run pr -- "Ma nouvelle fonctionnalité"                    # push + pull request
npm run release -- 1.1.0                                       # tag + release GitHub
```

## Sécurité

Voir [SECURITY.md](SECURITY.md). Pour signaler une faille : rapport privé GitHub, pas d'issue publique.

## English summary

BuffTiles is an open-source Tiles Hop–style rhythm game: single-file game (`public/index.html`), Cloudflare Worker backend (`src/worker.js`, `src/security.js`), D1 leaderboard and account saves, Deezer preview search. Run `npm install && npm run dev`. All changes go through GitHub issues, branches, pull requests and CI (`npm run check`). XSS defenses: hash-based CSP, `textContent` rendering, strict input validation. Code under MIT; music is CC0/original.
