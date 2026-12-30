/** The academy and the ground: prices, the books, the day they are ready, and that an old league is not changed by them. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fills, INCOME, monthOf, monthsLater, schooled, WORKS, YOUTH } from '@bl/engine';
import { Crew } from '../src/crew.ts';
import { openSave } from '../src/db.ts';
import { Game } from '../src/game.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-works-')), crew = new Crew(1);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const day = async (g: Game, date: string) => { for (let i = 0; i < 60; i++) { const h = await g.run('home', undefined, 1); if (h.date >= date) return; await g.run('continue', { to: date }, 1); } assert.fail('never got there'); };

test('the rules: new seats bring more tickets and no smaller sponsor, and level 1 changes no youngster', () => {
  const club = { division: 1 as const, capacity: 30_000 }, p = { money: 0, wages: 1.5e6, year: 2026 }, was = monthOf(club, p, 1e6, 2, 8), now = monthOf({ ...club, capacity: 36_000 }, p, 1e6, 2, 8, INCOME.staff[1], { seats: 6000, closed: 0 }), shut = monthOf(club, p, 1e6, 2, 8, INCOME.staff[1], { seats: 0, closed: 3800 });
  assert.equal(now.sponsors, was.sponsors); assert.equal(now.tickets - was.tickets, Math.round(2 * 6000 * fills(8) * INCOME.ticket[1])); assert.ok(now.ground > was.ground && shut.tickets < was.tickets && fills(1) > fills(16));
  assert.equal(schooled('a', 1, 1), 0); assert.deepEqual([monthsLater('2026-07-31', 11), monthsLater('2026-08-31', 6), monthsLater('2026-02-10', 10)], ['2027-06-30', '2027-02-28', '2026-12-10']);
  const n = 20_000, sum = Array.from({ length: n }, (_, i) => schooled('s', i, 5)).reduce((a, b) => a + b, 0) / n; assert.ok(Math.abs(sum - (4 * WORKS.lift + 4 * WORKS.rare * WORKS.gem)) < 0.1, String(sum));
});
test('ordering, paying, one at a time, and the day they are ready', async () => {
  const g = new Game(join(dir, 'w'), crew); g.walk = 0; g.create('Works', 'works', [{ name: 'Leo', g: 'm', face: 1, club: 10 }, { name: 'Sam', g: 'm', face: 2, club: 3 }]);
  const { file } = (await g.run('saves', undefined, 1))[0]!, a = await g.run('works', undefined, 1), m = await g.run('money', undefined, 1), world = await g.run('world', undefined, 1); console.log(a);
  const side = a.stands.find((x) => !x.closed)!; await g.run('build', { what: side.side }, 1); await assert.rejects(g.run('build', { what: a.stands.find((x) => x !== side && x.level < 4)!.side }, 1), /One stand/); const b = await g.run('build', { what: 'academy' }, 1); await assert.rejects(g.run('build', { what: 'academy' }, 1), /already/); await assert.rejects(g.run('build', { what: 'moon' as never }, 1), /can’t be built/);
  assert.equal((await g.run('money', undefined, 1)).money, m.money - side.cost - a.academy.cost); assert.ok(b.shut > 0 && b.now.length === 2); assert.deepEqual((await g.run('works', undefined, 2)).now, []);
  assert.equal((await g.run('books', undefined, 1))[0]!.building, side.cost + a.academy.cost); assert.equal((await g.run('world', undefined, 1)).find((c) => c.id === 10)!.site !== undefined, true);
  // the day they are ready is moved to tomorrow
  await g.run('close', undefined, 1); const db = openSave(join(dir, 'w', file)), st = JSON.parse((db.prepare('SELECT settings_json AS j FROM save_meta').get() as { j: string }).j); for (const n of st.works[1].now) n.ends = '2026-07-03'; db.prepare('UPDATE save_meta SET settings_json = ?').run(JSON.stringify(st)); db.close(); await g.run('open', { file }, 1);
  await day(g, '2026-07-05'); const c = await g.run('works', undefined, 1), h = await g.run('home', undefined, 1); assert.equal(c.academy.level, 2); assert.equal(c.capacity, a.capacity + side.seats); assert.equal(c.shut, 0); assert.equal(c.stands.find((x) => x.side === side.side)!.level, side.level + 1);
  assert.ok(h.inbox.some((q) => /is finished/.test(q.subject)) && h.inbox.some((q) => /academy is open/.test(q.subject)));
  await g.run('close', undefined, 1); await g.run('open', { file }, 1); assert.deepEqual(await g.run('works', undefined, 1), c); const now = await g.run('world', undefined, 1); assert.deepEqual(now.filter((x) => x.id !== 10).map((x) => x.stands), world.filter((x) => x.id !== 10).map((x) => x.stands));
  const youthMonth = Math.round(((await g.run('youth', undefined, 1)).boys.filter((b) => b.pro).length * YOUTH.wage) / 12);
  await day(g, '2026-08-01'); assert.equal((await g.run('books', undefined, 1)).find((r) => r.month === '2026-07')!.academy, Math.round(WORKS.upkeep / 12) + youthMonth, 'upkeep and the wages of the boys with a contract'); g.close();
});
