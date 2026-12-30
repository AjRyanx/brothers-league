/** Where the last line stands without the ball, how level it is, and what the match becomes of it. `npm run line -- [matches] [first]`: deep, normal and high against an ordinary team. */
import { createMatch, type Side, teamShape, TUNED } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from './teams.ts';

const N = Number(process.argv[2] ?? 24), first = Number(process.argv[3] ?? 0), EDGES = [18, 28, 38, 48, 58, 70, 90], mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
for (const line of [0, 1, 2] as const) {
  const high = EDGES.slice(1).map(() => [] as number[]), want = EDGES.slice(1).map(() => [] as number[]), apart = EDGES.slice(1).map(() => [] as number[]), length = EDGES.slice(1).map(() => [] as number[]); let own = 0, their = 0, shots = 0, faced = 0, off = 0, behind = 0;
  for (let n = first; n < first + N; n++) {
    const tac = { form: '4-4-2', ment: 0, pass: 1, press: 1, line, start: (['low', 'mid', 'high'] as const)[line] } as const, t = (n % 2) as Side, a = realTeam(createRng(`l/${n}/a`), 74, tac), b = realTeam(createRng(`l/${n}/b`), 74), m = createMatch({ home: t ? b : a, away: t ? a : b, seed: 900 + n, neutral: true }, TUNED);
    const X = (x: number) => (t ? 105 - x : x), plan = EDGES.slice(1).map((_, i) => { const s = teamShape(a.tac, (EDGES[i]! + EDGES[i + 1]!) / 2, false).filter((q) => q.slot >= 1 && q.slot <= 4); return mean(s.map((q) => q.x)); }); let since = 0;
    for (let k = 0; !m.over; k++) {
      m.step(); if (m.brk) m.second(); const o = m.ball.own; if (m.stopped()) since = 0; else if (o >= 0) since = o < 11 === (t === 0) ? 0 : since + 1;
      // settled: they have had it for five seconds
      if (since < 20 || k % 4) continue; const ball = X(m.ball.x), i = EDGES.findIndex((e, j) => ball >= e && ball < EDGES[j + 1]!); if (i < 0) continue;
      const men = m.team(t).slice(1, 5).filter((p) => !p.off).map((p) => X(p.x)).sort((x, y) => x - y), all = m.team(t).slice(1).filter((p) => !p.off).map((p) => X(p.x)); if (men.length < 4) continue;
      high[i]!.push(mean(men)); want[i]!.push(plan[i]!); apart[i]!.push(men[3]! - men[0]!); length[i]!.push(Math.max(...all) - Math.min(...all));
    }
    own += m.score[t]; their += m.score[t ? 0 : 1]; shots += m.st[t].sh; faced += m.st[t ? 0 : 1].sh; for (const e of m.rec) if (e.team !== t) { if (e.outcome === 'offside') off++; if (e.action === 'shot' && e.outcome === 'goal' && /behind|through|alone/.test(JSON.stringify(e))) behind++; }
  }
  const row = (v: number[][], f = (x: number[]) => mean(x).toFixed(1)) => v.map((x) => f(x).padStart(6)).join('');
  console.log(`\n${['deep', 'normal', 'high'][line]}: goals ${(own / N).toFixed(2)}–${(their / N).toFixed(2)}, shots ${(shots / N).toFixed(1)}–${(faced / N).toFixed(1)}, they offside ${(off / N).toFixed(1)}\n ball from goal  ${EDGES.slice(0, -1).map((e, i) => `${e}-${EDGES[i + 1]}`.padStart(6)).join('')}\n line stands     ${row(high)}\n the plan says   ${row(want)}\n apart (4 men)   ${row(apart)}\n over 8 m apart  ${row(apart, (x) => `${Math.round((x.filter((q) => q > 8).length / Math.max(1, x.length)) * 100)}%`)}\n team length     ${row(length)}`);
}
