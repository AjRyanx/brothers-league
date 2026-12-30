import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HARROW_BAY, playMatch, type PresetId, PRESETS, tacticsFor, TUNED } from '@bl/engine';
import { createRng } from '@bl/shared';
import { KINDS, run } from '../src/attacks.ts';
import { realTeam } from '../src/teams.ts';

test('attacks end in different ways: at least four kinds make 5% or more of the shots from open play', () => {
  const s = run(0, 60, TUNED), share = (k: string) => (s[`s ${k}`] ?? 0) / s.open!;
  const good = KINDS.filter((k) => !['ordinary pass', 'on his own', 'rebound'].includes(k) && share(k) >= 0.05);
  assert.ok(good.length >= 4, `only ${good.join(', ')}`);
  assert.ok(s['low tried']! > 60 && s['cut tried']! > 30, 'low crosses and cut-backs are played');
});
test('the original game knows none of it', () => {
  const s = run(0, 4, HARROW_BAY);
  assert.equal((s['low tried'] ?? 0) + (s['cut tried'] ?? 0) + (s['through tried'] ?? 0), 0);
});
test('the second look changes no match, and gives instructions no credit when there are none', () => {
  const styles = Object.keys(PRESETS) as PresetId[], look = { ...TUNED, secondLook: 1 };
  const team = (n: string, tac: Parameters<typeof realTeam>[2]) => realTeam(createRng(n), 70, tac);
  for (let i = 0; i < 5; i++) {
    const play = (K: typeof TUNED) => playMatch({ home: team(`l/${i}/a`, tacticsFor(styles[i]!)), away: team(`l/${i}/b`, tacticsFor(styles[(i + 2) % 5]!)), seed: 31 * (i + 1), neutral: true }, K);
    const a = play({ ...TUNED, secondLook: 0 }), b = play(look);
    // it only marks which choices were the manager's
    const bare = (m: typeof a) => m.rec.map((e) => { const { yours: _, ...factors } = e.factors ?? {}; return { ...e, factors }; });
    assert.deepEqual([b.score, b.st, bare(b), b.ev], [a.score, a.st, bare(a), a.ev]);
    assert.ok(b.looks[0].choices > 50 && a.looks[0].choices === 0);
  }
  const none = { form: '4-4-2', ment: 0, pass: 1, press: 1, line: 1 } as const, bare = (n: string) => { const t = team(n, none); t.tac = { ...none }; for (const p of t.xi) delete p.ask; return t; };
  const m = playMatch({ home: bare('n/a'), away: bare('n/b'), seed: 5, neutral: true }, look);
  for (const l of m.looks) assert.deepEqual([l.yours, l.yourRuns], [0, 0]);
  const keep = playMatch({ home: team('k/a', tacticsFor('possession')), away: bare('k/b'), seed: 5, neutral: true }, look);
  assert.ok(keep.looks[0].yours > 0.1 * keep.looks[0].choices, 'keeping the ball changes many choices');
});
