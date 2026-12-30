/** The room between their midfield and their defence: where it is, who gets there, and what he does with a man at his back. The attacking midfielder, a striker who comes short and a winger who comes inside all ask this file. Pure sums: the match asks, and what happens is decided on the pitch. Plan: Every Position 5 and 6.
 *  Everything is seen from his own side: X runs from his goal (0) to theirs (105), Y across the pitch. */
interface Spot { x: number; y: number }
export interface Between {
  /** his place, by role and tactics, and where he is now */ x: number; y: number; hx: number; hy: number;
  bx: number; by: number;
  /** how high their midfield and their defence stand */ mid: number; def: number;
  foes: readonly Spot[]; mates: readonly Spot[];
  /** how well he reads the game, 0 to 1 */ reads: number;
  /** how far from his place he may look for it, in metres */ reach: number;
}
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const room = (l: readonly Spot[], x: number, y: number): number => l.reduce((a, z) => Math.min(a, Math.hypot(z.x - x, z.y - y)), 12);
/** Can the ball get there along the ground? 1: nobody near its way, 0: somebody stands in it. */
export function way(bx: number, by: number, x: number, y: number, foes: readonly Spot[]): number {
  const dx = x - bx, dy = y - by, n = dx * dx + dy * dy || 1; let o = 1;
  for (const z of foes) { const u = ((z.x - bx) * dx + (z.y - by) * dy) / n; if (u > 0.08 && u < 0.92) o = Math.min(o, cl((Math.hypot(z.x - bx - dx * u, z.y - by - dy * u) - 0.8) / 2.2, 0, 1)); }
  return o;
}
/** Where he stands between their lines: away from them, where the ball can reach him, and not where a team-mate already is. Null when there is no room between them. `luck` (0 to 1) is asked for each spot: one who reads the game badly often goes to a worse one, so he is there and cannot be found. */
export function pocketIn(s: Between, luck: () => number): (Spot & { room: number }) | null {
  const deep = s.def - s.mid; if (deep < 5 || s.bx > s.def - 5) return null;
  const guess = 5 * (1 - s.reads); let best = null as (Spot & { room: number }) | null, top = -99;
  for (const u of [0.32, 0.54, 0.76]) {
    const x = s.mid + deep * u; if (Math.abs(x - s.x) > s.reach || x < s.bx + 12) continue;
    for (let y = s.y - s.reach; y <= s.y + s.reach + 0.1; y += s.reach / 3) {
      if (y < 11 || y > 57 || Math.hypot(x - s.bx, y - s.by) < 6) continue;
      const free = room(s.foes, x, y), v = Math.min(free, 7.5) * (0.35 + 0.65 * way(s.bx, s.by, x, y, s.foes)) - Math.abs(y - s.y) * 0.12 - Math.abs(x - s.x) * 0.12 - Math.max(0, 8 - room(s.mates, x, y)) * 0.35 - Math.hypot(x - s.hx, y - s.hy) * 0.1 + (luck() - 0.5) * 2 * guess;
      if (v > top) { top = v; best = { x, y, room: free }; }
    }
  }
  return best;
}
/** He gets it with his back to their goal and a man on him. `metres` to that man, `off` how far the ball went from his foot, `knew` whether he had seen him. The skills are points, 66 is an ordinary man. */
export interface AtBack { metres: number; off: number; knew: boolean; touch: number; quick: number; his: number; /** metres to the next one behind that man */ next: number; /** he is their last man, and gives him no room at all */ last: boolean; /** -1 to 1: how much he likes to turn */ likes: number; /** and what else speaks for it or against it */ told: number }
/** How likely he gets round him. First touch and the first metre decide, against how well the other defends. */
export const turnChance = (s: AtBack): number => cl(0.6 + (s.touch - 66) * 0.0075 + (s.quick - 66) * 0.005 - (s.his - 66) * 0.003 + (s.metres - 1.8) * 0.1 - (s.off - 0.8) * 0.16 - (s.knew ? 0 : 0.2) - cl(4 - s.next, 0, 3) * 0.05 - (s.last ? 0.25 : 0), 0.06, 0.93);
/** How much he wants to try it: a man who knows he can does it more often, and what he is counts most */
export const turnWish = (s: AtBack): number => cl(0.4 + 0.42 * s.likes + (turnChance(s) - 0.58) * 0.9 + s.told, 0.03, 0.95);
/** The ball runs on past the man behind him and he goes with it, without a touch. Only with a man he has seen, who is close, and with the feeling for it. */
export const letsRun = (s: AtBack, eyes: number): number => (s.knew && s.metres < 2.8 && s.off < 0.66 ? cl(0.22 + (eyes - 66) * 0.011 + (s.touch - 66) * 0.007, 0, 0.6) : 0);
