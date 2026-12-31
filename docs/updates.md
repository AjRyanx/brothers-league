# Brothers League updates

The desktop app checks the latest GitHub Release 8 seconds after it opens and every 30 minutes while it stays open, and can check on demand with **Game → Check for updates…**. When a newer game bundle is available and its zip has finished uploading, it offers **Update now** or **Later** (**Later** holds for that version until the app is restarted). The update is downloaded into the user's app data, checked for a safe archive layout, installed, and the local game restarts. League saves stay in the existing user data folder. Update checks and installs are logged in `logs/updater.log` in the app's user data folder.

The check reads `https://github.com/<owner>/<repo>/releases/latest` (redirect to the tag), checks the zip with a `HEAD` request, and reads release notes from the release page. It deliberately avoids `api.github.com`: unauthenticated REST API calls are limited to 60 per hour **per public IP address**, which every computer on the same home Wi-Fi shares, and once that runs out GitHub returns 403 and no app can check for updates.

## One-time setup

1. Use the **public** `AjRyanx/brothers-league` repository. Installed copies need to read its releases without signing in.
2. Enable GitHub Actions. The workflow requests `contents: write` through its repository-scoped `GITHUB_TOKEN` to publish release assets.
3. For a local/manual build, use Node `26.14.0`, install the macOS prerequisites listed at the top of `packages/tools/installers.mjs`, then prepare the verified runtime caches:

   ```sh
   npm ci
   npm run prepare:installers
   ```

   CI does these steps on a `macos-14` runner. It pins Node with `.node-version`, fetches Node and Electron from their official distribution URLs, and verifies SHA-256 checksums before building.

## Automated game update

1. Make the game changes and bump the root `package.json` version, for example `0.1.0` to `0.1.1`.
2. Commit and push the source changes to `main`.
3. Create and push a tag with the exact same version:

   ```sh
   git tag v0.1.1
   git push origin v0.1.1
   ```

4. The `Build and publish Brothers League updates` workflow runs automatically. It verifies the tag, builds the installers and update bundle, then publishes the versioned game bundle to GitHub Releases.
5. Check the workflow run and the new release in GitHub. Players on the update-enabled app get the prompt on launch, or can choose **Game → Check for updates**.

Routine releases upload the game bundle, not platform installers. To publish new Mac and Windows installers for a desktop-shell, Electron, Node runtime, or native-permission change, open the workflow's **Run workflow** form at the matching `v<VERSION>` tag and enable `publish_installers`.

## Manual fallback

On a Mac with the pinned Node version and installer prerequisites, build and publish directly:

```sh
npm ci
npm run prepare:installers
npm run installers
npm run release
```

GitHub CLI must be authenticated for manual publishing. Add `BL_PUBLISH_INSTALLERS=1` before `npm run release` only when attaching platform installers for a desktop-shell change.

Game code and content can ship through this update path. Changes to the Electron shell, its native permissions, or its bundled Electron/Node runtimes require distributing a new installer. Existing installs will still receive later game bundle updates after the new shell has been installed.

The app keeps menu music in the user's app data under `music/`. Public installers do not include the build machine's local music folder; players can put their own audio files there and keep them across game updates.

## Notes

- The app updater needs a public GitHub repository and a published release asset named exactly `Brothers-League-game-v<VERSION>.zip`.
- Never publish a release by hand before `Brothers-League-game-v<VERSION>.zip` is uploaded. Apps skip a release without that zip and only re-check 30 minutes later (or on manual check / restart). `npm run release` keeps the release in draft until all assets finish uploading.
- `npm run release` requires GitHub CLI authentication for manual publishing. GitHub Actions uses its short-lived `GITHUB_TOKEN` instead.
- Releases are tagged `v<VERSION>` and must use increasing versions. GitHub's latest published release is what installed apps check.
- Installer builds use `AjRyanx/brothers-league` by default. Use `BL_UPDATE_REPOSITORY=owner/repo` only if the update repository changes.
