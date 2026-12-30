/** The teams change ends at half-time. The match is worked out with each team going the same way all through, so in the second half the picture is turned half round on its way to the screens: a left winger stays on the left of the way he attacks. */
import { FRAME } from './protocol.ts';

/** the pitch in centimetres, as frames count it */
const LONG = 10500, WIDE = 6800, /** half a turn in hundredths of a radian */ HALF = Math.PI * 100;

export function turned(f: Int16Array): Int16Array {
  const o = f.slice(), spot = (at: number) => { o[at] = LONG - f[at]!; o[at + 1] = WIDE - f[at + 1]!; };
  // everybody, the ball, and the ball's way here
  for (let i = 0; i < 22; i++) spot(i * 2);
  spot(44);
  for (let k = 0; k < 3; k++) spot(FRAME.path + k * 3);
  // which way a kick goes, and which way a keeper dives across the goal
  const way = FRAME.kick + 1;
  if (f[FRAME.kick]) o[way] = Math.round(f[way]! > 0 ? f[way]! - HALF : f[way]! + HALF);
  o[FRAME.dive] = -f[FRAME.dive]!;
  return o;
}
