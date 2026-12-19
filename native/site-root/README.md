# Root of the site (sargis-ma.github.io)

These files must be served from the **root** of the domain the apps open
(today `https://sargis-ma.github.io/`), not from `/Pawly/`. On GitHub that means
a separate repository named `sargis-ma.github.io` with exactly these files.

- `.well-known/assetlinks.json` – lets the Android apps open the site full-screen.
  Regenerate with `cd native && npm run assetlinks` after adding Play signing keys.
- `.nojekyll` – without it GitHub Pages hides folders that start with a dot.
- `index.html` – sends visitors of the bare domain to `/Pawly/`.

Check: https://sargis-ma.github.io/.well-known/assetlinks.json must open as JSON.
