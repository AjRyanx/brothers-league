/** Looking for men by numbers: what a score says, who plays alike, and what a poor analyst gets wrong. Plan: Moneyball (v1), section 9. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Above, alike, DRAFTS, draftFor, FIGURES, type Part, PROFILE, type RoleId, ROLES, scoreOf, soonFor, STAFF } from '@bl/engine';

const roles = (Object.keys(ROLES) as RoleId[]).filter((r) => !ROLES[r].out), above = (v: number, but: Record<string, number | null> = {}): Above => FIGURES.map((f) => (f.id in but ? but[f.id]! : v));
test('a score is the average of his places by weight, and says nothing about a man we know too little about', () => {
  const parts: Part[] = [{ id: 'tackles', w: 3 }, { id: 'cut', w: 2 }, { id: 'ahead', w: 1 }];
  assert.equal(scoreOf(parts, above(50, { tackles: 90, cut: 60, ahead: 30 })), 70); assert.equal(scoreOf(parts, above(50, { ahead: null, tackles: 80, cut: 30 })), 60); assert.equal(scoreOf(parts, above(50, { tackles: null })), undefined);
  assert.match(PROFILE.wrong('CB', parts.slice(1))!, /3 to 6/); assert.match(PROFILE.wrong('CB', [parts[0]!, parts[0]!, parts[1]!])!, /once/); assert.match(PROFILE.wrong('GK', parts)!, /no sense/); assert.equal(PROFILE.wrong('CB', parts), undefined);
});
test('a man is most like himself, and not like his opposite', () => {
  assert.equal(alike('DM', above(70), above(70)), 100); assert.equal(alike('DM', above(100), above(0)), 0); assert.ok(alike('DM', above(70), above(60))! > alike('DM', above(70), above(50))!); assert.equal(alike('DM', above(70), FIGURES.map(() => null)), undefined);
});
test('every role has a draft that can be used, and the worse the analyst, the more of it is wrong', () => {
  for (const role of roles) {
    assert.equal(PROFILE.wrong(DRAFTS[role]!.work, DRAFTS[role]!.parts), undefined, role);
    for (const blind of STAFF.blind.analyst) {
      const of = (quality: number) => draftFor(role, { post: 'analyst', quality, blind }, 'x/1'), off = (quality: number) => of(quality).parts.filter((p) => !DRAFTS[role]!.parts.some((q) => q.id === p.id)).length;
      for (const q of [0, 0.5, 1]) assert.equal(PROFILE.wrong(DRAFTS[role]!.work, of(q).parts), undefined, `${role} ${blind} ${q}`);
      assert.equal(off(1), 0); assert.equal(off(0.5), 1); assert.ok(off(0) >= 1); assert.deepEqual(of(0), of(0)); assert.equal(of(0.5).parts.some((p) => p.id === 'team'), blind !== 'team', 'only an analyst blind to the team forgets it');
    }
  }
  assert.equal(soonFor('ST', 'goals'), undefined); assert.ok(soonFor('ST', 'past')! < 5);
});
