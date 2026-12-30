import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { adapt, assignRoles, chooseSystem, type Lineup, makeProfile, makeWorld, manageMatch, type Match, pickLineup, playMatch, playRound, prepare, PRESETS, type PresetId, type Profile, ROLES, SHAPES, sitOnBench, slotsOf, startSeason, tacticsFor, tacticsProblems, teamSheet } from '../src/index.ts';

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
  // three styles go forward (possession, high press, Gegenpress), two wait: low block and counter-attack
  const rng = createRng(3), of = (rep: number) => { const l = Array.from({ length: 1200 }, () => makeProfile(rng, rep).philosophy); return { forward: l.filter((p) => ['possession', 'high press', 'gegenpress'].includes(p)).length / l.length, waits: l.filter((p) => ['low block', 'counter-attack'].includes(p)).length / l.length }; }, big = of(85), small = of(25);
  assert.ok(big.forward > 0.55 && small.forward < 0.42 && small.waits > 1.5 * big.waits, JSON.stringify({ big, small }));
});
test('managers mostly keep their own style, and do not change system without a clear reason', () => {
  const own = world.clubs.filter((c) => c.system.preset === c.manager.philosophy).length;
  assert.ok(own >= 28, `${own} of 32 play their own style`);
  const changed = world.clubs.filter((c, i) => { const next = chooseSystem(c.squad, c.manager.philosophy, createRng(i), c.system); return next.form !== c.system.form || next.preset !== c.system.preset; }).length;
  assert.ok(changed <= 5, `${changed} of 32 would change`);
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
  assert.ok(used.reduce((a, b) => a + b, 0) / s.clubs.size >= 15, `${used} players used`);
  assert.ok(s.decisions.some((d) => d.why === 'next opponent'));
});
