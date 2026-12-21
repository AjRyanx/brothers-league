/** The port must play exactly the matches Harrow Bay's own engine played: every position, statistic and event. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { HARROW_BAY, type MatchSetup, playMatch } from '../src/index.ts';

interface Case { input: MatchSetup; live: [boolean, boolean]; score: number[]; hash: string }
const cases: Case[] = JSON.parse(readFileSync(new URL('./fixtures/harrow-bay.json', import.meta.url), 'utf8'));

test(`plays the same ${cases.length} matches as the original`, () => {
  for (const [i, c] of cases.entries()) {
    const h = createHash('sha256');
    const m = playMatch(c.input, HARROW_BAY, (x, minute) => {
      h.update(Buffer.from(x.snap().buffer));
      if (minute === 45 && c.live[0]) x.tactics(0, { ment: 1, press: 2 });
      if (minute === 45 && c.live[1]) x.boost(1, 0.5, 0.2, -0.1);
    });
    assert.deepEqual(m.score, c.score, `score of match ${i}`);
    h.update(JSON.stringify([m.score, m.st, m.ev]));
    assert.equal(h.digest('hex'), c.hash, `details of match ${i}`);
  }
});
test('a match never changes the teams it was given', () => {
  const input = structuredClone(cases[0]!.input);
  playMatch(input);
  assert.deepEqual(input, cases[0]!.input);
});
