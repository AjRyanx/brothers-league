import { makeWorld, startSeason, openRound, habitsOf, ROLES, NEUTRAL, slotsOf, placesOf } from '@bl/engine';
import { createRng } from '@bl/shared';
const seed = 'season-check/1';
const s = startSeason(makeWorld(createRng(seed), seed), 1);
const acc: Record<string, { n: number; sum: Record<string, number> }> = {};
const add = (k: string, role: any, withBall: boolean) => {
  const h = habitsOf(role, [], undefined, undefined);
  const a = (acc[k] ??= { n: 0, sum: {} }); a.n++;
  for (const key of Object.keys(NEUTRAL) as (keyof typeof NEUTRAL)[]) { const v = h[key] - NEUTRAL[key]; if (v) a.sum[key] = (a.sum[key] ?? 0) + v; }
};
const h0 = (role: any) => habitsOf(role);
for (let round = 0; round < 1; round++) for (const r of openRound(s)) for (const t of [0, 1] as const) {
  const tac = r.tactics[t];
  tac.roles?.forEach((role, i) => { const pos = slotsOf(tac.form)[i]; add(`out:${pos}`, role, false); });
  tac.rolesIn?.forEach((role, i) => { const pos = slotsOf(tac.formIn ?? tac.form)[i]; add(`in:${pos}`, role, true); });
}
for (const [k, a] of Object.entries(acc).sort()) {
  const sum = Object.entries(a.sum).filter(([,v])=>Math.abs(v/a.n)>0.05).map(([h,v])=>`${h} ${(v/a.n).toFixed(3)}`).join(', ');
  console.log(`${k.padEnd(8)} n=${String(a.n).padStart(3)}: ${sum}`);
}
// For each role, show habits non-zero
