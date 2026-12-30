/** Football jobs a manager can hand to his staff: who does each, and how well. Pure. Nothing here gives a team anything a manager could not do himself: they pick from the same men and the same tactics, and the poorer they are the more they miss. Plan: Staff (v1), section 8. */
import { createRng, type Player, type Position } from '@bl/shared';
import { jobsOf, shapeName } from '../match/formations.ts';
import { fitAt, overBoth } from '../players/ratings.ts';
import { adapt, type Change, chooseSystem, type Profile, type Report, setPieces } from '../tactics/manager.ts';
import { type Plan, type PresetId, PRESETS } from '../tactics/presets.ts';
import { assistantPlayers, assistantSheet, choiceOf, fixRoles, type Sheet, sheetProblems, teamTonight } from './choice.ts';
import { ovrOf } from './memory.ts';
import type { StaffJob } from './people.ts';
import { rateTeam } from '../tactics/lineup.ts';
import type { Season } from './season.ts';

/** `me`: the manager does it and nobody talks to him about it. `ask`: they bring a suggestion. `he`: it is done, and he reads about it. */
export type Hand = 'me' | 'ask' | 'he';
export const FOOTBALL = ['eleven', 'rest', 'tactics', 'opponent', 'subs', 'takers', 'training', 'habits', 'follow', 'intake', 'callups', 'contracts', 'look', 'boyloans', 'approaches'] as const;
export type FootballJob = (typeof FOOTBALL)[number];
/** Jobs with money. Whoever does one stays inside the manager's limits, and all are his own at the start. */
export const MONEY_JOBS = ['renew', 'offers', 'lend', 'buy'] as const;
export type MoneyJob = (typeof MONEY_JOBS)[number];
export type StaffDuty = FootballJob | MoneyJob;
export interface MoneyLimits {
  renew: { /** a month */ wage: number; /** 30 June counted from now */ years: number; who: 'all' | 'eleven' | 'young' };
  offers: { /** lowest price, in percent of his value */ share: number; never: number[] };
  lend: { /** the oldest */ age: number };
  buy: { /** most for one man, and for all in one window */ one: number; window: number; age: number; /** none: every place in the team */ positions: Position[] };
}
export const MONEY_LIMITS = {
  years: [2, 3, 4, 5], shares: [80, 90, 100, 110], ages: [19, 21, 23], oldest: [21, 23, 25, 27, 29, 31, 33], /** who counts as young when contracts are renewed */ young: 28,
  /** Mondays he renews at most so many */ renews: 2, /** a man this far below the second choice is let go, seen by an assistant who may be so many points off */ off: 4, /** and never when fewer men than this would be left */ keeps: 22,
  /** how far a poor assistant overrates a man when somebody asks for him, as a share */ dear: 0.12, /** a club that offers a little less than the limit is named the limit, up to so much above its offer */ more: 1.12,
  /** at most so many on loan or on the way there, and so many men stay */ lent: 3, stay: 22, /** share of spare youngsters the worst youth coach thinks of */ sees: 0.5,
  /** the scout and the analyst must both see him this much better than the man he would replace */ helps: 1.5, /** he buys nobody beyond so many men, and asks for the same man once in so many days */ squad: 27, again: 60,
};
export const TASKS: Record<StaffDuty, { name: string; who: readonly StaffJob[]; /** at the start */ first: Hand; can: readonly Hand[] }> = {
  eleven: { name: 'Pick the eleven and the bench', who: ['assistant'], first: 'ask', can: ['me', 'ask', 'he'] },
  rest: { name: 'Rest tired men', who: ['physio'], first: 'ask', can: ['me', 'ask', 'he'] },
  tactics: { name: 'Shape and style', who: ['assistant'], first: 'me', can: ['me', 'ask', 'he'] },
  opponent: { name: 'Prepare for the next opponent', who: ['analyst'], first: 'me', can: ['me', 'ask', 'he'] },
  // a match does not stop for a question
  subs: { name: 'Substitutions during the match', who: ['assistant'], first: 'me', can: ['me', 'he'] },
  takers: { name: 'Corners, free kicks and penalties', who: ['attack'], first: 'me', can: ['me', 'ask', 'he'] },
  training: { name: 'What each coach works on', who: ['attack', 'defence', 'keepers', 'youth'], first: 'he', can: ['me', 'ask', 'he'] },
  habits: { name: 'Teach habits', who: ['attack', 'defence', 'keepers', 'youth'], first: 'ask', can: ['me', 'ask', 'he'] },
  follow: { name: 'Whom the scout follows', who: ['scout'], first: 'me', can: ['me', 'ask', 'he'] },
  renew: { name: 'Renew contracts', who: ['assistant'], first: 'me', can: ['me', 'ask', 'he'] },
  offers: { name: 'Answer offers for your men', who: ['assistant'], first: 'me', can: ['me', 'ask', 'he'] },
  intake: { name: 'Who stays from a new class', who: ['head'], first: 'ask', can: ['me', 'ask', 'he'] },
  callups: { name: 'Call boys up', who: ['head'], first: 'ask', can: ['me', 'ask', 'he'] },
  contracts: { name: 'Academy contracts and releases', who: ['head'], first: 'ask', can: ['me', 'ask', 'he'] },
  look: { name: 'Where to look for boys, and what kind', who: ['head'], first: 'me', can: ['me', 'ask', 'he'] },
  boyloans: { name: 'Academy loans', who: ['head'], first: 'ask', can: ['me', 'ask', 'he'] },
  approaches: { name: 'Answer approaches for academy boys', who: ['head'], first: 'ask', can: ['me', 'ask', 'he'] },
  lend: { name: 'Lend out youngsters', who: ['head'], first: 'me', can: ['me', 'ask', 'he'] },
  buy: { name: 'Buy players', who: ['scout'], first: 'me', can: ['me', 'ask', 'he'] },
};
export const HANDS = {
  /** energy below this is tired */ tired: 78, /** a man on the bench may be this many points weaker than the tired one */ gives: 4, /** share of tired men a very poor physio sees; the best sees all */ sees: 0.5,
  /** chances for the assistant to leave a better man on the bench, and how likely each is with the worst. The man he picks is at most this much weaker. */ slips: 2, slip: 0.8, worse: 4,
  /** each of the two things to see in an opponent is seen this often, by the worst and the best analyst */ reads: [0.3, 0.95] as const,
  /** a new shape or style must bring the team this much tonight, and how far the worst assistant is off about it */ better: 0.4, off: 0.8,
  /** points a worse coach may be off about who takes a penalty or a corner */ eye: 9, /** and how much better the new one must look, if he asks */ worth: 4,
  /** a question of the same kind comes at most once in so many days, and waits so long for an answer */ every: 28, waits: 14,
  /** a coach begins a habit by himself when it is at least this likely, and has one man at a time */ hope: 0.6, pupils: 1,
};
const legal = (s: Season, id: number, x: Sheet, or: Sheet): Sheet => (sheetProblems(s, id, x).length ? or : x);
const swapped = (x: Sheet, i: number, b: number): Sheet => ({ ...x, xi: x.xi.map((p, k) => (k === i ? b : p)), bench: x.bench.map((p) => (p === b ? x.xi[i]! : p)) });

/** What a man of this quality makes of the best eleven: now and then a better one sits on the bench. `x` must be a legal sheet. */
export function slips(s: Season, id: number, x: Sheet, quality: number, key: string): Sheet {
  const rng = createRng(`slips/${key}`), squad = s.clubs.get(id)!.squad, man = (p: number) => squad.find((q) => q.id === p)!, level = (p: Player) => ovrOf(p, s.players.get(p.id)!.memory), jobs = jobsOf(x);
  let out = x;
  for (let n = 0; n < HANDS.slips; n++) {
    const hit = rng.next() < (1 - quality) * HANDS.slip, pick = rng.next(); if (!hit) continue;
    const could = out.xi.flatMap((p, i) => (i === 0 ? [] : out.bench.filter((b) => { const q = man(b), d = level(man(p)) - level(q); return q.position !== 'GK' && s.players.get(b)!.energy >= HANDS.tired && d >= 0.5 && d <= HANDS.worse && overBoth(jobs[i]!, (pos) => fitAt(q, pos)) >= 0.9; }).map((b) => [i, b] as const)));
    const c = could[Math.floor(pick * could.length)]; if (c) out = legal(s, id, fixRoles(s, id, swapped(out, c[0], c[1])), out);
  }
  return out;
}
/** The eleven he picks for these tactics */
export const picks = (s: Season, id: number, x: Sheet, quality: number, key: string): Sheet => slips(s, id, legal(s, id, fixRoles(s, id, assistantPlayers(s, id, x)), x), quality, key);
/** Tired men out, fresh ones who are nearly as good in. Gives who came for whom. */
export function rested(s: Season, id: number, x: Sheet, quality: number, key: string): { sheet: Sheet; swaps: [on: number, off: number][] } {
  const rng = createRng(`rest/${key}`), squad = s.clubs.get(id)!.squad, man = (p: number) => squad.find((q) => q.id === p)!, level = (p: Player) => ovrOf(p, s.players.get(p.id)!.memory), jobs = jobsOf(x), swaps: [number, number][] = [];
  let out = x;
  x.xi.forEach((p, i) => {
    const seen = rng.next() < HANDS.sees + (1 - HANDS.sees) * quality; if (i === 0 || s.players.get(p)!.energy >= HANDS.tired || !seen) return;
    const best = out.bench.map(man).filter((q) => q.position !== 'GK' && s.players.get(q.id)!.energy >= HANDS.tired && !s.players.get(q.id)!.injured && !s.players.get(q.id)!.banned && overBoth(jobs[i]!, (pos) => fitAt(q, pos)) >= 0.9 && level(q) > level(man(p)) - HANDS.gives).sort((a, b) => level(b) - level(a))[0];
    if (!best) return; const next = legal(s, id, fixRoles(s, id, swapped(out, i, best.id)), out); if (next !== out) { out = next; swaps.push([best.id, p]); }
  });
  return { sheet: out, swaps };
}
/** Another shape or style, if he thinks these men would show more in it. What the team knows of the old one counts against it. */
export function otherShape(s: Season, id: number, x: Sheet, quality: number, key: string): { sheet: Sheet; says: string } | undefined {
  const rng = createRng(`shape/${key}`), now = { preset: x.style, form: x.form, formIn: x.formIn, base: x.base }, next = chooseSystem(s.clubs.get(id)!.squad, x.style, rng.stream('system'), now);
  if (next.preset === x.style && next.form === x.form && (next.formIn ?? next.form) === x.formIn) return undefined;
  const made = assistantSheet(s, id, next, next.preset, next.preset === x.style ? x.plan : PRESETS[next.preset].plan); if (sheetProblems(s, id, made).length) return undefined;
  const best = assistantPlayers(s, id, x), gain = teamTonight(s, id, made).overall - teamTonight(s, id, sheetProblems(s, id, best).length ? x : best).overall + rng.normal(0, 1) * HANDS.off * (1 - quality);
  if (gain < HANDS.better) return undefined;
  return { sheet: { ...made, ...(x.shootout && { shootout: x.shootout }) }, says: `${shapeName(made.form)}${made.formIn !== made.form && shapeName(made.formIn) !== shapeName(made.form) ? `, and ${shapeName(made.formIn)} with the ball` : ''}${made.style !== x.style ? `, as ${STYLES[made.style]}` : ''}` };
}
const STYLES: Record<PresetId, string> = { balanced: 'a balanced team', possession: 'a possession team', 'counter-attack': 'a counter-attacking team', 'high press': 'a high-pressing team', 'low block': 'a low block', gegenpress: 'a gegenpressing team' };
/** What an analyst sees in the next opponent, as computer managers do: at most two things. Only the settings that change, for this one match. */
export function against(s: Season, id: number, x: Sheet, them: Report, home: boolean, quality: number, key: string): { plan: Partial<Plan>; changes: Change[] } {
  const rng = createRng(`against/${key}`), [lo, hi] = HANDS.reads, most = [rng.next(), rng.next()].filter((v) => v < lo + (hi - lo) * quality).length; if (!most) return { plan: {}, changes: [] };
  const l = choiceOf(s, id, x).lineup, mind: Profile = { ...s.clubs.get(id)!.manager, risk: 0.5, patience: 0.5 }, got = adapt(x.plan, l.xi, x.form, rateTeam(l).overall, them, mind, home, undefined, most);
  const keys = (Object.keys(got.plan) as (keyof Plan)[]).filter((k) => JSON.stringify(got.plan[k]) !== JSON.stringify(x.plan[k])), plan = Object.fromEntries(keys.map((k) => [k, got.plan[k]])) as Partial<Plan>;
  return keys.length && !sheetProblems(s, id, { ...x, plan: { ...x.plan, ...plan } }).length ? { plan, changes: got.changes } : { plan: {}, changes: [] };
}
/** Who should take penalties and corners, and where the set pieces go, as this coach sees it */
export function takers(s: Season, id: number, x: Sheet, quality: number, key: string): { sheet: Sheet; /** by how much the new men look better */ gain: number } {
  const l = choiceOf(s, id, x).lineup, eye = (p: Player, what: string) => createRng(`takers/${key}/${what}/${p.id}`).normal(0, 1) * HANDS.eye * (1 - quality);
  const best = (what: string, of: (p: Player) => number, now: number): [number, number] => { const v = l.xi.map((p) => of(p) + eye(p, what)); let top = now; v.forEach((q, i) => { if (i > 0 && q > v[top]! + 0.5) top = i; }); return [top, v[top]! - v[now]!]; };
  const [penalties, a] = best('penalty', (p) => (p.attributes.finishing * 2 + p.attributes.composure) / 3, x.penalties), [corners, b] = best('corner', (p) => p.attributes.crossing, x.corners), set = setPieces({ ...l, penalties, corners }, x.plan);
  const next = { ...x, penalties, corners, set: { ...x.set, cor: set.cor!, aim: set.aim!, wideFree: set.wideFree!, directFree: set.directFree!, defCorner: set.defCorner!, stayUp: set.stayUp! } };
  return { sheet: legal(s, id, next, x), gain: Math.max(a, b) };
}
export const seesOpponent: Record<Change, string> = {
  'direct against the press': 'They press high, so we play long sooner', 'counter behind the high line': 'Their back line stands high, so we counter behind it', 'wide against the block': 'They sit deep, so we play wide and quickly', 'careful against a stronger team': 'They are stronger, so we play more carefully',
  'bolder against a weaker team': 'They are weaker, so we attack more', 'full-back stays home': 'They counter, so one full-back stays home', 'somebody watches their best man': 'Somebody watches their best man',
};
