// Publish the installers and the in-app update bundle to an existing GitHub repository.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = join(root, '..', 'installers');
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const repository = process.env.BL_UPDATE_REPOSITORY || 'AjRyanx/brothers-league';
if (!/^[\w.-]+\/[\w.-]+$/.test(repository)) throw new Error('Set BL_UPDATE_REPOSITORY=owner/repo to the public GitHub repository first.');
const files = [
  `Brothers-League-game-v${version}.zip`,
  'Brothers League for Mac (Apple chip).dmg',
  'Brothers League for Mac (Intel).dmg',
  'Brothers League Setup.exe',
  'How to play.txt',
].map((name) => join(out, name));
for (const file of files) if (!existsSync(file)) throw new Error(`Missing ${file}. Run: npm run installers`);
const tag = `v${version}`;
const existing = spawnSync('gh', ['release', 'view', tag, '--repo', repository], { cwd: root, stdio: 'ignore' });
if (existing.status === 0) {
  execFileSync('gh', ['release', 'upload', tag, ...files, '--repo', repository, '--clobber'], { cwd: root, stdio: 'inherit' });
  execFileSync('gh', ['release', 'edit', tag, '--repo', repository, '--draft=false'], { cwd: root, stdio: 'inherit' });
} else {
  execFileSync('gh', ['release', 'create', tag, ...files, '--repo', repository, '--title', `Brothers League ${version}`, '--generate-notes'], { cwd: root, stdio: 'inherit' });
}
