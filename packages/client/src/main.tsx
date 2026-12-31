import { isCup, roundName } from '@bl/engine';
import { StrictMode, Suspense, lazy, useEffect, useDeferredValue, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import { Badge, day, Face, hour, seasonName, sitterOf } from './bits.tsx';
import { prepareFaces } from './faces.ts';
import { call } from './net.ts';
import { usePlayers } from './prefs.ts';
import { JOBS } from '@bl/engine';
import { Find } from './find.tsx';
import { Music, useQuiet } from './music.tsx';
import { Preferences } from './prefs-panel.tsx';
import { Peek } from './peek.tsx';
import { backToMatch, beforeMatch, begin, clubOf, get, go, kickoff, nextAsk, onward, passBy, quick, type Route, set, sendIn, skipDays, stepAsk, stopSim, submit, useApp } from './state.ts';
import { Muster, waitsFor } from './muster.tsx';
import { PlayingBar } from './playing.tsx';
import { menFiles, playersSetting } from './match/men-files.ts';


import { Back } from './screens/back.tsx';
import { Arrived, ClubScreen } from './screens/club.tsx';
import { Asks } from './screens/visits.tsx';
import { Menu } from './screens/menu.tsx';
import { Summer } from './screens/summer.tsx';
import { CatchUp, Evening } from './screens/evening.tsx';
import { Guest } from './screens/online.tsx';
import { Report } from './screens/report.tsx';
import { Squad } from './screens/squad.tsx';
import { Season } from './screens/season.tsx';
import { Staff, StaffProfiles } from './screens/staff.tsx';
import { AcademyScoutingStatus } from './screens/academy.tsx';
import { Mine } from './screens/mine.tsx';
import { Transfers } from './screens/transfers.tsx';
import { Team } from './screens/team.tsx';
import { PageError, warmPages } from './opening.tsx';

const MatchScreen = lazy(() => import('./match/screen.tsx').then((m) => ({ default: m.MatchScreen })));
const GalaShow = lazy(() => import('./match/gala.tsx').then((m) => ({ default: m.GalaShow })));
const MomentShow = lazy(() => import('./match/moment.tsx').then((m) => ({ default: m.MomentShow })));

const NAV: [Route['at'], string][] = [['club', 'Home'], ['team', 'Team'], ['squad', 'Squad'], ['scouting', 'Scouting'], ['transfers', 'Transfers'], ['season', 'Season'], ['mine', 'Club'], ['finances', 'Finances'], ['staff', 'Staff']];
function App() {
  useEffect(() => { const scale = Number(localStorage.getItem('bl.ui-scale') ?? 100); document.documentElement.style.setProperty('--ui-scale', String(Math.max(80, Math.min(100, scale)) / 100)); }, []);
  const app = useApp(), { route, home } = app, page = useMemo(() => ({ route, fresh: app.fresh }), [route, app.fresh]);
  const deferred = useDeferredValue(page);
  // A menu or a finished match has no content inside the league's main panel.
  const { route: screenRoute, fresh } = deferred.route.at === 'match' && !app.live ? page : deferred;
  const paused = !!(app.live || app.sim || app.passing || app.working || !app.linked || route.at === 'menu');
  useEffect(() => {
    if (!home || paused) return;
    const id = home.manager.club;
    return warmPages(id, clubOf(id).division === 2 ? 2 : 1);
  }, [home, paused]);
  useQuiet(route.at === 'match' && !!app.live);
  // the faces of your squad and staff are taken ahead, so that their pages have them
  const mine = home?.manager.club, players = usePlayers(), ahead = players === '3d' && !app.live;
  useEffect(() => {
    if (mine === undefined || !ahead) return;
    let on = true;
    const t = setTimeout(() => {
      Promise.all([call('squad', { club: mine }), call('staff')]).then(([squad, staff]) => {
        if (!on) return;
        const { kits, colours } = clubOf(mine);
        prepareFaces([
          ...squad.map((p) => sitterOf({ who: p, clothes: p.position === 'GK' ? kits.keeper : kits.home })),
          ...staff.people.map((p) => sitterOf({ who: { id: 7100 + JOBS.indexOf(p.job), look: p.look, age: p.age, g: p.g }, clothes: 'tracksuit', colours })),
        ]);
      }).catch(() => undefined);
    }, 1500);
    return () => { on = false; clearTimeout(t); };
  }, [mine, ahead, home?.date]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const a = get();
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && a.home && !a.recap && a.route.at !== 'menu' && a.route.at !== 'match') { e.preventDefault(); if (!document.querySelector('.veil')) set({ finding: true }); return; }
      if (!a.home || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input,select,textarea')) return;
      const n = NAV[Number(e.key) - 1];
      if (n && a.route.at !== 'match') go({ at: n[0] } as Route);
      if (e.key === 'p' && a.route.at !== 'match' && (a.home.handed || !stepAsk())) { if (beforeMatch(a.home) && !a.live) { if (a.route.at === 'club' || a.route.at === 'team') { if (!teamIn(a)) void sendIn(); } else go({ at: 'club' }); } else void kickoff(); }
      if (e.key === ' ' && a.route.at !== 'match' && !a.home.handed && !a.live && (nextAsk(a) || (a.asking && a.place?.lobby))) { e.preventDefault(); stepAsk(); }
      else if (e.key === ' ' && a.route.at !== 'match' && (a.home.next || a.home.over) && !a.home.handed && !a.home.kickoff && !a.place?.lobby) { e.preventDefault(); void onward(); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  if (!app.place) return <><Menu />{!app.linked && <Problem text="The game is not answering. Trying again…" />}</>;
  if (app.recap) return <><Evening recap={app.recap} />{app.problem && <Problem text={app.problem} />}</>;
  if (!app.place.host && (screenRoute.at === 'menu' || !home)) return <><Guest place={app.place} /><Music corner /><Preferences corner />{app.problem && <Problem text={app.problem} />}</>;
  if (screenRoute.at === 'menu' || !home) return <><Menu /><Music corner /><Preferences corner />{app.problem && <Problem text={app.problem} />}</>;
  if (screenRoute.at === 'match' && app.live) return <><MatchScreen key={`${app.live.round}/${app.live.home}`} live={app.live} />{app.problem && <Problem text={app.problem} />}</>;
  const club = clubOf(home.manager.club), lobby = app.place.lobby, now = app.passing ?? home.today, w = home.watch, n = home.next, who = home.handed ? [] : (app.asks ?? []).filter((q) => q.id !== app.asking && !app.left?.includes(q.id)), open = app.asks?.length ?? 0, lost = app.asks?.find((q) => q.loses)?.loses, on = (run: () => void) => () => { if (!stepAsk()) run(); }, end = (to?: string | false) => (lost ? `${lost} may leave` : open ? `${to ? `${to}, ` : ''}${open} left open` : to || undefined);
  // the hour of his match: from Home and from his team it is one step to the match, from elsewhere the way leads to Home
  const eve = beforeMatch(home) && !app.live, dressing = eve && (route.at === 'club' || route.at === 'team');
  return <div className="app" data-at={screenRoute.at === 'club' && (home.missed || home.summer) && !app.live ? 'catchup' : screenRoute.at} data-eve={eve || undefined}>
    {!app.live && !home.handed && !app.passing && !home.missed && !home.summer && <Asks home={home} />}
    <header>
      <button className="brand" title={home.manager.name} onClick={() => go({ at: 'club' })}><Badge club={club} size={34} /><span><b>{club.name}</b><small className="sub num">{lobby && `${home.manager.name}. `}<span role="link" tabIndex={0} className="today today-link" title="Open calendar" onClick={(e) => { e.stopPropagation(); go({ at: 'season', tab: 'calendar', month: now.date.slice(0, 7) }); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go({ at: 'season', tab: 'calendar', month: now.date.slice(0, 7) }); } }}>{day(now.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}, {hour(app.passing?.clock ?? home.clock)}</span>. {home.over ? 'Season over' : `Season ${seasonName(home.year)}, ${home.next && isCup(home.next.round) ? roundName(home.next.round) : `matchday ${home.round + 1} of ${home.rounds}`}`}</small></span></button>
      <nav aria-label="Screens"><button className="back" aria-label="Go back" title="To the page before" disabled={app.step <= app.root} onClick={() => history.back()}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5" /></svg></button>{NAV.map(([k, name], i) => <button key={k} aria-current={route.at === k || (k === 'season' && route.at === 'report') ? 'page' : undefined} title={`Key ${i + 1}`} onClick={() => go({ at: k } as Route)}>{name}{k === 'team' && app.unsaved && <i className="dot" title="You have changes to your team that are not saved" />}</button>)}</nav>
      <div className="act">
        {!home.over && !home.handed && !app.live && !lobby && !app.passing && home.kickoff ? w ? <button className="bar2" disabled={app.working} title="Only the result, and on to what comes next" onClick={() => void passBy()}>Don’t watch</button> : <button className="bar2" disabled={app.working} title="The result at once. Your assistant makes the substitutions." onClick={() => void submit(quick)}>{app.working ? 'Playing…' : 'Quick result'}</button> : null}
        <button className="bar2 seek" aria-label="Search" title={`Search for anything, ${/Mac/.test(navigator.platform) ? 'Cmd' : 'Ctrl'}+K`} onClick={() => set({ finding: true })}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.2" /><path d="m12.6 12.6 4.4 4.4" /></svg></button>
        <Music />
        <Preferences trigger={<span className="league-b-mark">B</span>} onMenu={() => set({ leaving: true })} />
        {app.live ? <Main name="Back to the match" run={() => void backToMatch()} /> : home.handed ? null : app.sim ? <Main name={app.sim.stopping ? 'Stopping…' : app.sim.holiday ? 'Come back now' : 'Stop'} more={`${app.sim.holiday ? 'on holiday until' : 'simulating to'} ${day(app.sim.to, { day: 'numeric', month: 'short' })}`} tip="Stops at the end of the day" off={app.sim.stopping} run={stopSim} /> : app.busy && !app.passing ? <button className="ready busy" disabled><b>{app.busy[0]}</b> <span>{app.busy[1]}</span><i aria-hidden="true" /></button> : app.passing ? <Main name="Skip" more="show all results" tip="Show all the results at once" run={skipDays} /> : lobby && beforeMatch(home) ? dressing ? teamIn(app) ? <Main name="Your team is in" more={waitsFor(lobby)} off run={() => undefined} /> : <Main name="Submit team" more={lobby.dressing!.ids.length > 1 ? waitsFor(lobby, app.place.me) || 'the last one' : 'and kick off'} off={app.working} tip="Key P. What you changed goes in too." run={() => void sendIn()} /> : <Main name="To the match" more={teamIn(app) ? 'your team is in' : 'submit your team'} tip="Key P" run={() => go({ at: 'club' })} /> : who.length ? <button className="ready asks" title={lobby ? 'Space' : 'Space. Your next match comes after them.'} disabled={app.working} onClick={() => stepAsk()}><span className="faces">{who.slice(0, 3).map((q) => q.who.face && <Face key={q.id} who={{ id: 7000 + q.who.role.length, ...q.who.face }} size={28} colours={clubOf(q.who.club ?? club.id).colours} clothes={q.who.club === undefined ? 'tracksuit' : 'suit'} />)}</span><span><b>{lobby ? 'Answer' : 'Continue'}</b> <span className="num">{app.asking ? `next: ${who[0]!.short}` : who.length === 1 ? '1 person is waiting' : `${who.length} questions wait`}</span></span></button> : lobby ? app.asking ? <Main name="Leave it open" more={lost ? `${lost} may leave` : undefined} run={() => stepAsk()} /> : null : home.over ? <Main name="Continue" more={end(home.hour ? `to ${home.hour}, tonight` : home.waiting ? 'to tomorrow’s answers' : home.window === undefined || home.window ? 'to the next season' : 'to the summer window')} off={app.working} tip="Space. The summer goes by." run={on(() => void onward())} /> : home.kickoff && w ? <Main name="Watch" more={end(`${clubOf(w.home).short} v ${clubOf(w.away).short}`)} off={app.working} tip="Key P. You marked it in the calendar." run={on(() => void kickoff())} /> : !home.kickoff ? <Main name="Continue" more={end(home.hour ? `to ${home.hour}, tonight` : home.waiting ? 'to tomorrow’s answers' : w ? `to ${clubOf(w.home).short} v ${clubOf(w.away).short}` : n && `to ${day(n.date, { weekday: 'short', day: 'numeric', month: 'short' })}, ${n.time}`)} off={app.working} tip="Space. On to the next match." run={on(() => void onward())} /> : dressing ? <Main name="Submit team" more={end('and kick off')} off={app.working} tip="Key P. What you changed goes in too." run={on(() => void sendIn())} /> : <Main name="To the match" more={end(n && (n.home === club.id ? `at ${club.ground}` : `at ${clubOf(n.home).name}`))} off={app.working} tip="Key P" run={on(() => go({ at: 'club' }))} />}
      </div>
    </header>
    {app.passing && app.arrived?.length && route.at !== 'club' ? <Arrived results={app.arrived} /> : null}
    {!app.live && lobby && app.matches?.length ? <PlayingBar matches={app.matches} /> : null}
    {lobby?.started && <Muster lobby={lobby} me={app.place.me!} host={app.place.host} over={home.over} />}
    {home.handed && <div className="notice">{home.handed} hosts this league now. This copy is only to look at.</div>}
    {!app.linked && <div className="notice">Connection lost. Trying again…</div>}
    <main key={fresh}><PageError key={screenRoute.at}>{screenRoute.at === 'club' ? home.back && !app.live && !app.sim ? <Back /> : home.missed && !app.live ? <CatchUp home={home} missed={home.missed} /> : home.summer && !app.live ? <Summer home={home} summer={home.summer} /> : <ClubScreen home={home} /> : screenRoute.at === 'team' ? <Team player={screenRoute.player} replace={screenRoute.replace} at={screenRoute.tab} /> : screenRoute.at === 'squad' ? <Squad key={screenRoute.club ?? 0} club={screenRoute.club ?? club.id} player={screenRoute.player} /> : screenRoute.at === 'transfers' ? <Transfers key={`${screenRoute.offer}/${screenRoute.keep}/${screenRoute.like}`} like={screenRoute.like} tab={screenRoute.tab} player={screenRoute.player} offer={screenRoute.offer} keep={screenRoute.keep} /> : screenRoute.at === 'scouting' ? <Transfers key={`scouting/${screenRoute.tab}/${screenRoute.like}`} scouting tab={screenRoute.tab === 'briefs' ? 'recruit' : screenRoute.tab} like={screenRoute.like} player={screenRoute.player} scoutingStaffContent={<><StaffProfiles /><AcademyScoutingStatus /></>} /> : screenRoute.at === 'season' ? <Season tab={screenRoute.tab} division={screenRoute.division} month={screenRoute.month} day={screenRoute.day} /> : screenRoute.at === 'mine' ? <Mine key={`${screenRoute.club ?? ''}/${screenRoute.tab ?? ''}`} tab={screenRoute.tab} club={screenRoute.club} /> : screenRoute.at === 'finances' ? <Mine key={`finances/${screenRoute.tab ?? 'now'}`} tab={screenRoute.tab === 'deals' ? 'sponsors' : 'money'} financeView={screenRoute.tab ?? 'now'} /> : screenRoute.at === 'staff' ? <Staff job={screenRoute.job} tab={screenRoute.tab} money={screenRoute.money} /> : screenRoute.at === 'report' ? <Report key={screenRoute.round} round={screenRoute.round} part={screenRoute.part} /> : null}</PageError></main>
    <Suspense fallback={null}>
    {app.gala && <GalaShow />}
    {app.moments?.[0] && !app.live && !app.passing && !app.sim && !home.back && <MomentShow key={`${app.moments[0].kind}${app.moments[0].id}`} moment={app.moments[0]} />}
    </Suspense>
    {app.finding && <Find home={home} />}
    {app.leaving && <div className="veil exit-confirm" onMouseDown={(e) => { if (e.target === e.currentTarget) set({ leaving: false }); }}><section role="dialog" aria-modal="true" aria-labelledby="exit-title"><h2 id="exit-title">Return to the main menu?</h2><p>Your league save is kept. You can come back to it from the menu.</p><div><button className="bar2" autoFocus onClick={() => set({ leaving: false })}>Stay in game</button><button className="ready" onClick={() => { set({ leaving: false }); go({ at: 'menu' }); }}>Exit to menu</button></div></section></div>}
    <Peek />
    {app.problem ? <Problem text={app.problem} /> : app.said ? <Said key={app.said.text} {...app.said} /> : null}
  </div>;
}
/** His team for this match is with the referee */
const teamIn = (a: ReturnType<typeof get>): boolean => !!a.place?.lobby?.dressing?.in.includes(a.place.me!);
/** The one button that moves the game on, and where it leads */
const Main = ({ name, more, tip, off, run }: { name: string; more?: string; tip?: string; off?: boolean; run: () => void }) => <button className="ready" title={tip} disabled={off} onClick={run}><b>{name}</b>{more && <> <span className="num">{more}</span></>}</button>;
function Said({ text, undo, does }: { text: string; undo?: () => void; does?: { name: string; run: () => void } }) {
  useEffect(() => { const t = setTimeout(() => set({ said: undefined }), 6000); return () => clearTimeout(t); }, []);
  return <div className="toast" role="status"><span>{text}</span>{undo && <button onClick={() => { set({ said: undefined }); undo(); }}>Undo</button>}{does && <button onClick={does.run}>{does.name}</button>}</div>;
}
const Problem = ({ text }: { text: string }) => <div className="toast" role="alert"><span>{text}</span><button onClick={() => set({ problem: undefined })}>Close</button></div>;
begin();
// ready long before the first kick-off. A match that finds them missing tries again.
if (playersSetting.get() === '3d') menFiles().catch(() => {});
createRoot(document.getElementById('root')!).render(<StrictMode><Suspense fallback={<div className="menu"><div className="menu-list"><h1>Brothers<br />League</h1></div></div>}><App /></Suspense></StrictMode>);
