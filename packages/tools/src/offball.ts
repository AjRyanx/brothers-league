/** What wide men do without the ball: at the far post, running behind, making room for the full-back, and going back. `npm run offball -- [matches] [setting=value]`: every wide playstyle in the role that suits him, then lazy and hard-working men. */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { createMatch, type RoleId, slotsOf, type Tunables } from '@bl/engine';
import { createRng, type Playstyle } from '@bl/shared';
import { realTeam } from './teams.ts';
import { trial } from './trial.ts';

export interface Box { role: RoleId; style?: Playstyle; work?: number; far?: 0 | 1 | 2 | 3; out?: RoleId }
export type Tally = Record<string, number>;
/** counts for the two wide men of the home team, a match each */
export function offball(b: Box, from: number, n: number, K: Tunables): Tally[] {
  const out: Tally[] = [], places = slotsOf('4-3-3'), wide = places.flatMap((p, s) => (/W$/.test(p) ? [s] : [])), side = (s: number) => (places[s]!.startsWith('L') ? -1 : 1);
  for (let i = from; i < from + n; i++) {
    const home = realTeam(createRng(`off/${i}/a`), 70, { form: '4-3-3' }), away = realTeam(createRng(`off/${i}/b`), 70, { form: '4-3-3' }), roles = [...(home.tac.roles ?? [])], far = [...(home.tac.far ?? new Array(11).fill(undefined))], outs = [...roles], o: Tally = {}, add = (k: string, v = 1) => { o[k] = (o[k] ?? 0) + v; };
    home.xi.forEach((p, s) => { if (!wide.includes(s)) return; roles[s] = b.role; outs[s] = b.out ?? b.role; Object.assign(p, { traits: [], style: b.style, weak: 3, foot: places[s] === 'RW' ? 'left' : 'right' }); if (b.work !== undefined) p.own = { ...p.own!, work: b.work }; });
    // his full-backs join in
    places.forEach((p, s) => { if (p === 'RB' || p === 'LB') far[s] = b.far ?? 2; }); home.tac = { ...home.tac, roles: outs, rolesIn: roles, far };
    const m = createMatch({ home, away, seed: 6101 * (i + 1), neutral: true }, K), H = m.team(0), O = m.team(1); let rec = 0, had = -1; const was: number[] = [], kind: unknown[] = [], cross: { s: number; till: number; in: boolean }[] = [], lost: { s: number; till: number; best: number }[] = [], gone: Record<number, { y: number; on: number; n: number; dy: number }> = {};
    const t = () => m.t;
    for (let k = 0; !m.over; k++) {
      m.step(); if (m.brk) { m.second(); continue; } if (m.stopped()) { had = -1; continue; }
      const own = m.ball.own, bx = m.ball.x, by = m.ball.y, line = [...O].filter((p) => !p.off).map((p) => p.x).sort((x, y) => y - x)[1]!;
      for (; rec < m.rec.length; rec++) { const e = m.rec[rec]!; if (e.team === 0 && e.action === 'cross' && Math.abs(e.from![1] - 34) > 11) for (const s of wide) if (side(s) * (e.from![1] - 34) < 0) { add('crosses from the other side'); cross.push({ s, till: t() + 2.2, in: false }); } if (e.action === 'shot' && e.team === 0) { add('team xg', e.q!); for (const s of wide) if (H[s]!.num === e.who && e.from![0] > 91 && Math.abs(e.from![1] - 34) < 12) { add('shots in the box'); if (cross.some((c) => c.s === s)) add('shots at the far post'); } } if (e.action === 'shot' && e.team === 1) add('xg against', e.q!); }
      for (const s of wide) {
        const p = H[s]!; if (p.off) continue; const Y = (p.y - 34) * side(s);
        for (const c of cross) if (c.s === s && !c.in && p.x > 93 && Y > -1 && Y < 11) { c.in = true; add('there for it'); }
        if (p.run > (was[s] ?? 0) + 0.5) add('runs'); was[s] = p.run; const g = m.going[s]; if (g && g !== kind[s]) add(`goes ${g}`); kind[s] = g;
        if (own === s && had !== s) { add('gets it'); if (p.x > line - 1.5 && p.x > 60) add('gets it behind them'); else if (Math.abs(Y) > 24) add('gets it on the line'); else if (Math.abs(Y) < 17) add('gets it inside'); if (p.x < 52) add('gets it in his own half'); }
        if (own >= 0 && own < 11 && bx > 50 && k % 4 === 0) { add('seen'); add('height', p.x); add('width', Y); }
        // the ball on the other wing
        if (own >= 0 && own < 11 && own !== s && bx > 72 && (by - 34) * side(s) < -11 && k % 4 === 0) { add('far seen'); add('far in the box', p.x > 88 && Y < 20 ? 1 : 0); }
        const j = m.joins[0]; if (j && j.with === s && j.way === 'round' && (own !== s || gone[s])) { const near = Math.min(...O.filter((z) => !z.off).map((z) => Math.hypot(z.x - p.x, z.y - p.y))), g = (gone[s] ??= { y: Y, on: near, n: 0, dy: 0 }); g.n++; g.dy = Math.max(g.dy, g.y - Y); } else if (gone[s]) { add('his full-back goes'); add('comes in by', gone[s]!.dy); delete gone[s]; }
        // they have it in our half, and their full-back has come up
        if (own > 10 && bx < 50 && k % 4 === 0) { add('they attack'); add('stands before the ball', p.x > bx + 4 ? 1 : 0); add('height out', p.x);
          const fb = O.find((z) => z.role === 'FB' && !z.off && (z.y - 34) * side(s) > 6 && z.x < 50); if (fb) { const late = t() > 75 * 60, d = Math.hypot(fb.x - p.x, fb.y - p.y), w = d < 7 || (p.x < fb.x + 1 && Math.abs(p.y - fb.y) < 9) ? 1 : 0; add('their full-back is up'); add('with him', w); if (late) { add('late up'); add('late with him', w); } } }
        if (own > 11 && had === s && Math.hypot(p.x - bx, p.y - by) < 9) { add('loses it'); lost.push({ s, till: t() + 2.5, best: 99 }); }
        for (const l of lost) if (l.s === s && own > 10) l.best = Math.hypot(p.x - bx, p.y - by);
        if (k % 4 === 0) add('km', Math.hypot(p.vx, p.vy) / 1000);
      }
      for (let q = lost.length; q--;) if (lost[q]!.till < t()) { if (lost[q]!.best < 4) add('goes after it'); lost.splice(q, 1); } for (let q = cross.length; q--;) if (cross[q]!.till < t()) cross.splice(q, 1); if (own >= 0) had = own;
    }
    add('goals', m.score[0]); add('goals against', m.score[1]); out.push(o);
  }
  return out;
}
if (!isMainThread && workerData?.offball) parentPort!.on('message', ({ at, box, from, n, K }: { at: number; box: Box; from: number; n: number; K: Tunables }) => parentPort!.postMessage({ at, o: offball(box, from, n, K) }));
else if (import.meta.main) {
  const n = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 16), K = trial(process.argv.slice(2).filter((a) => a.includes('=')));
  const boxes: Box[] = [{ role: 'winger' }, { role: 'inside forward' }, { role: 'wide playmaker' }, { role: 'winger', style: 'speedster' }, { role: 'winger', style: 'crosser' }, { role: 'winger', style: 'trickster' }, { role: 'winger', style: 'worker' }, { role: 'inside forward', style: 'runner' }, { role: 'inside forward', style: 'cutter' }, { role: 'wide playmaker', style: 'creator' }, { role: 'winger', work: 40 }, { role: 'winger', work: 90 }, { role: 'winger', out: 'stay up' }, { role: 'winger', out: 'track back' }].filter((b) => !process.argv.includes('work') || 'work' in b) as Box[];
  const all: Tally[][] = boxes.map(() => []), left = boxes.flatMap((box, at) => Array.from({ length: Math.ceil(n / 4) }, (_, i) => ({ at, box, from: i * 4, n: 4, K })));
  await Promise.all(Array.from({ length: Math.min(5, availableParallelism() - 3) }, () => new Promise<void>((done, fail) => { const w = new Worker(new URL(import.meta.url), { workerData: { offball: true } }), next = () => { const j = left.shift(); if (j) w.postMessage(j); else { void w.terminate(); done(); } }; w.on('error', fail); w.on('message', (r: { at: number; o: Tally[] }) => { all[r.at]!.push(...r.o); next(); }); next(); })));
  const sum = (i: number, k: string) => all[i]!.reduce((a, m) => a + (m[k] ?? 0), 0), per = (k: string, d = 1) => (i: number) => (sum(i, k) / all[i]!.length / 2).toFixed(d), part = (k: string, of: string) => (i: number) => `${Math.round((100 * sum(i, k)) / (sum(i, of) || 1))}%`, of = (k: string, by: string) => (i: number) => (sum(i, k) / (sum(i, by) || 1)).toFixed(1), team = (k: string) => (i: number) => (sum(i, k) / all[i]!.length).toFixed(2);
  const rows: [string, (i: number) => string][] = [['crosses from other side', per('crosses from the other side')], ['far post, there', part('there for it', 'crosses from the other side')], ['in box, ball far side', part('far in the box', 'far seen')], ['shots in the box', per('shots in the box', 2)], ['shots at far post', per('shots at the far post', 2)], ['runs', per('runs', 0)], ...["feet", "between", "behind", "far", "edge"].map((k): [string, (i: number) => string] => [`goes ${k}`, per(`goes ${k}`)]), ['gets it', per('gets it', 0)], ['  behind them', per('gets it behind them')], ['  on the line', per('gets it on the line')], ['  inside', per('gets it inside')], ['height with ball', of('height', 'seen')], ['width with ball', of('width', 'seen')], ['full-back goes', per('his full-back goes')], ['  comes in by, m', of('comes in by', 'his full-back goes')], ['height without', of('height out', 'they attack')], ['ahead of ball', part('stands before the ball', 'they attack')], ['with their full-back', part('with him', 'their full-back is up')], ['  after 75 min', part('late with him', 'late up')], ['loses it', per('loses it')], ['  goes after it', part('goes after it', 'loses it')], ['km', per('km')], ['team xg', team('team xg')], ['xg against', team('xg against')]];
  console.log(''.padEnd(25) + boxes.map((b) => (b.style ?? (b.work ? `work ${b.work}` : b.out ?? b.role)).slice(0, 10).padStart(11)).join('')); for (const [k, f] of rows) console.log(k.padEnd(25) + boxes.map((_, i) => f(i).padStart(11)).join(''));
}
