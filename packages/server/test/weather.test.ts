import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pitchWords } from '@bl/engine';
import { Game } from '../src/index.ts';

test('a match is played in the weather the calendar shows for that day', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-sky-')), g = new Game(dir);
  try {
    g.create('Test', 'seven', [{ name: 'Dan', club: 10, g: 'm', face: 1 }]); await g.run('scouts', { stops: false });
    await g.run('continue', undefined); const live = await g.run('kickoff', undefined), day = (await g.run('calendar', { month: live.date.slice(0, 7) })).find((d) => d.date === live.date)!;
    const { wet, mud, lying, blows, ...w } = live.weather!; assert.equal(typeof blows, 'number'); assert.deepEqual(live.pitch, pitchWords({ ...w, wet, mud, lying, blows: blows! })); assert.deepEqual(w, day.weather); for (const v of [wet, mud, lying]) assert.ok(v >= 0 && v <= 1);
  } finally { await g.close(); rmSync(dir, { recursive: true, force: true }); }
});
