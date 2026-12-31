import { useEffect, useState } from 'react';
import type { FixtureView, MatchReport } from '@bl/server/protocol';
import { isCup, roundName, type TeamStats } from '@bl/engine';
import { Badge, Card, Diff, ending, outcome, Pick, StatBars, when } from '../bits.tsx';
import { Chances } from '../match/chances.tsx';
import { Working } from '../match/working.tsx';
import { useOpening } from '../opening.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, type ReportPart, stay, useApp } from '../state.ts';
import { cap } from '../words.ts';

export function Report({ round, part: first }: { round: number; part?: ReportPart }) {
  const { home } = useApp(), [r, setR] = useState<MatchReport>(useOpening(() => [call('report', { round })])[0]), [mine, setMine] = useState<FixtureView[]>([]), [part, setPart] = useState<ReportPart>(first ?? 'match');
  useEffect(() => { stay({ at: 'report', round, part }); }, [round, part]);
  useEffect(() => { call('report', { round }).then(setR).catch(fail); }, [round]);
  const me = home!.manager.club;
  useEffect(() => { let on = true; call('fixtures', { club: me }).then((f) => { if (on) setMine(f); }).catch(fail); return () => { on = false; }; }, [me, home!.round]);
  const side = r.home === me ? 0 : 1, have = mine.filter((f) => f.reported).map((f) => f.round), here = have.indexOf(round), before = have[here - 1], after = here < 0 ? undefined : have[here + 1];
  return <div className="report">
    <div className="row sp around"><button className="link" onClick={() => go({ at: 'season' })}>‹ Season</button><Pick label="What to see" value={part} options={[['match', 'The match'], ...(r.chances?.length ? [['chances', 'Chances'] as const] : []), ['plan', r.working ? 'Numbers and plan' : 'Numbers']]} onChange={setPart} /><span className="row"><button className="bt" disabled={!before} onClick={() => go({ at: 'report', round: before! })}>‹ Match before</button><button className="bt" disabled={!after} onClick={() => go({ at: 'report', round: after! })}>Next match ›</button></span></div>
    <Card className="full"><div className="final">{([r.home, r.away] as const).map((id, i) => <div key={id} className={i ? 'right' : ''}><Badge club={clubOf(id)} size={60} /><div><h2><button className="plain" data-club={id} onClick={() => go({ at: 'mine', club: id })}>{clubOf(id).name}</button></h2>{r.goals.filter((g) => g.side === i).map((g, k) => <div key={k} className="small">{g.text} <span className="num">{g.minute}’</span></div>)}</div></div>)}<div className="mid"><b className="num">{r.score.join(' – ')}</b>{ending(r) && <b className="small">{ending(r)}</b>}<span className="soft small">{isCup(r.round) && <>{roundName(r.round)}<br /></>}{when(r)}{r.ground ? `, ${clubOf(r.ground).ground}` : ''}<br />{r.attendance.toLocaleString('en-GB')} watched</span></div></div></Card>
    {part === 'match' && <><Card title="Your players"><table><thead><tr><th></th><th>Player</th><th className="r">Rating</th><th className="r" title="How he was before kick-off, against an ordinary day for him. How he played is the rating.">Going in</th><th>Why he went in like that</th><th className="r">Energy</th></tr></thead><tbody>{r.players.map((p) => { const why = p.shown === undefined ? undefined : p.shown < 0 ? p.hurts ?? p.helps : p.helps ?? p.hurts; return <tr key={p.id}><td className="soft small">{p.slot === 'on' ? `Sub, ${Math.max(1, p.minutes)} min` : p.slot}</td><td><button className="link name" data-man={p.id} onClick={() => go({ at: 'squad', player: p.id })}>{p.name}</button>{p.goals > 0 && <b className="tag">{p.goals === 1 ? 'Goal' : `${p.goals} goals`}</b>}{p.assists > 0 && <b className="tag">{p.assists === 1 ? 'Assist' : `${p.assists} assists`}</b>}{p.yellow && !p.red && <i className="cardy" title="Booked" />}{p.red && <i className="cardy red" title="Sent off" />}{p.injured && <b className="tag down">Injured</b>}</td><td className="r num"><b className={p.rating >= 7.2 ? 'up' : p.rating < 6 ? 'down' : ''}>{p.rating.toFixed(1)}</b></td><td className="r">{p.shown === undefined ? <span className="soft">–</span> : <Diff v={p.shown} hide={0} />}</td><td className="small soft">{why && cap(why.text)}</td><td className={`r num ${p.energy < 40 ? 'warnc' : ''}`} title={p.energy < 40 ? 'Very tired after the match' : undefined}>{p.energy}%</td></tr>; })}</tbody></table></Card>
    <div className="stack">
      <Card title="What decided it"><ul className="notes">{r.notes.slice(0, 1).map((n) => <li key={n}>{n}</li>)}</ul>{/* the first note is about the match, the rest about how the men were before it */}{r.notes.length > 1 && <><h3>Before kick-off</h3><ul className="notes small">{r.notes.slice(1).map((n) => <li key={n}>{n}</li>)}</ul></>}{r.changes.length > 0 && <><h3>Your changes</h3><ul className="notes small">{r.changes.map((c, i) => <li key={i}><b className="num">{c.minute}’</b> {c.what}</li>)}</ul></>}</Card>
    </div></>}
    {part === 'chances' && !!r.chances?.length && <Card className="wide" title="How the chances came"><Chances list={r.chances} clubs={[clubOf(r.home), clubOf(r.away)]} /></Card>}
    {part === 'plan' && <Card className="wide" title="Numbers"><StatBars stats={r.stats as [TeamStats, TeamStats]} side={side} /></Card>}
    {part === 'plan' && r.working && <Card className="wide" title="Is it working?"><Working view={r.working} side={side} full={<dl className="apart"><div><dt>Result</dt><dd>{{ W: 'Won', D: 'Drawn', L: 'Lost' }[outcome(r, me)]} {r.score[side]}–{r.score[side ? 0 : 1]}{ending(r) && `, ${ending(r)}`}</dd></div><div><dt title="What the chances were worth, in goals">Chances</dt><dd>{r.working.chances[0].toFixed(1)} against {r.working.chances[1].toFixed(1)}</dd></div><div><dt>Carried out</dt><dd>{r.working.done.came} of {r.working.done.tries} tries came off</dd></div></dl>} /></Card>}
  </div>;
}
