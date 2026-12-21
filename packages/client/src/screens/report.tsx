import { useEffect, useState } from 'react';
import type { MatchReport } from '@bl/server/protocol';
import type { TeamStats } from '@bl/engine';
import { Badge, Card, Club, Diff, StatBars, when } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, useApp } from '../state.ts';

export function Report({ round }: { round: number }) {
  const { home } = useApp(), [r, setR] = useState<MatchReport>();
  useEffect(() => { call('report', { round }).then(setR).catch(fail); }, [round]);
  if (!r) return null;
  const me = home!.manager.club, side = r.home === me ? 0 : 1;
  return <div className="g report">
    <Card className="full"><div className="final">{([r.home, r.away] as const).map((id, i) => <div key={id} className={i ? 'right' : ''}><Badge club={clubOf(id)} size={64} /><div><h2><Club id={id} size={0} /></h2>{r.goals.filter((g) => g.side === i).map((g, k) => <div key={k} className="small">{g.text} <span className="num">{g.minute}’</span></div>)}</div></div>)}<div className="mid"><b className="num">{r.score.join(' – ')}</b><span className="soft small">{when(r)}<br />{r.attendance.toLocaleString('en-GB')} watched</span></div></div></Card>
    <Card title="Your players" className="wide"><table className="tight"><thead><tr><th></th><th>Player</th><th className="r">Rating</th><th className="r" title="Against an ordinary day for him">Showed</th><th>Why</th><th className="r">Energy</th></tr></thead><tbody>{r.players.map((p) => { const why = p.shown === undefined ? undefined : p.shown < 0 ? p.hurts ?? p.helps : p.helps ?? p.hurts; return <tr key={p.id}><td className="soft small">{p.slot === 'on' ? `Sub, ${Math.max(1, p.minutes)} min` : p.slot}</td><td><button className="link name" onClick={() => go({ at: 'squad', player: p.id })}>{p.name}</button>{p.goals > 0 && <b className="tag">{p.goals === 1 ? 'Goal' : `${p.goals} goals`}</b>}{p.assists > 0 && <b className="tag">{p.assists === 1 ? 'Assist' : `${p.assists} assists`}</b>}{p.yellow && !p.red && <i className="cardy" title="Booked" />}{p.red && <i className="cardy red" title="Sent off" />}{p.injured && <b className="tag down">Injured</b>}</td><td className="r num"><b className={p.rating >= 7.2 ? 'up' : p.rating < 6 ? 'down' : ''}>{p.rating.toFixed(1)}</b></td><td className="r">{p.shown === undefined ? <span className="soft">–</span> : <Diff v={p.shown} hide={0} />}</td><td className="small">{why?.text}</td><td className="r num">{p.energy}%</td></tr>; })}</tbody></table></Card>
    <div className="g stack">
      <Card title="What decided it"><ul className="notes">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>{r.changes.length > 0 && <><h3>Your changes</h3><ul className="notes small">{r.changes.map((c, i) => <li key={i}><b className="num">{c.minute}’</b> {c.what}</li>)}</ul></>}</Card>
      <Card title="Numbers"><StatBars stats={r.stats as [TeamStats, TeamStats]} side={side} /></Card>
      <Card title="Moments"><ul className="notes small">{r.events.map((e, i) => <li key={i}><b className="num">{e.minute}’</b> {e.text}</li>)}</ul></Card>
    </div>
  </div>;
}
