/** Where the chances of a match came from and how they were made, for both teams: a small pitch, and one chance at a time with its move */
import { useState } from 'react';
import type { ChanceKind } from '@bl/engine';
import type { ChanceView, ClubView, LiveEvent, LivePlayer } from '@bl/server/protocol';

const GROUPS: [string, ChanceKind[]][] = [['Crosses', ['high cross', 'low cross']], ['Cut-backs', ['cut-back']], ['Balls in behind', ['through ball']], ['One-twos', ['one-two']], ['Past his man', ['past his man']], ['Switches', ['switch']], ['Passes', ['ordinary pass']], ['On his own', ['on his own']], ['Rebounds', ['rebound']], ['Set pieces', ['corner', 'free kick', 'throw-in', 'penalty']]];
const ENDED: Record<ChanceView['result'], string> = { goal: 'Goal', save: 'Saved', wide: 'Wide', post: 'Off the post', block: 'Blocked' };
/** The shots everybody has seen so far */
export const seenChances = (log: readonly LiveEvent[], people: Map<number, LivePlayer>, short: (n: string) => string): ChanceView[] => log.flatMap((e) => (e.move ? [{ minute: e.minute, side: e.side, name: short(people.get(e.player ?? 0)?.name ?? ''), result: e.kind as ChanceView['result'], move: e.move, ...(e.mine && { mine: e.mine }) }] : []));
export function Chances({ list, clubs }: { list: readonly ChanceView[]; /** home and away */ clubs: readonly [ClubView, ClubView] }) {
  const [picked, setPicked] = useState<number>(), at = picked !== undefined && picked < list.length ? picked : list.length - 1, one = list[at];
  if (!one) return <p className="soft small">No chances yet. When there is one, you see here how it came about.</p>;
  const count = (kinds: ChanceKind[], t: 0 | 1) => { const own = list.filter((c) => c.side === t && kinds.includes(c.move.kind)), goals = own.filter((c) => c.result === 'goal').length; return { n: own.length, goals }; }, step = (by: number) => setPicked(Math.max(0, Math.min(list.length - 1, at + by)));
  const rows = GROUPS.map(([name, kinds]) => ({ name, a: count(kinds, 0), b: count(kinds, 1) })).filter((r) => r.a.n + r.b.n), cell = (c: { n: number; goals: number }) => <>{c.n || '–'}{c.goals > 0 && <small> {c.goals === 1 ? '1 goal' : `${c.goals} goals`}</small>}</>;
  return <div className="chances">
    <svg viewBox="-3 -2 111 72" role="group" aria-label="Where the chances came from">
      <defs>{['pass', 'shot'].map((k) => <marker key={k} id={`tip-${k}`} viewBox="0 0 6 6" refX="5" refY="3" markerWidth="4.2" markerHeight="4.2" orient="auto"><path d="M0 0L6 3L0 6Z" className={k} /></marker>)}</defs>
      <rect x="-3" y="-2" width="111" height="72" rx="2.5" className="grass" />
      <path className="lines" d="M0 0H105V68H0ZM52.5 0V68M0 13.84H16.5V54.16H0M105 13.84H88.5V54.16H105M0 24.84H5.5V43.16H0M105 24.84H99.5V43.16H105M0 30.3H-1.6V37.7H0M105 30.3H106.6V37.7H105" /><circle className="lines" cx="52.5" cy="34" r="9.15" />
      {one.move.path.map((p, i) => <line key={i} className={p.what === 'shot' ? 'shot' : p.what === 'run' ? 'run' : 'pass'} x1={p.from[0]} y1={p.from[1]} x2={p.to[0]} y2={p.to[1]} markerEnd={`url(#tip-${p.what === 'shot' ? 'shot' : 'pass'})`} />)}
      {list.map((c, i) => ({ c, i })).sort((x, y) => Number(x.i === at) - Number(y.i === at)).map(({ c, i }) => <circle key={i} className="dot" data-goal={c.result === 'goal' || undefined} data-on={i === at || undefined} cx={c.move.from[0]} cy={c.move.from[1]} r={1.1 + Math.sqrt(c.move.q) * 2.2} tabIndex={0} role="button" aria-label={`${c.minute}’ ${c.name}: ${c.move.how}. ${ENDED[c.result]}`} onClick={() => setPicked(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPicked(i); } }}><title>{`${c.minute}’ ${c.name}`}</title></circle>)}
    </svg>
    <div className="ends small"><span>‹ {clubs[1].short} attack</span><span>{clubs[0].short} attack ›</span></div>
    <div className="one"><button className="bt" aria-label="The chance before" disabled={at === 0} onClick={() => step(-1)}>‹</button><p aria-live="polite"><b><span className="num">{one.minute}’</span> {one.name}, {clubs[one.side].short}. {ENDED[one.result]}</b><span>{one.move.how}</span>{one.mine && <b className="mine" data-good={one.mine.good || undefined}>{one.mine.text}</b>}</p><button className="bt" aria-label="The next chance" disabled={at === list.length - 1} onClick={() => step(1)}>›</button></div>
    <table className="kinds"><thead><tr><th className="num">{clubs[0].short}</th><th>Shots after</th><th className="num">{clubs[1].short}</th></tr></thead><tbody>{rows.map((r) => <tr key={r.name}><td className="num">{cell(r.a)}</td><th scope="row">{r.name}</th><td className="num">{cell(r.b)}</td></tr>)}</tbody></table>
    <p className="soft small">A bigger dot is a better chance. White dots are goals. Dashed lines are runs with the ball.</p>
  </div>;
}
