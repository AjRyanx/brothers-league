/** The brief on the Recruitment tab: where you want a man, and the five your scout brings. Plan: Recruitment Clarity (v2), step 1. */
import { type ReactNode, useEffect, useState } from 'react';
import type { BriefAsk, BriefView } from '@bl/server/protocol';
import { Away, cash, Club, Pick, WageAmount, Word } from '../bits.tsx';
import { call } from '../net.ts';
import { fail, refresh, useApp } from '../state.ts';
import { prices, wages } from './transfers.tsx';
import { shownWage, useWageUnit } from '../prefs.ts';

let tab = 0;
export type How = 'brief' | 'numbers';
export function RecruitTab({ children, how, open, pick }: { children: ReactNode; how: How; setHow: (v: How) => void; open?: number; pick: (id: number) => void }) {
  return <>{how === 'brief' ? <Brief open={open} pick={pick} /> : children}</>;
}

const AGE = [21, 23, 25, 28, 31];
function Brief({ open, pick }: { open?: number; pick: (id: number) => void }) {
  const home = useApp().home!, [view, setView] = useState<BriefView>(), [i, setI] = useState(tab), unit = useWageUnit();
  useEffect(() => { let on = true; call('brief', undefined).then((v) => { if (on) setView(v); }).catch(fail); return () => { on = false; }; }, [home]);
  if (!view) return <p className="soft">The scout is putting the list together.</p>;
  const n = Math.min(i, view.briefs.length - 1), b = view.briefs[n]!;
  const send = (briefs: BriefAsk[]) => { call('brief', { briefs }).then(setView).catch(fail); };
  const asks = view.briefs.map(({ men: _, dear: __, ...a }) => a);
  const put = (x: Record<string, string | number | undefined>) => send(asks.map((a, k) => (k === n ? ({ ...a, ...x } as BriefAsk) : a)));
  const named = (at: string) => (at === 'any' ? 'Any place' : at.startsWith('weak') ? view.weakest[Number(at.slice(4)) - 1] ?? view.weakest[0] ?? '' : at);
  const limit = (name: string, key: 'price' | 'wage' | 'age', list: number[], times: number, say: (v: number) => string) => <label><span>{name}</span><select value={b[key] ?? ''} disabled={!!home.handed} onChange={(e) => put({ [key]: e.target.value ? Number(e.target.value) : undefined })}><option value="">Any</option>{list.map((v) => { const monthly = v * times, amount = key === 'wage' ? shownWage(monthly, unit) : monthly; return <option key={v} value={key === 'wage' ? monthly : amount}>up to {say(amount)}</option>; })}</select></label>;
  const follow = (id: number) => { call('follow', { player: id, on: true }).then(() => { setView({ ...view, places: view.places - 1, briefs: view.briefs.map((q) => ({ ...q, men: q.men.map((m) => (m.id === id ? { ...m, followed: true } : m)) })) }); return refresh(); }).catch(fail); };
  return <div className="brief">
    <div className="brief-tabs">{view.briefs.map((q, k) => <button key={k} className="plain" aria-pressed={k === n} onClick={() => setI((tab = k))}><small className="soft">Brief {k + 1}</small><b>{named(q.at)}{q.at.startsWith('weak') && <span className="soft"> · weak spot</span>}</b></button>)}</div>
    <form className="find" onSubmit={(e) => e.preventDefault()}>
      <label><span>Look for</span><select value={b.at} disabled={!!home.handed} onChange={(e) => put({ at: e.target.value })}>
        <optgroup label="Strengthen a weak spot">{view.weakest.map((p, k) => <option key={p} value={`weak${k + 1}`}>{p}{k === 0 ? ' (weakest)' : ''}</option>)}</optgroup>
        <optgroup label="Your base formation"><option value="any">Any place in it</option>{view.positions.map((p) => <option key={p} value={p}>{p}</option>)}</optgroup></select></label>
      <label><span>Where</span><select value={b.where ?? ''} disabled={!!home.handed} onChange={(e) => put({ where: e.target.value || undefined })}><option value="">Anywhere</option><option value="home">Not abroad</option><option value="abroad">Abroad</option></select></label>
      {limit('Price', 'price', prices().slice(1), 1e6, cash)}{limit(`Wage ${unit === 'week' ? 'a week' : 'a month'}`, 'wage', wages().slice(0, 5), 1e3, cash)}{limit('Age', 'age', AGE, 1, String)}
    </form>
    {b.where === 'abroad' && <p className="soft small">Nobody has numbers from abroad, so you only have your scout’s word.</p>}
    {b.men.length ? <table className="five"><tbody>{b.men.map((m) => <tr key={m.id} className={`pick ${m.id === open ? 'on' : ''}`} onClick={() => pick(m.id)}>
      <td><Word v={m.view} /></td>
      <td className="who1"><button className="link name" aria-pressed={m.id === open} onClick={() => pick(m.id)}>{m.name}</button><small className="soft">{m.position}, {m.age} {m.club !== undefined ? <Club id={m.club} size={16} short /> : <Away abroad={m.abroad} />}</small></td>
      <td>{m.why}<small className="soft">Risk: {m.risk} {m.suits === 'yes' ? 'Suits your system.' : 'Partly suits your system.'}</small></td>
      <td className="r num"><b>{m.price ? cash(m.price) : 'Free'}</b><small className="soft"><WageAmount monthly={m.wants} /></small></td>
      <td className="r">{m.stage === 'known' ? <span className="tag">Known</span> : m.followed || m.watching ? <span className="tag">Watching</span> : !home.handed && <button className="bt" disabled={!view.places} title={view.places ? undefined : 'Your list is full'} onClick={(e) => { e.stopPropagation(); follow(m.id); }}>Watch him</button>}</td></tr>)}</tbody></table>
      : <p className="soft">Nobody who suits you and is better than your man can be had like this.{b.dear > 0 ? b.price || b.wage
        ? ` ${b.dear} would suit but exceed your brief limits or the money and wage room you have available.`
        : ` ${b.dear} would suit but exceed your available transfer money or wage room.`
        : ' Try another position, or take a limit off.'}</p>}
    {!view.places && b.men.length > 0 && !home.handed && <p className="soft small">Your scout already follows as many men as he can for you. Take one off his list to watch another.</p>}
    {b.heard.length > 0 && <details className="heard"><summary>Heard of: {b.heard.length} more on {b.where === 'abroad' ? 'your scout’s' : 'the'} long list</summary>
      <ul>{b.heard.map((m) => <li key={m.id}><button className="link name" onClick={() => pick(m.id)}>{m.name}</button> <small className="soft">{m.position}, {m.age}, {m.price ? cash(m.price) : 'free'}</small></li>)}</ul></details>}
  </div>;
}
