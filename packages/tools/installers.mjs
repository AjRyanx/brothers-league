// Builds the installers into ../installers: a Setup.exe for Windows and a disk image for each kind of Mac.
// `npm run installers`. Needs a Mac, `brew install makensis`, and in ../installers/cache the official
// node-vX-darwin-{arm64,x64}.tar.gz and electron-vY-{darwin-arm64,darwin-x64,win32-x64}.zip.
// `npm run windows -- get-node` gets Node for Windows. The app itself is in desktop/.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url)), up = join(root, '..'), out = join(up, 'installers'), cache = join(out, 'cache'), work = join(out, 'work');
const name = 'Brothers League', version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const pinnedNode = readFileSync(join(root, '.node-version'), 'utf8').trim();
if (process.versions.node !== pinnedNode) throw new Error(`Use Node ${pinnedNode}; this process is Node ${process.versions.node}.`);
const updateRepository = process.env.BL_UPDATE_REPOSITORY || 'AjRyanx/brothers-league';
const songs = process.env.BL_INCLUDE_LOCAL_MUSIC === '1' ? join(up, 'music') : undefined;
const run = (cmd, args, more) => execFileSync(cmd, args, { stdio: 'inherit', ...more });
const real = (f) => !f.endsWith('.DS_Store');

const ELECTRON = JSON.parse(readFileSync(join(root, 'packages', 'tools', 'installer-versions.json'), 'utf8')).electron;
const electron = (p) => join(cache, `electron-v${ELECTRON}-${p}.zip`);
const nodes = ['arm64', 'x64'].map((chip) => ({ chip, tar: join(cache, `node-v${process.versions.node}-darwin-${chip}.tar.gz`) }));
for (const f of [...nodes.map((n) => n.tar), ...['darwin-arm64', 'darwin-x64', 'win32-x64'].map(electron)]) if (!existsSync(f)) throw new Error(`Missing ${f}`);

// the game itself, packed the same way as for the Windows zip
run('npm', ['run', 'windows'], { cwd: root });
const packed = join(up, 'windows', name);
if (!existsSync(join(packed, 'node', 'node.exe'))) throw new Error('Node for Windows is missing. Run: npm run windows -- get-node');

rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

// --- the icon: the same shield as in the browser tab
const shield = decodeURIComponent(/rel="icon" href="data:image\/svg\+xml,([^"]+)"/.exec(readFileSync(join(root, 'packages/client/index.html'), 'utf8'))[1]);
writeFileSync(join(work, 'icon.svg'), shield.replace("viewBox='0 0 100 118'", "width='1024' height='1024' viewBox='-13 -4 126 126'"));
run('swift', [join(root, 'packages', 'tools', 'svg-to-png.swift'), join(work, 'icon.svg'), join(work, 'icon.png')], { stdio: 'ignore', env: { ...process.env, CLANG_MODULE_CACHE_PATH: join(work, 'swift-module-cache') } });
const png = (size, to) => { run('sips', ['-z', String(size), String(size), join(work, 'icon.png'), '--out', to], { stdio: 'ignore' }); return to; };
const set = join(work, 'icon.iconset');
mkdirSync(set);
for (const s of [16, 32, 128, 256, 512]) { png(s, join(set, `icon_${s}x${s}.png`)); png(s * 2, join(set, `icon_${s}x${s}@2x.png`)); }
const iconChunks = [['icp4', 'icon_16x16.png'], ['icp5', 'icon_32x32.png'], ['icp6', 'icon_32x32@2x.png'], ['ic07', 'icon_128x128.png'], ['ic08', 'icon_256x256.png'], ['ic09', 'icon_512x512.png'], ['ic10', 'icon_512x512@2x.png']].map(([type, file]) => {
  const image = readFileSync(join(set, file)), chunk = Buffer.alloc(8 + image.length);
  chunk.write(type, 0, 4, 'ascii'); chunk.writeUInt32BE(chunk.length, 4); image.copy(chunk, 8); return chunk;
});
const iconHeader = Buffer.alloc(8), iconLength = 8 + iconChunks.reduce((sum, chunk) => sum + chunk.length, 0);
iconHeader.write('icns', 0, 4, 'ascii'); iconHeader.writeUInt32BE(iconLength, 4);
writeFileSync(join(work, 'icon.icns'), Buffer.concat([iconHeader, ...iconChunks]));
/** an .ico is a short list followed by the pictures */
const ico = (sizes) => {
  const pics = sizes.map((s) => ({ s, b: readFileSync(png(s, join(work, `ico-${s}.png`))) })), head = Buffer.alloc(6 + 16 * pics.length);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(pics.length, 4);
  let at = head.length;
  pics.forEach(({ s, b }, i) => { const e = 6 + 16 * i; head.writeUInt8(s % 256, e); head.writeUInt8(s % 256, e + 1); head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(b.length, e + 8); head.writeUInt32LE(at, e + 12); at += b.length; });
  return Buffer.concat([head, ...pics.map((p) => p.b)]);
};
writeFileSync(join(work, 'icon.ico'), ico([16, 32, 48, 256]));

// --- how to play together
const guide = readFileSync(join(root, 'docs', 'how-to-play.txt'), 'utf8');
writeFileSync(join(out, 'How to play.txt'), guide);

// --- the app around the game: the same for every computer
const shell = join(work, 'shell');
cpSync(join(root, 'packages', 'tools', 'desktop'), shell, { recursive: true, filter: real });
writeFileSync(join(shell, 'update.json'), JSON.stringify({ version, repository: updateRepository }));
const shellPkg = JSON.parse(readFileSync(join(shell, 'package.json'), 'utf8'));
writeFileSync(join(shell, 'package.json'), `${JSON.stringify({ ...shellPkg, version }, null, 2)}\n`);
png(512, join(shell, 'icon.png'));
/** the window, the game, its Node and the songs, side by side in Electron's resources */
const fill = (res) => {
  rmSync(join(res, 'default_app.asar'), { force: true });
  cpSync(shell, join(res, 'app'), { recursive: true });
  cpSync(join(packed, 'app'), join(res, 'game'), { recursive: true });
  rmSync(join(res, 'game', 'start.mjs'));
  if (songs && existsSync(songs)) cpSync(songs, join(res, 'music'), { recursive: true, filter: real });
  mkdirSync(join(res, 'node'), { recursive: true });
};

// A single game payload is used by the in-app updater on Mac and Windows.
const updatePayload = join(work, 'game-update');
mkdirSync(updatePayload, { recursive: true });
cpSync(join(packed, 'app'), join(updatePayload, 'game'), { recursive: true, filter: real });
const updateZip = join(out, `Brothers-League-game-v${version}.zip`);
rmSync(updateZip, { force: true });
run('zip', ['-qr', updateZip, 'game'], { cwd: updatePayload });

// --- Mac: one disk image for Apple chips and one for Intel
const put = (plist, key, value) => run('plutil', ['-replace', key, '-string', value, plist]);
const images = [];
for (const { chip, tar } of nodes) {
  const image = join(work, `image-${chip}`), unzipped = join(work, `electron-${chip}`), bundle = join(image, `${name}.app`), inside = join(bundle, 'Contents'), res = join(inside, 'Resources');
  mkdirSync(image);
  run('ditto', ['-x', '-k', electron(`darwin-${chip}`), unzipped]);
  renameSync(join(unzipped, 'Electron.app'), bundle);
  fill(res);
  const top = `node-v${process.versions.node}-darwin-${chip}`;
  run('tar', ['-xzf', tar, '-C', work, `${top}/bin/node`, `${top}/LICENSE`]);
  renameSync(join(work, top, 'bin', 'node'), join(res, 'node', 'node'));
  renameSync(join(work, top, 'LICENSE'), join(res, 'node', 'LICENSE'));
  // Electron looks for its helpers under the app's own name, so all of them are renamed
  for (const kind of ['', ' (GPU)', ' (Plugin)', ' (Renderer)']) {
    const at = join(inside, 'Frameworks', `${name} Helper${kind}.app`);
    renameSync(join(inside, 'Frameworks', `Electron Helper${kind}.app`), at);
    renameSync(join(at, 'Contents', 'MacOS', `Electron Helper${kind}`), join(at, 'Contents', 'MacOS', `${name} Helper${kind}`));
    const plist = join(at, 'Contents', 'Info.plist');
    put(plist, 'CFBundleName', `${name} Helper${kind}`); put(plist, 'CFBundleDisplayName', `${name} Helper${kind}`); put(plist, 'CFBundleExecutable', `${name} Helper${kind}`);
  }
  renameSync(join(inside, 'MacOS', 'Electron'), join(inside, 'MacOS', name));
  cpSync(join(work, 'icon.icns'), join(res, 'electron.icns'));
  const plist = join(inside, 'Info.plist');
  put(plist, 'CFBundleName', name); put(plist, 'CFBundleDisplayName', name); put(plist, 'CFBundleExecutable', name);
  put(plist, 'CFBundleIdentifier', 'league.brothers.game'); put(plist, 'CFBundleShortVersionString', version);
  put(plist, 'NSLocalNetworkUsageDescription', 'Brothers League looks for your brothers’ games on your home network, and lets them join yours.');
  run('codesign', ['--force', '--deep', '--sign', '-', bundle]);
  symlinkSync('/Applications', join(image, 'Applications'));
  writeFileSync(join(image, 'How to play.txt'), guide);
  const dmg = join(out, `${name} for Mac (${chip === 'arm64' ? 'Apple chip' : 'Intel'}).dmg`);
  rmSync(dmg, { force: true });
  run('hdiutil', ['create', '-volname', name, '-srcfolder', image, '-ov', '-format', 'UDZO', dmg]);
  images.push(dmg);
}

// --- Windows: a Setup.exe that needs no administrator
const win = join(work, 'win');
run('ditto', ['-x', '-k', electron('win32-x64'), win]);
renameSync(join(win, 'electron.exe'), join(win, `${name}.exe`));
const res = join(win, 'resources');
fill(res);
rmSync(join(res, 'music'), { recursive: true, force: true });
cpSync(join(packed, 'node', 'node.exe'), join(res, 'node', 'node.exe'));
cpSync(join(work, 'icon.ico'), join(win, 'icon.ico'));
writeFileSync(join(win, 'How to play.txt'), guide.replaceAll('\n', '\r\n'));
const exe = join(out, `${name} Setup.exe`);
const hasSongs = songs && existsSync(songs) && readdirSync(songs).some((f) => !f.startsWith('.'));
writeFileSync(join(work, 'setup.nsi'), `Unicode True
!include "MUI2.nsh"
Name "${name}"
OutFile "${exe}"
InstallDir "$LOCALAPPDATA\\Programs\\${name}"
RequestExecutionLevel user
SetCompressor lzma
!define MUI_ICON "${join(work, 'icon.ico')}"
!define MUI_UNICON "${join(work, 'icon.ico')}"
!define MUI_FINISHPAGE_RUN "$INSTDIR\\${name}.exe"
!define KEY "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${name}"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

; the folder is always the game's own, so a new version can clear it first
Section
  RMDir /r "$INSTDIR"
  SetOutPath "$INSTDIR"
  File /r "${win}/*"
${hasSongs ? `  SetOutPath "$INSTDIR\\resources\\music"
  SetCompress off
  File /r /x .DS_Store "${songs}/*"
  SetCompress auto
` : ''}  SetOutPath "$INSTDIR"
  CreateShortcut "$DESKTOP\\${name}.lnk" "$INSTDIR\\${name}.exe" "" "$INSTDIR\\icon.ico"
  CreateShortcut "$SMPROGRAMS\\${name}.lnk" "$INSTDIR\\${name}.exe" "" "$INSTDIR\\icon.ico"
  WriteUninstaller "$INSTDIR\\Uninstall.exe"
  WriteRegStr HKCU "\${KEY}" "DisplayName" "${name}"
  WriteRegStr HKCU "\${KEY}" "DisplayVersion" "${version}"
  WriteRegStr HKCU "\${KEY}" "DisplayIcon" "$INSTDIR\\icon.ico"
  WriteRegStr HKCU "\${KEY}" "UninstallString" '"$INSTDIR\\Uninstall.exe"'
SectionEnd

; the leagues are in %APPDATA% and stay
Section "Uninstall"
  RMDir /r "$INSTDIR"
  Delete "$DESKTOP\\${name}.lnk"
  Delete "$SMPROGRAMS\\${name}.lnk"
  DeleteRegKey HKCU "\${KEY}"
SectionEnd
`);
run('makensis', ['-V2', '-INPUTCHARSET', 'UTF8', join(work, 'setup.nsi')], { env: { ...process.env, LANG: 'en_US.UTF-8', LC_ALL: 'en_US.UTF-8' } });

console.log([...images, exe].map((f) => `Ready: ${f}`).join('\n'));
