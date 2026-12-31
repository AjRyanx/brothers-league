import { Honoured } from '../awards.tsx';
import { type CSSProperties, Fragment, useEffect, useState, type DragEvent, type ReactNode } from 'react';
import { ATTRIBUTES, type Attribute, type Unit } from '@bl/shared';
import type { Opinion, PlayerCard, PlayerRow, TeamView } from '@bl/server/protocol';
import { Figure } from '../figure.tsx';
import { Badge, Bar, Card, cash, Diff, Face, inLeague, Level, lv, Ovr, Pick, plural, StatusPill, STYLE_NAME, Trend, seasonName, SURE, Word, Said, Bars, tierSaid, WageAmount, WagePeriod } from '../bits.tsx';
import { useOpening } from '../opening.tsx';
import { cached, call } from '../net.ts';
import { clubOf, deepOf, fail, go, stay, useApp, refresh } from '../state.ts';
import { mannerIn, RUNGS, tierName, tierOf, roundName } from '@bl/engine';
import { besideOf, himself, inRole, pairOf, pairSays } from '../people.ts';
import { cap, CONDITION, countryOf, styleSays, TRAIT_SAYS, WEAK_SAYS } from '../words.ts';
import { ord } from './club.tsx';
import { OfferForm } from './deals.tsx';
import { ExportButton } from '../export.tsx';
import { KeepDrawer } from './keep.tsx';
import { KeyNumbers } from './numbers.tsx';

const UNITS: Record<Unit, string> = { Keeper: 'Goalkeepers', Defence: 'Defenders', Midfield: 'Midfielders', Attack: 'Attackers' }, ORDER = Object.keys(UNITS);
type Sort = 'name' | 'pos' | 'age' | 'ovr' | 'you' | 'trend' | 'energy' | 'limit' | 'apps' | 'goals' | 'rating' | 'style' | 'ends';
type ColumnKey = Sort | 'why';
type Column = { key: ColumnKey; name: string; by?: (p: PlayerRow) => number | string; right?: boolean; tip?: string };
const COLUMNS: Column[] = [
  { key: 'name', name: 'Player', by: (p) => p.name }, { key: 'pos', name: 'Position', by: (p) => ORDER.indexOf(p.unit) * 100 - lv(p) / 100 }, { key: 'age', name: 'Age', by: (p) => p.age, right: true }, { key: 'ovr', name: 'Level', by: (p) => lv(p), tip: 'Where in the league he belongs' }, { key: 'trend', name: 'Trend', by: (p) => p.trend ?? 0, tip: 'The last weeks' }, { key: 'energy', name: 'Energy', by: (p) => p.energy },
  { key: 'limit', name: 'Could reach', by: (p) => p.limit?.[1] ?? 0, tip: 'A rough idea of the most he could become' }, { key: 'apps', name: 'Apps', by: (p) => p.apps, right: true }, { key: 'goals', name: 'Goals', by: (p) => p.goals, right: true }, { key: 'rating', name: 'Rating', by: (p) => p.rating, right: true },
  { key: 'style', name: 'Playstyle', by: (p) => p.style ?? '', tip: 'His playstyle' }, { key: 'ends', name: 'Contract end', by: (p) => p.ends ?? '', tip: 'The last day of his current contract' }, { key: 'why', name: 'Main reason', tip: 'What is helping or holding him back most' },
];
const ORDER_KEY = 'bl.squad.column-order', VISIBLE_KEY = 'bl.squad.visible-columns', WIDTH: Partial<Record<ColumnKey, string>> = { name: '180px', pos: '88px', age: '46px', ovr: '64px', you: '76px', trend: '56px', energy: '80px', limit: '98px', ends: '92px', apps: '54px', goals: '56px', rating: '64px', style: '130px', why: '260px' };
const savedOrder = (): ColumnKey[] => { try { const x = JSON.parse(localStorage.getItem(ORDER_KEY) ?? '[]'); return Array.isArray(x) ? x.filter((k): k is ColumnKey => COLUMNS.some((c) => c.key === k) || k === 'you') : []; } catch { return []; } };
const savedVisible = (): ColumnKey[] => { try { const x = localStorage.getItem(VISIBLE_KEY); if (x === null) return COLUMNS.map((c) => c.key); const parsed = JSON.parse(x); return Array.isArray(parsed) ? parsed.filter((k): k is ColumnKey => COLUMNS.some((c) => c.key === k) || k === 'you') : COLUMNS.map((c) => c.key); } catch { return COLUMNS.map((c) => c.key); } };
const IDEA: Record<string, string> = { possession: 'Wants the ball and patience.', 'counter-attack': 'Waits, then strikes fast.', 'high press': 'Wants the ball back at once.', balanced: 'Has no favourite style.', 'low block': 'Builds on a safe defence.', gegenpress: 'Presses everywhere and attacks at once.' };
const none = <span className="soft">–</span>;
export function Squad({ club, player }: { club: number; player?: number }) {
  const [initial] = useOpening(() => [call('squad', { club })]);
  const { home } = useApp(), own = club === home!.manager.club, [rows, setRows] = useState<PlayerRow[]>(initial), [open, setOpen] = useState<number | undefined>(() => player ?? [...initial].sort((a, b) => lv(b) - lv(a))[0]?.id), [[key, up], setSort] = useState<[Sort, boolean]>(['pos', true]), [columnOrder, setColumnOrder] = useState<ColumnKey[]>(savedOrder), [visibleColumns, setVisibleColumns] = useState<ColumnKey[]>(savedVisible), [showColumns, setShowColumns] = useState(false), c = clubOf(club), place = home!.table.find((r) => r.club === club);
  useEffect(() => { let on = true; call('squad', { club }).then((r) => { if (!on) return; setRows(r); setOpen((o) => o ?? [...r].sort((a, b) => lv(b) - lv(a))[0]!.id); }).catch(fail); return () => { on = false; }; }, [club, home!.round, home!.date]);
  useEffect(() => { if (player) setOpen(player); }, [player]);
  useEffect(() => { stay({ at: 'squad', ...(!own && { club }), player: open }); }, [own, club, open]);
  const by = key === 'you' ? (p: PlayerRow) => -RUNGS.indexOf(p.view.step) : COLUMNS.find((x) => x.key === key)?.by ?? (() => ''), list = [...rows].sort((a, b) => { const x = by(a), y = by(b); return (x < y ? -1 : x > y ? 1 : lv(b) - lv(a)) * (up ? 1 : -1); });
  const available = COLUMNS.filter((x) => own || !['trend', 'limit', 'style', 'ends', 'why'].includes(x.key)).flatMap((x) => (x.key === 'ovr' && !own ? [{ ...x, tip: 'Where in the league he belongs, as your staff see it. A question mark: they are not sure.' }, { key: 'you' as const, name: 'For you', by: (p: PlayerRow) => -RUNGS.indexOf(p.view.step), tip: 'What he would be in your team' }] : [x])), columns = available.filter((x) => visibleColumns.includes(x.key)), ordered = [...columns].sort((a, b) => { const ai = columnOrder.indexOf(a.key), bi = columnOrder.indexOf(b.key); return (ai < 0 ? 999 : ai) - (bi < 0 ? 999 : bi); }), wide = ordered.length + 1, tableWidth = 38 + ordered.reduce((n, x) => n + Number.parseInt(WIDTH[x.key] ?? '180', 10), 0);
  const sort = (k: Sort) => setSort(k === key ? [k, !up] : [k, k === 'name' || k === 'pos' || k === 'age']);
  const moveColumn = (from: ColumnKey, to: ColumnKey) => { if (from === to) return; const next = ordered.map((x) => x.key), a = next.indexOf(from), b = next.indexOf(to); if (a < 0 || b < 0) return; next.splice(b, 0, ...next.splice(a, 1)); const saved = [...next, ...columnOrder.filter((x) => !next.includes(x))]; setColumnOrder(saved); try { localStorage.setItem(ORDER_KEY, JSON.stringify(saved)); } catch { /* reorder lasts for this session */ } };
  const showColumn = (which: ColumnKey, show: boolean) => { const next = show ? [...visibleColumns, which] : visibleColumns.filter((x) => x !== which); setVisibleColumns(next); try { localStorage.setItem(VISIBLE_KEY, JSON.stringify(next)); } catch { /* selection lasts for this session */ } };
  const resetColumns = () => { const next = COLUMNS.map((x) => x.key); setVisibleColumns(next); setColumnOrder(next); try { localStorage.setItem(VISIBLE_KEY, JSON.stringify(next)); localStorage.setItem(ORDER_KEY, JSON.stringify(next)); } catch { /* reset lasts for this session */ } };
  const cell = (x: Column, p: PlayerRow): ReactNode => {
    switch (x.key) {
      case 'name': return <span className="squad-person"><button className="link name" aria-pressed={p.id === open} onClick={() => setOpen(p.id)}>{p.name}</button><StatusPill p={p} /></span>;
      case 'pos': return <><b>{p.position}</b> <span className="soft">{p.others.slice(0, 2).join(' ')}</span></>;
      case 'age': return p.age;
      case 'ovr': return <Level p={p} />;
      case 'you': return <Word v={p.view} />;
      case 'trend': return p.trend !== undefined && <Trend v={p.trend} />;
      case 'energy': return <Bar v={p.energy} label={`${p.energy}% energy`} />;
      case 'limit': return p.limit ? <Bars t={tierOf(p.limit[0])} to={tierOf(p.limit[1])} title="A rough idea" /> : 'Not known yet';
      case 'ends': return p.ends?.slice(0, 4) ?? none;
      case 'apps': return p.apps || none;
      case 'goals': return p.goals || none;
      case 'rating': return p.rating ? p.rating.toFixed(2) : none;
      case 'style': return p.style ? cap(p.style) : none;
      case 'why': return p.note ? <span className={p.note.good ? 'up' : 'down'}>{cap(p.note.text)}</span> : none;
    }
  };
  return <div className="squad">
    <Card title={<span className="row"><Badge club={c} size={26} />{own ? 'Your squad' : c.name} <Ovr v={c.ovr} title="The team" /></span>} side={<div className="squad-tools"><span className="soft">{place ? ord(place.place) : inLeague(c.division)}, {STYLE_NAME[c.style]}, {c.shape}{!own && <> <button className="link" onClick={() => go({ at: 'squad' })}>Your squad</button></>}</span>{own && <><button className="bt" type="button" onClick={() => go({ at: 'staff', tab: 'training' })}>Training</button><button className="bt" type="button" onClick={() => go({ at: 'transfers', tab: 'contracts' })}>Contracts</button></>}<button className="bt" type="button" aria-expanded={showColumns} onClick={() => setShowColumns(!showColumns)}>Columns ({columns.length})</button><ExportButton /></div>}>
      {showColumns && <div className="squad-column-picker" role="group" aria-label="Choose squad columns"><div className="squad-column-picker-head"><b>Show columns</b><button className="link" type="button" onClick={resetColumns}>Reset</button></div>{available.map((x) => <label key={x.key}><input type="checkbox" checked={visibleColumns.includes(x.key)} onChange={(e) => showColumn(x.key, e.currentTarget.checked)} /><span>{x.name}</span></label>)}</div>}
      {c.coach && <div className="coach row"><Face who={c.coach} size={56} clothes="suit" colours={c.colours} /><div><small className="soft">Head coach, {c.coach.age} years, {c.coach.nationality}</small><b>{c.coach.name}</b><span className="small">{IDEA[c.coach.idea]}{c.coach.known.map((k) => ` ${k}.`).join('')}</span></div></div>}
      <div className="grow"><table className="players squad-table" style={{ minWidth: `${tableWidth}px` }}><colgroup><col style={{ width: '38px' }} />{ordered.map((x) => <col key={x.key} style={WIDTH[x.key] ? { width: WIDTH[x.key] } : undefined} />)}</colgroup><thead><tr><th aria-label="Player face" />{ordered.map((x) => <th key={x.key} className={x.right ? 'r' : ''} title={`${x.tip ?? ''} · Drag to move this column`} aria-sort={x.key === key ? (up ? 'ascending' : 'descending') : undefined} draggable onDragStart={(e: DragEvent<HTMLTableCellElement>) => e.dataTransfer.setData('text/plain', x.key)} onDragOver={(e: DragEvent<HTMLTableCellElement>) => e.preventDefault()} onDrop={(e: DragEvent<HTMLTableCellElement>) => { e.preventDefault(); moveColumn(e.dataTransfer.getData('text/plain') as ColumnKey, x.key); }}>{x.by ? <button className="plain" onClick={() => sort(x.key as Sort)}>{x.name}</button> : x.name}</th>)}</tr></thead>
        <tbody>{ordered.length ? list.map((p, i) => <Fragment key={p.id}>{key === 'pos' && list[i - 1]?.unit !== p.unit && <tr className="group"><th colSpan={wide}>{UNITS[p.unit]}</th></tr>}<tr className={`pick ${p.id === open ? 'on' : ''}`} onClick={() => setOpen(p.id)}>
          <td><Face who={p} size={28} clothes={p.position === 'GK' ? c.kits.keeper : c.kits.home} /></td>{ordered.map((x) => <td key={x.key} className={`${x.right ? 'r ' : ''}${['age', 'apps', 'goals', 'rating', 'ends'].includes(x.key) ? 'num ' : ''}${x.key === 'why' || x.key === 'style' ? 'small ' : ''}${x.key === 'why' ? 'why1' : ''}`} title={x.key === 'why' ? p.note && cap(p.note.text) : x.key === 'style' ? p.style && styleSays(p.style, p.position) : undefined}>{cell(x, p)}</td>)}</tr></Fragment>) : <tr><td colSpan={wide} className="soft">Choose columns above to show player details.</td></tr>}</tbody>
      </table></div>
    </Card>
    {open !== undefined && <PlayerPanel key={open} id={open} own={own} club={club} />}
  </div>;
}
/** What he would show if the match were today, for a man nobody has seen play yet */
function Today({ id }: { id: number }) {
  const { home } = useApp(), [t, setT] = useState<TeamView | undefined>(() => cached('team', {}));
  useEffect(() => { let on = true; call('team', {}).then((x) => { if (on) setT(x); }).catch(fail); return () => { on = false; }; }, [home]);
  if (!t) return null;
  const x = t.tonight.players.find((q) => q.player === id); if (!x) return <p className="soft">He is not in your eleven now.</p>;
  return <div className="today1"><h3>If the match were today</h3><p className="row"><Ovr v={x.level} /> <Diff v={x.level - x.usual} says /> <span className="soft small">against his usual level</span></p>{x.helps && <p className="small"><span className="up">Helps:</span> {x.helps.text}</p>}{x.hurts && <p className="small"><span className="down">Holds him back:</span> {x.hurts.text}</p>}</div>;
}
/** the page of the player card that stays open from one man to the next */
type About = 'now' | 'numbers' | 'form' | 'skills' | 'past';
let about: About = 'now';
/** the player card shows him from his head to his shorts */
const PANEL = { top: 2.0, bottom: 0.8, turn: 0.25 };
const GROUPS: [string, Attribute[]][] = [['On the ball', ['passing', 'firstTouch', 'dribbling', 'crossing', 'shooting', 'finishing', 'heading']], ['Without it', ['tackling', 'positioning', 'workRate', 'aggression']], ['Mind', ['vision', 'composure', 'leadership']], ['Body', ['pace', 'acceleration', 'strength', 'stamina', 'jumping']]], KEEPER: [string, Attribute[]][] = [['Goalkeeping', ['reflexes', 'handling', 'distribution', 'aerial']], ['Mind', ['composure', 'positioning', 'leadership', 'vision']], ['Body', ['jumping', 'strength', 'acceleration']]], label = (a: string) => cap(a.replace(/[A-Z]/g, (m) => ` ${m.toLowerCase()}`));
/** A man without a club wears plain grey */
const GREY = { pattern: 'plain', shirt: '#8b8794', second: '#8b8794', sleeve: '#8b8794', shorts: '#5f5b6b', sock: '#8b8794', number: '#8b8794', collar: '#5f5b6b' };
export function PlayerPanel({ id, own, club, close, onShortlistChanged }: { id: number; own: boolean; club?: number; close?: () => void; onShortlistChanged?: () => void }) {
  const app = useApp(), home = app.home!, [p, setP] = useState<PlayerCard | undefined>(() => cached('player', { id })), [offer, setOffer] = useState(false), [want, setWant] = useState(about), turn = (v: About) => { about = v; setWant(v); }, mine = clubOf(home.manager.club), c = club === undefined ? { colours: ['#5f5b6b', '#ffffff'] as [string, string], kits: { home: { ...mine.kits.home, ...GREY } as typeof mine.kits.home, keeper: { ...mine.kits.home, ...GREY } as typeof mine.kits.home } } : clubOf(club);
  useEffect(() => { let on = true; call('player', { id }).then((x) => { if (on) setP(x); }).catch(fail); return () => { on = false; }; }, [id, home]);
  const style = { '--c': deepOf(c.colours) } as CSSProperties;
  if (!p) return <aside className="card panel" style={style}><div className="top">{close && <button type="button" className="shut" aria-label="Close player card" title="Close" onClick={close}>×</button>}</div><div className="in" /></aside>;
  const at: About = (want === 'form' && !own) || (want === 'past' && !p.career.length && p.levels.length < 2) ? 'now' : want;
  const reasons = p.reasons.filter((r) => Math.abs(r.pull) >= 0.05).sort((a, b) => b.pull - a.pull);
  return <aside className="card panel" style={style} aria-label={p.name}>
    <div className={`top${close ? ' closable' : ''}`}>{close && <button type="button" className="shut" aria-label="Close player card" title="Close" onClick={close}>×</button>}<span className="fig" aria-hidden="true"><Figure who={p} height={210} clothes={p.position === 'GK' ? c.kits.keeper : c.kits.home} keeper={p.position === 'GK'} number={p.number} frame={PANEL} lives="player" /></span><div className="tx"><h2>{p.name}</h2><span className="small">{p.age} years, {p.nationality}, {p.foot === 'both' ? 'two-footed' : `${p.foot}-footed`}</span><span className="small">{p.position}{p.others.length > 0 && `, also ${p.others.join(', ')}`}{p.abroad && `. Plays in ${countryOf(p.abroad)}`}</span><strong><Level p={p} /> {p.ovr === undefined ? tierName(p.view.tier) : tierName(tierOf(p.ovr))} {p.trend !== undefined && <small><Trend v={p.trend} /></small>} <StatusPill p={p} /></strong></div></div>
    <Pick label="About him" value={at} options={[['now', 'Overview'], ['numbers', 'Numbers'], ...(own ? [['form', 'Form'] as const] : []), ['skills', 'Skills'], ...(p.career.length || p.levels.length > 1 ? [['past', 'Seasons'] as const] : [])]} onChange={turn} />
    <div className="in" key={at}>{at === 'now' && <>
    {p.attributes ? <Range p={p} /> : <Staff p={p} />}
    <dl className="facts num cost"><div><dt>{p.club === undefined && !p.abroad ? 'Fee' : p.money.asked ? 'His club asks' : 'Worth'}</dt><dd>{p.club === undefined && !p.abroad ? 'None' : cash(p.money.price)}</dd></div><div>{p.money.wage !== undefined ? <><dt>Earns <WagePeriod /></dt><dd><WageAmount monthly={p.money.wage} /></dd></> : <><dt>Wants <WagePeriod /></dt><dd><WageAmount monthly={p.money.wants} /></dd></>}</div><div><dt>Contract until</dt><dd>{p.money.ends.slice(0, 4) || 'None'}</dd></div>{p.money.clause !== undefined && <div title="Whoever pays this in a window may talk to him, and his club can’t say no"><dt>Clause</dt><dd>{cash(p.money.clause)}</dd></div>}</dl>
    {p.shirts !== undefined && <p className="small soft">His name sells about <b>{cash(p.shirts)}</b> in shirts a year.</p>}
    {p.loan !== undefined && <p className="note1 small">{p.loan === home.manager.club ? 'Your man, out on loan until 30 June.' : `On loan from ${clubOf(p.loan).name} until 30 June.`}</p>}
    {([['Open', p.cup], ['Continental', p.euro]] as const).map(([name, n]) => n && <p key={name} className="small">In the {name} Cup: {plural(n.apps, 'match', 'matches')}{n.goals > 0 && `, ${plural(n.goals, 'goal')}`}{n.assists > 0 && `, ${plural(n.assists, 'assist')}`}.</p>)}
    {p.money.why.length > 0 && <ul className="because small soft">{p.money.why.map((w) => <li key={w}>{w}</li>)}</ul>}
    <About1 p={p} /><Honoured of={p.awards} />{p.traits.length > 0 && <ul className="traits small">{p.traits.map((t) => <li key={t}><b>{cap(t)}.</b> <span className="soft">{TRAIT_SAYS[t]}</span></li>)}</ul>}</>}
    {at === 'numbers' && <KeyNumbers key={p.id} p={p} />}
    {at === 'form' && <>
    {own && <>{reasons.length ? <><h3>What he is showing, and why</h3><ul className="reasons">{reasons.map((r) => <li key={r.condition}><span><b>{CONDITION[r.condition]}</b><small>{cap(r.text)}</small></span><span className="pull"><i data-good={r.pull > 0} style={{ width: `${Math.min(50, (Math.abs(r.pull) / 2.2) * 50)}%` }} /></span><span className="r"><Diff v={r.pull} hide={0} /></span></li>)}</ul></> : <p className="soft">{p.needs.seen ? 'Nothing is lifting him or holding him back much.' : 'He hasn’t played yet. After his first match you see here what lifts him and what holds him back.'}</p>}{!reasons.length && !p.needs.seen && <Today id={p.id} />}
      <p className="need">{p.needs.main ? <>He needs <b>{p.needs.main}</b>{p.needs.second && <> and <b>{p.needs.second}</b></>}.</> : p.needs.seen ? `We are still learning what he needs (${plural(p.needs.seen, 'match', 'matches')} watched).` : 'Play him and we will learn what he needs.'}{p.partner && <> Best understanding: {p.partner.name}.</>}</p></>}</>}
    {at === 'skills' && <>
    {p.weak === undefined && <p className="soft">Your scout has not watched him yet, so nobody knows his habits or his weaker foot.</p>}{!p.attributes && <p className="soft">{own ? 'His attributes show here once you know him.' : 'You only see the attributes of your own men. What your analyst and your scout think of him is in the overview.'}</p>}
    {p.position !== 'GK' && p.weak !== undefined && <div className="feet small"><span><b>Weaker foot</b> <span className="dots" role="img" aria-label={`${p.weak} of 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} data-on={i <= p.weak!} />)}</span> <span className="soft">{WEAK_SAYS[p.weak - 1]}</span></span><Ways p={p} /></div>}
    {p.attributes && <div className="attrs">{(p.position === 'GK' ? KEEPER : GROUPS).map(([name, list]) => <div key={name}><h3>{name}</h3>{list.filter((a) => ATTRIBUTES.includes(a)).map((a) => <div key={a} className="attr"><span>{label(a)}</span><b className="num" data-tier={p.attributes![a] >= 80 ? 4 : p.attributes![a] >= 70 ? 3 : p.attributes![a] >= 55 ? 2 : 1}>{p.attributes![a]}</b></div>)}</div>)}</div>}
    {own && p.teach && <Teach key={p.id} p={p} teach={p.teach} done={() => call('player', { id }).then(setP).catch(fail)} />}</>}
    {at === 'past' && <>
    {p.levels.length > 1 && <Line levels={p.levels} />}
    {p.career.length > 0 && <><h3>Seasons before</h3><table className="career"><thead><tr><th>Season</th><th>Club</th>{p.attributes && <th>Level</th>}<th className="r">Apps</th><th className="r">Goals</th><th className="r">Rating</th></tr></thead><tbody>{p.career.map((s) => <tr key={`${s.year}/${s.club}`}><td className="num">{seasonName(s.year)}</td><td><Badge club={clubOf(s.club)} size={18} /></td>{s.ovr !== undefined && <td><Ovr v={s.ovr} title="At the end of that season" /></td>}<td className="r num">{s.apps}</td><td className="r num" title={plural(s.assists, 'assist')}>{s.goals}</td><td className="r num">{s.apps ? s.rating.toFixed(1) : '–'}</td></tr>)}</tbody></table></>}</>}</div>
    <div className="acts">{!own && !home.handed && <button className="bt" disabled={!p.userWatched && p.userWatchPlaces === 0} onClick={() => call('watchPlayer', { player: id, on: !p.userWatched }).then(() => call('player', { id })).then(setP).catch(fail)}>{p.userWatched ? 'Remove from watch list' : 'Watch him'}</button>}{!home.handed && <button className="bt star" aria-pressed={p.shortlisted} onClick={() => call('star', { player: id, on: !p.shortlisted }).then(() => call('player', { id })).then((next) => { setP(next); onShortlistChanged?.(); }).catch(fail)}>{p.shortlisted ? '★ Shortlisted' : '☆ Shortlist'}</button>}{!own && p.loan === undefined && !home.handed && <button className="go" onClick={() => setOffer(true)}>Make an offer</button>}{own && p.loan === undefined && !home.handed && home.window !== undefined && <button className="go" onClick={() => setOffer(true)}>Contract and sale</button>}{own && <button className="go" onClick={() => go({ at: 'team', player: id })}>See him in the team</button>}</div>
    {!own && offer && <OfferForm id={id} shut={() => setOffer(false)} />}{own && offer && <KeepDrawer id={id} shut={() => setOffer(false)} />}
  </aside>;
}
/** His playstyle, and one sentence about him in the role he has in your team or would get */
function About1({ p }: { p: PlayerCard }) {
  const j = p.job, pos = j?.position ?? p.position, pair = j && pairOf(p.id, pos, p.style, j.men), k = p.style && mannerIn(p.style, p.position);
  if (!p.style && !j?.plays) return null;
  return <><p className="small playstyle">{p.style && <><b className="tag">{cap(p.style)}</b> </>}{j && <><span className="soft">{!j.plays && 'In your team: '}{j.plays ? inRole(j.role) : low(inRole(j.role))}</span> </>}{himself(p.style, pos, j && besideOf(p.id, pos, j.men))}{k?.role && k.role !== j?.role && k.positions.includes(p.position) && <span className="soft"> Most himself as {/^[aeiou]/.test(k.role) ? 'an' : 'a'} {k.role}.</span>}</p>
    {pair && <p className={`small mate ${pair.good ? 'good' : 'bad'}`}>{pairSays(pair)}</p>}</>;
}
const low = (s: string) => `${s[0]!.toLowerCase()}${s.slice(1)}`;
const HOPE = { good: 'Good chance', even: 'Could go either way', poor: 'Small chance' };
/** The coach teaches him one habit, over weeks */
function Teach({ p, teach, done }: { p: PlayerCard; teach: NonNullable<PlayerCard['teach']>; done: () => Promise<void> }) {
  const [trait, setTrait] = useState(teach.options[0]?.trait), [busy, setBusy] = useState(false), o = teach.options.find((q) => q.trait === trait), put = async (t: typeof trait | null) => { setBusy(true); try { await call('teach', { player: p.id, trait: t ?? null }); await done(); } catch (e) { fail(e); } finally { setBusy(false); } };
  return <section><h3>Teach him a habit</h3>
    {teach.now ? <div className="row"><span className="small"><b>{cap(teach.now.trait)}.</b> <span className="soft">About {plural(teach.now.weeks, 'week', 'weeks')} to go.</span></span><button className="bt" disabled={busy} onClick={() => void put(null)}>Stop</button></div>
      : teach.closed || !o ? <p className="soft small">{teach.closed}</p>
        : <><div className="row"><select aria-label="Habit" value={trait} onChange={(e) => setTrait(e.target.value as typeof trait)}>{teach.options.map((q) => <option key={q.trait} value={q.trait}>{cap(q.trait)}</option>)}</select><button className="bt" disabled={busy} onClick={() => void put(trait)}>Teach him</button></div>
          <p className="soft small">{TRAIT_SAYS[o.trait]} {HOPE[o.hope]}, about {o.weeks} weeks.</p></>}
  </section>;
}
/** Where he stands between his worst, his best and his limit. Only for men you know. */
function Range({ p }: { p: PlayerCard }) {
  if (p.ovr === undefined || p.best === undefined || p.worst === undefined || !p.limit) return null;
  const [least, most] = p.limit, lo = Math.min(p.worst, p.ovr, least) - 4, hi = Math.max(most, p.best) + 2, on = (v: number) => ((v - lo) / (hi - lo)) * 100;
  return <>
    <div className="range" role="img" aria-label={`Showing ${tierSaid(p.ovr)} level now. Best so far ${tierSaid(p.best)}. We think his limit is ${tierSaid(least)} to ${tierSaid(most)}.`}><i className="seen" style={{ left: `${on(p.worst)}%`, right: `${100 - on(p.best)}%` }} /><i className="limit" style={{ left: `${on(least)}%`, right: `${100 - on(most)}%` }} /><b style={{ left: `${on(p.ovr)}%` }} /></div>
    <dl className="facts num"><div><dt>Now</dt><dd><Ovr v={p.ovr} /></dd></div><div><dt><i className="seen" />Best so far</dt><dd><Ovr v={p.best} title="" /></dd></div><div><dt><i className="limit" />Could reach</dt><dd><Bars t={tierOf(least)} to={tierOf(most)} title="A rough idea" /></dd></div></dl>
  </>;
}
/** What your two men think of somebody you don't know */
function Staff({ p }: { p: PlayerCard }) {
  const q = p.staff; if (!q) return null;
  const row = (who: string, by: string, o: Opinion) => <li><p><b>{who}</b> <Said o={o} /></p><p>{o.says}</p><p className="soft small">{by}</p></li>, apart = q.analyst && Math.abs(RUNGS.indexOf(q.analyst.step) - RUNGS.indexOf(q.scout.step)) > 1;
  return <section className="staff1">{q.settles ? <p className="note1 small">He is new here. After {plural(q.settles, 'more match', 'more matches')} you will know exactly what he can do.</p> : <><p><Word v={p.view} /> <span className="soft small">{apart ? 'Your two men disagree.' : `They are ${SURE[p.view.sure]}.`}</span></p>{p.advice && <p className="small">{p.advice.why} <span className="soft">Risk: {p.advice.risk}{p.view.could ? ' He could still get better.' : ''}</span></p>}</>}
    <ul>{q.analyst ? row('Your analyst', `From ${plural(q.analyst.seen, 'match', 'matches')} of numbers`, q.analyst) : <li><p><b>Your analyst</b></p><p className="soft">{p.abroad ? 'He gets no numbers from abroad, so only your scout can judge him.' : 'He has no numbers of him yet.'}</p></li>}{row('Your scout', q.scout.seen ? `Has watched him ${q.scout.seen === 1 ? 'once' : `${q.scout.seen} times`}` : 'Has never watched him', q.scout)}</ul></section>;
}
/** Where a wide man goes with the ball: the thick arrow is what he likes best. The goal is at the top. */
function Ways({ p }: { p: PlayerCard }) {
  if (!/^[LR][WM]$/.test(p.position)) return null;
  const right = p.position.startsWith('R'), good = p.foot === 'both' ? 'both' : p.foot === (right ? 'right' : 'left') ? 'outside' : 'inside', has = (t: PlayerCard['traits'][number]) => p.traits.includes(t);
  const is = (...l: string[]) => p.style !== undefined && l.includes(p.style);
  const inside = has('cuts inside') || is('cutter') ? 3 : good === 'outside' ? 1 : 2, outside = has('goes outside') || has('crosses early') || is('speedster', 'crosser') ? 3 : good === 'inside' ? 1 : 2, behind = has('runs in behind') || has('knocks it past his man') || is('runner', 'speedster') ? 3 : 0, most = Math.max(inside, outside, behind);
  const arrows: [string, number, string, string][] = [['inside', inside, 'M96 66 C94 48 84 38 68 32', 'M68 32 l9 -1 M68 32 l5 7'], ['outside', outside, 'M104 66 C106 48 106 32 103 14', 'M103 14 l-5 7 M103 14 l6 6'], ['behind', behind, 'M99 66 C98 46 94 28 86 13', 'M86 13 l-1 9 M86 13 l8 4']], told = arrows.filter((a) => a[1] === most).map((a) => a[0]).join(' and ');
  return <figure className="ways"><svg viewBox="0 0 120 76" role="img" aria-label={`Goes ${told}`}><g transform={right ? undefined : 'translate(120 0) scale(-1 1)'}><rect x="1" y="4" width="118" height="80" rx="2" className="grass" /><path d="M26 4 V30 H94 V4 M44 4 V13 H76 V4" className="lines" />{arrows.map(([k, n, way, tip]) => n > 0 && <path key={k} d={`${way} ${tip}`} className="way" data-most={n === most} style={{ strokeWidth: 0.8 + n * 0.9 }} />)}<circle cx="99" cy="68" r="4" className="man" /></g></svg><figcaption className="soft">Goes {told}</figcaption></figure>;
}
/** His level match by match */
function Line({ levels }: { levels: { round: number; ovr: number }[] }) {
  const lo = Math.min(...levels.map((l) => l.ovr)) - 1, hi = Math.max(...levels.map((l) => l.ovr)) + 1, x = (i: number) => 6 + (i / (levels.length - 1)) * 288, y = (v: number) => 54 - ((v - lo) / (hi - lo)) * 48;
  return <figure className="line"><h3>Level in each match he played</h3><svg viewBox="0 0 300 60" role="img" aria-label={`Level in the last ${levels.length} matches, from ${tierSaid(levels[0]!.ovr)} to ${tierSaid(levels.at(-1)!.ovr)}`}><polyline points={levels.map((l, i) => `${x(i)},${y(l.ovr)}`).join(' ')} />{levels.map((l, i) => <circle key={l.round} cx={x(i)} cy={y(l.ovr)} r={i === levels.length - 1 ? 4 : 2.6}><title>{`${roundName(l.round)}: ${tierSaid(l.ovr)} level`}</title></circle>)}</svg><figcaption className="soft small row sp"><span>Matchday {levels[0]!.round}</span><span>Lowest: {tierSaid(lo + 1)}, highest: {tierSaid(hi - 1)}</span><span>{levels.at(-1)!.round}</span></figcaption></figure>;
}
