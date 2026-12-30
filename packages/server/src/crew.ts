/** Plays AI matches in other threads, so that the live match never waits for them. */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { type Job, type Match, playReady } from '@bl/engine';

/** A finished match without its controls. The season only reads what happened. */
const facts = (m: Match): Match => { const { t, half, over, brk, score, ev, rec, shape, st, T, P, subs, inj, gone, pens } = m; return { t, half, over, brk, score, ev, rec, shape, st, T, P, subs, inj, gone, pens, ball: null, mom: null } as unknown as Match; };
if (!isMainThread && parentPort) { const port = parentPort; port.on('message', (x: { id: number; job: Job }) => { try { port.postMessage({ id: x.id, match: facts(playReady(x.job)) }); } catch (e) { port.postMessage({ id: x.id, error: String(e) }); } }); }

export class Crew {
  #workers: { w: Worker; busy: number | undefined }[] = [];
  #queue: { id: number; job: Job }[] = [];
  #waiting = new Map<number, { job: Job; done: (m: Match) => void }>();
  #next = 1;
  readonly size: number;
  constructor(size = Math.max(1, Math.min(6, availableParallelism() - 2))) { this.size = size; }
  play(job: Job): Promise<Match> {
    const id = this.#next++, plain: Job = { seed: job.seed, sheets: job.sheets, minds: job.minds, weather: job.weather, ...(job.knockout && { knockout: true }), ...(job.neutral && { neutral: true }) };
    return new Promise((done) => { this.#waiting.set(id, { job: plain, done }); this.#queue.push({ id, job: plain }); this.#work(); });
  }
  #work(): void {
    while (this.#queue.length) {
      let free = this.#workers.find((x) => x.busy === undefined);
      if (!free && this.#workers.length < this.size) free = this.#hire();
      if (!free) return;
      const x = this.#queue.shift()!;
      free.busy = x.id;
      free.w.postMessage(x);
    }
  }
  #hire() {
    const w = new Worker(new URL(import.meta.url)), own: { w: Worker; busy: number | undefined } = { w, busy: undefined };
    w.unref();
    w.on('message', (x: { id: number; match?: Match; error?: string }) => { own.busy = undefined; this.#finish(x.id, x.match); this.#work(); });
    // a thread that dies must not lose a match: it is played here instead
    w.on('error', () => { this.#workers = this.#workers.filter((q) => q !== own); const id = own.busy; own.busy = undefined; if (id !== undefined) this.#finish(id, undefined); this.#work(); });
    this.#workers.push(own);
    return own;
  }
  #finish(id: number, match: Match | undefined): void {
    const x = this.#waiting.get(id);
    this.#waiting.delete(id);
    x?.done(match ?? facts(playReady(x.job)));
  }
  async close(): Promise<void> { const all = this.#workers; this.#workers = []; await Promise.all(all.map((x) => x.w.terminate())); }
}
