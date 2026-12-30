/** Hands the matches out to as many workers as there are, in Node or in a browser. Pure. */
import type { ImportedTeam } from './finder-export.ts';
import type { Job, One } from './finder-match.ts';
import { BATCH, BETTER, count, type Found, inRating, nothing, type Options, PROOF_FROM, Search, type Sum, verdict } from './finder-search.ts';

/** Plays a job somewhere else. Nothing back: the game does not accept the tactic. */
export type Hand = (job: Job) => Promise<One[] | undefined>;
export interface Clock { /** set it to stop looking and prove what there is */ finish: boolean }
const now = () => performance.now() / 1000;

export async function find(hands: readonly Hand[], o: Options, clock: Clock = { finish: false }, look?: (s: Search, done: number, seconds: number) => void): Promise<Found> {
  const s = new Search(o), start = now(); let seconds = o.seconds;
  // finishing early makes the whole plan shorter, so that the proof is not longer than the search was
  const done = () => { const gone = now() - start; if (clock.finish && gone / seconds < 0.7) seconds = Math.max(1, gone / 0.7); clock.finish = false; return gone / seconds; };
  await Promise.all(hands.map(async (play) => { for (let t = s.next(done()); t; t = s.next(done())) { s.done(t.id, await play(t.job)); look?.(s, Math.min(1, done()), now() - start); } }));
  return s.result(now() - start);
}
export interface Checked { sum: Sum; better: Sum; worth: number; worthSe: number; verdict: string }
/** One tactic by itself, in the same matches the winners are proved in */
export async function check(hands: readonly Hand[], text: string, matches: number, gap = 0, look?: (part: number) => void, team?: ImportedTeam): Promise<Checked | undefined> {
  const sum = nothing(), better = nothing(), jobs: { job: Job; to: Sum }[] = []; let at = 0, over = 0, refused = false;
  for (let i = 0; i < matches; i += BATCH) { jobs.push({ job: { tactic: text, from: PROOF_FROM + i, n: BATCH, gap, ...(team ? { team } : {}) }, to: sum }); if (i % (2 * BATCH) === 0) jobs.push({ job: { from: PROOF_FROM + i, n: BATCH, gap: BETTER, ...(team ? { team } : {}) }, to: better }); }
  await Promise.all(hands.map(async (play) => { while (at < jobs.length && !refused) { const { job, to } = jobs[at++]!, r = await play(job); if (r) for (const x of r) count(to, x); else refused = true; look?.(++over / jobs.length); } }));
  if (refused) return undefined;
  const [worth, worthSe] = inRating(sum, better, gap);
  return { sum, better, worth, worthSe, verdict: verdict(worth, worthSe) };
}
