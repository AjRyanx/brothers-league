/** Who the next matchday waits for. Pure rules: the time always comes from outside. Plan: Multiplayer (v1), sections 4 and 6. */
import type { Standing } from './protocol.ts';

/** In seconds. A minute's grace for a lost connection, and how long the others get once the first is ready. */
export const WAIT = { lost: 60, /** a round of deadline day */ round: 60, timer: 180, more: 60, choices: [0, 90, 180, 300] } as const;
interface One { ready: boolean; /** he said so himself */ away: boolean; here: boolean; /** when his last screen went. None: he has not been here this evening. */ gone?: number }
export class Waiting {
  /** seconds, 0 for no limit */
  timer: number;
  /** when the matchday starts, ready or not */
  until: number | undefined;
  /** the time runs out by itself, ready or not */
  #forced = false;
  readonly #all: Map<number, One>;
  constructor(ids: readonly number[], timer: number = WAIT.timer) { this.timer = timer; this.#all = new Map(ids.map((id) => [id, { ready: false, away: false, here: false }])); }

  here(id: number, is: boolean, now: number): void {
    const o = this.#all.get(id);
    if (!o || o.here === is) return;
    // whoever comes back after a real absence is back, whatever he said when he left
    if (is && (o.gone === undefined || now - o.gone >= WAIT.lost)) o.away = false;
    o.here = is;
    if (!is) o.gone = now;
  }
  ready(id: number, is: boolean, now: number): void { const o = this.#all.get(id)!; o.ready = is; if (is) o.away = false; this.#clock(now); }
  away(id: number, is: boolean, now: number): void { const o = this.#all.get(id)!; o.away = is; if (is) o.ready = false; this.#clock(now); }
  limit(seconds: number, now: number): void { this.timer = seconds; this.until = undefined; this.#forced = false; this.#clock(now); }
  more(seconds: number): boolean { if (this.until === undefined) return false; this.until += seconds; return true; }
  /** After a matchday everybody chooses again. Who is away stays away. */
  again(): void { for (const o of this.#all.values()) o.ready = false; this.until = undefined; this.#forced = false; }
  /** A round of deadline day: it lasts a minute, or less if everybody is ready */
  round(now: number): void { this.until = now + WAIT.round; this.#forced = true; }

  /** his screen is there, and he has not said that he is away */
  present(id: number): boolean { const o = this.#all.get(id); return !!o && o.here && !o.away; }
  /** away, or lost for more than the minute's grace */
  absent(id: number, now: number): boolean { const o = this.#all.get(id); return !o || o.away || (!o.here && (o.gone === undefined || now - o.gone >= WAIT.lost)); }
  of(id: number, now: number): Standing {
    const o = this.#all.get(id);
    if (!o || o.away) return 'away';
    if (o.ready) return 'ready';
    if (o.here) return 'choosing';
    return o.gone !== undefined && now - o.gone < WAIT.lost ? 'lost' : 'away';
  }
  /** Is it time? When everybody who is present is ready, or when the time is up. Never while nobody is ready. */
  due(now: number): boolean { const all = [...this.#all.keys()].map((id) => this.of(id, now)); if (this.#forced && now >= this.until!) return all.some((x) => x !== 'away'); return all.includes('ready') && (!all.some((x) => x === 'choosing' || x === 'lost') || (this.until !== undefined && now >= this.until)); }
  /** when the first of those who lost their connection counts as away */
  lostUntil(now: number): number | undefined { const at = [...this.#all.values()].flatMap((o) => (!o.here && o.gone !== undefined && o.gone + WAIT.lost > now ? [o.gone + WAIT.lost] : [])); return at.length ? Math.min(...at) : undefined; }
  /** when to look again, if nobody does anything */
  next(now: number): number | undefined { const lost = this.lostUntil(now), at = lost === undefined ? [] : [lost]; if (this.until !== undefined) at.push(this.until); return at.length ? Math.min(...at) : undefined; }
  #clock(now: number): void { if (this.#forced) return; if (![...this.#all.values()].some((o) => o.ready)) this.until = undefined; else if (this.timer && this.until === undefined) this.until = now + this.timer; }
}
