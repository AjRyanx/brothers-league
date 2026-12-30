/** The market learns in a real league: what one manager buys gets dearer for everybody, and a save keeps it. Plan: Moneyball (v1), step 6. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { FASHION, FIGURES } from '@bl/engine';
import { Crew } from '../src/crew.ts';
import { openSave } from '../src/db.ts';
import { Game } from '../src/game.ts';
import type { Command, Commands } from '../src/protocol.ts';
import { playOut } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-fashion-')), crew = new Crew(2), both = new Set([1, 2]), at = FIGURES.findIndex((f) => f.id === 'harder');
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('on 1 January the market looks back at the signings, and pays more for what the good ones had in common', async () => {
  const g = new Game(join(dir, 'a'), crew); g.summer = false;
  g.create('Learn', 'learn', [{ name: 'Leo', g: 'm', face: 1, club: 10 }, { name: 'Anton', g: 'm', face: 2, club: 9 }]);
  const ask = <K extends Command>(c: K, a?: Commands[K][0], who = 1) => g.run(c, a as Commands[K][0], who), path = join(dir, 'a', (await ask('saves'))[0]!.file), file = (await ask('saves'))[0]!.file;
  const first = await ask('fashion'); assert.deepEqual(first.hot, []); assert.equal(first.clubs.length, FASHION.clubs); assert.ok(!first.clubs.includes(10) && !first.clubs.includes(9));
  for (let i = 0; i < 3; i++) await g.matchday(both);
  // Leo has bought five men who find the hard pass, and all of them turned out better than believed
  const men = (await ask('recruit')).men.filter((m) => m.above[at] != null && m.work !== 'GK'), top = [...men].sort((a, b) => b.above[at]! - a.above[at]!), above = FIGURES.map((_, i) => (i === at ? 95 : 50)), market0 = new Map((await ask('market')).map((p) => [p.id, p]));
  await ask('close'); playOut(path, '2026-12-30', '', true);
  { const db = openSave(path), x = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j); x.fashion = { month: '2026-12', now: {}, hot: [], men: {}, buys: [...top.slice(0, 5).map((m) => ({ id: m.id, date: '2026-08-20', seen: -20, was: 60, work: m.work, above, to: 10 })), ...top.slice(-8).map((m) => ({ id: m.id, date: '2026-08-20', seen: -20, was: 80, work: m.work, above: FIGURES.map(() => 50), to: 5 }))] }; db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(x)); db.close(); }
  await ask('open', { file });
  // the first rounds of the cup are still to come, on their days before January
  for (let i = 0; i < 6 && (await ask('home')).date < '2027-01-02'; i++) await g.matchday(both);
  const now = await ask('fashion'); assert.deepEqual(now.hot.map((h) => h.id), ['harder']);
  const letter = (who: number) => { const db = openSave(path); try { return db.prepare("SELECT i.* FROM inbox i WHERE link = 'news' AND club_id = ?").all(who) as { subject: string; body: string }[]; } finally { db.close(); } };
  const [leo] = letter(10), [anton] = letter(9); assert.match(leo!.subject, /Clubs pay more for men who find the hard pass/); assert.match(leo!.body, /You have bought 5/); assert.match(anton!.body, /Leo has bought 5/);
  // dearer for both of them, and those without it are cheaper
  const [a, b] = await Promise.all([ask('market'), ask('market', undefined, 2)]), other = new Map(b.map((p) => [p.id, p])), db = openSave(path), said = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j).fashion.men as Record<number, [number]>; db.close();
  const up = Object.entries(said).filter(([, v]) => v[0] > 0).map(([id]) => Number(id)), down = Object.entries(said).filter(([, v]) => v[0] < 0).map(([id]) => Number(id)); assert.ok(up.length > 30 && down.length > 30); assert.ok(up.some((id) => top.slice(0, 40).some((m) => m.id === id)));
  assert.ok(a.filter((p) => p.club !== 9 && p.club !== 10).every((p) => other.get(p.id)!.price === p.price)); assert.ok(market0.size > 0);
  // what he has learned does not depend on whether the league was opened again
  await ask('close'); await ask('open', { file }); assert.deepEqual(await ask('market'), a); assert.deepEqual(await ask('fashion'), now); g.close();
});
