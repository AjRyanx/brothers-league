/** The smaller moments: who is told of them, and when. Plan: Awards and Ceremonies (v1), step 5. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import type { News } from '../src/game.ts';
import type { Command, Commands, SmallMoment } from '../src/protocol.ts';
import { Crew, Game } from '../src/index.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-moments-')), crew = new Crew(2); after(async () => { await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('each signing cutscene is sent only to the manager whose club signed him', async () => {
  const g = new Game(join(dir, 'a'), crew), shown: { moment: SmallMoment; to?: number }[] = [];
  g.create('Moments', 'moments', [{ name: 'Leo', g: 'm', face: 1, club: 10 }, { name: 'Sam', g: 'm', face: 2, club: 3 }]);
  g.tell = (n: News, to?: number) => { if (n.type === 'moment') shown.push({ moment: n.moment, to }); };
  const ask = <K extends Command>(c: K, a?: Commands[K][0], who = 1) => g.run(c, a as Commands[K][0], who);
  const signOne = async (who: number, club: number): Promise<number> => {
    const free = (await ask('market', undefined, who)).filter((p) => p.club === undefined && !p.abroad);
    for (const p of free) { const form = await ask('deal', { player: p.id }, who); if (form.closed || !form.comes || form.wants > form.wages) continue; await ask('offer', { player: p.id, fee: 0, wage: form.wants, ends: form.ends[1]! }, who); return p.id; }
    assert.fail(`somebody free would come to club ${club}`);
  };
  const signed = await signOne(1, 10);
  assert.equal(shown.length, 0, 'not before either player has said yes');
  await ask('continue'); if (!shown.some((x) => x.moment.kind === 'signing')) await ask('continue');
  const brotherSigned = await signOne(2, 3); await ask('continue'); if (shown.filter((x) => x.moment.kind === 'signing').length < 2) await ask('continue');
  assert.deepEqual(shown.filter((x) => x.moment.kind === 'signing').map(({ moment: m, to }) => [m.id, m.club, to]), [[signed, 10, 1], [brotherSigned, 3, 2]]);
  assert.ok(shown[0]!.moment.look && shown[0]!.moment.number > 0);
  g.close();
});
