# Contribuer / Contributing

Merci de vouloir améliorer BuffTiles. Chaque modification et chaque nouvelle fonctionnalité passe par GitHub.

## 1. Préparer

```bash
gh auth login          # une fois, avec le GitHub CLI
npm install
npm run dev            # http://localhost:8787
```

## 2. Ouvrir une demande

- Bug : onglet **Issues → Bug report**.
- Nouvelle fonctionnalité : **Issues → Feature request**.
- Faille de sécurité : voir [SECURITY.md](SECURITY.md), jamais en issue publique.

Ou avec le CLI du projet :

```bash
npm run feature -- ma-fonction "Ma nouvelle fonctionnalité"   # branche feat/ma-fonction + issue
npm run fix -- mon-bug "Corriger mon bug"                     # branche fix/mon-bug + issue
```

## 3. Modifier

- Une branche = une modification.
- Le jeu est dans `public/index.html` (HTML + CSS + JS inline, minifié). Le serveur est dans `src/worker.js`, `src/save.js` et `src/security.js`.
- Après toute modification de `src/`, reconstruis : `npm run build` (ou `npm run check`, qui construit et teste).
- Règle XSS : jamais de texte externe dans `innerHTML`. Utilise `mk()` / `textContent` / `replaceChildren`.
- Toute nouvelle donnée envoyée au worker est validée dans `src/security.js` et testée dans `tests/`.

## 4. Vérifier

```bash
npm run check
```

Cette commande construit `dist/worker.js`, vérifie la syntaxe du script du jeu et lance les tests de sécurité.

## 5. Proposer

```bash
git add -A
git commit -m "feat: ma fonctionnalité"
npm run pr -- "Ma nouvelle fonctionnalité"     # push + pull request GitHub
```

La CI GitHub (`.github/workflows/ci.yml`) relance `npm run check` sur chaque pull request. Le merge dans `main` se fait après une CI verte.

## 6. Publier une version

```bash
npm run release -- 1.1.0        # tag v1.1.0 + release GitHub avec notes générées
```

## Commandes du CLI

| Commande | Effet |
| --- | --- |
| `node tools/bt.mjs build` | Construit `dist/worker.js` |
| `node tools/bt.mjs check` | Build + syntaxe + tests |
| `node tools/bt.mjs feature <slug> "Titre"` | Branche `feat/<slug>` + issue GitHub |
| `node tools/bt.mjs fix <slug> "Titre"` | Branche `fix/<slug>` + issue GitHub |
| `node tools/bt.mjs pr "Titre"` | Push + pull request |
| `node tools/bt.mjs release <version>` | Tag + release GitHub |
| `node tools/bt.mjs status` | État git + dépôt GitHub |
