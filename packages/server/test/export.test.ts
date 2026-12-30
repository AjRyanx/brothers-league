import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Game } from '../src/game.ts';

test('the export says what a manager can see, and nothing of his brother’s', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'bl-export-')), game = new Game(folder);
  game.walk = 0;
  try {
    game.create('Two', 'export', [{ name: 'Ann', club: 1, g: 'f', face: 1 }, { name: 'Ben', club: 2, g: 'm', face: 2 }]);
    const theirs = await game.run('team', undefined, 2);
    await game.run('plan.name', { plan: 'A', name: 'Bens secret' }, 2);
    const clubs = await game.run('world', undefined, 1), mine = clubs.find((c) => c.id === 1)!, other = clubs.find((c) => c.id === 2)!;
    const all = await game.run('export', { scope: 'league' }, 1), own = await game.run('export', { scope: 'team' }, 1), next = await game.run('export', { scope: 'opponent' }, 1);
    assert.match(all.file, /-league-\d{4}-\d\d-\d\d\.md$/);
    for (const c of clubs) assert.ok(all.text.includes(`### ${c.name}`) || c.id === 1, c.name);
    for (const p of await game.run('squad', { club: 2 }, 1)) assert.ok(all.text.includes(p.name), p.name);
    assert.ok(all.text.length > next.text.length && next.text.length > own.text.length);
    assert.ok(all.text.includes(`## My club: ${mine.name}`) && all.text.includes('"format":"brothers-league-tactic"') && all.text.includes('Roles with the ball'));
    assert.ok(!all.text.includes('Bens secret'));
    // what only Ben's screens get
    const books = await game.run('money', undefined, 2), block = all.text.slice(all.text.indexOf(`\n### ${other.name}`));
    assert.ok(!block.slice(0, block.indexOf('```\n', 10) + 4).includes('wage a month'));
    assert.ok(!all.text.includes(`Money for transfers ${books.money}. Wages: ${books.bill}`));
    assert.ok(!own.text.includes(`\n### ${other.name}\n`));
    assert.ok(theirs.sheet);
    await assert.rejects(game.run('export', { scope: 'everything' as 'team' }, 1), /Unknown/);
    console.log(`sizes: team ${own.text.length}, opponent ${next.text.length}, league ${all.text.length}`);
  } finally { await game.run('close', undefined); rmSync(folder, { recursive: true, force: true }); }
});
