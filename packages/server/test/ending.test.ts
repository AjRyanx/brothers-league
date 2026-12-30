/** The ending: the player of the match, and that the result is in the save before anybody is told */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { assistantSheet, choiceOf, makeWorld, openRound, playReady, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { bestOf } from '../src/best.ts';
import { Crew, Game } from '../src/index.ts';
import type { News } from '../src/game.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-end-')), crew = new Crew(2); after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('the player of the match has the highest rating of those who played long enough', () => {
  const s = startSeason(makeWorld(createRng('best'), 'best'), 1, [10]);
  for (const r of openRound(s, new Map([[10, choiceOf(s, 10, assistantSheet(s, 10))]])).slice(0, 8)) {
    const m = playReady(r), before = JSON.stringify(m.ev), best = bestOf(m), all = [...m.P, ...m.gone], him = all.find((a) => a.q.id === best.id)!;
    assert.equal(best.side, him.t ? 1 : 0); assert.equal(best.rating, Math.round(him.rt * 10) / 10); assert.ok(!him.came || him.came <= 65);
    for (const a of all) if (!a.came) assert.ok(a.rt <= him.rt, `${a.rt} and ${him.rt}`);
    assert.ok(best.did.length <= 2 && best.did.every(([n, what]) => n > 0 && what)); if (him.g) assert.deepEqual(best.did[0], [him.g, him.g === 1 ? 'goal' : 'goals']);
    assert.equal(JSON.stringify(m.ev), before);
  }
});
test('the result is in the save before the ending starts, and a quick result has none', async () => {
  const g = new Game(join(dir, 'save'), crew); g.second = 10; g.walk = 0; g.waits = false; let heard: (n: News) => void = () => {}; g.tell = (n) => heard(n);
  await g.run('new', { name: 'Alone', manager: 'Dan', seed: 'seven', club: 10, g: 'm', face: 1 }); await g.run('scouts', { stops: false }); const [{ file }] = (await g.run('saves', undefined)) as unknown as [{ file: string }];
  await g.run('continue', undefined); const start = await g.run('kickoff', undefined);
  const over = await new Promise<Extract<News, { type: 'over' }>>((ok, bad) => { heard = (n) => { if (n.type === 'over') ok(n); if (n.type === 'problem') bad(new Error(n.text)); }; void g.run('live.skip', undefined); });
  assert.equal(over.end!.home, start.home); assert.ok(start.players[over.end!.best.side]!.some((p) => p.id === over.end!.best.id));
  // the file alone knows the result
  const other = new Game(join(dir, 'save'), crew); await g.run('close', undefined); await other.run('open', { file }); assert.deepEqual((await other.run('report', { round: 1 }))!.score, over.report.score);
  const quick: News[] = []; other.tell = (n) => { quick.push(n); }; await other.run('continue', undefined); await other.run('quick', undefined); assert.equal(quick.some((n) => 'end' in n && n.end), false); await other.run('close', undefined);
});
