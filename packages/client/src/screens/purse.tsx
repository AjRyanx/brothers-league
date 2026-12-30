/** The jobs with money, each with the limits the manager sets. Plan: Staff (v1), step 5. */
import { type ReactNode, useEffect, useState } from 'react';
import { type Hand, MONEY_LIMITS, type MoneyJob, type MoneyLimits, slotsOf, TASKS } from '@bl/engine';
import type { JobsPage } from '@bl/server/protocol';
import { type Position, POSITIONS } from '@bl/shared';
import { cash, Pick } from '../bits.tsx';
import { amount, exact } from './deals.tsx';

const HAND: Record<MoneyJob, Record<Hand, readonly [string, string]>> = {
  renew: { me: ['I do it', 'You offer the contracts yourself'], ask: ['Prepare it', 'He suggests a contract, and you say yes or no'], he: ['They do it', 'He signs them inside your limits'] },
  offers: { me: ['I do it', 'You answer every offer yourself'], ask: ['Prepare it', 'He says what he would do, and you answer'], he: ['They do it', 'He answers them inside your limits'] },
  lend: { me: ['I do it', 'You choose who goes on loan'], ask: ['Prepare it', 'He suggests a man, and you say yes or no'], he: ['They do it', 'He lends out men who hardly play'] },
  buy: { me: ['I do it', 'Your scout brings names, and you make the offers'], ask: ['Prepare it', 'He suggests an offer, and you say yes or no'], he: ['They do it', 'He makes offers inside your limits, if your analyst agrees'] },
};
/** An amount that counts once he leaves the field or presses Enter */
function Sum({ name, value, put, off }: { name: string; value: number; put: (v: number) => void; off: boolean }) {
  const [t, setT] = useState(exact(value)), v = amount(t), bad = v === undefined; useEffect(() => setT(exact(value)), [value]);
  const keep = () => { if (v === undefined) setT(exact(value)); else if (v !== value) put(v); };
  return <label><span>{name}</span> <input value={t} inputMode="decimal" autoComplete="off" disabled={off} aria-invalid={bad} onChange={(e) => setT(e.target.value)} onBlur={keep} onKeyDown={(e) => { if (e.key === 'Enter') keep(); }} /></label>;
}
const One = <T extends string | number>({ name, value, all, put, off }: { name: string; value: T; all: readonly (readonly [T, string])[]; put: (v: T) => void; off: boolean }) => <label><span>{name}</span> <select value={value} disabled={off} onChange={(e) => put(all.find(([v]) => String(v) === e.target.value)![0])}>{all.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>;
export function Purse({ d, base, off, hand, limit }: { d: JobsPage['money']; /** the places his team has */ base: Parameters<typeof slotsOf>[0] | undefined; off: boolean; hand: (job: MoneyJob, to: Hand) => void; limit: <J extends MoneyJob>(job: J, x: Partial<MoneyLimits[J]>) => void }) {
  const L = d.limits, never = L.offers.never.flatMap((id) => d.men.find((m) => m.id === id) ?? []), used = base ? new Set<Position>([...slotsOf(base), ...L.buy.positions]) : new Set(POSITIONS), years = (n: number) => [n, `${n} years`] as const;
  const inside: Record<MoneyJob, ReactNode> = {
    renew: <><Sum name="Highest wage a month" value={L.renew.wage} off={off} put={(wage) => limit('renew', { wage })} /><One name="Longest" value={L.renew.years} all={MONEY_LIMITS.years.map(years)} off={off} put={(n) => limit('renew', { years: n })} /><One name="For" value={L.renew.who} all={[['all', 'everybody'], ['eleven', 'my eleven and bench'], ['young', `men up to ${MONEY_LIMITS.young}`]]} off={off} put={(who) => limit('renew', { who })} /></>,
    offers: <><One name="Lowest price" value={L.offers.share} all={MONEY_LIMITS.shares.map((n) => [n, `${n}% of his value`] as const)} off={off} put={(share) => limit('offers', { share })} /><label><span>Never sold</span> <select value="" disabled={off} onChange={(e) => limit('offers', { never: [...L.offers.never, Number(e.target.value)] })}><option value="">Add a man</option>{d.men.filter((m) => !L.offers.never.includes(m.id)).map((m) => <option key={m.id} value={m.id}>{m.position} {m.name}</option>)}</select></label>{never.length > 0 && <span className="never9">{never.map((m) => <button key={m.id} type="button" className="pill" disabled={off} title="He may be sold again" aria-label={`${m.name} may be sold again`} onClick={() => limit('offers', { never: L.offers.never.filter((id) => id !== m.id) })}>{m.name} ×</button>)}</span>}</>,
    lend: <One name="Men up to" value={L.lend.age} all={MONEY_LIMITS.ages.map(years)} off={off} put={(age) => limit('lend', { age })} />,
    buy: <><Sum name="Most for one man" value={L.buy.one} off={off} put={(one) => limit('buy', { one })} /><Sum name="In one window" value={L.buy.window} off={off} put={(window) => limit('buy', { window })} /><One name="Up to" value={L.buy.age} all={MONEY_LIMITS.oldest.map(years)} off={off} put={(age) => limit('buy', { age })} />
      <span className="pos9" role="group" aria-label="Positions to buy for">{POSITIONS.filter((p) => used.has(p)).map((p) => <button key={p} type="button" disabled={off} aria-pressed={L.buy.positions.includes(p)} onClick={() => limit('buy', { positions: L.buy.positions.includes(p) ? L.buy.positions.filter((q) => q !== p) : [...L.buy.positions, p] })}>{p}</button>)}</span></>,
  };
  const note: Record<MoneyJob, string> = { renew: '', offers: 'He keeps your eleven, unless you put a man on the list yourself. Then your price there counts.', lend: '', buy: `${d.spent === undefined ? '' : `Spent in this window: ${cash(d.spent)}. `}${L.buy.positions.length ? '' : 'No position chosen: he looks for all of them.'}` };
  return <div className="purse9 free9">{d.jobs.map((j) => <section key={j.job} aria-label={TASKS[j.job].name}><div className="row sp"><span><b>{TASKS[j.job].name}</b> <span className="soft small">{j.who}</span></span><Pick label={TASKS[j.job].name} value={j.hand} disabled={off} options={TASKS[j.job].can.map((h) => [h, ...HAND[j.job][h]] as const)} onChange={(to) => hand(j.job, to)} /></div><div className="lim9">{inside[j.job]}</div>{note[j.job] && <p className="soft small">{note[j.job]}</p>}</section>)}</div>;
}
