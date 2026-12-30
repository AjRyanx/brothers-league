/** What do the commentators say? Plays real matches through the server and them, and writes down every word with its time. npm run commentary -- [seed] [matches=1] */
import { assistantSheet, choiceOf, makeWorld, openRound, type Ready, startSeason } from '@bl/engine';
import { createRng } from '@bl/shared';
import { LiveMatch } from '../../server/src/live.ts';
import type { LiveNow, LiveStart } from '../../server/src/protocol.ts';
import { Booth, type OnBall } from '../../client/src/match/commentary.ts';
import { script } from '../commentary/script.ts';

const seed = process.argv[2] ?? 'a', many = Number(process.argv.find((a) => a.startsWith('matches='))?.slice(8) ?? 1);
const lines = new Map(script().map((l) => [l.id, l])), index = Object.fromEntries([...lines].map(([id, l]) => [id, 0.35 + l.text.length * 0.062]));
export function listen(name: string, said: string[] = []) {
  const s = startSeason(makeWorld(createRng(name), name), 1, [10]), x = assistantSheet(s, 10), r = openRound(s, new Map([[10, choiceOf(s, 10, x)]])).find((g) => g.home === 10 || g.away === 10) as Ready, g = new LiveMatch(r, r.home === 10 ? 0 : 1, x);
  const men = ([0, 1] as const).map((t) => r.sheets[t].xi.map((p) => ({ id: p.id!, name: p.n }))), bench = ([0, 1] as const).map((t) => (r.sheets[t].bench ?? []).map((p) => ({ id: p.id!, name: p.n }))), club = (id: number) => s.world.clubs.find((c) => c.id === id)!;
  let t = 0, heard = 0, talk = 0, cut = 0, end = 0, seen = 0; const o: string[] = [], rng = createRng(`${name}/voice`).stream('voice');
  const booth = new Booth({ say: (id) => { const l = lines.get(id)!; end = t + index[id]!; heard++; talk += index[id]!; o.push(`${String(Math.floor(t / 60)).padStart(2)}:${(t % 60).toFixed(1).padStart(4, '0')} ${String(Math.floor(g.now(9999).minute)).padStart(3)}'  ${l.who === 'co' ? '        ' : ''}${l.mood === 'shout' ? l.text.toUpperCase() : l.text}`); }, hush: () => { cut++; talk -= Math.max(0, end - t); o[o.length - 1] += ' --'; } },
    index, { home: r.home, away: r.away, players: men, bench, time: '15:00', attendance: 20000 } as unknown as LiveStart, { club: (id) => club(id).name, ground: club(r.home).ground }, said, () => rng.next());
  const dt = 0.05; let head = g.head, news = 0;
  booth.now({ ...g.now(9999), phase: 'walk-out' }); for (; t < 22; t += dt) booth.tick(dt);
  while (!g.over && t < 1500) {
    g.advance(dt); t += dt;
    const cues = g.cues(head); head = g.head;
    if (process.argv.includes('events')) for (const c of cues) if (!['won', 'clear', 'cross', 'past'].includes(c.kind)) o.push(`                                                        <${c.kind} ${c.side} ${c.what ?? ''} ${c.big ? 'big' : ''} ${c.metres ?? ''} ${c.how ?? ''} ${c.from ?? ''}>`);
    if (cues.length) booth.cues(cues); const f = g.frame(Math.floor(g.head)), i = f[48]!, x = f[44]! / 100;
    if (t - news > 0.25) { news = t; const n: LiveNow & { seen: number } = g.now(seen); seen = n.seen; booth.now(n); }
    if (g.phase === 'half-time') { for (const u = t + 14; t < u; t += dt) booth.tick(dt); g.resume(); continue; }
    booth.tick(dt, i < 0 || g.replay ? undefined : ({ id: g.now(9999).on[i]!.id, side: i < 11 ? 0 : 1, left: i < 11 ? 105 - x : x, aside: Math.abs(f[45]! / 100 - 34) } satisfies OnBall));
  }
  booth.now(g.now(9999)); for (const u = t + 22; t < u; t += dt) booth.tick(dt);
  return { o, heard, talk, cut, t, said: booth.said };
}
if (import.meta.main) {
  let said: string[] = [];
  for (let i = 0; i < many; i++) { const r = listen(many > 1 ? `${seed}${i}` : seed, said); said = r.said; if (many === 1) console.log(r.o.join('\n')); console.log(`${r.heard} recordings in ${(r.t / 60).toFixed(1)} minutes, somebody talks ${Math.round((r.talk / r.t) * 100)}% of the time, ${r.cut} broken off`); }
}
