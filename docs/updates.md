# Brothers League updates

The desktop app checks the latest GitHub Release when it opens. When a newer game bundle is available, it offers **Update now** or **Later**. The update is downloaded into the user's app data, checked for a safe archive layout, installed, and the local game restarts. League saves stay in the existing user data folder.

## One-time setup

1. Create a **public** GitHub repository for Brothers League. Releases must be visible without signing in so installed copies can check them.
2. On the build Mac, install and sign in to GitHub CLI (`gh auth login`). Install the existing installer prerequisites described at the top of `packages/tools/installers.mjs` and make sure its Node and Electron cache files are present.
3. Build installers:

   ```sh
   npm run installers
   ```

   This creates Mac disk images, the Windows setup program, and `installers/Brothers-League-game-v<VERSION>.zip`. The installer shell embeds `AjRyanx/brothers-league` for update checks. Set `BL_UPDATE_REPOSITORY=owner/repo` only if you move releases elsewhere.
4. Publish the in-app update bundle:

   ```sh
   npm run release
   ```

   The release command uploads the game update bundle to GitHub. Share the Mac disk image or Windows setup program separately for first installs.

## Each game update

1. Make the code changes and bump the root `package.json` version. Use a higher version such as `0.1.1`.
2. Run `npm run installers` on the build Mac.
3. Run `npm run release`.
4. Open the built app. It should offer the release update; choose **Update now** and confirm the game returns to its main menu.

Game code and content can ship through this update path. Changes to the Electron shell, its native permissions, or its bundled Electron/Node runtimes require distributing a new installer. Existing installs will still receive later game bundle updates after the new shell has been installed. The release command uploads only the game update bundle; it does not retry the large platform installers.

The app keeps menu music in the user's app data under `music/`. Public installers do not include the build machine's local music folder; users can put their own audio files in that folder and the app will keep them across game updates.

## Notes

- The app updater needs a public GitHub repository and a published release asset named exactly `Brothers-League-game-v<VERSION>.zip`.
- `npm run release` requires GitHub CLI authentication with permission to publish releases in that repository.
- Releases are tagged `v<VERSION>` and must use increasing versions. GitHub's latest published release is what installed apps check.
- Current installer builds use `AjRyanx/brothers-league` by default. Use `BL_UPDATE_REPOSITORY=owner/repo` to override it.
