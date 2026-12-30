/** Quick calls, three plans and rules: what they do to a plan, and that the plan itself is never touched */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRng } from '@bl/shared';
import { assistantSheet, CALL_IDS, called, makeWorld, noPlans, PRESETS, type PresetId, ruleNow, rulesProblem, settingsOf, type Sheet, startSeason, takenBack, whoDoes } from '../src/index.ts';
import { teamShape } from '../src/tactics/shape.ts';

const world = startSeason(makeWorld(createRng('calls'), 'calls'), 1, [10]), of = (form: Sheet['form'], style: PresetId) => assistantSheet(world, 10, { form, formIn: form, base: form }, style, PRESETS[style].plan);
const empty = (x: Sheet) => { const s = teamShape(settingsOf(x), 76, true, new Map(x.asks)).slice(1); return [0, 1].filter((k) => !s.some((q) => q.x > 50 && (k ? q.y > 53 : q.y < 15))).length; };
test('a call lies on top of any plan: two men stay back, no wing is emptied, and the plan is as it was', () => {
  let up = 0, out = 0;
  for (const form of ['4-3-3', '4-4-2', '3-5-2', '4-2-3-1', '5-3-2'] as const) for (const style of Object.keys(PRESETS) as PresetId[]) {
    const x = of(form, style), was = JSON.stringify(x);
    for (const c of CALL_IDS) {
      const y = called(x, c), far = whoDoes(settingsOf(y)).map((t) => t.far);
      assert.ok(far.slice(1).filter((f) => f === 0).length >= 2, `${form} ${style} ${c}: ${far}`); assert.equal(JSON.stringify(x), was);
      if (c === 'forward') { assert.ok(empty(y) <= empty(x), `${form} ${style}`); up += far.filter((f, i) => f > whoDoes(settingsOf(x))[i]!.far).length; }
      if (c === 'wide') { assert.ok(empty(y) <= empty(x)); out += empty(x) - empty(y); if (empty(y)) console.log(`nobody can go wide: ${form} ${style}`); }
    }
    assert.equal(called(x), x);
  }
  assert.ok(up > 40, `${up} men went further`); assert.ok(out > 0, `${out} wings filled`);
});
test('his hand counts over the call, and only for what he changed', () => {
  const x = of('4-3-3', 'poss' in PRESETS ? 'poss' as PresetId : Object.keys(PRESETS)[0] as PresetId), y = { ...x, plan: { ...x.plan, tempo: x.plan.tempo === 1 ? 2 : 1 } as Sheet['plan'] }, off = takenBack(x, y, 'calm');
  assert.deepEqual(off, ['tempo']); const z = called(y, 'calm', off); assert.equal(z.plan.tempo, y.plan.tempo); assert.equal(z.plan.patience, 2);
  assert.deepEqual(takenBack(x, { ...x, plan: { ...x.plan, trap: !x.plan.trap } }, 'calm'), []);
  const men = called(x, 'forward').far!.flatMap((f, i) => (f !== null && f !== (x.far?.[i] ?? null) ? [i] : [])), i = men[0]!, far = Array.from({ length: 11 }, (_, k) => (k === i ? 0 as const : x.far?.[k] ?? null)), mine = { ...x, far };
  const held = takenBack(x, mine, 'forward'); assert.deepEqual(held, [`man ${i}`]); assert.equal(called(mine, 'forward', held).far![i], 0);
});
test('rules: two at most, each with a case of its own, and only for a plan that exists', () => {
  const x = of('4-3-3', Object.keys(PRESETS)[0] as PresetId), p = { ...noPlans(), others: { B: x } }, r = (when: 'losing' | 'winning', use: 'A' | 'B' | 'C' = 'B', after = 75) => ({ when, after, use });
  assert.equal(rulesProblem([r('losing'), r('winning', 'A')], p), undefined);
  for (const bad of [[r('losing'), r('losing')], [r('losing', 'C')], [r('losing', 'B', 0)], [r('losing'), r('winning'), r('winning')]]) assert.ok(rulesProblem(bad, p));
  assert.equal(ruleNow([r('losing')], 74, -1), undefined); assert.equal(ruleNow([r('losing')], 75, 0), undefined); assert.ok(ruleNow([r('losing')], 80, -2));
});
