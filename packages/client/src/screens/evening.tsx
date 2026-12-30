/** Around an evening of playing together: what you missed, what the evening brought, and the file for the next host */
import type { FixtureView, Home, Missed, Recap } from '@bl/server/protocol';
import { isCup, roundName } from '@bl/engine';
import { Badge, Card, Club, ending, Face, outcome, Ovr, seasonName } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, set, useApp, toTop } from '../state.ts';
import { ord } from './club.tsx';

const days = (from: number, to: number) => (from === to ? `Matchday ${from}` : `Matchdays ${from} to ${to}`), points = (n: number, from: number) => `${n} ${n === 1 ? 'point' : 'points'} from ${from} ${from === 1 ? 'match' : 'matches'}`;
const Move = ({ was, place }: { was?: number; place: number }) => <span className="move"><b>{ord(place)}</b>{was === undefined ? null : was === place ? <span className="soft small"> same as before</span> : <span className={place < was ? 'up' : 'down'}> {place < was ? '▲' : '▼'} from {ord(was)}</span>}</span>;
const letter = (f: FixtureView, me: number) => { return outcome(f, me); };
const league = (all: readonly FixtureView[]) => all.filter((f) => !isCup(f.round)).length;
/** One club's matches, its own goals first: against whom, how strong they are, and how it went */
const Results = ({ of, me, open }: { of: FixtureView[]; me: number; open?: boolean }) => <ul className="went">{of.filter((f) => f.score).map((f) => { const other = clubOf(f.home === me ? f.away : f.home), r = letter(f, me); return <li key={f.round}><i className="res" data-r={r}>{r}</i><b className="num" title="Their own goals first">{(f.home === me ? f.score! : f.score!.toReversed()).join('–')}</b><Badge club={other} size={20} /><span>{other.name}</span><Ovr v={other.ovr} title="The team" /><span className="soft small">{f.home === me ? 'home' : 'away'}{isCup(f.round) && `, ${roundName(f.round)}${ending(f) && `, ${ending(f)}`}`}</span>{open && f.reported && <button className="link" onClick={() => go({ at: 'report', round: f.round })}>Report</button>}</li>; })}</ul>;

/** The club screen of somebody who comes back, until he has seen it */
export function CatchUp({ home, missed: m }: { home: Home; missed: Missed }) {
  const me = home.manager.club, start = Math.max(0, Math.min(home.table.length - 7, m.place - 4)), on = () => { call('seen').then((h) => { set({ home: h }); toTop(); }).catch(fail); };
  return <div className="g two">
    <Card className="full" title="While you were away" side={<button className="go" onClick={on}>Go to your club</button>}><p className="big">{days(m.from, m.to)}. Your assistant picked the team. {points(m.points, league(m.results))}, and you are <Move was={m.was} place={m.place} />.</p></Card>
    <Card title="Your matches"><Results of={m.results} me={me} open /></Card>
    <Card title="Table" side={<button className="link" onClick={() => go({ at: 'season', tab: 'table' })}>Full table</button>}><table><thead><tr><th></th><th>Club</th><th className="r">Level</th><th className="r">P</th><th className="r">Pts</th></tr></thead><tbody>{home.table.slice(start, start + 7).map((r) => <tr key={r.club} className={r.club === me ? 'me' : ''}><td>{r.place}</td><td><Club id={r.club} /></td><td className="r"><Ovr v={r.ovr} title="The team" /></td><td className="r num">{r.played}</td><td className="r num"><b>{r.points}</b></td></tr>)}</tbody></table></Card>
    <Card title="Who can’t play">{m.out.length ? <ul className="went">{m.out.map((p) => <li key={p.id}><Face who={p} size={34} clothes={clubOf(me).kits.home} /><b>{p.name}</b><Ovr v={p.ovr} guess={p.guess} /><span className="soft small">{p.why}, {p.matches} more {p.matches === 1 ? 'match' : 'matches'}</span></li>)}</ul> : <p className="soft">Everybody is available.</p>}</Card>
    <Card title="Waiting for you"><ul className="dots"><li>{m.unread ? `${m.unread} unread ${m.unread === 1 ? 'message' : 'messages'}` : 'No new messages'}</li>{home.problems.map((x) => <li key={x} className="bad">{x}</li>)}</ul></Card>
  </div>;
}

/** The end of the evening, the same for everybody */
export function Evening({ recap: r }: { recap: Recap }) {
  const app = useApp(), gave = app.gave, played = r.to >= r.from && r.to > 0, name = (club: number) => r.people.find((p) => p.club === club)?.name, close = () => {
    // unless the league is open again already, he is back at the door
    const on = app.linked && app.place?.lobby?.started, { place } = app;
    set({ recap: undefined, gave: undefined, ...(on ? {} : { home: undefined, live: undefined, route: { at: 'menu' }, ...(place && !place.host ? { place: { host: false, stage: 'code' as const } } : {}) }) });
  };
  return <main className="g evening">
    <div className="row sp"><div><h1>{played || r.ended ? 'That was the evening' : 'See you at the next one'}</h1><p className="soft">{r.title}{played ? `. ${days(r.from, r.to)}` : ''}. The league is saved.</p></div><button className="go" onClick={close}>Close</button></div>
    {r.handed && <Card title={`${r.handed} hosts from now on`}>{gave ? <GiveFile file={gave} to={r.handed} /> : <p>The league moves to {r.handed}’s computer. Next time, type the address and the code from that screen. Your PIN stays the same.</p>}</Card>}
    {!played && !r.ended?.length && !r.handed && r.meetings.length === 0 && <Card title="Nothing to catch up on"><p className="big">No matches or league changes happened this time. Your league is saved, and you’ll pick up where you left off next time.</p>{r.people.length > 0 && <ul className="went">{r.people.map((p) => { const c = clubOf(p.club); return <li key={p.id}><Face who={{ id: p.id, look: p.look, age: 40, g: p.g }} size={34} clothes="suit" colours={c.colours} /><b>{p.name}</b><Badge club={c} size={20} /><span>{c.name}</span><Ovr v={c.ovr} title="The team" /></li>; })}</ul>}</Card>}
    {r.ended?.map((e) => <Card key={e.year} title={`The season ${seasonName(e.year)} ended`}><ul className="went">{e.places.map((p) => { const who = r.people.find((q) => q.id === p.id)!; return <li key={p.id}><Badge club={clubOf(who.club)} size={26} /><b>{who.name}</b><span>{ord(p.place)} in Division {p.division}{p.place === 1 && ', champion'}</span><span className="soft small">{p.now < p.division ? 'goes up' : p.now > p.division ? 'goes down' : `stays in Division ${p.now}`}</span></li>; })}</ul></Card>)}
    {played && <div className="g three">{r.people.map((p) => { const c = clubOf(p.club); return <Card key={p.id}>
      <div className="row"><Face who={{ id: p.id, look: p.look, age: 40, g: p.g }} size={54} clothes="suit" colours={c.colours} /><div><h2>{p.name}</h2><span className="row small"><Badge club={c} size={20} />{c.name}<Ovr v={c.ovr} title="The team" /></span></div></div>
      <p className="big"><Move was={p.was} place={p.place} /><br />{points(p.points, league(p.results))}</p><Results of={p.results} me={p.club} /></Card>; })}</div>}
    {r.meetings.length > 0 && <Card title="Between you"><ul className="went">{r.meetings.map((f) => <li key={`${f.round}/${f.home}`}><Badge club={clubOf(f.home)} size={26} /><b>{name(f.home)}</b><Ovr v={clubOf(f.home).ovr} title="The team" /><b className="num">{f.score?.join(' – ')}</b><Ovr v={clubOf(f.away).ovr} title="The team" /><b>{name(f.away)}</b><Badge club={clubOf(f.away)} size={26} /><span className="soft small">{roundName(f.round)}{ending(f) && `, ${ending(f)}`}</span></li>)}</ul></Card>}
  </main>;
}
export const GiveFile = ({ file, to }: { file: string; to: string }) => <>
  <ol className="steps"><li>Save the file, and get it to {to}: AirDrop, a USB stick or a shared folder.</li><li>{to} opens the game on that computer, goes to Online and chooses “Open a league file”.</li></ol>
  <p><a className="go" href={`/league/${encodeURIComponent(file)}`} download={file}>Save the file for {to}</a></p>
  <p className="soft small">The computer needs the full game, not only a browser. Your copy stays here to look at, and you can get the file again under Online.</p>
</>;
