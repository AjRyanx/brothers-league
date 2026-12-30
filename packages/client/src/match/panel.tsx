/** The panel beside a match: who plays, who could come on and what he would bring, the shape, the numbers and the other scores */
import { Chances, seenChances } from './chances.tsx';
import { type CSSProperties, type ReactNode, useEffect, useMemo, useState } from 'react';
import { cupName, isCup, slotsOf } from '@bl/engine';
import type { LiveNow, LivePlayer, LiveStart, PlayerRow } from '@bl/server/protocol';
import { Badge, Bar, Diff, ending, Face, Level, Ovr, Pick, plural, StatBars, when, Why } from '../bits.tsx';
import { call } from '../net.ts';
import { sign } from '../screens/club.tsx';
import { clubOf, deepOf, fail, lookAt, useApp } from '../state.ts';
import { Board, FormSelect, isMoment, JobPanel, type Man, Moments, PHASE, type Phase, swapMen } from '../tactics.tsx';
import { Scorers } from './graphics.tsx';
import { useTries } from '../tries.ts';
import type { Sheet } from '../types.ts';

/** A change that waits for his yes. A substitution can't be taken back. */
export interface Move { a: number; b: number; sub: boolean; text: ReactNode }
type On = LiveNow['on'][number];
const marks = (p: On): ReactNode => <>{p.goals > 0 && <span className="scored num" title={plural(p.goals, 'goal')}><i className="ball" />{p.goals > 1 && p.goals}</span>}{p.yellow && <i className="cardy" title="Booked" />}{p.off && <i className="cardy red" title="Sent off" />}{p.hurt && <b className="tag down">Hurt</b>}</>;
const Rating = ({ p }: { p: On }) => <b className={`num rate ${p.rating >= 7.2 ? 'up' : p.rating < 5.8 ? 'down' : ''}`} title="Match rating">{p.rating.toFixed(1)}</b>;
const Energy = ({ v }: { v: number }) => <span className="en num" title={`${v}% energy`}><Bar v={v} />{v}</span>;

/** Everything about his own men: the squad once, and what a changed team would bring, asked when it is needed */
export function useSquad(live: LiveStart, sheet: Sheet | undefined, own: Sheet | undefined, picked: number | undefined) {
  const me = live.side ? live.away : live.home, [rows, setRows] = useState<PlayerRow[]>([]);
  useEffect(() => { if (!live.watching) call('squad', { club: me }).then(setRows).catch(fail); }, [live, me]);
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]), slot = picked === undefined || !own ? -1 : own.xi.indexOf(picked);
  const wanted = !own || !sheet ? [] : [own, sheet, ...(picked === undefined ? [] : slot < 0 ? own.xi.map((id) => swapMen(own, picked, id)) : [...own.bench, ...own.xi.filter((id) => id !== picked)].map((id) => swapMen(own, picked, id)))];
  const tried = useTries(wanted, `${live.round}/${live.home}`);
  return { byId, slot, tried, now: own && tried(own), next: sheet && tried(sheet) };
}
export type Squad = ReturnType<typeof useSquad>;

export type ManTab = 'job' | 'own' | 'swap';
export function TeamTab({ live, now, own, sheet, squad, people, short, picked, sub, onSub, onPick, onMove, onDraft }: { live: LiveStart; now: LiveNow; own: Sheet; sheet: Sheet; squad: Squad; people: Map<number, LivePlayer>; short: (n: string) => string; picked?: number; /** what the panel of one man shows */ sub: ManTab; onSub: (t: ManTab) => void; onPick: (id?: number) => void; onMove: (m: Move) => void; onDraft: (s: Sheet) => void }) {
  const { byId, slot, tried } = squad, t = squad.now, side = live.side, mine = now.on.slice(side * 11, side * 11 + 11), slots = slotsOf(own.base), left = 5 - now.subs[side], keeper = (id: number) => byId.get(id)?.position === 'GK', spare = own.bench.some(keeper);
  const clothes = (id: number, i = -1) => (i === 0 || (i < 0 && keeper(id)) ? live.keepers[side] : live.kits[side]), face = (id: number, size: number, i = -1) => <Face who={people.get(id)!} size={size} clothes={clothes(id, i)} />, name = (id: number) => short(people.get(id)!.name), level = (i: number) => t?.players[i]?.level;
  /** a keeper goes in goal, and nobody else, unless there is no other left */
  const may = (id: number, i: number) => (i === 0 ? keeper(id) || !spare : !keeper(id));
  const step = (d: number) => <b className="step"><Diff v={d} says /></b>;
  const come = (on: number, i: number, d: number) => onMove({ a: mine[i]!.id, b: on, sub: true, text: <><b>{name(on)}</b> on for <b>{name(mine[i]!.id)}</b> at {slots[i]} {step(d)}</> });
  const known = (id: number) => { const r = byId.get(id); return r ? [r.position, ...r.others].join(', ') : ''; };
  const top = (id: number, i: number, sub: ReactNode, v?: number) => <div className="top">{face(id, 52, i)}<div><h2><b>{people.get(id)!.name}</b> {v !== undefined && <Ovr v={v} />}</h2><span className="soft num">{sub}</span></div><button className="shut" aria-label="Close" onClick={() => onPick()}>×</button></div>;

  if (picked !== undefined && slot < 0 && own.bench.includes(picked)) {
    const r = byId.get(picked), places = mine.flatMap((p, i) => { const x = p.off || !may(picked, i) ? undefined : tried(swapMen(own, picked, p.id))?.players[i]; return x ? [{ p, i, v: x.level, d: Math.round(x.level) - Math.round(level(i) ?? x.level) }] : []; }).sort((a, b) => b.d - a.d || b.v - a.v).slice(0, 6);
    return <div className="selected">{top(picked, -1, <>{known(picked)}{r && `, ${r.energy}% energy`}</>, r?.ovr)}
      {left < 1 ? <p className="soft">You have made all five substitutions.</p> : <><div className="lh row sp"><h3>He could come on for</h3><span className="soft small">What he would show</span></div>
        <ul className="men">{places.map(({ p, i, v, d }) => <li key={p.id}><button className="could" onClick={() => come(picked, i, d)}>{face(p.id, 28, i)}<span className="nm">{name(p.id)}{marks(p)}<small className="num">{slots[i]}, {p.energy}% energy, {p.rating.toFixed(1)}</small></span>{step(d)}<Ovr v={v} title={`What he would show at ${slots[i]}`} /></button></li>)}</ul></>}
    </div>;
  }
  if (picked !== undefined && slot >= 0) {
    const p = mine[slot]!, m = t?.players[slot], was = m?.level;
    const others = own.bench.flatMap((id) => { const x = may(id, slot) ? tried(swapMen(own, picked, id))?.players[slot] : undefined; return x ? [{ id, v: x.level, d: Math.round(x.level) - Math.round(was ?? x.level) }] : []; }).sort((a, b) => b.v - a.v);
    const places = slot === 0 || !t ? [] : own.xi.flatMap((id, i) => { const x = i === 0 || i === slot || mine[i]!.off ? undefined : tried(swapMen(own, picked, id)); return x ? [{ id, i, d: x.overall - t.overall }] : []; }).sort((a, b) => b.d - a.d).slice(0, 3);
    return <div className="selected">{top(picked, slot, <>{slots[slot]}, {p.energy}% energy, rating {p.rating.toFixed(1)}{marks(p)}</>, was)}
      <Why r={m?.helps} good /><Why r={m?.hurts} good={false} />
      <Pick label="What to do with him" value={sub} options={[['job', 'His role'], ...(slot ? [['own', 'Only for him'] as const] : []), ['swap', 'Replace']]} onChange={onSub} />
      {sub !== 'swap' ? <JobPanel part={sub} sheet={sheet} slot={slot} name={(i) => name(sheet.xi[i]!)} onChange={onDraft} /> : p.off ? <p className="soft lh">He has been sent off, and nobody may come on for him.</p> : <>
        <div className="lh row sp"><h3>Bring on for him</h3><span className="soft small">What he would show at {slots[slot]}</span></div>
        {left < 1 ? <p className="soft">You have made all five substitutions.</p> : <ul className="men">{others.map(({ id, v, d }) => <li key={id}><button className="could" onClick={() => come(id, slot, d)}>{face(id, 28)}<span className="nm">{name(id)}<small className="num">{known(id)}, {byId.get(id)?.energy}% energy</small></span>{step(d)}<Ovr v={v} title={`What he would show at ${slots[slot]}`} /></button></li>)}</ul>}
        {places.length > 0 && <><div className="lh row sp"><h3>Change places with</h3><span className="soft small">Effect on the team</span></div>
          <ul className="men">{places.map(({ id, i, d }) => <li key={id}><button className="could" onClick={() => onMove({ a: picked, b: id, sub: false, text: <><b>{name(picked)}</b> and <b>{name(id)}</b> change places</> })}>{face(id, 28, i)}<span className="nm">{name(id)}<small>{slots[i]}</small></span>{Math.abs(d) < 0.05 ? <b className="soft">0</b> : <Diff v={d} />}</button></li>)}</ul></>}</>}
    </div>;
  }
  const gone = [...live.players[side], ...live.bench[side]].filter((p) => !own.xi.includes(p.id) && !own.bench.includes(p.id) && !mine.some((q) => q.id === p.id));
  return <>
    <p className="small soft roomy">Click a man to change his role or instructions, or to replace him.</p>
    <div className="cols on"><span>On the pitch</span><span title="What he shows in this place today">Level</span><span>Energy</span><span title="How he has played in this match">Rating</span></div>
    <ul className="men live">{mine.map((p, i) => <li key={p.id}><button className="on" aria-pressed={false} onClick={() => onPick(p.id)}><i className="slot">{slots[i]}</i>{face(p.id, 26, i)}<span className="nm"><span>{name(p.id)}</span>{marks(p)}</span>{level(i) === undefined ? <span /> : <Ovr v={level(i)!} title={`What he shows at ${slots[i]} today`} />}<Energy v={p.energy} /><Rating p={p} /></button></li>)}</ul>
    <div className="cols on"><span>Bench <span className="left5" title="Substitutions left">{Array.from({ length: 5 }, (_, i) => <i key={i} data-left={i < left} />)}</span> <em className="num">{left ? `${left} left` : 'none left'}</em></span><span title="What he is showing now, in his own position">Level</span><span>Energy</span><span title="Average rating this season">Season</span></div>
    <ul className="men live">{own.bench.map((id) => { const r = byId.get(id); return people.has(id) && <li key={id}><button className="on" disabled={left < 1} onClick={() => onPick(id)}><i className="slot">{r?.position}</i>{face(id, 26)}<span className="nm"><span>{name(id)}</span>{r && r.others.length > 0 && <small>{r.others.slice(0, 2).join(', ')}</small>}</span>{r ? <><Level p={r} /><Energy v={r.energy} /><b className="num rate soft" title={`${plural(r.apps, 'match', 'matches')}, ${plural(r.goals, 'goal')}`}>{r.apps ? r.rating.toFixed(1) : '–'}</b></> : null}</button></li>; })}</ul>
    {left > 0 && <label className="tick"><input type="checkbox" checked={!!now.autoSub} onChange={(e) => void call('live.autoSub', { on: e.target.checked })} /> Auto-substitutions (assistant handles tired or injured players)</label>}
    {gone.length > 0 && <p className="small soft gone5">Taken off: {gone.map((p) => short(p.name)).join(', ')}</p>}
  </>;
}

export function ShapeTab({ live, sheet, own, squad, men, picked, onPick, onRole, onDraft }: { live: LiveStart; sheet: Sheet; own: Sheet; squad: Squad; men: Map<number, Man>; picked?: number; onPick: (id?: number) => void; /** opens his role in the Team tab */ onRole: (id: number) => void; onDraft: (s: Sheet) => void }) {
  const [phase, setPhase] = useState<Phase>('base'), x = { ...sheet, xi: own.xi, captain: own.captain }, with3 = new Map([...men].map(([id, m]) => { const i = own.xi.indexOf(id), a = squad.now?.players[i], b = squad.next?.players[i] ?? a; return [id, { ...m, ...(b && { levels: b.levels, diffs: b.levels.map((v, k) => v - (a?.levels[k] ?? v)) as [number, number, number] }) }]; }));
  return <><div className="phases" role="group" aria-label="Your three formations">{(['base', 'formIn', 'form'] as const).map((f) => <div key={f} className={phase === f || (f === 'form' && isMoment(phase)) ? 'on' : ''}><button aria-pressed={phase === f || (f === 'form' && isMoment(phase))} onClick={() => setPhase(f)}><span>{f === 'form' ? 'Without it' : PHASE[f]}</span></button><FormSelect bare sheet={sheet} phase={f} onFocus={() => setPhase(f)} onChange={(s) => { setPhase(f); onDraft(s); }} /></div>)}</div>
    {(phase === 'form' || isMoment(phase)) && <Moments sheet={sheet} phase={phase} onPhase={setPhase} onChange={onDraft} />}
    {picked !== undefined && own.xi.includes(picked) ? <button className="bt" onClick={() => onRole(picked)}>Role and instructions of {men.get(picked)?.name} ›</button> : <p className="small soft roomy">Click a man for his role and instructions.</p>}
    <Board key={isMoment(phase) ? phase : 'usual'} sheet={x} phase={phase} men={with3} kit={live.kits[live.side]} keeper={live.keepers[live.side]} picked={picked} onPick={(id) => onPick(picked === id ? undefined : id)} onChange={onDraft} />
    <p className="small soft roomy">A new formation settles in about ten match minutes.</p></>;
}
/** In the colour of the club he manages, or of the home side for a spectator */
const Numbers = ({ live, now }: { live: LiveStart; now: LiveNow }) => <div style={{ '--club': deepOf(clubOf(live.side ? live.away : live.home).colours) } as CSSProperties}><StatBars stats={now.stats} side={live.side} /></div>;
/** The men of one team as everybody sees them */
export function Eleven({ live, now, side, people, short }: { live: LiveStart; now: LiveNow; side: 0 | 1; people: Map<number, LivePlayer>; short: (n: string) => string }) {
  const c = clubOf(side ? live.away : live.home);
  return <section><h3 className="lh row"><Badge club={c} size={20} />{c.name} <Ovr v={c.ovr} title="The team" /></h3><ul className="men live eleven">{now.on.slice(side * 11, side * 11 + 11).map((p, i) => { const who = people.get(p.id); return who && <li key={p.id}><i className="slot num">{who.number}</i><Face who={who} size={24} clothes={i ? live.kits[side] : live.keepers[side]} /><span className="nm"><span>{short(who.name)}</span>{marks(p)}</span><Rating p={p} /></li>; })}</ul></section>;
}
const SIGN: Record<string, ReactNode> = { goal: <i className="ball" />, yel: <i className="cardy" />, red: <i className="cardy red" />, sub: <b className="up">⇄</b>, inj: <b className="down">+</b> };
type About = 'numbers' | 'chances' | 'moments' | 'them';
/** the page of the stats he looked at last */
let about: About = 'numbers';
export function StatsTab({ live, now, people, short, arrows, onArrows }: { live: LiveStart; now: LiveNow; people: Map<number, LivePlayer>; short: (n: string) => string; arrows: boolean; onArrows: (on: boolean) => void }) {
  const { log } = useApp(), [h, a] = [clubOf(live.home), clubOf(live.away)], list = log.filter((e) => e.big || e.kind === 'yel' || e.kind === 'sub').slice(-30).reverse(), [at, setAt] = useState(about), turn = (v: About) => { about = v; setAt(v); };
  return <><Pick label="Which stats" value={at} options={[['numbers', 'Numbers'], ['chances', 'Chances'], ['moments', 'Moments'], ...(live.watching ? [] : [['them', 'Their men'] as const])]} onChange={turn} />
    {at === 'numbers' && <><div className="row sp vs"><span className="row"><Badge club={h} size={20} /><b>{h.short}</b></span><span className="row"><b>{a.short}</b><Badge club={a} size={20} /></span></div><Numbers live={live} now={now} /></>}
    {at === 'chances' && <><Chances list={seenChances(log, people, short)} clubs={[h, a]} />
    <label className="tick"><input type="checkbox" checked={arrows} onChange={(e) => onArrows(e.target.checked)} /> Draw the move on the grass when a goal is shown again</label></>}
    {at === 'moments' && (list.length ? <ul className="moments">{list.map((e, i) => <li key={i} data-k={e.kind}><b className="num">{e.minute}’</b><span className="what5">{SIGN[e.kind] ?? <i className="dot5" />}</span>{e.kind === 'ht' || e.kind === 'ft' ? <span /> : <Badge club={e.side ? a : h} size={16} />}<span>{e.text}</span></li>)}</ul> : <p className="soft small">Nothing much has happened yet.</p>)}
    {at === 'them' && !live.watching && <Eleven live={live} now={now} side={live.side ? 0 : 1} people={people} short={short} />}</>;
}
export function ScoresTab({ live, now }: { live: LiveStart; now: LiveNow }) {
  // on a cup weekend the matches belong to one cup, not to a division
  return (isCup(live.round) ? [0] : [1, 2]).map((d) => <div key={d}><h3 className="lh">{d ? `Division ${d}` : cupName(live.round)}</h3><ul className="round scores">{live.others.map((o, i) => { const x = now.others[i], [h, a] = [clubOf(o.home), clubOf(o.away)]; return d && o.division !== d ? null : <li key={o.home} data-on={!!x?.score && !x.over}><span className="h" title={h.name}><span>{h.name}</span><Badge club={h} size={18} /></span><b className="num">{x?.score ? x.score.join('–') : 'v'}</b><span title={a.name}><Badge club={a} size={18} /><span>{a.name}</span></span>{x?.open && !x.over ? <button className="link num" title="Watch this match" onClick={() => void lookAt(o.home)}>Watch{x.minute > 1 && ` ${Math.floor(x.minute)}’`}</button> : <small className="soft num">{!x?.score ? when(o, true) : x.over ? ending(x) || 'Full time' : `${Math.floor(x.minute)}’`}</small>}</li>; })}</ul></div>);
}
/** The clock stands still: how it stands, the numbers, and which of his men need a look */
export function Break({ live, now, title, text, numbers, people, short, onLook, children }: { live: LiveStart; now: LiveNow; title: string; text: string; numbers: boolean; people: Map<number, LivePlayer>; short: (n: string) => string; onLook?: (id: number) => void; children: ReactNode }) {
  const { log } = useApp(), [h, a] = [clubOf(live.home), clubOf(live.away)], look = !onLook ? [] : now.on.slice(live.side * 11, live.side * 11 + 11).filter((p) => !p.off).map((p) => ({ p, why: [p.hurt && 'hurt', p.energy < 70 && `${p.energy}% energy`, p.yellow && 'booked', p.rating < 5.8 && `rating ${p.rating.toFixed(1)}`].filter(Boolean) as string[] })).filter((o) => o.why.length).sort((x, y) => Number(y.p.hurt) - Number(x.p.hurt) || y.why.length - x.why.length || x.p.energy - y.p.energy).slice(0, 5);
  return <div className={`pause ${numbers ? 'wide' : ''}`}>
    <div className="stand"><span><Badge club={h} size={40} /><b>{h.name}</b></span><strong className="num">{now.score.join(' – ')}</strong><span><Badge club={a} size={40} /><b>{a.name}</b></span></div>
    <Scorers log={log} people={people} short={short} />
    <h2>{title}</h2><p className="soft">{text}</p>
    {(numbers || look.length > 0) && <div className="two5">{numbers && <Numbers live={live} now={now} />}
      {onLook && <div className="worth"><h3>Worth a look</h3>{look.length ? <ul className="men">{look.map(({ p, why }) => <li key={p.id}><button onClick={() => onLook(p.id)}><Face who={people.get(p.id)!} size={28} clothes={live.kits[live.side]} /><span className="nm">{short(people.get(p.id)!.name)}<small className="num">{why.join(', ')}</small></span><span className="soft">›</span></button></li>)}</ul> : <p className="soft small">Nobody is tired, hurt or booked.</p>}</div>}</div>}
    {children}
  </div>;
}
