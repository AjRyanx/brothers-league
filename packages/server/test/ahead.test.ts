/** Club Finances (v1), step 1: the look ahead says what the books then record, and each manager sees only his own. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Crew, Game } from '../src/index.ts';

test('the look ahead runs to 1 June, and a month later the books agree with it', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-ahead-')), crew = new Crew(), g = new Game(join(dir, 'a'), crew); // with its summer, as a new league really begins: day by day from 1 July
  try {
    g.create('Ahead', 'ahead', [{ name: 'Leo', g: 'm', face: 1, club: 10 }, { name: 'Sam', g: 'm', face: 2, club: 3 }]);
    const a = (await g.run('ahead', undefined, 1))!, m = await g.run('money', undefined, 1);
    assert.equal(a.today, m.money); assert.equal(a.past.length, 0);
    assert.equal(a.next[0]!.month, '2026-07'); assert.equal(a.next.at(-1)!.month, '2027-05');
    assert.ok(a.low <= a.june && a.june <= a.high); assert.ok(a.share > 0.1 && a.share < 3);
    const c = a.come, months = c.tickets + c.tv + c.shirts + c.sponsors - c.wages - c.staff - c.ground - c.academy - c.interest;
    assert.equal(a.before, a.today + months, 'what is still to come adds up to the money before the prize');
    assert.notEqual((await g.run('ahead', undefined, 2))!.today + (await g.run('ahead', undefined, 2))!.june, a.today + a.june);
    const form = await g.run('deal', { player: (await g.run('market', undefined, 1)).find((p) => p.club !== undefined && p.club !== 10 && p.club !== 3)!.id }, 1);
    assert.deepEqual(form.june, { low: a.low, high: a.high, months: a.next.length });
    // two matchdays on, July is in the books
    for (let i = 0; i < 40 && !(await g.run('ahead', undefined, 1))!.past.length; i++) { const d = (await g.run('home', undefined, 1)); if (d.kickoff) await g.matchday(new Set()); else await g.run('continue', undefined, 1); }
    const later = (await g.run('ahead', undefined, 1))!, july = later.past[0]!;
    assert.equal(july.month, '2026-07');
    console.log('July expected', a.next[0]!.money, 'recorded', july.money, '| 1 June was', a.june, 'is now', later.june);
    assert.ok(Math.abs(july.money - a.next[0]!.money) < 1e6, 'July came out as expected');
  } finally { g.close(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
});
