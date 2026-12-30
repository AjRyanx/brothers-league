/** Prices, wages, contracts and budgets: what each brother sees of them, and that nothing is lost. Transfers and Seasons v2, step 2. */
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import { leftOf, MONEY, nice } from '@bl/engine';
import { Crew, Game } from '../src/index.ts';
import { playOut, withoutGiants } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-money-')), crew = new Crew(), sent = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const people = [{ name: 'Leo', g: 'm' as const, face: 1, club: 10 }, { name: 'Dan', g: 'm' as const, face: 2, club: 11 }], budgetOf = (rank: number) => nice(200e6 * 0.15 ** ((rank - 1) / 15)), make = (name: string) => { const g = new Game(join(dir, name), crew); g.summer = false; return g; };

test('everybody can look up every player, and nobody sees what is not his', async () => {
  const g = make('look'); g.create('Money', 'money', people);
  const start = performance.now(), all = await g.run('market', undefined, 1), took = performance.now() - start, leo = await g.run('money', undefined, 1), dan = await g.run('money', undefined, 2), world = await g.run('world', undefined, 1);
  assert.equal(all.length, 1189, '38 clubs of 25, 30 men without a club and 209 abroad'); assert.equal(new Set(all.map((p) => p.id)).size, 1189); assert.equal(all.filter((p) => p.club === undefined && !p.abroad).length, 30); assert.ok(took < 1500, `${took} ms`);
  for (const p of all.filter((q) => q.club !== undefined)) { assert.ok(p.price > 0 && p.wants > 0 && /^20(2[7-9]|3[01])-06-30$/.test(p.ends)); assert.equal(p.asked, p.club !== 10 && p.club !== 11); assert.ok(!('wage' in p)); }
  // the same for both, and the same again
  const plain = (rows: typeof all) => rows.map(({ view: _, ovr: _o, guess: _g, ...p }) => p); assert.deepEqual(plain(await g.run('market', undefined, 2)), plain(all), 'only the words of the two staffs differ, and each sees the levels of his own men');
  // equal money, and room for wages
  for (const m of [leo, dan]) { assert.equal(m.money, budgetOf(m === leo ? 10 : 11)); assert.equal(m.bill, m.men.reduce((a, p) => a + p.wage, 0)); assert.equal(m.wages, nice(m.bill * MONEY.room)); assert.ok(m.men.filter((p) => p.last).length <= 3); }
  assert.equal(leo.men.length, (await g.run('squad', undefined, 1)).length);
  // what a man earns goes to his own manager only. His hidden limit goes to nobody.
  const his = dan.men[0]!, seen = await g.run('player', { id: his.id }, 1), own = await g.run('player', { id: his.id }, 2); assert.equal(seen.money.wage, undefined); assert.equal(own.money.wage, his.wage); assert.equal(seen.money.price, own.money.price);
  const theirs = all.filter((p) => p.asked).sort((a, b) => b.price - a.price)[0]!, card = await g.run('player', { id: theirs.id }, 1); assert.equal(card.money.price, theirs.price); assert.ok(card.money.why.length); assert.equal(card.money.wage, undefined);
  assert.ok(!/limits|potential/.test(JSON.stringify([all, card, leo])));
  // stronger clubs' men cost more
  const mean = (d: 1 | 2) => { const x = all.filter((p) => world.find((c) => c.id === p.club)?.division === d); return x.reduce((a, p) => a + p.price, 0) / x.length; }; assert.ok(mean(1) > mean(2) * 5);
  const mail = (await g.run('home', undefined, 1)).inbox.find((m) => m.subject === 'Your budgets')!; assert.match(mail.body, /64m for transfers/); assert.equal(mail.link, 'transfers');
  // closed and opened, it is all as it was
  const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1); await g.run('open', { file }, 1);
  assert.deepEqual(sent(await g.run('market', undefined, 1)), sent(all)); assert.deepEqual(sent(await g.run('money', undefined, 2)), sent(dan)); g.close();
});

test('a summer brings new money, and contracts that are over are over, in one go or day by day', async () => {
  const g = make('summer'); g.create('Money', 'summer-money', [people[0]!]); await g.run('scouts', { stops: false }, 1);
  // the season is over at once: results written into the save, none of them played
  const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1);
  playOut(join(dir, 'summer', file), '2027-04-27'); await g.run('open', { file }, 1);
  assert.ok((await g.run('home', undefined, 1)).over); const before = await g.run('money', undefined, 1), place = (await g.run('table', { division: 1 }, 1)).table.find((r) => r.club === 10)!.place; await g.run('close', undefined, 1);
  make('days').close(); copyFileSync(join(dir, 'summer', file), join(dir, 'days', file)); const slow = make('days');
  await g.run('open', { file }, 1); await g.run('continue', undefined, 1);
  // the other one stops on the way: before the money, after it, and once more
  await slow.run('open', { file }, 1); await slow.run('continue', { to: '2027-05-20' }, 1); assert.equal((await slow.run('money', undefined, 1)).money, before.money + (await slow.run('books', undefined, 1)).reduce((n, r) => n + leftOf(r) - r.aside, 0));
  await slow.run('continue', { to: '2027-06-03' }, 1); const june = await slow.run('money', undefined, 1); assert.ok(june.money > before.money); await slow.run('close', undefined, 1); await slow.run('open', { file }, 1);
  await slow.run('continue', { to: '2027-06-20' }, 1); assert.equal((await slow.run('money', undefined, 1)).money, june.money, 'only once'); await slow.run('continue', undefined, 1);
  const now = await g.run('money', undefined, 1), home = await g.run('home', undefined, 1), m = home.summer!.money!; assert.deepEqual(sent(await slow.run('money', undefined, 1)), sent(now)); slow.close();
  assert.equal(now.money, before.money + (await g.run('books', undefined, 1)).reduce((n, r) => n + leftOf(r) - r.aside, 0)); assert.equal(now.money, m.has); assert.ok(m.got >= (place > 17 ? 4.5e6 : 15e6) && m.got <= 90e6); assert.ok(now.wages >= now.bill); assert.equal(m.bill, now.bill);
  // nobody goes on by himself any more
  const last = before.men.filter((p) => p.last); assert.ok(last.length > 0); assert.equal(home.summer!.renewed!.length, 0); assert.ok(last.every((p) => !now.men.some((q) => q.id === p.id))); assert.ok(last.every((p) => [...home.summer!.went!, ...home.summer!.left].some((q) => q.id === p.id)));
  for (const p of now.men) { const old = before.men.find((q) => q.id === p.id); assert.ok(p.ends >= '2028-06-30'); if (old && !old.last) assert.deepEqual([p.wage, p.ends], [old.wage, old.ends]); }
  await g.run('close', undefined, 1); await g.run('open', { file }, 1); assert.deepEqual(sent(await g.run('money', undefined, 1)), sent(now)); g.close();
});

test('a league from before there was money gets contracts and budgets once', async () => {
  const g = make('old'); g.create('Old', 'old', people); for (let i = 0; i < 2; i++) await g.matchday(new Set());
  const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1);
  const db = new DatabaseSync(join(dir, 'old', file)); withoutGiants(db); db.exec("DROP TABLE cup_ties; DROP TABLE IF EXISTS cup_numbers; DROP TABLE IF EXISTS awards; DROP TABLE IF EXISTS cup_photos; UPDATE contracts SET wage = 0, ends = '2027-06-30'; DROP TABLE IF EXISTS match_numbers; DROP TABLE IF EXISTS season_numbers; DROP TABLE budgets; DROP TABLE ledger; DROP TABLE offers; DROP TABLE transfers; DROP TABLE free_agents; DROP TABLE tips; DROP TABLE bids; DROP TABLE listings; DROP TABLE talks; DROP TABLE loan_list; DROP TABLE lessons; ALTER TABLE contracts DROP COLUMN loan_json; ALTER TABLE contracts DROP COLUMN clause; ALTER TABLE contracts DROP COLUMN next_json; ALTER TABLE save_meta DROP COLUMN free_year; ALTER TABLE players DROP COLUMN style; ALTER TABLE players DROP COLUMN weak; DELETE FROM inbox WHERE subject = 'Your budgets'; PRAGMA user_version = 8"); db.close();
  await g.run('open', { file }, 1); const now = await g.run('money', undefined, 2); assert.equal(now.money, budgetOf(11)); assert.ok(now.bill > 0 && now.men.filter((p) => p.last).length <= 3); assert.equal((await g.run('home', undefined, 2)).inbox.filter((m) => m.subject === 'Your budgets').length, 1);
  await g.run('close', undefined, 1); await g.run('open', { file }, 1); assert.deepEqual(sent(await g.run('money', undefined, 2)), sent(now)); assert.equal((await g.run('home', undefined, 2)).inbox.filter((m) => m.subject === 'Your budgets').length, 1); g.close();
});
