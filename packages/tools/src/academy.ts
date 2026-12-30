/** Five July classes in several academy runs. This first pass uses the pure youth rules; values are estimates, not transfer results from full game seasons.
 * npm run academy -- [leagues=20] [seed=academy] [first=0]
 */
if (process.argv[2] === 'game') {
  await import('./academy-game.ts');
  process.exit(process.exitCode ?? 0);
}
import { ageAt, classSize, grown, intake, judged, left, makeWorld, placeLevel, paceOf, hostFor, useEconomy, valueOf, wageFor, WORKS, YOUTH, LOOK, PEOPLE } from '@bl/engine';
import { createRng } from '@bl/shared';

const leagues = Math.max(1, Number(process.argv[2] ?? 20)), YEARS = Math.max(1, Number(process.argv[3] ?? 5)), first = Number(process.argv[4] ?? 0), seed = process.argv[5] ?? 'academy', doubt = Number(process.argv[6] ?? YOUTH.doubt);
useEconomy(true);
YOUTH.doubt = doubt;
const HEAD = 0.25, COACH = 0.78;
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(xs.length, 1), cash = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(2)}m` : `${Math.round(n / 1e3)}k`;
type Route = 'area' | 'abroad' | 'mentor' | 'loan';
type Result = { level: number; care: boolean; route: Route; cost: number; returns: number; team: number; useful: number; gap: number };
const rows: Result[] = [];
for (let league = first; league < first + leagues; league++) for (const level of [1, 3]) for (const care of [true, false]) for (const route of ['area', 'abroad', 'mentor', 'loan'] as const) {
  const key = `${seed}/${league}/${level}`, world = makeWorld(createRng(key), key), club = world.clubs.find((c) => c.division === 1)!, threshold = placeLevel(club), yearsCost = (level - 1) * WORKS.upkeep + (level > 1 ? WORKS.academy.slice(0, level - 1).reduce((a, b) => a + b, 0) / YEARS : 0) + PEOPLE.wage.head * 0.25;
  const mentor = [...club.squad].sort((a, b) => b.attributes.leadership - a.attributes.leadership)[0]!, hosts = world.clubs.filter((c) => c.id !== club.id && c.division === club.division), totals = { team: 0, useful: 0, returns: 0, wage: 0, gap: 0, count: 0 };
  for (let cls = 0; cls < YEARS; cls++) {
    const year = world.year + cls, boys = intake(key, `class/${cls}`, club, year, 700_000 + league * 1_000 + cls * 20, classSize(key, `size/${cls}`), YOUTH.ages, level, 0, new Set(), route === 'abroad' ? 'abroad' : 'area');
    for (let b of boys) {
      const coachA = judged(key, b, year, HEAD, 'head'), coachB = judged(key, b, year, COACH, 'youth');
      totals.gap += Math.abs((coachA.mid + coachB.mid) / 2 - b.p.potential); totals.count++;
      let up = false, released = false;
      for (let y = year; y < year + 4; y++) {
        const host = route === 'loan' ? hostFor(b, hosts) : undefined, pace = route === 'mentor' ? paceOf(b, y, mentor) : host ? paceOf(b, y, undefined, host) : 1;
        b = grown(key, b, y, 1, level, undefined, pace);
        b = grown(key, b, y, 2, level, undefined, pace);
        const age = ageAt(b.p, y);
        if (b.pro) totals.wage += YOUTH.wage;
        if (age === 17 && !b.pro) {
          const one = judged(key, b, y, HEAD, 'head').mid, two = judged(key, b, y, COACH, 'youth').mid;
          if (care ? (one + two) / 2 >= threshold - 3 : left(key, b, y, HEAD, club, 'head') === 'sign') b.pro = true; else { released = true; break; }
        }
        if (age >= 19) { if (b.pro) up = care ? (judged(key, b, y, HEAD, 'head').mid + judged(key, b, y, COACH, 'youth').mid) / 2 >= threshold : left(key, b, y, HEAD, club, 'head') === 'up'; else released = true; break; }
      }
      const heads = (judged(key, b, world.year + 4, HEAD, 'head').mid + judged(key, b, world.year + 4, COACH, 'youth').mid) / 2;
      if (up) { totals.team++; if (b.p.ability >= threshold) { totals.useful++; const fee = valueOf(b.p.ability, heads, 19, b.p.position === 'GK', 3); totals.returns += fee + wageFor(b.p.ability, 19) * 24; } }
      void released;
    }
  }
  const cost = yearsCost * YEARS + totals.wage / YEARS + LOOK[route === 'abroad' ? 'abroad' : 'area'].cost * YEARS;
  rows.push({ level, care, route, cost, returns: totals.returns, team: totals.team, useful: totals.useful, gap: totals.gap / Math.max(1, totals.count) });
}
for (const level of [1, 3]) for (const care of [true, false]) for (const route of ['area', 'abroad', 'mentor', 'loan'] as const) {
  const group = rows.filter((r) => r.level === level && r.care === care && r.route === route), cost = mean(group.map((r) => r.cost)), returns = mean(group.map((r) => r.returns));
  console.log(`Level ${level}, ${care ? 'careful' : 'neglected'}, ${route}: ${cash(cost)} cost, ${cash(returns)} estimated return, ${Math.round(100 * group.filter((r) => r.returns >= r.cost).length / group.length)}% break even; ${mean(group.map((r) => r.team)).toFixed(1)} reach the team, ${mean(group.map((r) => r.useful)).toFixed(1)} useful, opinion gap ${mean(group.map((r) => r.gap)).toFixed(1)} points.`);
}
console.log(`Five-class engine estimate across ${leagues} leagues. Return counts a useful graduate's market fee and two years of avoided wages. Computer sales, compensation and full game books still need the smaller through-game confirmation.`);
