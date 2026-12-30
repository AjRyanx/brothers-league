/** What a goalkeeper decides, and what his own attributes make of it. Plan: Every Position, Goalkeeper. Pure arithmetic: the match draws the luck.
 * Every number about him is points above or below an ordinary keeper for tonight's strikers (`keeperBar`): 0 is ordinary, 15 is a big difference. */
const cl = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export interface Gloves { /** he holds it */ hold: number; /** he does not hold it, but gets it away to the side */ aside: number }
/** A shot he has reached. Handling holds it, or at least gets it away from the goal. `hard`: 0 for an ordinary shot, 1 for one he only just gets to. */
export function gloves(hands: number, hard: number, by: number): Gloves {
  const hold = cl(0.66 + hands * by - hard * 0.2, 0.12, 0.93);
  return { hold, aside: (1 - hold) * cl(0.36 + hands * by, 0.08, 0.85) };
}

export interface HighBall { /** metres from him to where it comes down */ far: number; /** seconds until then */ time: number; /** metres a second */ speed: number; /** metres from his line where it comes down */ out: number; /** opponents and team-mates around that spot */ crowd: number }
/** Seconds he thinks he has to spare when he goes for a high ball: he leaves his line when this is above 0. A keeper who is strong in the air goes for more of them, and one who likes to come goes for some he should leave. */
export function spare(b: HighBall, high: number, likes: number): number {
  return b.time - 0.3 - Math.max(0, b.far - 0.9) / b.speed + high * 0.014 + likes * 0.38 - Math.max(0, b.out - 5) * 0.075 - b.crowd * 0.045 - (b.far > 2.5 ? 0.12 : 0);
}
/** How far off his judgement of a ball is, in seconds: where he stands and what he sees come from positioning */
export const misreads = (place: number): number => cl(0.24 - place * 0.007, 0.06, 0.45);

/** He is there with his hands. Does he catch it (what is left), punch it, or drop it? `among`: opponents within reach of him. */
export function claimed(hands: number, among: number, punches: number): { punch: number; drop: number } {
  const punch = cl(0.1 + among * 0.13 - hands * 0.007 + punches * 0.5, 0.02, 0.92);
  return { punch, drop: (1 - punch) * cl(0.035 + among * 0.025 - hands * 0.0035, 0.003, 0.2) };
}

/** Metres from his goal line up to which he comes out for a ball behind the defence */
export const leaves = (place: number, cool: number, push: number, likes: number): number => 15.5 + cl(12 + place * 0.35 + cool * 0.2 + push * 1.6 + likes * 7, -4, 26);
/** Seconds he wants to be there first. Outside his box he cannot use his hands. */
export const wants = (outside: boolean, cool: number, likes: number): number => (outside ? 0.2 : 0.12) - cl(cool * 0.007 + likes * 0.15, -0.2, 0.22);

export interface Man { /** metres to him */ far: number; /** metres nearer to their goal */ on: number; /** metres to his nearest opponent */ room: number; /** how open the way to him is, 0 to 1 */ lane: number; high: boolean; /** how good he is in the air, against the others: 0 is ordinary */ air: number }
/** How good an idea it is to give it to this man, before what he fails to see */
export function worthPass(m: Man, feet: number, forward: number): number {
  const skill = cl(feet, -30, 30),
    arrives = m.high ? cl(0.22 + m.room * 0.055 + m.air * 0.008 + skill * 0.006 - Math.max(0, m.far - 36) * 0.012, 0.05, 0.92) : m.lane * cl(1.02 - m.far * (0.011 - skill * 0.0002) - Math.max(0, 7 - m.room) * 0.06, 0.05, 1);
  return arrives * (0.55 + m.on * ((m.high ? 0.003 : 0.007) + forward));
}
/** and how wrong he can be about it: vision, and composure with somebody on him */
export const overlooks = (eye: number, cool: number, pressed: number): number => cl(0.14 - eye * 0.0085 + pressed * cl(0.09 - cool * 0.005, 0, 0.2), 0.01, 0.5);

/** How often a ball from his foot comes off wrong: a long kick more than a short one, and more with somebody on him */
export const scuffs = (feet: number, cool: number, high: boolean, pressed: number): number => cl((high ? 0.15 : 0.04) - feet * (high ? 0.0098 : 0.0031) + pressed * cl(0.06 - cool * 0.003, 0, 0.15), 0.004, 0.4);
