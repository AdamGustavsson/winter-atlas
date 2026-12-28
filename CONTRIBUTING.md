# Contributing to Mont Blanc · Winter Atlas

[Open an issue](https://github.com/AdamGustavsson/winter-atlas/issues/new) to report a bug, suggest a feature or flag a map correction. Include the affected view URL, what you expected and what you saw. For rendering problems, add your browser, device and a screenshot if possible.

## Start a change

[Fork the repository](https://github.com/AdamGustavsson/winter-atlas/fork). Clone your fork and create a branch from an up-to-date `main`. Replace `YOUR-USERNAME` with your GitHub username.

```sh
git clone https://github.com/YOUR-USERNAME/winter-atlas.git
cd winter-atlas
git switch -c my-change main
```

For a documentation-only change, preview the Markdown and check the links. You can also edit a file on GitHub and propose a change from your fork.

## Check the viewer

Use Node.js 22 or newer, npm and Python 3. Run these commands from the repository root after editing the source.

```sh
npm ci
npm run build
npm test
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the local atlas](http://127.0.0.1:8000/) in a WebGL2 browser. Visit the views you changed and check the relevant controls. Stop the server with Ctrl+C.

- **Viewer code** — Edit the source and commit the regenerated `dist/app.js` with it. The release build checks for differences.
- **Routes or terrain** — Also run `python3 tools/check.py` with NumPy, Pillow and SciPy installed. See [Verification](README.md#verification) for what it checks.
- **Data or media** — Include the source, license, attribution and any modifications. Update the relevant credits in `dist/`. Everything in that directory is public.

Original code contributions use [GPL-3.0-only](LICENSE). See [License and credits](README.md#license-and-credits) for third-party terms.

## Submit a pull request

Review the diff, commit the intended files and push your branch with `git push -u origin my-change`. On the [comparison page](https://github.com/AdamGustavsson/winter-atlas/compare), choose **compare across forks**. Set the base to `AdamGustavsson/winter-atlas:main` and the head to your fork and branch.

Describe the change, list the checks you ran and link any related issue. For visual changes, include an affected view such as [Midi Z](https://mont-blanc-winter-atlas.pages.dev/#midi-z) and before-and-after screenshots when useful. Push follow-up commits to the same branch to update the PR.

No deployment credentials are needed. The [release workflow](README.md#production-releases) starts after the owner merges the PR. The owner then reviews and approves production separately.
