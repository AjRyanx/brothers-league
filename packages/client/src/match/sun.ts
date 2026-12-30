/** Where the sun is, and what the light is like at that moment. Pure sums: nothing here draws. */

/** The league is played at about the height of London */
const NORTH = (51.5 * Math.PI) / 180, DEG = 180 / Math.PI;
const lastSunday = (year: number, month: number): number => { const d = new Date(Date.UTC(year, month + 1, 0)); return Date.UTC(year, month, d.getUTCDate() - d.getUTCDay()); };
/** Clocks are an hour ahead from the last Sunday in March to the last in October */
const summer = (day: number): boolean => { const y = new Date(day).getUTCFullYear(); return day >= lastSunday(y, 2) && day < lastSunday(y, 9); };
/** `high`: degrees above the horizon, below zero after sunset. `x` and `z`: which way it stands, seen from the middle of the pitch (east and south are above zero). */
export interface Sun { high: number; x: number; z: number }
export function sunAt(date: string, clock: number): Sun {
  const day = Date.parse(`${date}T00:00:00Z`), n = (day - Date.UTC(new Date(day).getUTCFullYear(), 0, 1)) / 864e5 + 1, b = ((n - 81) * 2 * Math.PI) / 364;
  // how far the sun runs ahead of the clock, in minutes
  const ahead = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b), tilt = (23.45 / DEG) * Math.sin((2 * Math.PI * (284 + n)) / 365), turn = ((clock - (summer(day) ? 60 : 0) + ahead) / 4 - 180) / DEG;
  const up = Math.sin(NORTH) * Math.sin(tilt) + Math.cos(NORTH) * Math.cos(tilt) * Math.cos(turn), east = -Math.cos(tilt) * Math.sin(turn), south = Math.sin(NORTH) * Math.cos(tilt) * Math.cos(turn) - Math.cos(NORTH) * Math.sin(tilt), d = Math.hypot(east, south) || 1;
  return { high: Math.asin(up) * DEG, x: east / d, z: south / d };
}

/** Red, green and blue from 0 to 1, as they are written in a colour code */
export type Rgb = readonly [number, number, number];
const rgb = (hex: string): Rgb => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
export interface Shadow { x: number; z: number; /** in men */ long: number; dark: number }
const COLOURS = ['top', 'low', 'glow', 'sun', 'air', 'earth', 'men', 'crowd', 'land', 'town'] as const, SUMS = ['warm', 'power', 'fill'] as const;
type Mood = Record<(typeof COLOURS)[number], Rgb> & Record<(typeof SUMS)[number], number>;
/** `top`, `low` and `glow`: the sky, the horizon, and the sky around the sun. `sun`, `air`, `earth`: the light itself, from above and from below. The rest are tints. `warm`: how strong the glow is, `power`: the sun, `fill`: the light from everywhere. */
export interface Light extends Mood { from: [number, number, number]; /** degrees the sun really stands above the horizon: `from` never lies so flat */ high: number; /** how far the floodlights are up, 0 to 1 */ lamps: number; stars: number; /** the sun's shadow, then one from each mast */ shadows: Shadow[] }

const mood = (c: string, warm: number, power: number, fill: number): Mood => ({ ...(Object.fromEntries(c.split(' ').map((h, i) => [COLOURS[i], rgb(h)])) as Record<(typeof COLOURS)[number], Rgb>), warm, power, fill });
/** by how high the sun stands */
const MOODS: readonly [number, Mood][] = [
  [-10, mood('#070c1a #1d2a45 #33456b #ffab74 #dfe9ff #3a4656 #f6f9ff #b9c2d6 #18202b #6a7284', 0.3, 0, 1.4)],
  [-5, mood('#141d42 #51496f #9a5f78 #ffab74 #cfd4f2 #4b5061 #f3f3fb #c6c7d8 #2a3140 #868799', 0.5, 0, 1.55)],
  [-1, mood('#34437c #bd8287 #ff9c6a #ffab74 #cfc3e6 #676066 #faece6 #e4d6d6 #485049 #bfb3bb', 0.75, 0, 1.85)],
  [4, mood('#4a5f9c #f0b08a #ffd08a #ffbd84 #d6c6ea #7a6c66 #fff0df #fff0e2 #5f6b52 #e6d6cb', 0.75, 2.9, 2.0)],
  [14, mood('#5c92c8 #ecdcc6 #fff0cf #ffe3b8 #e8eefa #75786c #fffaf0 #fffaf2 #6a8059 #fbf4ea', 0.45, 3.5, 2.15)],
  [32, mood('#4f93cf #cfe4f0 #ffffff #fff4dc #eaf4ff #71806f #ffffff #ffffff #6f8a5f #ffffff', 0.3, 2.7, 2.0)],
  [60, mood('#4688c8 #d2e6f1 #ffffff #fff7e6 #eaf4ff #71806f #ffffff #ffffff #6f8a5f #ffffff', 0.3, 2.3, 1.9)],
];
const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), MASTS = [[1, 1, 1.5, 0.15], [-1, 1, 1.5, 0.15], [1, -1, 1.3, 0.1], [-1, -1, 1.3, 0.1]] as const;
export function lightAt(date: string, clock: number): Light {
  const s = sunAt(date, clock), k = Math.max(0, MOODS.findLastIndex(([h]) => h <= s.high)), [h0, a] = MOODS[k]!, [h1, b] = MOODS[Math.min(k + 1, MOODS.length - 1)]!, w = h1 > h0 ? cl((s.high - h0) / (h1 - h0)) : 0, m = {} as Mood;
  for (const c of COLOURS) m[c] = a[c].map((v, i) => v + (b[c][i]! - v) * w) as unknown as Rgb;
  for (const n of SUMS) m[n] = a[n] + (b[n] - a[n]) * w;
  // they go on well before it is dark, and count for more the darker it gets
  const lamps = cl((7 - s.high) / 12), up = Math.tan(cl(s.high, 16, 70) / DEG);
  return { ...m, high: s.high, from: [s.x * 90, up * 90, s.z * 90], lamps, stars: cl((-4 - s.high) / 6), shadows: [
    // the lower the sun the longer the shadows, until the stands are in its way
    { x: -s.x, z: -s.z, long: cl(1 / Math.tan(cl(s.high, 3, 80) / DEG), 0.5, 3), dark: 0.29 * cl(s.high / 6) },
    ...MASTS.map(([x, z, long, dark]) => ({ x: x * 0.86, z: z * 0.51, long, dark: dark * cl((3 - s.high) / 8) })),
  ] };
}
