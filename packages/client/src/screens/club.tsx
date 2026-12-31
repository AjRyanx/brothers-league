/** Home: the days until your match, the match itself, and what needs you before it. All of it fits on one screen. */
import { ParadeShow } from '../match/parade.tsx';
import { type CSSProperties, type ReactNode, useEffect, useMemo, useState } from 'react';
import { cupName, giantOf, isCup, isEuro, isFinal, LEAGUE, roundName, tierName, tierOf } from '@bl/engine';
import type { ClubView, DayView, FixtureView, Home, MailView, MatchReport, PastView, PlayerRow, TableLine, TeamView } from '@bl/server/protocol';
import { Figure } from '../figure.tsx';
import { Badge, Card, cash, Club, Crown, day, Face, inLeague, Ovr, plural, Score, SKY, STYLE_NAME, WeatherIcon, when, lv } from '../bits.tsx';
import { type Came, lookBack } from '../came.ts';
import { call } from '../net.ts';
import { beforeMatch, clubOf, deepOf, fail, go, set, useApp } from '../state.ts';
import { LastLook, Round } from './matchday.tsx';
import { follow, Visit, Waiting } from './visits.tsx';

interface Data { team: TeamView; own: PlayerRow[]; /** the next opponent's men, and whose they are */ them?: { club: number; rows: PlayerRow[] }; last: { f: FixtureView; report?: MatchReport }[]; days: Map<string, DayView>; /** his matches of this season */ past: PastView[]; /** the next ones, before the first is played */ first: FixtureView[]; mine: FixtureView[] }
/** What the screen needs besides `home` itself. The old answer stays until the new one is there. */
const recent = new WeakMap<Home, Data>();
function useData(home: Home): Data | undefined {
  const [d, setD] = useState<Data | undefined>(() => recent.get(home)), me = home.manager.club, o = home.opponent?.club;
  useEffect(() => {
    let on = true;
    const months = [...new Set([home.today, ...home.week].map((x) => x.date.slice(0, 7)))];
    Promise.all([call('team', {}), call('squad', { club: me }), o ? call('squad', { club: o }) : undefined, call('fixtures', { club: me }), call('season.past'), ...months.map((month) => call('calendar', { month }))] as const).then(async ([team, own, rows, mine, past, ...days]) => {
      const last = await Promise.all((mine as FixtureView[]).filter((f) => f.score).slice(-5).reverse().map(async (f) => ({ f, report: f.reported ? await call('report', { round: f.round }) : undefined })));
      if (!on) return;
      const data: Data = { team: team as TeamView, own: own as PlayerRow[], them: o && rows ? { club: o, rows: rows as PlayerRow[] } : undefined, last, days: new Map((days as DayView[][]).flat().map((x) => [x.date, x])), past: past as PastView[], mine: mine as FixtureView[], first: last.length ? [] : (mine as FixtureView[]).filter((f) => !f.score).slice(0, 5) };
      recent.set(home, data); setD(data);
    }).catch(fail);
    return () => { on = false; };
  }, [home, me, o]);
  return d;
}
export function ClubScreen({ home }: { home: Home }) {
  const app = useApp(), d = useData(home), [mail, setMail] = useState(false), n = home.next, me = home.manager.club, p = home.table.findIndex((r) => r.club === me), cut = home.table.some((r) => r.start), title1 = cut && p < LEAGUE.group, /* after the cut his own group only */ low = cut && !title1 ? LEAGUE.group : 0, high = title1 ? LEAGUE.group : home.table.length, from = Math.max(low, Math.min(high - 7, p - 3)), ask = home.handed ? undefined : app.asks?.find((a) => a.id === app.asking), near = n && n.date <= home.week.at(-1)!.date, looks = useMemo(() => lookBack(d?.past ?? [], me), [d?.past, me]), came = looks[0]?.list.length ? looks[0] : undefined, /* the hour of his match: the page looks at nothing else */ eve = beforeMatch(home) && !app.live && !app.passing;
  const title = !n ? 'Your squad' : home.kickoff && !home.watch ? 'Before kick-off' : n.date === home.date ? 'Before the match' : near ? `Before ${day(n.date, { weekday: 'long' })}` : `Before ${day(n.date, { day: 'numeric', month: 'long' })}`;
  return <>
    {eve ? <Round home={home} n={n!} /> : <Week home={home} days={d?.days} />}
    {n && home.problems.length > 0 && <p className="alarm"><b>Your team can’t play yet.</b> {home.problems.join('. ')}. <button className="link" onClick={() => go({ at: 'team' })}>Pick the team</button></p>}
    {ask ? <Visit ask={ask} home={home} /> : n && home.opponent ? <Hero home={home} next={n} d={d} /> : <TheEnd home={home} place={p + 1} />}
    {eve ? <LastLook home={home} n={n!} team={d?.team} own={d?.own ?? []} mine={d?.mine ?? []} /> : <div className={`three3 ${came ? 'four3' : ''} ${home.paper ? 'press3' : ''}`}>
      <Card title={title} side={<button className="link" onClick={() => setMail(true)}>Looking back</button>}>
        <Waiting home={home} />
        <button className="plain fit soft small num" onClick={() => go({ at: 'squad' })}>{home.squad.fit} fit{home.squad.tired > 0 && <>, <b className="warnc">{home.squad.tired} tired</b></>}, <b className={home.squad.out ? 'bad' : ''}>{home.squad.out} out</b></button>
      </Card>
      {came && <Card title="What came of it" side={<span className="row small"><span className="soft num">{result(came.report, me)}</span>{came.list.length > 3 && <button className="link" onClick={() => setMail(true)}>All {came.list.length}</button>}</span>}>
        <button className="plain came" title="See the match report" onClick={() => go({ at: 'report', round: came.report.round })}><CameList list={came.list.slice(0, 3)} /></button>
      </Card>}
      <Card title={cut ? `${ord(p + 1)}, ${title1 ? 'title' : 'lower'} group` : home.round ? `${ord(p + 1)} of ${home.table.length}` : `Division ${clubOf(me).division}`} side={<button className="link" onClick={() => go({ at: 'season', tab: 'table', division: clubOf(me).division as 1 | 2 })}>Full table</button>}>
        <table><tbody>{home.table.slice(from, from + 7).map((r, i) => <tr key={r.club} className={`${r.club === me ? 'me' : ''} ${Math.abs(from + i - Math.max(low + 2, Math.min(high - 3, p))) > 2 ? 'far' : ''}`}><td className="num soft">{r.place}</td><td><span className="wears"><Club id={r.club} size={20} />{r.wears && <Crown />}</span></td><td className="r"><Ovr v={r.ovr} title="The team" /></td><td className="r num" title="Points"><b>{r.points}</b></td></tr>)}</tbody></table>
        {home.round > 0 && <p className="sum soft">{standing(home.table, p, clubOf(me).division)}</p>}
      </Card>
      {home.paper ? <Paper home={home} /> : <Card title={d?.first.length ? 'First five' : 'Last five'} side={!!d?.last.length && <span className="soft small">Chances, us and them</span>}>
        {d?.first.length ? <ul className="five">{d.first.map((f) => { const at = f.home === me, other = clubOf(at ? f.away : f.home); return <li key={f.round}><button className="plain" title="See their club" data-club={other.id} onClick={() => go({ at: 'mine', club: other.id })}><Badge club={other} size={18} /><b>{other.name}</b><span className="soft small">{isCup(f.round) ? 'Cup' : at ? 'Home' : 'Away'}</span><span className="soft small num">{day(f.date, { day: 'numeric', month: 'short' })}</span><Ovr v={other.ovr} title="The team" /></button></li>; })}</ul> : <ul className={came ? 'five tight' : 'five'}>{d?.last.map(({ f, report }) => { const at = f.home === me, other = at ? f.away : f.home, s = report && (at ? report.stats : report.stats.toReversed()); return <li key={f.round}><button className="plain" disabled={!report} title={report && 'Match report'} onClick={() => go({ at: 'report', round: f.round })}><Badge club={clubOf(other)} size={18} /><b>{clubOf(other).name}</b><span className="soft small place">{isCup(f.round) ? 'Cup' : at ? 'Home' : 'Away'}</span><span className="soft small num">{s && `${s[0]!.xg.toFixed(1)} – ${s[1]!.xg.toFixed(1)}`}</span><Score f={f} of={me} /></button></li>; })}</ul>}
      </Card>}
    </div>}
    {mail && <Back home={home} looks={looks} shut={() => setMail(false)} />}
  </>;
}
/** The season is over: the champions lift the trophy, and what your own place brings */
function TheEnd({ home, place }: { home: Home; place: number }) {
  const app = useApp(), [parade, setParade] = useState(false), e = home.end!, me = home.manager.club, mine = clubOf(me), club = clubOf(e.champions), won = e.champions === me, boss = app.place?.lobby?.people.find((q) => q.club === e.champions)?.name, k = e.stake, c = e.captain, gone = k?.men.find((m) => m.id === k.chosen);
  return <section className="hero over finale" data-won={won || undefined} style={{ '--c': deepOf(club.colours) } as CSSProperties}>
    <span className="wm"><Badge club={club} size={300} /></span>
    <div className="say2"><h1>{won ? 'You are the champions!' : `${club.name} are the champions`}</h1>
      <p>{won ? club.name : boss ? `${boss}’s team` : 'They'} won Division 1 with {plural(e.points, 'point')}, {e.ahead ? `${e.ahead} more than anybody else` : 'on goal difference'}.{c && ` ${c.name} lifts the trophy, and the Crown stays with ${won ? 'you' : 'them'} into the next season.`}</p>
      <dl><div><dt>You</dt><dd>{ord(place)}{mine.division === 2 && ', Division 2'}</dd></div><div><dt>Prize money{e.paid ? '' : ', 1 June'}</dt><dd className="num">{cash(e.prize)}</dd></div>{e.cup !== undefined && <div><dt>Open Cup</dt><dd>{e.cup === me ? 'You' : clubOf(e.cup).name}</dd></div>}{e.euro !== undefined && <div><dt>Continental Cup</dt><dd>{e.euro === me ? 'You' : clubOf(e.euro).name}</dd></div>}<div><dt>Best of the rest</dt><dd>{e.rest === me ? 'You' : clubOf(e.rest).name}</dd></div>{e.scorer && <div><dt>Top scorer</dt><dd>{e.scorer.name}, <span className="num">{e.scorer.goals}</span></dd></div>}</dl>
      <p>{k ? <><b>Bottom two.</b> On 1 June a quarter of your transfer budget goes, {gone ? `and ${gone.name} is sold.` : 'and one of your best men.'}{!gone && !home.handed && <> <button className="link" onClick={() => set({ asking: `stake/${home.year}` })}>Choose who</button></>}</> : e.sold ? <><b>Bottom two.</b> {cash(e.sold.cut)} of your budget is gone, and {e.sold.name} went to {clubOf(e.sold.club).name} for {cash(e.sold.fee)}.</> : e.cup === me && mine.division === 1 && place > LEAGUE.clubs - LEAGUE.move ? <><b>Bottom two, but you won the Open Cup.</b> So nothing is taken from you, and nobody has to be sold.</> : fate(place - 1, mine.division)}{e.abroad?.includes(me) && <> <b>You play in the Continental Cup next season.</b></>}{home.turns && !home.handed && ` The next season is there on ${day(home.turns, { day: 'numeric', month: 'long' })}.`}</p>
      <div className="row">{(won || boss) && <button className="ready" onClick={() => setParade(true)}>Watch the bus parade</button>}<button className="ready" onClick={() => go({ at: 'season', tab: 'table' })}>See the final table</button>{e.awards && <button className="ready" onClick={() => void call('gala.open').catch(fail)}>Awards night</button>}</div></div>
    {parade && <ParadeShow club={club} shut={() => setParade(false)} />}
    {c && <div className="lifts" role="img" aria-label={`${c.name} with the trophy`}><Figure who={c} height={420} clothes={c.keeper ? club.kits.keeper : club.kits.home} number={c.number} keeper={c.keeper} captain award="cup" frame={{ top: 2, bottom: 0.92 }} /></div>}
  </section>;
}
/** What the final place means for next season */
const fate = (p: number, division: number): string => (division === 1 ? (p === 0 ? 'Next season everybody wants to beat you.' : p === LEAGUE.group ? 'You are the best of the rest, and get as much as 6th place.' : 'You stay in Division 1.') : p === 0 ? 'You are the champions of Division 2, and go up.' : p < 2 ? 'You go up to Division 1.' : 'You stay in Division 2.');
/** Where that leaves you, in words */
function standing(t: TableLine[], p: number, division: number): string {
  const mine = t[p]!.points, gap = (i: number) => Math.abs(t[i]!.points - mine), to = (i: number, ahead: boolean) => (gap(i) ? `${plural(gap(i), 'point')} ${ahead ? 'ahead of' : 'behind'} ${ord(i + 1)}` : `level on points with ${ord(i + 1)}`), say = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}.`, down = LEAGUE.clubs - LEAGUE.move, half = LEAGUE.group;
  const safety = p < down ? (gap(down) ? `${gap(down)} clear of the bottom two` : 'level with the bottom two') : gap(down - 1) ? `${gap(down - 1)} from safety` : 'level with safety';
  if (t.some((r) => r.start)) {
    if (p >= half) return say(`${p === half ? 'best of the lower group' : to(half, false)}${division === 1 ? `, ${safety}` : ''}`);
    const now = t[p]!.since!.played ? '' : ` You start with ${plural(t[p]!.start!, 'point')}.`;
    return `${say(division === 1 ? to(p ? 0 : 1, !p) : p < LEAGUE.move ? to(LEAGUE.move, true) : to(LEAGUE.move - 1, false))}${now || (division === 1 ? '' : ' The first two go up.')}`;
  }
  // until the cut: the leaders, and the place that divides the two groups
  return p < half ? `${say(p < 4 ? to(p ? 0 : 1, !p) : to(half, true))} The first ${half} go into the title group.` : say(`${to(half - 1, false)} and the title group${division === 1 ? `, ${safety}` : ''}`);
}
/** The next eight days: weather, matches, and results as they come in */
function Week({ home, days }: { home: Home; days?: Map<string, DayView> }) {
  const { arrived = [], passing } = useApp(), me = home.manager.club, now = passing?.date ?? home.date, of = clubOf(me).division;
  return <ol className="week" aria-label="The next eight days">{[home.today, ...home.week].map((d) => {
    const m = d.match, them = m && clubOf(m.home === me ? m.away : m.home), came = arrived.filter((f) => f.date === d.date && f.division === of && f.home !== me && f.away !== me), more = days?.get(d.date), marked = (more?.marked ?? []).filter((f) => !f.score);
    return <li key={d.date} className={`${d.date <= now ? 'past' : ''} ${d.date === now ? 'now' : ''} ${m ? 'match2' : ''}`}><div className="t">{day(d.date, { weekday: 'short', day: 'numeric' })}<WeatherIcon w={d.weather} size={20} /><span className="num soft">{d.weather.deg}°</span></div>
      <div className="what num">{m && them && <span>{m.score ? <><b>{m.score.join('–')}</b> </> : <b>{m.time} </b>}{m.ground || m.home === me ? 'v' : 'at'} {them.short}</span>}
        {marked.slice(0, 1).map((f) => <span key={f.home}>Watch <b>{clubOf(f.home).short} v {clubOf(f.away).short}</b></span>)}
        {came.slice(m || marked.length ? -1 : -2).map((f) => <span key={f.home} className="new">{clubOf(f.home).short} <b>{f.score!.join('–')}</b> {clubOf(f.away).short}</span>)}
        {!m && !marked.length && !came.length && !!more?.games && <button className="plain" title="See them in the calendar" onClick={() => go({ at: 'season', tab: 'calendar', month: d.date.slice(0, 7), day: d.date })}>{plural(more.games, 'match', 'matches')}</button>}</div></li>;
  })}</ol>;
}
/** Two clubs in nearly the same colour: the guests then get a darker one, so that you can tell the halves apart */
const alike = (a: [string, string], b: [string, string]) => { const [x, y] = [deepOf(a), deepOf(b)].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))) as [number[], number[]]; return Math.hypot(...x.map((v, i) => v - y[i]!)) < 60; };
const UNITS = [['Keeper', 1], ['Defence', 4], ['Midfield', 3], ['Attack', 3]] as const;
/** the strongest men who can play, as many of each unit as asked for */
export const strongest = (rows: readonly PlayerRow[], many: readonly number[]): PlayerRow[] => UNITS.flatMap(([unit], i) => rows.filter((r) => r.unit === unit && !r.out).sort((a, b) => lv(b) - lv(a)).slice(0, many[i]));
const strength = (rows: readonly PlayerRow[], unit: PlayerRow['unit'], many: number) => { const top = rows.filter((r) => r.unit === unit && !r.out).sort((a, b) => lv(b) - lv(a)).slice(0, many); return top.length ? top.reduce((s, r) => s + lv(r), 0) / top.length : 0; };
/** Unit against unit: their strongest men and his eleven */
export const Duel = ({ n, me, units, them }: { n: FixtureView; me: number; units?: TeamView['tonight']['units']; them?: readonly PlayerRow[] }) => <ul className="duel">{UNITS.map(([unit, many]) => { const ours = units?.[unit] ?? 0, theirs = strength(them ?? [], unit, many), [a, b] = n.home === me ? [ours, theirs] : [theirs, ours], ready = a > 0 && b > 0, side = (v: number, id: number) => <span className="lv1" style={{ color: deepOf(clubOf(id).colours) }}>{ready && <Ovr v={v} title={unit} />}</span>; return <li key={unit}><span className="r small">{ready && tierName(tierOf(a))}</span>{side(a, n.home)}<b>{unit}</b>{side(b, n.away)}<span className="small">{ready && tierName(tierOf(b))}</span></li>; })}</ul>;
function Hero({ home, next: n, d }: { home: Home; next: FixtureView; d?: Data }) {
  const me = home.manager.club, o = home.opponent!, ground = clubOf(n.ground ?? n.home), sky = (n.date === home.date ? home.today : home.week.find((x) => x.date === n.date))?.weather, them = d?.them?.club === o.club ? d.them.rows : undefined, t = d?.team.tonight;
  const best = t && t.players.slice(1).toSorted((a, b) => b.level - b.usual - (a.level - a.usual))[0], who = best && d!.own.find((r) => r.id === best.player);
  const side = (id: number, right: boolean) => {
    const c = clubOf(id), r = home.table.find((x) => x.club === id), mine = id === me, man = mine ? who : o.danger;
    return <div className={`half ${right ? 'right' : ''}`} style={{ '--c': right && alike(clubOf(n.home).colours, c.colours) ? `color-mix(in oklab, ${deepOf(c.colours)} 50%, #0f1218)` : deepOf(c.colours) } as CSSProperties}><span className="wm"><Badge club={c} size={280} /></span>{man && <Standing who={man} club={c} turn={right ? -0.3 : 0.3} warms={right ? 'away' : 'home'} keeper={mine && who?.position === 'GK'} number={mine ? who?.number : undefined} />}
      <div className="tx"><h2><button className="plain" data-club={id} onClick={() => go({ at: 'mine', club: id })}>{c.name}</button>{n.crown === id && <> <Crown size={24} /></>}</h2><p className="num"><Ovr v={r?.ovr ?? c.ovr} title="The team" /> {home.round && r ? `${ord(r.place)}, ${plural(r.points, 'point')}` : giantOf(id) ? giantOf(id)!.problem : !r ? `${ord(o.place)} in ${inLeague(c.division)}` : 'First match'}</p>{n.crown === id && <p className="stake">{mine ? 'You wear the Crown: they get 4 points for a win' : 'They wear the Crown: a win is worth 4 points'}</p>}
        {mine ? who && best && <Man id={who.id} club={id} top={best.level - best.usual >= 0.05 ? 'Most above his usual level' : 'Closest to his usual level'} name={who.name}>{tierName(tierOf(best.level))} level today{best.helps && `: ${best.helps.text}`}</Man>
          : o.danger && <Man id={o.danger.id} club={id} top="Watch out for" name={o.danger.name}>{o.danger.goals ? `${plural(o.danger.goals, 'goal')} in ${plural(o.danger.apps, 'match', 'matches')}` : 'Their biggest name'}</Man>}</div></div>;
  };
  return <section className="hero" aria-label="Your next match">
    {side(n.home, false)}
    <div className="mid"><h1>{day(n.date, { weekday: 'long', day: 'numeric', month: 'long' })}, {n.time}</h1><p className="where row">{n.ground ? 'At ' : n.home === me ? 'At home, ' : 'Away at '}{ground.ground}{sky && <><WeatherIcon w={sky} size={20} /> {SKY[sky.sky]}, {sky.deg}°</>}{n.tv && <span className="pill">Live on TV</span>}</p>
      {isCup(n.round) && <p className="small"><button className="link" onClick={() => go({ at: 'season', tab: isEuro(n.round) ? 'euro' : 'cup' })}>{roundName(n.round)}</button>. {isFinal(n.round) ? 'The winner takes the cup.' : 'The loser goes out.'}</p>}
      {home.pitch.length > 0 && <p className="small">{home.pitch.join(' ')}</p>}
      <Duel n={n} me={me} units={t?.units} them={them} />
      <p className="soft small basis">Their strongest men against your eleven</p>
      <p className="how">{clubOf(o.club).coach && <>Head coach <b>{clubOf(o.club).coach!.name}</b>. </>}{STYLE_NAME[o.style]} in a {o.shape}. {o.notes.join(' ')} <button className="link" onClick={() => go({ at: 'team', tab: 'them' })}>Opponent breakdown</button></p></div>
    {side(n.away, true)}
  </section>;
}
const Man = ({ id, club, top, name, children }: { id: number; club: number; top: string; name: string; children: ReactNode }) => <button className="plain man1" data-man={id} onClick={() => go({ at: 'squad', club, player: id })}><small>{top}</small><b>{name}</b><small>{children}</small></button>;
const Standing = ({ who, club, keeper, number, turn, warms }: { who: { id: number; look: PlayerRow['look']; age: number }; club: ClubView; keeper?: boolean; number?: number; turn: number; warms: 'home' | 'away' }) => <span className="fig" aria-hidden="true"><Figure who={who} height={400} clothes={keeper ? club.kits.keeper : club.kits.home} keeper={keeper} number={number} frame={{ top: 2.02, bottom: -0.07, turn }} warms={warms} /></span>;

/** The world after his match, until the next one is near */
function Paper({ home }: { home: Home }) {
  const me = home.manager.club, r = home.last!, w = home.paper!, us = clubOf(me), them = clubOf(r.home === me ? r.away : r.home), coach = them.coach;
  return <Card className="paper" title={<button className="plain" title="See the match report" onClick={() => go({ at: 'report', round: w.round })}>{w.headline}</button>} side={<span className="soft small num">{result(r, me)}</span>}>
    <p>{w.text}</p>
    <ul><li><Badge club={us} size={30} /><span><q>{w.fans}</q><span className="soft small">Your supporters</span></span></li>
      {w.says && coach && <li><Face who={coach} size={30} colours={them.colours} clothes="suit" /><span><q>{w.says}</q><span className="soft small">{coach.name}, <span data-club={them.id}>{them.name}</span></span></span></li>}</ul>
  </Card>;
}
const result = (r: Pick<PastView, 'home' | 'away' | 'score' | 'pens'>, me: number) => { const at = r.home === me; return `${(at ? r.score : r.score.toReversed()).join('–')}${r.pens ? ' pens' : ''} ${at ? 'v' : 'at'} ${clubOf(at ? r.away : r.home).short}`; };
/** What he changed, and the same thing counted in that match and in the one before */
const CameList = ({ list }: { list: readonly Came[] }) => <span className="came1">{list.map((c) => <span key={c.key}><b>{c.what}</b><span>{c.now.charAt(0).toUpperCase() + c.now.slice(1)}</span>{c.was && <span className="soft">Before: {c.was}</span>}</span>)}</span>;
/** His matches with what came of his changes, and what his people told him around them, the latest first */
function Back({ home, looks, shut }: { home: Home; looks: ReturnType<typeof lookBack>; shut: () => void }) {
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape') shut(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); });
  const me = home.manager.club, news = home.inbox.map((m) => ({ on: m.date ?? '', m })), games = looks.map((l) => ({ on: l.report.date, l })), all: { on: string; m?: MailView; l?: (typeof looks)[number] }[] = [...news, ...games].sort((a, b) => b.on.localeCompare(a.on));
  return <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) shut(); }}><section className="drawer" role="dialog" aria-modal="true" aria-label="Looking back"><div className="row sp"><h2>Looking back</h2><button autoFocus className="shut" aria-label="Close" onClick={shut}>×</button></div>
    <p className="soft small">What you changed before a match, beside the match before it. The numbers are for the whole match. They don’t say why it went that way.</p>
    {all.length ? all.map(({ m, l }) => m ? <Message key={`m${m.id}`} m={m} colours={clubOf(me).colours} /> : l && <button key={`r${l.report.round}`} className="plain gone1" title="See the match report" onClick={() => go({ at: 'report', round: l.report.round })}><span className="row sp"><b className="num">{result(l.report, me)}</b><span className="soft small">{day(l.report.date, { day: 'numeric', month: 'long' })}</span></span>
      {l.list.length > 0 ? <CameList list={l.list} /> : l.away && <span className="soft small">Your assistant picked the team.</span>}</button>) : <p className="soft">Nothing yet.</p>}</section></div>;
}
/** Results as they come in while time goes by */
export const Arrived = ({ results }: { results: readonly FixtureView[] }) => { const last = results.slice(-6).reverse(); return <div className="arrived" aria-live="polite"><b>Latest results</b>{last.map((f) => <span key={`${f.round}/${f.home}`} className="row"><span className="soft small num">{when(f, true)}</span><Club id={f.home} size={16} short /> <b className="num">{f.score![0]}–{f.score![1]}</b> <Club id={f.away} size={16} short /></span>)}</div>; };
const Message = ({ m, colours }: { m: MailView; colours: [string, string] }) => {
  return <button className={`plain msg ${m.read ? '' : 'new'}`} onClick={() => follow(m)}>{m.face && <Face who={{ id: 7000 + m.sender.length, ...m.face }} size={36} colours={colours} clothes={m.sender === 'Owner' ? 'suit' : 'tracksuit'} />}<span><b>{m.subject}</b><span className="small">{m.body}</span><span className="soft small">{m.sender}, {m.date ? day(m.date, { day: 'numeric', month: 'long', year: 'numeric' }) : m.round ? `after matchday ${m.round}` : 'before the season'}</span></span></button>;
};
export const ord = (n: number): string => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
export const sign = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
