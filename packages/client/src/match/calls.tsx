/** Beside the pitch: his three plans, and five quick calls that lie on top of the one in use. Each shows what it does before he clicks. */
import { useState } from 'react';
import { CALL_IDS, CALL_NAMES, type CallId, type PlanLetter } from '@bl/engine';
import type { LivePlans } from '@bl/server/protocol';
import { CALL_TEXT, previewOf } from '../calls.ts';
import type { NameOf } from '../ideas.ts';
import { call } from '../net.ts';
import { fail } from '../state.ts';
import type { Sheet } from '../types.ts';

type Over = { plan: PlanLetter } | { call: CallId };
export function Calls({ plans, sheet, name, wait }: { plans: LivePlans; /** his plan as it is, without a call */ sheet: Sheet; name: NameOf; /** why nothing can be changed now */ wait?: string }) {
  const [over, setOver] = useState<Over>(), tell = (p: Promise<unknown>) => { p.catch(fail); }, show = (o: Over) => ({ onMouseEnter: () => setOver(o), onFocus: () => setOver(o) });
  const at = over && 'plan' in over ? plans.list.find((p) => p.key === over.plan) : undefined, id = over && 'call' in over ? over.call : undefined, seen = id && previewOf(sheet, id, name, plans.call === id ? plans.off : []);
  return <div className="calls" onMouseLeave={() => setOver(undefined)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(undefined); }}>
    <div className="abc" role="group" aria-label="Your plans">{plans.list.map((p) => <button key={p.key} aria-pressed={p.key === plans.on} disabled={!p.shape} aria-describedby="call-does" {...show({ plan: p.key })} onClick={() => { if (wait) return fail(new Error(wait)); if (p.key !== plans.on) tell(call('live.use', { plan: p.key })); }}><b>{p.key}</b><span>{p.shape ? p.name === `Plan ${p.key}` ? p.shape : p.name : 'Empty'}</span></button>)}</div>
    <div className="callrow" role="group" aria-label="Quick calls">{CALL_IDS.map((c) => <button key={c} aria-pressed={plans.call === c} aria-describedby="call-does" {...show({ call: c })} onClick={() => { if (wait) return fail(new Error(wait)); tell(call('live.call', plans.call === c ? {} : { call: c })); }}>{CALL_NAMES[c]}</button>)}</div>
    {(at?.shape || seen) && <div className="does" id="call-does" role="tooltip">
      {at ? <><h3>{at.name}</h3><p>{at.shape}</p><p className="soft">{at.key === plans.on ? 'You are playing this one.' : `One click changes to it. It settles in six to ten match minutes.${plans.call ? ` ${CALL_NAMES[plans.call]} ends with it.` : ''}${plans.rules ? ' Your rules then stop for this match.' : ''}`}</p></>
        : id && seen && <><h3>{CALL_NAMES[id]}</h3><p>{CALL_TEXT[id]}</p>
          {seen.rows.length ? <ul>{seen.rows.map(([what, a, b], i) => <li key={i}><span>{what}</span><span><s>{a}</s> → <b>{b}</b></span></li>)}</ul> : <p className="soft">Your plan already does all of this.</p>}
          {seen.clashes.map((t) => <p key={t} className="against">{t}</p>)}
          <p className="soft">{plans.call === id ? 'It is on. Click again and your own plan is back.' : 'It lies on top of your plan until you switch it off.'}</p></>}
    </div>}
  </div>;
}
