/** What does an ordinary try of each idea and setting bring, between two equal teams? And how often does "Is it working?" say more than luck? npm run plans -- [matches for each] [first match] [only these, with commas] */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { castIdeas, IDEA_IDS, type IdeaId, type MatchSetup, playMatch, type PlanKey, type PlanRow, planRows, SETTINGS, slotsOf, type Tactics, TUNED, USUAL_TRY, verdict, whoDoes } from '@bl/engine';
import { createRng } from '@bl/shared';
import { realTeam } from './teams.ts';

const WITH: Record<(typeof SETTINGS)[number], Partial<Tactics>> = { 'keeper short': { keeperBall: 'short' }, 'keeper long': { keeperBall: 'long' }, 'win it back': { lose: 'press' }, 'break fast': { win: 'counter' }, 'press high': { start: 'high' }, switches: { switches: 2 }, 'take men on': { takeOn: 2 }, crosses: { crossKind: 'high', width: 2 }, 'long shots': { longShots: 2 }, 'offside trap': { trap: true } };
/** the same team with only this in its plan */
export function withPlan(key: PlanKey, team: MatchSetup['home']): MatchSetup['home'] {
  const plain = { ...team.tac, ideas: undefined }, idea = (IDEA_IDS as string[]).includes(key);
  return { ...team, tac: idea ? { ...plain, ideas: castIdeas({ ...plain, ideas: [{ id: key as IdeaId, often: true }] }, team.xi) } : { ...plain, ...WITH[key as keyof typeof WITH] } };
}
export function rowOf(key: PlanKey, i: number): PlanRow | undefined {
  const home = withPlan(key, realTeam(createRng(`plan/${i}/a`), 70)), m = playMatch({ home, away: realTeam(createRng(`plan/${i}/b`), 70), seed: 7919 * (i + 1), neutral: true }, TUNED), slots = new Map(m.P.filter((p) => p.t === 0).map((p) => [p.num, p.slot])), at = slotsOf(home.tac.form);
  return planRows(m.rec, { side: 0, tac: [home.tac], slotOf: (n) => slots.get(n), far: [whoDoes(home.tac).map((j) => j.far)], backs: [[at.indexOf('LB'), at.indexOf('RB')].map((s) => (s < 0 ? undefined : s)) as [number | undefined, number | undefined]] }, 0).find((r) => r.key === key);
}
if (!isMainThread) parentPort!.on('message', ({ keys, n, from }: { keys: PlanKey[]; n: number; from: number }) => parentPort!.postMessage(keys.map((k) => [k, Array.from({ length: n }, (_, i) => rowOf(k, from + i))])));
else if (process.argv[1]?.endsWith('plans.ts')) {
  const n = Number(process.argv[2] ?? 100), keys = ([...IDEA_IDS, ...SETTINGS] as PlanKey[]).filter((key) => !process.argv[4] || process.argv[4].split(',').includes(key)), k = Math.min(5, availableParallelism() - 1), out = new Map<PlanKey, (PlanRow | undefined)[]>();
  await Promise.all(Array.from({ length: k }, (_, w) => new Promise<void>((done, fail) => { const x = new Worker(new URL(import.meta.url)); x.on('error', fail); x.on('message', (r: [PlanKey, (PlanRow | undefined)[]][]) => { for (const [a, b] of r) out.set(a, b); void x.terminate(); done(); }); x.postMessage({ keys: keys.filter((_, i) => i % k === w), n, from: Number(process.argv[3] ?? 0) }); })));
  console.log('                     tries  came off   made    cost   now   usual   spread    Working / Mixed / Costing you / Too early');
  let loud = 0, whole = 0;
  for (const key of keys) {
    const rows = out.get(key)!, all = rows.filter((r) => !!r), sum = (f: (r: PlanRow) => number) => all.reduce((a, r) => a + f(r), 0), t = sum((r) => r.tries) || 1, said: Record<string, number> = {}; let groups = 0;
    for (let i = 0; i + 5 <= rows.length; i += 5) { const g = rows.slice(i, i + 5).filter((r) => !!r), v = g.length ? verdict(g) : 'Too early to say'; said[v] = (said[v] ?? 0) + 1; groups++; }
    loud += (said.Working ?? 0) + (said['Costing you'] ?? 0); whole += groups;
    const pc = (v: string) => `${Math.round((100 * (said[v] ?? 0)) / groups)}`.padStart(4);
    console.log(`${key.padEnd(18)}${(t / n).toFixed(1).padStart(8)}${`${Math.round((100 * sum((r) => r.came)) / t)}%`.padStart(8)}${(sum((r) => r.made) / t).toFixed(4).padStart(10)}${(sum((r) => r.cost) / t).toFixed(4).padStart(8)}${((sum((r) => r.made) - sum((r) => r.cost)) / t).toFixed(4).padStart(8)}${USUAL_TRY[key][0].toFixed(4).padStart(8)}${(sum((r) => r.sq) / t).toFixed(5).padStart(9)}   ${pc('Working')}${pc('Mixed')}${pc('Costing you')}${pc('Too early to say')}`);
  }
  console.log(`more than Mixed, though nothing is better or worse than usual: ${Math.round((100 * loud) / whole)}% (at most 20)`);
}
