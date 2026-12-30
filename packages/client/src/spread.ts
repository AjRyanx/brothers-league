/** Labels need room. Men who would cover each other are nudged apart along whichever axis needs less, never far from where they really stand. */
import type { Spot } from '@bl/engine';

const UNIT = { Keeper: 0, Defence: 1, Midfield: 2, Attack: 3 } as const;
const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v)), REACH = 5;

export function apart(spots: Spot[], far = 11.5, wide = 9.5, low = 5, high = 99): Spot[] {
  const base = spots.map((s) => ({ ...s, x: cl(s.x, low, high), y: cl(s.y, 8, 60) })), out = base.map((s) => ({ ...s }));
  for (let k = 0; k < 40; k++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
      const [pa, pb] = out[i]!.slot < out[j]!.slot ? [i, j] : [j, i], a = out[pa]!, b = out[pb]!, ra = base[pa]!, rb = base[pb]!, needX = far - Math.abs(a.x - b.x), needY = wide - Math.abs(a.y - b.y);
      if (a.slot === b.slot || needX <= 1e-6 || needY <= 1e-6) continue;
      const axis: 'x' | 'y' = needY < needX ? 'y' : 'x', need = axis === 'y' ? needY : needX, lo = axis === 'y' ? 8 : low, hi = axis === 'y' ? 60 : high;
      const d = a[axis] < b[axis] ? -1 : a[axis] > b[axis] ? 1 : axis === 'y' ? -1 : (UNIT[a.unit] - UNIT[b.unit] || a.slot - b.slot) > 0 ? 1 : -1;
      const roomA = d > 0 ? Math.min(hi, ra[axis] + REACH) - a[axis] : a[axis] - Math.max(lo, ra[axis] - REACH);
      const roomB = d > 0 ? b[axis] - Math.max(lo, rb[axis] - REACH) : Math.min(hi, rb[axis] + REACH) - b[axis];
      let m = Math.min(need / 2, Math.max(0, roomA), Math.max(0, roomB)), rest = need - 2 * m;
      const exA = Math.min(rest, Math.max(0, roomA - m)); rest -= exA;
      const exB = Math.min(rest, Math.max(0, roomB - m));
      if (m + exA + exB <= 1e-7) continue;
      a[axis] += d * (m + exA); b[axis] -= d * (m + exB); moved = true;
    }
    if (!moved) break;
  }
  return out;
}
