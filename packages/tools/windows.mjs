// Packs the game into a zip a brother unzips and double-clicks on Windows. `npm run windows`
// `get-node` downloads Node for Windows once. Without Node the folder is made but not zipped.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)), out = join(root, '..', 'windows'), name = 'Brothers League', folder = join(out, name), app = join(folder, 'app');
const updateOnly = process.argv.includes('--update-only');
const payload = updateOnly ? join(root, '..', 'installers', 'update-work', 'game') : app;
const node = `node-v${process.versions.node}-win-x64`, exe = join(out, 'cache', `${node}.exe`);

if (process.argv.includes('get-node') && !existsSync(exe)) {
  const from = `https://nodejs.org/dist/v${process.versions.node}/`;
  const get = async (p) => { const r = await fetch(from + p); if (!r.ok) throw new Error(`${from + p}: ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
  const file = await get('win-x64/node.exe'), sum = createHash('sha256').update(file).digest('hex');
  if (!String(await get('SHASUMS256.txt')).includes(`${sum}  win-x64/node.exe`)) throw new Error('node.exe does not match its checksum');
  mkdirSync(join(out, 'cache'), { recursive: true });
  writeFileSync(exe, file);
}

execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
rmSync(updateOnly ? payload : folder, { recursive: true, force: true });
const copy = (from, to = from) => cpSync(join(root, from), join(payload, to), { recursive: true, filter: (f) => !f.endsWith('.DS_Store') });
for (const p of ['server', 'engine', 'shared', 'art']) for (const x of ['package.json', 'src']) copy(`packages/${p}/${x}`);
copy('packages/client/dist');
copy('docs/tactic-files.md');
copy('node_modules/ws');

// Node does not read TypeScript under node_modules, so the game's own packages are looked up where they lie.
writeFileSync(join(payload, 'find.mjs'), `import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
  resolve(wanted, context, next) {
    const own = /^@bl\\/([a-z]+)(\\/.+)?$/.exec(wanted);
    if (!own) return next(wanted, context);
    const at = new URL(\`./packages/\${own[1]}/\`, import.meta.url), { exports } = JSON.parse(readFileSync(new URL('package.json', at), 'utf8'));
    const to = typeof exports === 'string' ? exports : exports['.' + (own[2] ?? '')];
    return next(new URL(to, at).href, context);
  },
});
`);

writeFileSync(join(payload, 'start.mjs'), `import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const beside = (name) => fileURLToPath(new URL('../' + name, import.meta.url)), port = process.env.PORT ?? '4310';
process.env.BL_SAVES ??= beside('saves');
process.env.BL_LOGS ??= beside('logs');
process.env.BL_MUSIC ??= beside('music');
/** its own window, without an address bar. Edge is on every Windows computer. */
const show = () => { if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', 'msedge', '--app=http://localhost:' + port], { stdio: 'ignore' }); };
try {
  await import('../app/packages/server/src/main.ts');
  show();
  console.log('Keep this window open while you play. Close it to stop the game.');
} catch (e) {
  if (e.code !== 'EADDRINUSE') throw e;
  console.log('The game is running already.');
  show();
}
`);

if (updateOnly) {
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const archive = join(root, '..', 'installers', `Brothers-League-game-v${version}.zip`);
  rmSync(archive, { force: true });
  execFileSync('zip', ['-qr', archive, 'game'], { cwd: join(payload, '..') });
  process.exit(0);
}

const windows = (text) => text.replaceAll('\n', '\r\n');
writeFileSync(join(folder, 'Start Brothers League.bat'), windows(`@echo off
title Brothers League
cd /d "%~dp0"
if not exist app\\start.mjs goto unzip
node\\node.exe --import ./app/find.mjs app/start.mjs
if errorlevel 1 pause
exit /b
:unzip
echo Unzip the whole folder first: right-click the zip and choose "Extract All".
pause
`));

writeFileSync(join(folder, 'Read me.txt'), windows(`Brothers League

1. Right-click the zip, choose "Extract All".
2. Double-click "Start Brothers League".
3. If Windows says it protected your PC: "More info", then "Run anyway".
4. If Windows asks about the firewall, allow private networks. Others need that to join you.

A black window opens and then the game. Keep the black window open while you play.

To join someone else's league you do not need this: open the address they give you in a browser.

A new version: unzip it somewhere new and move your "saves" folder into it.
Your own menu music: put songs in a folder called "music" next to the start file.
`));

if (existsSync(exe)) {
  mkdirSync(join(folder, 'node'), { recursive: true });
  cpSync(exe, join(folder, 'node', 'node.exe'));
  const zip = join(out, `${name} for Windows.zip`);
  rmSync(zip, { force: true });
  execFileSync('zip', ['-qr', zip, name], { cwd: out });
  console.log(`Ready: ${zip}`);
} else console.log(`Folder made, not zipped: Node for Windows is missing. Run: npm run windows -- get-node`);
