import { useEffect, useState } from 'react';
import type { FixtureView } from '@bl/server/protocol';
import { Card, Club, Ovr, Pick, when } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, useApp } from '../state.ts';

export function Fixtures() {
  const { home } = useApp(), me = home!.manager.club, now = Math.max(1, Math.min(home!.rounds, home!.next ? home!.next.round : home!.round)), [mine, setMine] = useState<FixtureView[]>([]), [round, setRound] = useState(now), [division, setDivision] = useState<1 | 2>(1), [all, setAll] = useState<FixtureView[]>([]);
  useEffect(() => { call('fixtures', { club: me }).then(setMine).catch(fail); }, [me, home!.round, home!.date, home!.clock]);
  useEffect(() => { let on = true; call('fixtures', { round, division }).then((f) => { if (on) setAll(f); }).catch(fail); return () => { on = false; }; }, [round, division, home!.round, home!.date, home!.clock]);
  const slot = (f: FixtureView) => `${f.date} ${f.time}`, slots = [...new Set(all.map(slot))].sort();
  return <div className="g two">
    <Card title="Your season"><div className="scroll"><table className="tight"><thead><tr><th>Date</th><th></th><th>Opponent</th><th className="r">OVR</th><th className="r">Result</th></tr></thead><tbody>{mine.map((f) => {
      const at = f.home === me, other = at ? f.away : f.home, d = f.score && (f.score[0] - f.score[1]) * (at ? 1 : -1);
      return <tr key={f.round} className={f.round === home!.next?.round ? 'me' : ''}><td className="num">{when(f)}</td><td className="soft small">{at ? 'Home' : 'Away'}</td><td><Club id={other} size={20} /></td><td className="r"><Ovr v={clubOf(other).ovr} title="Team overall" /></td><td className="r">{f.score ? <button className="link num" disabled={!f.reported} title="Match report" onClick={() => go({ at: 'report', round: f.round })}><i className="res" data-r={d! > 0 ? 'W' : d! < 0 ? 'L' : 'D'}>{d! > 0 ? 'W' : d! < 0 ? 'L' : 'D'}</i> {f.score.join('–')}</button> : f.round === home!.next?.round ? <b>Next</b> : <span className="soft">–</span>}</td></tr>;
    })}</tbody></table></div></Card>
    <Card title={`Matchday ${round}`} side={<span className="row"><Pick label="Division" value={division} options={[[1, 'Division 1'], [2, 'Division 2']]} onChange={setDivision} /><button className="bt" aria-label="Earlier matchday" disabled={round <= 1} onClick={() => setRound(round - 1)}>‹</button><button className="bt" aria-label="Later matchday" disabled={round >= home!.rounds} onClick={() => setRound(round + 1)}>›</button></span>}>
      {slots.map((k) => <div key={k}><h3 className="lh">{when(all.find((f) => slot(f) === k)!)}</h3><div className="round">{all.filter((f) => slot(f) === k).map((f) => <div key={f.home} className={f.home === me || f.away === me ? 'mine' : ''}><span className="h"><Ovr v={clubOf(f.home).ovr} title="Team overall" /><Club id={f.home} size={20} /></span><b className="num">{f.score ? f.score.join(' – ') : 'v'}</b><span><Club id={f.away} size={20} /><Ovr v={clubOf(f.away).ovr} title="Team overall" /></span></div>)}</div></div>)}
    </Card>
  </div>;
}
