// Publish the installers and the in-app update bundle to an existing GitHub repository.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = join(root, '..', 'installers');
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const repository = process.env.BL_UPDATE_REPOSITORY;
if (!repository || !/^[\w.-]+\/[\w.-]+$/.test(repository)) throw new Error('Set BL_UPDATE_REPOSITORY=owner/repo to the public GitHub repository first.');
const files = [
  `Brothers-League-game-v${version}.zip`,
  'Brothers League for Mac (Apple chip).dmg',
  'Brothers League for Mac (Intel).dmg',
  'Brothers League Setup.exe',
  'How to play.txt',
].map((name) => join(out, name));
for (const file of files) if (!existsSync(file)) throw new Error(`Missing ${file}. Run: BL_UPDATE_REPOSITORY=${repository} npm run installers`);
execFileSync('gh', ['release', 'create', `v${version}`, ...files, '--repo', repository, '--title', `Brothers League ${version}`, '--generate-notes'], { cwd: root, stdio: 'inherit' });
