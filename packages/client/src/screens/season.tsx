/** Everything about the season on one screen: your own matches on the left, and the table, all fixtures, the calendar or the scorers on the right */
import { startTransition, useEffect, useRef, useState } from 'react';
import { CUP, cupStep, EURO, giantOf, type Idea, isCup, juneMoney, LEAGUE, roundName, winnerOf, windowOn } from '@bl/engine';
import { UNIT_OF } from '@bl/shared';
import type { CupView, DayView, FixtureView, IdeaRecord, MarketRow, PastSeason, Scorer, SimRules, StopKind, TableLine } from '@bl/server/protocol';
import { HOLIDAY, STOPS } from '@bl/server/protocol';
import { toLink } from './visits.tsx';
import { Badge, Card, cash, Club, Crown, day as words, ending, Face, Form, Ovr, Pick, plural, Score, seasonName, SKY, STYLE_NAME, WeatherIcon } from '../bits.tsx';
import { Awards } from '../awards.tsx';
import { useOpening } from '../opening.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, isTogether, refresh, set, simulate, stopSim, type SeasonTab, stay, useApp } from '../state.ts';
import { IDEA } from '../words.ts';
import { ord, sign } from './club.tsx';

/** What he looked at last, for when he comes back */
let seen: { tab: SeasonTab; division?: 1 | 2 } = { tab: 'table' };
export function Season({ tab: ask, division: which, month, day }: { tab?: SeasonTab; division?: 1 | 2; month?: string; day?: string }) {
  const home = useApp().home!, me = home.manager.club, [tab, setTab] = useState(ask ?? seen.tab), [division, setDivision] = useState(which ?? seen.division ?? (clubOf(me).division as 1 | 2));
  useEffect(() => { if (ask) setTab(ask); if (which) setDivision(which); }, [ask, which, month, day]);
  seen = { tab, division };
  useEffect(() => { stay({ at: 'season', tab, division, ...(tab === ask && { month, day }) }); }, [tab, division, ask, month, day]);
  return <div className="season">
    <Card title="Your season"><Mine /></Card>
    <Card>
      <div className="row sp head"><Pick label="What to see" value={tab} options={[['table', 'Table'], ['fixtures', 'Fixtures'], ['cup', 'Open Cup'], ['euro', 'Continental Cup'], ['calendar', 'Calendar'], ['scorers', 'Top scorers'], ['ideas', 'Your ideas'], ['history', 'Past seasons'], ['awards', 'Awards']]} onChange={(tab) => startTransition(() => setTab(tab))} />{tab !== 'calendar' && tab !== 'ideas' && tab !== 'cup' && tab !== 'euro' && tab !== 'awards' && <Pick label="Division" value={division} options={[[1, 'Division 1'], [2, 'Division 2']]} onChange={(d) => startTransition(() => setDivision(d))} />}</div>
      <div className="grow" key={`${tab}/${division}`}>{tab === 'fixtures' ? <Round division={division} /> : tab === 'calendar' ? <Calendar key={`${month}/${day}`} first={month} day={day} /> : tab === 'cup' ? <Cup key="cup" /> : tab === 'euro' ? <Cup key="euro" euro /> : tab === 'ideas' ? <Ideas /> : tab === 'history' ? <History division={division} /> : tab === 'awards' ? <Awards /> : <Standings division={division} scorers={tab === 'scorers'} />}</div>
    </Card>
  </div>;
}
function Mine() {
  const home = useApp().home!, me = home.manager.club, [mine, setMine] = useState<FixtureView[]>(useOpening(() => [call('fixtures', { club: me })])[0]), box = useRef<HTMLDivElement>(null), next = home.next?.round;
  useEffect(() => { let on = true; call('fixtures', { club: me }).then((f) => { if (on) setMine(f); }).catch(fail); return () => { on = false; }; }, [me, home.round, home.date, home.clock]);
  // the next match stands near the top of the list, with the last ones above it
  useEffect(() => { const b = box.current, n = b?.querySelector<HTMLElement>('.next'); if (b && n) b.scrollTop = n.offsetTop - b.offsetTop - 170; }, [mine.length, next]);
  const months = [...new Set(mine.map((f) => f.date.slice(0, 7)))];
  return <div className="scroll" ref={box}>{months.map((m) => <section key={m}><h3>{words(`${m}-15`, { month: 'long', year: 'numeric' })}</h3>{mine.filter((f) => f.date.startsWith(m)).map((f) => { const other = f.home === me ? f.away : f.home; return <div key={f.round} className={`fx ${f.round === next ? 'next' : ''}`}><span className="num small">{words(f.date, { weekday: 'short', day: 'numeric' })}, {f.time}</span><span className="soft small">{isCup(f.round) ? <b title={`${roundName(f.round)}, ${f.ground ? 'on another ground' : f.home === me ? 'at home' : 'away'}`}>Cup</b> : f.home === me ? 'Home' : 'Away'}</span><span className="wears"><Club id={other} size={20} />{f.crown === other && <Crown title={f.score ? 'They wore the Crown that day' : undefined} />}</span><Ovr v={clubOf(other).ovr} title="The team" /><span className="r">{f.score ? <button className="plain" disabled={!f.reported} title="Match report" onClick={() => go({ at: 'report', round: f.round })}><Score f={f} of={me} /></button> : f.round === next ? <b>Next</b> : <span className="soft">–</span>}</span></div>; })}</section>)}{mine.length > 0 && !drawn(mine) && <p className="soft sum">{LATER}</p>}</div>;
}
/** The second half has been drawn */
const drawn = (all: readonly FixtureView[]) => all.some((f) => f.round > LEAGUE.cut && !isCup(f.round)), LATER = `After matchday ${LEAGUE.cut} the table is cut in two groups of ${LEAGUE.group}. Then the matches of the run-in are drawn: everybody in your group twice.`;
function Standings({ division, scorers }: { division: 1 | 2; scorers: boolean }) {
  const home = useApp().home!, me = home.manager.club, [d, setD] = useState({ of: division, ...useOpening(() => [call('table', { division })])[0] });
  useEffect(() => { let on = true; call('table', { division }).then((x) => { if (on) setD({ of: division, ...x }); }).catch(fail); return () => { on = false; }; }, [division, home.round, home.date, home.clock]);
  if (d?.of !== division) return null;
  if (scorers) return d.scorers.length ? <table><thead><tr><th></th><th>Player</th><th>Club</th><th className="r">Rating</th><th className="r">Apps</th><th className="r">Goals</th></tr></thead><tbody>{d.scorers.map((s, i, all) => <tr key={s.id} className={s.club === me ? 'me' : ''}><td className="num soft">{all[i - 1]?.goals === s.goals ? '' : i + 1}</td><td><button className="link name" data-man={s.id} onClick={() => go({ at: 'squad', club: s.club, player: s.id })}>{s.name}</button></td><td><Club id={s.club} size={20} /></td><td className="r"><span className="num">{s.rating ? s.rating.toFixed(2) : '–'}</span></td><td className="r num">{s.apps}</td><td className="r num"><b>{s.goals}</b></td></tr>)}</tbody></table> : <Watch division={division} />;
  const cut = d.table.some((r) => r.start);
  return <>
    <Rows table={d.table} division={division} me={me} />
    <p className="soft sum">{division === 1 && (d.table.some((r) => r.wears) ? <><Crown title="The Crown" /> <b>Beat the club with the Crown: 4 points.</b> Another club takes it only by going above them on points. </> : <><Crown title="The Crown" /> <b>The leader wears the Crown from matchday 6.</b> Beating them is then worth 4 points. </>)}{cut ? `Title group: a head start of one point a place, and matches since the cut; if level, the better first half counts. Lower group: everything is kept.${division === 1 ? ' Computer clubs in the bottom two go down.' : ' The first two computer clubs go up.'}` : `The first ${LEAGUE.group} after matchday ${LEAGUE.cut} play for ${division === 1 ? 'the title' : 'going up'}, the others for their place.${division === 1 ? ' Computer clubs in the bottom two go down; you and your brothers stay up.' : ' The first two computer clubs go up.'}`} Level says where in the league their strongest eleven belongs now.{d.table.filter((r) => r.docked).map((r) => ` * ${clubOf(r.club).name}: ${r.docked} points taken away for debt.`).join('')}</p></>;
}
type Row1 = Omit<TableLine, 'ovr' | 'form'> & Partial<Pick<TableLine, 'ovr' | 'form'>>;
/** A table of a division. After the cut it has two groups, and the title group shows its matches since then, so that the points add up. */
function Rows({ table, division, me }: { table: readonly Row1[]; division: 1 | 2; me: number }) {
  const cut = table.some((r) => r.start), live = table[0]?.form !== undefined, extra = table.some((r) => (r.since ?? r).crowns), wide = 10 + (cut ? 1 : 0) + (live ? 4 : 0) + (extra ? 1 : 0);
  const zone = (p: number) => (p === LEAGUE.group + 1 && !cut ? 'cut' : division === 1 ? (p === 2 ? 'top' : p === LEAGUE.clubs - LEAGUE.move + 1 ? 'down' : undefined) : p === LEAGUE.move + 1 ? 'top' : undefined);
  return <table className={cut ? 'standings cut2' : 'standings'}><thead><tr><th></th><th>Club</th>{live && <><th className="r" title="Where in the league their strongest eleven belongs">Level</th><th>Style</th></>}{cut && <th className="r" title="Points at the start of the run-in">Start</th>}{['P', 'W', 'D', 'L', 'GF', 'GA', 'GD'].map((h) => <th key={h} className="r">{h}</th>)}{extra && <th className="r"><Crown title="One more point for every win against the club with the Crown" /></th>}<th className="r">Pts</th>{live && <><th>Form</th><th className="r" title="Prize money for this place, on 1 June">Prize</th></>}</tr></thead>
    <tbody>{table.flatMap((r) => { const t = r.since ?? r; return [
      cut && (r.place === 1 || r.place === LEAGUE.group + 1) && <tr key={`g${r.place}`} className="group"><th colSpan={wide}>{r.place === 1 ? 'Title group' : 'Lower group'}</th></tr>,
      <tr key={r.club} className={r.club === me ? 'me' : ''} data-zone={zone(r.place)}><td className="num soft">{r.place}</td><td><span className="wears"><Club id={r.club} size={20} />{r.wears && <Crown title={live ? undefined : 'Champions'} />}</span></td>{live && <><td className="r"><Ovr v={r.ovr!} title="The team" /></td><td className="small">{STYLE_NAME[clubOf(r.club).style]}</td></>}{cut && <td className="r num soft">{r.start ?? ''}</td>}{[t.played, t.won, t.drawn, t.lost, t.scored, t.conceded].map((v, i) => <td key={i} className="r num">{v}</td>)}<td className="r num">{sign(t.scored - t.conceded)}</td>{extra && <td className="r num">{t.crowns ? `+${t.crowns}` : ''}</td>}<td className="r num"><b title={r.docked ? `${r.docked} points taken away for debt` : undefined}>{r.points}{r.docked ? '*' : ''}</b></td>{live && <><td><Form of={r.form!} /></td><td className="r num soft" title={division === 2 ? undefined : r.place === LEAGUE.group + 1 ? 'Best of the rest: as much as 6th place' : r.place > LEAGUE.clubs - LEAGUE.move ? 'Bottom two: a computer club goes down. One of you stays up, but loses a quarter of the transfer budget and has to sell one of his three most valuable men.' : undefined}>{cash(juneMoney(division, r.place))}</td></>}</tr>]; })}</tbody></table>;
}
/** Before the first goal: who is likely to score */
function Watch({ division }: { division: 1 | 2 }) {
  const home = useApp().home!, me = home.manager.club, [men, setMen] = useState<MarketRow[]>();
  useEffect(() => { let on = true; call('market').then((r) => { if (on) setMen(r.filter((p) => p.club !== undefined && clubOf(p.club).division === division && UNIT_OF[p.position] === 'Attack').sort((a, b) => b.price - a.price || a.id - b.id).slice(0, 15)); }).catch(fail); return () => { on = false; }; }, [division, home.date]);
  if (!men) return null;
  return <><p className="soft sum">Nobody has scored yet. Until then, these are the strongest attackers of Division {division}.</p>
    <table><thead><tr><th>Player</th><th>Position</th><th>Club</th><th className="r">Age</th><th className="r">Price</th></tr></thead><tbody>{men.map((p) => <tr key={p.id} className={p.club === me ? 'me' : ''}><td><button className="link name" data-man={p.id} onClick={() => go({ at: 'squad', club: p.club!, player: p.id })}>{p.name}</button></td><td className="small"><b>{p.position}</b></td><td><Club id={p.club!} size={20} /></td><td className="r num">{p.age}</td><td className="r num"><b>{cash(p.price)}</b></td></tr>)}</tbody></table></>;
}
/** Before his first match with an idea: the ones his plan has now */
function Tried() {
  const [ideas, setIdeas] = useState<Idea[]>();
  useEffect(() => { let on = true; call('team', {}).then((t) => { if (on) setIdeas(t.sheet.plan.ideas ?? []); }).catch(fail); return () => { on = false; }; }, []);
  if (!ideas) return null;
  const change = <button className="link" onClick={() => go({ at: 'team', tab: 'plan' })}>{ideas.length ? 'Change them' : 'Pick an idea'}</button>;
  return ideas.length ? <><p className="soft sum">After your next match you see here what each of these brings: how often it was tried, how often it came off, and the goals. {change}</p>
    <table className="ideas"><thead><tr><th>In your plan</th><th>What they do</th><th>How often</th></tr></thead><tbody>{ideas.map((i) => <tr key={i.id}><td><b>{IDEA[i.id].name}</b></td><td className="small">{IDEA[i.id].what}</td><td className="small">{i.often ? 'Often' : 'Now and then'}</td></tr>)}</tbody></table></>
    : <p className="soft">Your plan has no attacking idea yet. Pick one, and after your next match you see here what it brings. {change}</p>;
}
/** What each of his ideas and settings has brought this season */
export function Ideas() {
  const home = useApp().home!, [all, setAll] = useState<IdeaRecord[]>(useOpening(() => [call('season.ideas')])[0]);
  useEffect(() => { let on = true; call('season.ideas').then((x) => { if (on) setAll(x); }).catch(fail); return () => { on = false; }; }, [home.round, home.year]);
  if (!all.length) return <Tried />;
  return <><table className="ideas"><thead><tr><th>Idea</th>{['Matches', 'Tries', 'Came off', 'Shots', 'Goals'].map((h) => <th key={h} className="r">{h}</th>)}<th className="r" title="Their shots soon after it went wrong, and goals from them">Against you</th><th>Lately</th></tr></thead>
    <tbody>{all.map((r) => <tr key={r.key}><td><b>{r.name}</b></td>{[r.matches, r.tries, `${r.came} (${Math.round((r.came / r.tries) * 100)}%)`, r.shots, r.goals].map((v, i) => <td key={i} className="r num">{v}</td>)}<td className="r num">{r.against}{r.conceded > 0 && `, ${plural(r.conceded, 'goal')}`}</td><td><em className="verdict" data-v={r.verdict}>{r.verdict}</em></td></tr>)}</tbody></table>
    <p className="soft sum">Only your own matches of this season. Nobody else sees this. “Lately” looks at your last matches with it, against what it usually brings.</p></>;
}
/** The final tables of the seasons that are over */
/** Who won what in that season, and who has won the league how often */
function Honours({ s, all, division }: { s: PastSeason; all: PastSeason[]; division: 1 | 2 }) {
  const i = division - 1, t = s.tables[i]!, best = s.scorers?.[i], won = new Map<number, number>(); for (const x of all) { const c = x.tables[i]![0]?.club; if (c !== undefined) won.set(c, (won.get(c) ?? 0) + 1); }
  return <dl className="honours"><div><dt>Champions</dt><dd><Club id={t[0]!.club} size={22} /></dd></div>{division === 1 && t[LEAGUE.group] && <div><dt>Best of the rest</dt><dd><Club id={t[LEAGUE.group]!.club} size={22} /></dd></div>}{best && <div><dt>Top scorer</dt><dd>{best.name}, <span className="num">{best.goals}</span></dd></div>}
    {s.cup && <div><dt>Open Cup</dt><dd title={`${clubOf(s.cup.home).name} ${s.cup.score.join('–')} ${clubOf(s.cup.away).name}${ending(s.cup) && `, ${ending(s.cup)}`}`}><Club id={winnerOf(s.cup)} size={22} /></dd></div>}
    {s.euro && <div><dt>Continental Cup</dt><dd title={`${clubOf(s.euro.home).name} ${s.euro.score.join('–')} ${clubOf(s.euro.away).name}${ending(s.euro) && `, ${ending(s.euro)}`}`}><Club id={winnerOf(s.euro)} size={22} /></dd></div>}
    <div><dt>Titles so far</dt><dd>{[...won].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c, n]) => <span key={c} className="row"><Badge club={clubOf(c)} size={22} /><span className="num" title={`${clubOf(c).name}: ${plural(n, 'title')}`}>{n}</span></span>)}</dd></div></dl>;
}
function History({ division }: { division: 1 | 2 }) {
  const home = useApp().home!, me = home.manager.club, [all, setAll] = useState<PastSeason[]>(useOpening(() => [call('history')])[0]), [at, setAt] = useState(0);
  useEffect(() => { let on = true; call('history').then((x) => { if (on) setAll(x); }).catch(fail); return () => { on = false; }; }, [home.year]);
  const s = all[at], place = (x: PastSeason) => { const i = x.tables[0].some((r) => r.club === me) ? 0 : 1; return { division: i + 1, r: x.tables[i]!.find((r) => r.club === me)! }; };
  if (!s) return <p className="soft">This is the first season. When it is over, its final tables are kept here.</p>;
  return <div className="hist">
    <ul className="past">{all.map((x, i) => { const p = place(x); return <li key={x.year}><button className="plain" aria-pressed={i === at} onClick={() => setAt(i)}><b className="num">{seasonName(x.year)}</b><span className="soft small">You: {ord(p.r.place)} in Division {p.division}</span></button></li>; })}</ul>
    <Honours s={s} all={all} division={division} />
    <Rows table={s.tables[division - 1]!} division={division} me={me} />
    <p className="soft sum">{division === 1 ? 'Computer clubs in the bottom two went down. One of you there stayed up, and paid for it.' : 'The first two computer clubs went up.'}</p></div>;
}
/** One match on a line: both clubs, how strong they are, and the score */
const Line = ({ f, me }: { f: FixtureView; me: number }) => <div className={`game ${f.home === me || f.away === me ? 'mine' : ''}`}><span className="h">{f.crown === f.home && <Crown title={f.score ? 'They wore the Crown that day' : undefined} />}<Club id={f.home} size={20} /><Ovr v={clubOf(f.home).ovr} title="The team" /></span><b className="num">{f.score ? f.score.join(' – ') : 'v'}{ending(f) && <small title={ending(f)}>{f.pens ? `${f.pens.join('–')} pens` : 'a.e.t.'}</small>}</b><span><Ovr v={clubOf(f.away).ovr} title="The team" /><Club id={f.away} size={20} />{f.crown === f.away && <Crown title={f.score ? 'They wore the Crown that day' : undefined} />}</span></div>;
function Round({ division }: { division: 1 | 2 }) {
  const home = useApp().home!, me = home.manager.club, now = Math.max(1, Math.min(home.rounds, !home.next ? home.round : isCup(home.next.round) ? home.round + 1 : home.next.round)), [round, setRound] = useState(now), [all, setAll] = useState<FixtureView[]>(useOpening(() => [call('fixtures', { round, division })])[0]), [asked, setAsked] = useState(round);
  useEffect(() => { let on = true; call('fixtures', { round, division }).then((f) => { if (on) { setAll(f); setAsked(round); } }).catch(fail); return () => { on = false; }; }, [round, division, home.round, home.date, home.clock]);
  const slot = (f: FixtureView) => `${f.date} ${f.time}`;
  const managed = new Set([me, ...(useApp().place?.lobby?.people ?? []).map((p) => p.club)]), own = all.find((f) => f.home === me || f.away === me), mine = own && slot(own);
  const watchable = (f: FixtureView) => !f.score && !home.handed && !managed.has(f.home) && !managed.has(f.away);
  const mark = (f: FixtureView) => { call('mark', { round: f.round, home: f.home, on: !f.marked }).then(() => setAll((x) => x.map((q) => (q === f ? { ...q, marked: !f.marked } : q)))).catch(fail); };
  return <>
    <div className="row sp steps2"><button className="bt" aria-label="Earlier matchday" disabled={round <= 1} onClick={() => setRound(round - 1)}>‹</button><h3>Matchday {round}</h3><button className="bt" aria-label="Later matchday" disabled={round >= home.rounds} onClick={() => setRound(round + 1)}>›</button></div>
    {asked === round && !all.length && round > LEAGUE.cut && <p className="soft">{LATER}</p>}
    {[...new Set(all.map(slot))].sort().map((k) => <div key={k}><h4 className="num">{words(k.slice(0, 10), { weekday: 'long', day: 'numeric', month: 'long' })}, {k.slice(11)}</h4>{all.filter((f) => slot(f) === k).map((f) => <div key={f.home} className="row sp"><Line f={f} me={me} />{!watchable(f) ? null : k === mine ? <span className="soft small" title="Both kick off together. During your match, open the Scores tab and pick Watch">Same time as yours</span> : <button className="bt" aria-pressed={!!f.marked} title={f.marked ? 'Time stops at its kick-off and you see it live' : 'Time stops at its kick-off so that you can see it live'} onClick={() => mark(f)}>{f.marked ? 'Watching' : 'Watch'}</button>}</div>)}</div>)}</>;
}

/** One of the two cups from the first draw to the final, one column a round. Only what has been drawn is there. */
function Cup({ euro }: { euro?: boolean }) {
  const home = useApp().home!, me = home.manager.club, [cup, setCup] = useState<CupView>(useOpening(() => [call(euro ? 'euro' : 'cup')])[0]), C = euro ? EURO : CUP, title = euro ? 'Continental Cup' : 'Open Cup';
  useEffect(() => { let on = true; call(euro ? 'euro' : 'cup').then((c) => { if (on) setCup(c); }).catch(fail); return () => { on = false; }; }, [euro, home.round, home.date, home.clock]);
  const { ties, winner, next } = cup, all = cash(C.prize.reduce((a, b) => a + b, 0) * 1e6), rules = euro ? 'Our two clubs and the six Giants, one match each time, and our clubs play at home against a Giant. If it is level after 90 minutes there is extra time, then penalties.' : 'Both divisions, one match each time, and the weaker club plays at home. If it is level after 90 minutes there is extra time, then penalties.';
  const giants = euro && <Giants cup={cup} me={me} />, who = (id: number) => (id === me ? 'you' : clubOf(id).name), pair = (p: [number, number]) => p.map(who).sort((a, b) => Number(b === 'you') - Number(a === 'you')).join(' and '), up = (t: string) => t[0]!.toUpperCase() + t.slice(1);
  if (!ties.length) return <><p className="soft">{cup.draw ? <><b>{euro ? `${cup.entrants ? `${up(pair(cup.entrants))} are in it this season. ` : ''}The draw comes after matchday ${cup.draw}.` : `The first draw comes after matchday ${cup.draw}.`}</b> {rules} The winner gets {all} in all{!euro && ', and is forgiven a place in the bottom two'}.</> : euro ? <><b>Nobody from here plays in it this season: Europe is earned.</b> The champions and the winners of the Open Cup go there next season, or the runners-up if one club wins both. The winner gets {all} in all.</> : 'This season was already too far on for the Open Cup. It starts with the next one.'}{euro && next && <> {cup.settled ? <b>{up(pair(next))} go there next season.</b> : home.round > 0 && `If the season ended today, ${pair(next)} would go.`}</>}</p>{giants}{!euro && cup.draw && <div className="cup9">{CUP.names.map((name, i) => <section key={name}><h3>{name}</h3><p className="soft small num">{name === 'Final' ? '1 match' : `${2 ** (CUP.rounds - i - 1)} matches`}<span title="Prize money for winning">{cash(CUP.prize[i]! * 1e6)}</span></p></section>)}</div>}</>;
  const own = ties.filter((f) => f.home === me || f.away === me), out = own.find((f) => f.score && winnerOf({ ...f, score: f.score }) !== me), mine = own.at(-1);
  return <><p className="sum1">{winner !== undefined ? <><b>{winner === me ? 'You have' : `${clubOf(winner).name} have`} won the {title}.</b> </> : out ? <>You went out in {cupStep(out.round) === C.rounds ? 'the final' : `the ${C.names[cupStep(out.round) - 1]!.toLowerCase()}`}. </> : !mine ? <>You are not in it this season. </> : !mine.score ? <><b>Your next cup match: {clubOf(mine.home === me ? mine.away : mine.home).name}</b>, {words(mine.date, { day: 'numeric', month: 'long' })}. </> : <>You are in the {C.names[cupStep(mine.round)]!.toLowerCase()}. </>}<span className="soft">{rules}</span></p>
    <div className={`cup9${euro ? ' euro9' : ''}`}>{C.names.map((name, i) => { const all = ties.filter((f) => cupStep(f.round) === i + 1), when_ = [...new Set(all.map((f) => f.date))].sort(); return <section key={name} data-step={euro ? undefined : i + 1}><h3>{name}</h3><p className="soft small num">{when_.length ? words(when_[0]!, { day: 'numeric', month: 'short' }) : 'Not drawn yet'}<span title="Prize money for winning">{cash(C.prize[i]! * 1e6)}</span></p>
      <ul>{all.map((f) => { const won = f.score && winnerOf({ ...f, score: f.score }), mine = f.home === me || f.away === me, team = (id: number, k: 0 | 1) => <span className="t9" data-out={(won !== undefined && won !== id) || undefined} data-club={id}><Badge club={clubOf(id)} size={euro ? 20 : 16} /><span>{i || euro ? clubOf(id).name : clubOf(id).short}</span><b className="num">{f.score?.[k]}{f.pens && <small> ({f.pens[k]})</small>}</b></span>, body = <>{team(f.home, 0)}{team(f.away, 1)}</>, tip = `${clubOf(f.home).name} v ${clubOf(f.away).name}, ${words(f.date, { day: 'numeric', month: 'long' })}, ${f.time}${ending(f) && `, ${ending(f)}`}${f.ground ? `, at ${clubOf(f.ground).ground}` : ''}`;
        return <li key={f.home} className={mine ? 'mine' : ''} title={tip}>{f.reported ? <button className="plain" onClick={() => go({ at: 'report', round: f.round })}>{body}</button> : body}</li>; })}</ul>
      {i === C.rounds - 1 && cup.ground !== undefined && <p className="small soft">At {clubOf(cup.ground).ground}</p>}</section>; })}</div>{giants}</>;
}
/** The six clubs abroad: what each is known for, and whether it is still in the cup */
function Giants({ cup, me }: { cup: CupView; me: number }) {
  const lost = new Set(cup.ties.flatMap((f) => (f.score ? [winnerOf({ ...f, score: f.score }) === f.home ? f.away : f.home] : [])));
  return <section className="giants9" data-wide={!cup.ties.length || undefined}><h3>The six Giants</h3><ul>{cup.giants?.map(({ club, problem, star }) => { const c = clubOf(club), met = cup.ties.some((f) => (f.home === me && f.away === club) || (f.away === me && f.home === club)); return <li key={club} data-out={lost.has(club) || undefined} data-met={met || undefined}><button className="plain" data-club={club} title="See their squad" onClick={() => go({ at: 'squad', club })}><Badge club={c} size={44} /><span><b>{c.name}</b> <Ovr v={c.ovr} title="The team" /><br /><span className="small">{problem}.{lost.has(club) && ' Out of the cup.'}</span><br /><span className="small soft">{c.ground}, {giantOf(club)!.capacity.toLocaleString('en-GB')} seats</span></span></button>{star && !cup.ties.length && <button className="plain" data-man={star.id} title="See him" onClick={() => go({ at: 'squad', club, player: star.id })}><Face who={star} size={72} clothes={star.position === 'GK' ? c.kits.keeper : c.kits.home} /><span><span className="small soft">Their star</span><br /><b>{star.name}</b><br /><span className="small">{star.position}, {star.age} years</span></span></button>}</li>; })}</ul></section>;
}

const other = (month: string, by: number) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + by, 1)).toISOString().slice(0, 7);
/** One month: your matches with their kick-off and forecast, and the weather of every day. Plan: Calendar and Weather (v1), section 3. */
function Calendar({ first, day }: { first?: string; day?: string }) {
  const app = useApp(), home = app.home!, me = home.manager.club, today = home.date, [month, setMonth] = useState(first ?? today.slice(0, 7)), [days, setDays] = useState<DayView[]>(useOpening(() => [call('calendar', { month })])[0]), [open, setOpen] = useState(day);
  useEffect(() => { let on = true; call('calendar', { month }).then((d) => { if (on) setDays(d); }).catch(fail); return () => { on = false; }; }, [month, today, home]);
  const blank = days.length ? (new Date(`${days[0]!.date}T12:00:00Z`).getUTCDay() + 6) % 7 : 0, turn = (m: string) => { setMonth(m); setOpen(undefined); };
  // playing alone, any day to come can be simulated to
  const may = (d: string) => !app.place?.lobby && !home.handed && !app.live && d > today;
  const canHoliday = !home.handed && !app.live && (!app.place?.lobby || app.place.lobby.started) && app.place?.lobby?.people.find((p) => p.id === app.place?.me)?.state !== 'away';
  const [away, setAway] = useState(false), [pick, setPick] = useState<string>(), target = app.sim?.to ?? (pick && may(pick) ? pick : undefined);
  // while time is simulated the month goes with it
  useEffect(() => { if (app.sim) { setMonth(today.slice(0, 7)); setOpen(undefined); setPick(undefined); } }, [today, !!app.sim]);
  return <>
    <div className="row sp steps2"><button className="bt" aria-label="Month before" onClick={() => turn(other(month, -1))}>‹</button><h3>{words(`${month}-15`, { month: 'long', year: 'numeric' })}</h3><span className="row">{canHoliday && <button className="bt" disabled={app.working} onClick={() => setAway(true)}>Go on holiday</button>}<button className="bt" onClick={() => turn(today.slice(0, 7))}>Today</button><button className="bt" aria-label="Month after" onClick={() => turn(other(month, 1))}>›</button></span></div>
    <div className="month">
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => <b key={w} className="wd">{w}</b>)}
      {Array.from({ length: blank }, (_, i) => <i key={`b${i}`} />)}
      {days.map((d) => {
        const m = d.match, at = m && m.home === me, them = m && clubOf(at ? m.away : m.home);
        return <div key={d.date} className={`day${d.date === today ? ' now' : ''}${d.date < today ? ' past' : ''}${m ? ' game' : ''}${open === d.date ? ' open' : ''}${target === d.date ? ' pick' : ''}${may(d.date) && !app.sim ? ' may' : ''}`} onClick={(e) => { if (may(d.date) && !app.sim && !(e.target as Element).closest('button')) setPick(d.date); }} title={`${SKY[d.weather.sky]}, ${d.weather.deg}°${d.date > today ? ' (forecast)' : ''}`}>
          <span className="row sp">{may(d.date) && !app.sim ? <button className="plain num" aria-label={`Choose ${words(d.date, { day: 'numeric', month: 'long' })}`} aria-pressed={target === d.date} onClick={() => setPick(d.date)}><b>{Number(d.date.slice(8))}</b></button> : <b className="num">{Number(d.date.slice(8))}</b>}<span className="row num soft"><WeatherIcon w={d.weather} size={17} />{d.weather.deg}°</span></span>
          {m && them && <button className="plain with" onClick={() => (m.reported ? go({ at: 'report', round: m.round }) : go({ at: 'mine', club: them.id }))}><Badge club={them} size={20} /><span><b>{them.short}</b> <span className="soft">{isCup(m.round) ? 'cup' : at ? 'home' : 'away'}</span><br />{m.score ? <Score f={m} of={me} /> : <span className="num">{m.time}</span>}</span></button>}
          {d.marked?.filter((f) => !f.score).map((f) => <span key={f.home} className="watchm num" title="Marked to watch">{f.time} {clubOf(f.home).short} v {clubOf(f.away).short}</span>)}
          {!!d.games && <button className="link" aria-expanded={open === d.date} onClick={() => setOpen(open === d.date ? undefined : d.date)}>{m && '+'}{plural(d.games, 'match', 'matches')}</button>}
        </div>;
      })}
    </div>
    {app.stopped?.date === today && !app.sim && <div className="simbar why" role="status"><span><b>{app.stopped.holiday ? 'You are back.' : 'Stopped.'}</b> {app.stopped.text || `It is ${words(today, { weekday: 'long', day: 'numeric', month: 'long' })}.`}{app.stopped.more ? ` And ${plural(app.stopped.more, 'other thing', 'other things')}.` : ''}</span>{app.stopped.text && <button className="bt" onClick={() => toLink(app.stopped!.link)}>See it</button>}</div>}
    {away && !app.sim && <Holiday close={() => setAway(false)} />}
    {target ? <SimBar to={target} close={() => setPick(undefined)} /> : !open && app.stopped?.date !== today && <p className="soft sum">{may('9999-01-01') ? 'Click a day to simulate to it. ' : ''}Days after today show the forecast. More than three days ahead it can still change.</p>}
    {open && !app.sim && <DayMatches key={open} day={open} close={() => setOpen(undefined)} />}</>;
}
type Choices = { saved: boolean; own: boolean; stops: StopKind[]; early: StopKind[] } & SimRules;
const STOP_NAME: Record<StopKind, string> = { offer: 'An offer for one of your men', answer: 'An answer to an offer of yours', question: 'A question from your staff', injury: 'A regular starter is injured', window: 'The window opens, or deadline day', final: 'A cup final', match: 'Every match of yours', bigoffer: 'A big offer for a key man', longinjury: 'A long injury to a starter' };
const CHOICES: Choices = { saved: false, own: false, listed: true, offers: 'no', buy: false, stops: STOPS.filter((k) => k !== 'match'), early: [...HOLIDAY] };
/** What he chose last time, kept on this computer */
const chosen = (): Choices => { try { return { ...CHOICES, ...(JSON.parse(localStorage.getItem('bl-sim') ?? '{}') as Partial<Choices>) }; } catch { return CHOICES; } };
function useChoices(): [Choices, (x: Partial<Choices>) => void] {
  const [c, setC] = useState(chosen);
  return [c, (x) => { const next = { ...c, ...x }; setC(next); try { localStorage.setItem('bl-sim', JSON.stringify(next)); } catch { /* asked again next time */ } }];
}
type Change = { c: Choices; change: (x: Partial<Choices>) => void };
/** Who manages while time runs: two choices, both optional */
const Ticks = ({ c, change }: Change) => <>
  <label className="row small" title="Only injured or suspended men are replaced. Unticked, your assistant picks the team."><input type="checkbox" checked={c.saved} onChange={(e) => change({ saved: e.target.checked })} />Use my saved team</label>
  <label className="row small" title="Unticked, your assistant and scout buy and sell for you, within your limits."><input type="checkbox" checked={c.own} onChange={(e) => change({ own: e.target.checked })} />My own transfer rules</label>
</>;
const Rules = ({ c, change }: Change) => (c.own ? <div className="rules">
  <label className="small">Listed players <select value={c.listed ? 'sell' : 'keep'} onChange={(e) => change({ listed: e.target.value === 'sell' })}><option value="sell">sell at my price</option><option value="keep">don’t sell</option></select></label>
  <label className="small">Other offers <select value={c.offers} onChange={(e) => change({ offers: e.target.value as SimRules['offers'] })}><option value="no">turn all down</option><option value="limits">assistant decides</option><option value="hold">hold for me</option></select></label>
  <label className="small">Buying <select value={c.buy ? 'staff' : 'none'} onChange={(e) => change({ buy: e.target.value === 'staff' })}><option value="none">nobody buys</option><option value="staff">staff may buy</option></select></label>
</div> : <p className="soft small">{c.saved ? 'Your saved team plays' : 'Your assistant picks the team'}, and your staff buy and sell within your limits. A club that pays a release clause gets the player.</p>);
const asked = (c: Choices) => ({ saved: c.saved, ...(c.own && { rules: { listed: c.listed, offers: c.offers, buy: c.buy } }) });
/** The holiday window: when he is back, who manages, and what brings him back early */
function Holiday({ close }: { close: () => void }) {
  const app = useApp(), home = app.home!, today = home.date, [c, change] = useChoices(), box = useRef<HTMLDialogElement>(null);
  const day = (d: string, n: number) => new Date(Date.parse(d) + n * 86_400_000).toISOString().slice(0, 10), tomorrow = day(today, 1);
  let opens: string | undefined;
  for (let d = tomorrow, n = 0; n < 370 && !opens; n++, d = day(d, 1)) if (windowOn(d)?.from === d) opens = d;
  // the last match is over by 1 June, and the next season is there on 1 July
  const june = `${home.year + 1}-06-01`, summer = `${home.year + 1}-07-01`;
  const backs = [['date', 'On a day I choose', undefined], ...(opens ? [['window', 'When the next window opens', opens] as const] : []), ...(june > today ? [['end', 'At the end of the season', june] as const] : []), ['summer', 'After the summer', summer]] as const;
  const [back, setBack] = useState<string>(backs[1]![0]), [date, setDate] = useState(day(today, 14));
  const to = back === 'date' ? date : backs.find((b) => b[0] === back)?.[2];
  const start = async () => {
    if (!to) return;
    close();
    if (!isTogether()) { void simulate(to, { ...asked(c), stops: c.early, holiday: true }); return; }
    set({ working: true, problem: undefined });
    try { await call('away', { on: true, until: to, ...asked(c), early: c.early }); await refresh(); }
    catch (e) { fail(e); }
    finally { set({ working: false }); }
  };
  useEffect(() => { box.current?.showModal(); }, []);
  return <dialog ref={box} className="holiday" aria-label="Go on holiday" onClose={close}>
    <div className="row sp"><h3>Go on holiday</h3><button className="shut" aria-label="Close" onClick={close}>×</button></div>
    <h4>When are you back?</h4>
    {backs.map(([id, name, d]) => <label key={id} className="row small"><input type="radio" name="back" checked={back === id} onChange={() => setBack(id)} />{name}{d && <span className="soft">{words(d, { day: 'numeric', month: 'long' })}</span>}{id === 'date' && <input type="date" aria-label="Day you are back" min={tomorrow} value={date} onChange={(e) => { setDate(e.target.value); setBack('date'); }} />}</label>)}
    <h4>While you are gone</h4>
    <div className="row"><Ticks c={c} change={change} /></div>
    <Rules c={c} change={change} />
    <h4>Come back early for</h4>
    {HOLIDAY.map((k) => <label key={k} className="row small"><input type="checkbox" checked={c.early.includes(k)} onChange={(e) => change({ early: e.target.checked ? [...c.early, k] : c.early.filter((q) => q !== k) })} />{STOP_NAME[k]}</label>)}
    <div className="row sp foot"><span className="soft small">{isTogether() ? 'Your brothers’ clock carries on. You can come back at any moment.' : 'You can come back at any moment.'}</span><button className="bt go" disabled={app.working || !to || to <= today} onClick={() => void start()}>Go on holiday</button></div>
  </dialog>;
}
/** Under the calendar: who manages while time runs, and the button. While it runs: where it has got to. */
function SimBar({ to, close }: { to: string; close: () => void }) {
  const app = useApp(), home = app.home!, me = home.manager.club, [c, change] = useChoices();
  if (app.sim) {
    const last = home.last, place = home.table.find((r) => r.club === me)?.place, them = last && clubOf(last.home === me ? last.away : last.home);
    const ours = last ? last.score[last.home === me ? 0 : 1] : 0, theirs = last ? last.score[last.home === me ? 1 : 0] : 0;
    return <div className="simbar" role="status"><button className="bt" disabled={app.sim.stopping} onClick={stopSim}>{app.sim.stopping ? 'Stopping…' : app.sim.holiday ? 'Come back now' : 'Stop'}</button>
      <span>{app.sim.holiday ? 'On holiday until' : 'Simulating to'} <b>{words(to, { day: 'numeric', month: 'long' })}</b>. Now {words(home.date, { weekday: 'short', day: 'numeric', month: 'short' })}{place ? `, ${ord(place)} in the table` : ''}{them ? `. Last match: ${ours > theirs ? 'won' : ours < theirs ? 'lost' : 'drew'} ${ours}–${theirs} against ${them.short}` : ''}.</span></div>;
  }
  return <div className="simbar">
    <button className="bt go" disabled={app.working} onClick={() => void simulate(to, { ...asked(c), stops: c.stops })}>Simulate to {words(to, { day: 'numeric', month: 'long' })}</button>
    <Ticks c={c} change={change} />
    <details className="stops"><summary className="small">Stop for {c.stops.length} of {STOPS.length}</summary><div>
      {STOPS.map((k) => <label key={k} className="row small"><input type="checkbox" checked={c.stops.includes(k)} onChange={(e) => change({ stops: e.target.checked ? [...c.stops, k] : c.stops.filter((q) => q !== k) })} />{STOP_NAME[k]}</label>)}
    </div></details>
    <button className="shut" aria-label="Close" onClick={close}>×</button>
    <Rules c={c} change={change} />
  </div>;
}
/** Every match of one day. One between AI clubs can be marked: when its time comes it is shown live. */
function DayMatches({ day, close }: { day: string; close: () => void }) {
  const app = useApp(), home = app.home!, me = home.manager.club, [all, setAll] = useState<FixtureView[]>([]), box = useRef<HTMLElement>(null), ready = all.length > 0;
  useEffect(() => { if (ready) box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [ready]);
  useEffect(() => { let on = true; call('fixtures', { date: day }).then((f) => { if (on) setAll(f); }).catch(fail); return () => { on = false; }; }, [day, home]);
  const managed = new Set([me, ...(app.place?.lobby?.people ?? []).map((p) => p.club)]), own = all.find((f) => f.home === me || f.away === me), name = words(day, { weekday: 'long', day: 'numeric', month: 'long' });
  const mark = (f: FixtureView) => { call('mark', { round: f.round, home: f.home, on: !f.marked }).then(() => setAll((x) => x.map((q) => (q === f ? { ...q, marked: !f.marked } : q)))).catch(fail); };
  return <section ref={box} className="daymatches" aria-label={`Matches on ${name}`}>
    <div className="row sp"><h3>{name}</h3><button className="shut" aria-label="Close" onClick={close}>×</button></div>
    {!home.handed && all.some((f) => !f.score) && <p className="soft small">Mark a match with Watch, and time stops there to show it live.</p>}
    {[...new Set(all.map((f) => f.time))].sort().map((t) => <div key={t}><h4 className="num">{t}</h4><ul>{all.filter((f) => f.time === t).map((f) => <li key={f.home}><Line f={f} me={me} />{f.score || home.handed || managed.has(f.home) || managed.has(f.away) ? <i /> : <button className="bt" aria-pressed={!!f.marked} disabled={!f.marked && own?.time === t} title={own?.time === t ? 'You play at that time. Watch it from the Scores tab during your match' : undefined} onClick={() => mark(f)}>{f.marked ? 'Watching' : 'Watch'}</button>}</li>)}</ul></div>)}
  </section>;
}
