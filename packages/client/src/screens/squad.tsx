import { type CSSProperties, Fragment, useEffect, useState } from 'react';
import { ATTRIBUTES, type Attribute, type Unit } from '@bl/shared';
import type { PlayerCard, PlayerRow } from '@bl/server/protocol';
import { Figure } from '../figure.tsx';
import { Badge, Bar, Card, cash, Diff, Face, Ovr, Pick, plural, StatusPill, STYLE_NAME, Trend, seasonName } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, deepOf, fail, go, useApp } from '../state.ts';
import { mannerIn } from '@bl/engine';
import { cap, CONDITION, styleSays, TRAIT_SAYS, WEAK_SAYS } from '../words.ts';
import { ord } from './club.tsx';
import { OfferForm } from './deals.tsx';
import { KeepDrawer } from './keep.tsx';

const UNITS: Record<Unit, string> = { Keeper: 'Goalkeepers', Defence: 'Defenders', Midfield: 'Midfielders', Attack: 'Attackers' }, ORDER = Object.keys(UNITS);
type Sort = 'name' | 'pos' | 'age' | 'ovr' | 'trend' | 'energy' | 'limit' | 'apps' | 'goals' | 'rating';
const COLUMNS: { key: Sort; name: string; by: (p: PlayerRow) => number | string; right?: boolean; tip?: string }[] = [
  { key: 'name', name: 'Player', by: (p) => p.name }, { key: 'pos', name: 'Position', by: (p) => ORDER.indexOf(p.unit) * 100 - p.ovr / 100 }, { key: 'age', name: 'Age', by: (p) => p.age, right: true }, { key: 'ovr', name: 'OVR', by: (p) => p.ovr, right: true }, { key: 'trend', name: 'Trend', by: (p) => p.trend, tip: 'The last weeks' }, { key: 'energy', name: 'Energy', by: (p) => p.energy },
  { key: 'limit', name: 'Could reach', by: (p) => p.limit[1], tip: 'A rough idea of the most he could become' }, { key: 'apps', name: 'Apps', by: (p) => p.apps, right: true }, { key: 'goals', name: 'Goals', by: (p) => p.goals, right: true }, { key: 'rating', name: 'Rating', by: (p) => p.rating, right: true },
];
const IDEA: Record<string, string> = { possession: 'Wants the ball and patience.', 'counter-attack': 'Waits, then strikes fast.', 'high press': 'Wants the ball back at once.', balanced: 'Has no favourite style.', 'low block': 'Builds on a safe defence.', gegenpress: 'Presses everywhere and attacks at once.' };
const none = <span className="soft">–</span>;
export function Squad({ club, player }: { club: number; player?: number }) {
  const { home } = useApp(), own = club === home!.manager.club, [rows, setRows] = useState<PlayerRow[]>(), [open, setOpen] = useState<number | undefined>(player), [[key, up], setSort] = useState<[Sort, boolean]>(['pos', true]), c = clubOf(club), place = home!.table.find((r) => r.club === club);
  useEffect(() => { let on = true; call('squad', { club }).then((r) => { if (!on) return; setRows(r); setOpen((o) => o ?? [...r].sort((a, b) => b.ovr - a.ovr)[0]!.id); }).catch(fail); return () => { on = false; }; }, [club, home!.round, home!.date]);
  useEffect(() => { if (player) setOpen(player); }, [player]);
  if (!rows) return null;
  const by = COLUMNS.find((x) => x.key === key)!.by, list = [...rows].sort((a, b) => { const x = by(a), y = by(b); return (x < y ? -1 : x > y ? 1 : b.ovr - a.ovr) * (up ? 1 : -1); });
  const sort = (k: Sort) => setSort(k === key ? [k, !up] : [k, k === 'name' || k === 'pos' || k === 'age']);
  return <div className="squad">
    <Card title={<span className="row"><Badge club={c} size={26} />{own ? 'Your squad' : c.name} <Ovr v={c.ovr} title="Team overall" /></span>} side={<span className="soft">{place ? ord(place.place) : `Division ${c.division}`}, {STYLE_NAME[c.style]}, {c.shape}{!own && <> <button className="link" onClick={() => go({ at: 'squad' })}>Your squad</button></>}</span>}>
      {c.coach && <div className="coach row"><Face who={c.coach} size={56} clothes="suit" colours={c.colours} /><div><small className="soft">Head coach, {c.coach.age} years, {c.coach.nationality}</small><b>{c.coach.name}</b><span className="small">{IDEA[c.coach.idea]}{c.coach.known.map((k) => ` ${k}.`).join('')}</span></div></div>}
      <div className="grow"><table className="players"><thead><tr><th></th>{COLUMNS.map((x) => <th key={x.key} className={x.right ? 'r' : ''} title={x.tip} aria-sort={x.key === key ? (up ? 'ascending' : 'descending') : undefined}><button className="plain" onClick={() => sort(x.key)}>{x.name}</button></th>)}{own && <th className="why1">Main reason</th>}</tr></thead>
        <tbody>{list.map((p, i) => <Fragment key={p.id}>{key === 'pos' && list[i - 1]?.unit !== p.unit && <tr className="group"><th colSpan={own ? 12 : 11}>{UNITS[p.unit]}</th></tr>}<tr className={`pick ${p.id === open ? 'on' : ''}`} onClick={() => setOpen(p.id)}>
          <td><Face who={p} size={28} clothes={p.position === 'GK' ? c.kits.keeper : c.kits.home} /></td><td><button className="link name" aria-pressed={p.id === open} onClick={() => setOpen(p.id)}>{p.name}</button> <StatusPill p={p} /></td><td className="small"><b>{p.position}</b> <span className="soft">{p.others.slice(0, 2).join(' ')}</span></td><td className="r num">{p.age}</td><td className="r"><Ovr v={p.ovr} /></td><td><Trend v={p.trend} /></td><td><Bar v={p.energy} label={`${p.energy}% energy`} /></td><td className="num small soft">{p.limit[0]}–{p.limit[1]}</td><td className="r num">{p.apps || none}</td><td className="r num">{p.goals || none}</td><td className="r num">{p.rating ? p.rating.toFixed(2) : none}</td>{own && <td className="small why1" title={p.note && cap(p.note.text)}>{p.note && <span className={p.note.good ? 'up' : 'down'}>{cap(p.note.text)}</span>}</td>}</tr></Fragment>)}</tbody>
      </table></div>
    </Card>
    {open !== undefined && <PlayerPanel key={open} id={open} own={own} club={club} />}
  </div>;
}
/** the page of the player card that stays open from one man to the next */
type About = 'now' | 'form' | 'skills' | 'past';
let about: About = 'now';
/** the player card shows him from his head to his shorts */
const PANEL = { top: 2.0, bottom: 0.8, turn: 0.25 };
const GROUPS: [string, Attribute[]][] = [['On the ball', ['passing', 'firstTouch', 'dribbling', 'crossing', 'shooting', 'finishing', 'heading']], ['Without it', ['tackling', 'positioning', 'workRate', 'aggression']], ['Mind', ['vision', 'composure', 'leadership']], ['Body', ['pace', 'acceleration', 'strength', 'stamina', 'jumping']]], KEEPER: [string, Attribute[]][] = [['Goalkeeping', ['reflexes', 'handling', 'distribution', 'aerial']], ['Mind', ['composure', 'positioning', 'leadership', 'vision']], ['Body', ['jumping', 'strength', 'acceleration']]], label = (a: string) => cap(a.replace(/[A-Z]/g, (m) => ` ${m.toLowerCase()}`));
/** A man without a club wears plain grey */
const GREY = { pattern: 'plain', shirt: '#8b8794', second: '#8b8794', sleeve: '#8b8794', shorts: '#5f5b6b', sock: '#8b8794', number: '#8b8794', collar: '#5f5b6b' };
export function PlayerPanel({ id, own, club }: { id: number; own: boolean; club?: number }) {
  const app = useApp(), home = app.home!, [p, setP] = useState<PlayerCard>(), [offer, setOffer] = useState(false), [want, setWant] = useState(about), turn = (v: About) => { about = v; setWant(v); }, mine = clubOf(home.manager.club), c = club === undefined ? { colours: ['#5f5b6b', '#ffffff'] as [string, string], kits: { home: { ...mine.kits.home, ...GREY } as typeof mine.kits.home, keeper: { ...mine.kits.home, ...GREY } as typeof mine.kits.home } } : clubOf(club);
  useEffect(() => { let on = true; call('player', { id }).then((x) => { if (on) setP(x); }).catch(fail); return () => { on = false; }; }, [id, home]);
  const style = { '--c': deepOf(c.colours) } as CSSProperties;
  if (!p) return <aside className="card panel" style={style}><div className="top" /><div className="in" /></aside>;
  const at: About = (want === 'form' && !own) || (want === 'past' && !p.career.length && p.levels.length < 2) ? 'now' : want;
  const lo = Math.min(p.worst, p.ovr, p.limit[0]) - 4, hi = Math.max(p.limit[1], p.best) + 2, on = (v: number) => ((v - lo) / (hi - lo)) * 100, reasons = p.reasons.filter((r) => Math.abs(r.pull) >= 0.05).sort((a, b) => b.pull - a.pull);
  return <aside className="card panel" style={style} aria-label={p.name}>
    <div className="top"><span className="fig" aria-hidden="true"><Figure who={p} height={210} clothes={p.position === 'GK' ? c.kits.keeper : c.kits.home} keeper={p.position === 'GK'} number={p.number} frame={PANEL} /></span><div className="tx"><h2>{p.name}</h2><span className="small">{p.age} years, {p.nationality}, {p.foot === 'both' ? 'two-footed' : `${p.foot}-footed`}</span><span className="small">{p.position}{p.others.length > 0 && `, also ${p.others.join(', ')}`}</span><strong className="num">{Math.round(p.ovr)} <small><Trend v={p.trend} /></small> <StatusPill p={p} /></strong></div></div>
    <Pick label="About him" value={at} options={[['now', 'Overview'], ...(own ? [['form', 'Form'] as const] : []), ['skills', 'Skills'], ...(p.career.length || p.levels.length > 1 ? [['past', 'Seasons'] as const] : [])]} onChange={turn} />
    <div className="in" key={at}>{at === 'now' && <>
    <div className="range" role="img" aria-label={`Showing ${Math.round(p.ovr)} now. Best so far ${Math.round(p.best)}. We think his limit is ${p.limit[0]} to ${p.limit[1]}.`}><i className="seen" style={{ left: `${on(p.worst)}%`, right: `${100 - on(p.best)}%` }} /><i className="limit" style={{ left: `${on(p.limit[0])}%`, right: `${100 - on(p.limit[1])}%` }} /><b style={{ left: `${on(p.ovr)}%` }} /></div>
    <dl className="facts num"><div><dt>Now</dt><dd>{Math.round(p.ovr)}</dd></div><div><dt><i className="seen" />Best so far</dt><dd>{Math.round(p.best)}</dd></div><div><dt><i className="limit" />Could reach</dt><dd>{p.limit[0]} to {p.limit[1]}</dd></div></dl>
    <dl className="facts num cost"><div><dt>{p.club === undefined ? 'Fee' : p.money.asked ? 'His club asks' : 'Worth'}</dt><dd>{p.club === undefined ? 'None' : cash(p.money.price)}</dd></div><div title="In a month">{p.money.wage !== undefined ? <><dt>Earns a month</dt><dd>{cash(p.money.wage)}</dd></> : <><dt>Wants a month</dt><dd>{cash(p.money.wants)}</dd></>}</div><div><dt>Contract until</dt><dd>{p.money.ends.slice(0, 4) || 'None'}</dd></div>{p.money.clause !== undefined && <div title="Whoever pays this in a window may talk to him, and his club can’t say no"><dt>Clause</dt><dd>{cash(p.money.clause)}</dd></div>}</dl>
    {p.loan !== undefined && <p className="note1 small">{p.loan === home.manager.club ? 'Your man, out on loan until 30 June.' : `On loan from ${clubOf(p.loan).name} until 30 June.`}</p>}
    {p.money.why.length > 0 && <ul className="because small soft">{p.money.why.map((w) => <li key={w}>{w}</li>)}</ul>}
    {p.style && <p className="small playstyle"><b className="tag">{cap(p.style)}</b> {styleSays(p.style, p.position)}{((k) => k.role && k.positions.includes(p.position) && <span className="soft"> Most himself as {/^[aeiou]/.test(k.role) ? 'an' : 'a'} {k.role}.</span>)(mannerIn(p.style, p.position))}</p>}{p.traits.length > 0 && <ul className="traits small">{p.traits.map((t) => <li key={t}><b>{cap(t)}.</b> <span className="soft">{TRAIT_SAYS[t]}</span></li>)}</ul>}</>}
    {at === 'form' && <>
    {own && <>{reasons.length ? <><h3>What he is showing, and why</h3><ul className="reasons">{reasons.map((r) => <li key={r.condition}><span><b>{CONDITION[r.condition]}</b><small>{cap(r.text)}</small></span><span className="pull"><i data-good={r.pull > 0} style={{ width: `${Math.min(50, (Math.abs(r.pull) / 2.2) * 50)}%` }} /></span><span className="r"><Diff v={r.pull} hide={0} /></span></li>)}</ul></> : <p className="soft">{p.needs.seen ? 'Nothing is lifting him or holding him back much.' : 'He hasn’t played yet, so there is nothing to go on.'}</p>}
      <p className="need">{p.needs.main ? <>He needs <b>{p.needs.main}</b>{p.needs.second && <> and <b>{p.needs.second}</b></>}.</> : p.needs.seen ? `We are still learning what he needs (${plural(p.needs.seen, 'match', 'matches')} watched).` : 'Play him and we will learn what he needs.'}{p.partner && <> Best understanding: {p.partner.name}.</>}</p></>}</>}
    {at === 'skills' && <>
    {p.position !== 'GK' && <div className="feet small"><span><b>Weaker foot</b> <span className="dots" role="img" aria-label={`${p.weak} of 5`}>{[1, 2, 3, 4, 5].map((i) => <i key={i} data-on={i <= p.weak} />)}</span> <span className="soft">{WEAK_SAYS[p.weak - 1]}</span></span><Ways p={p} /></div>}
    <div className="attrs">{(p.position === 'GK' ? KEEPER : GROUPS).map(([name, list]) => <div key={name}><h3>{name}</h3>{list.filter((a) => ATTRIBUTES.includes(a)).map((a) => <div key={a} className="attr"><span>{label(a)}</span><b className="num" data-tier={p.attributes[a] >= 80 ? 4 : p.attributes[a] >= 70 ? 3 : p.attributes[a] >= 55 ? 2 : 1}>{p.attributes[a]}</b></div>)}</div>)}</div>
    {own && p.teach && <Teach key={p.id} p={p} teach={p.teach} done={() => call('player', { id }).then(setP).catch(fail)} />}</>}
    {at === 'past' && <>
    {p.levels.length > 1 && <Line levels={p.levels} />}
    {p.career.length > 0 && <><h3>Seasons before</h3><table className="career"><thead><tr><th>Season</th><th>Club</th><th className="r">OVR</th><th className="r">Apps</th><th className="r">Goals</th><th className="r">Rating</th></tr></thead><tbody>{p.career.map((s) => <tr key={`${s.year}/${s.club}`}><td className="num">{seasonName(s.year)}</td><td><Badge club={clubOf(s.club)} size={18} /></td><td className="r"><Ovr v={s.ovr} title="At the end of that season" /></td><td className="r num">{s.apps}</td><td className="r num" title={plural(s.assists, 'assist')}>{s.goals}</td><td className="r num">{s.apps ? s.rating.toFixed(1) : '–'}</td></tr>)}</tbody></table></>}</>}</div>
    <div className="acts">{!own && p.loan === undefined && !home.handed && <button className="go" onClick={() => setOffer(true)}>Make an offer</button>}{own && p.loan === undefined && !home.handed && home.window !== undefined && <button className="go" onClick={() => setOffer(true)}>Contract and sale</button>}{own && <button className="go" onClick={() => go({ at: 'team', player: id })}>See him in the team</button>}</div>
    {!own && offer && <OfferForm id={id} shut={() => setOffer(false)} />}{own && offer && <KeepDrawer id={id} shut={() => setOffer(false)} />}
  </aside>;
}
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
  return <figure className="line"><h3>Level in each match he played</h3><svg viewBox="0 0 300 60" role="img" aria-label={`Level in the last ${levels.length} matches, from ${levels[0]!.ovr} to ${levels.at(-1)!.ovr}`}><polyline points={levels.map((l, i) => `${x(i)},${y(l.ovr)}`).join(' ')} />{levels.map((l, i) => <circle key={l.round} cx={x(i)} cy={y(l.ovr)} r={i === levels.length - 1 ? 4 : 2.6}><title>{`Matchday ${l.round}: ${l.ovr}`}</title></circle>)}</svg><figcaption className="soft small row sp"><span>Matchday {levels[0]!.round}</span><span>Lowest {Math.round(lo + 1)}, highest {Math.round(hi - 1)}</span><span>{levels.at(-1)!.round}</span></figcaption></figure>;
}
