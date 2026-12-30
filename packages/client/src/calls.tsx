/** A page to try out: one decision of the referee of each kind, from real matches. `npm run referee` makes them. The game itself never opens it. */
import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { ClubView, LiveNow, LiveStart } from '@bl/server/protocol';
import { FOULS, FRAME } from '@bl/server/protocol';
import { Pick } from './bits.tsx';
import { Scoreboard, Small, useGraphics } from './match/graphics.tsx';
import { playersSetting } from './match/men-files.ts';
import { playback } from './match/playback.ts';
import { Stage } from './match/stage.ts';
import { clubOf, set } from './state.ts';

type Facts = Record<'force' | 'chance' | 'holds' | 'air' | 'earlier' | 'speed' | 'behind', number>;
interface Call { key: string; live: LiveStart; news: [number, LiveNow][]; at: number; facts: Facts; by: string; on: string; ruling: { outcome: string; why?: string; card?: string; for?: string }; frames: string }
interface Limits { fair: number; reckless: number; excess: number }
const NAMES: Record<string, [string, string]> = {
  free: ['Trips him', 'Free kick, no card'], slide: ['Slides into him', 'Free kick, no card'], hold: ['Pulls his shirt', 'Free kick, no card'], air: ['Foul in the air', 'Free kick, no card'], reckless: ['Reckless foul', 'Yellow card'], promising: ['Stops a promising attack', 'Yellow card'], persistent: ['One foul too many', 'Yellow card for his fourth foul since the last one'],
  advantage: ['Advantage', 'No whistle, arms out, play goes on'], later: ['Advantage, card later', 'He is booked when the ball is out of play'], back: ['Advantage comes to nothing', 'Back to the foul within a few seconds'],
  penalty: ['Penalty', 'He went for the ball'], 'penalty held': ['Penalty for holding', 'He did not go for the ball'], chance: ['Denies a clear chance', 'Red card'], dangerous: ['Dangerous tackle', 'Red card: serious foul play'], second: ['Second yellow card', 'Yellow, then red'],
};
/** steps a second: a passage of play as it is seen in a match, and how slow it is from close by */
const PACE = 5.4, SLOW = 0.22, STANDS = 1.8, TEMPO = 6.8;
/** the foul in the pictures: who, whom, how, when, and where he comes from */
interface Foul { by: number; on: number; kind: (typeof FOULS)[number]; at: number; way: [number, number]; side: 'behind' | 'the front' | 'the side' }
function foulOf(g: Call): { raw: Uint8Array; count: number; foul: Foul | undefined } {
  const raw = Uint8Array.from(atob(g.frames), (c) => c.charCodeAt(0)), all = new Int16Array(raw.buffer), S = FRAME.size, count = all.length / S, f = (i: number, k: number) => all[i * S + k]!;
  let at = -1; for (let i = 0; i <= g.at; i++) if (f(i, FRAME.foul) && f(i, FRAME.foul + 3) === 0) at = i;
  if (at < 3) return { raw, count, foul: undefined };
  const by = f(at, FRAME.foul) - 1, on = f(at, FRAME.foul + 1) - 1, dx = f(at, on * 2) - f(at, by * 2), dy = f(at, on * 2 + 1) - f(at, by * 2 + 1), d = Math.hypot(dx, dy) || 1, vx = f(at, on * 2) - f(at - 2, on * 2), vy = f(at, on * 2 + 1) - f(at - 2, on * 2 + 1), v = Math.hypot(vx, vy), along = v > 40 ? (dx * vx + dy * vy) / d / v : 0;
  return { raw, count, foul: { by, on, kind: FOULS[f(at, FRAME.foul + 2) - 1]!, at, way: [dx / d, dy / d], side: along > 0.6 ? 'behind' : along < -0.6 ? 'the front' : 'the side' } };
}
const last = (n: string) => n.split(' ').at(-1)!;
/** The foul in words: what he does, how bad it is, and what the Laws make of it */
function reasons(g: Call, foul: Foul | undefined, l: Limits): { what: string; why: string; gets: string } {
  const a = last(g.by), b = last(g.on), { force, chance, earlier } = g.facts, side = foul?.side ?? 'the side', card = g.ruling.card, why = g.ruling.for ?? g.ruling.why, bad = force >= l.excess ? 'with excessive force' : force >= l.reckless ? 'without any care for him' : 'too late';
  const what = foul?.kind === 'hold' ? `${a} does not go for the ball. He takes ${b} by the shirt and pulls him back.` : foul?.kind === 'shove' ? `They go for the same ball. ${a} runs into ${b} from ${side} instead of playing it.` : foul?.kind === 'trip' ? `${a} goes in from ${side}, ${bad}. He misses the ball and kicks ${b}’s leg.` : `${a} slides in from ${side}, ${bad}. He misses the ball and takes ${b}’s legs.`;
  const law = foul?.kind === 'hold' ? 'Holding an opponent is always a foul.' : force >= l.excess ? 'It puts the other man in danger: serious foul play.' : force >= l.reckless ? 'It is more than careless: he does not think of the danger. That is reckless.' : 'It is careless, no more: a foul, and by itself no card.';
  const penalty = g.ruling.outcome === 'penalty', more = why === 'chance' ? ` ${b} had a clear chance to score, and nobody else could have stopped him.` : why === 'promising' ? ` It stops a promising attack.` : why === 'persistent' ? ` It is his ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth'][earlier] ?? 'next'} foul without a card.` : penalty && chance ? ' It stops a good chance, but the penalty gives that back, and he went for the ball.' : '';
  const start = penalty ? 'Penalty' : g.key === 'back' ? 'First advantage, and a free kick when nothing comes of it' : g.ruling.outcome === 'advantage' ? 'Advantage: his team is better off if play goes on' : 'Free kick';
  return { what, why: law + more, gets: `${start}${card === 'second' ? ', a second yellow card and so a red one' : card ? `, ${card} card` : ', no card'}.` };
}
/** How hard it was, against the lines of the referee */
function Force({ force, l }: { force: number; l: Limits }) {
  const top = l.excess * 1.25, x = (v: number) => `${Math.min(100, (v / top) * 100)}%`, zones: [string, number, number, string][] = [['Fair', 0, l.fair, '#7d8a80'], ['Careless', l.fair, l.reckless, '#4f9a68'], ['Reckless', l.reckless, l.excess, '#e2b007'], ['Dangerous', l.excess, top, '#c8202b']];
  return <div role="img" aria-label={`How hard: ${zones.find((z) => force < z[2])?.[0] ?? 'Dangerous'}`} style={{ margin: '10px 0 4px' }}>
    <div style={{ position: 'relative', height: 10, display: 'flex' }}>{zones.map(([n, a, b, c]) => <span key={n} style={{ width: `${((b - a) / top) * 100}%`, background: c, height: 10 }} />)}<span style={{ position: 'absolute', left: x(force), top: -4, width: 3, height: 18, marginLeft: -1.5, background: 'currentColor' }} /></div>
    <div className="small soft" style={{ display: 'flex' }}>{zones.map(([n, a, b]) => <span key={n} style={{ width: `${((b - a) / top) * 100}%`, overflow: 'visible', whiteSpace: 'nowrap', fontSize: 11 }}>{n}</span>)}</div>
  </div>;
}
type Shown = 'both' | 'close' | 'match';
function Show({ g, shown }: { g: Call; shown: Shown }) {
  const box = useRef<HTMLDivElement>(null), [now, setNow] = useState<LiveNow>(g.news[0]![1]), [near, setNear] = useState(false), people = useMemo(() => new Map([...g.live.players.flat(), ...g.live.bench.flat()].map((p) => [p.id, p])), [g]), graphic = useGraphics(g.live, now), said = reasons(g, useMemo(() => foulOf(g).foul, [g]), data.limits);
  useEffect(() => {
    const { raw, count, foul } = foulOf(g), size = FRAME.size * 2, s = new Stage(box.current!, g.live, clubOf(g.live.home));
    s.players = playersSetting.get(); playback.start(); s.now(g.news[0]![1]);
    // as in a match, then the foul again from close by, and then on to what comes of it
    const end = count - 1, over = foul ? Math.min(end, foul.at + 9) : end, again = foul && { from: Math.max(2, foul.at - 7), to: Math.min(end, foul.at + 9), close: true }, parts: { from: number; to: number; close: boolean }[] = !again || shown === 'match' ? [{ from: 2, to: end, close: false }] : shown === 'close' ? [again] : [{ from: 2, to: over, close: false }, again, { from: over, to: end, close: false }];
    let part = -1, head = 0, sent = 0, told = 1, stands = 0, cuts = 0, clock = performance.now(), p = parts[0]!;
    const begin = () => { part = shown === 'close' ? 0 : part + 1; p = parts[part]!; head = p.from; sent = Math.max(0, Math.floor(head) - 3); stands = p.close ? STANDS : 0; cuts++; playback.start(); s.near = p.close ? { by: foul!.by, on: foul!.on, way: foul!.way } : undefined; s.slow = p.close ? (SLOW * PACE) / TEMPO : undefined; setNear(p.close); };
    begin();
    const timer = setInterval(() => {
      const t = performance.now(), dt = Math.min(0.2, (t - clock) / 1000); clock = t;
      if (p.close && head >= foul!.at && stands > 0) { head = foul!.at; stands -= dt; /* what is on the screen is a moment behind */ s.halt = stands < STANDS - 0.25 && stands > 0; if (!s.halt) s.slow = stands > 0 ? 0.001 : (SLOW * PACE) / TEMPO; }
      else { head = Math.min(p.to, head + dt * PACE * (p.close ? SLOW : 1)); if (p.close && stands > 0) head = Math.min(head, foul!.at); if (head >= p.to && (part < parts.length - 1 || shown === 'close')) begin(); }
      if (!p.close) while (g.news[told] && g.news[told]![0] <= head) { const w = g.news[told++]![1]; s.now(w); setNow(w); }
      const to = Math.min(end, Math.ceil(head) + 4), n = Math.max(0, to - sent + 1), h = new Float64Array(FRAME.header), out = new Uint8Array(FRAME.header * 8 + n * size);
      /* 1: slow enough to see what everybody does, as in a real passage of play */ h.set([sent, head, 1, t, -1, 0, 0, 0, -1, 0, 0, cuts]); out.set(new Uint8Array(h.buffer)); out.set(raw.subarray(sent * size, (to + 1) * size), FRAME.header * 8); playback.push(out.buffer); sent = Math.max(sent, to + 1);
    }, 50);
    return () => { clearInterval(timer); s.end(); };
    // another decision is a new page: see its key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div className="stage" ref={box}><Scoreboard live={g.live} now={now} people={people} short={last} log={[]} goal={undefined} id={0} />{near ? <div style={{ position: 'absolute', left: 0, right: 0, bottom: 28, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}><p style={{ margin: '0 24px', padding: '10px 18px', maxWidth: 620, background: 'rgba(12, 18, 15, 0.86)', color: '#fff', borderRadius: 6, fontSize: 17, lineHeight: 1.35 }}>{said.what}</p></div> : graphic && graphic.kind !== 'goal' && <Small key={graphic.key} g={graphic} live={g.live} people={people} short={last} />}</div>;
}
function Page({ calls }: { calls: Call[] }) {
  const [k, setK] = useState(Math.max(0, calls.findIndex((c) => c.key === decodeURIComponent(location.hash.slice(1))))), [turn, setTurn] = useState(0), [shown, setShown] = useState<Shown>('both'), g = calls[k]!, go = (n: number) => { setK(n); setTurn((t) => t + 1); }, said = g.news.flatMap(([, w]) => w.events.map((e) => `${e.minute}’ ${e.text}`)), r = reasons(g, useMemo(() => foulOf(g).foul, [g]), data.limits);
  return <div className="match">
    <Show key={turn} g={g} shown={shown} />
    <div className="controls"><button className="go" onClick={() => go(k)}>Play it again</button><label>Show<Pick label="Show" value={shown} options={[['both', 'Match and close up', 'As in a match, and then the foul again from close by'], ['close', 'Close up', 'Only the foul, slow, again and again'], ['match', 'Match', 'As you would see it in a match']]} onChange={(v) => { setShown(v as Shown); go(k); }} /></label></div>
    <aside>
      <h2 style={{ margin: '4px 0 6px' }}>{NAMES[g.key]![0]}</h2>
      <h3 className="lh">What he does</h3><p>{r.what}</p>{!g.facts.holds && <Force force={g.facts.force} l={data.limits} />}
      <h3 className="lh">Why it is a foul</h3><p>{r.why}</p>
      <h3 className="lh">What he gives</h3><p>{r.gets}</p>
      <h2 style={{ margin: '18px 0 10px' }}>One decision of each kind</h2>
      {calls.map((q, i) => <button key={q.key} className="bt" aria-pressed={i === k} style={{ display: 'block', width: '100%', textAlign: 'left', whiteSpace: 'normal', marginBottom: 8, ...(i === k && { borderColor: 'var(--club)', boxShadow: '0 0 0 1px var(--club)' }) }} onClick={() => go(i)}>{NAMES[q.key]![0]}<br /><span className="small soft" style={{ fontWeight: 400 }}>{NAMES[q.key]![1]}</span></button>)}
      {said.length > 0 && <><h3 className="lh">What the match says</h3>{said.map((x, i) => <p key={i} className="small">{x}</p>)}</>}
    </aside>
  </div>;
}
const data = (await (await fetch('/referee.json')).json()) as { size: number; limits: Limits; clubs: ClubView[]; calls: Call[] };
set({ clubs: new Map(data.clubs.map((c) => [c.id, c])) });
createRoot(document.getElementById('root')!).render(<StrictMode>{data.size === FRAME.size ? <Page calls={data.calls} /> : <p>These are from an older version. Run: npm run referee</p>}</StrictMode>);
