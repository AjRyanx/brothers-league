/** Club, Finances, Deals: the shirt, the kit maker and the name of the ground. Plan: Club Finances (v1), section 5. */
import { useEffect, useState } from 'react';
import type { SponsorsView } from '@bl/server/protocol';
import { cash, Pick } from '../bits.tsx';
import { call } from '../net.ts';
import { fail, refresh, useApp } from '../state.ts';

type Card = SponsorsView['slots'][number];
type Deal = Card['now'];
const TITLE = { shirt: 'Shirt', maker: 'Kit maker', ground: 'Ground name' } as const, WHERE = { shirt: 'On the chest, in every match', maker: 'Its sign on your shirts', ground: 'On the stand and wherever the ground is named' } as const;
const SAYS = { cheap: 'A full ground even in a bad season, and more shirts.', normal: '', dear: 'Empty seats when you lose.' } as const;
const KIND = { safe: 'Safe', bonus: 'Bonus', long: 'Long', old: 'One more season' } as const;
const till = (d: Deal) => `until June ${d.ends.slice(0, 4)}`;
/** What a deal pays, in words */
const terms = (d: Deal) => [`${cash(d.year)} a year`, d.top && `${cash(d.top)} for the top half`, d.final && `${cash(d.final)} for a cup final`, d.down && `${cash(d.down)} today`].filter(Boolean).join(', ');

export function Sponsors() {
  const { home } = useApp(), [v, setV] = useState<SponsorsView | null>(), [ask, setAsk] = useState<string>(), [busy, setBusy] = useState(false);
  useEffect(() => { let on = true; call('sponsors').then((r) => { if (on) setV(r); }).catch(fail); return () => { on = false; }; }, [home]);
  if (v === undefined) return null;
  if (!v) return <p className="soft sum">This league has no sponsor deals.</p>;
  const sign = async (slot: Card['slot'], pick: number) => { setBusy(true); try { setV(await call('sponsor.sign', { slot, pick })); setAsk(undefined); await refresh(); } catch (e) { fail(e); } setBusy(false); };
  const who = (c: Card, d: Deal) => (c.slot === 'ground' ? d.firm || v.ground : d.firm === 'BROTHERS' ? 'The league’s own' : d.firm);
  const P = v.price, level = P.levels.find((l) => l.level === P.now), price = async (to: typeof P.now) => { setBusy(true); try { setV(await call('sponsor.price', { level: to })); await refresh(); } catch (e) { fail(e); } setBusy(false); };
  return <>
    <div className="row wrap price9"><h3>Ticket price</h3><Pick label="Ticket price" value={P.now} disabled={busy || P.locked || !!home!.handed} options={[['cheap', 'Cheap'], ['normal', 'Normal'], ['dear', 'Dear']]} onChange={(to) => void price(to)} />
      {level && <span className="small num">About <b>{Math.round(level.full * 100)}%</b> full, <b>{cash(level.tickets)}</b> in tickets and <b>{cash(level.shirts)}</b> in shirts a season.</span>}
      <span className="soft small">{SAYS[P.now]}{P.locked ? ' The price stays until next summer.' : ''}</span></div>
    <p className="soft small">Your three deals pay <b className="num">{cash(v.year)}</b> a year, in twelve parts.{home!.handed ? ' Somebody else looks after this league now.' : ''}</p>
    <div className="deals9">{v.slots.map((c) => <section key={c.slot} aria-label={TITLE[c.slot]}>
      <h3>{TITLE[c.slot]}</h3><p className="soft small">{WHERE[c.slot]}</p>
      <p className="now9"><b>{who(c, c.now)}</b><span className="num">{terms(c.now)}</span><small className="soft">{till(c.now)}</small></p>
      {c.next && <p className="note1 small">From 1 July: <b>{who(c, c.next)}</b>, {terms(c.next)}, {till(c.next)}.</p>}
      {c.offers && <><ul>{c.offers.map((d, i) => <li key={d.kind}>
        <div className="row sp"><span><b>{who(c, d)}</b> <span className="pill">{KIND[d.kind]}</span></span>{ask === `${c.slot}${i}` ? <span className="row"><button className="go" autoFocus disabled={busy} onClick={() => void sign(c.slot, i)}>Sign</button><button className="bt" onClick={() => setAsk(undefined)}>Not now</button></span> : <button className="bt" disabled={busy || !!home!.handed} aria-label={`Sign ${who(c, d)}`} onClick={() => setAsk(`${c.slot}${i}`)}>Choose</button>}</div>
        <p className="small num">{terms(d)} <span className="soft">{till(d)}</span></p>
        {c.slot === 'ground' && d.firm !== c.now.firm && <p className="soft small">A new name: fewer come for a season.</p>}
      </li>)}</ul>
        <p className="soft small">{c.now.ends > `${home!.year + 1}-06-30` || c.now.kind === 'old' ? '' : home!.date < `${home!.year + 1}-06-01` ? 'If you choose nothing, what you have stays for the season.' : `If you sign nothing, ${who(c, c.now)} stays one more season for ${cash(c.offers[0]!.year * v.unsigned)}.`}</p></>}
    </section>)}</div>
  </>;
}
