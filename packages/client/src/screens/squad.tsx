import { useEffect, useState } from 'react';
import { ATTRIBUTES, type Attribute, type Unit } from '@bl/shared';
import type { PlayerCard, PlayerRow } from '@bl/server/protocol';
import { Badge, Bar, Body, Card, Diff, Face, Ovr, StatusPill, STYLE_NAME, Trend } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, useApp } from '../state.ts';
import { cap, CONDITION } from '../words.ts';
import { ord } from './club.tsx';

const UNITS: [Unit, string][] = [['Keeper', 'Goalkeepers'], ['Defence', 'Defenders'], ['Midfield', 'Midfielders'], ['Attack', 'Attackers']];
export function Squad({ club, player }: { club: number; player?: number }) {
  const { home } = useApp(), own = club === home!.manager.club, [rows, setRows] = useState<PlayerRow[]>(), [open, setOpen] = useState<number | undefined>(player), c = clubOf(club), place = home!.table.find((r) => r.club === club);
  useEffect(() => { call('squad', { club }).then((r) => { setRows(r); setOpen((o) => o ?? [...r].sort((a, b) => b.ovr - a.ovr)[0]!.id); }).catch(fail); }, [club, home!.round]);
  useEffect(() => { if (player) setOpen(player); }, [player]);
  if (!rows) return null;
  return <div className="g squad">
    <Card title={own ? 'Your squad' : <span className="row"><Badge club={c} size={30} />{c.name}</span>} side={<span className="row"><Ovr v={c.ovr} title="Team overall" /><span className="small">{place ? `${ord(place.place)}, ` : 'Division 2, '}{STYLE_NAME[c.style]}, {c.shape}</span></span>}>
      <table className="tight players"><thead><tr><th></th><th>Player</th><th>Pos</th><th className="r">Age</th><th className="r">OVR</th><th title="The last weeks">Trend</th><th>Energy</th><th className="r">Apps</th><th className="r">Goals</th><th className="r">Rating</th>{own && <th>Main reason</th>}</tr></thead>
        {UNITS.map(([u, name]) => <tbody key={u}><tr className="group"><th colSpan={own ? 11 : 10} scope="rowgroup">{name}</th></tr>{rows.filter((p) => p.unit === u).sort((a, b) => b.ovr - a.ovr).map((p) => <tr key={p.id} className={`pick ${p.id === open ? 'on' : ''}`} onClick={() => setOpen(p.id)}>
          <td><Face who={p} size={30} clothes={c.kits.home} /></td><td><button className="link name" onClick={() => setOpen(p.id)}>{p.name}</button> <StatusPill p={p} /></td><td className="small">{p.position}{p.others.length > 0 && <span className="soft">, {p.others.slice(0, 2).join(', ')}</span>}</td><td className="r num">{p.age}</td><td className="r"><Ovr v={p.ovr} /></td><td><Trend v={p.trend} /></td><td><Bar v={p.energy} label={`${p.energy}% energy`} /></td><td className="r num">{p.apps}</td><td className="r num">{p.goals}</td><td className="r num">{p.rating ? p.rating.toFixed(2) : '–'}</td>{own && <td className="small why1">{p.note && <span className={p.note.good ? 'up' : 'down'}>{p.note.text}</span>}</td>}</tr>)}</tbody>)}
      </table>
    </Card>
    {open !== undefined && <PlayerPanel key={open} id={open} own={own} club={club} round={home!.round} />}
  </div>;
}
const GROUPS: [string, Attribute[]][] = [['On the ball', ['passing', 'firstTouch', 'dribbling', 'crossing', 'shooting', 'finishing', 'heading']], ['Without it', ['tackling', 'positioning', 'workRate', 'aggression']], ['Mind', ['vision', 'composure', 'leadership']], ['Body', ['pace', 'acceleration', 'strength', 'stamina', 'jumping']]], KEEPER: [string, Attribute[]][] = [['Goalkeeping', ['reflexes', 'handling', 'distribution', 'aerial']], ['Mind', ['composure', 'positioning', 'leadership', 'vision']], ['Body', ['jumping', 'strength', 'acceleration']]], label = (a: string) => cap(a.replace(/[A-Z]/g, (m) => ` ${m.toLowerCase()}`));
export function PlayerPanel({ id, own, club, round }: { id: number; own: boolean; club: number; round: number }) {
  const [p, setP] = useState<PlayerCard>(), c = clubOf(club);
  useEffect(() => { let on = true; call('player', { id }).then((x) => { if (on) setP(x); }).catch(fail); return () => { on = false; }; }, [id, round]);
  if (!p) return <Card className="panel"><p className="soft">Loading…</p></Card>;
  const from = Math.min(p.worst, p.ovr, 40), at = (v: number) => `${Math.max(0, Math.min(100, ((v - from) / (99 - from)) * 100))}%`;
  return <Card className="panel">
    <div className="top"><Body who={p} height={158} clothes={p.position === 'GK' ? c.kits.keeper : c.kits.home} number={p.number} /><div>
      <h2>{p.name}</h2><p className="small">{p.age} years, {p.nationality}, {p.foot === 'both' ? 'two-footed' : `${p.foot}-footed`}</p><p>{p.position}{p.others.length > 0 && `, also ${p.others.join(', ')}`}</p><div className="row"><Ovr v={p.ovr} big /><Trend v={p.trend} /><StatusPill p={p} /></div>
      {p.traits.length > 0 && <p className="small">{p.traits.map(cap).join('. ')}.</p>}</div></div>
    <div className="range" aria-label={`Showing ${Math.round(p.ovr)} now. Best so far ${Math.round(p.best)}. We think his limit is ${p.limit[0]} to ${p.limit[1]}.`}><i className="seen" style={{ left: at(p.worst), right: `calc(100% - ${at(p.best)})` }} /><i className="limit" style={{ left: at(p.limit[0]), right: `calc(100% - ${at(p.limit[1])})` }} /><b style={{ left: at(p.ovr) }} /></div>
    <dl className="facts"><div><dt>Now</dt><dd className="num">{Math.round(p.ovr)}</dd></div><div><dt>Best so far</dt><dd className="num">{Math.round(p.best)}</dd></div><div><dt>Could reach</dt><dd className="num">{p.limit[0]} to {p.limit[1]}</dd></div></dl>
    {own && <>{p.reasons.length ? <><h3>What he is showing, and why</h3><ul className="reasons">{p.reasons.map((r) => <li key={r.condition}><span><b>{CONDITION[r.condition]}</b><br /><span className="small">{r.text}</span></span><Diff v={r.pull} hide={0} /></li>)}</ul></> : <p className="soft">He hasn’t played yet, so there is nothing to go on.</p>}
      <p className="need">{p.needs.main ? <>He needs <b>{p.needs.main}</b>{p.needs.second && <> and <b>{p.needs.second}</b></>}.</> : p.needs.seen ? `We are still learning what he needs (${p.needs.seen} ${p.needs.seen === 1 ? 'match' : 'matches'} watched).` : 'Play him and we will learn what he needs.'}{p.partner && <> Best understanding: {p.partner.name}.</>}</p></>}
    {p.levels.length > 1 && <Line levels={p.levels} />}
    <div className="attrs">{(p.position === 'GK' ? KEEPER : GROUPS).map(([name, list]) => <div key={name}><h3>{name}</h3>{list.filter((a) => ATTRIBUTES.includes(a)).map((a) => <div key={a} className="attr"><span>{label(a)}</span><b className="num" data-tier={p.attributes[a] >= 80 ? 4 : p.attributes[a] >= 70 ? 3 : p.attributes[a] >= 55 ? 2 : 1}>{p.attributes[a]}</b></div>)}</div>)}</div>
    {own && <button className="bt" onClick={() => go({ at: 'team' })}>Go to the team</button>}
  </Card>;
}
/** His level match by match */
function Line({ levels }: { levels: { round: number; ovr: number }[] }) {
  const lo = Math.min(...levels.map((l) => l.ovr)) - 1, hi = Math.max(...levels.map((l) => l.ovr)) + 1, x = (i: number) => 6 + (i / (levels.length - 1)) * 288, y = (v: number) => 54 - ((v - lo) / (hi - lo)) * 48;
  return <figure className="line"><svg viewBox="0 0 300 60" role="img" aria-label={`Level in the last ${levels.length} matches, from ${levels[0]!.ovr} to ${levels.at(-1)!.ovr}`}><polyline points={levels.map((l, i) => `${x(i)},${y(l.ovr)}`).join(' ')} />{levels.map((l, i) => <circle key={l.round} cx={x(i)} cy={y(l.ovr)} r="3"><title>{`Matchday ${l.round}: ${l.ovr}`}</title></circle>)}</svg><figcaption className="soft small">Level in each match he played. Lowest {Math.round(lo + 1)}, highest {Math.round(hi - 1)}.</figcaption></figure>;
}
