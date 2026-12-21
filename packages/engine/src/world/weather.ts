/** The weather of every day, from the league's seed. Harrow Bay's odds and temperatures. Plan: Calendar and Weather (v1), section 5. */
import { createRng } from '@bl/shared';

export type Sky = 'sun' | 'cloud' | 'rain' | 'storm' | 'snow' | 'fog';
/** `deg`: degrees at midday. `wind`: metres a second. */
export interface Weather { sky: Sky; deg: number; wind: number }
export type TimeOfYear = 'winter' | 'spring' | 'summer' | 'autumn';
/** Harrow Bay's chances for each season, in percent */
export const ODDS: Record<TimeOfYear, Partial<Record<Sky, number>>> = {
  winter: { sun: 22, cloud: 26, snow: 30, rain: 10, fog: 9, storm: 3 },
  spring: { sun: 40, cloud: 24, rain: 28, fog: 4, storm: 4 },
  summer: { sun: 64, cloud: 16, rain: 11, storm: 7, fog: 2 },
  autumn: { sun: 30, cloud: 27, rain: 27, fog: 10, storm: 6 },
};
/** degrees in each month, January first */
export const WARMTH = [1, 2, 7, 12, 16, 21, 25, 24, 19, 13, 7, 3] as const;
export const SKY_NAME: Record<Sky, string> = { sun: 'Sunny', cloud: 'Cloudy', rain: 'Rain', storm: 'Storm', snow: 'Snow', fog: 'Fog' };
export const seasonOf = (month: number): TimeOfYear => (month < 2 || month === 11 ? 'winter' : month < 5 ? 'spring' : month < 8 ? 'summer' : 'autumn');
const month = (date: string) => Number(date.slice(5, 7)) - 1;
const draw = (odds: Partial<Record<Sky, number>>, r: number): Sky => { let x = r * Object.values(odds).reduce((a, b) => a + b, 0); for (const [k, v] of Object.entries(odds) as [Sky, number][]) if ((x -= v) < 0) return k; return 'sun'; };

/** What the day is really like */
export function weatherOn(seed: string, date: string): Weather {
  const rng = createRng(`weather/${seed}/${date}`), m = month(date), sky = draw(ODDS[seasonOf(m)], rng.next());
  // the same steps as Harrow Bay: a sunny winter day is cold, a sunny summer one warm, rain is never freezing and snow always is
  const deg = Math.round(WARMTH[m]! + (rng.next() - 0.5) * 9 + { sun: seasonOf(m) === 'winter' ? -2 : 3, cloud: 0, rain: -1, storm: -2, snow: 0, fog: -1 }[sky]);
  const blow = rng.next(), wind = Math.round(sky === 'storm' ? 14 + blow * 8 : sky === 'rain' && blow > 0.6 ? 8 + blow * 5 : sky === 'fog' ? blow * 2 : 2 + blow * 5);
  return { sky, deg: sky === 'snow' ? Math.min(deg, 0) - 1 : sky === 'rain' || sky === 'storm' ? Math.max(deg, 3) : deg, wind };
}
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
/** What the forecast said on `today` about `date`. Today and before: what it was. More than three days ahead it is wrong now and then. */
export function forecast(seed: string, date: string, today: string): Weather {
  const real = weatherOn(seed, date), ahead = days(today, date);
  if (ahead <= 3) return real;
  const rng = createRng(`forecast/${seed}/${date}/${today}`), wrong = rng.next() < (ahead - 3) * 0.08;
  return { sky: wrong ? draw(ODDS[seasonOf(month(date))], rng.next()) : real.sky, deg: real.deg + Math.round((rng.next() - 0.5) * (ahead - 2)), wind: real.wind };
}
/** The next `n` dates after `date` */
export const daysAfter = (date: string, n: number): string[] => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${date}T00:00:00Z`) + (i + 1) * 864e5).toISOString().slice(0, 10));
export { days as daysBetween };
