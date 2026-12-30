/** After the match: the time the ending takes on this screen, and the card with the result and the player of the match. The result was saved before. */
import { type RefObject, useEffect, useRef, useState } from 'react';
import type { Best, Ending, LiveEvent, LiveNow, LivePlayer, LiveStart } from '@bl/server/protocol';
import { cupName, isFinal } from '@bl/engine';
import { Crown, Badge } from '../bits.tsx';
import { Figure } from '../figure.tsx';
import { call } from '../net.ts';
import { clubOf, endOver, useApp } from '../state.ts';
import type { Feast } from './ceremony.ts';
import { type Closing, closingAt, endClock } from './fulltime.ts';
import { Scorers } from './graphics.tsx';
import type { Stage } from './stage.ts';
import type { Presentation } from './walkout.ts';
import { worn } from './worn.ts';

/** Seconds the card stays by itself: when he plays with others, and when his next match is called. Alone it stays until he goes on. */
const TOGETHER = 20, CALLED = 8;
export function useEnding(live: LiveStart, now: LiveNow | undefined, how: Presentation, stage: RefObject<Stage | null>): { scene?: Closing; /** seconds until the card goes by itself */ left?: number; /** the next part, or away from here */ on: () => void } {
  const app = useApp(), e = app.ending, on = !!e && !!now, last = now?.pens?.score ?? now?.score, drawn = !!last && last[0] === last[1], alone = !app.place?.lobby || app.place.lobby.people.length < 2, limit = e?.called ? CALLED : alone ? undefined : TOGETHER, [scene, setScene] = useState<Closing>(), [left, setLeft] = useState<number>(), enough = useRef(false), since = useRef<{ card: number; called?: number }>(undefined);
  // what he chose when the whistle went: changing it later does not begin it again
  const wish = useRef(how); if (!on) wish.current = how;
  /** a cup or the league is being celebrated before the card: the stage says whether it can show that */
  const feast = useRef<Feast>(undefined), taken = useRef(false);
  useEffect(() => {
    if (!on) return;
    enough.current = false; since.current = undefined; endClock.heard(undefined); endClock.heard(0);
    const best = e.end.best, off = now.on.map((p) => p.off), first = ([0, 1] as const).map((t) => { const at = now.on.findIndex((p, i) => (i < 11 ? 0 : 1) === t && p.id === best.id && !p.off); return at >= 0 ? at : t * 11 + Math.max(1, now.on.slice(t * 11, t * 11 + 11).findIndex((p, i) => i > 0 && !p.off)); }) as [number, number], captains = ([0, 1] as const).map((t) => { const at = now.on.findIndex((p, i) => (i < 11 ? 0 : 1) === t && p.id === (now.captains ?? live.cards?.map((c) => c.captain))?.[t] && !p.off); return at >= 0 ? at : first[t]; }) as [number, number];
    const title = e.end.title, final = isFinal(live.round) && !drawn; taken.current = false;
    // champions celebrate whatever the score of this match
    const winner = title ? title.side : drawn ? undefined : last![0] > last![1] ? 0 : 1, what: Feast | undefined = title ? (title.trophy ? 'title' : 'party') : final ? 'cup' : undefined;
    feast.current = stage.current?.ending({ winner, first: drawn || what ? captains : first, off, ...(what && { feast: what, lifter: live.cards?.[winner!]?.captain }), ...(what === 'cup' && winner !== live.side && { lost: true }), ...(title && { company: title.squad }) }, wish.current) ? what : undefined;
    return () => { endClock.heard(undefined); setScene(undefined); setLeft(undefined); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on]);
  useEffect(() => {
    if (!on) return;
    const look = () => {
      const s = enough.current ? 'card' : closingAt(endClock.t(), drawn, wish.current, feast.current), at = performance.now(); setScene(s);
      // the photo of the team with the cup is kept, also when he skipped to the card
      // the party has no trophy, so there is nothing to keep
      if (feast.current && feast.current !== 'party' && !taken.current && (s === 'photo' || s === 'card')) { taken.current = true; stage.current?.photograph((image) => { void call('cup.photo', { round: live.round, image }).catch(() => undefined); }); }
      if (s !== 'card') return;
      const x = (since.current ??= { card: at }); if (e?.called) x.called ??= at;
      if (limit === undefined) return;
      const rest = Math.ceil(limit - (at - (e?.called ? x.called! : x.card)) / 1000); setLeft(Math.max(0, rest)); if (rest <= 0) endOver();
    };
    look(); const timer = setInterval(look, 100); return () => clearInterval(timer);
  }, [on, limit, drawn, e?.called]);
  const shows = on ? scene ?? closingAt(0, drawn, wish.current, feast.current) : undefined;
  return { ...(shows && { scene: shows }), ...(left !== undefined && { left }), on: () => { if (shows === 'card') endOver(); else { enough.current = true; setScene('card'); } } };
}
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
export function FullTimeCard({ live, now, log, best, title, people, short, next, left, onNext }: { /** the league has just been won */ title?: Ending['title']; live: LiveStart; now: LiveNow; log: readonly LiveEvent[]; best: Best; people: Map<number, LivePlayer>; short: (n: string) => string; next: string; left?: number; onNext: () => void }) {
  const teams = [clubOf(live.home), clubOf(live.away)] as const, [a, b] = now.stats, own = pct(a.pos, a.pos + b.pos), rows: [string, string | number, string | number][] = [['Possession', `${own}%`, `${100 - own}%`], ['Shots', a.sh, b.sh], ['On target', a.on, b.on], ['Chance quality', a.xg.toFixed(1), b.xg.toFixed(1)], ['Corners', a.cor, b.cor]];
  // the captain of the winners lifts the cup, in place of the player of the match
  const end = now.pens?.score ?? now.score, won = title ? title.side : end[0] > end[1] ? 0 : 1, final = isFinal(live.round) || !!title, side = final ? won : best.side, chosen = final ? live.cards?.[won].captain ?? now.captains?.[won] ?? best.id : best.id;
  const him = people.get(chosen), go = useRef<HTMLButtonElement>(null), goals = Math.max(...([0, 1] as const).map((t) => new Set(log.filter((e) => e.kind === 'goal' && e.side === t).map((e) => e.player)).size)), [first, ...rest] = (him?.name ?? '').split(' '), keeps = him && (live.players[side][0]?.id === him.id || now.on[side * 11]?.id === him.id);
  useEffect(() => { go.current?.focus({ preventScroll: true }); }, []);
  return <div className="over8" onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) onNext(); }}>
    <section className="card8" role="dialog" aria-label="Full time" data-goals={goals > 3 ? 'many' : undefined}>
      <div className="result8">
        <div className="stripe8">{teams.map((c, t) => <i key={c.id} style={worn(live, t as 0 | 1)} />)}</div>
        <p>{now.pens ? <><b>{teams[won].name} win {[end[won], end[1 - won]].join('–')} on penalties</b>, at </> : now.half > 2 ? 'After extra time at ' : 'Full time at '}{clubOf(live.ground ?? live.home).ground}{live.crown !== undefined && (() => { const d = now.score[0] - now.score[1], won = d > 0 ? live.home : live.away; return d !== 0 && won !== live.crown && <>. <b><Crown size={15} title="The Crown" /> 4 points for {clubOf(won).name}</b></>; })()}</p>
        <div className="teams8"><div><Badge club={teams[0]} size={64} /><h2>{teams[0].name}</h2></div><strong className="num">{now.score.join(' – ')}</strong><div><Badge club={teams[1]} size={64} /><h2>{teams[1].name}</h2></div></div>
        <Scorers log={log} people={people} short={short} />
        <dl>{rows.map(([name, x, y]) => <div key={name}><dd className="num">{x}</dd><dt>{name}</dt><dd className="num">{y}</dd></div>)}</dl>
        <button className="go" ref={go} onClick={onNext}>{next}{left !== undefined && <span className="num"> ({left})</span>}</button>
      </div>
      {him && <div className="best8" style={worn(live, side)}>
        <div className="who8"><p>{title ? 'League champions' : final ? `The ${cupName(live.round)} is theirs` : 'Player of the match'}</p><h2>{first}{rest.length > 0 && <><br />{rest.join(' ')}</>}</h2></div>
        <div className="him8" role="img" aria-label={`${him.name} with ${title ? 'the league trophy' : final ? `the ${cupName(live.round)}` : 'the award'}`}><Figure who={him} height={520} clothes={keeps ? live.keepers[side] : live.kits[side]} number={him.number} keeper={!!keeps} captain={!!now.captains?.includes(him.id)} award={final ? 'cup' : true} frame={{ top: 1.98, bottom: 0.88 }} /></div>
        <div className="did8">{final ? <span><b>{short(people.get(best.id)?.name ?? '')}</b>player of the match, {best.rating.toFixed(1)}</span> : <><span><b className="num">{best.rating.toFixed(1)}</b>rating</span>{best.did.map(([n, what]) => <span key={what}><b className="num">{n}{what.startsWith('%') ? '%' : ''}</b>{what.replace(/^% /, '')}</span>)}</>}</div>
      </div>}
    </section>
  </div>;
}
