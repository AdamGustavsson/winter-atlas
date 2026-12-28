# Contributing to Mont Blanc · Winter Atlas

Fork the public repository, branch from `main` in your fork and open a pull request against `AdamGustavsson/winter-atlas:main`. Code contributions use GPL-3.0-only. For assets, document origin, permissions, modifications and attribution.

Use Node.js 22 or newer and Python 3. From the repository root run

```sh
npm ci
npm run build
npm test
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:8000/ in a WebGL2 browser. Include the affected view links and test results in your pull request. Commit the rebuilt dist/app.js with changes to the viewer. For terrain or route changes also run `python3 tools/check.py` with NumPy, Pillow and SciPy installed.

Everything in dist is intended for public access. Keep credentials and private files out of it. Include source credits for new assets. Only the owner can trigger publication by merging a PR into main. Contributors need no Cloudflare access.
