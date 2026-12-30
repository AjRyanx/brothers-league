/** What kind of man a manager wants, in which role he is himself, and who goes well with whom. Only for choosing: nothing here makes anybody better in a match. Plan: Every Position 6 and 8. */
import type { Player, Playstyle, Position } from '@bl/shared';
import { mannerIn, type RoleId, STYLES_OF } from '../match/roles.ts';
import type { PresetId } from './presets.ts';

export type Line = 'keeper' | 'centre' | 'back' | 'middle' | 'between' | 'wide' | 'front';
export const lineOf = (p: Position): Line => (p === 'GK' ? 'keeper' : p === 'CB' ? 'centre' : p === 'DM' || p === 'CM' ? 'middle' : p === 'AM' ? 'between' : p === 'ST' ? 'front' : /B$/.test(p) ? 'back' : 'wide');
type Man = Pick<Player, 'position' | 'style'>;
type Kinds = Partial<Record<Line, Partial<Record<Playstyle, number>>>>;
/** The kinds of man each way of playing asks for, and those it has less use for, -1 to 1 */
const KINDS: Record<PresetId, Kinds> = {
  'possession': {
    keeper: { passer: 1, 'shot-stopper': -0.4 }, centre: { passer: 0.8, carrier: 0.7, stopper: -0.4 }, back: { creator: 1, runner: 0.3, stopper: -0.4 }, middle: { metronome: 1, passer: 0.5, runner: -0.4 },
    between: { creator: 1, sharpshooter: 0.2, runner: -0.3 }, wide: { creator: 1, cutter: 0.6, trickster: 0.4, speedster: -0.5, crosser: -0.5 }, front: { 'link player': 1, sharpshooter: 0.3, powerhouse: -0.4 },
  },
  'counter-attack': {
    keeper: { 'shot-stopper': 0.5, passer: 0.3 }, centre: { passer: 0.6, reader: 0.5 }, back: { runner: 0.7, stopper: 0.4, creator: -0.3 }, middle: { passer: 0.8, carrier: 0.8, metronome: -0.4 },
    between: { runner: 0.8, carrier: 0.7, creator: -0.2 }, wide: { speedster: 1, runner: 0.8, worker: 0.2, creator: -0.5, trickster: -0.4 }, front: { speedster: 1, 'fox in the box': -0.3 },
  },
  'high press': {
    keeper: { commander: 0.8, 'shot-stopper': -0.4 }, centre: { stopper: 0.8, reader: 0.2 }, back: { stopper: 0.5, runner: 0.4 }, middle: { hunter: 1, runner: 0.4, metronome: -0.2 },
    between: { runner: 0.6, creator: -0.3 }, wide: { worker: 1, runner: 0.6, speedster: 0.3, creator: -0.5 }, front: { worker: 1, powerhouse: -0.3 },
  },
  'balanced': {
    keeper: { commander: 0.3, 'shot-stopper': 0.3 }, centre: { reader: 0.5, stopper: 0.3 }, back: { crosser: 0.4, runner: 0.4 }, middle: { hunter: 0.4, passer: 0.4, runner: 0.4 },
    between: { creator: 0.5, sharpshooter: 0.4 }, wide: { crosser: 0.5, cutter: 0.4, trickster: 0.5, worker: 0.2 }, front: { powerhouse: 0.4, 'fox in the box': 0.4 },
  },
  'low block': {
    keeper: { 'shot-stopper': 1, passer: -0.4 }, centre: { reader: 0.6, stopper: 0.5, carrier: -0.4 }, back: { stopper: 1, creator: -0.4 }, middle: { hunter: 0.8, carrier: 0.3, metronome: -0.4 },
    between: { carrier: 0.6, creator: -0.3 }, wide: { worker: 1, speedster: 0.7, trickster: -0.5, cutter: -0.3 }, front: { powerhouse: 1, speedster: 0.6, 'link player': -0.3 },
  },
  'gegenpress': {
    keeper: { commander: 0.8, passer: 0.4, 'shot-stopper': -0.4 }, centre: { stopper: 0.7, carrier: 0.3 }, back: { runner: 0.8, stopper: 0.3 }, middle: { hunter: 0.9, runner: 0.6, metronome: -0.3 },
    between: { runner: 0.8, creator: -0.2 }, wide: { worker: 1, speedster: 0.8, runner: 0.6, cutter: 0.3, creator: -0.3 }, front: { worker: 0.9, speedster: 0.5, powerhouse: -0.4 },
  },
};
/** Does his playstyle mean something where he plays? */
const real = (pos: Position, style?: Playstyle): style is Playstyle => !!style && STYLES_OF[style].some((k) => k.positions.includes(pos));
export const likesKind = (id: PresetId, p: Man): number => (real(p.position, p.style) ? KINDS[id][lineOf(p.position)]?.[p.style] ?? 0 : 0);
/** Is this the role in which he is most himself? */
export const himself = (pos: Position, style: Playstyle | undefined, role: RoleId | undefined): boolean => real(pos, style) && role !== undefined && mannerIn(style, pos).role === role;

/** Two men beside each other. `why` is said about the first of them, with `him` for the second. */
interface Two { a: Line; one: Playstyle; b: Line; other: Playstyle; v: number; why: string }
const two = (a: Line, b: Line, rows: [Playstyle, Playstyle, number, string][]): Two[] => rows.map(([one, other, v, why]) => ({ a, one, b, other, v, why }));
const TWOS: readonly Two[] = [
  ...two('centre', 'centre', [
    ['stopper', 'reader', 1, 'one goes to the man, the other stays behind him'], ['stopper', 'stopper', -1, 'both go to the ball, and nobody stays behind them'], ['carrier', 'reader', 0.6, 'one goes out with the ball, the other stays'], ['passer', 'stopper', 0.5, 'one has the pass, the other wins the duels'], ['carrier', 'carrier', -0.6, 'both go out with the ball'],
  ]),
  ...two('back', 'wide', [
    ['runner', 'cutter', 1, 'the winger comes inside and leaves the wing to the full-back'], ['runner', 'creator', 1, 'the winger comes inside, and has somebody to pass to on the wing'], ['runner', 'trickster', 0.5, 'the winger draws two men, and the full-back runs past them'], ['runner', 'speedster', -0.5, 'both want the same space on the wing'], ['runner', 'crosser', -0.3, 'both stay on the wing'],
    ['crosser', 'cutter', 0.6, 'one comes inside, the other crosses'], ['crosser', 'runner', 0.6, 'one crosses, the other arrives in the box'], ['crosser', 'crosser', -0.5, 'both cross, and nobody comes inside'], ['creator', 'speedster', 0.7, 'one plays it inside, the other runs behind'], ['creator', 'creator', -0.4, 'both come inside, and the wing is empty'],
    ['stopper', 'speedster', 0.5, 'one stays, the other can go'], ['stopper', 'trickster', 0.4, 'one stays, the other can lose the ball'], ['stopper', 'cutter', -0.4, 'the winger comes inside, and nobody uses the wing'],
  ]),
  ...two('middle', 'middle', [
    ['runner', 'metronome', 0.8, 'one goes, the other keeps the ball moving'], ['runner', 'hunter', 0.7, 'one goes, the other wins it back'], ['runner', 'passer', 0.8, 'one runs, the other finds him'], ['runner', 'runner', -0.8, 'both go, and the middle is empty'], ['runner', 'carrier', -0.3, 'both leave the middle'],
    ['carrier', 'hunter', 0.7, 'one goes with the ball, the other wins it back'], ['carrier', 'metronome', 0.4, 'one goes with the ball, the other is there to get it back'], ['carrier', 'carrier', -0.5, 'both want to run with the ball'], ['passer', 'hunter', 0.8, 'one wins it, the other plays it forward'], ['metronome', 'hunter', 0.6, 'one wins it, the other keeps it'],
    ['metronome', 'metronome', -0.5, 'both want it at their feet, and nobody runs'], ['passer', 'passer', -0.4, 'both look for the long pass, and nobody runs'], ['hunter', 'hunter', -0.3, 'they win the ball, and nobody makes something of it'],
  ]),
  ...two('between', 'front', [
    ['runner', 'link player', 1, 'the striker comes short, and the other runs into his space'], ['runner', 'powerhouse', 0.7, 'the striker holds the ball up, and the other runs past him'], ['runner', 'speedster', -0.3, 'both run behind, and nobody gives the pass'], ['creator', 'speedster', 1, 'one has the last pass, the other the run'], ['creator', 'fox in the box', 0.6, 'one has the last pass, the other finishes'],
    ['creator', 'link player', -0.4, 'both come for the ball, and nobody runs behind'], ['sharpshooter', 'powerhouse', 0.5, 'the striker lays it off, and the other shoots'], ['sharpshooter', 'link player', 0.4, 'the striker lays it off, and the other shoots'], ['sharpshooter', 'sharpshooter', -0.4, 'both look for their own shot'], ['carrier', 'speedster', 0.4, 'one draws a defender, the other goes behind'],
  ]),
  ...two('front', 'front', [
    ['link player', 'speedster', 1, 'one comes short, the other goes behind'], ['powerhouse', 'speedster', 0.8, 'one wins the long ball, the other runs onto it'], ['powerhouse', 'fox in the box', 0.7, 'one lays it off, the other finishes'], ['link player', 'fox in the box', 0.6, 'one makes the chance, the other finishes'], ['worker', 'fox in the box', 0.5, 'one does the running, the other waits in the box'],
    ['fox in the box', 'fox in the box', -0.6, 'both wait in the box'], ['link player', 'link player', -0.5, 'both come short, and nobody runs behind'], ['speedster', 'speedster', -0.3, 'both run behind, and nobody keeps the ball'], ['powerhouse', 'powerhouse', -0.4, 'both wait with their back to goal'],
  ]),
  ...two('wide', 'front', [['crosser', 'powerhouse', 0.6, 'one crosses, the other heads'], ['crosser', 'fox in the box', 0.5, 'one crosses, the other finishes'], ['crosser', 'link player', -0.3, 'the striker comes short, and the crosses find nobody'], ['creator', 'speedster', 0.6, 'one has the last pass, the other the run']]),
];
const KEY = new Map(TWOS.flatMap((t) => [[`${t.a}/${t.one}/${t.b}/${t.other}`, t] as const, [`${t.b}/${t.other}/${t.a}/${t.one}`, t] as const]));
/** A full-back plays with the winger on his own side */
const near = (a: Position, b: Position): boolean => { const x = lineOf(a), y = lineOf(b), wing = (x === 'back' && y === 'wide') || (x === 'wide' && y === 'back'); return !wing || a[0] === b[0]; };
/** How well two men go together, -1 to 1, and why. Nothing: they have little to do with each other, or nothing special happens. */
export function together(a: Man, b: Man): { v: number; why: string } | undefined {
  if (!real(a.position, a.style) || !real(b.position, b.style) || !near(a.position, b.position)) return undefined;
  return KEY.get(`${lineOf(a.position)}/${a.style}/${lineOf(b.position)}/${b.style}`);
}
/** An eleven, looked at two by two: how well the men who play beside each other go together */
export function teamwork(men: readonly Man[], slots: readonly Position[]): number {
  let sum = 0;
  for (let i = 1; i < men.length; i++) if (men[i]!.style) for (let j = i + 1; j < men.length; j++) sum += together({ position: slots[i]!, style: men[i]!.style }, { position: slots[j]!, style: men[j]!.style })?.v ?? 0;
  return sum;
}
/** The man in this team with whom he goes best, or worst when nobody suits him */
export function partnerIn<T extends Man & { id: number }>(p: Man & { id: number }, men: readonly T[]): { man: T; v: number; why: string } | undefined {
  let best: { man: T; v: number; why: string } | undefined;
  for (const man of men) if (man.id !== p.id) { const t = together(p, man); if (t && (!best || t.v > best.v)) best = { man, v: t.v, why: t.why }; }
  return best;
}
