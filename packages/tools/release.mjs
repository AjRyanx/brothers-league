// Publish the installers and the in-app update bundle to an existing GitHub repository.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = join(root, '..', 'installers');
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const changelog = readFileSync(join(root, 'docs', 'changelog.md'), 'utf8');
const section = changelog.split(/^## /m).find((part) => part.startsWith(`${version}\n`));
const notes = section?.slice(version.length).trim();
if (!notes) throw new Error(`Add a concise ## ${version} entry to docs/changelog.md before publishing.`);
const repository = process.env.BL_UPDATE_REPOSITORY || 'AjRyanx/brothers-league';
if (!/^[\w.-]+\/[\w.-]+$/.test(repository)) throw new Error('Set BL_UPDATE_REPOSITORY=owner/repo to the public GitHub repository first.');
const files = [`Brothers-League-game-v${version}.zip`];
if (process.env.BL_PUBLISH_INSTALLERS === '1') files.push(
  'Brothers League for Mac (Apple chip).dmg',
  'Brothers League for Mac (Intel).dmg',
  'Brothers League Setup.exe',
  'How to play.txt',
);
const paths = files.map((name) => join(out, name));
for (const file of paths) if (!existsSync(file)) throw new Error(`Missing ${file}. Run: npm run installers`);
const tag = `v${version}`;
const existing = spawnSync('gh', ['release', 'view', tag, '--repo', repository], { cwd: root, stdio: 'ignore' });
if (existing.status !== 0) execFileSync('gh', ['release', 'create', tag, '--repo', repository, '--title', `Brothers League ${version}`, '--notes', notes, '--draft'], { cwd: root, stdio: 'inherit' });
// Keep an existing release in draft too until every asset is up, so releases/latest never lacks the game zip.
else execFileSync('gh', ['release', 'edit', tag, '--repo', repository, '--draft=true'], { cwd: root, stdio: 'inherit' });
// Upload assets one at a time. An interrupted transfer leaves the draft available for a safe retry.
for (const file of paths) execFileSync('gh', ['release', 'upload', tag, file, '--repo', repository, '--clobber'], { cwd: root, stdio: 'inherit' });
execFileSync('gh', ['release', 'edit', tag, '--repo', repository, '--notes', notes, '--draft=false'], { cwd: root, stdio: 'inherit' });
