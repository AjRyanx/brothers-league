import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Badge, hour, longDate, WeatherIcon } from './bits.tsx';
import { Arrived } from './screens/club.tsx';
import { backToMatch, begin, clubOf, get, go, kickoff, onward, passBy, quick, type Route, set, skipDays, useApp } from './state.ts';
import { Calendar } from './screens/calendar.tsx';
import { ClubScreen } from './screens/club.tsx';
import { Fixtures } from './screens/fixtures.tsx';
import { Menu } from './screens/menu.tsx';
import { CatchUp, Evening } from './screens/evening.tsx';
import { Guest } from './screens/online.tsx';
import { Muster } from './muster.tsx';
import { PlayingBar } from './playing.tsx';
import { Report } from './screens/report.tsx';
import { Squad } from './screens/squad.tsx';
import { Table } from './screens/table.tsx';
import { Team } from './screens/team.tsx';
import { MatchScreen } from './match/screen.tsx';

const NAV: [Route['at'], string][] = [['club', 'Club'], ['team', 'Team'], ['squad', 'Squad'], ['fixtures', 'Fixtures'], ['calendar', 'Calendar'], ['table', 'Table']];
function App() {
  const app = useApp(), { route, home } = app;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const a = get();
      if (!a.home || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input,select,textarea')) return;
      const n = NAV[Number(e.key) - 1];
      if (n && a.route.at !== 'match') go({ at: n[0] } as Route);
      if (e.key === 'p' && a.route.at !== 'match') void kickoff();
      if (e.key === ' ' && a.route.at !== 'match' && a.home.next && !a.home.kickoff && !a.place?.lobby) { e.preventDefault(); void onward(); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  if (!app.place) return <div className="menu">{!app.linked && <p className="waiting">The game is not answering. Trying again…</p>}</div>;
  if (app.recap) return <><Evening recap={app.recap} />{app.problem && <Problem text={app.problem} />}</>;
  if (!app.place.host && (route.at === 'menu' || !home)) return <><Guest place={app.place} />{app.problem && <Problem text={app.problem} />}</>;
  if (route.at === 'menu' || !home) return <><Menu />{app.problem && <Problem text={app.problem} />}</>;
  if (route.at === 'match' && app.live) return <><MatchScreen key={`${app.live.round}/${app.live.home}`} live={app.live} />{app.problem && <Problem text={app.problem} />}</>;
  const club = clubOf(home.manager.club), lobby = app.place.lobby;
  return <>
    <header>
      <Badge club={club} size={38} />
      <div className="who"><h1>{club.name}</h1><div className="sub row">{home.manager.name}. <span className="today num">{longDate((app.passing ?? home.today).date)}, {hour(app.passing?.clock ?? home.clock)}</span><WeatherIcon w={(app.passing ?? home.today).weather} size={20} /><b className="num">{(app.passing ?? home.today).weather.deg}°</b>{home.over ? 'Season over' : <span className="soft">Matchday {home.round + 1} of {home.rounds}</span>}</div></div>
      <nav aria-label="Screens">{NAV.map(([k, name], i) => <button key={k} aria-current={route.at === k ? 'page' : undefined} title={`Key ${i + 1}`} onClick={() => go({ at: k } as Route)}>{name}</button>)}</nav>
      <button className="bar2" title="Your save is kept" onClick={() => go({ at: 'menu' })}>{lobby ? 'Lobby' : 'Menu'}</button>
      {app.live ? <button className="ready" onClick={() => void backToMatch()}>Back to the match</button> : home.over || home.handed ? null : app.passing ? <button className="ready" title="Show all the results at once" onClick={skipDays}>Skip</button> : lobby ? null : home.kickoff && home.watch ? <><button className="bar2" disabled={app.working} title="Only the result, and on to what comes next" onClick={() => void passBy()}>Don’t watch</button><button className="ready" disabled={app.working} title="Key P. You marked it in the calendar." onClick={() => void kickoff()}>Watch {clubOf(home.watch.home).short} v {clubOf(home.watch.away).short}</button></> : !home.kickoff ? <button className="ready" disabled={app.working} title="Space. On to the next day with something in it: your next match." onClick={() => void onward()}>Continue</button> : <><button className="bar2" disabled={app.working} title="The result at once. Your assistant makes the substitutions." onClick={() => void quick()}>{app.working ? 'Playing…' : 'Quick result'}</button><button className="ready" disabled={app.working} title="Key P" onClick={() => void kickoff()}>Play match</button></>}
    </header>
    {app.passing && app.arrived?.length ? <Arrived results={app.arrived} /> : null}
    {!app.live && lobby && app.matches?.length ? <PlayingBar matches={app.matches} /> : null}
    {lobby?.started && <Muster lobby={lobby} me={app.place.me!} host={app.place.host} over={home.over} />}
    {home.handed && <div className="notice">{home.handed} hosts this league now. This copy is only to look at.</div>}
    {!app.linked && <div className="notice">Connection lost. Trying again…</div>}
    <main>{route.at === 'club' ? home.missed && !app.live ? <CatchUp home={home} missed={home.missed} /> : <ClubScreen home={home} /> : route.at === 'team' ? <Team /> : route.at === 'squad' ? <Squad key={route.club ?? 0} club={route.club ?? club.id} player={route.player} /> : route.at === 'fixtures' ? <Fixtures /> : route.at === 'calendar' ? <Calendar key={route.month ?? ''} month={route.month ?? home.date.slice(0, 7)} /> : route.at === 'table' ? <Table division={route.division ?? 1} /> : route.at === 'report' ? <Report key={route.round} round={route.round} /> : null}</main>
    {app.problem && <Problem text={app.problem} />}
  </>;
}
const Problem = ({ text }: { text: string }) => <div className="toast" role="alert"><span>{text}</span><button onClick={() => set({ problem: undefined })}>Close</button></div>;
begin();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
