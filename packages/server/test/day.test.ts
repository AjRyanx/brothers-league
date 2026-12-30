/** Several matches on one clock */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assistantSheet, choiceOf, makeWorld, openRound, PACE, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { DAY, Day } from '../src/day.ts';
import { LIVE, LiveMatch } from '../src/live.ts';

const NAMES = ['Dan', 'Sam', 'Leo'], DT = 0.05;
/** Three managers in one division. `meet`: the second and third play each other. */
function matchday(seed: string, meet = false) {
  const s = startSeason(makeWorld(createRng(seed), seed), 1), [a, b, c] = s.fixtures.filter((f) => f.round === 1), clubs = [a!.home, b!.away, meet ? b!.home : c!.home], sheets = clubs.map((id) => assistantSheet(s, id));
  const round = openRound(s, new Map(clubs.map((id, i) => [id, choiceOf(s, id, sheets[i]!)]))), there = { here: new Set([1, 2, 3]), absent: new Set<number>() }, lives = new Map<number, LiveMatch>();
  const parties = clubs.map((club, i) => { const ready = round.find((r) => r.home === club || r.away === club)!, side = ready.home === club ? (0 as const) : (1 as const), live = lives.get(ready.home) ?? new LiveMatch(ready, side, sheets[i]!, true); live.join(side, sheets[i]!); lives.set(ready.home, live); return { id: i + 1, name: NAMES[i]!, club, side, live }; });
  const day = new Day(parties, { here: (id) => there.here.has(id), absent: (id) => there.absent.has(id) }, (id) => s.clubs.get(id)!.name);
  const run = (until: () => boolean, most = 800): number => { let t = 0; while (!until() && t < most) { day.advance(DT); t += DT; } assert.ok(t < most, 'it took too long'); return t; };
  return { day, there, run, phases: () => day.lives.map((l) => l.phase) };
}
const secs = (n: number) => { let t = 0; return () => (t += DT) > n; };

test('three matches start, break and end together, and nobody waits long for another match', () => {
  // one late attack or goal makes a long wait: over 14 rounds 5 to 8 s on average, the longest 23 to 42 s
  let waited = 0; const seeds = ['one', 'two', 'three', 'four', 'five', 'six'];
  for (const seed of seeds) {
    const { day, run, phases } = matchday(seed), first = run(() => phases().includes('half-time'));
    const gap = run(() => phases().every((p) => p === 'half-time'));
    /* a late goal or a quick end can take some seconds off: 287 of 300 has been seen */ assert.ok(first > PACE.half - 16 && first < PACE.half + 4, `the half took ${first.toFixed(1)} s`); assert.ok(gap < 45, `${gap.toFixed(1)} s of waiting`); waited += gap / seeds.length;
    if (gap > 0.2) assert.equal(day.over, false);
    // the break ends by itself, in all of them at once
    const rest = run(() => phases().some((p) => p !== 'half-time')); assert.ok(Math.abs(rest - LIVE.halfTime) < 0.3, `${rest}`); assert.deepEqual(phases(), ['play', 'play', 'play']);
    const second = run(() => day.over); assert.ok(second > PACE.half - 20 && second < PACE.half + 40, `the second half took ${second.toFixed(1)} s`);
  }
  assert.ok(waited < 14, `${waited.toFixed(1)} s of waiting on average`);
});
test('the break ends when everybody who is there is ready', () => {
  const { day, there, run, phases } = matchday('break'); run(() => phases().every((p) => p === 'half-time'));
  day.resume(1); day.resume(2); day.advance(DT); assert.equal(day.view(1).people.filter((p) => p.ready).length, 2); assert.deepEqual(phases(), ['half-time', 'half-time', 'half-time']);
  // Leo's connection goes: he gets a moment to come back, and then nobody waits for his answer
  there.here.delete(3); run(secs(DAY.grace - 1)); assert.deepEqual(phases(), ['half-time', 'half-time', 'half-time']); run(secs(1.1)); assert.deepEqual(phases(), ['play', 'play', 'play']); assert.equal(day.view(1).people.some((p) => p.ready), false);
});
test('a timeout stops every match, everybody sees whose it is, and only he can end it', () => {
  const { day, run, phases } = matchday('pause'); run(secs(10));
  const heads = () => day.lives.map((l) => l.head);
  assert.equal(day.timeout(2), undefined); const at = heads(); assert.equal(day.view(1).caller, 2);
  assert.match(day.timeout(1)!, /Sam has a timeout already/); assert.match(day.resume(1)!, /Only Sam/); assert.equal(day.lives[0]!.timeouts[day.parties[0]!.side], 2, 'it cost Dan nothing');
  run(secs(LIVE.timeout - 1)); assert.deepEqual(heads(), at); run(() => phases()[0] === 'play', 2); assert.deepEqual(phases(), ['play', 'play', 'play']);
  day.timeout(2); day.advance(DT); assert.equal(day.resume(2), undefined); assert.deepEqual(phases(), ['play', 'play', 'play']);
  assert.match(day.timeout(2)!, /both timeouts/); assert.equal(day.timeout(1), undefined);
});
test('going faster needs everybody who is there, going slower needs nobody', () => {
  const { day, there, run } = matchday('vote'), speeds = () => new Set(day.lives.map((l) => l.speed)); run(secs(5));
  day.speed(1, 4); assert.deepEqual(day.view(2).vote, { what: 4, by: 1, yes: [1], left: DAY.vote }); assert.match(day.skip(2)!, /Dan’s question/);
  day.answer(2, true); assert.deepEqual([...speeds()], [1]); day.answer(3, false); assert.equal(day.view(1).vote, undefined); assert.match(day.view(1).said!, /Leo said no to 4×/);
  // no answer is a no as well
  day.speed(1, 2); day.answer(2, true); run(() => !day.view(1).vote, DAY.vote + 1); assert.deepEqual([...speeds()], [1]); assert.match(day.view(1).said!, /Not everybody/);
  // whoever is gone does not count
  day.speed(1, 2); day.answer(2, true); there.here.delete(3); day.advance(DT); assert.deepEqual([...speeds()], [2]);
  day.speed(2, 1); assert.deepEqual([...speeds()], [1]);
  const flash = day.view(1).flash; // a goal from just before may still be on the screen, but skipping adds none
  day.skip(1); assert.equal(day.over, false); day.answer(2, true); assert.equal(day.over, true); assert.equal(day.view(1).flash, flash);
});
test('goals never stop the clock, and the others hear of them', () => {
  let goals = 0, again = 0, heard = 0;
  for (const seed of ['g1', 'g2']) {
    const { day, run } = matchday(seed), was = new Map(day.lives.map((l) => [l, 0]));
    run(() => {
      for (const l of day.lives) {
        const n = l.score[0] + l.score[1];
        if (n > was.get(l)!) { goals += n - was.get(l)!; was.set(l, n); const other = day.parties.find((p) => p.live !== l)!, own = day.parties.find((p) => p.live === l)!; if (day.view(other.id).flash) heard++; assert.equal(day.view(own.id).flash?.includes(`${n} goals`), undefined); }
        if (l.replay) { const at = l.head; again++; if (l.phase === 'play' && at + 1 < l.frames) { /* checked below: the head moves although a goal is shown */ } }
      }
      return day.over;
    });
  }
  assert.ok(goals > 5); assert.ok(heard >= goals - 2, `${heard} of ${goals}`); assert.ok(again > goals * 40, 'they are shown again');
});
test('while a goal is shown again the match goes on', () => {
  const { day, run } = matchday('g1'); let moved = 0;
  run(() => { const l = day.lives.find((x) => x.replay && x.phase === 'play'); if (l) { const a = l.head, b = l.replay!.at; day.advance(DT); if (l.head > a) moved++; if (l.replay) assert.notEqual(l.replay.at, b); } return moved > 60 || day.over; });
  assert.ok(moved > 60);
});
test('an assistant looks after the team of somebody who is gone, until he is back', () => {
  const { day, there, run, phases } = matchday('subs'), leo = day.parties[2]!; there.here.delete(3); there.absent.add(3);
  assert.equal(day.view(1).people[2]!.state, 'assistant');
  run(() => phases().every((p) => p === 'half-time')); run(() => day.over);
  const subs = leo.live.m.subs[leo.side]!; assert.ok(subs > 0, 'tired men came off'); assert.equal(day.parties[0]!.live.m.subs[day.parties[0]!.side], 0, 'nobody touches the team of somebody who is there');
  assert.deepEqual(leo.live.sheet.xi, leo.live.m.team(leo.side).map((p) => p.q.id)); assert.equal(leo.live.sheet.xi.some((id) => leo.live.sheet.bench.includes(id)), false);
});
test('brothers who meet share one match, and each is in charge of his own side', () => {
  const { day, there, run, phases } = matchday('meet', true), [, sam, leo] = day.parties, l = sam!.live; assert.equal(day.lives.length, 2); assert.equal(l, leo!.live);
  assert.deepEqual(day.view(1).matches.map((m) => m.managers), [[2, 3]]); assert.deepEqual(day.view(2).matches.map((m) => m.managers), [[1]]);
  run(secs(8));
  // each has two timeouts of his own
  day.timeout(2); day.resume(2); day.timeout(2); day.resume(2); assert.match(day.timeout(2)!, /both timeouts/); assert.equal(day.timeout(3), undefined); assert.match(day.resume(2)!, /Only Leo/); day.resume(3);
  assert.deepEqual([l.timeouts[sam!.side], l.timeouts[leo!.side]], [0, 1]);
  // each changes his own team, and hears only of his own changes
  const mine = l.sheets[sam!.side]!, his = l.sheets[leo!.side]!; l.plan({ ...his, form: '3-5-2', plan: { ...his.plan, press: 2 } }, leo!.side);
  assert.equal(l.m.T[leo!.side]!.tac.form, '3-5-2'); assert.deepEqual(l.sheets[sam!.side], mine);
  assert.equal(l.now(0, sam!.side).change, undefined); assert.match(l.now(0, leo!.side).change!.what, /Shape/); assert.deepEqual(l.now(0, sam!.side).sheet, mine);
  const on = l.ready.sheets[leo!.side].bench!.find((q) => q.pos !== 'GK')!.id!, off = l.m.team(leo!.side)[8]!.q.id!; assert.match(l.sub(off, on, sam!.side)!, /not on the pitch/); assert.equal(l.sub(off, on, leo!.side), undefined); assert.ok(l.sheets[leo!.side]!.xi.includes(on)); assert.deepEqual(l.sheets[sam!.side], mine);
  // how tired the other team is stays its own business. A spectator sees neither.
  const energy = (side: 0 | 1 | null) => [0, 1].map((t) => l.now(0, side).on.slice(t * 11, t * 11 + 11).some((p) => p.energy > 0));
  assert.deepEqual([energy(0), energy(1), energy(null)], [[true, false], [false, true], [false, false]]); const seen = l.now(0, null); assert.deepEqual([seen.sheet, seen.change, seen.timeouts], [undefined, undefined, 0]);
  // Leo goes: the assistant helps only him
  there.here.delete(3); there.absent.add(3); run(() => phases().every((p) => p === 'half-time')); run(() => day.over);
  assert.ok(l.m.subs[leo!.side] > 1); assert.equal(l.m.subs[sam!.side], 0); assert.equal(l.changes[sam!.side].length, 2);
});
