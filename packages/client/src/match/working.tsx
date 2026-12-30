/** "Is it working?": one row for each idea and setting of his, beside the match and in the report. Facts from this match, and a word about his latest ones. */
import { type ReactNode, useEffect, useState } from 'react';
import type { PlanKey } from '@bl/engine';
import type { WorkingRow, WorkingView } from '@bl/server/protocol';
import { call } from '../net.ts';

/** what it means that a try came off */
const CAME: Record<PlanKey, string> = { overlap: 'found him', underlap: 'found him', 'cut-back': 'pulled back to a man', 'through ball': 'found him', 'one-two': 'found him', 'free the winger': 'found him', 'target man': 'reached him', 'late runners': 'found him', 'keeper short': 'got past the halfway line', 'keeper long': 'reached a man', 'win it back': 'won back within 7 seconds', 'break fast': 'reached their last third', 'press high': 'won', switches: 'reached a man', 'take men on': 'got past', crosses: 'reached a man', 'long shots': 'on target', 'offside trap': 'caught offside' };
const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`), many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export function rowText(r: WorkingRow): string {
  if (!r.tries) return 'Not tried yet.';
  const out = [r.key === 'press high' ? `Ball won near their goal ${times(r.tries)}` : `${r.key === 'offside trap' ? 'Tested' : r.key === 'win it back' ? 'Ball lost in their half' : 'Tried'} ${times(r.tries)}, ${r.came} ${CAME[r.key]}`];
  if (r.shots) out.push(many(r.shots, 'shot')); if (r.goals) out.push(many(r.goals, 'goal'));
  if (r.against) out.push(`${many(r.against, 'shot')} against you${r.conceded ? `, ${many(r.conceded, 'goal')}` : ''}`);
  return `${out.join(', ')}.`;
}
const lately = (r: WorkingRow) => (!r.past.matches ? 'No other matches to compare with yet.' : r.past.matches === 1 ? `One match, ${many(r.past.tries, 'try', 'tries')}.` : `Last ${r.past.matches} matches, ${many(r.past.tries, 'try', 'tries')}.`);
const SHOWN = 6;
function Tries({ r, side }: { r: WorkingRow; side: 0 | 1 }) {
  // his own team always attacks to the right here
  const at = ([x, y]: [number, number]): [number, number] => (side ? [105 - x, 68 - y] : [x, y]);
  return <div className="chances"><svg viewBox="-3 -2 111 72" role="img" aria-label={`${r.name}: where each try went`}>
    <defs>{['ok', 'no'].map((k) => <marker key={k} id={`try-${k}`} viewBox="0 0 6 6" refX="5" refY="3" markerWidth="4.2" markerHeight="4.2" orient="auto"><path d="M0 0L6 3L0 6Z" className={k} /></marker>)}</defs>
    <rect x="-3" y="-2" width="111" height="72" rx="2.5" className="grass" /><path className="lines" d="M0 0H105V68H0ZM52.5 0V68M0 13.84H16.5V54.16H0M105 13.84H88.5V54.16H105" />
    {r.list.map((t, i) => { const [a, b] = at(t.from), [c, d] = at(t.to), k = t.ok ? 'ok' : 'no'; return <g key={i}>{Math.hypot(c - a, d - b) > 2 ? <line className={k} x1={a} y1={b} x2={c} y2={d} markerEnd={`url(#try-${k})`} /> : <circle className={k} cx={a} cy={b} r="1.4" />}<title>{t.minute}’</title></g>; })}
  </svg><p className="soft small">You attack to the right. White came off, red did not.{r.list.length < r.tries && ` The latest ${r.list.length}.`}</p></div>;
}
export function Working({ view, side, full, children }: { view: WorkingView; side: 0 | 1; /** after the match: what came of it as a whole */ full?: ReactNode; children?: ReactNode }) {
  const [open, setOpen] = useState<string>(), [all, setAll] = useState(false), rows = all ? view.rows : view.rows.slice(0, SHOWN);
  return <div className="working">
    {full}
    {rows.length ? <ul>{rows.map((r, i) => { const id = `${r.plan ?? ''}/${r.key}`; return <li key={id}>{r.plan && rows[i - 1]?.plan !== r.plan && <h4>{view.names?.[r.plan as 'A'] ?? `Plan ${r.plan}`}</h4>}<button aria-expanded={open === id} disabled={!r.list.length} onClick={() => setOpen(open === id ? undefined : id)}><span className="top"><b>{r.name}</b><em data-v={r.verdict} title="From your latest matches with it, against what it usually brings. Never from one match alone.">{r.verdict}</em></span><span>{rowText(r)}</span><small className="soft">{lately(r)}</small></button>{open === id && <Tries r={r} side={side} />}</li>; })}</ul>
      : <p className="soft small">Your plan has no ideas and no special settings yet. Add an idea under Tactics, and you see here how it goes.</p>}
    {view.rows.length > SHOWN && <button className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${view.rows.length}`}</button>}
    {view.tip && <div className="tip"><b>Something to think about</b><p>{view.tip}</p></div>}
    {children}
  </div>;
}
/** How his plan does, asked again every few seconds while somebody looks */
export function useWorking(on: boolean, key: string): WorkingView | undefined {
  const [view, setView] = useState<WorkingView>();
  useEffect(() => { if (!on) return; let here = true; const ask = () => { call('live.working').then((v) => { if (here) setView(v); }).catch(() => { /* the match has just ended */ }); }; ask(); const t = setInterval(ask, 2500); return () => { here = false; clearInterval(t); }; }, [on, key]);
  return view;
}
const kept = (key: string, first: boolean) => ({ get: (): boolean => { try { const v = localStorage.getItem(key); return v === null ? first : v === 'on'; } catch { return first; } }, set: (on: boolean): void => { try { localStorage.setItem(key, on ? 'on' : 'off'); } catch { /* it then lasts until the page is closed */ } } });
/** Whether a chance says that it came from his plan, and whether his plan lies on the grass, kept on this computer */
export const marksSetting = kept('bl.marks', true), planSetting = kept('bl.planview', false);
