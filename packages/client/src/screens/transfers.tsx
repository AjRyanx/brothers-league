/** Every player and what he costs, your offers (deals.tsx), and your own men's contracts. Plan: Transfers and Seasons (v2), sections 4 and 6. */
import { realMoney } from '@bl/engine';
import { startTransition, type ReactNode, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { DealsView, MarketRow, MoneyView } from '@bl/server/protocol';
import { RUNGS, slotsOf, stylesFor, together } from '@bl/engine';
import { type Playstyle, PLAYSTYLES, type Position, POSITIONS, type Unit, UNIT_OF } from '@bl/shared';
import { Away, Bar, Card, cash, Club, Face, Level, lv, Ovr, Pick, plural, StatusPill, WageAmount, WagePeriod, Word } from '../bits.tsx';
import { useOpening } from '../opening.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, stay, type TransferTab, useApp } from '../state.ts';
import { amount, Deals, exact, News, OfferForm } from './deals.tsx';
import { LookBack, Signings, useRecord } from './record.tsx';
import { Needs, Recruit, useRecruit } from './recruit.tsx';
import { type How, RecruitTab } from './brief.tsx';
import { KeepDrawer } from './keep.tsx';
import { cap, countryOf, styleSays } from '../words.ts';
import { PlayerPanel } from './squad.tsx';
import { shownWage, storedWage, useWageUnit, wagePeriod } from '../prefs.ts';

interface Filter { name: string; pos: '' | Unit | Position; /** 3: no club, 4: for loan, 5: a Giant, 6: the world market */ division: 0 | 1 | 2 | 3 | 4 | 5 | 6; age: number; /** 1: star, 2: starter or better, 3: squad man or better */ rung: number; price: number; wants: number; ends: number; style: '' | Playstyle; availability: '' | 'listed' | 'interested' | 'loanListed' | 'loanInterested'; /** goes well with this man of yours */ mate: number }
type Sort = 'name' | 'position' | 'age' | 'level' | 'ovr' | 'price' | 'wants' | 'ends' | 'apps' | 'goals' | 'rating';
const ANY: Filter = { name: '', pos: '', division: 0, age: 0, rung: 0, price: 0, wants: 0, ends: 0, style: '', availability: '', mate: 0 }, PAGE = 60, UNITS: [Unit, string][] = [['Keeper', 'Goalkeepers'], ['Defence', 'Defenders'], ['Midfield', 'Midfielders'], ['Attack', 'Attackers']], M = 1e6;
/** What he looked for last, for when he comes back */
let seen: { f: Filter; sort: [Sort, boolean]; how: How } = { how: 'brief', f: ANY, sort: ['price', false] };
let seenTransferTab: TransferTab = 'players', seenScoutingTab: TransferTab | 'staff' = 'recruit';
const until = (ends: string) => ends.slice(0, 4), plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
type ViewTab = TransferTab | 'staff';
export function Transfers({ tab: ask, player, offer: wants, keep: talk, like, scouting = false, scoutingStaffContent }: { tab?: ViewTab; like?: number; player?: number; offer?: number; keep?: number; scouting?: boolean; scoutingStaffContent?: ReactNode }) {
  const [funds, market, offers, shortlist] = useOpening(() => [call('money'), call('market'), call('deals'), call('shortlist')]);
  const home = useApp().home!, [tab, setTab] = useState<ViewTab>(ask ?? (scouting ? seenScoutingTab : seenTransferTab)), [money, setMoney] = useState<MoneyView>(funds), [rows, setRows] = useState<MarketRow[]>(market), [starred, setStarred] = useState<MarketRow[]>(shortlist), [open, setOpen] = useState(player), [deals, setDeals] = useState<DealsView>(offers), [offer, setOffer] = useState(wants), [keep, setKeep] = useState(talk), [looked, setLooked] = useState(0), [how, setHow] = useState<How>(like === undefined ? seen.how : 'numbers');
  useEffect(() => { if (ask) setTab(ask); }, [ask]);
  const load = () => { let on = true; Promise.all([call('money'), call('market'), call('deals'), call('shortlist')]).then(([m, r, d, s]) => { if (on) { setMoney(m); setRows(r); setDeals(d); setStarred(s); } }).catch(fail); return () => { on = false; }; };
  useEffect(load, [home]);
  // asked for men like somebody: that is a search by the numbers
  useEffect(() => { if (like !== undefined) setHow('numbers'); }, [like]);
  seen.how = how; if (scouting) seenScoutingTab = tab; else seenTransferTab = tab === 'staff' ? 'players' : tab; const rec = useRecruit(tab === 'recruit' || tab === 'numbers' || tab === 'players', like), back = useRecord(tab === 'record');
  useEffect(() => { stay(scouting ? { at: 'scouting', tab: tab === 'recruit' ? 'briefs' : tab as 'numbers' | 'scouted' | 'shortlist' | 'record' | 'staff', player: open, ...(like !== undefined && { like }) } : { at: 'transfers', tab: tab === 'staff' ? 'players' : tab, player: open }); }, [tab, open, scouting, like]);
  const who = rows.find((p) => p.id === open), me = home.manager.club;
  return <div className={`squad market ${scouting && tab === 'staff' ? 'scouting-staff' : ''}`}>
    <Card>
      <div className="row sp head"><Pick label="What to see" value={tab} options={scouting ? [['recruit', 'Briefs'], ['numbers', 'The numbers'], ['scouted', 'Scouted'], ['shortlist', `Shortlist (${starred.length})`], ['record', 'Recruitment record'], ['staff', 'Staff & academy']] : [['players', 'All players'], ['deals', `My deals${((n) => (n ? ` (${n})` : ''))([...deals.offers, ...deals.bids].filter((o) => o.state === 'open').length)}`], ['contracts', 'My contracts'], ['news', 'News']]} onChange={(t) => startTransition(() => { setTab(t); setOpen(undefined); if (t === 'numbers') setHow('numbers'); else if (t === 'recruit') setHow('brief'); })} /><Purse m={money} handed={!!home.handed} onSaved={setMoney} /></div>
      <div className="row small soft xfer-links"><button type="button" className="link" onClick={() => go({ at: 'staff', tab: 'jobs', money: true })}>Delegation &amp; limits</button><span>·</span><button type="button" className="link" onClick={() => go({ at: 'staff', tab: 'market' })}>Hire staff</button></div>
      <div className="grow" key={tab}>{tab === 'staff' ? scoutingStaffContent : tab === 'players' || tab === 'scouted' ? <Players key={`${tab}-${looked}`} has={money.money - money.aside.money} room={money.wages - money.bill - money.aside.wages} rows={tab === 'scouted' ? rows.filter((p) => p.scouted) : rows} me={me} open={open} pick={setOpen} scoutedOnly={tab === 'scouted'} /> : tab === 'shortlist' ? <Shortlist rows={starred} open={open} pick={setOpen} changed={load} /> : tab === 'numbers' ? rec && <Recruit r={rec} rows={rows} money={money} me={me} open={open} pick={setOpen} /> : tab === 'recruit' ? <RecruitTab how={how} setHow={setHow} open={open} pick={setOpen}>{rec && <Recruit r={rec} rows={rows} money={money} me={me} open={open} pick={setOpen} />}</RecruitTab> : tab === 'record' ? back && <Signings d={back} open={open} pick={setOpen} /> : tab === 'deals' ? <Deals d={deals} open={open} pick={setOpen} offer={setOffer} keep={setKeep} changed={load} /> : tab === 'news' ? <News d={deals} open={open} pick={setOpen} /> : <Contracts m={money} open={open} pick={setOpen} year={home.year} />}</div>
    </Card>
    {tab !== 'staff' && (tab === 'record' ? back && <LookBack d={back} open={open} shut={() => setOpen(undefined)} /> : who ? <PlayerPanel key={who.id} id={who.id} own={who.club === me} club={who.club} onShortlistChanged={() => { call('shortlist').then(setStarred).catch(fail); }} close={tab === 'recruit' || tab === 'numbers' || tab === 'players' || tab === 'scouted' ? () => setOpen(undefined) : undefined} /> : (tab === 'recruit' || tab === 'numbers' || tab === 'players') && rec ? <Needs r={rec} money={money} pick={setOpen} brief={tab === 'recruit' && how === 'brief'} /> : <Card title={tab === 'contracts' ? 'Pick one of your men' : 'Pick a player'}><p className="soft">{tab !== 'contracts' ? 'You see what he costs, why, and what he can do. From there you can make an offer.' : 'From his card you can offer him a new contract, put him on the transfer list or the loan list, or let him go. You can talk to him from 18 months before his contract ends. If you do nothing, he leaves for free on 30 June of his last year.'}</p></Card>)}
    {keep !== undefined && <KeepDrawer id={keep} shut={() => setKeep(undefined)} />}
    {offer !== undefined && <OfferForm id={offer} shut={() => setOffer(undefined)} />}
  </div>;
}
function Shortlist({ rows, open, pick, changed }: { rows: MarketRow[]; open?: number; pick: (id: number) => void; changed: () => unknown }) {
  type Key = 'name' | 'position' | 'age' | 'price' | 'wants' | 'ends' | 'apps' | 'goals' | 'rating';
  const me = useApp().home!.manager.club, [sort, setSort] = useState<Key>('name'), [up, setUp] = useState(true), played = rows.some((p) => p.apps), sorted = [...rows].sort((a, b) => {
    const value = (p: MarketRow): number | string => sort === 'position' ? p.position : sort === 'ends' ? until(p.ends) : p[sort];
    const x = value(a), y = value(b), order = typeof x === 'string' ? x.localeCompare(String(y)) : Number(x) - Number(y);
    return order * (up ? 1 : -1) || a.name.localeCompare(b.name);
  }), header = (k: Key, label: string, right = false) => <th className={right ? 'r' : undefined}><button className="link" onClick={() => { if (sort === k) setUp(!up); else { setSort(k); setUp(true); } }}>{label}{sort === k ? up ? ' ↑' : ' ↓' : ''}</button></th>;
  return rows.length ? <><p className="soft sum">Players you have starred. The list is saved with your league.</p><table className="players"><thead><tr>{header('name', 'Player')}{header('position', 'Position')}{header('age', 'Age', true)}<th>Club</th><th>Level</th><th>Assessment</th>{header('price', 'Price', true)}{header('wants', 'Wage', true)}{header('ends', 'Contract', true)}{played && <>{header('apps', 'Apps', true)}{header('goals', 'Goals', true)}{header('rating', 'Rating', true)}</>}<th /></tr></thead><tbody>{sorted.map((p) => <tr key={p.id} className={`pick ${p.id === open ? 'on' : ''}`} onClick={() => pick(p.id)}><td><button className="link name" aria-pressed={p.id === open} onClick={() => pick(p.id)}>{p.name}</button><StatusPill p={p} /></td><td className="small"><b>{p.position}</b> <span className="soft">{p.others.slice(0, 2).join(' ')}</span></td><td className="r num">{p.age}</td><td>{p.club === undefined ? <Away abroad={p.abroad} /> : <Club id={p.club} size={18} short />}</td><td><Level p={p} /></td><td>{p.club === me ? <span className="soft">Yours</span> : <Word v={p.view} />}</td><td className="r num">{p.price ? cash(p.price) : 'Free'}</td><td className="r num"><WageAmount monthly={p.wants} /></td><td className="r num">{p.ends ? until(p.ends) : <None />}</td>{played && <><td className="r num">{p.apps || <None />}</td><td className="r num">{p.goals || <None />}</td><td className="r num">{p.rating ? p.rating.toFixed(2) : <None />}</td></>}<td><button className="bt star" title="Remove from shortlist" onClick={(e) => { e.stopPropagation(); call('star', { player: p.id, on: false }).then(() => changed()).catch(fail); }}>★</button></td></tr>)}</tbody></table></> : <p className="soft sum">No players starred yet. Star someone from a player card or scouting brief to keep him here.</p>;
}
type Bucket = 'bank' | 'transfers' | 'wages' | 'staff' | 'scouting' | 'academy';
type Draft = Record<Bucket, number>;
const BUCKETS: { id: Bucket; label: string; short: string; color: string; unit: 'cash' | 'mo' | 'yr'; note: string }[] = [
  { id: 'bank', label: 'Bank balance', short: 'Bank', color: '#2b5f44', unit: 'cash', note: 'Unallocated cash today' },
  { id: 'transfers', label: 'Transfer budget', short: 'Transfers', color: '#1f4f8a', unit: 'cash', note: 'For player fees & deals' },
  { id: 'wages', label: 'Player wages', short: 'Wages', color: '#6b4fa0', unit: 'mo', note: 'Monthly cap (12× annualised)' },
  { id: 'staff', label: 'Coaching & medical', short: 'Staff', color: '#b56e23', unit: 'yr', note: 'Annual non-scouting staff' },
  { id: 'scouting', label: 'Scouting & analysis', short: 'Scouting', color: '#0f766e', unit: 'yr', note: 'Annual scout & analyst pay' },
  { id: 'academy', label: 'Academy reserve', short: 'Academy', color: '#8a3d56', unit: 'cash', note: 'Protected project funds' },
];
const scaleOf = (b: Bucket) => (b === 'wages' ? 12 : 1);
const fmtBucket = (b: Bucket, v: number, unit: ReturnType<typeof useWageUnit>) => (b === 'wages' ? `${cash(shownWage(v, unit))}/${unit === 'week' ? 'wk' : 'mo'}` : b === 'staff' || b === 'scouting' ? `${cash(v)}/yr` : cash(v));
const fmtDelta = (v: number) => (v === 0 ? '' : `${v > 0 ? '+' : '−'}${cash(Math.abs(v))}`);

function draftFrom(m: MoneyView): Draft {
  return {
    bank: m.bank,
    transfers: m.money,
    wages: m.wages,
    staff: Math.max(0, m.staff.budget - m.staff.scouting),
    scouting: m.staff.scouting,
    academy: m.academyReserve,
  };
}
function minOf(m: MoneyView, init: Draft): Draft {
  return {
    bank: Math.min(0, init.bank),
    transfers: Math.min(init.transfers, m.aside.money),
    wages: Math.min(init.wages, m.bill + m.aside.wages),
    staff: Math.max(0, m.staff.committed - m.staff.scoutingCommitted),
    scouting: m.staff.scoutingCommitted,
    academy: 0,
  };
}
const totalOf = (d: Draft) => d.bank + d.transfers + d.wages * 12 + d.staff + d.scouting + d.academy;

/** Move `annualDelta` (in annualised cash units) from `from` -> `to`, keeping total club funds strictly conserved. */
function moveFunds(d: Draft, mins: Draft, from: Bucket, to: Bucket, wantAnnual: number): Draft {
  if (from === to || wantAnnual <= 0) return d;
  const fromFree = Math.max(0, (d[from] - mins[from]) * scaleOf(from));
  let move = Math.min(fromFree, Math.round(wantAnnual));
  if (move <= 0) return d;
  const next = { ...d };
  if (from === 'wages') {
    const moDrop = Math.min(d.wages - mins.wages, Math.floor(move / 12));
    if (moDrop <= 0) return d;
    move = moDrop * 12;
    next.wages -= moDrop;
  }
  if (to === 'wages') {
    const moGain = Math.floor(move / 12);
    if (moGain <= 0) return d;
    move = moGain * 12;
    next.wages += moGain;
  }
  if (from !== 'wages') next[from] -= move;
  if (to !== 'wages') next[to] += move;
  return next;
}

function AllocateModal({ m, shut, onSaved }: { m: MoneyView; shut: () => void; onSaved: (m: MoneyView) => void }) {
  const unit = useWageUnit();
  const init = useMemo(() => draftFrom(m), [m]);
  const mins = useMemo(() => minOf(m, init), [m, init]);
  const [draft, setDraft] = useState<Draft>(init);
  const [source, setSource] = useState<Bucket>('bank');
  const [from, setFrom] = useState<Bucket>('bank');
  const [to, setTo] = useState<Bucket>('transfers');
  const [moveText, setMoveText] = useState('');
  const [edits, setEdits] = useState<Partial<Record<Bucket, string>>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [shut]);

  const total = totalOf(init);
  const dirty = BUCKETS.some((b) => draft[b.id] !== init[b.id]);
  const fromAvail = Math.max(0, (draft[from] - mins[from]) * scaleOf(from));
  const parsedMove = amount(moveText);
  const moveClamped = parsedMove !== undefined && parsedMove > 0 ? Math.min(fromAvail, parsedMove) : 0;

  const setBucket = (id: Bucket, rawTarget: number) => {
    const target = Math.max(mins[id], Math.round(rawTarget));
    const current = draft[id];
    if (target === current) return;
    const other: Bucket = source === id ? (id === 'bank' ? 'transfers' : 'bank') : source;
    const annualDiff = Math.abs(target - current) * scaleOf(id);
    setDraft(target > current ? moveFunds(draft, mins, other, id, annualDiff) : moveFunds(draft, mins, id, other, annualDiff));
    setEdits((e) => ({ ...e, [id]: undefined }));
  };

  const applyMove = (override?: number) => {
    const amt = override ?? parsedMove;
    if (!amt || amt <= 0 || from === to) return;
    setDraft((prev) => moveFunds(prev, mins, from, to, amt));
    setMoveText('');
    setEdits({});
  };

  const commit = () => {
    setBusy(true);
    void call('budget', {
      bank: draft.bank,
      transfers: draft.transfers,
      wages: draft.wages,
      staff: draft.staff + draft.scouting,
      scouting: draft.scouting,
      academyReserve: draft.academy,
    }).then((res) => { onSaved(res); shut(); }).catch((e) => { fail(e); setBusy(false); });
  };

  return createPortal(<div className="veil" onClick={(e) => { if (e.target === e.currentTarget) shut(); }}>
    <section className="drawer alloc-modal" role="dialog" aria-modal="true" aria-label="Allocate club money">
      <div className="row sp alloc-head">
        <div>
          <h2>Allocate club money</h2>
          <p className="soft small">Move funds freely between any two accounts. Committed contracts and open offers are always protected.</p>
        </div>
        <button autoFocus className="shut" aria-label="Close" onClick={shut}>×</button>
      </div>

      {/* Total funds segmented bar */}
      <div className="alloc-total">
        <div className="row sp small num">
          <span><b>Total club funds:</b> {cash(total)}</span>
          <span className="soft">In bank: <b>{cash(draft.bank)}</b>{draft.bank !== init.bank && <em className={draft.bank > init.bank ? 'alloc-up' : 'alloc-dn'}> ({fmtDelta(draft.bank - init.bank)})</em>}</span>
        </div>
        <div className="alloc-bar" role="img" aria-label="Distribution of club funds">
          {BUCKETS.map((b) => {
            const val = Math.max(0, draft[b.id] * scaleOf(b.id));
            const pct = total > 0 ? (val / total) * 100 : 0;
            return pct > 0.2 ? <span key={b.id} style={{ width: `${pct}%`, background: b.color }} title={`${b.label}: ${fmtBucket(b.id, draft[b.id], unit)}`} /> : null;
          })}
        </div>
        <div className="alloc-legend small">
          {BUCKETS.map((b) => <span key={b.id}><i style={{ background: b.color }} />{b.short}</span>)}
        </div>
      </div>

      {/* Quick From -> To transfer */}
      <div className="alloc-move">
        <div className="alloc-move-grid">
          <label><span>From</span>
            <select value={from} onChange={(e) => { const v = e.target.value as Bucket; setFrom(v); if (v === to) setTo(v === 'bank' ? 'transfers' : 'bank'); }}>
              {BUCKETS.map((b) => <option key={b.id} value={b.id}>{b.label} ({cash(Math.max(0, (draft[b.id] - mins[b.id]) * scaleOf(b.id)))} free)</option>)}
            </select>
          </label>
          <span className="alloc-arrow" aria-hidden="true">→</span>
          <label><span>To</span>
            <select value={to} onChange={(e) => { const v = e.target.value as Bucket; setTo(v); if (v === from) setFrom(v === 'bank' ? 'transfers' : 'bank'); }}>
              {BUCKETS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
            </select>
          </label>
          <label><span>Amount</span>
            <input value={moveText} placeholder="e.g. 5m, 500k" inputMode="decimal" autoComplete="off" onChange={(e) => setMoveText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && moveClamped > 0) applyMove(); }} />
          </label>
          <button type="button" className="bt alloc-move-btn" disabled={from === to || moveClamped <= 0} onClick={() => applyMove()}>Move</button>
        </div>
        <div className="row sp alloc-chips small">
          <div className="row">
            <span className="soft">Quick move:</span>
            {[0.1, 0.25, 0.5, 1].map((pct) => <button key={pct} type="button" className="chip" disabled={fromAvail <= 0 || from === to} onClick={() => applyMove(Math.floor(fromAvail * pct))}>{pct === 1 ? 'Max' : `${pct * 100}%`}</button>)}
          </div>
          {from !== to && moveClamped > 0 && <span className="soft num">Moving {cash(moveClamped)} from {BUCKETS.find((b) => b.id === from)!.short} → {BUCKETS.find((b) => b.id === to)!.short}</span>}
        </div>
      </div>

      {/* Balance-with selector for sliders / direct edits */}
      <div className="row sp alloc-with small">
        <span className="soft">When you adjust a slider or amount below, pull from / return to:</span>
        <select aria-label="Balance changes with" value={source} onChange={(e) => setSource(e.target.value as Bucket)}>
          {BUCKETS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
        </select>
      </div>

      {/* 6 Bucket cards */}
      <div className="alloc-grid">
        {BUCKETS.map((b) => {
          const val = draft[b.id], min = mins[b.id], diff = val - init[b.id];
          const balanceBucket: Bucket = source === b.id ? (b.id === 'bank' ? 'transfers' : 'bank') : source;
          const balanceFreeAnnual = Math.max(0, (draft[balanceBucket] - mins[balanceBucket]) * scaleOf(balanceBucket));
          const max = val + Math.floor(balanceFreeAnnual / scaleOf(b.id));
          const free = Math.max(0, val - min);
          const step = b.id === 'wages' ? 1000 : 10000;
          const text = edits[b.id] ?? exact(b.id === 'wages' ? shownWage(val, unit) : val);
          return <div key={b.id} className={`alloc-card${diff !== 0 ? ' changed' : ''}`} style={{ '--bc': b.color } as React.CSSProperties}>
            <div className="row sp">
              <div className="alloc-title"><i style={{ background: b.color }} /><b>{b.label}</b></div>
              <input
                className="alloc-num num"
                aria-label={`${b.label} amount`}
                value={text}
                inputMode="decimal"
                autoComplete="off"
                onChange={(e) => setEdits((prev) => ({ ...prev, [b.id]: e.target.value }))}
                onBlur={() => { const v = amount(text); if (v !== undefined) setBucket(b.id, b.id === 'wages' ? storedWage(v, unit) : v); else setEdits((prev) => ({ ...prev, [b.id]: undefined })); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { const v = amount(text); if (v !== undefined) setBucket(b.id, b.id === 'wages' ? storedWage(v, unit) : v); else setEdits((prev) => ({ ...prev, [b.id]: undefined })); } }}
              />
            </div>
            <div className="row sp small soft num">
              <span>{b.note}</span>
              <span>{fmtBucket(b.id, val, unit)}{diff !== 0 && <em className={diff > 0 ? 'alloc-up' : 'alloc-dn'}> ({fmtDelta(diff)})</em>}</span>
            </div>
            <input
              type="range"
              aria-label={`${b.label} slider`}
              min={min}
              max={Math.max(min, max)}
              step={step}
              value={Math.min(Math.max(min, max), Math.max(min, val))}
              onChange={(e) => setBucket(b.id, Number(e.target.value))}
            />
            <div className="row sp small num soft">
              <span>Committed: {fmtBucket(b.id, min, unit)}</span>
              <span>Free: {fmtBucket(b.id, free, unit)}</span>
            </div>
          </div>;
        })}
      </div>

      <div className="row sp alloc-foot">
        <span className="small soft num">{dirty ? 'Unsaved changes ready to apply.' : 'All allocations match your current budgets.'}</span>
        <div className="row">
          <button type="button" className="bt" disabled={!dirty || busy} onClick={() => { setDraft(init); setEdits({}); }}>Reset</button>
          <button type="button" className="bt" disabled={busy} onClick={shut}>Cancel</button>
          <button type="button" className="go" disabled={!dirty || busy} onClick={commit}>{busy ? 'Applying…' : 'Apply changes'}</button>
        </div>
      </div>
    </section>
  </div>, document.body);
}

export function Purse({ m, handed, onSaved }: { m: MoneyView; handed: boolean; onSaved: (m: MoneyView) => void }) {
  const unit = useWageUnit();
  const [open, setOpen] = useState(false);
  return <div className="row purse-wrap">
    <dl className="purse num">
      <div title="Actual cash in the bank outside transfer and academy allocations"><dt>In bank</dt><dd className={m.bank < 0 ? 'down' : ''}>{cash(m.bank)}</dd></div>
      <div title={m.debt.owed ? 'Club, Finances says what that means' : undefined}><dt>{m.debt.owed ? 'You owe' : 'For transfers'}</dt><dd className={m.debt.step > 1 ? 'down' : ''}>{cash(m.debt.owed || m.money - m.aside.money)}{m.aside.money > 0 && <small className="soft"> and {cash(m.aside.money)} offered</small>}</dd></div>
      <div title={`${cash(shownWage(Math.max(0, m.wages - m.bill - m.aside.wages), unit))} ${wagePeriod(unit)} left`}><dt>Wages {wagePeriod(unit)}</dt><dd>{cash(shownWage(m.bill, unit))} <small className="soft">of {cash(shownWage(m.wages, unit))}</small></dd><Bar v={Math.min(100, (m.bill / Math.max(1, m.wages)) * 100)} warn={0} bad={0} /></div>
    </dl>
    {!handed && <button type="button" className="bt" aria-expanded={open} title="Allocate and move money between bank, transfers, wages, staff, scouting and academy" onClick={() => setOpen(true)}>Allocate</button>}
    {open && <AllocateModal m={m} shut={() => setOpen(false)} onSaved={onSaved} />}
  </div>;
}
/** millions, and thousands a month: what the lists offer, by the size of the league's money */
export const prices = (): number[] => (realMoney() ? [2, 5, 10, 25, 50, 100, 150] : [0.5, 1, 2, 5, 10, 20, 50]);
export const wages = (): number[] => (realMoney() ? [50, 100, 250, 500, 1000, 2000] : [5, 10, 25, 50, 100, 200]);
export const Choice = ({ name, value, set, children }: { name: string; value: string | number; set: (v: string) => void; children: ReactNode }) => <label><span>{name}</span><select value={value} onChange={(e) => set(e.target.value)}>{children}</select></label>;
const Head = ({ k, name, sort, set, right, tip }: { k: Sort; name: string; sort: [Sort, boolean]; set: (k: Sort) => void; right?: boolean; tip?: string }) => <th className={right ? 'r' : ''} title={tip} aria-sort={sort[0] === k ? (sort[1] ? 'ascending' : 'descending') : undefined}><button className="plain" onClick={() => set(k)}>{name}</button></th>;
function Players({ has, room, rows, me, open, pick, scoutedOnly = false }: { has: number; room: number; rows: MarketRow[]; me: number; open?: number; pick: (id: number) => void; scoutedOnly?: boolean }) {
  const unit = useWageUnit(), multiplayer = (useApp().place?.lobby?.people.length ?? 1) > 1;
  /* the first time: only men he can pay for */
  const [f, setF] = useState(() => scoutedOnly ? { ...ANY } : seen.f === ANY ? { ...ANY, price: (prices().findLast((a) => a * M <= has) ?? 0) * M } : seen.f), [sort, setSort] = useState(seen.sort), [show, setShow] = useState(PAGE), put = (x: Partial<Filter>) => { setF({ ...f, ...x }); setShow(PAGE); };
  useEffect(() => { if (!multiplayer && (f.availability === 'listed' || f.availability === 'loanListed')) put({ availability: '' }); }, [multiplayer, f.availability]);
  seen = { ...seen, f, sort };
  const list = useMemo(() => {
    const mate = f.mate ? rows.find((p) => p.id === f.mate) : undefined, [k, up] = sort, name = plain(f.name.trim()), by = (p: MarketRow): number | string => (k === 'position' ? POSITIONS.indexOf(p.position) : k === 'ovr' ? -(p.view.verdict ?? 3) * 100 - RUNGS.indexOf(p.view.step) * 3 + p.view.sure : k === 'level' ? lv(p) : p[k]);
    return rows.filter((p) => (!f.style || p.style === f.style) && (!f.availability || (f.availability === 'listed' ? p.listed : f.availability === 'interested' ? p.interested : f.availability === 'loanListed' ? p.loanListed : p.loanInterested)) && (!mate || (p.id !== mate.id && (together(p, mate)?.v ?? 0) >= 0.4)) && (!name || plain(`${p.name} ${p.club !== undefined ? clubOf(p.club).name : p.abroad ? `${countryOf(p.abroad)} abroad` : 'no club'}`).includes(name)) && (!f.pos || p.position === f.pos || p.others.includes(f.pos as Position) || UNIT_OF[p.position] === f.pos) && (!f.division || (f.division === 4 ? !!p.lends && p.club !== me : (p.club === undefined ? (p.abroad ? 6 : 3) : [0, 1, 2, 5][clubOf(p.club).division]) === f.division)) && (!f.age || p.age <= f.age) && (!f.rung || (p.view.verdict ?? 3) < f.rung) && (!f.price || !!name || p.price <= f.price) && (!f.wants || p.wants <= f.wants) && (!f.ends || (p.ends !== '' && Number(until(p.ends)) <= f.ends)))
      .sort((a, b) => { const x = by(a), y = by(b); return (x < y ? -1 : x > y ? 1 : 0) * (up ? 1 : -1) || b.price - a.price || a.id - b.id; });
  }, [rows, f, sort]);
  const turn = (k: Sort) => { setSort(k === sort[0] ? [k, !sort[1]] : [k, ['name', 'position', 'age', 'ends'].includes(k)]); setShow(PAGE); }, at = f.pos ? POSITIONS.filter((p) => p === f.pos || UNIT_OF[p] === f.pos) : POSITIONS, can = new Set(at.flatMap((p) => stylesFor(p))), styles = PLAYSTYLES.filter((s) => can.has(s) && rows.some((p) => p.style === s)).sort(), mine = rows.filter((p) => p.club === me && p.style && rows.some((q) => (together(q, p)?.v ?? 0) >= 0.4)).sort((a, b) => POSITIONS.indexOf(a.position) - POSITIONS.indexOf(b.position) || lv(b) - lv(a)), mate = mine.find((p) => p.id === f.mate), years = [...new Set(rows.filter((p) => p.ends).map((p) => Number(until(p.ends))))].sort(), H = { sort, set: turn }, /* nobody has any before the first match */ played = rows.some((p) => p.apps);
  return <>
    {scoutedOnly && <p className="soft sum">Players your scout has had a direct look at, from matches and scouting lists.</p>}
    <form className="find" onSubmit={(e) => e.preventDefault()}>
      <label className="wide"><span>Name or club</span><input type="search" value={f.name} onChange={(e) => put({ name: e.target.value })} /></label>
      <Choice name="Position" value={f.pos} set={(v) => put({ pos: v as Filter['pos'], ...(f.style && v && !POSITIONS.some((p) => (p === v || UNIT_OF[p] === v) && stylesFor(p).includes(f.style as Playstyle)) && { style: '' }) })}><option value="">All</option><optgroup label="Groups">{UNITS.map(([u, name]) => <option key={u} value={u}>{name}</option>)}</optgroup><optgroup label="Positions">{POSITIONS.filter((p) => p !== 'GK').map((p) => <option key={p}>{p}</option>)}</optgroup></Choice>
      <Choice name="Playstyle" value={f.style} set={(v) => put({ style: v as Filter['style'] })}><option value="">Any</option>{styles.map((s) => <option key={s} value={s}>{cap(s)}</option>)}</Choice>
      <Choice name="Goes with" value={mate ? f.mate : 0} set={(v) => put({ mate: Number(v) })}><option value={0}>Anybody</option>{mine.map((p) => <option key={p.id} value={p.id}>{p.name}, {p.position}</option>)}</Choice>
      <Choice name="Where" value={f.division} set={(v) => put({ division: Number(v) as Filter['division'] })}><option value={0}>Anywhere</option><option value={1}>Division 1</option><option value={2}>Division 2</option><option value={5}>The Giants</option><option value={6}>Abroad</option><option value={3}>No club</option><option value={4}>For loan</option></Choice>
      <Choice name="Availability" value={f.availability} set={(v) => put({ availability: v as Filter['availability'] })}><option value="">Any</option>{multiplayer && <><option value="listed">On transfer list</option><option value="loanListed">On loan list</option></>}<option value="interested">Willing to join</option><option value="loanInterested">Open to loan</option></Choice>
      <Choice name="Age" value={f.age} set={(v) => put({ age: Number(v) })}><option value={0}>Any</option>{[19, 21, 23, 25, 28, 31].map((a) => <option key={a} value={a}>up to {a}</option>)}</Choice>
      <Choice name="Verdict" value={f.rung} set={(v) => put({ rung: Number(v) })}><option value={0}>Anybody</option><option value={1}>Sign him</option><option value={2}>Sign or watch</option><option value={3}>Anything but leave</option></Choice>
      <Choice name="Price" value={f.price} set={(v) => put({ price: Number(v) })}><option value={0}>Any</option>{prices().map((a) => <option key={a} value={a * M}>up to {cash(a * M)}</option>)}</Choice>
      <Choice name={`Wage ${wagePeriod(unit)}`} value={f.wants} set={(v) => put({ wants: Number(v) })}><option value={0}>Any</option>{wages().map((a) => <option key={a} value={a * 1e3}>up to {cash(shownWage(a * 1e3, unit))}</option>)}</Choice>
      <Choice name="Contract" value={f.ends} set={(v) => put({ ends: Number(v) })}><option value={0}>Any</option>{years.map((y) => <option key={y} value={y}>ends by June {y}</option>)}</Choice>
    </form>
    <div className="row sp small found"><span className="soft" role="status">{plural(list.length, 'player')}{mate && ` who would go well with ${mate.name}`}</span>{JSON.stringify(f) !== JSON.stringify(ANY) && <button className="link" onClick={() => put(ANY)}>Clear the search</button>}</div>
    {list.length ? <table className="players"><thead><tr><Head k="name" name="Player" {...H} /><Head k="position" name="Position" {...H} /><th>Club</th><Head k="age" name="Age" right {...H} /><Head k="level" name="Level" tip="Where in the league he belongs, as your staff see it. A question mark: they are not sure." {...H} /><Head k="ovr" name="Verdict" tip="From what your staff think, his age and whether his wage fits." {...H} /><Head k="price" name="Price" right tip="What his club asks. For your own men and your brothers’: what he is worth." {...H} /><Head k="wants" name={`Wants ${wagePeriod(unit)}`} right tip={`The wage he would want ${wagePeriod(unit)}`} {...H} /><Head k="ends" name="Contract" right tip="His contract ends on 30 June of this year" {...H} />{played && <><Head k="apps" name="Apps" right {...H} /><Head k="goals" name="Goals" right {...H} /><Head k="rating" name="Rating" right {...H} /></>}</tr></thead>
      <tbody>{list.slice(0, show).map((p) => <tr key={p.id} className={`pick ${p.club === me ? 'me' : ''} ${p.id === open ? 'on' : ''}`} onClick={() => pick(p.id)}><td><button className="link name" aria-pressed={p.id === open} onClick={() => pick(p.id)}>{p.name}</button> <StatusPill p={p} />{p.style && <span className="tag" title={mate ? `With ${mate.name}: ${together(p, mate)?.why}` : styleSays(p.style, p.position)}>{cap(p.style)}</span>}</td><td className="small"><b>{p.position}</b> <span className="soft">{p.others.slice(0, 2).join(' ')}</span></td><td>{p.club === undefined ? <Away abroad={p.abroad} /> : <Club id={p.club} size={18} short />}</td><td className="r num">{p.age}</td><td><Level p={p} /></td><td>{p.club === me ? <span className="soft">Yours</span> : <Word v={p.view} />}</td><td className="r num"><b className={p.asked ? '' : 'soft'} title={p.asked ? 'What his club asks' : 'What he is worth'}>{p.club === undefined && !p.abroad ? 'Free' : cash(p.price)}</b></td><td className="r num"><WageAmount monthly={p.wants} /></td><td className="r num">{p.ends ? until(p.ends) : <None />}</td>{played && <><td className="r num">{p.apps || <None />}</td><td className="r num">{p.goals || <None />}</td><td className="r num">{p.rating ? p.rating.toFixed(2) : <None />}</td></>}</tr>)}</tbody>
    </table> : <p className="soft">Nobody fits. Take something out of the search.</p>}
    {list.length > show && <button className="bt more" onClick={() => setShow(show + PAGE)}>Show {Math.min(PAGE, list.length - show)} more</button>}
  </>;
}
const None = () => <span className="soft">–</span>;
function Contracts({ m, open, pick, year }: { m: MoneyView; open?: number; pick: (id: number) => void; year: number }) {
  const unit = useWageUnit();
  type Key = 'name' | 'position' | 'age' | 'ovr' | 'wage' | 'wants' | 'worth' | 'ends';
  const [sort, setSort] = useState<Key>('ends'), [up, setUp] = useState(true), kits = clubOf(useApp().home!.manager.club).kits, men = [...m.men].sort((a, b) => {
    const value = (p: (typeof m.men)[number]): number | string => sort === 'name' || sort === 'position' || sort === 'ends' ? p[sort] : p[sort] ?? 0;
    const x = value(a), y = value(b), order = typeof x === 'string' ? x.localeCompare(String(y)) : Number(x) - Number(y);
    return order * (up ? 1 : -1) || b.wage - a.wage || a.name.localeCompare(b.name);
  }), header = (k: Key, label: string, right = false) => <th className={right ? 'r' : undefined}><button className="link" onClick={() => { if (sort === k) setUp(!up); else { setSort(k); setUp(true); } }}>{label}{sort === k ? up ? ' ↑' : ' ↓' : ''}</button></th>, last = men.filter((p) => p.last).length;
  return <>
    <p className="soft sum">{last ? `${plural(last, 'contract')} ${last === 1 ? 'ends' : 'end'} on 30 June ${year + 1}. Whoever has not signed again by then leaves for free.` : 'Nobody’s contract ends next summer.'} A contract that is running out makes a man cheaper to buy.</p>
    <table className="players"><thead><tr><th />{header('name', 'Player')}{header('position', 'Position')}{header('age', 'Age', true)}{header('ovr', 'Level', true)}{header('wage', `Earns ${wagePeriod(unit)}`, true)}{header('wants', `Would want ${wagePeriod(unit)}`, true)}{header('worth', 'Worth', true)}{header('ends', 'Contract until', true)}</tr></thead>
      <tbody>{men.map((p) => <tr key={p.id} className={`pick ${p.id === open ? 'on' : ''}`} onClick={() => pick(p.id)}><td><Face who={p} size={28} clothes={p.position === 'GK' ? kits.keeper : kits.home} /></td><td><button className="link name" aria-pressed={p.id === open} onClick={() => pick(p.id)}>{p.name}</button>{p.listed !== undefined && <span className="tag">On the list, {cash(p.listed)}</span>}{p.loan !== undefined && <span className="tag">On loan from {clubOf(p.loan).short}</span>}{p.clause !== undefined && <span className="tag" title="Release clause">Clause {cash(p.clause)}</span>}</td><td className="small"><b>{p.position}</b></td><td className="r num">{p.age}</td><td className="r"><Ovr v={p.ovr} guess={p.guess} /></td><td className="r num"><b><WageAmount monthly={p.wage} /></b></td><td className="r num"><WageAmount monthly={p.wants} /></td><td className="r num">{cash(p.worth)}</td><td className="r num">{p.next !== undefined ? <b className="down">Joins {clubOf(p.next).short} in July</b> : p.last ? <b className="down">June {until(p.ends)}, last year</b> : `June ${until(p.ends)}`}</td></tr>)}</tbody>
    </table>
  </>;
}
