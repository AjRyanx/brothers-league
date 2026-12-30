/**
 * How far off are the market and the staff, and what do prices do? Plan: Moneyball (v1), section 13.
 * npm run veil -- [leagues=6] [matches=8]
 */
import { ageAt, agreed, believed, levelsOf, makeWorld, outlook, RUNGS, sees, shownOf, STAFF, staffOf, startSeason, stepIn, valueOf, wageFor, type Blind, type Post } from '@bl/engine';
import { createRng } from '@bl/shared';

const arg = (k: string, d: number) => Number(process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d), leagues = arg('leagues', 6), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), sd = (v: number[]) => { const m = mean(v); return Math.sqrt(mean(v.map((x) => (x - m) ** 2))); };
const off: number[] = [], price: number[] = [], wage: number[] = [], total = [0, 0], money = [0, 0], by: Record<string, number[]> = {}, put = (k: string, v: number) => (by[k] ??= []).push(v);
const right: Record<string, [number, number, number]> = {}, count = (k: string, a: number, b: number) => { const r = (right[k] ??= [0, 0, 0]); r[0]++; if (a === b) r[1]++; if (Math.abs(a - b) <= 1) r[2]++; };
for (let l = 0; l < leagues; l++) {
  const world = makeWorld(createRng(`veil${l}`), `veil${l}`), seasons = ([1, 2] as const).map((d) => startSeason(world, d, [])), me = world.clubs.find((c) => c.id === 10)!, team = levelsOf(me, seasons[0]!);
  for (const x of seasons) for (const c of x.clubs.values()) for (const p of c.squad) {
    const o = x.players.get(p.id)!, age = ageAt(p, world.year), t = shownOf(p, o.memory), b = believed(world.seed, p, o, age, c), [lo, hi] = outlook(world.seed, p, o.memory, age), up = Math.max(0, (lo + hi) / 2 - t), gk = p.position === 'GK', v0 = valueOf(t, t + up, age, gk, 3), v1 = valueOf(b, b + up, age, gk, 3);
    off.push(b - t); price.push(v1 / v0); wage.push(wageFor(b, age) / wageFor(t, age)); total[0]! += v0; total[1]! += v1; money[0]! += wageFor(t, age); money[1]! += wageFor(b, age); put(age <= 21 ? 'up to 21' : age >= 31 ? 'from 31' : '22 to 30', b - t); put(`division ${x.division}`, b - t);
    if (x.division === 2 && t < 55) continue;
    const truth = RUNGS.indexOf(stepIn(team, p, t));
    for (const post of ['analyst', 'scout'] as Post[]) for (const quality of [0, STAFF.ordinary, 1]) for (const n of post === 'analyst' ? [3, 12, 30] : [0, 2, 5]) for (const blind of STAFF.blind[post] as Blind[]) { const q = sees({ post, quality, blind }, `${world.seed}/1`, p, o, age, n, c); if (q) count(`${post} q${quality} after ${n}`, RUNGS.indexOf(stepIn(team, p, q.level)), truth); }
    const both = agreed([sees(staffOf(world.seed, 1, 'analyst'), `${world.seed}/1`, p, o, age, 12, c)!, sees(staffOf(world.seed, 1, 'scout'), `${world.seed}/1`, p, o, age, 2, c)!])!; count('both ordinary, 12 and 2', RUNGS.indexOf(stepIn(team, p, both.level)), truth);
  }
}
price.sort((a, b) => a - b); const at = (v: number[], q: number) => v[Math.floor(v.length * q)]!.toFixed(2);
console.log(`Market: off by ${sd(off).toFixed(2)} points of overall, ${mean(off).toFixed(2)} on average. ${Object.entries(by).map(([k, v]) => `${k} ${mean(v).toFixed(1)}`).join(', ')}`);
console.log(`Price against a true one: a tenth below ${at(price, 0.1)}, half ${at(price, 0.5)}, a tenth above ${at(price, 0.9)}. All prices together ${(total[1]! / total[0]!).toFixed(2)}, all wages ${(money[1]! / money[0]!).toFixed(2)}`);
console.log('Right word, and at most one step off:'); for (const [k, r] of Object.entries(right)) console.log(`  ${k.padEnd(26)} ${Math.round((r[1] / r[0]) * 100)}%  ${Math.round((r[2] / r[0]) * 100)}%`);
