# Agent workflow

## Releases and in-app updates

- The public update feed is `AjRyanx/brothers-league`. Do not include the build machine's `music/` folder in public packages; menu tracks belong to each player and stay in app data.
- For a game update, bump the root `package.json` version, commit and push the change, then push a matching version tag such as `v0.1.1`. The GitHub Actions workflow in `.github/workflows/release.yml` verifies the tag, builds the update bundle, and publishes it automatically.
- The tag must match the root package version exactly. The installer bundle name is `Brothers-League-game-v<VERSION>.zip`; the running app compares it with its installed version and offers the update.
- To make and publish a local build manually on the pinned Node version, run `npm run prepare:installers`, `npm run installers`, then `npm run release` with GitHub CLI authenticated.
- Routine game releases publish the update bundle only. For a desktop-shell, Electron, Node runtime, or native-permission change, manually run the release workflow at that version with `publish_installers` enabled so the Mac and Windows installers are attached too.
- Read `docs/updates.md` before changing release behavior. Existing users need an update-enabled installer once; later game updates install in-app and preserve saves and player-local music.
