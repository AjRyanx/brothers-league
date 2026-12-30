/** Debt (Transfers and Seasons v2, step 10): what may be spent, the month's warning, points off, the forced sale, and that an old save opens. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import { canSpend, DEBT, debtStep, interestOn, leagueTable } from '@bl/engine';
import { Crew } from '../src/crew.ts';
import { migrate, openSave } from '../src/db.ts';
import { Game } from '../src/game.ts';
import { MIGRATIONS } from '../src/migrations.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-debt-')), crew = new Crew(2);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const start = (name: string) => { const g = new Game(join(dir, name), crew); g.walk = 0; g.create(name, 'window', [{ name: 'Leo', g: 'm', face: 1, club: 10 }, { name: 'Anton', g: 'm', face: 2, club: 9 }]); return g; };
/** closes the save, sets his money and opens it again */
const has = async (g: Game, name: string, money: number) => { const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1); const db = openSave(join(dir, name, file)); db.prepare('UPDATE budgets SET money = ? WHERE club_id = 10').run(money); db.close(); await g.run('open', { file }, 1); };
const day = async (g: Game, date: string) => { for (let i = 0; i < 60; i++) { const h = await g.run('home', undefined, 1); if (h.date >= date) return; await g.run('continue', { to: date }, 1); } assert.fail('never got there'); };

test('the rules: steps, interest, and what the bank lends', () => {
  const y = 20e6; assert.deepEqual([1, 0, -1, -5e6, -10e6, -16e6].map((m) => debtStep(m, y)), [0, 0, 1, 2, 3, 4]); assert.equal(interestOn(-12e6), 60e3); assert.equal(interestOn(5), 0);
  assert.equal(canSpend(3e6, y, 1e6, 0), 22e6); assert.equal(canSpend(-6e6, y, 0, 0), 0); assert.equal(canSpend(-6e6, y, 1e6, 4e6), 3e6); assert.equal(canSpend(-11e6, y, 0, 9e6), 0);
});
test('points off count in the table from the day they were taken, before and after the cut', () => {
  const clubs = [1, 2, 3, 4], results = [{ round: 1, home: 1, away: 2, score: [1, 0] as [number, number] }, { round: 1, home: 3, away: 4, score: [2, 0] as [number, number] }], t = leagueTable(clubs, results, {}, [{ club: 3, points: 3, round: 1 }]);
  assert.deepEqual(t.map((r) => [r.club, r.points]), [[1, 3], [3, 0], [2, 0], [4, 0]]); assert.equal(t[1]!.docked, 3); assert.equal(leagueTable(clubs, results, {}, [{ club: 3, points: 3, round: 2 }])[0]!.club, 3);
});
test('a save from before there was debt keeps its budgets', () => {
  const db = new DatabaseSync(':memory:'); migrate(db, MIGRATIONS.filter((m) => m.version < 28)); db.exec("PRAGMA foreign_keys = OFF; INSERT INTO budgets VALUES (1, 5, 6, 2026); INSERT INTO ledger VALUES (1,'2026-08',1,2,3,4,5,6,7)"); migrate(db);
  assert.deepEqual({ ...db.prepare('SELECT * FROM budgets').get() }, { club_id: 1, money: 5, wages: 6, year: 2026 }); db.exec('UPDATE budgets SET money = -9'); assert.equal((db.prepare('SELECT interest FROM ledger').get() as { interest: number }).interest, 0); db.close();
});
test('spending more than he has: the offer goes out, and only up to what the bank lends', async () => {
  const g = start('spend'), m = await g.run('money', undefined, 1), dear = (await g.run('market', undefined, 1)).filter((p) => p.club !== undefined && p.club !== 10 && p.club !== 9 && p.price > m.money).sort((a, b) => a.price - b.price);
  let sent = 0;
  for (const p of dear.slice(0, 40)) { const d = await g.run('deal', { player: p.id }, 1); if (d.closed || !d.comes || d.wants > d.wages) continue; await assert.rejects(g.run('offer', { player: p.id, fee: d.bank.spend + 1, wage: d.wants, ends: d.ends[2]! }, 1), /bank/); if (d.asks > d.bank.spend) continue; await g.run('offer', { player: p.id, fee: d.asks, wage: d.wants, ends: d.ends[2]! }, 1); sent++; break; }
  console.log({ sent, dear: dear.length, bank: (await g.run('deal', { player: dear[0]!.id }, 1)).bank }); g.close();
});
test('deep in debt: warned, a month later 9 points off and his dearest man sold, and nobody else learns the sum', async () => {
  const g = start('deep'), { file } = (await g.run('saves', undefined, 1))[0]!; await has(g, 'deep', -600e6);
  assert.equal((await g.run('money', undefined, 1)).debt.step, 4); const him = (await g.run('market', undefined, 1)).find((p) => p.club !== undefined && p.club !== 10)!; assert.match((await g.run('deal', { player: him.id }, 1)).closed!, /You owe/);
  // two months of the summer in one test: the clock goes back to the first day after the warning
  await day(g, '2026-08-01'); let h = await g.run('home', undefined, 1), d = (await g.run('money', undefined, 1)).debt; assert.ok(d.warned && !d.points, JSON.stringify(d)); assert.ok(h.inbox.some((m) => /lost patience/.test(m.subject))); assert.ok(!h.inbox.some((m) => / is sold$/.test(m.subject)), 'not before the month is over');
  const best = (await g.run('money', undefined, 1)).men.sort((a, b) => b.worth - a.worth)[0]!;
  await g.run('close', undefined, 1); const db = openSave(join(dir, 'deep', file)); db.exec("UPDATE ledger SET month = '2026-06' WHERE month = '2026-07'; UPDATE save_meta SET game_date = '2026-07-31'"); db.close(); await g.run('open', { file }, 1);
  await day(g, '2026-08-01'); h = await g.run('home', undefined, 1); const m = await g.run('money', undefined, 1); d = m.debt; assert.equal(d.points, DEBT.points[4]);
  const line = h.table.find((r) => r.club === 10)!; assert.equal(line.docked, 9); assert.equal(line.points, -9); assert.ok(h.inbox.some((q) => q.subject === `${best.name} is sold`)); assert.ok(!m.men.some((q) => q.id === best.id)); assert.ok((await g.run('books', undefined, 1)).some((r) => r.interest > 0));
  const his = await g.run('home', undefined, 2); assert.ok(his.inbox.some((q) => /9 points off/.test(q.subject))); assert.equal(his.table.find((r) => r.club === 10)!.docked, 9); assert.ok(!JSON.stringify(his).includes(String(d.owed)));
  // paid between two month ends: the old warning is gone the next morning
  await g.run('close', undefined, 1); { const db = openSave(join(dir, 'deep', file)); db.exec('UPDATE budgets SET money = 5000000 WHERE club_id = 10'); db.close(); } await g.run('open', { file }, 1); const back = await g.run('home', undefined, 1); await g.run('continue', { to: new Date(Date.parse(back.date) + 86_400_000).toISOString().slice(0, 10) }, 1); d = (await g.run('money', undefined, 1)).debt; h = await g.run('home', undefined, 1);
  await g.run('close', undefined, 1); { const db = openSave(join(dir, 'deep', file)), x = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j); assert.ok(!x.debt[1].warned && !x.debt[1].due, JSON.stringify(x.debt)); db.close(); } await g.run('open', { file }, 1);
  console.log(h.inbox.filter((q) => q.sender === 'Owner').map((q) => `${q.date} ${q.subject}: ${q.body}`));
  await g.run('close', undefined, 1); await g.run('open', { file }, 1); assert.deepEqual((await g.run('money', undefined, 1)).debt, d); assert.deepEqual((await g.run('home', undefined, 1)).table, h.table); g.close();
});
