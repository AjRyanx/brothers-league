/** What a man did, in numbers: six of them on his card, all of them one click deeper, with maps and match by match. Moneyball (v1), step 2. */
import { type CSSProperties, useEffect, useState } from 'react';
import { type FigureId, FIGURES, inMatch, KEY, PAGES, type Work, written } from '@bl/engine';
import type { NumbersView, PlayerCard } from '@bl/server/protocol';
import { Badge, Pick, plural, seasonName } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, deepOf, fail, go, useApp } from '../state.ts';
import { ord } from './club.tsx';
import { Compare } from './recruit.tsx';

export const PEERS: Record<Work, string> = { GK: 'goalkeepers', CB: 'centre-backs', FB: 'full-backs', DM: 'defensive midfielders', CM: 'central midfielders', AM: 'attacking midfielders', WG: 'wide men', ST: 'strikers' }, figure = (id: FigureId) => FIGURES.find((f) => f.id === id)!;
const EARLY = { good: '', some: 'First signs', little: 'Too early' } as const, WHY = { good: '', some: 'He may still end up well above or below this.', little: 'After so few matches this is mostly luck.' } as const;
interface Ask { year?: number; team?: boolean; rivals?: boolean }
function useNumbers(id: number, ask: Ask): NumbersView | null | undefined {
  const { home } = useApp(), [n, setN] = useState<NumbersView | null>();
  useEffect(() => { let on = true; call('numbers', { id, ...ask }).then((x) => { if (on) setN(x); }).catch(fail); return () => { on = false; }; }, [id, ask.year, ask.team, ask.rivals, home!.round, home!.date]);
  return n;
}
/** One number: what it is, how much, and where that puts him */
function Row({ of, n }: { of: FigureId; n: NumbersView }) {
  const f = figure(of), x = n.figures.find((q) => q.id === of);
  return <li data-trust={x?.trust} title={`${f.says}${x && WHY[x.trust] ? ` ${WHY[x.trust]}` : ''}`}><span className="what">{f.name}{x && EARLY[x.trust] && <small>{EARLY[x.trust]}</small>}</span><b className="num">{x ? written(f, x.value) : '–'}</b>
    {x?.rank !== undefined ? <><span className="meter" aria-hidden="true"><i style={{ width: `${Math.max(3, x.above! * 100)}%` }} /></span><span className="num rank">{ord(x.rank)}<small> of {x.of}</small></span></> : <span className="none soft small">{x ? 'Not ranked yet' : 'Too few'}</span>}</li>;
}
const About = ({ n }: { n: NumbersView }) => <p className="small soft">{plural(n.minutes, 'minute')} in {plural(n.matches, 'match', 'matches')}{n.role && n.work !== 'GK' && `, mostly as ${/^[aeiou]/i.test(n.role) ? 'an' : 'a'} ${n.role}`}. Against {PEERS[n.work]} in Division {n.division}, per 90 minutes.{n.also.length > 0 && ` Also played ${n.also.map((a) => `${a.position} (${a.minutes})`).join(', ')}.`}</p>;
/** The page on his card */
export function KeyNumbers({ p }: { p: PlayerCard }) {
  const n = useNumbers(p.id, {}), { home } = useApp(), [all, setAll] = useState(false), [two, setTwo] = useState(false);
  if (n === undefined) return null;
  if (!n) return <p className="soft">No numbers yet. Every match he plays is counted from now on.</p>;
  return <div className="figs"><h3>{n.year === home!.year ? 'This season' : `Season ${seasonName(n.year)}`}</h3><About n={n} />
    <ul className="numbers">{KEY[n.work].map((id) => <Row key={id} of={id} n={n} />)}</ul>
    {n.minutes < n.least && <p className="small soft">He is ranked once he has played {n.least} minutes.</p>}
    <button className="bt wide1" onClick={() => setAll(true)}>All his numbers</button><div className="row more1"><button className="bt" onClick={() => setTwo(true)}>Compare</button><button className="bt" disabled={n.minutes < n.least} title={n.minutes < n.least ? 'He has played too little for that' : 'Who plays like him, and costs less?'} onClick={() => go({ at: 'transfers', tab: 'recruit', player: p.id, like: p.id })}>Men like him</button></div>{two && <Compare p={p} n={n} shut={() => setTwo(false)} />}{all && <AllNumbers p={p} shut={() => setAll(false)} />}</div>;
}
type Tab = 'all' | 'pitch' | 'games';
let last: Tab = 'all';
function AllNumbers({ p, shut }: { p: PlayerCard; shut: () => void }) {
  const [ask, setAsk] = useState<Ask>({}), [tab, setTab] = useState(last), n = useNumbers(p.id, ask), turn = (t: Tab) => { last = t; setTab(t); };
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); });
  if (!n) return null;
  const m = n.matchByMatch, at = m ? tab : 'all', style = p.club === undefined ? undefined : ({ '--c': deepOf(clubOf(p.club).colours) } as CSSProperties);
  return <div className="veil" onMouseDown={(e) => { if (e.target === e.currentTarget) shut(); }}><aside className="drawer figsheet" style={style} role="dialog" aria-modal="true" aria-label={`All numbers of ${p.name}`}>
    <div className="row sp"><h2>{p.name}</h2><button className="bt" autoFocus onClick={shut}>Close</button></div><About n={n} />
    <div className="row sp bar1">{m ? <Pick label="Numbers" value={at} options={[['all', 'All numbers'], ['pitch', 'On the pitch'], ['games', 'Match by match']]} onChange={turn} /> : <span className="small soft">Only the sums of this season are kept.</span>}
      {n.years.length > 1 && <select aria-label="Season" value={n.year} onChange={(e) => setAsk({ ...ask, year: Number(e.target.value) })}>{n.years.map((y) => <option key={y} value={y}>{seasonName(y)}</option>)}</select>}</div>
    {at === 'all' && <>{m && <div className="fair row small"><span>Compare as if everybody had</span><button className="bt" aria-pressed={!!ask.team} onClick={() => setAsk({ ...ask, team: !ask.team })}>the same team</button><button className="bt" aria-pressed={!!ask.rivals} onClick={() => setAsk({ ...ask, rivals: !ask.rivals })}>the same opponents</button></div>}{(ask.team || ask.rivals) && <p className="small soft fair1">{ask.team ? 'This takes away what his team gave him. Good men usually play in good teams, so a lower place here does not make him worse.' : 'This takes away what easy or hard opponents gave him.'} Percentages and differences stay as they are.</p>}
      <div className="pages1">{PAGES.map((g) => { const list = FIGURES.filter((f) => f.page === g && n.figures.some((x) => x.id === f.id)); return list.length > 0 && <section key={g}><h3>{g}</h3><ul className="numbers">{list.map((f) => <Row key={f.id} of={f.id} n={n} />)}</ul></section>; })}</div></>}
    {at === 'pitch' && m && <Maps m={m} />}
    {at === 'games' && m && <Games n={n} games={m.games} />}
  </aside></div>;
}
const LINES = 'M0 0H105V68H0ZM52.5 0V68M0 13.84H16.5V54.16H0M105 13.84H88.5V54.16H105M0 24.84H5.5V43.16H0M105 24.84H99.5V43.16H105M105 30.3H106.6V37.7H105', HALF = 'M52.5 0H105V68H52.5ZM105 13.84H88.5V54.16H105M105 24.84H99.5V43.16H105M105 30.3H106.6V37.7H105M52.5 24.85A9.15 9.15 0 0 1 52.5 43.15';
/** Eighteen parts of the pitch, darker where there was more. He attacks to the right. */
function Heat({ title, says, v }: { title: string; says: string; v: number[] }) {
  const most = Math.max(1, ...v), all = v.reduce((a, b) => a + b, 0);
  return <figure className="heat"><h3>{title}</h3><svg viewBox="-1 -1 109 70" role="img" aria-label={`${title}. ${says}`}><rect width="105" height="68" className="ground" />{v.map((n, i) => { const x = Math.floor(i / 3) * 17.5, y = (i % 3) * (68 / 3); return <g key={i}><rect x={x} y={y} width="17.5" height={68 / 3} className="heat1" style={{ fillOpacity: (n / most) * 0.85 }}><title>{`${n} of ${all}`}</title></rect>{n > 0 && <text x={x + 8.75} y={y + 13} data-dark={n / most > 0.5 || undefined}>{Math.round((100 * n) / all)}%</text>}</g>; })}<path d={LINES} className="lines" /><circle cx="52.5" cy="34" r="9.15" className="lines" /></svg><figcaption className="small soft">{says}</figcaption></figure>;
}
function Maps({ m }: { m: NonNullable<NumbersView['matchByMatch']> }) {
  const goals = m.shots.filter((s) => s.goal).length;
  return <div className="maps"><Heat title="On the ball" v={m.on_ball} says="Where he passed and dribbled. He attacks to the right." /><Heat title="Where he won it" v={m.won_at} says="Tackles won and passes cut out." />
    <figure className="heat"><h3>His shots</h3><svg viewBox="51.5 -1 56 70" role="img" aria-label={`${plural(m.shots.length, 'shot')}, ${plural(goals, 'goal')}`}><rect x="52.5" width="52.5" height="68" className="ground" /><path d={HALF} className="lines" />{[...m.shots].sort((a, b) => Number(a.goal) - Number(b.goal) || b.q - a.q).map((s, i) => <circle key={i} cx={Math.max(53, s.x)} cy={s.y} r={0.8 + Math.sqrt(s.q) * 2.4} className="shot1" data-goal={s.goal || undefined}><title>{`Matchday ${s.round}: ${s.goal ? 'goal' : 'no goal'}, a chance of ${Math.round(s.q * 100)}%`}</title></circle>)}</svg><figcaption className="small soft">{m.shots.length ? `${plural(m.shots.length, 'shot')}, ${plural(goals, 'goal')}. A bigger dot is a better chance, a full one a goal.` : 'He has not had a shot.'}</figcaption></figure></div>;
}
function Games({ n, games }: { n: NumbersView; games: NonNullable<NumbersView['matchByMatch']>['games'] }) {
  const keys = KEY[n.work].map(figure);
  return <div className="scroll games1"><table><thead><tr><th className="r">Day</th><th>Opponent</th><th className="r">Result</th><th>Played</th><th className="r">Minutes</th><th className="r">Rating</th>{keys.map((f) => <th key={f.id} className="r" title={f.says}>{f.name}</th>)}</tr></thead>
    <tbody>{games.map((g) => <tr key={`${g.round}/${g.club}`}><td className="r num">{g.round}</td><td><span className="row"><Badge club={clubOf(g.against)} size={18} />{clubOf(g.against).short} <small className="soft">{g.home ? 'home' : 'away'}</small></span></td><td className="r num">{g.score && `${g.score[0]}–${g.score[1]}`}</td><td>{g.position}</td><td className="r num">{g.did.minutes}</td><td className="r num">{g.rating.toFixed(1)}</td>{keys.map((f) => <td key={f.id} className="r num">{inMatch(f, g.did, n.beats)}</td>)}</tr>)}</tbody></table></div>;
}
