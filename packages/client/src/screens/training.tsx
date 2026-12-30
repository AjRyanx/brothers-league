/** What each coach works on, the men he gives his time to, and what he said in January. Plan: Staff (v1), step 3. */
import { type ReactNode, useEffect, useState } from 'react';
import { FOCUS, FOCUSES, JOB_NAME, type Trainer, TRAINERS } from '@bl/engine';
import type { StaffPage, TrainingPage } from '@bl/server/protocol';
import { Card, Diff, Face, Ovr, Pick, plural, STYLE_NAME } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, stay, useApp } from '../state.ts';

const SHORT: Record<Trainer, string> = { attack: 'Attack', defence: 'Defence', keepers: 'Goalkeepers', youth: 'Youngsters' };
const COURSE = { 1: 'Getting better', 0: 'Much the same', '-1': 'Losing ground' } as const;
const Said = ({ v }: { v: -1 | 0 | 1 | undefined }) => (v === undefined ? <span className="soft">–</span> : <span className={v > 0 ? 'up' : v < 0 ? 'down' : 'soft'}>{COURSE[v]}</span>);
const words = (k: string): string => k.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`);
let last: Trainer = 'attack';
export function Training({ staff, tabs, job }: { staff: StaffPage; tabs: ReactNode; job?: Trainer | undefined }) {
  const home = useApp().home!, club = clubOf(home.manager.club), [d, setD] = useState<TrainingPage>(), [at, setAt] = useState<Trainer>(job ?? last), [busy, setBusy] = useState(false);
  useEffect(() => { let on = true; call('training').then((x) => { if (on) setD(x); }).catch(fail); return () => { on = false; }; }, [home]);
  useEffect(() => { last = at; stay({ at: 'staff', tab: 'training', job: at }); }, [at]);
  if (!d) return null;
  const c = d.coaches.find((q) => q.job === at)!, him = staff.people.find((q) => q.job === at), she = him?.g === 'f', given = c.men.filter((m) => m.special || m.habit), full = given.length >= d.most, off = busy || !!home.handed, july = c.men.some((m) => m.found !== undefined), jan = c.men.some((m) => m.says !== undefined);
  const act = async (run: () => Promise<TrainingPage>) => { setBusy(true); try { setD(await run()); } catch (e) { fail(e); } finally { setBusy(false); } };
  const names = given.map((m) => m.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
  return <div className="staff">
    <Card title="Your staff" side={tabs}>
      <div className="row sp bar9"><Pick label="Coach" value={at} options={TRAINERS.map((j) => [j, SHORT[j]] as const)} onChange={setAt} /><span className="soft">Men grow in July. This decides how much, and in what.</span></div>
      <div className="free9">{c.men.length ? <table className="players"><thead><tr><th title="He gets more of the coach's time">Extra training</th><th>Position</th><th>Name</th><th className="r">Age</th><th className="r">Matches</th><th>Level</th><th className="r" title="Against the rest of the league, since this coach began">Gained</th>{jan && <th>January said</th>}{july && <th>July showed</th>}</tr></thead>
        <tbody>{c.men.map((m) => <tr key={m.id}><td>{m.habit ? <span className="small" title={`Learns: ${m.habit}`}>Learns a habit</span> : m.loan ? <span className="soft small">On loan</span> : <input type="checkbox" aria-label={`Extra training for ${m.name}`} checked={m.special} disabled={off || (full && !m.special)} onChange={(e) => { const on = e.target.checked; void act(() => call('training.special', { player: m.id, on })); }} />}</td><td><b className="small">{m.position}</b></td><td><button className="link name" data-man={m.id} onClick={() => go({ at: 'squad', player: m.id })}>{m.name}</button></td><td className="r num">{m.age}</td><td className="r num">{m.apps}</td><td>{m.ovr === undefined ? <span className="soft small">new</span> : <Ovr v={m.ovr} />}</td><td className="r num">{m.change === undefined ? <span className="soft">–</span> : Math.abs(m.change) < staff.step ? <span className="soft">same</span> : <Diff v={m.change} />}</td>{jan && <td className="small"><Said v={m.says} /></td>}{july && <td className="small"><Said v={m.found} /></td>}</tr>)}</tbody></table> : <p className="soft">{at === 'youth' ? `Nobody in your squad is ${d.young} or younger.` : 'Nobody trains here at the moment.'}</p>}</div>
    </Card>
    <Card className="one9">
      <div className="top9">{him ? <Face who={{ id: 7100, look: him.look, age: him.age, g: him.g }} size={64} clothes="tracksuit" colours={club.colours} /> : <span className="none9" aria-hidden="true" />}<div><span className="soft">{JOB_NAME[at]}</span><h2>{him?.name ?? 'Nobody'}</h2>{c.covers && <span className="soft small">{c.name} covers it</span>}</div></div>
      <h3>Works on</h3>
      <div className="focus9" role="group" aria-label="Focus">{FOCUSES[at].map((f) => <button key={f} aria-pressed={f === c.focus} disabled={off} onClick={() => { if (f !== c.focus) void act(() => call('training.focus', { job: at, focus: f })); }}><b>{FOCUS[f].name}</b><span className="small">{FOCUS[f].on.length ? FOCUS[f].on.map((k) => words(k)).join(', ') : 'everything alike'}</span></button>)}</div>
      <p className="small">{c.chose === 'he' ? `${she ? 'She' : 'He'} chose this. ` : ''}{c.suits === c.focus ? `That fits your football, ${STYLE_NAME[d.style]!.toLowerCase()}.` : <>To play {STYLE_NAME[d.style]!.toLowerCase()}, {him?.name ?? c.name} would work on <b>{FOCUS[c.suits].name.toLowerCase()}</b>.</>}{c.focus !== 'all' && ' Men learn less of everything else.'}{c.chose === 'me' && !home.handed && <> <button className="link" disabled={off} onClick={() => void act(() => call('training.focus', { job: at }))}>Let {she ? 'her' : 'him'} decide</button></>}</p>
      {at === 'youth' && <p className="small">The academy decides with {she ? 'her' : 'him'} how good each July’s youngsters are. <button className="link" onClick={() => go({ at: 'mine' })}>Make it better</button></p>}
      <h3>Extra training</h3>
      <p className="small">{given.length ? `${names} ${given.length === 1 ? 'grows' : 'grow'} more than the others. ` : 'Nobody gets more than the others. '}{c.own ? `You chose. There is time for ${plural(d.most, 'man', 'men')}.` : `${she ? 'She' : 'He'} chose the youngest who play.`}</p>
      {c.right && <p className="small">In January {she ? 'she' : 'he'} was right about {c.right[0]} of {c.right[1]}.</p>}
      {c.own && !home.handed && <div className="row end9"><button className="bt" disabled={off} onClick={() => void act(() => call('training.special', { job: at }))}>Let {she ? 'her' : 'him'} choose</button></div>}
    </Card>
  </div>;
}
