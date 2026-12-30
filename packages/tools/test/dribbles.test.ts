/** What comes of getting past a man */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMatch } from '@bl/engine';
import { createRng } from '@bl/shared';
import { usual } from '../src/premier.ts';
import { realTeam } from '../src/teams.ts';

test('getting past a man leads somewhere: into the box, to a cross, to a shot, and crosses find team-mates', () => {
  let past = 0, box = 0, crossed = 0, shots = 0, crosses = 0, won = 0, goals = 0; const N = 24;
  for (let g = 0; g < N; g++) {
    const m = createMatch({ home: realTeam(createRng(`lead/${g}/a`), 70), away: realTeam(createRng(`lead/${g}/b`), 70), seed: 7717 * (g + 1), neutral: true }); let rec = 0, now: { t: number; i: number; num: number; solo: boolean; box: boolean; shot: boolean } | undefined;
    while (!m.over) {
      m.step(); if (m.brk) { m.second(); now = undefined; }
      for (; rec < m.rec.length; rec++) {
        const e = m.rec[rec]!;
        if (now && e.team === now.t && e.action === 'shot' && !now.shot) { shots++; now.shot = true; }
        if (now?.solo && e.team === now.t && e.who === now.num && (e.action === 'pass' || e.action === 'cross' || e.action === 'shot')) { if (e.action === 'cross') crossed++; now.solo = false; }
        if (e.action === 'dribble' && e.outcome === 'past') { past++; now = { t: e.team, i: m.P.find((p) => p.t === e.team && p.num === e.who && !p.off)!.i, num: e.who!, solo: true, box: false, shot: false }; }
      }
      const own = m.ball.own; if (m.stopped() || (now && own >= 0 && m.P[own]!.t !== now.t)) now = undefined;
      if (now?.solo && !now.box && own === now.i) { const p = m.P[own]!, X = p.t ? 105 - p.x : p.x; if (X > 88.5 && Math.abs(p.y - 34) < 20.16) { now.box = true; box++; } }
    }
    goals += m.score[0] + m.score[1]; for (const e of m.rec) if (e.action === 'cross') { crosses++; if (e.outcome === 'won' || e.outcome === 'complete') won++; }
  }
  assert.ok(crosses / N > 8 && crosses / N < 30, `${(crosses / N).toFixed(1)} crosses a match`); assert.ok(won / crosses > 0.18 && won / crosses < 0.5, `${((100 * won) / crosses).toFixed(0)}% reach a team-mate`);
  assert.ok(box / past > 0.06, `${((100 * box) / past).toFixed(1)}% get into the box`); assert.ok(crossed / past > 0.05, `${((100 * crossed) / past).toFixed(1)}% end in a cross`); assert.ok(shots / past > 0.09, `${((100 * shots) / past).toFixed(1)}% bring a shot`);
  /* 24 matches say it to about one goal */ assert.ok(Math.abs(goals / N - usual('goals')) < 1.1, `${(goals / N).toFixed(2)} goals a match`);
});
