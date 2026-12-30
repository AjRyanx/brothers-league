/** A page to try out: one goal of each kind, from real matches. `npm run celebrations` makes the goals. The game itself never opens it. */
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { ClubView, LiveEvent, LiveNow, LiveStart } from '@bl/server/protocol';
import { FRAME } from '@bl/server/protocol';
import { Pick } from './bits.tsx';
import { Scoreboard } from './match/graphics.tsx';
import { type Players, playersSetting } from './match/men-files.ts';
import { playback } from './match/playback.ts';
import { Stage } from './match/stage.ts';
import { clubOf, set } from './state.ts';

interface Goal { key: string; live: LiveStart; now: LiveNow; event: LiveEvent; at: number; end: number; kick: number; more: number; frames: string }
const NAMES: Record<string, [string, string]> = {
  'own/celebrate': ['Any other goal, arms up', 'His own favourite, one of seven'], 'own/knees': ['Any other goal, knee slide', 'His own favourite, one of seven'], 'own/plane': ['Any other goal, aeroplane', 'His own favourite, one of seven'],
  'own/hop': ['Any other goal, jump and fist', 'His own favourite, one of seven'], 'own/sky': ['Any other goal, hands to the sky', 'His own favourite, one of seven'], 'own/ear': ['Any other goal, hand behind his ear', 'His own favourite, one of seven'], 'own/belly': ['Any other goal, slide on his front', 'His own favourite, one of seven'],
  plane: ['From distance', '25 metres or more, or a chance under 1 in 10: aeroplane'], three: ['Third goal', 'Three fingers in the air, and everybody mobs him'], pile: ['Late lead or equaliser', 'After the 80th minute: knee slide, and the team piles on'], badge: ['Against a brother', 'He points to his badge'], none: ['Still two behind', 'No celebration: he fetches the ball and runs back'],
};
/** steps a second in a key moment */
const PACE = 6.8;
function Show({ g, long, players, onEnd }: { g: Goal; long: boolean; players: Players; onEnd: () => void }) {
  const box = useRef<HTMLDivElement>(null), stage = useRef<Stage>(null), [board, setBoard] = useState(false), [score, setScore] = useState<LiveNow>(), people = useMemo(() => new Map([...g.live.players.flat(), ...g.live.bench.flat()].map((p) => [p.id, p])), [g]);
  useEffect(() => {
    const raw = Uint8Array.from(atob(g.frames), (c) => c.charCodeAt(0)), size = FRAME.size * 2, count = raw.length / size - g.more, s = new Stage(box.current!, g.live, clubOf(g.live.home));
    stage.current = s; s.players = players; playback.start();
    let head = 4, party = -1, cuts = 0, sent = 0, scored = false, over = false, last = performance.now();
    const before: LiveNow = { ...g.now, score: g.event.score!.map((v, t) => v - (t === g.event.side ? 1 : 0)) as [number, number] };
    s.now(before); setScore(before);
    const push = () => {
      const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
      if (over) return;
      if (party >= 0) { party += dt * PACE; if (party >= g.more) { party = -1; head = g.kick; cuts++; } }
      else if (head < g.end && head + dt * PACE >= g.end) { head = g.end; if (long && g.more) party = 0; else { head = g.kick; cuts++; } }
      else head += dt * PACE;
      if (head >= g.at && !scored) { scored = true; s.now(g.now); setScore(g.now); setBoard(true); setTimeout(() => setBoard(false), 4500); }
      const to = Math.min(count - 1, Math.ceil(head)), extra = party === 0 ? g.more : 0, n = to - sent + 1, h = new Float64Array(FRAME.header), out = new Uint8Array(FRAME.header * 8 + (n + extra) * size);
      h.set([sent, head, 1, now, -1, 0, 0, 0, party, g.end, extra, cuts]);
      out.set(new Uint8Array(h.buffer)); out.set(raw.subarray(sent * size, (to + 1) * size), FRAME.header * 8); if (extra) out.set(raw.subarray(count * size), FRAME.header * 8 + n * size);
      playback.push(out.buffer); sent = to + 1;
      if (head >= count - 1) { over = true; onEnd(); }
    }, timer = setInterval(push, 50);
    return () => { clearInterval(timer); s.end(); stage.current = null; };
    // a new goal is a new page: see its key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (stage.current) stage.current.players = players; }, [players]);
  return <div className="stage" ref={box}><Scoreboard live={g.live} now={score} people={people} short={(n) => n.split(' ').at(-1)!} log={score === g.now ? [g.event] : []} goal={board ? g.event : undefined} id={0} /></div>;
}
function Page({ goals }: { goals: Goal[] }) {
  const [k, setK] = useState(0), [turn, setTurn] = useState(0), [long, setLong] = useState(true), [players, setPlayers] = useState<Players>(playersSetting.get), [over, setOver] = useState(false), g = goals[k]!, go = (n: number) => { setK(n); setTurn((t) => t + 1); setOver(false); };
  return <div className="match">
    <Show key={turn} g={g} long={long} players={players} onEnd={() => setOver(true)} />
    <div className="controls">
      <button className="go" onClick={() => go(k)}>Play it again</button>
      <label>Length<Pick label="Length" value={long ? 1 : 0} options={[[1, 'With room', 'Three seconds longer, when the half has time for it'], [0, 'No room']]} onChange={(v) => { setLong(v === 1); go(k); }} /></label>
      <label>Players<Pick label="Players" value={players} options={[['3d', '3D'], ['drawn', 'Drawn']]} onChange={setPlayers} /></label>
      {over && <span className="end">That was it.</span>}
    </div>
    <aside><h2 style={{ margin: '4px 0 10px' }}>One goal of each kind</h2>
      {goals.map((q, i) => <button key={q.key} className="bt" aria-pressed={i === k} style={{ display: 'block', width: '100%', textAlign: 'left', whiteSpace: 'normal', marginBottom: 8, ...(i === k && { borderColor: 'var(--club)', boxShadow: '0 0 0 1px var(--club)' }) }} onClick={() => go(i)}>{NAMES[q.key]![0]}<br /><span className="small soft" style={{ fontWeight: 400 }}>{NAMES[q.key]![1]}</span></button>)}
    </aside>
  </div>;
}
const data = (await (await fetch('/celebrations.json')).json()) as { size: number; clubs: ClubView[]; goals: Goal[] };
set({ clubs: new Map(data.clubs.map((c) => [c.id, c])) });
createRoot(document.getElementById('root')!).render(<StrictMode>{data.size === FRAME.size ? <Page goals={data.goals} /> : <p>These goals are from an older version. Run: npm run celebrations</p>}</StrictMode>);
