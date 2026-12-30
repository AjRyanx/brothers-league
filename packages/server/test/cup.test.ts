/** The Open Cup in the game: it is drawn, played between the matchdays, saved, paid and told */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';
import { createRng } from '@bl/shared';
import { assistantSheet, choiceOf, CUP, isCup, makeWorld, openRound, startSeason } from '@bl/engine';
import { Crew, Day, Game, LiveMatch } from '../src/index.ts';
import { playTo } from './playout.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-cup-')), crew = new Crew(3), ME = 10; after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });
async function at(name: string, round: number, of: Parameters<typeof playTo>[2] = (f) => (f.home < f.away ? [1, 0] : [1, 1]), more?: (db: DatabaseSync) => void) {
  const g = new Game(join(dir, name), crew); g.walk = 0; g.summer = false; await g.run('new', { name, manager: 'Dan', seed: 'cup', club: ME, g: 'm', face: 1 }); const { file } = (await g.run('saves', undefined))[0]!; await g.run('close', undefined);
  playTo(join(dir, name, file), round, of); if (more) { const db = new DatabaseSync(join(dir, name, file)); more(db); db.close(); } return { g, file, home: await g.run('open', { file }) };
}
const sent = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

test('the first tie comes after matchday 6, is played, paid and told, and is still there after loading', async () => {
  const { g, file, home } = await at('tie', 6), { next } = home; assert.ok(next && isCup(next.round) && next.round === 101, 'his next match is in the cup'); const cup = await g.run('cup', undefined); assert.equal(cup.ties.length, 16); assert.equal(cup.winner, undefined);
  assert.ok(!(await g.run('fixtures', { division: 1 })).some((f) => isCup(f.round)), 'the league has its own list'); const points = (t: typeof home.table) => t.map((q) => [q.club, q.points, q.scored]), table = points(home.table), money = (await g.run('money', undefined)).money, r = await g.run('quick', undefined); assert.equal(r.round, 101); assert.equal(r.date, next.date);
  const now = await g.run('home', undefined), side = r.home === ME ? 0 : 1, won = (r.pens ?? r.score)[side]! > (r.pens ?? r.score)[1 - side]!; assert.notDeepEqual((r.pens ?? r.score)[0], (r.pens ?? r.score)[1]); assert.deepEqual(points(now.table), table, 'the table is the same'); assert.equal(now.last!.round, 101); assert.equal(now.next!.round, 7); assert.ok(now.paper!.headline);
  assert.equal((await g.run('money', undefined)).money, money + (won ? CUP.prize[0]! * 1e6 : 0)); assert.ok(now.inbox.some((m) => m.subject === (won ? 'We are in the last 16 of the Open Cup' : 'We are out of the Open Cup')));
  // the other ties and matchday 7 are played on the way to the next one
  await g.run('quick', undefined); const later = await g.run('cup', undefined); assert.equal(later.ties.filter((t) => t.round === 101 && t.score).length, 16); assert.equal(later.ties.filter((t) => t.round === 102).length, 8, 'the last 16 are drawn'); if (won) assert.ok((await g.run('home', undefined)).inbox.some((m) => m.subject.startsWith('Open Cup: ')));
  const purse = (await g.run('money', undefined)).money, mail = (await g.run('home', undefined)).inbox.map((m) => m.subject); await g.run('close', undefined); await g.run('open', { file }); assert.equal((await g.run('money', undefined)).money, purse, 'the prize is saved'); assert.deepEqual((await g.run('home', undefined)).inbox.map((m) => m.subject), mail); assert.deepEqual(sent(await g.run('cup', undefined)), sent(later)); assert.equal((await g.run('report', { round: 101 })).home, r.home); await g.run('close', undefined);
});
test('the final is played on another ground after the league, and the winner is forgiven the bottom two', async () => {
  // everything but the final is made up. He is last in the league.
  const { g, home } = await at('final', 29, (f) => (f.home === ME ? [0, 2] : f.away === ME ? [2, 0] : f.home < f.away ? [1, 0] : [1, 1]), (db) => {
    const put = db.prepare('INSERT INTO cup_ties (year, round, home_id, away_id, seed, home_goals, away_goals, extra, pens_home, pens_away) VALUES (2026,?,?,?,1,?,?,0,NULL,NULL)');
    let left = (db.prepare('SELECT id FROM clubs WHERE id <= 32 ORDER BY id').all() as { id: number }[]).map((c) => c.id); left = [ME, ...left.filter((c) => c !== ME)];
    for (let n = 1; left.length > 2; n++) { const next: number[] = []; for (let i = 0; i < left.length; i += 2) { put.run(100 + n, left[i]!, left[i + 1]!, 1, 0); next.push(left[i]!); } left = next; }
  });
  assert.equal(home.next!.round, 105); assert.ok(!home.over); assert.ok(home.next!.ground && ![home.next!.home, home.next!.away].includes(home.next!.ground)); const r = await g.run('quick', undefined); assert.equal(r.ground, home.next!.ground); const end = (await g.run('home', undefined)).end!, won = end.cup === ME; assert.ok(end.cup); assert.equal(!!end.stake, !won);
  await g.run('close', undefined);
});
test('a live shoot-out: every penalty is seen at the same goal, brothers wait for each other, and nobody is told too early', () => {
  const s = startSeason(makeWorld(createRng('live'), 'live'), 1, [ME]), sheet = assistantSheet(s, ME), all = openRound(s, new Map([[ME, choiceOf(s, ME, sheet)]])), ready = { ...all.find((r) => r.home === ME || r.away === ME)!, knockout: true as const }, side = ready.home === ME ? 0 as const : 1 as const, other = { ...all.find((r) => r.home !== ready.home)! };
  let live!: LiveMatch; for (let seed = 1; ; seed++) { live = new LiveMatch({ ...ready, seed }, side, sheet, true); live.m.half = 4; live.m.t = 7150; const q = new LiveMatch({ ...ready, seed }, side, sheet, true); q.m.half = 4; q.m.t = 7150; q.finish(); if (q.m.pens) break; }
  const done = new LiveMatch(other, 0, undefined, true); done.finish(); const day = new Day([{ id: 1, name: 'Dan', club: ME, side, live }, { id: 2, name: 'Leo', club: other.home, side: 0, live: done }], { here: () => true, absent: () => false }, String); assert.ok(!day.over);
  let t = 0; const step = () => { day.advance(0.05); t += 0.05; assert.ok(t < 700, 'it ends'); }; while (live.phase !== 'half-time') step(); const rest = live.now(0, side); assert.equal(rest.after, 'pens'); assert.equal(rest.pens, undefined); assert.ok(rest.left > 30);
  live.plan({ ...live.sheets[side]!, shootout: [sheet.xi[7]!, sheet.xi[3]!] }, side); assert.equal(live.changes[side].at(-1)!.what, 'Who takes the penalties'); day.resume(1); step(); assert.equal(live.phase, 'play', 'Leo has finished, so only Dan has to be ready');
  assert.match(live.timeout(side)!, /no timeouts/); let kicks = 0, cuts = live.cuts; const takers: number[] = [];
  while (!live.over) { step(); const n = live.now(0, side); if (live.over) break; assert.equal(n.half, 5); const p = n.pens!; assert.ok(p.kicks.length >= kicks && p.kicks.length <= kicks + 1); assert.equal(p.score[0] + p.score[1], p.kicks.filter((k) => k.how === 'goal').length); assert.ok(p.kicks.length <= live.m.pens!.kicks.length);
    if (p.next && takers.length === p.kicks.length) { takers.push(p.next.player); const f = live.shown(Math.floor(live.head)); assert.ok(f[44]! > 9300 && Math.abs(f[45]! - 3400) < 5, `the ball lies on the same spot: ${f[44]}`); } kicks = p.kicks.length; assert.ok(live.cuts - cuts < 60); }
  const end = live.now(0, side), mine = end.pens!.kicks.filter((k) => k.side === side).map((k) => k.player); assert.deepEqual(end.pens!.kicks.map((k) => k.player), takers); assert.deepEqual(mine.slice(0, 2), [sheet.xi[7], sheet.xi[3]]); assert.ok(end.pens!.over && day.over); void cuts;
});
test('two brothers: the assistant of one who is away keeps to his order for the penalties, and each hears only about his own cup', async () => {
  const g = new Game(join(dir, 'two'), crew); g.walk = 0; g.summer = false; g.create('Two', 'cup', [{ name: 'Leo', g: 'm', face: 1, club: ME }, { name: 'Sam', g: 'm', face: 2, club: 3 }]); const { file } = (await g.run('saves', undefined, 1))[0]!; await g.run('close', undefined, 1);
  playTo(join(dir, 'two', file), 6, (f) => (f.home < f.away ? [1, 0] : [1, 1])); await g.run('open', { file }, 1);
  for (const who of [1, 2]) { const { sheet } = await g.run('team', undefined, who); await g.run('team.save', { sheet: { ...sheet, shootout: [sheet.xi[who + 3]!, sheet.xi[1]!] } }, who); }
  const orders = await Promise.all([1, 2].map(async (who) => (await g.run('team', undefined, who)).sheet.shootout));
  for (let i = 0; i < 4 && (await g.run('home', undefined, 1)).last?.round !== 101; i++) await g.matchday(new Set([2]));
  for (const [i, club] of [ME, 3].entries()) { const h = await g.run('home', undefined, i + 1), r = await g.run('report', { round: 101 }, i + 1); assert.ok(r.home === club || r.away === club); assert.deepEqual(r.kick!.sheet.shootout, orders[i]); assert.equal(!!r.kick!.away, i === 1); const told = h.inbox.filter((m) => /last 16 of the Open Cup|out of the Open Cup/.test(m.subject)); assert.equal(told.length, 1); }
  assert.deepEqual((await g.run('team', undefined, 2)).sheet.shootout, orders[1]); await g.run('close', undefined, 1);
});
