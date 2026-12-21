/** Starts the game. `npm start` */
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLogger } from '@bl/shared';
import { Game } from './game.ts';
import { serve } from './http.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url)), pages = join(root, 'packages', 'client', 'dist'), folder = process.env.BL_SAVES ?? join(root, 'saves'), logs = process.env.BL_LOGS ?? join(root, 'logs');
if (!existsSync(join(pages, 'index.html'))) { console.error('The screens are not built yet. Run: npm run build'); process.exit(1); }
mkdirSync(logs, { recursive: true });
const log = createLogger('info', (line) => { appendFileSync(join(logs, `${line.slice(7, 17)}.log`), line + '\n'); });
const site = await serve(new Game(folder), pages, Number(process.env.PORT ?? 4310), log);
console.log(`Brothers League is ready: http://localhost:${site.port}`);
log.log('info', 'started', { port: site.port });
let stopping = false;
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { if (stopping) return; stopping = true; void site.close().then(() => process.exit(0)); });
