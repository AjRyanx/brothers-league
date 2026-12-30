/** What their men do on the pitch, and what to do about it: the opponent report. Plan: Every Position 8. */
import { lineOf, type Line, mannerIn } from '@bl/engine';
import type { Playstyle, Position } from '@bl/shared';

const THEIRS: Record<Line, Partial<Record<Playstyle, string>>> = {
  keeper: { passer: 'starts their attacks with his feet. Close the men in front of him.', commander: 'comes for every cross. Keep them away from him.', 'shot-stopper': 'stays on his line, so crosses can hurt them.' },
  centre: { stopper: 'follows his man anywhere. Pull him out and run behind him.', carrier: 'takes the ball out of defence himself. Behind him is space if you win it.', passer: 'has the long pass forward. Do not give him time.', reader: 'keeps his distance and waits. You will find feet in front of him, but little behind him.' },
  back: { runner: 'runs past his winger all the time. Behind him is space.', crosser: 'crosses early, from deep. Get out to him.', creator: 'plays it inside and comes for it again. Stay close to him.', stopper: 'gets tight on your winger, and sometimes goes in too soon.' },
  middle: { runner: 'bursts out of midfield. Somebody has to go with him.', carrier: 'runs through midfield with the ball. Meet him early.', passer: 'has the pass between your lines. Do not give him time.', metronome: 'is always free for the ball. Close him down and they lose their rhythm.', hunter: 'reads passes through the middle. Go round him.' },
  between: { creator: 'turns between your lines and plays the last pass. Do not let him turn.', runner: 'gives it back and is on his way behind you. Go with him.', carrier: 'turns and runs at your defence. Do not let him turn.', sharpshooter: 'shoots from outside your box. Close him down.' },
  wide: {
    speedster: 'knocks it past his man and runs. Leave no space behind.', trickster: 'stops his man, then goes past him. Two men on him help.', crosser: 'needs half a metre to cross. Get close to him.', cutter: 'comes inside to shoot. Push him outside.',
    creator: 'looks for the last pass. Watch the runs around him.', runner: 'is hard to see until he is behind you.', worker: 'hunts your full-back and gives him no time.',
  },
  front: { 'fox in the box': 'needs one touch in the box. Never leave him alone there.', powerhouse: 'holds the ball with his back to goal. Win the second ball.', speedster: 'waits on your last man and runs. Do not stand too high.', 'link player': 'comes short and finds the others. Somebody has to go with him.', sharpshooter: 'needs half a metre to shoot. Stay close.', worker: 'closes your defenders down. Play it early.' },
};
const SIDE = (p: Position): string => (p[0] === 'L' ? 'left ' : p[0] === 'R' ? 'right ' : '');
const NAME: Record<Line, (p: Position) => string> = { keeper: () => 'goalkeeper', centre: () => 'centre-back', back: (p) => `${SIDE(p)}back`, middle: () => 'midfielder', between: () => 'attacking midfielder', wide: (p) => `${SIDE(p)}winger`, front: () => 'striker' };
export interface Him { name: string; style?: Playstyle; at: Position; level: number }
/** What you will notice most about the men they are likely to play: at most two sentences about two different parts of the team */
export function aboutThem(men: readonly Him[]): string[] {
  const out: string[] = [], used = new Set<Line>(), backs = men.filter((m) => m.at === 'CB');
  if (backs.length === 2 && backs.every((m) => m.style === 'stopper')) { out.push('Their two centre-backs both go to the ball. Run behind them.'); used.add('centre'); }
  for (const m of [...men].sort((a, b) => b.level - a.level)) {
    const line = lineOf(m.at), says = m.style && mannerIn(m.style, m.at).positions.includes(m.at) ? THEIRS[line][m.style] : undefined;
    if (!says || used.has(line) || out.length >= 2) continue;
    used.add(line); out.push(`Their ${NAME[line](m.at)} ${m.name} ${says}`);
  }
  return out;
}
