/** The brief on the Recruitment tab: where you want a man, and the five your scout brings. Plan: Recruitment Clarity (v2), step 1. */
import { type ReactNode, useEffect, useState } from 'react';
import type { BriefAsk, BriefView } from '@bl/server/protocol';
import { Away, cash, Club, Pick, WageAmount, Word } from '../bits.tsx';
import { useOpening } from '../opening.tsx';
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
  const home = useApp().home!, [view, setView] = useState<BriefView>(useOpening(() => [call('brief', undefined)])[0]), [i, setI] = useState(tab), [by, setBy] = useState<'scout' | 'analyst'>('scout'), unit = useWageUnit();
  useEffect(() => { let on = true; call('brief', undefined).then((v) => { if (on) setView(v); }).catch(fail); return () => { on = false; }; }, [home]);
  const n = Math.min(i, view.briefs.length - 1), b = view.briefs[n]!;
  const scoutIds = new Set(b.men.map((m) => m.id)), analystIds = new Set(b.analystMen.map((m) => m.id));
  const shown = [...b.men.filter((m) => analystIds.has(m.id)), ...b.men.filter((m) => !analystIds.has(m.id)), ...b.analystMen.filter((m) => !scoutIds.has(m.id))];
  const send = (briefs: BriefAsk[]) => { call('brief', { briefs }).then(setView).catch(fail); };
  const asks = view.briefs.map(({ men: _, analystMen: ___, dear: __, heard: ____, rationale: _____, ...a }) => a);
  const put = (x: Record<string, string | number | undefined>) => send(asks.map((a, k) => (k === n ? ({ ...a, ...x } as BriefAsk) : a)));
  const named = (at: string) => (at === 'any' ? 'Any place' : at.startsWith('weak') ? view.weakest[Number(at.slice(4)) - 1] ?? view.weakest[0] ?? '' : at);
  const limit = (name: string, key: 'price' | 'wage' | 'age', list: number[], times: number, say: (v: number) => string) => <label><span>{name}</span><select value={b[key] ?? ''} disabled={!!home.handed} onChange={(e) => put({ [key]: e.target.value ? Number(e.target.value) : undefined })}><option value="">Any</option>{list.map((v) => { const monthly = v * times, amount = key === 'wage' ? shownWage(monthly, unit) : monthly; return <option key={v} value={key === 'wage' ? monthly : amount}>up to {say(amount)}</option>; })}</select></label>;
  return <div className="brief">
    <div className="brief-tabs">{view.briefs.map((q, k) => <button key={k} className="plain" aria-pressed={k === n} onClick={() => setI((tab = k))}><small className="soft">Brief {k + 1}</small><b>{named(q.at)}{q.at.startsWith('weak') && <span className="soft"> · weak spot</span>}</b></button>)}</div>
    <form className="find" onSubmit={(e) => e.preventDefault()}>
      <label><span>Look for</span><select value={b.at} disabled={!!home.handed} onChange={(e) => put({ at: e.target.value })}>
        <optgroup label="Strengthen a weak spot">{view.weakest.map((p, k) => <option key={p} value={`weak${k + 1}`}>{p}{k === 0 ? ' (weakest)' : ''}</option>)}</optgroup>
        <optgroup label="Your base formation"><option value="any">Any place in it</option>{view.positions.map((p) => <option key={p} value={p}>{p}</option>)}</optgroup></select></label>
      <label><span>Where</span><select value={b.where ?? ''} disabled={!!home.handed} onChange={(e) => put({ where: e.target.value || undefined })}><option value="">Anywhere</option><option value="home">Not abroad</option><option value="abroad">Abroad</option></select></label>
      {limit('Price', 'price', prices().slice(1), 1e6, cash)}{limit(`Wage ${unit === 'week' ? 'a week' : 'a month'}`, 'wage', wages().slice(0, 5), 1e3, cash)}{limit('Age', 'age', AGE, 1, String)}
    </form>
    {shown.length ? <table className="five brief-table"><thead><tr><th aria-label="Assessment" /><th>Player</th><th>Scouting assessment</th><th className="r">Price / wage</th><th className="r">Actions</th></tr></thead><tbody>{shown.map((m) => <tr key={m.id} className={`pick ${m.id === open ? 'on' : ''}`} onClick={() => pick(m.id)}>
      <td><Word v={m.view} /></td>
      <td className="who1"><button className="link name" aria-pressed={m.id === open} onClick={() => pick(m.id)}>{m.name}</button><small className="soft">{m.position}, {m.age} {m.club !== undefined ? <Club id={m.club} size={16} short /> : <Away abroad={m.abroad} />}</small><small className="soft">Scout: {m.scoutWatched ? m.scout.step : 'not watched yet'}</small><small className="soft">Analyst: {m.numbers && m.analyst ? m.analyst.step : 'no numbers'}</small></td>
      <td><b>Scout:</b> {scoutIds.has(m.id) ? m.why : m.scoutWatched ? 'not recommended.' : 'not watched yet.'}{scoutIds.has(m.id) && <small className="soft">Risk: {m.risk} {m.suits === 'yes' ? 'Suits your system.' : 'Partly suits your system.'}</small>}<small className="soft"><b>Analyst:</b> {!m.numbers ? 'no numbers.' : m.analyst ? `${m.analyst.step}, ${['low', 'fair', 'high'][m.analyst.sure]} confidence. ${m.analyst.says}` : 'no verdict from the available numbers.'}</small></td>
      <td className="r num"><b>{m.price ? cash(m.price) : 'Free'}</b><small className="soft"><WageAmount monthly={m.wants} /></small></td>
      <td className="r"><div className="brief-actions">{m.stage === 'known' && <span className="tag">Known</span>}{!home.handed && <><button className="bt" disabled={!m.userWatched && view.userPlaces === 0} title={m.userWatched ? 'Remove from your watch list' : 'Add to your five-player watch list'} onClick={(e) => { e.stopPropagation(); call('watchPlayer', { player: m.id, on: !m.userWatched }).then(() => refresh()).catch(fail); }}>{m.userWatched ? 'Watching' : 'Watch him'}</button><button className="bt star" aria-pressed={m.starred} title={m.starred ? 'Remove from shortlist' : 'Add to shortlist'} onClick={(e) => { e.stopPropagation(); call('star', { player: m.id, on: !m.starred }).then(() => refresh()).catch(fail); }}>{m.starred ? '★' : '☆'}</button></>}</div></td></tr>)}</tbody></table>
      : <p className="soft">{b.rationale ?? 'No players meet this brief yet. Try another position, or take a limit off.'}</p>}
    {!shown.length && <p className="soft">{b.rationale ?? 'No players meet this brief yet. Try another position, or take a limit off.'}</p>}
    {b.heard.length > 0 && <details className="heard"><summary>Heard of, not watched enough to recommend: {b.heard.length}</summary>
      <ul>{b.heard.map((m) => <li key={m.id}><button className="link name" onClick={() => pick(m.id)}>{m.name}</button> <small className="soft">{m.position}, {m.age}, {m.price ? cash(m.price) : 'free'}</small></li>)}</ul></details>}
  </div>;
}
