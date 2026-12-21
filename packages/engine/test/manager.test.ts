import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { adapt, advance, assignRoles, canSlow, chooseSystem, type Lineup, makeProfile, makeWorld, manageMatch, type Match, PACE, pickLineup, playMatch, playRound, prepare, PRESETS, type PresetId, type Profile, ROLES, SHAPES, sitOnBench, slotsOf, startHalf, startSeason, tacticsFor, tacticsProblems, teamSheet } from '../src/index.ts';

const world = makeWorld(createRng('managers'), 'managers'), calm: Profile = { philosophy: 'balanced', risk: 0.5, thrift: 0.5, youth: 0.3, patience: 0.5, loyalty: 0.5, teaches: { Keeper: 0.5, Defence: 0.5, Midfield: 0.5, Attack: 0.5 } };
const lineup = (i: number, form: Lineup['form'] = '4-4-2') => pickLineup(world.clubs[i]!.squad, form)!;

test('presets and shapes are legal, and every squad can fill every shape', () => {
  for (const id of Object.keys(PRESETS) as PresetId[]) for (const form of PRESETS[id].forms) assert.deepEqual(tacticsProblems(tacticsFor(id, form)), []);
  assert.equal(SHAPES.length, 6);
  for (const c of world.clubs) for (const form of SHAPES) {
    const l = pickLineup(c.squad, form)!, { roles, duty } = assignRoles(l.xi, form, PRESETS['high press'].plan);
    roles.forEach((r, i) => { assert.ok(ROLES[r].positions.includes(slotsOf(form)[i]!), `${r} at ${slotsOf(form)[i]}`); assert.ok(ROLES[r].duties.includes(duty[i]!)); });
  }
});
test('big clubs lean to possession and pressing, small clubs to blocks and counters', () => {
  const rng = createRng(3), share = (rep: number) => Array.from({ length: 400 }, () => makeProfile(rng, rep)).filter((p) => p.philosophy === 'possession' || p.philosophy === 'high press').length / 400;
  assert.ok(share(85) > 0.55 && share(25) < 0.3);
});
test('managers mostly keep their own style, and do not change system without a clear reason', () => {
  const own = world.clubs.filter((c) => c.system.preset === c.manager.philosophy).length;
  assert.ok(own >= 34, `${own} of 40 play their own style`);
  const changed = world.clubs.filter((c, i) => { const next = chooseSystem(c.squad, c.manager.philosophy, createRng(i), c.system); return next.form !== c.system.form || next.preset !== c.system.preset; }).length;
  assert.ok(changed <= 6, `${changed} of 40 would change`);
});
test('the right answer to each kind of opponent, at least nine times in ten, and never more than two', () => {
  let asked = 0, right = 0;
  world.clubs.slice(0, 20).forEach((_, i) => {
    const l = lineup(i), base = PRESETS.balanced.plan, check = (ok: boolean) => { asked++; if (ok) right++; };
    const at = (own: number, them: number, last: PresetId | undefined, preset: PresetId = 'balanced', profile = calm) => adapt(PRESETS[preset].plan, l.xi, l.form, own, { overall: them, last: last && tacticsFor(last) }, profile, true);
    const strong = at(60, 72, undefined); check(strong.plan.ment < base.ment && strong.plan.compact === 2 && strong.plan.line <= 1);
    check(at(75, 62, undefined).plan.ment > base.ment);
    check(at(75, 62, undefined, 'balanced', { ...calm, risk: 0.1 }).plan.ment === base.ment);
    check(at(99, 95, 'high press', 'possession').plan.pass > 0); // passers below the level: go longer
    check(at(70, 70, 'low block', 'possession').plan.width === 2);
    check(at(70, 70, 'counter-attack', 'possession').changes.includes('full-back stays home'));
    assert.ok(at(60, 72, 'high press').changes.length <= 2);
  });
  assert.ok(right / asked >= 0.9, `${right} of ${asked}`);
});
test('managers chase a game, protect a lead, and keep to three windows and two changes', () => {
  let chased = 0, behind = 0;
  for (let i = 0; i < 24; i++) {
    const l = [lineup(i % 20), lineup((i * 7 + 3) % 20)], sheets = l.map((x, t) => teamSheet(`T${t}`, x, undefined, 60, prepare(x, { preset: 'balanced', form: x.form }, calm, 70, { overall: 70 }, t === 0).tactics)), minds = sheets.map((x) => sitOnBench(calm, x.bench ?? []));
    let late = 0;
    const m = playMatch({ home: sheets[0]!, away: sheets[1]!, seed: i + 1 }, undefined, (x, minute) => { if (minute >= 65 && minute < 71) late = x.score[0] - x.score[1]; }, [(x: Match) => manageMatch(minds[0]!, x, 0), (x: Match) => manageMatch(minds[1]!, x, 1)]);
    for (const t of [0, 1] as const) { assert.ok(m.subs[t] <= 5 && minds[t]!.windows <= 3 && minds[t]!.changes <= 2); assert.ok(m.T[t].tac.ment >= -1 && m.T[t].tac.ment <= 1); }
    if (late < 0) { behind++; if (minds[0]!.log.some((x) => x.what.includes('behind') || x.what.includes('chasing'))) chased++; }
  }
  assert.ok(behind >= 3 && chased / behind >= 0.8, `${chased} of ${behind} chased the game`);
});
test('managers rotate, and the same seed gives the same decisions', () => {
  const play = (rounds: number) => { const s = startSeason(world, 1); for (let i = 0; i < rounds; i++) playRound(s); return s; }, s = play(9);
  assert.deepEqual(play(3).decisions, s.decisions.filter((d) => d.round <= 3));
  const used = [...s.clubs.values()].map((c) => c.squad.filter((p) => s.players.get(p.id)!.apps > 0).length);
  assert.ok(used.reduce((a, b) => a + b, 0) / 20 >= 15, `${used} players used`);
  assert.ok(s.decisions.some((d) => d.why === 'next opponent'));
});
test('every half lasts two real minutes, however many chances it has', () => {
  for (const length of [2700, 2820, 3000]) for (const chances of [0, 1, 4, 8, 15, 40]) {
    const rng = createRng(length * 100 + chances), keys = Array.from({ length: chances }, () => rng.next() * length).sort((a, b) => a - b), dt = 1 / 30;
    let p = startHalf(), slowed = 0, fastest = 0;
    while (p.match < length && p.real < 200) {
      const due = keys.length > 0 && keys[0]! <= p.match, start = due && canSlow(p, length), before = p.match;
      if (due) keys.shift();
      if (start) slowed++;
      p = advance(p, dt, length, start);
      fastest = Math.max(fastest, (p.match - before) / dt);
    }
    assert.ok(Math.abs(p.real - PACE.half) <= 2, `${chances} chances: ${p.real.toFixed(1)} s`);
    assert.ok(chances === 0 || slowed >= Math.min(chances, 3) - 2 && slowed > 0, `${slowed} of ${chances} shown slowly`);
    assert.ok(fastest <= PACE.fastest * 1.1, `${fastest.toFixed(0)} times normal speed`);
  }
});
