/** One sentence about a man in a role: the first half is the role you give him, the second is himself. And who goes well with him. Plan: Every Position 8. */
import { lineOf, together } from '@bl/engine';
import type { Playstyle, Position } from '@bl/shared';
import type { RoleId } from './types.ts';
import { styleSays } from './words.ts';

/** Where a role puts him with the ball. The rest is up to the man. */
const PLACE: Partial<Record<RoleId, string>> = {
  goalkeeper: 'stays near his goal', 'sweeper keeper': 'stands far in front of his goal', 'central defender': 'holds the middle at the back', 'ball-playing defender': 'starts your attacks from the back',
  'full-back': 'supports his winger', 'wing-back': 'starts high and wide', 'inverted full-back': 'comes into midfield',
  anchor: 'sits in front of the defence', 'ball-winner': 'goes to the ball first', 'deep playmaker': 'drops to collect the ball', 'box-to-box': 'goes from one box to the other', 'central midfielder': 'holds the middle', 'advanced playmaker': 'plays high in midfield', 'attacking midfielder': 'goes past the striker',
  winger: 'stays out wide', 'inside forward': 'plays inside, near the goal', 'wide playmaker': 'comes inside and drops', 'target forward': 'stays up and waits for the ball', poacher: 'stays close to the goal', 'complete forward': 'moves across the front', 'pressing forward': 'closes their defenders down', 'deep-lying forward': 'drops off the front',
};
const an = (w: string) => (/^[aeiou]/.test(w) ? 'an' : 'a');
export const inRole = (role: RoleId): string => `As ${an(role)} ${role} he ${PLACE[role] ?? 'plays where you put him'}.`;
/** the notes about a playstyle leave out who it is about */
const whole = (s: string): string => { const [w = ''] = s.split(' '); return w === 'Always' || w === 'Tight' || w === 'Seldom' ? `He is ${s[0]!.toLowerCase()}${s.slice(1)}` : w.endsWith('s') ? `He ${s[0]!.toLowerCase()}${s.slice(1)}` : s; };
/** The man beside him, by whom he is judged: the winger in front of a full-back, or the other centre-back */
export interface Beside { name: string; role?: RoleId }
export function himself(style: Playstyle | undefined, pos: Position, beside?: Beside): string {
  if (!style) return 'He has no playstyle of his own, so he does what the role asks.';
  if (beside && style === 'runner' && lineOf(pos) === 'back') return beside.role === 'inside forward' || beside.role === 'wide playmaker' ? `He waits for ${beside.name} to come inside, then runs past him.` : `He waits until ${beside.name} has drawn a man, then runs past them both.`;
  if (beside && style === 'stopper' && pos === 'CB') return `He is tight on his man, also when he comes short. ${beside.name} has to stay behind him.`;
  return whole(styleSays(style, pos));
}
export interface Mate { id: number; name: string; position: Position; style?: Playstyle; role?: RoleId }
/** Who plays beside him in this team */
export const besideOf = (id: number, pos: Position, men: readonly Mate[]): Beside | undefined => men.find((m) => m.id !== id && (lineOf(pos) === 'back' ? lineOf(m.position) === 'wide' && m.position[0] === pos[0] : pos === 'CB' && m.position === 'CB'));
/** The man with whom he goes best, or worst when nobody suits him */
export function pairOf(id: number, pos: Position, style: Playstyle | undefined, men: readonly Mate[]): { name: string; good: boolean; why: string } | undefined {
  const all = men.flatMap((m) => { const t = m.id === id ? undefined : together({ position: pos, style }, m); return t ? [{ name: m.name, v: t.v, why: t.why }] : []; }).sort((a, b) => b.v - a.v), best = all[0];
  return best && { name: best.name, good: best.v > 0, why: best.why };
}
export const pairSays = (p: { name: string; good: boolean; why: string }): string => `${p.good ? 'Goes well with' : 'Does not go well with'} ${p.name}: ${p.why}.`;
