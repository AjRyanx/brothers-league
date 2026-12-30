/** Income, step 9: a season in the books adds up, survives loading, and is seen by its own manager only. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { INCOME, leftOf } from '@bl/engine';
import { Crew, Game } from '../src/index.ts';

test('a season in the books: every month once, and the money is what they say', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-books-')), crew = new Crew(3), g = new Game(join(dir, 'a'), crew);
  try {
    g.create('Books', 'books', [{ name: 'Leo', g: 'm', face: 1, club: 10 }, { name: 'Sam', g: 'm', face: 2, club: 3 }]);
    for (let i = 0; i < 200 && (await g.run('home', undefined, 1)).next; i++) await g.matchday(new Set());
    const file = (await g.run('saves', undefined, 1))[0]!.file, part = await g.run('books', undefined, 1); await g.run('close', undefined, 1); await g.run('open', { file }, 1); assert.deepEqual(await g.run('books', undefined, 1), part);
    for (const who of [1, 2]) {
      const rows = await g.run('books', undefined, who), m = await g.run('money', undefined, who), sum = (k: 'bought' | 'sold') => rows.reduce((n, r) => n + r[k], 0), net = rows.reduce((n, r) => n + leftOf(r) - /* staff budget nobody was paid: it never becomes transfer money */ (r.aside ?? 0), 0);
      console.log(who, rows.length, { net, usual: INCOME.steady[1], money: m.money }, rows[2]);
      assert.equal(new Set(rows.map((r) => r.month)).size, rows.length); assert.ok(rows.length >= 8 && rows.at(-1)!.month === '2026-07'); assert.equal(rows.at(-1)!.tickets, 0); assert.ok(rows.some((r) => r.tickets > 0));
      const start = Math.round(200e6 * 0.15 ** (((who === 1 ? 10 : 3) - 1) / 15) / 1e6) * 1e6; assert.equal(m.money, start + net + sum('sold') - sum('bought')); assert.ok(net > 0 && net < 90e6);
    }
    assert.notDeepEqual(await g.run('books', undefined, 1), await g.run('books', undefined, 2));
  } finally { g.close(); await crew.close(); rmSync(dir, { recursive: true, force: true }); }
});
