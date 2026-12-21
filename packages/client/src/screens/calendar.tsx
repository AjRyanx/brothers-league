/** One month: your matches with their kick-off and forecast, and the weather of every day. Plan: Calendar and Weather (v1), section 3. */
import { useEffect, useRef, useState } from 'react';
import type { DayView, FixtureView } from '@bl/server/protocol';
import { Badge, Card, Club, longDate, Ovr, SKY, WeatherIcon } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, onward, useApp } from '../state.ts';

const next = (month: string, by: number) => { const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + by, 1)); return d.toISOString().slice(0, 7); };
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function Calendar({ month }: { month: string }) {
  const app = useApp(), home = app.home!, me = home.manager.club, [days, setDays] = useState<DayView[]>([]), today = home.date;
  useEffect(() => { let on = true; call('calendar', { month }).then((d) => { if (on) setDays(d); }).catch(fail); return () => { on = false; }; }, [month, today, home]);
  const name = new Date(`${month}-15T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }), blank = days.length ? (new Date(`${days[0]!.date}T12:00:00Z`).getUTCDay() + 6) % 7 : 0, nextMatch = home.next?.date, [open, setOpen] = useState<string>();
  // you can go straight to a day before your next match
  const reach = (d: string) => !app.place?.lobby && !home.handed && !app.live && !!nextMatch && d > today && d < nextMatch;
  return <Card className="full cal" title={name} side={<span className="row"><button className="bt" aria-label="Month before" onClick={() => go({ at: 'calendar', month: next(month, -1) })}>‹</button><button className="bt" onClick={() => go({ at: 'calendar', month: today.slice(0, 7) })}>Today</button><button className="bt" aria-label="Month after" onClick={() => go({ at: 'calendar', month: next(month, 1) })}>›</button></span>}>
    <div className="month">
      {WEEK.map((w) => <b key={w} className="wd">{w}</b>)}
      {Array.from({ length: blank }, (_, i) => <i key={`b${i}`} />)}
      {days.map((d) => {
        const m = d.match, at = m && m.home === me, other = m && clubOf(at ? m.away : m.home), past = d.date < today, played = m?.score, mine = played && (at ? played : played.toReversed()), r = mine ? (mine[0] > mine[1] ? 'W' : mine[0] < mine[1] ? 'L' : 'D') : undefined;
        return <div key={d.date} className={`day${d.date === today ? ' now' : ''}${past ? ' past' : ''}${m ? ' game' : ''}`} title={`${SKY[d.weather.sky]}, ${d.weather.deg}°${d.date > today ? ' (forecast)' : ''}`}>
          <span className="row sp"><b className="num">{Number(d.date.slice(8))}</b><span className="row wxs"><WeatherIcon w={d.weather} size={18} /><span className="num small">{d.weather.deg}°</span></span></span>
          {m && other && <button className="plain fx" onClick={() => (m.reported ? go({ at: 'report', round: m.round }) : go({ at: 'squad', club: other.id }))}><Badge club={other} size={22} /><span><b className="small">{other.short}</b> <span className="soft small">{at ? 'home' : 'away'}</span><br /><span className="small num">{mine ? <><i className="res" data-r={r}>{r}</i> {mine.join('–')}</> : m.time}</span></span></button>}
          {d.marked?.filter((f) => !f.score).map((f) => <span key={f.home} className="small watchm" title="Marked to watch"><b className="num">{f.time}</b> {clubOf(f.home).short} v {clubOf(f.away).short}</span>)}
          {!!d.games && <button className="link small" aria-expanded={open === d.date} onClick={() => setOpen(open === d.date ? undefined : d.date)}>{d.games} {m ? 'other ' : ''}{d.games === 1 ? 'match' : 'matches'}</button>}
          {reach(d.date) && <button className="link small go-to" disabled={app.working} onClick={() => void onward(d.date)}>Go to this day</button>}
        </div>;
      })}
    </div>
    {open && <DayMatches key={open} day={open} close={() => setOpen(undefined)} />}
    <p className="soft small">Days after today show the forecast. More than three days ahead it can still change.</p>
  </Card>;
}
/** Every match of one day. One between AI clubs can be marked: when its time comes it is shown live. */
function DayMatches({ day, close }: { day: string; close: () => void }) {
  const app = useApp(), home = app.home!, me = home.manager.club, [all, setAll] = useState<FixtureView[]>([]), box = useRef<HTMLElement>(null), ready = all.length > 0;
  useEffect(() => { if (ready) box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [ready]);
  useEffect(() => { let on = true; call('fixtures', { date: day }).then((f) => { if (on) setAll(f); }).catch(fail); return () => { on = false; }; }, [day, home]);
  const managed = new Set([me, ...(app.place?.lobby?.people ?? []).map((p) => p.club)]), own = all.find((f) => f.home === me || f.away === me), times = [...new Set(all.map((f) => f.time))].sort();
  const mark = (f: FixtureView) => { call('mark', { round: f.round, home: f.home, on: !f.marked }).then(() => setAll((x) => x.map((q) => (q === f ? { ...q, marked: !f.marked } : q)))).catch(fail); };
  return <section ref={box} className="daymatches" aria-label={`Matches on ${longDate(day)}`}>
    <div className="row sp"><h3>{longDate(day)}</h3><button className="bt" onClick={close}>Close</button></div>
    {!home.handed && all.some((f) => !f.score) && <p className="soft small">Mark a match with Watch, and time stops there to show it live.</p>}
    {times.map((t) => <div key={t}><h4 className="num">{t}</h4><ul>{all.filter((f) => f.time === t).map((f) => <li key={f.home}>
      <span className="h"><Ovr v={clubOf(f.home).ovr} title="Team overall" /><Club id={f.home} size={18} /></span><b className="num">{f.score ? f.score.join(' – ') : 'v'}</b><span><Club id={f.away} size={18} /><Ovr v={clubOf(f.away).ovr} title="Team overall" /></span>
      {f.score || home.handed || managed.has(f.home) || managed.has(f.away) ? <i /> : <button className="bt" aria-pressed={!!f.marked} disabled={!f.marked && own?.time === t} title={own?.time === t ? 'You play at that time yourself' : undefined} onClick={() => mark(f)}>{f.marked ? 'Watching' : 'Watch'}</button>}
    </li>)}</ul></div>)}
  </section>;
}
