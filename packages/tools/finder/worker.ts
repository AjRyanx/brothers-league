import { type Job, NotLegal, playJob } from '../src/finder-match.ts';
const here = self as unknown as { onmessage: (e: { data: Job }) => void; postMessage(x: unknown): void };
here.onmessage = ({ data }) => { try { here.postMessage({ ok: playJob(data) }); } catch (e) { here.postMessage(e instanceof NotLegal ? { ok: undefined } : { wrong: String((e as Error)?.stack ?? e) }); } };
