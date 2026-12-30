/** What a day's weather does to the picture. Pure sums: nothing here draws. Plan: Calendar and Weather (v1), section 5. */
import type { MatchWeather } from '@bl/server/protocol';
import type { Light, Rgb } from './sun.ts';

/** Everything from 0 to 1, except `wind` in metres a second */
export interface Climate {
  /** how much falls */ rain: number; snow: number;
  /** clouds in front of the sun */ grey: number; /** how dark they are */ dark: number; /** how soon the distance fades */ haze: number;
  wind: number; /** its direction in radians */ blows: number; wet: number; mud: number;
  /** snow on roofs and fields, and on the pitch itself */ lying: number; white: number;
  /** how much of the crowd wears a coat, and how much a hood */ coats: number; hoods: number; /** umbrellas where there is no roof */ umbrellas: number;
  deg: number;
}
const SKIES: Record<MatchWeather['sky'], Pick<Climate, 'rain' | 'snow' | 'grey' | 'dark' | 'haze'>> = {
  sun: { rain: 0, snow: 0, grey: 0, dark: 0, haze: 0 }, cloud: { rain: 0, snow: 0, grey: 0.7, dark: 0.12, haze: 0.08 }, rain: { rain: 0.55, snow: 0, grey: 0.9, dark: 0.36, haze: 0.4 },
  storm: { rain: 1, snow: 0, grey: 1, dark: 0.72, haze: 0.5 }, snow: { rain: 0, snow: 1, grey: 0.85, dark: 0.1, haze: 0.55 }, fog: { rain: 0, snow: 0, grey: 0.95, dark: 0.08, haze: 1 },
};
const cl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function climateOf(w: MatchWeather | undefined): Climate {
  if (!w) return { ...SKIES.sun, wind: 3, blows: 0.25, wet: 0, mud: 0, lying: 0, white: 0, coats: 0.26, hoods: 0, umbrellas: 0, deg: 18 };
  const s = SKIES[w.sky], cold = cl((13 - w.deg) / 12);
  return { ...s, wind: w.wind, blows: w.blows ?? 0.25, wet: w.wet, mud: w.mud, lying: w.lying, /* the pitch is cleared when it stops snowing */ white: s.snow, coats: Math.max(0.1 + 0.7 * cold, s.rain * 0.7), hoods: Math.max(cl((6 - w.deg) / 14) * 0.5, s.rain * 0.55, s.snow * 0.6), umbrellas: s.rain * 0.55, deg: w.deg };
}
/** degrees at an hour of the day: `deg` is midday, and the evening is colder */
export const degAt = (c: Climate, clock: number): number => c.deg - 5 * cl(Math.abs(clock - 14 * 60) / 420);
/** his breath can be seen when it is cold */
export const breathAt = (c: Climate, clock: number): number => cl((7 - degAt(c, clock)) / 5);
/** the floodlights come on by day under a dark sky */
const lampsIn = (c: Climate): number => cl(c.dark * 1.15 + (c.haze > 0.9 ? 0.5 : 0) + c.snow * 0.3 - 0.1);
const lum = (c: Rgb) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, blend = (a: Rgb, b: Rgb, w: number): Rgb => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w], times = (a: Rgb, k: number): Rgb => [cl(a[0] * k), cl(a[1] * k), cl(a[2] * k)];
/** The light of a clear day (sun.ts), seen under this sky */
export function under(l: Light, c: Climate): Light {
  if (!c.grey) return l;
  // clouds are as bright as the horizon behind them, and only a little blue
  const b = lum(l.low) * (1 - 0.5 * c.dark) * (1 - 0.1 * c.grey), cloud: Rgb = [b * 0.97, b, b * 1.045].map((v) => cl(v)) as unknown as Rgb, lamps = Math.max(l.lamps, lampsIn(c)), dim = 1 - 0.32 * c.dark;
  return {
    ...l, low: blend(l.low, cloud, c.grey), top: blend(l.top, times(cloud, c.haze > 0.9 ? 1 : 0.86 - 0.3 * c.dark), c.grey), glow: blend(l.glow, cloud, c.grey), warm: l.warm * (1 - c.grey),
    air: blend(l.air, times([0.93, 0.96, 1], Math.max(lum(l.air), 0.8)), c.grey), sun: blend(l.sun, [1, 1, 1], c.grey * 0.6),
    // what the sun loses, the whole sky gives back in part
    power: l.power * (1 - 0.88 * c.grey), fill: l.fill * (1 + 0.42 * c.grey * (1 - c.dark)) * dim, lamps, stars: l.stars * (1 - c.grey),
    men: times(l.men, 1 - 0.14 * c.dark), crowd: times(l.crowd, 1 - 0.3 * c.dark), town: times(l.town, 1 - 0.34 * c.dark), land: times(l.land, 1 - 0.3 * c.dark),
    shadows: l.shadows.map((s, i) => ({ ...s, dark: i ? Math.max(s.dark, (s.x * s.z ? 0.05 : 0) * (lamps - l.lamps)) : s.dark * (1 - 0.92 * c.grey) })),
  };
}
/** Where the distance begins to fade and where it is gone, in metres from the camera. The ball is `away`, and it can always be seen. */
export const fades = (c: Climate, away: number): { near: number; far: number } => { const k = c.haze ** 0.6; return { near: 150 + (Math.min(150, away - 2) - 150) * k, far: 420 + (away + 46 - 420) * k }; };
