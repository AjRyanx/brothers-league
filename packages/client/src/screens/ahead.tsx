/** Club, Finances, Now: where the money goes from here to 1 June. Plan: Club Finances (v1), step 1. */
import { useEffect, useState } from 'react';
import type { AheadView, MoneyView } from '@bl/server/protocol';
import { cash, Ovr } from '../bits.tsx';
import { call } from '../net.ts';
import { fail, useApp } from '../state.ts';
import { Debt, span } from './deals.tsx';

/** What the clubs of the Premier League paid in wages in 2024/25, against what came in */
const REAL = 0.65;
const month = (m: string) => new Date(`${m}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
const W = 1150, H = 140, L = 54, R = 16, T = 12, B = 22;

/** Solid for the months that are over, dashed for what is expected, and on 1 June the range */
function Line({ a }: { a: AheadView }) {
  const [at, setAt] = useState<number>();
  const points = [...a.past.map((p) => ({ name: month(p.month), money: p.money, to: false, says: `End of ${month(p.month)}` })), { name: 'Now', money: a.today, to: false, says: 'Today' }, ...a.next.map((p) => ({ name: month(p.month), money: p.money, to: true, says: `End of ${month(p.month)}, expected` })), { name: '1 Jun', money: a.june, to: true, says: 'With prize money' }];
  const all = [...points.map((p) => p.money), a.low, a.high, 0], lo = Math.min(...all), hi = Math.max(...all, lo + 1), x = (i: number) => L + (i * (W - L - R)) / (points.length - 1), y = (v: number) => T + ((hi - v) * (H - T - B)) / (hi - lo);
  const now = a.past.length, path = (from: number, to: number) => points.slice(from, to + 1).map((p, i) => `${i ? 'L' : 'M'}${x(from + i).toFixed(1)} ${y(p.money).toFixed(1)}`).join('');
  const end = points.length - 1, shown = at === undefined ? undefined : points[at]!;
  return <figure className="ahead9">
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Your money: ${cash(a.today)} today, ${span(a.low, a.high)} on 1 June`} onMouseLeave={() => setAt(undefined)}>
      {[hi, 0, lo].filter((v, i, l) => l.indexOf(v) === i && (v === 0 || Math.abs(y(v) - y(0)) > 14)).map((v) => <g key={v}><line className={v === 0 ? 'zero9' : 'grid9'} x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text x={L - 7} y={y(v) + 4} textAnchor="end">{cash(v)}</text></g>)}
      {now > 0 && <path className="was9" d={path(0, now)} />}
      <path className="to9" d={path(now, end)} />
      <line className="range9" x1={x(end)} x2={x(end)} y1={y(a.high)} y2={y(a.low)} />
      {points.map((p, i) => <g key={i}>{(i === now || i === end || i === at) && <circle cx={x(i)} cy={y(p.money)} r={4.5} />}<text x={x(i)} y={H - 6} textAnchor={i === end ? 'end' : 'middle'}>{p.name}</text><rect x={x(i) - (W - L - R) / end / 2} y={0} width={(W - L - R) / end} height={H} onMouseEnter={() => setAt(i)} /></g>)}
    </svg>
    <figcaption className="small soft num">{shown ? <><b>{shown.says}:</b> {at === end ? span(a.low, a.high) : cash(shown.money)}</> : 'Solid: months that are over. Dashed: expected, if you sign nothing new.'}</figcaption>
  </figure>;
}

export function Now({ money }: { money: MoneyView }) {
  const { home } = useApp(), [a, setA] = useState<AheadView | null>();
  useEffect(() => { let on = true; call('ahead').then((r) => { if (on) setA(r); }).catch(fail); return () => { on = false; }; }, [home, money]);
  if (a === undefined) return null;
  const top = [...money.men].sort((x, y) => y.wage - x.wage).slice(0, 6), totalNow = money.bank + money.money - money.aside.money + money.academyReserve;
  const earns = <div><h3>Who earns the most</h3><table className="players"><tbody>{top.map((p) => <tr key={p.id}><td><span data-man={p.id}>{p.name}</span> <span className="soft small">{p.position}</span></td><td className="r"><Ovr v={p.ovr} guess={p.guess} /></td><td className="r num">{cash(p.wage)}</td></tr>)}</tbody></table></div>;
  if (!a) return <><Debt d={money.debt} /><dl className="big9 num"><div><dt>In the bank now</dt><dd className={money.bank < 0 ? 'down' : ''}>{cash(money.bank)}</dd><small className="soft">Actual cash today</small></div><div><dt>Available liquid funds</dt><dd>{cash(totalNow)}</dd><small className="soft">Bank, transfers &amp; academy reserve</small></div></dl><p className="soft sum">The season’s money is settled. The next look ahead starts with the new season on 1 July.</p><div className="ledger">{earns}</div></>;
  const rows: [string, number][] = [['Tickets', a.come.tickets], ['TV money', a.come.tv], ['Shirts sold', a.come.shirts], ['Sponsors', a.come.sponsors], ['Wages', -a.come.wages], ['Staff', -a.come.staff], ['The ground', -a.come.ground], ['Academy', -a.come.academy], ['Interest', -a.come.interest]];
  // what he owes comes first. That he owes nothing can wait below.
  return <>{money.debt.owed > 0 && <Debt d={money.debt} />}
    <dl className="big9 num">
      <div><dt>In the bank now</dt><dd className={money.bank < 0 ? 'down' : ''}>{cash(money.bank)}</dd><small className="soft">Actual cash · unallocated</small></div>
      <div><dt>On 1 June (projected)</dt><dd className={a.high < 0 ? 'down' : ''}>{span(a.low, a.high)}</dd><small className="soft">from {a.places[1]}th to {a.places[0] === 1 ? '1st' : `${a.places[0]}${['th', 'st', 'nd', 'rd'][a.places[0]] ?? 'th'}`} place</small></div>
      <div><dt>Wages against income</dt><dd>{Math.round(a.share * 100)}%</dd><small className="soft">Premier League: {Math.round(REAL * 100)}%</small></div>
    </dl>
    <Line a={a} />
    <div className="ledger"><div><h3>Still to come</h3><table className="players"><tbody>{rows.filter(([, v]) => v).map(([n, v]) => <tr key={n}><td>{n}</td><td className="r num">{cash(v)}</td></tr>)}<tr><td>Prize money on 1 June</td><td className="r num">{span(a.prize[0], a.prize[1])}</td></tr></tbody></table></div>{earns}</div>{!money.debt.owed && <Debt d={money.debt} />}</>;
}
