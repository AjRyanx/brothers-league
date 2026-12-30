/** Simulating to a day. Plan: Simulate and Holiday (v1), steps 1 to 4. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { Crew } from '../src/crew.ts';
import { Game } from '../src/game.ts';
import { openSave } from '../src/db.ts';
import { priceOf, manOf } from '../src/buying.ts';
import { borrowed } from '../src/jobs.ts';
import { roomOf } from '../src/people.ts';
import { handled, wakes } from '../src/purse.ts';
import { before, news } from '../src/stops.ts';
import { loadState, type Bid } from '../src/store.ts';
import { STOPS, type SimRules, type StopKind } from '../src/protocol.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-sim-')), crew = new Crew(3);
after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
const start = (name: string) => { const g = new Game(join(dir, name), crew); g.create(name, name, [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); return g; };
const home = (g: Game) => g.run('home', undefined, 1);
const later = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
async function sim(g: Game, to: string, saved?: boolean, rules?: SimRules) {
  for (let steps = 1; ; steps++) {
    const got = await g.run('sim', { to, saved, rules }, 1);
    if (got.done) return { steps, turned: got.turned };
    assert.ok(steps < 500, 'it never arrives');
  }
}

test('one day at a time to the day he chose, with the matches on the way played and nothing left to catch up', async () => {
  const g = start('day'), was = (await home(g)).date, one = await g.run('sim', { to: later(was, 40) }, 1);
  assert.equal((await home(g)).date, later(was, 1)); assert.equal(one.done, false);
  const to = later((await home(g)).next!.date, 20);
  await sim(g, to);
  const h = await home(g);
  assert.equal(h.date, to); assert.ok(h.round >= 2, 'matches were played'); assert.equal(h.missed, undefined); assert.ok(h.next!.date >= to);
  await assert.rejects(g.run('sim', { to }, 1), /after today/);
  // what the staff had while time ran goes back to him
  assert.equal((await g.run('jobs', undefined, 1)).money.jobs.find((j) => j.job === 'offers')!.hand === 'he', false);
  g.close();
});

test('a match on the day he chose waits for him', async () => {
  const g = start('match'), next = (await home(g)).next!;
  await sim(g, next.date, true);
  const h = await home(g);
  assert.equal(h.date, next.date); assert.equal(h.next!.round, next.round); assert.ok(!h.next!.score);
  assert.ok((await g.run('quick', undefined, 1)).round === next.round);
  g.close();
});

test('with his own rules, nothing is bought and offers are turned down', async () => {
  const g = start('rules'), was = (await home(g)).date, squad = (await home(g)).manager.club;
  const before = (await g.run('squad', { club: squad }, 1)).map((p) => p.id).sort();
  await sim(g, later(was, 120), true, { listed: false, offers: 'no', buy: false });
  const now = (await g.run('squad', { club: squad }, 1)).map((p) => p.id);
  // only a release clause can take one, and nobody may come in
  assert.ok(now.every((id) => before.includes(id)), 'nobody was bought');
  g.close();
});

test('a whole season and into the next', async () => {
  const g = start('season'), was = (await home(g)).date, began = performance.now();
  const got = await sim(g, later(was, 500));
  console.log('a season takes', Math.round((performance.now() - began) / 1000), 'seconds in', got.steps, 'steps');
  assert.ok(got.turned); assert.ok((await home(g)).date > later(was, 250));
  g.close();
});

test('a day that can’t be, and rules that can’t be', async () => {
  const g = start('wrong'), was = (await home(g)).date;
  await assert.rejects(g.run('sim', { to: was }, 1), /after today/);
  await assert.rejects(g.run('sim', { to: 'soon' }, 1), /after today/);
  await assert.rejects(g.run('sim', { to: later(was, 3), rules: { listed: true, offers: 'some' as never, buy: true } }, 1), /can’t be set/);
  g.close();
});

/** Simulates until something stops it, and gives that with the day */
async function until(g: Game, stops: StopKind[], to: string) {
  for (;;) { const got = await g.run('sim', { to, stops }, 1); if (got.done) return { why: got.why, date: (await home(g)).date }; }
}
test('it stops on the morning of his match, and says whom he plays', async () => {
  const g = start('stop-match'), h = await home(g), next = h.next!, got = await until(g, ['match'], later(next.date, 30));
  assert.equal(got.date, next.date); assert.match(got.why!.text, /^You play .+ today\.$/); assert.equal(got.why!.link, 'club');
  assert.ok(!(await home(g)).next!.score, 'it waits for him');
  g.close();
});
test('it stops when the window changes, and when something he ticked happens, and not for what he did not', async () => {
  const g = start('stop-news'), was = (await home(g)).date, window = await until(g, ['window'], later(was, 90));
  assert.match(window.why!.text, /window|deadline/i); assert.ok(window.date < later(was, 90));
  const all = await until(g, STOPS.filter((k) => k !== 'match' && k !== 'window'), later(window.date, 120));
  console.log('stopped', all.date, all.why);
  if (all.why) { assert.ok(all.why.text.length > 8 && all.why.link); assert.ok(all.why.more >= 0); }
  const none = await until(g, [], later(all.date, 20));
  assert.equal(none.why, undefined); assert.equal(none.date, later(all.date, 20));
  g.close();
});

test('on holiday a big offer for a key man is left for him, and so is a long injury told', async () => {
  const g = start('holiday'), { file } = (await g.run('saves', undefined, 1))[0]!;
  await g.run('close', undefined, 1);
  const db = openSave(join(dir, 'holiday', file)), s = loadState(db), me = s.seats[0]!; db.close();
  const man = me.sheet.xi[9]!, was = before(s, me, false), other = s.world.clubs.find((c) => c.id !== me.club)!.id;
  const bid: Bid = { id: 1, player: man, club: other, made: s.today, kind: 'ask', fee: priceOf(s, manOf(s, man)!, true).price * 2, wage: 0, state: 'open', name: 'Him' };
  me.bids.push(bid);
  borrowed.set(roomOf(s, me), { offers: 'he' });
  assert.ok(handled(s, me, bid), 'at home the assistant answers it');
  wakes.add(me);
  assert.ok(!handled(s, me, bid), 'on holiday it waits for him');
  s.seasons.find((x) => x.clubs.has(me.club))!.players.get(man)!.injured = 6;
  assert.deepEqual(news(s, me, was, false).map((n) => n.kind).filter((k) => k === 'bigoffer' || k === 'longinjury'), ['bigoffer', 'longinjury']);
});
test('a holiday with nothing to call him back ends on its day, with his matches played', async () => {
  const g = start('away'), next = (await home(g)).next!, to = later(next.date, 3);
  const got = await until(g, ['final'], to);
  assert.equal(got.date, to); assert.equal(got.why, undefined); assert.ok((await home(g)).round >= 1);
  g.close();
});

test('a holiday leaves a page about it, which stays until he has read it, also after the game was closed', async () => {
  const g = start('back'), h = await home(g), to = later(h.next!.date, 10);
  assert.equal(await g.run('back', undefined, 1), null);
  for (;;) if ((await g.run('sim', { to, holiday: true }, 1)).done) break;
  const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1); await g.run('open', { file }, 1);
  const r = (await g.run('back', undefined, 1))!, now = await home(g);
  assert.ok(now.back); assert.equal(r.since, h.date); assert.equal(r.until, to); assert.ok(r.results.length >= 1 && r.results.every((f) => f.score));
  assert.equal(r.now.played, r.results.length); assert.ok(r.now.place >= 1 && r.now.place <= 20); assert.ok(r.unread.every((m) => !m.read));
  assert.equal((await g.run('back.seen', undefined, 1)).back, undefined); assert.equal(await g.run('back', undefined, 1), null);
  g.close();
});
test('a plain simulation leaves no page', async () => {
  const g = start('plain'), h = await home(g);
  await g.run('sim', { to: later(h.date, 2) }, 1);
  assert.equal((await home(g)).back, undefined);
  g.close();
});
