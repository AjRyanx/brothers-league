/**
 * Does the market learn? One manager buys by the same profiles for five seasons. What they bring him, over what everybody believes, has to be halved. Plan: Moneyball (v1), section 13.
 * npm run learns -- keep=file first=0        plays 12 matchdays of one new league and writes down its men, under a minute
 * npm run learns -- read=file,file,…         ten half-years, each with the men of another league. Takes a second.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { type Above, ageAt, believed, bestScore, type Bought, DRAFTS, FASHION, type Fashion, fashionOf, FIGURES, hotIn, learn, makeWorld, MARKET, MEN, playRound, ranking, scoreOf, shownOf, startSeason, type Sums, type Work } from '@bl/engine';
import { createRng } from '@bl/shared';

interface Man { work: Work; group: string; is: number; off: number; above: Above }
const word = (k: string) => process.argv.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1), keep = word('keep'), read = word('read'), mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), one = (v: number) => `${v < 0 ? '' : '+'}${v.toFixed(2)}`;
if (keep) {
  const seed = `learn${word('first') ?? 0}`, world = makeWorld(createRng(seed), seed), out: Man[] = [];
  for (const d of [1, 2] as const) {
    const s = startSeason(world, d, []), rows: Sums[] = [];
    for (let i = 0; i < 12; i++) for (const g of playRound(s)) for (const q of g.numbers) rows.push({ ...q, club: q.side ? g.away : g.home, matches: 1 });
    const r = ranking(rows, {}, new Map(world.clubs.map((c) => [c.id, c.reputation])));
    for (const c of s.clubs.values()) for (const p of c.squad) { const n = r.of(p.id), o = s.players.get(p.id)!; if (!n || n.minutes < n.least) continue; const is = shownOf(p, o.memory), by = new Map(n.figures.map((f) => [f.id, f.above])); out.push({ work: n.work, group: `${d}/${n.work}`, is, off: believed(world.seed, p, o, ageAt(p, world.year), c) - is, above: FIGURES.map((f) => { const v = by.get(f.id); return v === undefined ? null : Math.round(v * 100); }) }); }
  }
  writeFileSync(keep, JSON.stringify(out)); console.log(`${out.length} men`);
} else if (read) {
  const pools = read.split(',').map((f) => JSON.parse(readFileSync(f, 'utf8')) as Man[]), cl = (v: number, m: number) => Math.max(-m, Math.min(m, v)), works = Object.values(DRAFTS);
  /** `men`: signings a half-year of each manager who does it. `other`: he changes his profile as soon as it stops working. */
  const run = (managers: number, men: number, drafts: typeof works, turn: number, teach = true) => {
    let now: Fashion = {}, hot: string[] = []; const bring: number[] = [], news: string[] = [], rng = createRng(`run/${turn}/${managers}/${men}`);
    for (let h = 0; h < 10; h++) {
      const pool = pools[(h + turn) % pools.length]!, groups = Map.groupBy(pool, (m) => m.group), raw = new Map(pool.map((m) => [m, fashionOf(now, m.work, m.above)])), mid = new Map([...groups].map(([k, v]) => [k, mean(v.map((m) => raw.get(m)!))])), thinks = new Map(pool.map((m) => [m, m.is + cl(m.off + raw.get(m)! - mid.get(m.group)!, MARKET.most)])), more = (m: Man) => m.is - thinks.get(m)!, usual = new Map([...groups].map(([k, v]) => [k, mean(v.map(more))]));
      // the best score he can pay, with little, some and much money
      const finds = drafts.flatMap((d) => [1, 2].flatMap((div) => { const all = (groups.get(`${div}/${d.work}`) ?? []).filter((m) => scoreOf(d.parts, m.above) !== undefined), dear = all.map((m) => thinks.get(m)!).sort((a, b) => a - b); return [0.5, 0.75, 1].flatMap((q) => { const can = all.filter((m) => thinks.get(m)! <= dear[Math.floor((dear.length - 1) * q)]!).sort((a, b) => scoreOf(d.parts, b.above)! - scoreOf(d.parts, a.above)!); return can.length ? [can[0]!] : []; }); }));
      bring.push(mean(finds.map((m) => more(m) - usual.get(m.group)!)));
      if (!teach) continue;
      const bought: Bought[] = [...Array.from({ length: managers * men }, () => ({ m: rng.pick(finds), w: FASHION.manager })), ...Array.from({ length: 22 }, () => ({ m: rng.pick(pool), w: 1 }))].map(({ m, w }) => ({ work: m.work, above: m.above, more: more(m) + rng.normal(0, 1), weight: w }));
      now = learn(now, bought); const next = hotIn(hot, now); news.push([...next.filter((id) => !hot.includes(id)).map((id) => `+${MEN[id]}`), ...hot.filter((id) => !next.includes(id)).map((id) => `-${MEN[id]}`)].join(', ')); hot = next;
    }
    return { bring, news, now, sizes: pools[0]!.map((m) => Math.abs(fashionOf(now, m.work, m.above))) };
  };
  const show = (name: string, managers: number, men: number, drafts: typeof works, teach = true) => {
    const all = pools.map((_, i) => run(managers, men, drafts, i, teach)), by = [0, 1, 2, 3, 4].map((y) => mean(all.flatMap((a) => a.bring.slice(y * 2, y * 2 + 2))));
    console.log(`${name.padEnd(46)} ${by.map((v) => one(v).padStart(6)).join(' ')}   the fifth is ${Math.round((100 * by[4]!) / by[0]!)}% of the first`); return all[0]!;
  };
  console.log('What the highest score brings over what everybody believes, in points of level, by season:');
  show('a market that does not learn', 1, 4, works, false);
  const a = show('one manager, all drafts, 4 men a window', 1, 4, works); show('one manager, only wide men, 2 a window', 1, 2, works.filter((d) => d.work === 'WG')); show('one manager, only midfielders, 2 a window', 1, 2, works.filter((d) => d.work === 'CM' || d.work === 'DM')); show('three managers, all drafts, 4 men a window', 3, 4, works);
  show('three managers, only wide men, 2 a window', 3, 2, works.filter((d) => d.work === 'WG')); const none = show('nobody buys by numbers', 0, 0, works);
  console.log(`\nThe news of the first league:\n${a.news.map((n, i) => `  half-year ${i + 1}: ${n || 'nothing new'}`).join('\n')}\nWhat numbers add to or take from a man after five seasons: ${mean(a.sizes).toFixed(2)} points on average, with nobody teaching ${mean(none.sizes).toFixed(2)}. Best score of a man: ${bestScore(pools[0]![0]!.work, pools[0]![0]!.above)}.`);
} else console.log('keep=file or read=files');
