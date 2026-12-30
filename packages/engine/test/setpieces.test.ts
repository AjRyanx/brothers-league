import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMatch, makeWorld, type MatchControls, openRound, pickLineup, playMatch, setPieces, startSeason, TUNED } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from '../../tools/src/teams.ts';

const up = (m: MatchControls, t: 0 | 1, x: number) => m.team(t).filter((p) => !p.off && p.role !== 'GK' && (t ? 105 - p.x : p.x) > x).length;
test('for a corner, a deep free kick and a long throw the tall men come up, and they stay for the second ball', () => {
  const seen: Record<string, { n: number; up: number; stay: number }> = {};
  for (let i = 0; i < 48; i++) {
    const m = createMatch({ home: realTeam(createRng(`s/${i}/a`), 70), away: realTeam(createRng(`s/${i}/b`), 70), seed: 31 * (i + 1), neutral: true }, TUNED);
    let read = 0;
    while (!m.over) {
      m.step(); if (m.brk) m.second();
      for (; read < m.rec.length; read++) {
        const e = m.rec[read]!; if (e.action !== 'set piece' || e.outcome === 'short' || e.outcome === 'edge') continue;
        const x = (seen[['long throw', 'deep free kick'].includes(e.outcome) ? e.outcome : 'corner'] ??= { n: 0, up: 0, stay: 0 }), f = m.ball.f;
        x.n++; x.up += up(m, e.team, 82);
        // as long as the ball is in the air nobody runs home
        while (m.ball.f === f && !m.over && !m.brk) m.step();
        x.stay += up(m, e.team, 82);
      }
    }
  }
  for (const k of ['corner', 'deep free kick', 'long throw']) {
    const x = seen[k]; assert.ok(x && x.n >= 5, `${k}: ${x?.n ?? 0} seen`);
    assert.ok(x.up / x.n >= 3.5, `${k}: ${(x.up / x.n).toFixed(1)} men up`); assert.ok(x.stay / x.n >= 3.5, `${k}: ${(x.stay / x.n).toFixed(1)} men still there when it comes down`);
  }
});
test('as many stay back at your corners as you chose, the men you named or the weakest in the air, and centre-backs go up', () => {
  for (const [hold, holdWho] of [[0, undefined], [1, undefined], [2, undefined], [3, undefined], [1, [9]]] as const) {
    let n = 0, back = 0, centre = 0, named = 0, there = 0;
    for (let i = 0; i < 16; i++) {
      // the centre-backs are told to stay back in open play: that says nothing about corners
      const far = Array.from({ length: 11 }, (_, s) => (s === 2 || s === 3 ? 0 : undefined));
      const m = createMatch({ home: realTeam(createRng(`s/${i}/a`), 70, { form: '4-4-2', far: far as never, hold, ...(holdWho && { holdWho: [...holdWho] }) }), away: realTeam(createRng(`s/${i}/b`), 70), seed: 31 * (i + 1), neutral: true }, TUNED);
      let read = 0;
      while (!m.over) {
        m.step(); if (m.brk) m.second();
        for (; read < m.rec.length; read++) {
          const e = m.rec[read]!; if (e.action !== 'set piece' || e.team !== 0 || e.outcome === 'short' || e.outcome === 'edge' || m.rec.findLast((x) => x.action === 'restart')?.outcome !== 'corner') continue;
          const men = m.team(0);
          n++; back += men.filter((p) => !p.off && p.role !== 'GK' && p.x < 60).length;
          centre += [2, 3].filter((s) => men[s]!.x < 60).length; if (!men[9]!.off) { there++; if (men[9]!.x < 60) named++; } // sent off, he stays nowhere
        }
      }
    }
    const who = `${hold} held${holdWho ? ', one named' : ''}`;
    assert.ok(n >= 15, `${who}: ${n} corners seen`);
    assert.ok(Math.abs(back / n - hold) < 0.35, `${who}: ${(back / n).toFixed(2)} men back`);
    assert.ok(centre / n < 0.1, `${who}: ${(centre / n).toFixed(2)} centre-backs back`);
    if (holdWho) assert.ok(named / there > 0.9, `the named man was back ${((100 * named) / there).toFixed(0)}% of the time`);
  }
});
test('managers put most corners into the box, and two men share them', () => {
  let low = 0, n = 0;
  for (const seed of ['a', 'b', 'c']) for (const c of makeWorld(createRng(seed), seed).clubs) {
    const l = pickLineup(c.squad, c.system)!, s = setPieces(l, {} as never); n++; if (s.cor === 'short' || s.cor === 'edge') low++;
  }
  // two men share them: one from each side, and the target of the corner is neither
  const s = startSeason(makeWorld(createRng('a'), 'a'), 1), sheets = openRound(s).flatMap((r) => 'sheets' in r ? [...r.sheets] : []), two = sheets.filter((x) => x.tac.takerLeft !== undefined);
  assert.ok(two.length > 10); for (const { tac } of two) assert.ok(tac.takerLeft !== tac.taker && tac.takerLeft !== tac.aim && tac.takerLeft! > 0);
  assert.ok(low / n < 0.3 && low > 0, `${low} of ${n} teams keep them short`);
});
test('crowding the keeper at corners is a choice like the others: he mostly stays on his line, and a header in that crowd is no gift', () => {
  let n = 0, missed = 0, heads = 0, worth = 0;
  for (let i = 0; i < 45; i++) {
    const m = playMatch({ home: realTeam(createRng(`crowd/${i}/a`), 70, { cor: 'keeper', sp: 50 }), away: realTeam(createRng(`crowd/${i}/b`), 70, { cor: 'keeper', sp: 50 }), seed: 7919 * (i + 1), neutral: true });
    let team = -1, s = 0;
    for (const e of m.rec) {
      if (e.action === 'set piece' && e.outcome === 'keeper') { team = e.team; s = e.s; n++; } else if (team < 0) continue; else if (e.action === 'restart' || e.s - s > 4) team = -1;
      else if (e.action === 'claim' && e.outcome === 'missed') missed++;
      else if (e.action === 'shot' && e.team === team && e.factors?.kind === 1) { heads++; worth += e.p ?? 0; team = -1; }
    }
  }
  assert.ok(n > 300, `${n} corners`);
  // he used to come for 7 in 10 and miss 4 in 10, and a header was worth 0.37: 11 goals in 100 corners, against 2 or 3 for the others
  assert.ok(missed / n < 0.18, `he missed ${missed} of ${n}`); assert.ok(worth / heads < 0.2, `a header is worth ${(worth / heads).toFixed(2)}`);
});
