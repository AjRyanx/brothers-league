/** The eight people who work for you: who they are, what they do, and what came of it; and the market where you find others. Nobody can say how good they are. Plan: Staff (v1), steps 1 and 2. */
import { type ReactNode, useEffect, useState } from 'react';
import { isTrainer, JOB_NAME, JOBS, RENOWN, type StaffJob, TASKS } from '@bl/engine';
import type { DoingView, FreeView, JobsPage, OtherView, PersonView, StaffPage } from '@bl/server/protocol';
import { Bars, Card, cash, Club, date, Diff, Face, Ovr, Pick, plural, STYLE_NAME } from '../bits.tsx';
import { useOpening } from '../opening.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, refresh, set, stay, useApp } from '../state.ts';
import { amount, exact, longDay, Money } from './deals.tsx';
import { habitOf, tipsOf, callsOf } from './record.tsx';
import { HAND, Jobs } from './jobs.tsx';
import { Training } from './training.tsx';

const DOES: Record<StaffJob, string> = {
  assistant: 'Asks you about the line-up, and picks the team when you are away.', attack: 'Teaches the attackers, and the midfielders together with the defending coach.', defence: 'Teaches the defenders, and the midfielders together with the attacking coach.', keepers: 'Teaches the goalkeepers.',
  physio: 'Gets men back after an injury, and tells you who is tired.', scout: 'Watches men of other clubs and says what they would be for you.', analyst: 'Reads the numbers of both divisions and says what a man would be for you.', youth: 'Trains everybody up to 21, and teaches the boys of your academy.',
  head: 'Runs your academy: judges the boys, brings you contracts, releases and call-ups, and lends out youngsters.',
};
/** What came of his work, in a sentence. `short` is for the card. */
export function recordOf(p: PersonView, d: Pick<StaffPage, 'since' | 'matches' | 'least' | 'step'>, short = false): string {
  const from = date(p.since);
  if (p.fits !== undefined) {
    const men = p.men ?? [], up = men.filter((m) => m.change! >= d.step).length, down = men.filter((m) => m.change! <= -d.step).length;
    if (p.early) return short ? 'Too early to say' : `Too early to say. After ${plural(d.least, 'match', 'matches')} you see what became of his men.`.replace('his', p.g === 'f' ? 'her' : 'his');
    return short ? `${up} of ${plural(men.length, 'man', 'men')} gained, ${down} fell back` : `Since ${from} ${up} of ${plural(men.length, 'man', 'men')} gained on the rest of the league and ${down} fell back.`;
  }
  if (p.picked) { const n = p.picked.reduce((a, b) => a + b, 0), [w, e, l] = p.picked; return !n ? (short ? 'You have picked every team' : `Since ${from} you have picked the team for every match yourself.`) : short ? `Picked ${plural(n, 'team')}: ${w} won, ${e} drawn, ${l} lost` : `Since ${from} ${p.g === 'f' ? 'she' : 'he'} has picked the team ${n === 1 ? 'once' : `${n} times`}: ${w} won, ${e} drawn, ${l} lost.`; }
  if (p.hurt) { const [n, out, usual] = p.hurt, each = n ? Math.round((out / n) * 10) / 10 : 0, mean = n ? Math.round((usual / n) * 10) / 10 : 0; return !n ? (short ? 'Nobody hurt so far' : `Nobody has been hurt since ${from}.`) : short ? n === 1 ? `1 man hurt, for ${plural(each, 'match', 'matches')}` : `${n} men hurt, ${plural(each, 'match', 'matches')} each` : `Since ${from} ${n === 1 ? 'one man was' : `${n} men were`} hurt, for ${plural(each, 'match', 'matches')}${n > 1 ? ' on average' : ''}. ${mean === each ? 'That is what is usual.' : `Usually it is ${mean}.`}`; }
  if (p.said) {
    // men who play for others count too; only those who joined you are listed one by one
    const { n, right } = p.judged ?? { n: p.said.length, right: p.said.filter((c) => Math.abs(c.said - c.found) <= 0.5).length }, who = p.g === 'f' ? 'She' : 'He', habit = habitOf(p.judged, who);
    if (n >= p.sayings!) return short ? `Right about ${right} of ${n}` : `Right about ${right} of ${n} men, also of those you did not buy. ${callsOf(p.judged)}${habit ? ` ${habit}` : ''}${p.judged?.tips ? ` ${tipsOf(p.judged)}` : ''}${p.said.length ? ` These joined you: what ${who.toLowerCase()} said, and then what the man is.` : ''}`;
    const more = p.sayings! - n; if (!short) return `Too early to say. After ${n ? `${more} more` : `${more}`} men you see how often ${who.toLowerCase()} was right about them.`;
  }
  if (p.follows !== undefined) return p.follows ? `Follows ${plural(p.follows, 'man', 'men')} for you${short ? '' : '.'}` : short ? 'Follows nobody at the moment' : 'Follows nobody at the moment. You choose under Transfers, Recruitment.';
  if (p.academy) { const { boys, up } = p.academy; return `${plural(boys, 'boy')} in the academy, ${up} moved up${short ? '' : ' since this work began.'}`; }
  if (p.job === 'youth') { const men = p.men ?? [], played = men.filter((m) => m.apps).length; return `${men.length ? plural(men.length, 'youngster') : 'No youngsters'}${men.length ? `, ${played} played` : ''}${short ? '' : men.length ? ' this season.' : ' in your squad.'}`; }
  return short ? 'Has a draft for every role' : 'Has a draft of what to look for in every role. You find them under Transfers, Recruitment.';
}
const fit = (p: Pick<PersonView, 'style' | 'fits'>, style: string): string => { const now = STYLE_NAME[style]!.toLowerCase(); return p.fits === 1 ? 'You play it, so the men learn more.' : p.fits === -1 ? `You play ${now}, the opposite, so the men learn less.` : `You play ${now}. That neither helps nor hurts.`; };
/** Why he asks for more or less than such people earn */
type Asking = Pick<FreeView, 'pulls' | 'friend' | 'g'>;
const PULL: Record<FreeView['pulls'][number], (p: Asking) => string> = { style: () => 'you play the football he believes in', against: () => 'you play the opposite of his football', high: () => 'you are near the top of the table', low: () => 'you are near the bottom', friend: (p) => `he knows ${p.friend} from before` };
const her = (t: string, g: 'm' | 'f'): string => (g === 'f' ? t.replace(/\bhe\b/g, 'she').replace(/\bHe\b/g, 'She').replace(/\bhis\b/g, 'her').replace(/\bhim\b/g, 'her') : t);
const LESS: readonly string[] = ['style', 'high', 'friend'];
const why = (p: Asking): string => { const say = (list: FreeView['pulls']) => list.map((k) => her(PULL[k](p), p.g)).join(' and '), less = p.pulls.filter((k) => LESS.includes(k)), more = p.pulls.filter((k) => !LESS.includes(k)); return her([less.length ? `He asks for less, because ${say(less)}.` : '', more.length ? `He ${less.length ? 'also wants something extra' : 'asks for more'}, because ${say(more)}.` : ''].filter(Boolean).join(' '), p.g); };
const Years = ({ value, put, name = 'Years' }: { value: number; put: (n: number) => void; name?: string }) => <div className="line1"><span>{name}</span><Pick label={name} value={value} options={[[1, '1'], [2, '2'], [3, '3']]} onChange={put} /></div>;
/** Wage and years for somebody new, or for the one who is there. He answers the next morning. */
function Terms({ job, person, from, asks, most, open, years: many, done }: { job: StaffJob; person?: number; /** the club he works for */ from?: number; asks: readonly [number, number, number]; most: number; open?: StaffPage['offers'][number] | undefined; years: string; done: (d: StaffPage) => void }) {
  const [years, setYears] = useState(2), [wage, setWage] = useState(exact(asks[1])), [busy, setBusy] = useState(false), handed = !!useApp().home!.handed, ask = asks[years - 1]!, w = amount(wage), over = w !== undefined && w > most;
  const act = async (run: () => Promise<StaffPage>) => { setBusy(true); try { done(await run()); await refresh(); } catch (e) { fail(e); } finally { setBusy(false); } };
  if (handed) return null;
  if (open) return <><p className="note1">You offered <b>{cash(open.wage)}</b> a year until {date(open.ends, true)}. {open.from !== undefined ? <>{clubOf(open.from).name} can keep {open.name} until {longDay(open.until!)}. Then you hear the answer.</> : 'The answer comes tomorrow morning.'}</p><button className="bt" disabled={busy} onClick={() => void act(() => call('staff.back', { job }))}>Take the offer back</button></>;
  return <form className="terms9" onSubmit={(e) => { e.preventDefault(); if (w !== undefined && !over && !busy) void act(() => call('staff.offer', { ...(person !== undefined && { person }), ...(from !== undefined && { from }), job, wage: w, years })); }}>
    <Years name={many} value={years} put={(n) => { if (w === ask) setWage(exact(asks[n - 1]!)); setYears(n); }} />
    <Money name="Wage a year" value={wage} put={setWage} same={w === ask} ask={ask} says={`Asks for ${cash(ask)}`} />
    <div className="row"><button className="go" disabled={busy || w === undefined || over}>Offer {w === undefined ? '' : cash(w)}</button><span className={`small ${over ? 'down' : 'soft'}`}>{most ? `Your budget allows ${cash(most)} for this post.` : 'Your budget allows nobody for this post now.'}</span></div>
  </form>;
}
const Past = ({ p }: { p: Pick<PersonView, 'past'> }) => <dd>{p.past.map((c, i) => <span key={i} className="row"><Club id={c.club} />{' '}<span className="soft small num past-years">{plural(c.years, 'year')}{i ? ' before that' : ''}</span></span>)}</dd>;
const says = (m: StaffPage['moves'][number]): string => { const club = clubOf(m.club).name, job = JOB_NAME[m.job].toLowerCase(), was = m.from === undefined ? '' : clubOf(m.from).name; return m.what === 'taken' ? `${club} took ${m.name}, ${job}, from ${was}` : m.what === 'head' ? `${m.name} is head coach of ${club}${was ? `, and was assistant coach of ${was}` : ''}` : `${club} ${{ hired: 'hired', sacked: 'let go of', left: 'lost' }[m.what]} ${m.name}, ${job}`; };
const shortName = (n: string): string => n.slice(n.indexOf(' ') + 1);
let last: StaffJob = 'assistant', from: StaffJob | 'all' = 'all', where: 'free' | 'club' = 'free';
export function Staff({ job, tab = 'people', money }: { job?: StaffJob; tab?: 'people' | 'jobs' | 'market' | 'training'; money?: boolean }) {
  const home = useApp().home!, club = clubOf(home.manager.club), [d, setD] = useState<StaffPage>(useOpening(() => [call('staff')])[0]), [open, setOpen] = useState<StaffJob>(job ?? last), [sure, setSure] = useState(false), [signs, setSigns] = useState(false), [post, setPost] = useState<StaffJob | 'all'>(tab === 'market' && job ? job : from), [pick, setPick] = useState<number>(), [at, setAt] = useState(where), [busy, setBusy] = useState(false), [work, setWork] = useState<JobsPage>();
  useEffect(() => { let on = true; if (tab === 'people') call('jobs').then((x) => { if (on) setWork(x); }).catch(fail); return () => { on = false; }; }, [home, tab]);
  useEffect(() => { let on = true; call('staff').then((x) => { if (on) setD(x); }).catch(fail); return () => { on = false; }; }, [home]);
  useEffect(() => { if (job) { setOpen(job); if (tab === 'market') setPost(job); } }, [job, tab]);
  useEffect(() => { if (tab === 'training' || tab === 'jobs') return; last = open; from = post; setSure(false); setSigns(false); stay({ at: 'staff', job: tab === 'market' && post !== 'all' ? post : open, ...(tab === 'market' && { tab }) }); }, [open, post, tab]);
  const face = (p: Pick<PersonView, 'job' | 'look' | 'age' | 'g'>, size: number, id = 7100 + JOBS.indexOf(p.job)) => <Face who={{ id, look: p.look, age: p.age, g: p.g }} size={size} clothes="tracksuit" colours={club.colours} />, p = d.people.find((q) => q.job === open), gap = d.empty.find((q) => q.job === open);
  const tabs = <Pick label="Staff" value={tab} options={[['people', 'My people'], ['jobs', 'Jobs'], ['training', 'Training'], ['market', 'Market']]} onChange={(t) => go(t === 'people' ? { at: 'staff', job: open } : { at: 'staff', tab: t })} />, find = (j: StaffJob) => go({ at: 'staff', tab: 'market', job: j });
  const purse = <span className="soft num">Budget {cash(d.money.budget)} a year. Wages {cash(d.money.wages)}. {d.money.until < 0 ? <span className="down">{cash(-d.money.until)} too little until June</span> : <>Left over in June: <b>{cash(d.money.until)}</b></>} {!home.handed && <button type="button" className="link" onClick={() => go({ at: 'mine', tab: 'money' })}>Allocate</button>}</span>;
  if (tab === 'jobs') return <Jobs tabs={tabs} money={money} />;
  if (tab === 'training') return <Training staff={d} tabs={tabs} job={job && isTrainer(job) ? job : undefined} />;
  if (tab === 'market' && at === 'club') return <Taking d={d} tabs={tabs} purse={purse} post={post === 'all' ? 'assistant' : post} setPost={setPost} side={<Side at={at} put={(v) => { where = v; setAt(v); }} />} face={face} setD={setD} />;
  if (tab === 'market') {
    const rows = d.free.filter((q) => post === 'all' || q.job === post), q = rows.find((r) => r.id === pick) ?? rows.find((r) => d.offers.some((o) => o.person === r.id)) ?? rows[0], has = q && d.people.find((r) => r.job === q.job), offer = q && d.offers.find((o) => o.person === q.id);
    return <div className="staff">
      <Card title="Your staff" side={tabs}>
        <div className="row sp bar9"><span className="row"><Side at={at} put={(v) => { where = v; setAt(v); }} /><select aria-label="Post" value={post} onChange={(e) => setPost(e.target.value as StaffJob | 'all')}><option value="all">Every post</option>{JOBS.map((j) => <option key={j} value={j}>{JOB_NAME[j]}</option>)}</select></span>{purse}</div>
        <div className="free9"><table className="players"><thead><tr><th /><th>Without a club</th><th>Post</th><th>Reputation</th><th>Believes in</th><th className="r" title="In a year, for two years">Asks for</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id} className={`pick ${r === q ? 'on' : ''}`} onClick={() => setPick(r.id)}><td>{face(r, 28, 7200 + r.id)}</td><td><button className="link name" onClick={() => setPick(r.id)}>{r.name}</button> {d.offers.some((o) => o.person === r.id) && <span className="pill">Your offer</span>}</td><td>{JOB_NAME[r.job]}</td><td>{RENOWN[r.renown - 1]}</td><td>{r.style ? <span className={r.fits === 1 ? 'up' : r.fits === -1 ? 'down' : ''}>{STYLE_NAME[r.style]}</span> : <span className="soft">–</span>}</td><td className={`r num ${r.asks[1] > d.most[r.job] ? 'soft' : ''}`} title={r.asks[1] > d.most[r.job] ? 'More than your staff budget allows' : undefined}>{cash(r.asks[1])}</td></tr>)}</tbody></table></div>
        {d.moves.length > 0 && <p className="soft small moves9">{d.moves.slice(0, 3).map((m, i) => <span key={i}>{longDay(m.date)}: {says(m)}. </span>)}</p>}
      </Card>
      {q && <Card className="one9">
        <div className="top9">{face(q, 84, 7200 + q.id)}<div><span className="soft">{JOB_NAME[q.job]}, no club</span><h2>{q.name}</h2><span className="soft small">{q.age} years, {q.nationality}</span></div></div>
        <dl className="facts9"><dt>Before</dt><Past p={q} /><dt>Reputation</dt><dd>{RENOWN[q.renown - 1]}</dd>{q.style && <><dt>Believes in</dt><dd>{STYLE_NAME[q.style]} <span className="soft small">{fit(q, d.style)}</span></dd></>}</dl>
        {q.was ? <p>{her('He worked for you before and won’t come back.', q.g)}</p> : <>
          {q.pulls.length > 0 && <p className="small">{why(q)}</p>}{q.firm && <p className="small">{her('He said no to you once. Now he takes no less than he asks for.', q.g)}</p>}
          <Terms key={q.id} job={q.job} person={q.id} asks={q.asks} most={d.most[q.job]} open={offer} years="Years" done={setD} />
          <p className="soft small">{has ? <>{her('If he', q.g)} says yes, {has.name} leaves with {cash(has.off)} from your staff budget.</> : <>Nobody has this post now.</>}</p></>}
      </Card>}
    </div>;
  }
  const his = p && work ? [...work.jobs, ...work.money.jobs.map((j) => ({ ...j, who: [j.who] }))].filter((j) => j.who.includes(p.name)) : [];
  const sack = async () => { setBusy(true); try { const r = await call('staff.sack', { job: open }); set({ said: { text: r.text } }); setD(await call('staff')); setSure(false); await refresh(); } catch (e) { fail(e); } finally { setBusy(false); } };
  return <div className="staff">
    <Card title="Your staff" side={tabs}>
      <div className="row sp bar9">{purse}</div>
      <div className="people9">{JOBS.map((j) => { const q = d.people.find((r) => r.job === j), e = d.empty.find((r) => r.job === j), o = d.offers.find((r) => r.job === j); return <button key={j} aria-pressed={j === open} onClick={() => setOpen(j)}><span className="in9">{q ? face(q, 84) : <span className="none9" aria-hidden="true" />}<span className="tx9"><span className="soft small">{JOB_NAME[j]}</span><b>{q?.name ?? 'Nobody'}</b><span className="small">{o ? `Waiting for ${o.name}` : q ? recordOf(q, d, true) : `${e!.by} covers it`}</span>{q && <Tally p={q} step={d.step} />}</span>{q?.again && <span className="pill">Contract ends {date(q.ends)}</span>}{q?.now && <Busy w={q.now} own={club.id} />}</span></button>; })}</div>
    </Card>
    {p ? <Card className="one9">
      <div className="top9">{face(p, 84)}<div><span className="soft">{JOB_NAME[p.job]}</span><h2>{p.name}</h2><span className="soft small">{p.age} years, {p.nationality}</span></div></div>
      {!signs && <p>{DOES[p.job]}{p.feels && <> <b>{p.feels}</b></>}</p>}
      {p.attrs && <div className="attrs one">{p.attrs.map(([name, v]) => <div key={name} className="attr"><span>{name}</span><b className="num" data-tier={v >= 80 ? 4 : v >= 70 ? 3 : v >= 55 ? 2 : 1}>{v}</b></div>)}</div>}
      <dl className="facts9"><dt>Before</dt><Past p={p} /><dt>Reputation</dt><dd>{RENOWN[p.renown - 1]}</dd>
        <dt>Contract</dt><dd className="num">{cash(p.wage)} a year, until {date(p.ends, true)}</dd>
        {p.style && <><dt>Believes in</dt><dd>{STYLE_NAME[p.style]} <span className="soft small">{fit(p, d.style)}</span></dd></>}
      </dl>
      {p.now && !signs && <section className="busy9"><div className="row sp"><h3>{p.now.works ? `Works on ${p.now.works.toLowerCase()}` : p.now.title}</h3>{!home.handed && <button className="link small" onClick={WHERE[p.job][1]}>{WHERE[p.job][0]}</button>}</div>
        {p.now.works && p.now.men.length > 0 && <p className="soft small">{p.now.title}</p>}
        {p.now.men.length ? <ul>{p.now.men.map((m) => <li key={m.id}><button className="plain" data-man={m.id} onClick={() => go({ at: 'squad', player: m.id })}><Sitter9 m={m} size={52} own={club.id} /><b>{shortName(m.name)}</b><span className="soft small">{m.note}</span></button></li>)}</ul> : <p className="soft small">{p.now.none}.</p>}
        {p.now.more > 0 && <p className="soft small">And {p.now.more} more.</p>}</section>}
      {!signs && his.length > 0 && <section className="does9"><div className="row sp"><h3>Jobs</h3>{!home.handed && <button className="link small" onClick={() => go({ at: 'staff', tab: 'jobs' })}>Change jobs</button>}</div><ul>{his.map((j) => <li key={j.job}><span>{TASKS[j.job].name}</span><span className="soft small">{HAND[j.hand][0]}</span></li>)}</ul></section>}
      {p.again && signs ? <><h3>New contract</h3><Terms key={`again/${p.job}/${p.ends}`} job={p.job} asks={p.again.asks} most={p.again.most} open={d.offers.find((o) => o.job === p.job && o.person === undefined && o.from === undefined)} years="More years" done={setD} /></> : <><h3>With you</h3><p>{recordOf(p, d)}</p>
      {!!p.men?.length && <ul className="men9">{p.men.map((m) => <li key={m.id}><b className="small">{m.position}</b><button className="link name" data-man={m.id} onClick={() => go({ at: 'squad', player: m.id })}>{m.name}</button>{m.ovr !== undefined ? <Ovr v={m.ovr} /> : <span className="soft small">new</span>}<span className="small num">{m.change !== undefined ? p.early ? null : Math.abs(m.change) < d.step ? <span className="soft">same</span> : <Diff v={m.change} /> : m.apps ? plural(m.apps, 'match', 'matches') : <span className="soft">not yet</span>}</span></li>)}</ul>}
      {!!p.said?.length && <ul className="men9 said9">{p.said.map((c) => <li key={c.id}><b className="small">{c.position}</b><button className="link name" data-man={c.id} onClick={() => go({ at: 'squad', player: c.id })}>{c.name}</button><Bars t={c.said} guess /><span><Bars t={c.found} /></span></li>)}</ul>}</>}
      {!home.handed && <div className="row end9">{p.again && <button className="bt" aria-pressed={signs} onClick={() => setSigns(!signs)}>{signs ? 'His record'.replace('His', p.g === 'f' ? 'Her' : 'His') : 'New contract'}</button>}<button className="bt" onClick={() => find(p.job)}>Find somebody else</button><button className="bt" disabled={busy} onClick={() => { if (sure) void sack(); else setSure(true); }}>{sure ? `Yes, ${p.name} goes for good` : `Let ${p.g === 'f' ? 'her' : 'him'} go for ${cash(p.off)}`}</button></div>}
    </Card> : gap && <Card className="one9" title={JOB_NAME[open]}><p>{DOES[open]}</p><p>Nobody has this post. {gap.by} covers it, but not as well as somebody who knows the work.</p><div className="row end9"><button className="go" onClick={() => find(open)}>Find somebody</button></div></Card>}
  </div>;
}

/** Read-only Scout and Analyst profiles for the Scouting screen. Staff remains the place for all staff actions. */
export function StaffProfiles() {
  const home = useApp().home!, club = clubOf(home.manager.club), [d, setD] = useState<StaffPage>(useOpening(() => [call('staff')])[0]);
  useEffect(() => { let on = true; call('staff').then((x) => { if (on) setD(x); }).catch(fail); return () => { on = false; }; }, [home]);
  const people = d.people.filter((p) => p.job === 'scout' || p.job === 'analyst');
  const face = (p: PersonView) => <Face who={{ id: 7100 + JOBS.indexOf(p.job), look: p.look, age: p.age, g: p.g }} size={52} clothes="tracksuit" colours={club.colours} />;
  return <Card title="Scout and analyst" side={<button className="link" onClick={() => go({ at: 'staff', job: 'scout' })}>Staff: hiring and replacement</button>}>
    <div className="people9">{people.map((p) => <section className="one9" key={p.job}>
      <div className="top9">{face(p)}<div><span className="soft">{JOB_NAME[p.job]}</span><h3>{p.name}</h3><span className="soft small">{p.age} years, {p.nationality}</span></div></div>
      {p.attrs && <div className="attrs one">{p.attrs.map(([name, v]) => <div key={name} className="attr"><span>{name}</span><b className="num" data-tier={v >= 80 ? 4 : v >= 70 ? 3 : v >= 55 ? 2 : 1}>{v}</b></div>)}</div>}
      <p>{recordOf(p, d)}</p>
      <dl className="facts9"><dt>Before</dt><Past p={p} /><dt>Contract</dt><dd className="num">{cash(p.wage)} a year, until {date(p.ends, true)}</dd></dl>
      {!!p.men?.length && <ul className="men9">{p.men.map((m) => <li key={m.id}><b className="small">{m.position}</b><span className="name">{m.name}</span>{m.ovr !== undefined ? <Ovr v={m.ovr} /> : <span className="soft small">new</span>}<span className="small num">{m.change !== undefined ? p.early ? null : Math.abs(m.change) < d.step ? <span className="soft">same</span> : <Diff v={m.change} /> : m.apps ? plural(m.apps, 'match', 'matches') : <span className="soft">not yet</span>}</span></li>)}</ul>}
      {!!p.said?.length && <ul className="men9 said9">{p.said.map((c) => <li key={c.id}><b className="small">{c.position}</b><span className="name">{c.name}</span><Bars t={c.said} guess /><span><Bars t={c.found} /></span></li>)}</ul>}
    </section>)}</div>
  </Card>;
}
/** Where the manager decides about it */
const WHERE: Record<StaffJob, readonly [string, () => void]> = { assistant: ['Your team', () => go({ at: 'team' })], attack: ['Change training', () => go({ at: 'staff', tab: 'training', job: 'attack' })], defence: ['Change training', () => go({ at: 'staff', tab: 'training', job: 'defence' })], keepers: ['Change training', () => go({ at: 'staff', tab: 'training', job: 'keepers' })], youth: ['Change training', () => go({ at: 'staff', tab: 'training', job: 'youth' })], head: ['Your academy', () => go({ at: 'mine', tab: 'academy' })], physio: ['Your squad', () => go({ at: 'squad' })], scout: ['Recruitment', () => go({ at: 'transfers', tab: 'recruit' })], analyst: ['Recruitment', () => go({ at: 'transfers', tab: 'recruit' })] };
const Sitter9 = ({ m, size, own }: { m: DoingView['men'][number]; size: number; own: number }) => { const { kits } = clubOf(m.club ?? own); return <Face who={m} size={size} clothes={m.position === 'GK' ? kits.keeper : kits.home} />; };
/** A coach's men in one line: better, the same, worse */
function Tally({ p, step }: { p: PersonView; step: number }) {
  if (p.fits === undefined || p.early || !p.men?.length) return null;
  const up = p.men.filter((m) => m.change! >= step).length, down = p.men.filter((m) => m.change! <= -step).length;
  return <span className="tally9" aria-hidden="true">{([['up', up], ['same', p.men.length - up - down], ['down', down]] as const).map(([k, n]) => n > 0 && <i key={k} data-k={k} style={{ flexGrow: n }} />)}</span>;
}
/** The men somebody is busy with, on his card */
const Busy = ({ w, own }: { w: DoingView; own: number }) => <span className="now9"><span className="soft small">{w.works && <span className="wide9">Works on <i>{w.works.toLowerCase()}</i>. </span>}{w.title}</span>{w.men.length ? <span className="crew9">{w.men.map((m) => <span key={m.id}><Sitter9 m={m} size={44} own={own} /><span><b>{shortName(m.name)}</b><span className="soft">{m.note}</span></span></span>)}</span> : <span className="small">{w.none}</span>}</span>;
const Side = ({ at, put }: { at: 'free' | 'club'; put: (v: 'free' | 'club') => void }) => <Pick label="Where they are" value={at} options={[['free', 'Without a club'], ['club', 'At a club']]} onChange={put} />;
/** People who work for other clubs and for brothers. In the transfer windows they can be taken, and their club is paid for it. */
function Taking({ d, tabs, purse, post, setPost, side, face, setD }: { d: StaffPage; tabs: ReactNode; purse: ReactNode; post: StaffJob; setPost: (j: StaffJob) => void; side: ReactNode; face: (p: Pick<PersonView, 'job' | 'look' | 'age' | 'g'>, size: number, id?: number) => ReactNode; setD: (d: StaffPage) => void }) {
  const [rows, setRows] = useState<OtherView[]>([]), [pick, setPick] = useState<number>(); useEffect(() => { let on = true; call('staff.others', { job: post }).then((x) => { if (on) setRows(x); }).catch(fail); return () => { on = false; }; }, [post, d]);
  const mine = (r: OtherView) => d.offers.find((o) => o.from === r.club && o.job === r.job && o.name === r.name), q = rows.find((r) => r.club === pick) ?? rows.find(mine) ?? rows[0], has = d.people.find((r) => r.job === post);
  return <div className="staff">
    <Card title="Your staff" side={tabs}>
      <div className="row sp bar9"><span className="row">{side}<select aria-label="Post" value={post} onChange={(e) => setPost(e.target.value as StaffJob)}>{JOBS.map((j) => <option key={j} value={j}>{JOB_NAME[j]}</option>)}</select></span>{purse}</div>
      <div className="free9"><table className="players"><thead><tr><th /><th>{JOB_NAME[post]}</th><th>Works for</th><th>Reputation</th>{q?.style && <th>Believes in</th>}<th className="r" title="In a year, for two years">Asks for</th><th className="r" title="From your staff budget">Their club gets</th></tr></thead><tbody>{rows.map((r) => <tr key={r.club} className={`pick ${r === q ? 'on' : ''}`} onClick={() => setPick(r.club)}><td>{face(r, 28, 7300 + r.club)}</td><td><button className="link name" onClick={() => setPick(r.club)}>{r.name}</button> {mine(r) && <span className="pill">Your offer</span>}</td><td>{r.brother ? <b>{r.brother}</b> : clubOf(r.club).name}</td><td>{RENOWN[r.renown - 1]}</td>{q?.style && <td>{r.style && <span className={r.fits === 1 ? 'up' : r.fits === -1 ? 'down' : ''}>{STYLE_NAME[r.style]}</span>}</td>}<td className={`r num ${r.asks[1] > r.most ? 'soft' : ''}`} title={r.asks[1] > r.most ? 'More than your staff budget allows' : undefined}>{cash(r.asks[1])}</td><td className="r num">{cash(r.price)}</td></tr>)}</tbody></table></div>
      {d.moves.length > 0 && <p className="soft small moves9">{d.moves.slice(0, 3).map((m, i) => <span key={i}>{longDay(m.date)}: {says(m)}. </span>)}</p>}
    </Card>
    {q && <Card className="one9">
      <div className="top9">{face(q, 84, 7300 + q.club)}<div><span className="soft">{JOB_NAME[q.job]}, {q.brother ? `works for ${q.brother}` : clubOf(q.club).name}</span><h2>{q.name}</h2><span className="soft small">{q.age} years, {q.nationality}</span></div></div>
      <dl className="facts9"><dt>Before</dt><Past p={q} /><dt>Reputation</dt><dd>{RENOWN[q.renown - 1]}</dd>{q.style && <><dt>Believes in</dt><dd>{STYLE_NAME[q.style]} <span className="soft small">{fit(q, d.style)}</span></dd></>}<dt>{q.brother ?? 'Their club'} gets</dt><dd className="num">{cash(q.price)}</dd></dl>
      {q.shut && !mine(q) ? <p>{q.shut}.</p> : <>{q.pulls.length > 0 && <p className="small">{why(q)}</p>}
        <Terms key={`${q.club}/${q.job}/${q.name}`} job={q.job} from={q.club} asks={q.asks} most={q.most} open={mine(q)} years="Years" done={setD} />
        <p className="soft small">{q.brother ? `${q.brother} hears of it at once and has three days to offer more.` : 'Their club has three days to offer more.'}{has && ` ${her('If he', q.g)} comes, ${has.name} leaves with ${cash(has.off)}.`}</p></>}
    </Card>}
  </div>;
}
