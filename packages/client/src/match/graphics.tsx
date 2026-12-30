/** The graphics over a match: goals, cards, injuries, substitutions, the man with a chance, and goals elsewhere. Design: `design/matchday-concepts`. */
import { useEffect, useRef, useState } from 'react';
import type { LiveEvent, LiveNow, LivePlayer, LiveStart, PensNow } from '@bl/server/protocol';
import { Crown, Badge, Face, hour, Ovr, plural, when } from '../bits.tsx';
import { clubOf } from '../state.ts';
import { ask, cardReason, chanceFact, type Elsewhere, goalFacts, goalsElsewhere, held, kindOf, nothing, ordinal, type Showing, step } from './queue.ts';
import { worn } from './worn.ts';

/** What a break is called, what comes after it, and the button that ends it */
export const breakOf = (n: Pick<LiveNow, 'after'>): { title: string; next: string; go: string } => (n.after === 'extra' ? { title: 'Level after 90 minutes', next: 'Extra time starts', go: 'Start extra time' } : n.after === 'extra 2' ? { title: 'Half-time in extra time', next: 'The second half of extra time starts', go: 'Play on' } : n.after === 'pens' ? { title: 'Still level: penalties', next: 'The penalties start', go: 'Start the penalties' } : { title: 'Half-time', next: 'The second half starts', go: 'Start the second half' });
interface Shared { live: LiveStart; people: Map<number, LivePlayer>; short: (n: string) => string }

/** What is on the screen now, from the news as it comes in */
export function useGraphics(live: LiveStart, now: LiveNow | undefined): Showing['current'] {
  const [shown, setShown] = useState<Showing>(nothing), before = useRef<LiveNow>(undefined), stopped = !now || now.phase !== 'play', still = useRef(stopped);
  still.current = stopped;
  useEffect(() => { setShown(nothing); before.current = undefined; }, [live]);
  useEffect(() => {
    if (!now) return;
    const t = performance.now(), was = before.current, brothers = new Set(now.shared?.matches.map((m) => m.home)), far = now.minute - (was?.minute ?? now.minute) > 2;
    before.current = now;
    // the rest was played at once: that is what the report is for
    if (now.phase === 'full time') { setShown(nothing); return; }
    const news = now.events.flatMap((e) => { const kind = kindOf(e, now.minute); return kind ? [{ kind, e }] : []; }), others = far ? [] : goalsElsewhere(was?.others, now.others, live.others, clubOf(live.home).division, brothers);
    if (news.length || others.length) setShown((s) => { for (const { kind, e } of news) s = ask(s, kind, e, t); for (const o of others) s = ask(s, 'elsewhere', undefined, t, o); return step(s, t); });
  }, [now, live]);
  useEffect(() => { let last = performance.now(); const timer = setInterval(() => { const t = performance.now(), by = t - last; last = t; setShown((s) => (still.current ? (s.current || s.waiting.length ? held(s, by) : s) : step(s, t))); }, 100); return () => clearInterval(timer); }, []);
  return stopped ? undefined : shown.current;
}

/** The one scoreboard of a match. After a goal the same board opens and says who scored */
export function Scoreboard({ live, now, people, short, log, goal, id }: Shared & { now: LiveNow | undefined; log: readonly LiveEvent[]; goal: LiveEvent | undefined; id: number | undefined }) {
  const who = people.get(goal?.player ?? -1), open = !!goal && !!who, last = useRef<{ e: LiveEvent; who: LivePlayer; id: number | undefined }>(undefined), goals = log.filter((e) => e.kind === 'goal');
  // what it said stays inside while it closes
  if (open) last.current = { e: goal, who, id };
  const [home, away] = [clubOf(live.home), clubOf(live.away)];
  const periodEnd = now && [45, 90, 105, 120][now.half - 1];
  const showAdded = now?.phase === 'play' && periodEnd !== undefined && now.minute >= periodEnd - 1;
  return <>
    <div className="board6">
      <div className="score"><span style={worn(live, 0)}><Badge club={home} size={24} />{home.short}{live.crown === live.home && <Crown />} <Ovr v={home.ovr} title="The team" /></span><b className="num" data-new={open}><span key={now?.score.join()}>{now ? now.score.join(' – ') : '0 – 0'}</span></b><span style={worn(live, 1)}><Ovr v={away.ovr} title="The team" /> {live.crown === live.away && <Crown />}{away.short}<Badge club={away} size={24} /></span><b className="clock num" title={showAdded ? `The referee has indicated at least ${now!.added} minute${now!.added === 1 ? '' : 's'} of added time` : undefined}>{now?.pens ? 'Pens' : <>{now?.minute ?? 0}’{showAdded && <small className="added6">+{now!.added}</small>}</>}</b><span className="hour num" title="The time at the ground">{when(live, true).slice(0, 3)} {now ? hour(now.clock) : live.time}</span></div>
      <div className="more6" data-open={open} aria-hidden={!open}><div>{last.current && <Scored key={last.current.id} {...last.current} live={live} people={people} />}</div></div>
      {now?.pens && <Pens pens={now.pens} live={live} people={people} />}
    </div>
    {goals.length > 0 && !open && !now?.pens && <div className="scorers">{goals.map((g, i) => <span key={i} style={worn(live, g.side)}><b className="num">{g.minute}’</b> {g.player === undefined ? g.text : short(people.get(g.player)?.name ?? '')}</span>)}</div>}
  </>;
}
/** The shoot-out, inside the same board: a row for each team, and who comes next */
function Pens({ pens, live, people }: { pens: PensNow; live: LiveStart; people: Map<number, LivePlayer> }) {
  const last = pens.kicks.at(-1), who = people.get((pens.next ?? last)?.player ?? -1), HOW = { goal: 'scores', save: 'is denied by the keeper', post: 'hits the post', wide: 'misses the goal' } as const;
  return <div className="pens6" aria-label={`Penalties, ${pens.score.join(' to ')}`}>
    {([0, 1] as const).map((t) => { const his = pens.kicks.filter((k) => k.side === t), shown = Math.max(5, his.length + (pens.next?.side === t ? 1 : 0)); return <div key={t} style={worn(live, t)}><i className="bar" /><b className="nm">{clubOf(t ? live.away : live.home).short}</b><span className="dots6">{Array.from({ length: shown }, (_, i) => <i key={i} data-how={his[i] ? (his[i].how === 'goal' ? 'in' : 'out') : pens.next?.side === t && i === his.length ? 'next' : undefined} title={his[i] && `${people.get(his[i].player)?.name}: ${his[i].how === 'goal' ? 'scored' : 'missed'}`} />)}</span><b className="num">{pens.score[t]}</b></div>; })}
    {who && <p><b className="num">{who.number}</b> {who.name}{pens.next ? '' : ` ${HOW[last!.how]}`}</p>}
  </div>;
}
function Scored({ e, who, live, people }: Omit<Shared, 'short'> & { e: LiveEvent; who: LivePlayer }) {
  const second = people.get(e.second ?? -1);
  return <div style={worn(live, e.side)}>
    <div className="who6"><Face who={who} size={52} clothes={keeps(live, who, e.side)} /><b className="num">{who.number}</b><h2>{who.name}</h2><b className="min6 num">{e.minute}’</b></div>
    <div className="facts6">{goalFacts(e, who, second?.name.split(' ').at(-1)).map((f) => <div key={f.label}><b className="num">{f.value}</b><span>{f.label}</span></div>)}</div>
  </div>;
}
const keeps = (live: LiveStart, who: LivePlayer, side: 0 | 1) => (live.players[side][0]?.id === who.id ? live.keepers[side] : live.kits[side]);

/** A small card about our match, or one line about another */
export function Small({ g, live, people, short }: Shared & { g: NonNullable<Showing['current']> }) {
  if (g.other) return <Other o={g.other} />;
  const { side, minute } = g.events[0]!, face = (who: LivePlayer, size: number) => <Face who={who} size={size} clothes={keeps(live, who, side)} />, man = (id?: number) => people.get(id ?? -1), club = clubOf(side ? live.away : live.home);
  if (g.kind === 'sub') return <div className="card6" style={worn(live, side)}>
    <h2><Badge club={club} size={18} />{club.name} {g.events.length > 1 ? 'changes' : 'change'}, {ordinal(Math.max(1, minute))} minute</h2>
    {g.events.map((e, i) => { const on = man(e.player), off = man(e.second); return on && off && (g.events.length > 1 ? <div key={i} className="pair6">{face(on, 32)}<b className="num">{on.number}</b><span>{short(on.name)}</span><em className="up">On</em><b className="num soft">{off.number}</b><span className="soft">{short(off.name)}</span><em className="down">Off</em></div>
      : <div key={i}><div className="on6">{face(on, 48)}<b className="num">{on.number}</b><span>{on.name}</span><em className="up">On</em></div><div className="off6">{face(off, 36)}<b className="num">{off.number}</b><span>{off.name}</span><em className="down">Off</em></div></div>); })}
  </div>;
  return <div className="card6" style={worn(live, side)}>{g.events.map((e, i) => { const who = man(e.player), foul = man(e.second); const why = g.kind === 'inj' ? 'Injured' : `${e.again ? 'Second yellow card' : g.kind === 'red' ? 'Sent off' : 'Booked'}${cardReason(e, foul && short(foul.name)).replace(/^./, (c) => `, ${c}`)}`;
    return who && <div key={i} className="one6" data-k={g.kind}><i>{g.kind === 'inj' ? '+' : ''}</i>{face(who, 52)}<div><h2><span className="num">{who.number}</span> {who.name}</h2><p>{why}, {e.minute}’</p></div><Badge club={club} size={26} /></div>; })}</div>;
}
const Other = ({ o }: { o: Elsewhere }) => { const h = clubOf(o.home), a = clubOf(o.away); return <div className="other6"><b>Goal</b><span><Badge club={h} size={18} />{h.name} <strong className="num">{o.score.join(' – ')}</strong> {a.name}<Badge club={a} size={18} /></span><small className="num">{o.name} {o.minute}’</small></div>; };

/** The man with the chance, from the moment he strikes it */
export function Chance({ id, now, live, people, log }: Omit<Shared, 'short'> & { id: number; now: LiveNow; log: readonly LiveEvent[] }) {
  const who = people.get(id), i = now.on.findIndex((p) => p.id === id);
  if (!who || i < 0) return null;
  return <div className="chance6" style={worn(live, i < 11 ? 0 : 1)}><b className="num">{who.number}</b><div><h2>{who.name}</h2><p>{chanceFact(who, now.on[i]!.goals, log.filter((e) => e.kind === 'goal' && e.second === id).length, ((c) => (c.division === 3 ? c.name : undefined))(clubOf(i < 11 ? live.home : live.away)))}</p></div></div>;
}
/** Okoro 11’, Kenyon 24’, 49’: the scorers of both sides, home on the left */
export function Scorers({ log, people, short }: Omit<Shared, 'live'> & { log: readonly LiveEvent[] }) {
  const goals = log.filter((e) => e.kind === 'goal' && e.player !== undefined);
  if (!goals.length) return null;
  return <div className="scorers6" aria-label={plural(goals.length, 'goal')}>{([0, 1] as const).map((t) => { const men = new Map<number, LiveEvent[]>(); for (const e of goals) if (e.side === t) men.set(e.player!, [...(men.get(e.player!) ?? []), e]); return <ul key={t}>{[...men].map(([id, list]) => <li key={id}>{short(people.get(id)?.name ?? '')} <span className="num">{list.map((e) => `${e.minute}’${e.how === 'penalty' ? ' (pen)' : ''}`).join(', ')}</span></li>)}</ul>; })}</div>;
}
