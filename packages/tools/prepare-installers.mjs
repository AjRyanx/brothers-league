// Download and verify the official Node and Electron artifacts needed by installers.mjs.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const up = join(root, '..');
const nodeVersion = process.versions.node;
const pinnedNode = readFileSync(join(root, '.node-version'), 'utf8').trim();
if (nodeVersion !== pinnedNode) throw new Error(`Use Node ${pinnedNode}; this process is Node ${nodeVersion}.`);
const electronVersion = JSON.parse(readFileSync(join(root, 'packages/tools/installer-versions.json'), 'utf8')).electron;
const nodeCache = join(up, 'installers', 'cache');
const windowsCache = join(up, 'windows', 'cache');
mkdirSync(nodeCache, { recursive: true }); mkdirSync(windowsCache, { recursive: true });

const text = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
};
const checksumFor = (manifest, filename, source) => {
  const line = manifest.split(/\r?\n/).find((entry) => entry.trim().split(/\s+/).at(-1)?.replace(/^\*/, '') === filename);
  const checksum = line?.trim().split(/\s+/)[0];
  if (!/^[a-f\d]{64}$/i.test(checksum ?? '')) throw new Error(`${source} has no SHA-256 checksum for ${filename}.`);
  return checksum.toLowerCase();
};
const hashFile = (path) => new Promise((resolve, reject) => {
  const hash = createHash('sha256');
  const stream = createReadStream(path);
  stream.on('data', (chunk) => hash.update(chunk));
  stream.on('error', reject);
  stream.on('end', () => resolve(hash.digest('hex')));
});
async function ensure(url, target, expected) {
  if (existsSync(target) && (await hashFile(target)) === expected) { console.log(`Verified cache: ${target}`); return; }
  rmSync(target, { force: true });
  const partial = `${target}.download`;
  rmSync(partial, { force: true });
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10 * 60_000) });
    if (!response.ok || !response.body) throw new Error(`${url}: HTTP ${response.status}`);
    await pipeline(Readable.fromWeb(response.body), createWriteStream(partial));
    const actual = await hashFile(partial);
    if (actual !== expected) throw new Error(`SHA-256 mismatch for ${url}`);
    renameSync(partial, target);
    console.log(`Downloaded and verified: ${target}`);
  } catch (error) { rmSync(partial, { force: true }); throw error; }
}

const nodeBase = `https://nodejs.org/dist/v${nodeVersion}`;
const nodeManifest = await text(`${nodeBase}/SHASUMS256.txt`);
for (const arch of ['arm64', 'x64']) {
  const file = `node-v${nodeVersion}-darwin-${arch}.tar.gz`;
  await ensure(`${nodeBase}/${file}`, join(nodeCache, file), checksumFor(nodeManifest, file, 'Node.js SHASUMS256.txt'));
}
const winFile = 'win-x64/node.exe';
await ensure(`${nodeBase}/${winFile}`, join(windowsCache, `node-v${nodeVersion}-win-x64.exe`), checksumFor(nodeManifest, winFile, 'Node.js SHASUMS256.txt'));

const electronBase = `https://github.com/electron/electron/releases/download/v${electronVersion}`;
const electronManifest = await text(`${electronBase}/SHASUMS256.txt`);
for (const platform of ['darwin-arm64', 'darwin-x64', 'win32-x64']) {
  const file = `electron-v${electronVersion}-${platform}.zip`;
  await ensure(`${electronBase}/${file}`, join(nodeCache, file), checksumFor(electronManifest, file, 'Electron SHASUMS256.txt'));
}
