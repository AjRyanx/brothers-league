/** Playing alone: the clock is his to stop, half-time waits, and another match can be looked at while his stands still */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Crew } from '../src/crew.ts';
import { Game, type News } from '../src/game.ts';
import type { LiveNow } from '../src/protocol.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-pause-')), crew = new Crew();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let g: Game;
/** a club that starts at the same time as another match, in the world of this seed */
async function shared(): Promise<number> {
  const probe = new Game(join(dir, 'probe'), crew); probe.walk = 0; probe.summer = false;
  await probe.run('new', { name: 'p', manager: 'Dan', seed: 'crown', club: 10, g: 'm', face: 1 });
  const all = await probe.run('fixtures', { round: 1 }), f = all.find((a) => all.some((b) => a !== b && a.date === b.date && a.time === b.time))!;
  await probe.run('close', undefined);
  return f.home;
}
after(async () => { await g.run('close', undefined); await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('pause, resume, look at another match and come back', async () => {
  const CLUB = await shared();
  g = new Game(join(dir, 'a'), crew); g.walk = 0; g.summer = false;
  let now: LiveNow | undefined; g.tell = (n: News) => { if (n.type === 'live') now = n.now; };
  await g.run('new', { name: 'a', manager: 'Dan', seed: 'crown', club: CLUB, g: 'm', face: 1 });
  await g.run('continue', undefined);
  const start = await g.run('kickoff', undefined);
  await g.run('live', undefined);
  await sleep(700);
  await g.run('live.pause', { on: true });
  const minute = now!.minute, stood = now!;
  await sleep(700);
  await g.run('live.pause', { on: true });
  assert.equal(now!.paused, true); assert.equal(now!.minute, minute); assert.deepEqual(now!.score, stood.score);
  // the others of the same hour, if there are any, from the same minute
  const other = now!.others.findIndex((o) => o.open && !o.over);
  assert.ok(other >= 0, 'another match at the same time');
  {
    const home = start.others[other]!.home;
    await g.run('live.watch', { home });
    const seen = await g.run('live', undefined);
    assert.deepEqual([seen.home, seen.watching, seen.may, seen.aside], [home, true, 'clock', start.home]);
    await sleep(500);
    await g.run('live.watch', { home: start.home });
    assert.equal((await g.run('live', undefined)).home, start.home);
    await sleep(300);
    assert.equal(now!.paused, true, 'his own waits for him'); assert.equal(now!.minute, minute);
  }
  await g.run('live.pause', { on: false });
  await g.run('live.speed', { speed: 4 });
  for (let i = 0; i < 200 && now!.minute <= minute; i++) await sleep(50);
  assert.equal(now!.paused, undefined); assert.ok(now!.minute > minute, 'it goes on');
  // half-time lasts as long as he likes
  await g.run('live.speed', { speed: 4 });
  for (let i = 0; i < 12000 && now!.phase !== 'half-time'; i++) await sleep(20);
  assert.equal(now!.phase, 'half-time');
  await sleep(600);
  assert.equal(now!.phase, 'half-time', 'it did not start by itself');
  await g.run('live.resume', undefined);
  await sleep(100);
  assert.notEqual(now!.phase, 'half-time');
  await g.run('live.skip', undefined);
  for (let i = 0; i < 500 && (await g.run('home', undefined)).live; i++) await sleep(20);
});
