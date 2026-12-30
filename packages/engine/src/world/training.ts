/** What the coaches do with the men between matches: one focus each, three men they work with specially, and what comes of it in July. Pure. Growth stays in the summer (`aged` in turn.ts); this decides how much of it there is and where it goes. Plan: Staff (v1), section 9. */
import { type Attribute, createRng, type Player, type Unit, UNIT_OF } from '@bl/shared';
import type { PresetId } from '../tactics/presets.ts';
import type { StaffJob } from './people.ts';
import { INJURIES } from './season.ts';

/** Whoever trains men. Every man belongs to one of them. */
export const TRAINERS = ['attack', 'defence', 'keepers', 'youth'] as const;
export type Trainer = (typeof TRAINERS)[number];
export const isTrainer = (job: StaffJob): job is Trainer => (TRAINERS as readonly string[]).includes(job);
export const TRAINING = {
  /** up to this age a man belongs to the youth coach */ young: 21, /** men a coach works with specially, those who learn a habit among them */ men: 3,
  /** how much more a man grows with the best coach than with the worst, as a share of what is usual */ coach: 0.5, /** and with a coach's special time */ special: 0.25,
  /** what is in the focus grows this much more. The rest grows less, so that he is no better all round for it. */ focus: 0.8,
  /** from 30 on: what a coach, his special time and the focus take off the decline */ keeps: { coach: 0.2, special: 0.15, focus: 0.2 },
  /** points between the youngsters a very good and a very poor youth coach brings up */ youth: 5,
  /** the longest and the shortest an injury lasts with the worst and the best physio, as a share of what is usual */ physio: 0.5,
  /** in January: points of growth that count as better or worse, and how far a coach is off, from the best to the worst */ step: 0.8, off: [0.25, 1.9] as const,
  /** back from an injury one match early: how often it goes wrong, how often the physio sees it, from the worst to the best, and the share of the injury he then has again */ early: { from: 3, wrong: 0.4, sees: [0.5, 0.95] as const, again: 0.6 },
};
/** Everything alike, or one thing more than the rest */
export type Focus = 'all' | 'finishing' | 'creating' | 'dribbling' | 'holding' | 'pressing' | 'tackling' | 'line' | 'heading' | 'building' | 'reflexes' | 'crosses' | 'comingOut' | 'passing' | 'body' | 'ball';
export const FOCUS: Record<Focus, { name: string; on: readonly Attribute[] }> = {
  all: { name: 'A bit of everything', on: [] },
  finishing: { name: 'Finishing', on: ['finishing', 'shooting', 'composure'] }, creating: { name: 'Creating chances', on: ['passing', 'vision', 'crossing'] }, dribbling: { name: 'Getting past a man', on: ['dribbling', 'acceleration', 'pace'] }, holding: { name: 'Holding the ball', on: ['firstTouch', 'strength', 'composure'] },
  pressing: { name: 'Pressing', on: ['workRate', 'stamina', 'aggression'] },
  tackling: { name: 'Tackling', on: ['tackling', 'strength', 'aggression'] }, line: { name: 'Holding the line', on: ['positioning', 'composure', 'acceleration'] }, heading: { name: 'Heading', on: ['heading', 'jumping', 'strength'] }, building: { name: 'Playing out from the back', on: ['passing', 'firstTouch', 'vision'] },
  reflexes: { name: 'Reflexes', on: ['reflexes', 'handling'] }, crosses: { name: 'Crosses', on: ['aerial', 'jumping', 'handling'] }, comingOut: { name: 'Coming out', on: ['positioning', 'acceleration', 'composure'] }, passing: { name: 'Passing', on: ['distribution', 'passing', 'vision'] },
  body: { name: 'Body', on: ['strength', 'stamina', 'pace', 'acceleration', 'jumping'] }, ball: { name: 'Work with the ball', on: ['passing', 'firstTouch', 'dribbling', 'handling'] },
};
export const FOCUSES: Record<Trainer, readonly Focus[]> = {
  attack: ['all', 'finishing', 'creating', 'dribbling', 'holding', 'pressing'], defence: ['all', 'tackling', 'line', 'heading', 'building', 'pressing'], keepers: ['all', 'reflexes', 'crosses', 'comingOut', 'passing'], youth: ['all', 'body', 'ball'],
};
const SUITS: Record<PresetId, Record<Trainer, Focus>> = {
  balanced: { attack: 'finishing', defence: 'line', keepers: 'reflexes', youth: 'all' }, possession: { attack: 'creating', defence: 'building', keepers: 'passing', youth: 'ball' }, 'counter-attack': { attack: 'dribbling', defence: 'tackling', keepers: 'passing', youth: 'body' },
  'high press': { attack: 'pressing', defence: 'line', keepers: 'comingOut', youth: 'body' }, gegenpress: { attack: 'pressing', defence: 'pressing', keepers: 'comingOut', youth: 'body' }, 'low block': { attack: 'holding', defence: 'heading', keepers: 'crosses', youth: 'body' },
};
/** What a coach would work on for a team that plays like this */
export const focusFor = (style: PresetId, job: Trainer): Focus => SUITS[style]?.[job] ?? 'all';
/** Whose man he is. The midfield is shared: those who mostly defend belong to the defending coach. */
export const trainerOf = (p: Pick<Player, 'position'>, age: number): Trainer => (age <= TRAINING.young ? 'youth' : ((u) => (u === 'Keeper' ? 'keepers' : u === 'Defence' || p.position === 'DM' ? 'defence' : 'attack'))(UNIT_OF[p.position]));

/** What a club that a person runs does with its men. `teaches` and `youth`: how good its coaches are, 0 to 1. */
export interface Trained { teaches: Record<Unit, number>; youth: number; focus: Partial<Record<Trainer, Focus>>; special: ReadonlySet<number>; /** the level of its academy */ academy?: number }
/** The same for one man */
export interface Attention { /** 0 to 1, 0.5 is usual */ quality: number; special: boolean; /** by attribute: 0 to 1, how much of the focus is on it */ focus: ReadonlyMap<Attribute, number> }
export function trainingFor(t: Trained, p: Player, age: number): Attention {
  const u = UNIT_OF[p.position], young = age <= TRAINING.young, by: Trainer[] = [...(u === 'Midfield' ? (['attack', 'defence'] as const) : [u === 'Keeper' ? 'keepers' as const : u === 'Defence' ? 'defence' as const : 'attack' as const])], focus = new Map<Attribute, number>();
  const put = (job: Trainer, w: number) => { for (const k of FOCUS[t.focus[job] ?? 'all'].on) focus.set(k, (focus.get(k) ?? 0) + w); };
  for (const job of by) put(job, (young ? 0.5 : 1) / by.length);
  if (young) put('youth', 0.5);
  return { quality: young ? (t.teaches[u] + t.youth) / 2 : t.teaches[u], special: t.special.has(p.id), focus };
}
/** How much more or less than usual he grows, and declines */
export const pushOf = (c: Attention): { grows: number; loses: number } => ({ grows: (1 + (c.quality - 0.5) * TRAINING.coach) * (c.special ? 1 + TRAINING.special : 1), loses: (1 - (c.quality - 0.5) * TRAINING.keeps.coach) * (c.special ? 1 - TRAINING.keeps.special : 1) });

/** How many matches an injury lasts with this physio. An ordinary one changes nothing. */
export function healing(length: number, quality: number, roll: number): number { const v = length * (1 + (0.5 - quality) * TRAINING.physio), low = Math.floor(v); return Math.max(1, low + (roll < v - low ? 1 : 0)); }
/** What the same injury usually costs */
export const usualOut = (name: string | undefined): number => INJURIES.find(([n]) => n === name)?.[1] ?? 1;
/** A man who could be back one match early. `wrong` is the truth and must stay on the server; `waits` is what the physio advises. */
export function earlyBack(key: string, quality: number): { wrong: boolean; waits: boolean } { const rng = createRng(`early/${key}`), { wrong: share, sees } = TRAINING.early, wrong = rng.next() < share, right = rng.next() < sees[0] + (sees[1] - sees[0]) * quality; return { wrong, waits: right ? wrong : !wrong }; }

/** Better, much the same, or worse */
export type Course3 = -1 | 0 | 1;
export const courseOf = (change: number): Course3 => (change >= TRAINING.step ? 1 : change <= -TRAINING.step ? -1 : 0);
/** What a coach says in January about what will become of a man in July. `change` is what really would, so a good one is mostly right. */
export const foretold = (key: string, change: number, quality: number): Course3 => courseOf(change + createRng(`january/${key}`).normal(0, TRAINING.off[1] + (TRAINING.off[0] - TRAINING.off[1]) * quality));
