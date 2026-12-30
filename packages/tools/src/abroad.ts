/** `npm run abroad -- [leagues=1] [first=0]`: : the world market. How many men worth buying are there in every position, where do computer clubs find a man for one they sold, and how much is left of the market when a window closes? Plan: The Crown (v2), section 9. */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { kindAbroad, KINDS_ABROAD } from '@bl/engine';
import { Crew, Game } from '@bl/server';
import type { Command, Commands, MarketRow } from '../../server/src/protocol.ts';

const leagues = Number(process.argv[2] ?? 1), first = Number(process.argv[3] ?? 0), dir = mkdtempSync(join(tmpdir(), 'bl-abroad-')), crew = new Crew(2), M = 1e6;
const LEVELS: [string, number, number][] = [['up to 2m', 0, 2 * M], ['2 to 8m', 2 * M, 8 * M], ['8 to 20m', 8 * M, 20 * M]];
for (let i = 0; i < leagues; i++) {
  const g = new Game(join(dir, String(i)), crew), ask = <K extends Command>(c: K, a?: Commands[K][0]): Promise<Commands[K][1]> => g.run(c, a as never, 1); g.create('Abroad', `abroad-${first + i}`, [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
  const start = await ask('market'), world = (rows: MarketRow[]) => rows.filter((p) => p.abroad);
  // men who would play for a club in the middle of Division 1, or a youngster who may: everybody who is for sale
  const good = (rows: MarketRow[]) => rows.filter((p) => p.club !== 10 && ['star', 'starter', 'squad'].includes(p.view.step === 'backup' && p.view.could ? p.view.could : p.view.step)), spots = [...new Set(start.map((p) => p.position))];
  const table = (name: string, rows: MarketRow[]) => { console.log(`\n${name}`); for (const [label, lo, hi] of LEVELS) console.log(label.padEnd(10), spots.map((s) => { const at = good(rows).filter((p) => p.position === s && p.price > lo - 1 && p.price <= hi); return `${s} ${at.length}/${at.filter((p) => p.abroad).length}`.padEnd(9); }).join(' ')); };
  const kinds = (rows: MarketRow[]) => KINDS_ABROAD.map((k) => `${k} ${world(rows).filter((p) => kindAbroad(p.age) === k).length}`).join(', ');
  table(`League ${first + i}, 1 July: men who could help a mid-table club, all / from abroad`, start); console.log('abroad:', kinds(start), 'prices', KINDS_ABROAD.map((k) => { const v = world(start).filter((p) => kindAbroad(p.age) === k).map((p) => p.price / M).sort((a, b) => a - b); return `${k} ${v[0]?.toFixed(1)} / ${v[v.length >> 1]?.toFixed(1)} / ${v.at(-1)?.toFixed(1)}`; }).join('; '));
  while ((await ask('home')).window) await g.matchday(new Set());
  const end = await ask('market'), news = await ask('news'); table('after the window', end); console.log('abroad:', kinds(end));
  const from = (id: number) => (id >= 800_000 ? 'on no list' : id >= 700_000 ? 'no club' : id >= 500_000 ? 'abroad' : 'a club'), count = new Map<string, number>(); for (const t of news) { const k = t.from === undefined ? from(t.player) : t.from <= 16 ? 'Division 1' : t.from <= 32 ? 'Division 2' : 'a Giant'; count.set(k, (count.get(k) ?? 0) + 1); }
  console.log(news.length, 'moves, from:', [...count].map(([k, n]) => `${k} ${n}`).join(', '), '| dearest from abroad', Math.max(0, ...news.filter((t) => t.player >= 500_000 && t.player < 600_000).map((t) => t.fee)) / M); g.close();
}
await crew.close(); rmSync(dir, { recursive: true, force: true });
