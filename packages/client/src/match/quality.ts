/** How fine the match is drawn. It is kept on this computer, because each one is as fast as it is. */
export type Level = 'high' | 'medium' | 'low';
export type Quality = 'auto' | Level;
const KEY = 'bl.picture', FOUND = 'bl.picture.found', LEVELS: readonly Level[] = ['high', 'medium', 'low'];
const is = (v: unknown): v is Level => LEVELS.includes(v as Level);
export const qualitySetting = {
  get: (): Quality => { try { const v = localStorage.getItem(KEY); return is(v) ? v : 'auto'; } catch { return 'auto'; } },
  set: (v: Quality): void => { try { localStorage.setItem(KEY, v); } catch { /* it then lasts until the page is closed */ } },
};
export const lower = (l: Level): Level | undefined => LEVELS[LEVELS.indexOf(l) + 1];
/** What Auto found out on this computer. On another day it tries one level more, because the computer may only have been busy. */
export const found = {
  get: (today = new Date().toDateString()): Level => { try { const [l, day] = (localStorage.getItem(FOUND) ?? '').split('/'); return !is(l) ? 'high' : day === today ? l : LEVELS[Math.max(0, LEVELS.indexOf(l) - 1)]!; } catch { return 'high'; } },
  set: (l: Level, today = new Date().toDateString()): void => { try { localStorage.setItem(FOUND, `${l}/${today}`); } catch { /* it finds out again next time */ } },
};
/** `ratio`: points drawn for each point of the page, on a screen that has `own` of them. `shadow`: the side of the shadow picture. `fans`: how many of them. */
export const drawing = (l: Level, own: number): { ratio: number; shadow: number; fans: number; photos: boolean; simple: boolean } => ({
  high: { ratio: Math.min(2, own), shadow: 2048, fans: 1, photos: true, simple: false },
  medium: { ratio: own > 1 ? Math.min(own, 1.25) : own * 0.9, shadow: 1536, fans: 1, photos: false, simple: false },
  low: { ratio: own > 1 ? 1 : own * 0.75, shadow: 1024, fans: 0.6, photos: false, simple: true },
})[l];
/** Counts late pictures. One in four is one too many, and 60 a second is the least. */
export class Pace {
  #late = 0;
  /** `real`: seconds since the last picture */
  see(real: number): boolean { if (real < 0.5) this.#late = this.#late * 0.97 + (real > 0.0205 ? 1 : 0) * 0.03; return this.#late > 0.25; }
  again(): void { this.#late = 0; }
}
