# Sécurité / Security

## Signaler une faille

N'ouvre pas d'issue publique pour une faille de sécurité.
Ouvre un rapport privé : https://github.com/CypherDev121/bufftiles/security/advisories/new

Do not open a public issue for a vulnerability. Use GitHub private vulnerability reporting.

## Défenses XSS du jeu

- **Rendu sûr** : tout texte venant de l'extérieur (noms de morceaux, résultats de recherche Deezer, noms du classement, fichiers de sauvegarde) est affiché avec `textContent` ou `replaceChildren`. Le jeu n'utilise jamais `eval`, `new Function`, `document.write` ni gestionnaires d'événements dans le HTML.
- **Content-Security-Policy** : le worker ajoute un en-tête CSP à chaque page HTML. Le script inline du jeu est autorisé par son hash SHA-256 exact, pas par `'unsafe-inline'`. Donc un script injecté ou un attribut `onerror=` est bloqué par le navigateur. Images limitées au site et aux pochettes Deezer officielles (`cdn-images.dzcdn.net`, `e-cdns-images.dzcdn.net`).
- **Autres en-têtes** : `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`.
- **Validation serveur** (`src/security.js`) : longueur et caractères de contrôle nettoyés, identifiants de morceaux limités à `[A-Za-z0-9_.-]`, pochettes limitées aux hôtes Deezer en HTTPS, sauvegardes filtrées et bornées (taille max 20 Ko), score limité à 5000.
- **Sauvegardes** : `POST /api/save` exige une session Freebuff et la même origine (`Origin`), `GET /api/save` exige une session. Les réponses sont `Cache-Control: private, no-store`. Les fichiers de sauvegarde importés sont limités à 50 Ko et validés champ par champ.
- **Serveur de musique** : l'audio Deezer est récupéré seulement depuis `cdns-preview.dzcdn.net` / `cdnt-preview.dzcdn.net`. Aucune clé API n'est exposée.
- **Tests** : `npm run check` vérifie la syntaxe du script du jeu, les fonctions de sécurité et les garde-fous statiques (pas de nouvel `innerHTML` non autorisé, pas de gestionnaire inline).

## Versions

La dernière version de la branche `main` reçoit les correctifs de sécurité.
