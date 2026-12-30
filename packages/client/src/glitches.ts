/** Only for `npm run glitches`: a real match played through the real picture with a made-up clock, so that every run shows the very same pictures. */
import { FRAME } from '@bl/server/protocol';
import { playersSetting } from './match/men-files.ts';
import { playback } from './match/playback.ts';
import { Stage } from './match/stage.ts';
import { clubOf, set } from './state.ts';
const PACE = 6.8, S = FRAME.size, data = await (await fetch('/glitches.json')).json(); set({ clubs: new Map(data.clubs.map((c: { id: number }) => [c.id, c])) });
const box = document.getElementById('box')!, raw = new Uint8Array(await (await fetch('/frames.bin')).arrayBuffer()), end = raw.length / 2 / S - 1;
let s: Stage, head = 0, sent = 0, cuts = 0, n = 0;
const send = () => { const to = Math.min(end, Math.ceil(head) + 6), k = Math.max(0, to - sent + 1), h = new Float64Array(FRAME.header), o = new Uint8Array(FRAME.header * 8 + k * S * 2); h.set([sent, head, 1, performance.now(), -1, 0, 0, 0, -1, 0, 0, cuts]); o.set(new Uint8Array(h.buffer)); o.set(raw.subarray(sent * S * 2, (to + 1) * S * 2), FRAME.header * 8); playback.push(o.buffer); sent = Math.max(sent, to + 1); };
const w = window as unknown as Record<string, unknown> & { advance(ms: number): void };
w.match = {
  open() { s = new Stage(box, data.live, clubOf(data.live.home)); s.players = playersSetting.get(); playback.start(); s.now(data.now); },
  /** from this step on; `near`: seen from close by, this man */
  from(step: number, near?: number) { head = step; sent = Math.max(0, step - 2); cuts++; n = 0; playback.start(); s.near = near === undefined ? undefined : { by: near, on: near, way: [1, 0] }; send(); },
  tick() { w.head = head; w.advance(1000 / 60); n++; head = Math.min(end - 1, head + PACE / 60); if (n % 3 === 0) send(); },
  /** where the ball lies and how each man of a picture stands to it, for looking into one moment */
  shot() { return (box.querySelector('canvas') as HTMLCanvasElement).toDataURL('image/jpeg', 0.9); },
};
w.ready = true;
