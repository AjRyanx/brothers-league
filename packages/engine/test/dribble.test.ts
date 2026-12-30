/** Taking on a defender: it happens, it is a real duel, and it is decided on the pitch. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createMatch, HARROW_BAY, type Match, type MatchRecord, type MatchSetup, playMatch, type SquadPlayer, statsFrom } from '../src/index.ts';

const cases: { input: MatchSetup }[] = JSON.parse(readFileSync(new URL('./fixtures/harrow-bay.json', import.meta.url), 'utf8'));
const duels = (m: Match): MatchRecord[] => m.rec.filter((e) => e.action === 'dribble' && e.outcome !== 'kept' && /* the other kinds are no duels: see duels.test.ts */ e.factors?.move !== undefined);
const games = cases.slice(0, 16).map((c) => c.input);

test('players take on defenders, and both sides win some of these duels', () => {
  const all = games.map((g) => playMatch(g)), list = all.flatMap(duels), past = list.filter((e) => e.outcome === 'past').length;
  assert.ok(list.length / all.length > 20 && list.length / all.length < 90, `${list.length / all.length} a match`);
  assert.ok(past / list.length > 0.35 && past / list.length < 0.65, `${past} of ${list.length} won`);
  assert.deepEqual([...new Set(list.map((e) => e.factors!.move))].sort(), [0, 1, 2], 'all three moves are used');
  for (const e of list) assert.ok(['past', 'lost', 'fouled', 'held'].includes(e.outcome) && e.p! > 0 && e.p! < 1 && e.second !== undefined);
  for (const m of all) for (const t of [0, 1] as const) { const a = statsFrom(m.rec)[t]; assert.equal(a.tack, m.st[t].tack); assert.equal(a.foul, m.st[t].foul); }
});
test('with Harrow Bay settings nobody does', () => { for (const g of games.slice(0, 4)) assert.equal(duels(playMatch(g, HARROW_BAY)).length, 0); });
test('whoever gets past has the ball and leaves his man behind', () => {
  let seen = 0, behind = 0;
  for (const g of games.slice(0, 8)) {
    const m = createMatch(g);
    let n = 0;
    const watch: { by: number; on: number; at: number }[] = [];
    for (let i = 0; i < 40000 && !m.over; i++) {
      m.step();
      if (m.brk) m.second();
      for (; n < m.rec.length; n++) {
        const e = m.rec[n]!;
        if (e.action !== 'dribble' || e.outcome !== 'past' || e.factors?.move === undefined) continue;
        const by = m.P.find((p) => p.t === e.team && p.num === e.who)!, on = m.P.find((p) => p.t !== e.team && p.num === e.second)!;
        assert.equal(m.ball.own, by.i);
        assert.ok(Math.hypot(by.x - on.x, by.y - on.y) < 3, 'they were close to each other');
        watch.push({ by: by.i, on: on.i, at: i + 4 });
      }
      for (const w of watch) if (w.at === i && m.ball.own === w.by) { const a = m.P[w.by]!, b = m.P[w.on]!, goal = a.t ? 0 : 105; seen++; if (Math.hypot(a.x - goal, a.y - 34) < Math.hypot(b.x - goal, b.y - 34)) behind++; }
    }
  }
  assert.ok(seen > 40 && behind / seen > 0.75, `${behind} of ${seen}`);
});
test('a gifted dribbler tries more and wins more than an ordinary one', () => {
  const play = (tec: number) => {
    let tried = 0, won = 0;
    for (const g of cases.slice(0, 40).map((c) => c.input)) {
      const slot = g.home.xi.findIndex((p) => p.pos === 'WG' || p.pos === 'ST'), xi = g.home.xi.map((p, i): SquadPlayer => (i === slot ? { ...p, s: { ...p.s, tec } } : p)), num = xi[slot]!.num;
      const mine = duels(playMatch({ ...g, home: { ...g.home, xi } })).filter((e) => e.team === 0 && e.who === num);
      tried += mine.length; won += mine.filter((e) => e.outcome === 'past').length;
    }
    return { tried, share: won / tried };
  };
  const good = play(92), ordinary = play(50);
  assert.ok(ordinary.tried > 30 && good.tried > ordinary.tried * 1.5 && good.share > ordinary.share + 0.05, JSON.stringify({ good, ordinary }));
});
