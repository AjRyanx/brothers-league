# Brothers League · Tactic Finder (Electron App)

Desktop wrapper for `Tactic Finder.html` with native file-save dialogs.

## Run

1. Rebuild the packed HTML (from `brothers-league/`):
   ```bash
   npm run finder -- page
   ```
2. Install Electron and start the app (from this folder):
   ```bash
   cd packages/tools/finder-electron
   npm install
   npm start
   ```

## Build the app

```bash
npm run build:icon   # redraws build/icon.icns and build/icon.png from build-icon.mjs
npm run build:mac    # writes dist/mac-arm64/Tactic Finder.app
```
