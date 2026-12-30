/** Weekly attribute development survives a mid-season save and resumes exactly once. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { developWeek } from '@bl/engine';
import { Crew, Game } from '../src/index.ts';
import { loadState } from '../src/store.ts';
import { trainedAll } from '../src/training.ts';

const signature = (s: ReturnType<typeof loadState>) => s.world.clubs.flatMap((c) => c.squad.map((p) => [p.id, p.attributes, p.ability, p.potential]));
const clubSignature = (s: ReturnType<typeof loadState>) => s.world.clubs.find((c) => c.id === 1)!.squad.map((p) => [p.id, p.attributes, p.ability, p.potential]);
const stateAt = (path: string) => { const db = new DatabaseSync(path); try { return loadState(db); } finally { db.close(); } };

test('weekly development persists exactly once across a mid-season reload', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-development-')), crew = new Crew();
  let g = new Game(dir, crew); g.walk = 0; g.summer = false;
  try {
    g.create('Development', 'development-reload', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
    const file = (await g.run('saves', undefined, 1))[0]!.file, path = join(dir, file);
    const reach = async (game: Game, date: string) => {
      for (let i = 0; i < 40; i++) {
        await game.run('continue', { to: date }, 1);
        if ((await game.run('home', undefined, 1)).date >= date) return;
      }
      assert.fail(`game did not reach ${date}`);
    };
    await reach(g, '2026-07-08');
    const beforeReload = stateAt(path), saved = signature(beforeReload);
    await g.run('close', undefined, 1);

    g = new Game(dir, crew); g.walk = 0; g.summer = false;
    await g.run('open', { file }, 1);
    const loaded = stateAt(path);
    assert.equal((await g.run('home', undefined, 1)).date, '2026-07-08');
    assert.deepEqual(signature(loaded), saved, 'loading does not replay the completed week');

    const expected = structuredClone(loaded);
    developWeek(expected.world, expected.seasons, trainedAll(expected));
    await reach(g, '2026-07-15');
    assert.deepEqual(clubSignature(stateAt(path)), clubSignature(expected), 'the next scheduled week is applied once after reload');
  } finally {
    await g.run('close', undefined, 1); await crew.close(); rmSync(dir, { recursive: true, force: true });
  }
});

test('a pre-weekly mid-season save catches up elapsed weeks once and continues normally', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-legacy-development-')), crew = new Crew();
  let g = new Game(dir, crew); g.walk = 0; g.summer = false;
  try {
    g.create('Legacy development', 'legacy-development-reload', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]);
    const file = (await g.run('saves', undefined, 1))[0]!.file, path = join(dir, file), original = stateAt(path), expected = structuredClone(original);
    // Model an old build's save on July 22: the date advanced, but its stored player ratings got no weekly updates.
    const db = new DatabaseSync(path); db.exec("UPDATE save_meta SET game_date = '2026-07-22'"); db.close();
    for (let i = 0; i < 3; i++) developWeek(expected.world, expected.seasons, trainedAll(expected));
    await g.run('close', undefined, 1);

    g = new Game(dir, crew); g.walk = 0; g.summer = false;
    await g.run('open', { file }, 1);
    assert.equal((await g.run('home', undefined, 1)).date, '2026-07-22');
    assert.deepEqual(signature(stateAt(path)), signature(expected), 'the three elapsed weeks are applied when the legacy save opens');
    const caughtUp = signature(stateAt(path));
    await g.run('close', undefined, 1);
    g = new Game(dir, crew); g.walk = 0; g.summer = false;
    await g.run('open', { file }, 1);
    assert.deepEqual(signature(stateAt(path)), caughtUp, 'reopening does not replay the catch-up');

    const next = structuredClone(stateAt(path)); developWeek(next.world, next.seasons, trainedAll(next));
    for (let i = 0; i < 10; i++) {
      await g.run('continue', { to: '2026-07-29' }, 1);
      if ((await g.run('home', undefined, 1)).date >= '2026-07-29') break;
      if (i === 9) assert.fail('game did not reach 2026-07-29');
    }
    assert.deepEqual(clubSignature(stateAt(path)), clubSignature(next), 'the next scheduled week is applied once after catch-up');
  } finally {
    await g.run('close', undefined, 1); await crew.close(); rmSync(dir, { recursive: true, force: true });
  }
});
