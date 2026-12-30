/** Who does what: the manager himself, his staff after a yes, or his staff alone. And what they did. Plan: Staff (v1), step 4. */
import { type ReactNode, useEffect, useState } from 'react';
import { type Hand, type MoneyJob, type MoneyLimits, type StaffDuty, TASKS } from '@bl/engine';
import type { JobsPage } from '@bl/server/protocol';
import { Card, Pick } from '../bits.tsx';
import { call } from '../net.ts';
import { fail, go, refresh, useApp } from '../state.ts';
import { longDay } from './deals.tsx';
import { Purse } from './purse.tsx';

export const HAND: Record<Hand, readonly [string, string]> = { me: ['I do it', 'Nobody talks to you about it'], ask: ['Prepare it', 'They bring a suggestion, and you say yes or no'], he: ['They do it', 'It is done, and you read about it here'] };
const open = (link: string): void => { if (link.startsWith('player/')) go({ at: 'squad', player: Number(link.slice(7)) }); else if (link === 'follow') go({ at: 'transfers', tab: 'recruit' }); else if (link === 'deals') go({ at: 'transfers', tab: 'deals' }); else go({ at: 'team' }); };
let last: 'football' | 'money' = 'football';
export function Jobs({ tabs, money }: { tabs: ReactNode; money?: boolean }) {
  const home = useApp().home!, [d, setD] = useState<JobsPage>(), [busy, setBusy] = useState(false), [side, setSide] = useState<'football' | 'money'>(money ? 'money' : last), [base, setBase] = useState<Parameters<typeof Purse>[0]['base']>();
  useEffect(() => { if (money) setSide('money'); }, [money]);
  useEffect(() => { let on = true; call('jobs').then((x) => { if (on) setD(x); }).catch(fail); return () => { on = false; }; }, [home]);
  useEffect(() => { last = side; if (side === 'money') call('team', {}).then((t) => setBase(t.sheet.base)).catch(() => undefined); }, [side, home]);
  if (!d) return null;
  const off = busy || !!home.handed, all = d.jobs.every((j) => j.hand === 'he');
  const run = async (go: () => Promise<JobsPage>) => { setBusy(true); try { setD(await go()); await refresh(); } catch (e) { fail(e); } finally { setBusy(false); } }, act = (a: { job: StaffDuty; to: Hand } | { all: boolean }) => run(() => call('jobs.set', a));
  const limit = <J extends MoneyJob>(job: J, limits: Partial<MoneyLimits[J]>) => void run(() => call('jobs.limits', { job, limits } as Parameters<typeof call<'jobs.limits'>>[1]));
  return <div className="staff">
    <Card title="Your staff" side={tabs}>
      <div className="row sp bar9"><Pick label="Kind of job" value={side} options={[['football', 'Football'], ['money', 'Money']]} onChange={setSide} />{side === 'money' ? <span className="soft">Never beyond your limits, and never with a brother.</span> : <label className="row" title="The football jobs. Money stays with you."><input type="checkbox" checked={all} disabled={off} onChange={(e) => void act({ all: e.target.checked })} /> <b>Look after everything</b></label>}</div>
      {side === 'money' ? <Purse d={d.money} base={base} off={off} hand={(job, to) => void act({ job, to })} limit={limit} /> : <div className="free9"><table className="players jobs9"><thead><tr><th>Job</th><th>Who</th><th /></tr></thead><tbody>{d.jobs.map((j) => <tr key={j.job}><td><b>{TASKS[j.job].name}</b></td><td className="soft small">{j.who.length > 2 ? 'Each coach' : j.who.join(' and ')}</td><td className="r"><Pick label={TASKS[j.job].name} value={j.hand} disabled={off} options={TASKS[j.job].can.map((h) => [h, ...HAND[h]] as const)} onChange={(to) => void act({ job: j.job, to })} /></td></tr>)}</tbody></table></div>}
    </Card>
    <Card className="one9" title="What they did">
      {d.did.length ? <ul className="log9">{d.did.map((x, i) => <li key={i}><button className="plain" disabled={!x.link} onClick={() => x.link && open(x.link)}><span>{x.text}</span><span className="soft small">{x.name}, {longDay(x.date)}</span></button></li>)}</ul> : <p className="soft">Nothing yet.</p>}
    </Card>
  </div>;
}
