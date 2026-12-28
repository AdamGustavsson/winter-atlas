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

## Preview an external PR

Review **Files changed** on GitHub first. Look at source changes, the bundled viewer, dependencies, install scripts and workflow edits. A documentation-only PR usually needs just a Markdown preview.

For unfamiliar code, use a disposable VM with a clean browser inside it. Keep personal accounts, tokens, SSH agents and shared host folders out of the VM. Use a public clone without signing in. Replace `123` with the PR number and run these commands inside the VM.

```sh
PR=123
git clone --depth 1 https://github.com/AdamGustavsson/winter-atlas.git
cd winter-atlas
git fetch --depth 1 origin "refs/pull/$PR/head"
git switch --detach FETCH_HEAD
git rev-parse HEAD
git ls-files -s dist | grep '^120000 ' || true
```

Compare the commit ID with the latest commit on the PR. If the last command lists symbolic links, stop and inspect their targets before serving files. Disconnect the VM from the network for an offline preview. From the repository root, run

```sh
python3 -I -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the viewer](http://127.0.0.1:8000/) in the VM’s browser. Check the affected view with WebGL2 enabled. This previews the submitted bundle only. If the contributor changed source without rebuilding, the preview may be stale.

For a source check, run the [build and tests](#check-the-viewer) in an isolated environment with package access. Installation and tests can execute contributor code. Run `git diff --exit-code -- dist` after rebuilding to check for differences. Recheck the commit ID before merging and review new commits if it changed. Discard the VM after testing.
