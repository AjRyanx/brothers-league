import { useEffect, useState } from 'react';
import type { Scorer, TableLine } from '@bl/server/protocol';
import { Card, Club, Form, Ovr, Pick, STYLE_NAME } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, useApp } from '../state.ts';
import { sign } from './club.tsx';

export function Table({ division }: { division: 1 | 2 }) {
  const { home } = useApp(), me = home!.manager.club, [d, setD] = useState<{ table: TableLine[]; scorers: Scorer[] }>();
  useEffect(() => { let on = true; call('table', { division }).then((x) => { if (on) setD(x); }).catch(fail); return () => { on = false; }; }, [division, home!.round]);
  if (!d) return null;
  const zone = (p: number) => (division === 1 ? (p === 1 ? 'top' : p > 17 ? 'down' : '') : p <= 3 ? 'top' : '');
  return <div className="g table2">
    <Card title={`Division ${division}`} side={<Pick label="Division" value={division} options={[[1, 'Division 1'], [2, 'Division 2']]} onChange={(v) => go({ at: 'table', division: v })} />}>
      <table className="tight"><thead><tr><th></th><th>Club</th><th className="r" title="Team overall">OVR</th><th>Style</th><th className="r">P</th><th className="r">W</th><th className="r">D</th><th className="r">L</th><th className="r">GF</th><th className="r">GA</th><th className="r">GD</th><th className="r">Pts</th><th>Form</th></tr></thead>
        <tbody>{d.table.map((r) => <tr key={r.club} className={r.club === me ? 'me' : ''} data-zone={zone(r.place)}><td className="num">{r.place}</td><td><Club id={r.club} size={20} /></td><td className="r"><Ovr v={r.ovr} title="Team overall" /></td><td className="small">{STYLE_NAME[clubOf(r.club).style]}</td>{[r.played, r.won, r.drawn, r.lost, r.scored, r.conceded].map((v, i) => <td key={i} className="r num">{v}</td>)}<td className="r num">{sign(r.scored - r.conceded)}</td><td className="r num"><b>{r.points}</b></td><td><Form of={r.form} /></td></tr>)}</tbody></table>
      <p className="soft small">{division === 1 ? 'The last three go down.' : 'The first three go up.'} OVR is the strongest eleven at their recent level.</p>
    </Card>
    <Card title="Top scorers">{d.scorers.length ? <table className="tight"><thead><tr><th>Player</th><th className="r">OVR</th><th className="r">Apps</th><th className="r">Goals</th></tr></thead><tbody>{d.scorers.map((s) => <tr key={s.id} className={s.club === me ? 'me' : ''}><td><button className="link name" onClick={() => go({ at: 'squad', club: s.club, player: s.id })}>{s.name}</button><div className="soft small">{clubOf(s.club).name}</div></td><td className="r"><Ovr v={s.ovr} /></td><td className="r num">{s.apps}</td><td className="r num"><b>{s.goals}</b></td></tr>)}</tbody></table> : <p className="soft">Nobody has scored yet.</p>}</Card>
  </div>;
}
