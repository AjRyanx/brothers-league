/** What a place is worth: prizes, the price of the bottom two, champions and past seasons */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { juneMoney } from '@bl/engine';
import { Crew, Game } from '../src/index.ts';
import { playTo } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-stakes-')), crew = new Crew(2), ME = 10, sent = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T; after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
/** A league whose season is over. My club has won or lost everything. */
async function over(name: string, wins: boolean) {
  const g = new Game(join(dir, name), crew); g.walk = 0; g.summer = false; await g.run('new', { name, manager: 'Dan', seed: 'stakes', club: ME, g: 'm', face: 1 });
  const file = (await g.run('saves', undefined))[0]!.file; await g.run('close', undefined); playTo(join(dir, name, file), 29, (f) => (f.home === ME ? (wins ? [2, 0] : [0, 2]) : f.away === ME ? (wins ? [0, 2] : [2, 0]) : f.home < f.away ? [1, 0] : [1, 1]));
  return { g, file, home: await g.run('open', { file }) };
}
const until = async (g: Game, date: string) => { for (let i = 0; (await g.run('home', undefined)).date < date; i++) { assert.ok(i < 60, 'time goes on'); await g.run('continue', { to: date }); } };

test('in the bottom two he stays up, picks one of three to sell, and loses a quarter of his budget', async () => {
  const { g, file, home } = await over('low', false), end = home.end!; assert.ok(home.over); assert.equal(home.table.findIndex((r) => r.club === ME), 15);
  assert.equal(end.prize, juneMoney(1, 16)); assert.equal(end.stake!.men.length, 3); assert.ok(end.stake!.men[0]!.worth >= end.stake!.men[1]!.worth && end.stake!.men[1]!.worth >= end.stake!.men[2]!.worth);
  const own = await g.run('squad', { club: ME }), pick = end.stake!.men[1]!;
  await assert.rejects(g.run('stake', { player: own.find((p) => !end.stake!.men.some((m) => m.id === p.id))!.id }), /one of these three/);
  await g.run('stake', { player: pick.id }); await g.run('close', undefined); assert.equal((await g.run('open', { file })).end!.stake!.chosen, pick.id, 'it is kept');
  await until(g, '2027-06-02'); const now = await g.run('home', undefined), sold = now.end!.sold!; assert.ok(now.over && now.end!.paid && !now.end!.stake); assert.equal(sold.name, pick.name); assert.ok(sold.fee > 0 && sold.cut > 0);
  await assert.rejects(g.run('stake', { player: pick.id }), /Nobody has to be sold/);
  const squad = await g.run('squad', { club: ME }); assert.ok(!squad.some((p) => p.id === pick.id)); assert.equal((await g.run('player', { id: pick.id })).club, sold.club);
  const money = (await g.run('money', undefined)).money; assert.ok(Math.abs(money - (sold.cut * 3 + sold.fee)) <= 3, 'three quarters stay, and the fee is his'); assert.equal((await g.run('books', undefined))[0]!.prize, juneMoney(1, 16));
  assert.equal(now.inbox.filter((m) => m.subject === `${pick.name} is sold`).length, 1); assert.ok(!now.inbox.some((m) => m.body.includes('for A player')));
  await g.run('close', undefined); assert.deepEqual(sent((await g.run('open', { file })).end), sent(now.end)); assert.equal((await g.run('money', undefined)).money, money, 'only once');
  await until(g, '2027-07-01'); const next = await g.run('home', undefined); assert.equal(next.year, 2027); assert.equal(next.end, undefined); assert.equal(next.summer!.now, 1); assert.equal(next.summer!.cut, sold.cut); assert.equal(next.summer!.sold!.name, pick.name); assert.ok(!next.summer!.went?.some((p) => p.id === pick.id));
  const [past] = await g.run('history', undefined); assert.equal(past!.tables[0].at(-1)!.club, ME); assert.equal(next.summer!.rest, past!.tables[0][8]!.club); await g.run('close', undefined);
});
test('whoever says nothing loses the least valuable of the three', async () => {
  const { g, home } = await over('quiet', false), last = home.end!.stake!.men.at(-1)!; await until(g, '2027-07-01');
  const { summer } = await g.run('home', undefined); assert.equal(summer!.sold!.name, last.name); assert.equal((await g.run('player', { id: last.id })).club, summer!.sold!.club); await g.run('close', undefined);
});
test('champions get the biggest prize, lift the trophy with their captain, and begin the next season with the Crown', async () => {
  const { g, home } = await over('top', true), end = home.end!, before = (await g.run('money', undefined)).money; assert.equal(end.champions, ME); assert.equal(end.prize, juneMoney(1, 1)); assert.equal(end.stake, undefined); assert.ok(end.ahead > 0);
  assert.ok((await g.run('squad', { club: ME })).some((p) => p.id === end.captain!.id)); assert.equal(end.rest, home.table[8]!.club);
  await until(g, '2027-07-01'); const now = await g.run('home', undefined); assert.equal(now.summer!.cut, undefined); assert.ok(now.summer!.money!.has >= before + 30e6); assert.equal(now.table.find((r) => r.wears)?.club ?? now.next!.crown, ME); await g.run('close', undefined);
});
