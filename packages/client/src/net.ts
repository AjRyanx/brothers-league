/** The one connection to the server: ask and get an answer, or listen for news. */
import type { SmallMoment, Cue, Asked, DayView, Ending, LiveNow, MatchNow, MatchReport, Place, Recap } from '@bl/server/protocol';

type News = { type: 'home' } | { type: 'live'; now: LiveNow; fresh?: boolean } | { type: 'over'; report: MatchReport; end?: Ending } | { type: 'problem'; text: string } | { type: 'place'; place: Place } | { type: 'played'; round: number } | { type: 'kickoff' } | { type: 'gala' } | { type: 'moment'; moment: SmallMoment } | { type: 'ended'; end?: Ending } | { type: 'matches'; matches: MatchNow[] } | { type: 'cues'; home: number; cues: Cue[] } | { type: 'passing'; days: DayView[] } | { type: 'recap'; recap: Recap };
/** A league file from a brother, to the game on this computer. Gives the name of the save. */
export async function bring(file: File): Promise<string> {
  const r = await fetch('/league', { method: 'POST', body: file, headers: { 'content-type': 'application/octet-stream' } }), x = (await r.json()) as { file?: string; error?: string };
  if (!x.file) throw new Error(x.error ?? 'The file could not be opened');
  return x.file;
}
let socket: WebSocket | undefined, next = 1, tries = 0;
const waiting = new Map<number, { ok: (v: unknown) => void; no: (e: Error) => void }>(), queue: string[] = [];
export const heard: { news: (n: News) => void; frames: (b: ArrayBuffer) => void; link: (up: boolean) => void } = { news: () => {}, frames: () => {}, link: () => {} };
export function connect(): void {
  const s = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/play`);
  s.binaryType = 'arraybuffer';
  socket = s;
  // who is asking comes first, then whatever was waiting
  s.onopen = () => { tries = 0; heard.link(true); for (const m of queue.splice(0)) s.send(m); };
  s.onmessage = (e: MessageEvent<string | ArrayBuffer>) => {
    if (typeof e.data !== 'string') { heard.frames(e.data); return; }
    const x = JSON.parse(e.data) as { id?: number; data?: unknown; error?: string; type?: string };
    if (x.id === undefined) { heard.news(x as unknown as News); return; }
    const w = waiting.get(x.id);
    waiting.delete(x.id);
    if (x.error) w?.no(new Error(x.error)); else w?.ok(x.data);
  };
  s.onclose = () => { for (const w of waiting.values()) w.no(new Error('The connection was lost')); waiting.clear(); heard.link(false); setTimeout(connect, Math.min(4000, 300 * 2 ** tries++)); };
}
export function call<K extends keyof Asked>(cmd: K, ...[args]: Asked[K][0] extends undefined ? [undefined?] : [Asked[K][0]]): Promise<Asked[K][1]> {
  return new Promise((ok, no) => {
    const id = next++, text = JSON.stringify({ id, cmd, args });
    waiting.set(id, { ok: ok as (v: unknown) => void, no });
    if (socket?.readyState === WebSocket.OPEN) socket.send(text); else queue.push(text);
  });
}
