import { useEffect, useState } from 'react';
import type { FixtureView, Home, MailView } from '@bl/server/protocol';
import { Badge, Card, Club, Face, Form, Ovr, STYLE_NAME, WeatherIcon, WeatherText, when } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, get, go, kickoff, set, useApp } from '../state.ts';

export function ClubScreen({ home }: { home: Home }) {
  const app = useApp(), n = home.next, me = home.manager.club, o = home.opponent, place = home.table.findIndex((r) => r.club === me), from = Math.max(0, Math.min(home.table.length - 7, place - 3));
  return <div className="g home">
    {n && o ? <Card className="wide" title={n.date === home.date ? `Matchday ${n.round}: today` : `Matchday ${n.round}`} side={<span className="soft row">{when(n)}, {n.home === me ? `at ${clubOf(me).ground}` : `away at ${clubOf(n.home).ground}`}{forecastFor(home, n.date) && <WeatherText w={forecastFor(home, n.date)!} />}</span>}>
      <div className="versus">{[n.home, n.away].map((id, i) => { const r = home.table.find((x) => x.club === id)!; return <div key={id} className={i ? 'right' : ''}><Badge club={clubOf(id)} size={62} /><div><h3>{clubOf(id).name}</h3><div className="row"><Ovr v={clubOf(id).ovr} title="Team overall" /><span>{home.round ? `${ord(r.place)}, ${r.points} ${r.points === 1 ? 'point' : 'points'}` : 'First match'}</span></div><Form of={r.form} /></div></div>; })}</div>
      <div className="scout">{o.danger && <button className="plain row" onClick={() => go({ at: 'squad', club: o.club, player: o.danger!.id })}><Face who={o.danger} size={44} clothes={clubOf(o.club).kits.home} /><span><b>{o.danger.name}</b> <Ovr v={o.danger.ovr} /><br /><span className="soft small">{o.danger.goals ? `${o.danger.goals} ${o.danger.goals === 1 ? 'goal' : 'goals'} in ${o.danger.apps} ${o.danger.apps === 1 ? 'match' : 'matches'}` : 'Their best player on paper'}</span></span></button>}
        <ul><li>They usually play {STYLE_NAME[o.style]!.toLowerCase()} in a {o.shape}.</li>{o.notes.map((x) => <li key={x}>{x}</li>)}</ul></div>
      {home.problems.length > 0 && <p className="bad"><b>Your team can’t play yet.</b> {home.problems.join('. ')}.</p>}
      <div className="row">{!app.place?.lobby && !home.handed && <button className="go" disabled={app.working} onClick={() => void kickoff()}>{home.watch ? `Watch ${clubOf(home.watch.home).short} v ${clubOf(home.watch.away).short} first` : 'Play match'}</button>}<button className="bt" onClick={() => go({ at: 'team' })}>Pick the team</button></div>
    </Card> : <Card className="wide" title="The season is over"><p className="big">You finished <b>{ord(place + 1)}</b> with {home.table[place]!.points} points.</p><p>This save stays here to look back on. The next season arrives with the family version.</p><button className="go" onClick={() => go({ at: 'table' })}>See the final table</button></Card>}
    <Card title="Table" side={<button className="link" onClick={() => go({ at: 'table' })}>Full table</button>}>
      <table><thead><tr><th></th><th>Club</th><th className="r">OVR</th><th className="r">P</th><th className="r">GD</th><th className="r">Pts</th></tr></thead><tbody>{home.table.slice(from, from + 7).map((r) => <tr key={r.club} className={r.club === me ? 'me' : ''}><td>{r.place}</td><td><Club id={r.club} /></td><td className="r"><Ovr v={r.ovr} title="Team overall" /></td><td className="r num">{r.played}</td><td className="r num">{sign(r.scored - r.conceded)}</td><td className="r num"><b>{r.points}</b></td></tr>)}</tbody></table>
    </Card>
    {n && <Weekend home={home} round={n.round} />}
    <Card title="The week ahead" className="wide weekc" side={<button className="link" onClick={() => go({ at: 'calendar' })}>Calendar</button>}><Week home={home} /></Card>
    <Card title="Messages" className="wide">{home.inbox.length ? <div className="mail">{home.inbox.slice(0, 6).map((m) => <Message key={m.id} m={m} colours={clubOf(me).colours} />)}</div> : <p className="soft">Nothing new.</p>}</Card>
    <div className="g stack"><Card title="Last match" side={home.last && <button className="link" onClick={() => go({ at: 'report', round: home.last!.round })}>Full report</button>}>{home.last ? <><div className="last"><Club id={home.last.home} short size={26} /><b className="score num">{home.last.score.join(' – ')}</b><Club id={home.last.away} short size={26} /></div>{home.last.notes.map((x) => <p key={x} className="small">{x}</p>)}</> : <p className="soft">You haven’t played yet.</p>}</Card>
    <Card title="Squad" side={<button className="link" onClick={() => go({ at: 'squad' })}>See everybody</button>}>
      <div className="tiles"><div><Ovr v={home.squad.ovr} big title="Overall of your strongest eleven, at their recent level" /><span>Team overall</span></div><div><b className="num up">{home.squad.fit}</b><span>Fit</span></div><div><b className="num warnc">{home.squad.tired}</b><span>Tired</span></div><div><b className="num down">{home.squad.out}</b><span>Out</span></div></div>
      <div className="row" style={{ marginTop: 12 }}><span className="soft">Form</span>{home.form.length ? <Form of={home.form} /> : <span className="soft">None yet</span>}</div>
    </Card></div>
  </div>;
}
/** Results as they come in while time goes by */
export const Arrived = ({ results }: { results: readonly FixtureView[] }) => { const last = results.slice(-6).reverse(); return <div className="arrived" aria-live="polite"><b>Latest results</b>{last.map((f) => <span key={`${f.round}/${f.home}`} className="row"><span className="soft small num">{when(f, true)}</span><Club id={f.home} size={16} short /> <b className="num">{f.score![0]}–{f.score![1]}</b> <Club id={f.away} size={16} short /></span>)}</div>; };
/** Every match of this weekend in your division, by kick-off: results that are in, and times that are to come */
function Weekend({ home, round }: { home: Home; round: number }) {
  const me = home.manager.club, division = clubOf(me).division as 1 | 2, [got, setAll] = useState<FixtureView[]>([]), { arrived } = useApp();
  useEffect(() => { let on = true; call('fixtures', { round, division }).then((f) => { if (on) setAll(f); }).catch(fail); return () => { on = false; }; }, [round, division, home.date, home.clock]);
  // while time goes by, the results that came in are shown before the screen is asked again
  const came = new Map((arrived ?? []).map((f) => [`${f.round}/${f.home}`, f])), all = got.map((f) => came.get(`${f.round}/${f.home}`) ?? f), slot = (f: FixtureView) => `${f.date} ${f.time}`, slots = [...new Set(all.map(slot))].sort(), fresh = new Set(came.keys());
  return <Card title="This weekend" side={<button className="link" onClick={() => go({ at: 'fixtures' })}>Fixtures</button>}>
    <div className="weekend">{slots.map((k) => <div key={k}><h3 className="lh small">{when(all.find((f) => slot(f) === k)!, true)}</h3>{all.filter((f) => slot(f) === k).map((f) => <div key={f.home} className={`wr${f.home === me || f.away === me ? ' mine' : ''}${fresh.has(`${f.round}/${f.home}`) ? ' fresh' : ''}`}><Club id={f.home} size={16} short /><b className="num">{f.score ? `${f.score[0]}–${f.score[1]}` : 'v'}</b><Club id={f.away} size={16} short /></div>)}</div>)}</div>
  </Card>;
}
/** what the forecast says for a day this week */
const forecastFor = (home: Home, date: string) => (date === home.date ? home.today : home.week.find((d) => d.date === date))?.weather;
const Week = ({ home }: { home: Home }) => <ol className="week">{[home.today, ...home.week].map((d, i) => <li key={d.date} className={d.match ? 'on' : ''}><b>{i ? new Date(`${d.date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }) : 'Today'}</b><span className="soft small num">{new Date(`${d.date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</span><WeatherIcon w={d.weather} size={30} /><span className="num">{d.weather.deg}°</span>{d.match ? <span className="small"><b>{d.match.time}</b> {d.match.home === home.manager.club ? 'v' : 'at'} {clubOf(d.match.home === home.manager.club ? d.match.away : d.match.home).short}</span> : <span className="small soft">–</span>}</li>)}</ol>;
const Message = ({ m, colours }: { m: MailView; colours: [string, string] }) => {
  const open = () => { if (!m.read) { void call('read', { id: m.id }); const h = get().home; if (h) set({ home: { ...h, inbox: h.inbox.map((x) => (x.id === m.id ? { ...x, read: true } : x)) } }); } if (m.link?.startsWith('player/')) go({ at: 'squad', player: Number(m.link.slice(7)) }); else if (m.link === 'team' || m.link === 'squad' || m.link === 'table') go({ at: m.link }); };
  return <button className={`plain msg ${m.read ? '' : 'new'}`} onClick={open}>{m.face && <Face who={{ id: 7000 + m.sender.length, ...m.face }} size={44} colours={colours} clothes={m.sender === 'Owner' ? 'suit' : 'tracksuit'} />}<span><b>{m.subject}</b><span className="small">{m.body}</span><span className="soft small">{m.sender}</span></span></button>;
};
export const ord = (n: number): string => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
export const sign = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
