/** His youth squad: who is there, what two of his staff think each can become, where they are looked for, and the path of each boy */
import { type ReactNode, useEffect, useState } from 'react';
import { ASKS, type BoyKind, type Focus, FOCUS, focusesFor, LOOK, type LookIn, YOUTH } from '@bl/engine';
import type { YouthBoy, YouthView } from '@bl/server/protocol';
import { Bars, Card, cash, Face, Pick } from '../bits.tsx';
import { useOpening } from '../opening.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, refresh, useApp } from '../state.ts';

type Act = 'sign' | 'up' | 'release' | 'loan' | 'back';
type Path = Omit<Parameters<typeof call<'youth.path'>>[1], 'player'>;
const WILL = { sign: 'gets a contract', up: 'moves up', release: 'is released' } as const;
const status = (b: YouthBoy): ReactNode => (b.loan ? <span className="small soft">At {b.loan.club}</span> : b.due ? <span className="small due9">{b.due === 'sign' ? 'Contract to decide' : 'Too old after June'}</span> : b.pro ? <span className="small soft">Under contract</span> : b.fresh ? <span className="small soft">New this July</span> : null);
let last: number | undefined;

export function Academy({ side }: { side: ReactNode }) {
  const home = useApp().home!, club = clubOf(home.manager.club);
  const [d, setD] = useState<YouthView>(useOpening(() => [call('youth')])[0]), [open, setOpen] = useState(last), [ask, setAsk] = useState<'up' | 'release'>(), [busy, setBusy] = useState(false);
  useEffect(() => { let on = true; call('youth').then((r) => { if (on) setD(r); }).catch(fail); return () => { on = false; }; }, [home]);
  useEffect(() => { last = open; setAsk(undefined); }, [open]);
  const off = busy || !!home.handed, b = d?.boys.find((q) => q.id === open) ?? d?.boys[0];
  const run = async (go: () => Promise<YouthView>) => { setBusy(true); try { setD(await go()); setAsk(undefined); await refresh(); } catch (e) { fail(e); } finally { setBusy(false); } };
  const act = (what: Act) => void run(() => call('youth.act', { player: b!.id, what })), path = (a: Path) => void run(() => call('youth.path', { player: b!.id, ...a }));
  const face = (q: YouthBoy, size: number) => <Face who={q} size={size} clothes={q.position === 'GK' ? club.kits.keeper : club.kits.home} />;
  return <div className="staff path9">
    <Card className="youth9" title="Youth academy" side={side}>{d && <>
      <p className="soft small">{d.boys.length} of {d.cap} places. A new class comes every July. A contract is {cash(d.wage)} a year. <button className="link" onClick={() => go({ at: 'staff', tab: 'jobs' })}>Who decides what</button> · <button className="link" onClick={() => go({ at: 'mine', tab: 'money' })}>Academy budget</button></p>
      <div className="row look9">
        <span className="small">Look in</span>
        <Pick label="Where to look" value={d.where} disabled={off} options={(Object.keys(LOOK) as LookIn[]).map((k) => [k, LOOK[k].name, d.costs[k] ? `${cash(d.costs[k])} a year. More gems and more misses, and some don’t settle. It counts for a July class if set by 1 January.` : 'Costs nothing'] as const)} onChange={(where) => void run(() => call('youth.look', { where }))} />
        <label className="small">for <select value={d.kind} disabled={off} title="Asking for one kind leaves fewer to choose from" onChange={(e) => void run(() => call('youth.look', { kind: e.target.value as BoyKind }))}>{Object.entries(ASKS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
        <span className="soft small">{d.costs[d.where] ? `${cash(d.costs[d.where])} a year` : ''}</span>
      </div>
      <div className="scroll">{d.boys.length ? <table className="players"><thead><tr><th /><th>Name</th><th>Position</th><th className="r">Age</th><th title="From the lowest to the highest your Head of Youth expects">{d.head ?? 'No Head of Youth'}</th><th title="From the lowest to the highest your youth coach expects">{d.coach ?? 'No youth coach'}</th><th /></tr></thead>
        <tbody>{d.boys.map((q) => <tr key={q.id} data-on={q.id === b?.id || undefined} onClick={() => setOpen(q.id)}>
          <td>{face(q, 34)}</td>
          <td><button className="plain" aria-pressed={q.id === b?.id} onClick={() => setOpen(q.id)}><b>{q.name}</b></button></td><td>{q.position}</td><td className="r num">{q.age}</td>
          <td><Bars t={q.could[0]} {...(q.could[1] > q.could[0] && { to: q.could[1] })} /></td>
          <td><Bars t={q.second[0]} {...(q.second[1] > q.second[0] && { to: q.second[1] })} /></td>
          <td>{status(q)}</td>
        </tr>)}</tbody></table> : <p className="soft">Nobody is in the academy. The next class comes in July.</p>}
        {d.targets.length > 0 && <div className="small"><b>Other academies</b>{d.targets.map((q) => <div className="row" key={`${q.seat}/${q.id}`}><span>{q.name}, {q.position}, {q.age}</span><Bars t={q.could[0]} {...(q.could[1] > q.could[0] && { to: q.could[1] })} /><button className="link" disabled={off} onClick={() => void run(() => call('youth.approach', { seat: q.seat, player: q.id }))}>Approach</button></div>)}</div>}
      </div>
    </>}</Card>
    <Card className="one9 boy9">{b ? <>
      {d?.incoming.map((a) => <div className="due9" key={a.id}><b>{a.name}</b><p>{a.from} wants him. {a.promise === 'team' ? 'You promised him the first team.' : a.promise === 'contract' ? `You promised him a contract at ${YOUTH.sign}.` : 'He is waiting for your answer.'}</p><div className="row"><button className="bt" disabled={off} onClick={() => void run(() => call('youth.answer', { id: a.id, choice: 'contract' }))}>Promise a contract</button><button className="bt" disabled={off || a.age < YOUTH.up} onClick={() => void run(() => call('youth.answer', { id: a.id, choice: 'team' }))}>Promise the first team</button><button className="go" disabled={off} onClick={() => void run(() => call('youth.answer', { id: a.id, choice: 'decide' }))}>Let him decide</button></div></div>)}
      <div className="top9">{face(b, 84)}<div><h2>{b.name}</h2><p className="soft">{b.position}, {b.age} years</p></div></div>
      {b.due && <p className="due9">{b.due === 'sign' ? 'Contract to decide' : 'Too old after June'}. If you say nothing, he {WILL[b.will!]}.</p>}
      {b.homesick && <p>He came from far and has not settled.</p>}
      {b.loan ? <p>He plays for {b.loan.club} until the summer. {b.loan.plays ? 'He gets games there, and grows faster.' : 'He hardly gets a game there, and grows less.'}</p> : <div className="ways9">
        <label><span>Works on</span><select value={b.focus} disabled={off} onChange={(e) => path({ focus: e.target.value as Focus })}>{focusesFor(b).map((f) => <option key={f} value={f}>{FOCUS[f].name}</option>)}</select></label>
        {b.positions.length > 0 && <label><span>Turn him into</span><select value="" disabled={off} title="He grows a little less that season. What he can become moves with how his gifts suit the place." onChange={(e) => path({ position: e.target.value as YouthBoy['position'] })}><option value="">Stays {b.position}</option>{b.positions.map((p) => <option key={p} value={p}>{p}</option>)}</select></label>}
        <label><span>Looked after by</span><select value={b.mentor ?? ''} disabled={off} title="A man of your first team aged 28 or more. A leader of his own line teaches most." onChange={(e) => path({ mentor: e.target.value ? Number(e.target.value) : null })}><option value="">Nobody</option>{b.mentors.map((m) => <option key={m.id} value={m.id}>{m.name}, {m.position}</option>)}</select></label>
      </div>}
      {b.wants && <p className="soft small">{b.wants.club} would borrow him. {b.wants.plays ? 'He would play there.' : 'He would sit on the bench there.'}</p>}
      {ask ? <div className="row acts9"><span className="small">{ask === 'up' ? 'He can’t come back to the academy.' : 'He is gone for good.'}</span>
        <button className="go" autoFocus disabled={off} onClick={() => act(ask)}>{ask === 'up' ? 'Move him up' : 'Release him'}</button>
        <button className="bt" disabled={busy} onClick={() => setAsk(undefined)}>Not now</button>
      </div> : <div className="row acts9">
        {b.loan ? <button className="bt" disabled={off} onClick={() => act('back')}>Call him back</button> : <>
          {b.sign && <button className="bt" disabled={off} onClick={() => act('sign')}>Sign</button>}
          {b.up && <button className="bt" disabled={off} onClick={() => setAsk('up')}>Move up</button>}
          {b.wants && <button className="bt" disabled={off} onClick={() => act('loan')}>Lend him</button>}
          <button className="link" disabled={off} onClick={() => setAsk('release')}>Release</button>
        </>}
      </div>}
    </> : <p className="soft">Nobody to look at.</p>}</Card>
  </div>;
}

/** Read-only academy scouting summary for the Scouting screen. */
export function AcademyScoutingStatus() {
  const home = useApp().home!;
  const [d, setD] = useState<YouthView>(useOpening(() => [call('youth')])[0]);
  useEffect(() => {
    let on = true;
    call('youth').then((r) => { if (on) setD(r); }).catch(fail);
    return () => { on = false; };
  }, [home]);

  return <Card title="Academy scouting">
      <p>Current region: {LOOK[d.where].name}</p>
      <p className="soft small">Youth intake: {d.boys.length} of {d.cap} places. A new class comes every July.</p>
      <button className="link" onClick={() => go({ at: 'mine', tab: 'academy' })}>Club → Academy</button>
  </Card>;
}
