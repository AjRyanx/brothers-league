/** A trait changes what a man tries, never how well it goes. The whole table: npm run traits */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TUNED } from '@bl/engine';
import type { Trait } from '@bl/shared';
import { habits, OWN } from '../src/traits.ts';

const N = 8, base = new Map<string, ReturnType<typeof habits>>(), plain = (t: Trait) => { const g = OWN[t]!.give, k = JSON.stringify(g); return base.get(k) ?? base.set(k, habits(N, TUNED, g)).get(k)!; };
for (const t of ['cuts inside', 'goes outside', 'knocks it past his man', 'stops his man first', 'takes him on again', 'tries tricks', 'crosses early', 'looks for the killer pass', 'plays one-twos', 'avoids his weaker foot'] as Trait[])
  test(`${t}: at least a quarter more of it, and no better at it`, () => {
    const x = OWN[t]!, a = plain(t), b = habits(N, TUNED, { ...x.give, trait: t }), was = x.own(a), is = x.own(b); assert.ok(x.less ? is < was * 0.75 : is > was * 1.25, `${was} to ${is}`);
    // what the engine gave each try: the going must not get easier. Only for habits that are about duels or about the pass, the others leave both alone
    const DUEL: Trait[] = ['cuts inside', 'goes outside', 'knocks it past his man', 'takes him on again', 'tries tricks'], odds = (o: typeof a) => (DUEL.includes(t) ? o.chance! / o.duels! : t === 'looks for the killer pass' ? o['through p']! / o.through! : 0);
    assert.ok(odds(b) < odds(a) + 0.05, `${odds(a)} to ${odds(b)}`);
  });
test('one dot and five dots are two different players', () => {
  const share = (w: 1 | 5) => { const o = habits(N, TUNED, { weak: w, opposite: true }); return o['other foot']! / o.kicks!; }, one = share(1), five = share(5); assert.ok(five > one * 1.3, `${one} and ${five}`);
});
