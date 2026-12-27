## What changed

Describe the change or the new feature. Link the issue with `Closes #`.

## How to test

- [ ] `npm run check` passes
- [ ] Tested in the browser (local: `npm run dev` on http://localhost:8787)

## Safety checklist

- [ ] Untrusted text (song names, search results, player names, save files) is rendered with `textContent`, never `innerHTML`
- [ ] New inputs are validated in the client and in the worker (`src/security.js`)
- [ ] No secret, token or private key is added
