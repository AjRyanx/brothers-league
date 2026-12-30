/** A browser for the tests, as the server sees it */
import { WebSocket } from 'ws';
import type { Asked, LiveNow, LobbyView, Place, Recap } from '../src/protocol.ts';

export interface Said { recap?: Recap; now?: LiveNow; id?: number; data?: unknown; error?: string; type?: string; place?: Place }
export class Screen {
  readonly heard: string[] = []; readonly w: WebSocket; #n = 0; shut = false;
  private constructor(w: WebSocket) { this.w = w; w.on('message', (m, binary) => { if (!binary) this.heard.push(String(m)); }); w.on('close', () => { this.shut = true; }); }
  static at(address: string, headers: Record<string, string> = {}): Promise<Screen> { return new Promise((ok, bad) => { const w = new WebSocket(`${address.replace('http', 'ws')}/play`, { headers }), s = new Screen(w); w.on('open', () => ok(s)); w.on('error', bad); }); }
  get said(): Said[] { return this.heard.map((t) => JSON.parse(t) as Said); }
  /** Half a minute: the whole suite at once makes the computer slow, and no test measures speed with this */
  async until<T>(f: () => T | undefined): Promise<T> { for (const end = Date.now() + 30_000; Date.now() < end;) { const v = f(); if (v) return v; await new Promise((r) => setTimeout(r, 5)); } throw new Error('waited too long'); }
  async ask<K extends keyof Asked>(cmd: K, args?: Asked[K][0]): Promise<Asked[K][1]> { const id = ++this.#n; this.w.send(JSON.stringify({ id, cmd, args, seat: 1, local: true })); const a = await this.until(() => this.said.find((x) => x.id === id)); if (a.error) throw new Error(a.error); return a.data as Asked[K][1]; }
  get lobby(): LobbyView | undefined { return this.said.filter((x) => x.type === 'place').at(-1)?.place?.lobby; }
}
