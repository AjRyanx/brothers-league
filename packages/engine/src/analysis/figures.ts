/** What a man's numbers say: his figures per 90 minutes, how he ranks among men in his position, and how far to believe it. All of it comes from the sums in `numbers.ts`, nothing from what a man really is. Plan: Moneyball (v1), sections 5 and 6. */
import type { Position } from '@bl/shared';
import { COUNTED, type Counted } from './numbers.ts';

/** Men who do the same work are compared with each other */
export const WORK = ['GK', 'CB', 'FB', 'DM', 'CM', 'AM', 'WG', 'ST'] as const;
export type Work = (typeof WORK)[number];
export const workOf = (p: Position): Work => (/^[LR]W?B$/.test(p) ? 'FB' : /^[LR][WM]$/.test(p) ? 'WG' : (p as Work));

type How = /** per 90 minutes. `less`: that one is taken away */ { per: Counted; less?: Counted } | /** in percent. Nothing is said with fewer than `least` tries. */ { share: Counted; of: Counted; least: number } | /** in percentage points, against what was expected */ { over: Counted; than: Counted; of: Counted; least: number } | /** says something about his club, not about him */ { club: true };
export interface FigureKind { id: string; name: string; /** what it is, in one sentence */ says: string; page: Page; how: How; /** fewer is better */ low?: true; /** digits after the point */ digits: number }
export const PAGES = ['Overall', 'Passing', 'Creating', 'Dribbling', 'Shooting', 'Defending', 'Goalkeeping'] as const;
/** `His club` is no page of his own numbers: it is only for looking for men */
export type Page = (typeof PAGES)[number] | 'His club';
const kind = (id: string, name: string, page: Page, how: How, digits: number, says: string, low?: true): FigureKind => ({ id, name, says, page, how, digits, ...(low && { low }) });
export const FIGURES = [
  kind('forwards', 'Moved us forward', 'Overall', { per: 'gain', less: 'cost' }, 2, 'How much everything he did raised or lowered his team’s chance of a goal, in goals.'),
  kind('metres', 'Distance', 'Overall', { per: 'metres' }, 1, 'Kilometres he covered.'),
  kind('passes', 'Passes', 'Passing', { per: 'passes' }, 0, 'Passes and crosses he played.'),
  kind('arrived', 'Passes that arrive', 'Passing', { share: 'passes_ok', of: 'passes', least: 20 }, 0, 'Easy passes count as much as hard ones here.'),
  kind('harder', 'Better than usual', 'Passing', { over: 'rated_ok', than: 'expected', of: 'rated', least: 20 }, 1, 'Passes that arrived, against what an ordinary man would manage with the same passes. In percentage points.'),
  kind('ahead', 'Forward passes', 'Passing', { per: 'forward' }, 1, 'Passes that arrived at least 10 metres nearer to the other goal.'),
  kind('box', 'Passes into the box', 'Passing', { per: 'into_box' }, 1, 'Passes that arrived in the penalty area, from outside it.'),
  kind('lost', 'Balls lost', 'Passing', { per: 'lost' }, 1, 'Passes that did not arrive, and duels he lost with the ball.', true),
  kind('chances', 'Chances made', 'Creating', { per: 'chances' }, 1, 'His passes that led to a shot.'),
  kind('xa', 'Chance quality', 'Creating', { per: 'xa' }, 2, 'Goals an ordinary finisher would score from them.'),
  kind('assists', 'Assists', 'Creating', { per: 'assists' }, 2, 'Goals he set up. They need a teammate who scores.'),
  kind('part', 'Part in attacks', 'Creating', { per: 'moves_xg' }, 2, 'Goals to expect from all moves he had a part in.'),
  kind('crosses', 'Crosses', 'Creating', { per: 'crosses' }, 1, 'High and low crosses.'),
  kind('crossed', 'Crosses that arrive', 'Creating', { share: 'crosses_ok', of: 'crosses', least: 10 }, 0, 'Crosses that reached a teammate.'),
  kind('past', 'Past his man', 'Dribbling', { per: 'past' }, 1, 'Times he went past an opponent.'),
  kind('duel', 'Dribbles won', 'Dribbling', { share: 'past', of: 'duels', least: 10 }, 0, 'How often it worked when he tried.'),
  kind('fouled', 'Fouls won', 'Dribbling', { per: 'fouled' }, 1, 'Times he was brought down.'),
  kind('shots', 'Shots', 'Shooting', { per: 'shots' }, 1, 'All his shots, penalties too.'),
  kind('target', 'Shots on target', 'Shooting', { share: 'on_target', of: 'shots', least: 8 }, 0, 'Shots that went in or had to be saved.'),
  kind('xg', 'Shot quality', 'Shooting', { per: 'xg' }, 2, 'Goals an ordinary finisher would score with his shots.'),
  kind('goals', 'Goals', 'Shooting', { per: 'goals' }, 2, 'Goals he scored.'),
  kind('finish', 'Goals above expected', 'Shooting', { per: 'goals', less: 'xg' }, 2, 'Goals he scored on top of what his chances were worth.'),
  kind('tackles', 'Tackles won', 'Defending', { per: 'tackles_won' }, 1, 'Times he took the ball off somebody.'),
  kind('tackled', 'Share of tackles won', 'Defending', { share: 'tackles_won', of: 'tackles', least: 10 }, 0, 'How often it worked when he went in.'),
  kind('cut', 'Passes cut out', 'Defending', { per: 'cut_out' }, 1, 'Passes of the other team that he took.'),
  kind('high', 'Balls won high up', 'Defending', { per: 'won_high' }, 1, 'Tackles and passes cut out in the last 40 metres before their goal.'),
  kind('clears', 'Clearances', 'Defending', { per: 'clears' }, 1, 'Balls he sent away from danger.'),
  kind('heads', 'Headed clearances', 'Defending', { per: 'headed' }, 1, 'The ones with his head.'),
  kind('beaten', 'Men past him', 'Defending', { per: 'passed_by' }, 1, 'Times an opponent dribbled past him.', true),
  kind('fouls', 'Fouls', 'Defending', { per: 'fouls' }, 1, 'Fouls the referee gave against him.', true),
  kind('kept', 'Goals kept out', 'Goalkeeping', { per: 'faced_xg', less: 'faced' }, 2, 'Goals he prevented, against the usual keeper of the division facing the same shots.'),
  kind('saved', 'Shots saved', 'Goalkeeping', { share: 'saves', of: 'faced', least: 10 }, 0, 'Easy shots count as much as hard ones here.'),
  kind('faced', 'Shots to save', 'Goalkeeping', { per: 'faced' }, 1, 'Shots on his goal. That is the work of the men in front of him.', true),
  kind('claims', 'Crosses taken', 'Goalkeeping', { per: 'claims' }, 1, 'Crosses he caught or punched away.'),
  kind('dropped', 'Crosses missed', 'Goalkeeping', { per: 'claims_bad' }, 2, 'Crosses he came out for and dropped or missed.', true),
  kind('sweeps', 'Out of his goal', 'Goalkeeping', { per: 'sweeps' }, 1, 'Balls behind the defence he came out to clear.'),
  kind('team', 'His club', 'His club', { club: true }, 0, 'How big the name of his club is, as a place in the division. Not his own work, but good men play for big clubs.', true),
] as const satisfies readonly FigureKind[];
export type FigureId = string;
/** What is shown first for each kind of work */
export const KEY: Record<Work, readonly FigureId[]> = {
  GK: ['kept', 'saved', 'claims', 'dropped', 'sweeps', 'arrived'],
  CB: ['tackled', 'cut', 'clears', 'beaten', 'ahead', 'harder'],
  FB: ['tackled', 'beaten', 'cut', 'ahead', 'chances', 'forwards'],
  DM: ['tackles', 'cut', 'ahead', 'harder', 'lost', 'forwards'],
  CM: ['ahead', 'harder', 'chances', 'past', 'tackles', 'forwards'],
  AM: ['chances', 'xa', 'box', 'past', 'shots', 'xg'],
  WG: ['past', 'chances', 'xa', 'box', 'shots', 'xg'],
  ST: ['shots', 'xg', 'goals', 'finish', 'past', 'chances'],
};
/** What makes no sense for a keeper, and for everybody else */
export const fits = (f: FigureKind, w: Work): boolean => (w === 'GK' ? ['Goalkeeping', 'Passing', 'Overall', 'His club'].includes(f.page) && !['box', 'lost', 'harder'].includes(f.id) : f.page !== 'Goalkeeping');

/** What one man did in one match, or in a season when no matches are kept */
export interface Sums extends Record<Counted, number> { id: number; club: number; against?: number; round?: number; position: Position; matches: number }
/** Takes away what a man owes to his team or his opponents. It does not find better men: a good team is itself a sign of a good man, and measured over 480 matches the figures say less about quality with `team` than without. */
export interface Fair { /** as if everybody had the same team */ team?: boolean; /** and the same opponents */ rivals?: boolean }
export interface FigureOf { id: FigureId; value: number; /** 1 is best. None: he or the figure has too little behind it. */ rank?: number; /** men who were ranked */ of: number; /** share of them who are not better, 0 to 1 */ above?: number; trust: Trust }
export interface Standing { work: Work; minutes: number; matches: number; /** minutes a man needs to be ranked */ least: number; /** goals the keepers of the division let in for each expected goal of the shots on target. Only shots on target reach a keeper, so it is well above 1. */ beats: number; figures: FigureOf[] }
export type Trust = 'good' | 'some' | 'little';

/** How many full matches a figure needs before one half of them says about the same as the other half (0.7 of 1), 99 for more than three seasons. Measured over 480 matches of 29 December 2026. */
export const ENOUGH: Record<Work, Partial<Record<FigureId, number>>> = {
  GK: { forwards: 9, metres: 2, passes: 8, arrived: 4, ahead: 6, kept: 33, saved: 37, faced: 11, claims: 3, dropped: 16, sweeps: 5 },
  CB: { forwards: 29, metres: 2, passes: 2, arrived: 7, harder: 29, ahead: 3, box: 70, lost: 6, chances: 37, xa: 42, assists: 99, part: 18, crosses: 99, past: 18, fouled: 85, shots: 20, xg: 42, goals: 43, finish: 70, tackles: 6, tackled: 27, cut: 11, high: 50, clears: 4, heads: 53, beaten: 21, fouls: 24 },
  FB: { forwards: 22, metres: 2, passes: 2, arrived: 8, harder: 17, ahead: 4, box: 7, lost: 2, chances: 5, xa: 14, assists: 39, part: 13, crosses: 3, crossed: 99, past: 5, duel: 25, fouled: 18, shots: 13, xg: 59, goals: 20, finish: 42, tackles: 4, tackled: 26, cut: 29, high: 8, clears: 4, heads: 15, beaten: 13, fouls: 8 },
  DM: { forwards: 7, metres: 2, passes: 2, arrived: 3, harder: 14, ahead: 4, box: 13, lost: 2, chances: 10, xa: 17, assists: 17, part: 10, crosses: 26, past: 4, fouled: 27, shots: 3, xg: 5, goals: 15, finish: 99, tackles: 4, tackled: 55, cut: 52, high: 10, clears: 4, heads: 12, beaten: 9, fouls: 25 },
  CM: { forwards: 6, metres: 2, passes: 2, arrived: 2, harder: 29, ahead: 2, box: 27, lost: 5, chances: 13, xa: 48, assists: 37, part: 33, crosses: 7, past: 5, duel: 99, fouled: 76, shots: 4, target: 99, xg: 13, goals: 36, finish: 54, tackles: 6, tackled: 73, cut: 8, high: 16, clears: 11, heads: 23, beaten: 5, fouls: 18 },
  AM: { forwards: 8, metres: 2, passes: 2, arrived: 8, harder: 12, ahead: 4, box: 11, lost: 5, chances: 5, xa: 25, assists: 34, part: 99, crosses: 4, past: 4, duel: 31, fouled: 79, shots: 5, target: 99, xg: 28, goals: 47, finish: 95, tackles: 2, tackled: 26, cut: 10, high: 10, clears: 12, heads: 41, beaten: 10, fouls: 9 },
  WG: { forwards: 29, metres: 2, passes: 2, arrived: 7, harder: 20, ahead: 3, box: 16, lost: 5, chances: 14, xa: 32, assists: 99, part: 46, crosses: 3, crossed: 99, past: 4, duel: 12, fouled: 50, shots: 2, target: 99, xg: 18, goals: 43, finish: 99, tackles: 6, tackled: 23, cut: 16, high: 17, clears: 11, heads: 36, beaten: 6, fouls: 20 },
  ST: { forwards: 30, metres: 2, passes: 2, arrived: 9, harder: 25, ahead: 2, box: 24, lost: 2, chances: 5, xa: 23, assists: 93, part: 99, crosses: 6, past: 2, duel: 14, fouled: 5, shots: 29, target: 94, xg: 99, goals: 99, finish: 99, tackles: 9, tackled: 99, cut: 19, high: 10, clears: 5, heads: 15, beaten: 13, fouls: 20 },
};
export function trustOf(work: Work, id: FigureId, minutes: number): Trust {
  const need = id === 'team' ? 0 : ENOUGH[work][id] ?? 60, has = minutes / 90;
  return has >= need ? 'good' : has >= need / 2.5 ? 'some' : 'little';
}

type Sum = Record<Counted, number>;
const none = (): Sum => Object.fromEntries(COUNTED.map((k) => [k, 0])) as Sum;
const add = (a: Sum, b: Sum): Sum => { for (const k of COUNTED) a[k] += b[k]; return a; };
/** matches every club is thought to have played like the average, so that one odd match does not decide */
const CALM = 4, bound = (v: number) => Math.min(1.8, Math.max(0.55, v));

interface Man { work: Work; sum: Sum; matches: number; club: number; rows: Sums[] }
/** All men of a division and what they did there in the work they did most. `rows`: every man in every match, or only sums. */
export function menOf(rows: readonly Sums[]): Map<number, Man> {
  const men = new Map<number, Map<Work, Man>>();
  for (const r of rows) {
    const work = workOf(r.position), his = men.get(r.id) ?? men.set(r.id, new Map()).get(r.id)!, m = his.get(work) ?? his.set(work, { work, sum: none(), matches: 0, club: r.club, rows: [] }).get(work)!;
    add(m.sum, r); m.matches += r.matches; m.rows.push(r); m.club = r.club;
  }
  return new Map([...men].map(([id, his]) => [id, [...his.values()].sort((a, b) => b.sum.minutes - a.sum.minutes)[0]!]));
}
/** How much more of everything a man had because of his team and his opponents: 1 is the average */
function context(rows: readonly Sums[], men: ReadonlyMap<number, Man>): (m: Man, k: Counted, fair: Fair) => number {
  // what each club did, and what it let others do, a match
  const did = new Map<number, Sum>(), let_ = new Map<number, Sum>(), games = new Map<number, Set<number>>(), all = none(), group = new Map<Work, Sum>();
  for (const r of rows) { add(did.get(r.club) ?? did.set(r.club, none()).get(r.club)!, r); add(let_.get(r.against!) ?? let_.set(r.against!, none()).get(r.against!)!, r); add(all, r); (games.get(r.club) ?? games.set(r.club, new Set()).get(r.club)!).add(r.round!); }
  for (const m of men.values()) add(group.get(m.work) ?? group.set(m.work, none()).get(m.work)!, m.sum);
  const total = [...games.values()].reduce((a, g) => a + g.size, 0);
  return (m, k, fair) => {
    const usual = all[k] / total; if (!usual) return 1;
    const calm = (sum: number, n: number) => bound((sum + CALM * usual) / ((n + CALM) * usual)), g = group.get(m.work)!;
    let minutes = 0, had = 0;
    for (const r of m.rows) {
      let f = 1;
      // his team without him: an ordinary man of his kind stands in, or he would be marked down for his own work
      if (fair.team) { const his = m.rows.reduce((a, q) => (q.club === r.club ? a + q[k] : a), 0), mins = m.rows.reduce((a, q) => (q.club === r.club ? a + q.minutes : a), 0); f *= calm(did.get(r.club)![k] - his + (g[k] / g.minutes) * mins, games.get(r.club)!.size); }
      if (fair.rivals) f *= calm(let_.get(r.against!)![k], games.get(r.against!)?.size ?? 1);
      minutes += r.minutes; had += r.minutes * f;
    }
    return minutes ? had / minutes : 1;
  };
}
function valueOf(f: FigureKind, m: Man, weigh: (k: Counted) => number, beats: number, places: ReadonlyMap<number, number>): number | undefined {
  const s = m.sum, h = f.how, by = (k: Counted) => (k === 'metres' ? 1000 : 1);
  if ('club' in h) return places.get(m.club);
  if ('share' in h) return s[h.of] >= h.least ? (100 * s[h.share]) / s[h.of] : undefined;
  if ('over' in h) return s[h.of] >= h.least ? (100 * (s[h.over] - s[h.than])) / s[h.of] : undefined;
  if (!s.minutes) return undefined;
  if (f.id === 'kept') return ((s.faced_xg * beats - (s.faced - s.saves)) / s.minutes) * 90;
  // a difference against what was to be expected needs no weighing: a better team also raises what is expected
  if (h.less) return ((s[h.per] - s[h.less]) / s.minutes) * 90;
  return ((s[h.per] / s.minutes) * 90) / by(h.per) / (h.per === 'metres' ? 1 : weigh(h.per));
}
/** The place of every club in these rows by its name, 1 is the biggest */
const placesBy = (rows: readonly Sums[], names: ReadonlyMap<number, number>): Map<number, number> => new Map([...new Set(rows.map((r) => r.club))].sort((a, b) => (names.get(b) ?? 0) - (names.get(a) ?? 0) || a - b).map((c, i) => [c, i + 1]));
/** What the numbers of men say, among the men of their division who do the same work. `rows` are all men of that division. The others are worked out once, so asking for everybody is cheap. `names`: how big each club is (`reputation`), for the figure `team`. */
export function ranking(rows: readonly Sums[], fair: Fair = {}, names?: ReadonlyMap<number, number>): { men: ReadonlyMap<number, Work>; of: (id: number) => Standing | undefined } {
  const men = menOf(rows), rounds = Math.max(...[...men.values()].map((m) => m.matches)), least = Math.max(60, rounds * 30), kept = rows[0]?.against !== undefined, weigh = kept && (fair.team || fair.rivals) ? context(rows, men) : undefined;
  const expected = rows.reduce((a, r) => a + r.faced_xg, 0), beats = expected ? rows.reduce((a, r) => a + r.faced - r.saves, 0) / expected : 1;
  const tidy = (v: number) => Math.round(v * 1000) / 1000, of = (f: FigureKind, m: Man) => valueOf(f, m, (k) => weigh?.(m, k, fair) ?? 1, beats, places), places = names ? placesBy(rows, names) : new Map<number, number>(), pools = new Map<string, number[]>();
  /** what everybody who is ranked in this figure has, the smallest first */
  const pool = (f: FigureKind, w: Work): number[] => { const key = `${w}/${f.id}`, had = pools.get(key); if (had) return had; const all = [...men.values()].filter((m) => m.work === w && m.sum.minutes >= least).flatMap((m) => { const v = of(f, m); return v === undefined ? [] : [tidy(v)]; }).sort((a, b) => a - b); pools.set(key, all); return all; };
  /** how many are smaller, or smaller or equal */
  const under = (all: readonly number[], v: number, same: boolean): number => { let lo = 0, hi = all.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (same ? all[mid]! <= v : all[mid]! < v) lo = mid + 1; else hi = mid; } return lo; };
  return { men: new Map([...men].map(([id, m]) => [id, m.work])), of: (id) => {
    const him = men.get(id); if (!him || !him.sum.minutes) return undefined;
    return {
      work: him.work, minutes: him.sum.minutes, matches: him.matches, least, beats,
      figures: FIGURES.filter((f) => fits(f, him.work)).flatMap((f): FigureOf[] => {
        const value = of(f, him); if (value === undefined) return [];
        const all = pool(f, him.work), mine = tidy(value), low = 'low' in f && f.low, better = low ? under(all, mine, false) : all.length - under(all, mine, true), ranked = him.sum.minutes >= least && all.length > 1;
        return [{ id: f.id, value: mine, of: all.length, ...(ranked && { rank: better + 1, above: (all.length - better - 1) / (all.length - 1) }), trust: trustOf(him.work, f.id, him.sum.minutes) }];
      }),
    };
  } };
}
/** The same for one man */
export const standingOf = (rows: readonly Sums[], id: number, fair: Fair = {}, names?: ReadonlyMap<number, number>): Standing | undefined => ranking(rows, fair, names).of(id);
/** A figure in a single match, as it happened: 3, or 3 of 5 */
export function inMatch(f: FigureKind, s: Record<Counted, number>, beats = 1): string {
  const h = f.how; if ('club' in h) return '–';
  const signed = (v: number) => `${v > 0 ? '+' : ''}${v.toFixed(f.digits)}`;
  if ('share' in h) return s[h.of] ? `${s[h.share]} of ${s[h.of]}` : '–';
  if ('over' in h) return s[h.of] ? signed((100 * (s[h.over] - s[h.than])) / s[h.of]) : '–';
  if (f.id === 'kept') return signed(s.faced_xg * beats - (s.faced - s.saves));
  if (h.less) return signed(s[h.per] - s[h.less]);
  return h.per === 'metres' ? (s.metres / 1000).toFixed(1) : ['xg', 'xa', 'moves_xg'].includes(h.per) ? s[h.per].toFixed(2) : String(s[h.per]);
}
/** As it is written: 82%, +3.1, 0.45 */
export function written(f: FigureKind, v: number): string {
  if ('club' in f.how) return `Place ${v}`;
  const plus = 'over' in f.how || ('per' in f.how && f.how.less !== undefined), t = v.toFixed(f.digits), zero = Number(t) === 0;
  return `${plus && !zero && v > 0 ? '+' : ''}${zero ? t.replace('-', '') : t}${'share' in f.how ? '%' : f.id === 'metres' ? ' km' : ''}`;
}
