/** Looking back: everybody who joined, what was expected of him and what he turned out to be, and why. Beside it which profiles and which of the two judges can be trusted. Plan: Moneyball (v1), step 5. */
import { useEffect, useState } from 'react';
import { FIGURES, type Part } from '@bl/engine';
import type { JudgedView, RecordView } from '@bl/server/protocol';
import { Bars, Card, cash, Club, date, plural } from '../bits.tsx';
import { cached, call } from '../net.ts';
import { clubOf, fail, go, useApp } from '../state.ts';
import { PEERS } from './numbers.tsx';

type Signing = RecordView['signings'][number];
export function useRecord(on: boolean): RecordView | undefined {
  const { home } = useApp(), [d, set] = useState<RecordView | undefined>(() => cached('record'));
  useEffect(() => { if (!on) return; let live = true; call('record').then((x) => { if (live) set(x); }).catch(fail); return () => { live = false; }; }, [on, home]);
  return on ? d : undefined;
}
const came = (q: Signing, right: number): 'up' | 'down' | 'same' => ((by) => (by > right ? 'up' : by < -right ? 'down' : 'same'))(q.found!.is - q.said.tier), SAYS = { up: 'Better than expected', down: 'Worse than expected', same: 'As expected' };
/** The names the scout brought on Mondays, apart from the rest */
export const tipsOf = (j: JudgedView | undefined): string => (j?.tips ? `Of the names brought on Mondays ${j.tips.right} of ${j.tips.n} were right.` : '');
/** What one of the two always gets wrong, in a sentence */
export const habitOf = (j: JudgedView | undefined, who: string): string | undefined => j?.habit && `${who} rated ${j.habit.n} of ${j.habit.of} ${j.habit.kind} too ${j.habit.high ? 'high' : 'low'}.`;

/** The same words as on every other screen: how often “sign him” and “leave him” came true */
export const callsOf = (j: JudgedView | undefined): string => (j?.calls ? [j.calls.sign.n && `Said sign him: right ${j.calls.sign.right} of ${j.calls.sign.n}.`, j.calls.leave.n && `Said leave him: right ${j.calls.leave.right} of ${j.calls.leave.n}.`].filter(Boolean).join(' ') : '');
export function Signings({ d, open, pick }: { d: RecordView; open?: number; pick: (id?: number) => void }) {
  if (!d.signings.length) return <div className="record1"><h3>Nobody has joined you yet</h3><p className="soft">When you sign somebody, what your analyst and your scout expect of him is written down here. After {d.after} matches you see whether they were right.</p></div>;
  const done = d.signings.filter((q) => q.found), good = done.filter((q) => came(q, d.right) !== 'down').length;
  return <div className="record1">
    <p className="sum1">{done.length ? <><b>{good} of {plural(done.length, 'signing')}</b> {good === 1 ? 'was' : 'were'} as good as expected, or better.</> : <span className="soft">Nobody has been here for {d.after} matches yet.</span>}</p>
    <div className="long"><table className="players"><thead><tr><th>Player</th><th>From</th><th className="r">Fee</th><th>Expected</th><th>Turned out</th><th>Result</th></tr></thead>
      <tbody>{d.signings.map((q) => <tr key={`${q.id}/${q.date}`} aria-selected={q.id === open}><td><button className="link name" data-man={q.id} onClick={() => pick(q.id === open ? undefined : q.id)}>{q.name}</button> <small className="soft">{q.position}, {q.age}</small></td><td>{q.from === undefined ? <span className="soft">{q.fee ? 'Abroad' : 'No club'}</span> : <Club id={q.from} short />}</td><td className="r num">{q.loan ? 'Loan' : q.fee ? cash(q.fee) : 'Free'}</td><td><Bars t={q.said.tier} guess /></td><td>{q.found ? <Bars t={q.found.is} /> : <span className="soft">–</span>}</td>
        <td>{q.found ? <b className={`came1 ${came(q, d.right)}`}>{SAYS[came(q, d.right)]}</b> : q.left ? <span className="soft">Left too early to say</span> : <span className="soft">{q.played >= d.after ? 'Has played too little' : `In ${plural(d.after - q.played, 'match', 'matches')}`}</span>}</td></tr>)}</tbody></table></div>
  </div>;
}
/** The figures his profile asks for, as he was then and as he is now */
function Figures({ q, parts }: { q: Signing; parts: readonly Part[] }) {
  const same = q.found?.after?.work === q.before?.work, rows = parts.flatMap((p) => { const i = FIGURES.findIndex((f) => f.id === p.id), then = q.before?.above[i], now = same ? q.found?.after?.above[i] : undefined; return p.id === 'team' || then == null ? [] : [{ name: FIGURES[i]!.name, then, now }]; });
  if (!rows.length) return null;
  return <><p className="soft small">Better than so many of 100 men who do his work</p><table className="then1"><thead><tr><th /><th className="r">When he came</th><th className="r">With you</th></tr></thead><tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}</td><td className="r num">{r.then}</td><td className="r num">{r.now ?? <span className="soft">–</span>}</td></tr>)}</tbody></table></>;
}
export function LookBack({ d, open, shut }: { d: RecordView; open?: number; shut: () => void }) {
  const q = d.signings.find((x) => x.id === open), by = q?.by[0];
  if (q) return <Card title={q.name} className="back1"><div className="in">
    <p className="soft">{q.position}. Joined on {date(q.date)}{q.from !== undefined && ` from ${clubOf(q.from).name}`}{q.loan ? ' on loan' : q.fee ? ` for ${cash(q.fee)}` : ''}.</p>
    <dl className="facts9">{q.said.analyst !== undefined && <><dt>Your analyst said</dt><dd><Bars t={q.said.analyst} guess /></dd></>}<dt>Your scout said</dt><dd><Bars t={q.said.scout} guess /></dd><dt>He turned out</dt><dd>{q.found ? <Bars t={q.found.is} /> : <span className="soft">{q.left ? 'nobody knows, he left' : `known after ${d.after} matches`}</span>}</dd>
      {q.found && !q.loan && <><dt>Worth then</dt><dd className="num">{cash(q.found.worth)}{q.fee > 0 && <span className="soft"> for {cash(q.fee)}</span>}</dd></>}</dl>
    {!!q.found?.why.length && <><h3>What happened</h3><ul className="why1">{q.found.why.map((w) => <li key={w}>{w}</li>)}</ul></>}
    {by && <><h3>{by.name}: {by.score}{by.now !== undefined ? `, then ${by.now}` : ''}</h3><Figures q={q} parts={by.parts} /></>}
    {!q.before && <p className="soft small">Nobody had numbers on him when he came.</p>}
    <div className="row end9">{q.here && <button className="bt" onClick={() => go({ at: 'squad', player: q.id })}>See him</button>}<button className="bt" onClick={shut}>Profiles and staff</button></div>
  </div></Card>;
  const { analyst, scout, least } = d.staff, line = (j: JudgedView, who: 'analyst' | 'scout') => <li key={who}><button className="link name" onClick={() => go({ at: 'staff', job: who })}>Your {who}</button><span>{j.n ? <>Right about <b>{j.right} of {j.n}</b></> : <span className="soft">Nobody judged yet</span>}</span>{j.habit ? <small>{habitOf(j, who === 'analyst' ? 'Your analyst' : 'Your scout')}</small> : j.n > 0 && <small className="soft">{j.n < least ? `From ${least} men on you hear what often goes wrong.` : 'No habit to see so far.'}</small>}{j.calls && <small>{callsOf(j)}</small>}{j.tips && <small>{tipsOf(j)}</small>}</li>;
  return <Card title="Who can you trust?" className="back1"><div className="in">
    <h3>Your two judges</h3><ul className="trust1">{line(analyst, 'analyst')}{line(scout, 'scout')}</ul>
    {d.staff.waiting > 0 && <p className="soft small">{plural(d.staff.waiting, 'man', 'men')} still to come. Men you did not buy count too, once they have played {d.after} more matches.</p>}
    <h3>Your profiles</h3>
    {d.profiles.length ? <ul className="trust1">{d.profiles.map((p) => { const t = p.tests.at(-1); return <li key={p.id}><b>{p.name}</b><span>{t ? <><b>{t.held} of {t.of}</b> stayed good</> : <span className="soft">{p.open ? `In ${plural(p.open.left, 'match', 'matches')}` : 'Too few matches yet'}</span>}</span>
      <small className={t ? undefined : 'soft'}>{t ? `Its best five, ${d.after} matches later. Of all ${PEERS[p.work]} ${t.usual} in 100 are that good.` : p.open ? `Then you see whether its best five are still good.` : 'It needs a few matchdays with numbers.'}{p.bought > 0 && ` You signed ${p.bought} it likes: ${p.good} as good as expected.`}</small></li>; })}</ul> : <p className="soft small">You have not saved a profile yet. <button className="link" onClick={() => go({ at: 'transfers', tab: 'recruit' })}>Make one</button></p>}
  </div></Card>;
}
