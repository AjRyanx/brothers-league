/** The page he comes back to from a holiday. Home shows it until he says he has read it. */
import { useEffect, useState } from 'react';
import type { BackPlace, BackReport } from '@bl/server/protocol';
import { Badge, cash, day as words, Score, plural } from '../bits.tsx';
import { useOpening } from '../opening.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, refresh, set, useApp } from '../state.ts';
import { ord } from './club.tsx';
import { follow, toLink } from './visits.tsx';

const stood = (p: BackPlace) => (p.played ? `${ord(p.place)}, ${p.points} points from ${plural(p.played, 'match', 'matches')}` : 'No match played');
export function Back() {
  const app = useApp(), home = app.home!, me = home.manager.club, [r, setR] = useState<BackReport | null>(useOpening(() => [call('back')])[0]);
  useEffect(() => { let on = true; call('back').then((b) => { if (on) setR(b); }).catch(fail); return () => { on = false; }; }, [home]);
  const done = () => void call('back.seen').then(() => { set({ stopped: undefined }); return refresh(); }).catch(fail);
  if (!r) return <button className="bt" onClick={done}>Return to club</button>;
  const count = (w: number) => r.results.filter((f) => { const i = f.home === me ? 0 : 1; return Math.sign(f.score![i] - f.score![1 - i]!) === w; }).length;
  const why = app.stopped?.holiday ? app.stopped : undefined, change = r.money.now - r.money.then;
  const man = (p: { id: number; name: string }) => <button className="link" onClick={() => go({ at: 'squad', player: p.id })}>{p.name}</button>;
  return <div className="back9">
    <div className="row sp top"><div><h2>You are back</h2><p className="soft">{words(r.since, { day: 'numeric', month: 'long' })} to {words(r.until, { day: 'numeric', month: 'long', year: 'numeric' })}{why?.text && <> · <b>{why.text}</b> <button className="link" onClick={() => toLink(why.link)}>See it</button></>}</p></div>
      <button className="bt go" onClick={done}>Done</button></div>
    <section className="card"><h3>Results</h3>
      <p>{plural(count(1), 'win', 'wins')}, {plural(count(0), 'draw', 'draws')}, {plural(count(-1), 'loss', 'losses')}</p>
      <dl>{r.ended ? <><dt>When you left</dt><dd>{stood(r.then)}</dd><dt>Season ended</dt><dd>{stood(r.ended)}</dd></> : <><dt>Then</dt><dd>{stood(r.then)}</dd><dt>Now</dt><dd>{stood(r.now)}</dd></>}</dl>
      <ul className="scroll">{r.results.toReversed().map((f) => { const them = clubOf(f.home === me ? f.away : f.home); return <li key={`${f.date}/${f.home}`} className="row sp"><span className="row"><span className="soft num">{words(f.date, { day: 'numeric', month: 'short' })}</span><Badge club={them} size={18} />{them.short} <span className="soft">{f.home === me ? 'home' : 'away'}</span></span><Score f={f} of={me} /></li>; })}</ul>
    </section>
    <section className="card"><h3>Your club</h3><div className="scroll">
      <h4>Money</h4><p>{cash(r.money.then)} then, <b>{cash(r.money.now)}</b> now{change ? ` (${change > 0 ? '+' : '−'}${cash(Math.abs(change))})` : ''}</p>
      <h4>Came</h4>{r.came.length ? <ul>{r.came.map((p) => <li key={p.id}>{man(p)}{p.fee ? ` for ${cash(p.fee)}` : ''}</li>)}</ul> : <p className="soft">Nobody</p>}
      <h4>Went</h4>{r.went.length ? <ul>{r.went.map((p) => <li key={p.id}>{p.name}{p.fee ? ` for ${cash(p.fee)}` : ''}</li>)}</ul> : <p className="soft">Nobody</p>}
      <h4>Injuries</h4>{r.hurt.length ? <ul>{r.hurt.map((p) => <li key={p.id}>{man(p)} <span className="soft">out for {plural(p.matches, 'match', 'matches')}{p.still ? '' : ', fit again'}</span></li>)}</ul> : <p className="soft">Nobody</p>}
    </div></section>
    <section className="card"><h3>Your staff and your post</h3><div className="scroll">
      <h4>Unread messages{r.unread.length ? ` (${r.unread.length})` : ''}</h4>{r.unread.length ? <ul>{r.unread.map((m) => <li key={m.id}><button className="link" onClick={() => follow(m)}>{m.subject}</button> <span className="soft">{m.sender}</span></li>)}</ul> : <p className="soft">None</p>}
      <h4>Done in your name</h4>{r.did.length ? <ul>{r.did.map((d, i) => <li key={i}><span className="soft num">{words(d.date, { day: 'numeric', month: 'short' })}</span> {d.text} <span className="soft">{d.name}</span></li>)}</ul> : <p className="soft">Nothing</p>}
    </div></section>
  </div>;
}
