/**
 * Do numbers lead to good men? Plays the first matchdays of new leagues and looks at who the figures and the analyst's drafts point to. Plan: Moneyball (v1), section 13.
 * npm run recruit -- [leagues=1] [matchdays=12] [first=0] [keep=file] [read=file,file]
 *     one league of 12 matchdays takes two to four minutes. `first` begins at another league, so that several can run side by side: `keep` writes down the men, `read` looks at all of them together in a second.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { ageAt, believed, DRAFTS, draftFor, FIGURES, fits, makeWorld, outlook, type Part, playRound, ranking, type RoleId, scoreOf, shownOf, STAFF, startSeason, type Sums, valueOf, WORK, type Work } from '@bl/engine';
import { createRng } from '@bl/shared';

const arg = (k: string, d: number) => Number(process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d), leagues = arg('leagues', 1), rounds = arg('matchdays', 12), first = arg('first', 0);
const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), corr = (x: number[], y: number[]) => { const a = mean(x), b = mean(y); let s = 0, p = 0, q = 0; x.forEach((v, i) => { s += (v - a) * (y[i]! - b); p += (v - a) ** 2; q += (y[i]! - b) ** 2; }); return s / Math.sqrt(p * q || 1); };
/** `level`: against the average man of this work in his division. `name`: goals and the name of his club, the old way to buy. */
interface Man { work: Work; group: string; club: number; true_: number; level: number; price: number; name: number; above: (number | null)[] }
const men: Man[] = [], word = (k: string) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1), read = word('read'), keep = word('keep');
if (read) for (const f of read.split(',')) men.push(...(JSON.parse(readFileSync(f, 'utf8')) as Man[]));
else for (let l = first; l < first + leagues; l++) {
  const seed = `rec${l}`, world = makeWorld(createRng(seed), seed);
  for (const d of [1, 2] as const) {
    const s = startSeason(world, d, []), rows: Sums[] = [];
    for (let i = 0; i < rounds; i++) for (const g of playRound(s)) for (const q of g.numbers) rows.push({ ...q, club: q.side ? g.away : g.home, matches: 1 });
    const r = ranking(rows, {}, new Map(world.clubs.map((c) => [c.id, c.reputation]))), here: Man[] = [];
    for (const c of s.clubs.values()) for (const p of c.squad) {
      const n = r.of(p.id); if (!n || n.minutes < n.least) continue;
      const o = s.players.get(p.id)!, age = ageAt(p, world.year), t = shownOf(p, o.memory), b = believed(world.seed, p, o, age, c), [lo, hi] = outlook(world.seed, p, o.memory, age), by = new Map(n.figures.map((f) => [f.id, f.above]));
      here.push({ work: n.work, group: `${l}/${d}/${n.work}`, club: c.id, true_: t, level: 0, price: valueOf(b, b + Math.max(0, (lo + hi) / 2 - t), age, p.position === 'GK', 3), name: ((by.get('goals') ?? 0) + (by.get('assists') ?? 0)) * 25 + c.reputation / 2, above: FIGURES.map((f) => { const v = by.get(f.id); return v === undefined ? null : Math.round(v * 100); }) });
    }
    for (const w of WORK) { const all = here.filter((m) => m.work === w), usual = mean(all.map((m) => m.true_)); for (const m of all) m.level = m.true_ - usual; }
    men.push(...here);
  }
}
if (keep) writeFileSync(keep, JSON.stringify(men));
const groups = (all: readonly Man[]) => [...Map.groupBy(all, (m) => m.group).values()], best = (all: readonly Man[], of: (m: Man) => number | undefined) => [...all].filter((m) => of(m) !== undefined).sort((a, b) => of(b)! - of(a)!)[0], one = (v: number) => `${v < 0 ? '' : '+'}${v.toFixed(1)}`;
console.log(`${men.length} men after ${rounds} matchdays. How much each figure says about how good a man is, 1 is everything and 0 nothing:`);
for (const w of WORK) { const all = men.filter((m) => m.work === w), said = FIGURES.flatMap((f, i) => { const has = all.filter((m) => m.above[i] !== null); return fits(f, w) && has.length > 20 ? [[f.id, corr(has.map((m) => m.above[i]!), has.map((m) => m.level))] as const] : []; }).sort((a, b) => b[1] - a[1]); console.log(`  ${w.padEnd(3)}${said.map(([id, c]) => `${id} ${c.toFixed(2)}`).join('  ')}`); }
/** same money for both: whoever comes first by numbers, and whoever comes first by goals and the name of his club */
function buys(work: Work, parts: readonly Part[]): { gain: number[]; worse: number } {
  const gain: number[] = []; let worse = 0;
  for (const all of groups(men.filter((m) => m.work === work))) { const prices = all.map((m) => m.price).sort((a, b) => a - b); for (const q of [0.4, 0.6, 0.8]) { const can = all.filter((m) => m.price <= prices[Math.floor(prices.length * q)]!), a = best(can, (m) => scoreOf(parts, m.above)), b = best(can, (m) => m.name); if (!a || !b) continue; gain.push(a.true_ - b.true_); if (a.true_ < mean(can.map((m) => m.true_))) worse++; } }
  return { gain, worse };
}
console.log('\nThe drafts: what a score says, and what he brings against buying by goals and the name of his club, with the same money. Then the same with an ordinary analyst’s draft.');
const sums = { good: [] as number[], poor: [] as number[], worse: 0 };
for (const [role, d] of Object.entries(DRAFTS) as [RoleId, { work: Work; parts: Part[] }][]) {
  const all = men.filter((m) => m.work === d.work && scoreOf(d.parts, m.above) !== undefined), a = buys(d.work, d.parts), poor = STAFF.blind.analyst.flatMap((blind) => buys(d.work, draftFor(role, { post: 'analyst', quality: STAFF.ordinary, blind }, 'x').parts).gain);
  sums.good.push(...a.gain); sums.poor.push(...poor); sums.worse += a.worse;
  console.log(`  ${role.padEnd(24)} ${corr(all.map((m) => scoreOf(d.parts, m.above)!), all.map((m) => m.level)).toFixed(2)}   ${one(mean(a.gain)).padStart(5)}   ${one(mean(poor)).padStart(5)}`);
}
console.log(`Together ${one(mean(sums.good))} a man by the score alone, ordinary analyst ${one(mean(sums.poor))}. Below the average of those he could have had: ${Math.round((100 * sums.worse) / sums.good.length)}% (the plan expects 15 to 30%).`);
/** what a score is worth to somebody who also looks at the club and the price: in the same places, with the same money */
const goals = FIGURES.findIndex((f) => f.id === 'goals'), assists = FIGURES.findIndex((f) => f.id === 'assists'), clubOf = (m: Man) => m.name - ((m.above[goals] ?? 0) + (m.above[assists] ?? 0)) / 4, ways: Record<string, number[]> = { 'score and club': [], 'score, club and price': [], 'club alone': [] }, near: number[] = [];
for (const d of Object.values(DRAFTS)) for (const all of groups(men.filter((m) => m.work === d.work && scoreOf(d.parts, m.above) !== undefined))) {
  const score = (m: Man) => scoreOf(d.parts, m.above)!, prices = all.map((m) => m.price).sort((a, b) => a - b);
  for (const q of [0.4, 0.6, 0.8]) {
    const can = all.filter((m) => m.price <= prices[Math.floor(prices.length * q)]!), dear = (m: Man) => can.filter((x) => x.price < m.price).length / can.length, old = best(can, (m) => m.name)!, band = all.filter((m) => m !== old && Math.abs(m.price / old.price - 1) <= 0.15);
    ways['score and club']!.push(best(can, (m) => score(m) / 2 + clubOf(m))!.true_ - old.true_); ways['score, club and price']!.push(best(can, (m) => score(m) / 2 + clubOf(m) + dear(m) * 25)!.true_ - old.true_); ways['club alone']!.push(best(can, clubOf)!.true_ - old.true_);
    if (band.length > 2) near.push(best(band, score)!.true_ - mean(band.map((m) => m.true_)));
  }
}
console.log(`Against the old way: ${Object.entries(ways).map(([k, v]) => `${k} ${one(mean(v))}`).join(', ')}. The plan wants 1 to 2 better, never more than 3. The highest score among men of the same price: ${one(mean(near))} against the ordinary one.`);
