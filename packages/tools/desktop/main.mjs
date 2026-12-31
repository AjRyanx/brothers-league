// The app: a window of its own around the game. It opens on the game's own main menu; under Online it
// can find a brother's game on the home network and join it. `npm run installers` packs it.
import { app, BrowserWindow, dialog, ipcMain, Menu, powerSaveBlocker, session, shell } from 'electron';
import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkLatestRelease, newer } from './update-check.mjs';

const here = fileURLToPath(new URL('.', import.meta.url)), START = pathToFileURL(join(here, 'start.html')).href;
const res = process.resourcesPath, game = join(res, 'game'), node = join(res, 'node', process.platform === 'win32' ? 'node.exe' : 'node');
const cfg = JSON.parse(readFileSync(join(res, 'app', 'update.json'), 'utf8'));
const runtime = join(app.getPath('userData'), 'runtime'), liveGame = join(runtime, 'game'), installedVersionFile = join(runtime, 'version.json');
// always the same one if it can be: what the game keeps on this computer belongs to the address. `npm start` has 4310.
const PORTS = [4320, 4321, 4322];
/** `server` is the game running on this computer, `at` the only address the window may show besides the waiting page */
let win, server, at;

/** Whose game is at this address, if there is one */
const who = async (base, ms) => { try { const r = await fetch(`${base}/who`, { signal: AbortSignal.timeout(ms) }), x = await r.json(); return x.game === 'Brothers League' ? String(x.computer).slice(0, 60) : undefined; } catch { return undefined; } };
const answers = async (port) => { try { await fetch(`http://localhost:${port}/`, { signal: AbortSignal.timeout(800) }); return true; } catch { return false; } };

async function start() {
  if (server) return server.url;
  // The runtime lives in user data so updates work when the app is installed in Applications or Program Files.
  // Copy the bundle in when nothing runs yet, when the version stamp is missing, or when a newer installer
  // replaces an older copy. A newer in-app update is never overwritten by an older installer bundle.
  mkdirSync(runtime, { recursive: true });
  let stamped; try { stamped = JSON.parse(readFileSync(installedVersionFile, 'utf8'))?.version; } catch { /* missing or unreadable stamp */ }
  if (!existsSync(join(liveGame, 'packages', 'server', 'src', 'main.ts')) || !stamped || newer(cfg.version, stamped)) {
    rmSync(liveGame, { recursive: true, force: true });
    cpSync(game, liveGame, { recursive: true });
    writeFileSync(installedVersionFile, JSON.stringify({ version: cfg.version }));
  }
  let port; for (const p of PORTS) if (!(await answers(p))) { port = p; break; }
  if (!port) throw new Error('Another program is in the way. Restart the computer and try again.');
  const data = app.getPath('userData'), logs = join(data, 'logs'), songs = join(data, 'music'), bundledSongs = join(res, 'music');
  mkdirSync(logs, { recursive: true }); mkdirSync(songs, { recursive: true });
  if (existsSync(bundledSongs) && !readdirSync(songs).some((name) => !name.startsWith('.'))) cpSync(bundledSongs, songs, { recursive: true });
  const note = (b) => appendFileSync(join(logs, 'program.log'), b);
  const child = spawn(node, ['--import', './find.mjs', 'packages/server/src/main.ts'], { cwd: liveGame, windowsHide: true, env: { ...process.env, PORT: String(port), BL_SAVES: join(data, 'saves'), BL_LOGS: logs, BL_MUSIC: songs } });
  const url = await new Promise((done, fail) => {
    let said = '';
    const late = setTimeout(() => { child.kill(); fail(new Error('The game did not start.')); }, 60_000);
    child.stdout.on('data', (b) => { note(b); said += b; const m = /ready: (http:\/\/localhost:\d+)/.exec(said); if (m) { clearTimeout(late); done(m[1]); } });
    child.stderr.on('data', note);
    child.once('error', fail);
    child.once('exit', () => { clearTimeout(late); fail(new Error(`The game did not start. See ${join(logs, 'program.log')}`)); if (server?.child === child) { server = undefined; if (!app.isQuitting) wait('The game stopped. Choose Game, then Main menu, to start it again.'); } });
  });
  // a sleeping computer would cut everybody off
  server = { child, url, awake: powerSaveBlocker.start('prevent-app-suspension') };
  child.once('exit', () => powerSaveBlocker.stop(server?.awake ?? -1));
  return url;
}

function installedVersion() {
  try { const v = JSON.parse(readFileSync(installedVersionFile, 'utf8'))?.version; if (v) return String(v); } catch { /* fall back to the bundle version */ }
  return cfg.version;
}

const logUpdate = (line) => {
  try {
    const dir = join(app.getPath('userData'), 'logs');
    mkdirSync(dir, { recursive: true });
    appendFileSync(join(dir, 'updater.log'), `${new Date().toISOString()} ${line}\n`);
  } catch { /* logging must never break updates */ }
};

let checking = false, laterFor;
async function checkForUpdate(showCurrent = false) {
  if (!cfg.repository || !/^[\w.-]+\/[\w.-]+$/.test(cfg.repository)) {
    if (showCurrent) await dialog.showMessageBox(win, { type: 'info', title: 'Updates', message: 'Automatic updates are not connected yet.', detail: 'Set BL_UPDATE_REPOSITORY=owner/repo when building the installers, then publish a GitHub Release.' });
    return;
  }
  if (checking) return;
  checking = true;
  try {
    const found = await checkLatestRelease({ repository: cfg.repository, installed: installedVersion() });
    if (!found.hasUpdate) {
      if (showCurrent) await dialog.showMessageBox(win, { type: 'info', title: 'Updates', message: found.ready ? 'You’re up to date.' : 'Update is still uploading.', detail: found.ready ? `Installed version: ${installedVersion()}` : `Version ${found.version} was just published and its update file is still uploading. Try again in a few minutes.` });
      return;
    }
    if (!showCurrent && laterFor === found.version) return;
    logUpdate(`Offering ${found.version} (installed ${installedVersion()})`);
    const answer = await dialog.showMessageBox(win, { type: 'info', title: 'Update available', message: `Brothers League ${found.version} is ready.`, detail: `What’s new:\n${found.notes}\n\nDownload and install now? Your saved leagues are kept.`, buttons: ['Update now', 'Later'], defaultId: 0, cancelId: 1 });
    if (answer.response === 0) await installUpdate({ browser_download_url: found.assetUrl }, found.version);
    else laterFor = found.version;
  } catch (error) {
    logUpdate(`Check failed: ${String(error?.message ?? error)}`);
    if (showCurrent) await dialog.showMessageBox(win, { type: 'warning', title: 'Could not check for updates', message: 'The update service could not be reached.', detail: String(error?.message ?? error) });
  } finally {
    checking = false;
  }
}

async function installUpdate(asset, version) {
  // Do not await this dialog: awaiting it held up the download until the player clicked OK.
  void dialog.showMessageBox(win, { type: 'info', title: 'Installing update', message: 'Downloading the game update…', detail: 'The game will restart when the update is ready.' });
  logUpdate(`Downloading ${version}`);
  win?.setProgressBar(2);
  const archive = join(runtime, `game-${version}.zip`), stage = join(runtime, `staging-${version}`), backup = join(runtime, 'previous-game');
  try {
    const response = await fetch(asset.browser_download_url, { signal: AbortSignal.timeout(10 * 60_000) });
    if (!response.ok || !response.body) throw new Error(`Download failed (${response.status})`);
    await pipeline(response.body, createWriteStream(archive));
    rmSync(stage, { recursive: true, force: true }); mkdirSync(stage, { recursive: true });
    const listing = spawnSync('tar', ['-tf', archive], { encoding: 'utf8', windowsHide: true });
    if (listing.status !== 0) throw new Error('The update archive could not be read.');
    const entries = listing.stdout.split(/\r?\n/).filter(Boolean);
    if (!entries.length || entries.some((name) => name.startsWith('/') || name.split(/[\\/]/).includes('..') || !name.startsWith('game/'))) throw new Error('The update archive has an invalid layout.');
    const unpack = spawnSync('tar', ['-xf', archive, '-C', stage], { windowsHide: true });
    if (unpack.status !== 0 || !existsSync(join(stage, 'game', 'packages', 'server', 'src', 'main.ts'))) throw new Error('The downloaded game files are incomplete.');
    if (server) {
      const old = server; server = undefined; old.child.kill();
      await new Promise((done) => old.child.once('exit', done));
      powerSaveBlocker.stop(old.awake);
    }
    rmSync(backup, { recursive: true, force: true });
    if (existsSync(liveGame)) renameSync(liveGame, backup);
    try { renameSync(join(stage, 'game'), liveGame); }
    catch (error) { if (existsSync(backup)) renameSync(backup, liveGame); throw error; }
    writeFileSync(installedVersionFile, JSON.stringify({ version }));
    rmSync(backup, { recursive: true, force: true }); rmSync(stage, { recursive: true, force: true }); rmSync(archive, { force: true });
    logUpdate(`Installed ${version}`);
    await home();
  } catch (error) {
    rmSync(stage, { recursive: true, force: true }); rmSync(archive, { force: true });
    logUpdate(`Install of ${version} failed: ${String(error?.message ?? error)}`);
    await dialog.showMessageBox(win, { type: 'error', title: 'Update failed', message: 'The update could not be installed.', detail: String(error?.message ?? error) });
  } finally {
    if (win && !win.isDestroyed()) win.setProgressBar(-1);
  }
}

/** the page shown while the game starts, or when it cannot */
function wait(problem) { at = undefined; if (win && !win.isDestroyed()) return win.loadURL(problem ? `${START}?problem=${encodeURIComponent(problem)}` : START).catch(() => {}); }
function show(url) { at = new URL(url).origin; void win.loadURL(url).catch(() => wait('The other computer stopped answering. Choose Game, then Main menu.')); }
/** this computer's own game, on its main menu */
async function home() {
  if (!server) await wait();
  try { show(await start()); } catch (e) { void wait(e.message); }
}

/** Every address on the home network is asked whether a game is there. Only a host's game answers. */
async function find() {
  const own = Object.values(networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)).map((a) => a.address);
  const asked = [...new Set(own.map((a) => a.slice(0, a.lastIndexOf('.') + 1)))].flatMap((net) => Array.from({ length: 254 }, (_, i) => net + (i + 1))).filter((a) => !own.includes(a)).flatMap((a) => PORTS.map((p) => `${a}:${p}`));
  const found = [];
  await Promise.all(Array.from({ length: 96 }, async () => { for (let a; (a = asked.pop());) { const computer = await who(`http://${a}`, 900); if (computer) found.push({ address: a, computer }); } }));
  return found.sort((a, b) => a.computer.localeCompare(b.computer));
}

/** `from` says which page may give the order */
const order = (name, from, run) => ipcMain.handle(name, (e, x) => { if (new URL(e.senderFrame.url).origin !== from()) throw new Error('Not from here'); return run(x); });
const mine = () => server && new URL(server.url).origin;
order('find', mine, find);
order('join', mine, async (typed) => {
  const m = /^(?:http:\/\/)?((?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3})(?::(\d{2,5}))?\/?$/.exec(String(typed).trim());
  if (!m) return { problem: 'That is not an address on a home network. It looks like 192.168.1.20:4310' };
  const url = `http://${m[1]}:${m[2] ?? PORTS[0]}`;
  if (!(await who(url, 4000))) return { problem: 'No game answers there. Is the host under Online, with the league open?' };
  show(url); return {};
});
// back from a brother's game
order('leave', () => at, home);
// quit from the game's main menu
order('quit', mine, () => { app.quit(); return true; });

function open() {
  win = new BrowserWindow({ width: 1366, height: 800, minWidth: 1100, minHeight: 640, show: false, title: 'Brothers League', backgroundColor: '#14171c', autoHideMenuBar: true, icon: join(here, 'icon.png'), webPreferences: { preload: join(here, 'preload.cjs'), autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false } });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  const elsewhere = (e, url) => { if (new URL(url).origin !== at) e.preventDefault(); };
  win.webContents.on('will-navigate', elsewhere);
  win.webContents.on('will-redirect', elsewhere);
  win.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) void shell.openExternal(url); return { action: 'deny' }; });
  void home();
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win?.isMinimized()) win.restore(); win?.focus(); });
  app.whenReady().then(() => {
    app.setAppUserModelId('league.brothers.game');
    session.defaultSession.setPermissionRequestHandler((_, permission, done) => done(['fullscreen', 'clipboard-sanitized-write'].includes(permission)));
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
      { label: 'Game', submenu: [{ label: 'Main menu', accelerator: 'CmdOrCtrl+Shift+H', click: () => void home() }, { label: 'Check for updates…', click: () => void checkForUpdate(true) }, { type: 'separator' }, { role: 'quit' }] },
      { role: 'editMenu' },
      { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }] },
    ]));
    open();
    setTimeout(() => void checkForUpdate(), 8_000);
    setInterval(() => void checkForUpdate(), 30 * 60_000);
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => { app.isQuitting = true; server?.child.kill(); });
}
