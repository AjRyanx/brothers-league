/** Who is waiting for you: people with one question each. Their faces are on the Continue button, and they stand on Home when you press it. */
import { atOneStop } from '../stop.ts';
import { type CSSProperties, useEffect, useState } from 'react';
import { JOB_NAME, JOBS, slotsOf, type StaffJob } from '@bl/engine';
import { type Position, POSITIONS } from '@bl/shared';
import type { BidView, DealsView, Home, MailView, PlayerCard, PlayerRow, TeamView } from '@bl/server/protocol';
import { cash, Face, Level, Ovr, plural, lv, said, Word } from '../bits.tsx';
import { Figure } from '../figure.tsx';
import { call } from '../net.ts';
import { type Ask, clubOf, deepOf, fail, get, go, leaveAsk, refresh, set, setAsks, staffAt, useApp } from '../state.ts';
import { swapMen } from '../tactics.tsx';
import { useTries } from '../tries.ts';
import type { Sheet } from '../types.ts';
import { longDay } from './deals.tsx';
import { offerText } from './keep.tsx';
import { countryOf } from '../words.ts';

/** Messages that a visit takes the place of */
export const isAsked = (m: MailView): boolean => m.link === 'contracts' || (m.sender === 'Scout' && m.link === 'deals') || (m.link === 'deals' && /^(An offer for|Offers for) |^\S.* may leave$|^\S.* wants (?!\d)/.test(m.subject));
const save = async (sheet: Sheet, text: string, back?: Sheet): Promise<void> => { await call('team.save', { sheet }); await refresh(); set({ said: { text, ...(back && { undo: () => void save(back, 'Your team is as it was.').catch(fail) }) } }); };
const read = (m: MailView): void => { void call('read', { id: m.id }).catch(() => undefined); const h = get().home; if (h) set({ home: { ...h, inbox: h.inbox.map((x) => (x.id === m.id ? { ...x, read: true } : x)) } }); };

const signed = (name: string | undefined, job: string): string => (name ? `${name}, ${job}` : job[0]!.toUpperCase() + job.slice(1));
const YOUR = Object.fromEntries(JOBS.map((j) => [j, `your ${JOB_NAME[j].toLowerCase()}`])) as Record<StaffJob, string>;
/** What they did without asking, in one line. It leads to the list. */
export const DidLine = ({ home }: { home: Home }) => (home.did?.length ? <button className="plain did9 small" onClick={() => go({ at: 'staff', tab: 'jobs' })}>Your staff did <b>{plural(home.did.length, 'thing')}</b> this week.</button> : null);
/** Finds out who has a question. It has no picture of its own, so that the button knows on every screen. */
export function Asks({ home }: { home: Home }) {
  const [d, setD] = useState<{ home: Home; team: TeamView; own: PlayerRow[]; deals?: DealsView }>(), me = home.manager.club;
  useEffect(() => {
    let on = true;
    Promise.all([call('team', {}), call('squad', { club: me }), home.bids || home.window ? call('deals') : undefined]).then(([team, own, deals]) => { if (on) setD({ home, team, own, deals }); }).catch(() => undefined);
    return () => { on = false; };
  }, [home, me]);
  const today = home.next?.date === home.date && !home.watch, sheet = d?.team.sheet, byId = new Map(d?.own.map((r) => [r.id, r])), slots = sheet ? slotsOf(sheet.base) : [], t = d?.team.tonight;
  // his line-up is looked at on the day of the match, when everybody is as fresh as he will be
  const ideas = !d || !sheet || !t || !today ? [] : d.own.filter((r) => !r.out && r.status === 'fit' && !sheet.xi.includes(r.id)).flatMap((r) => sheet.xi.flatMap((id, i) => { const p = t.players[i], at = slots[i]!; return p && !byId.get(id)?.out && (r.position === at || r.others.includes(at)) && lv(r) > p.level - 1 ? [{ r, id, i, x: swapMen(sheet, id, r.id), hope: lv(r) - p.level }] : []; })).sort((a, b) => b.hope - a.hope).slice(0, 12);
  const tried = useTries(ideas.map((o) => o.x), `${home.round}/${home.date}`);
  useEffect(() => {
    // the season is over, and one of his best has to go. Nobody else asks anything then.
    const stake = home.handed ? undefined : home.end?.stake;
    if (stake && stake.chosen === undefined) { setAsks(stake.men.length ? [stakeAsk(stake, home)] : []); return; }
    if (!d || !sheet || !t || d.home !== home) return;
    const all: Ask[] = [], coach = { role: signed(home.staff?.coach.name, 'your assistant coach'), face: home.staff?.coach.face }, physio = { role: signed(home.staff?.physio.name, 'your head physio'), face: home.staff?.physio.face };
    for (const b of d.deals?.bids ?? []) if (b.state === 'open') { const a = bidAsk(b, home, coach), tip = b.brother ? undefined : home.hands?.bids?.[b.id]; all.push(tip ? { ...a, text: `${a.text} ${tip.yes ? 'I would say yes.' : 'I would say no.'} ${tip.why}`, answers: a.answers.map((x, i) => ({ ...x, best: tip.yes ? i === 0 && !b.cannot : x.name === 'Say no' })) } : a); }
    // whoever is wanted elsewhere, or wants something
    for (const w of home.wants ?? []) all.push({ id: w.id, who: { role: signed(w.name, YOUR[w.job]), face: w.face }, short: w.short, title: w.title, text: w.text, till: `Until ${longDay(w.until)}`, ...(w.facts && { facts: w.facts }), quiet: w.quiet, ...(w.loses && { loses: w.loses }), answers: w.answers.map((x) => ({ name: x.name, ...(x.best && { best: true }), run: async () => { await call('staff.answer', { id: w.id, say: x.say }); await refresh(); } })) });
    for (const id of sheet.xi) { const r = byId.get(id); if (r?.out && home.hands?.eleven !== 'he') all.push({ id: `out/${id}/${home.round}`, who: coach, short: `${r.name} can’t play`, title: `${r.name} is ${r.status}, and he is in your eleven. Who plays?`, text: `Out for ${plural(r.out.matches, 'match', 'matches')}.`, quiet: 'He has to be replaced before the next match.', answers: [{ name: 'Choose somebody', best: true, run: () => go({ at: 'team', player: id, replace: true }) }] }); }
    // back one match early: the physio says what he thinks, and he can be wrong
    const e = home.early; if (e) all.push({ id: `early/${e.player}/${home.round}`, who: physio, short: `${e.name} is nearly back`, title: `${e.name} could play one match early. ${e.waits ? 'I would wait.' : 'I think he is ready.'}`, text: `It was ${e.what}. If he plays and is not ready, he is hurt again.`, quiet: 'Say nothing, and he misses one more match.', answers: [{ name: 'He plays', best: !e.waits, run: async () => { await call('early', { player: e.player }); await refresh(); go({ at: 'team', player: e.player }); set({ said: { text: `${e.name} can play. You can put him in your team.` } }); } }, { name: 'We wait', best: e.waits }] });
    const best = ideas.flatMap((o) => { const v = tried(o.x), now = t.players[o.i]!.level; return v && v.overall >= t.overall + 0.1 && Math.round(v.players[o.i]!.level) >= Math.round(now) + 2 ? [{ ...o, now, then: v.players[o.i]!.level }] : []; }).sort((a, b) => b.then - b.now - (a.then - a.now))[0];
    if (best && (home.hands?.eleven ?? 'ask') === 'ask' && home.hands?.sees !== false) { const out = byId.get(best.id)!, at = slots[best.i]!; all.push({ id: `better/${home.round}`, who: coach, short: `${best.r.name} could play`, title: `Shall ${best.r.name} play for ${out.name}?`, text: `On today’s form he is the better man at ${at}.`, bars: [[best.r.name, `would show, at ${at}`, best.then], [out.name, `shows now, at ${at}`, best.now]], quiet: `Say nothing, and ${out.name} plays.`, answers: [{ name: `Put ${best.r.name} in`, best: true, run: () => save(best.x, `${best.r.name} in for ${out.name}.`, sheet) }, { name: `Keep ${out.name}` }] }); }
    const tired = !today || (home.hands?.rest ?? 'ask') !== 'ask' ? undefined : sheet.xi.flatMap((id, i) => { const r = byId.get(id); if (r?.status !== 'tired' || id === best?.id) return []; const to = d.own.filter((q) => !q.out && q.status === 'fit' && q.id !== best?.r.id && !sheet.xi.includes(q.id) && (q.position === slots[i] || q.others.includes(slots[i]!))).sort((a, b) => lv(b) - lv(a))[0]; return to ? [{ r, to }] : []; }).sort((a, b) => a.r.energy - b.r.energy)[0];
    if (tired) { const { r, to } = tired, much = lv(r) - lv(to) >= 4 && home.staff, by = much && home.staff![r.position === 'GK' ? 'keepers' : /B$/.test(r.position) ? 'defence' : 'attack'], against = by && by.name !== home.staff!.physio.name ? { role: signed(by.name, `your ${r.position === 'GK' ? 'goalkeeping' : /B$/.test(r.position) ? 'defending' : 'attacking'} coach`), face: by.face, text: `${r.name} has to play. Even now he is much better than ${to.name}.` } : undefined; all.push({ ...(against && { against }), id: `tired/${home.round}`, who: physio, short: `${r.name} is tired`, title: `${r.name} is tired. Do we rest him?`, text: `${to.name} is fit and could take his place. ${lv(to) > lv(r) + 1 ? `He is the better one of the two when both are fresh.` : lv(to) > lv(r) - 1.5 ? `He is about as good.` : lv(to) > lv(r) - 4 ? `He is a little weaker, but fresh.` : `He is clearly weaker, but fresh.`}`, bars: [[r.name, 'energy', r.energy], [to.name, 'energy', to.energy]], quiet: `Say nothing, and ${r.name} plays.`, answers: [{ name: `Rest him, ${to.name} plays`, best: !against, run: () => save(swapMen(sheet, r.id, to.id), `${to.name} in for ${r.name}.`, sheet) }, { name: `${r.name} plays` }] }); }
    // what his staff would like to do, where he has asked them to prepare it
    for (const i of home.handed ? [] : home.ideas ?? []) { const say = (yes: boolean) => async () => { await call('jobs.answer', { id: i.id, yes }); await refresh(); }; all.push({ id: `idea/${home.year}/${i.id}`, who: { role: signed(i.name, YOUR[i.by]), face: i.face }, short: i.short, title: i.title, text: i.text, quiet: i.quiet, ...(i.until !== home.date && { till: `Until ${longDay(i.until)}` }), answers: [{ name: i.yes, best: true, run: say(true) }, ...(i.man ? [{ name: 'See him', run: () => go(i.man!.own ? { at: 'squad', player: i.man!.id } : { at: 'transfers', player: i.man!.id }) }] : []), { name: 'No', run: say(false) }] }); }
    const c = home.inbox.find((m) => m.link === 'contracts' && !m.read && m.date === home.date);
    if (c && (home.hands?.renew ?? 'me') === 'me') all.push({ id: `mail/${c.id}`, who: coach, short: 'Contracts', title: `${c.subject}.`, text: c.body, quiet: 'Say nothing, and nothing changes for now.', answers: [{ name: 'See my contracts', best: true, run: () => { read(c); go({ at: 'transfers', tab: 'contracts' }); } }, { name: 'Not now', run: () => read(c) }] });
    // what clubs and men said to his own offers today
    for (const o of d.deals?.window ? d.deals.offers : []) if ((o.state === 'price' || o.state === 'wage') && o.answered === home.date && !home.hands?.his.includes(o.id) && !d.deals!.offers.some((q) => q.player === o.player && q.id > o.id)) all.push({ id: `offer/${o.id}`, who: coach, short: o.state === 'wage' ? `${o.name} said no` : `They want more for ${o.name}`, title: o.state === 'wage' ? `${o.name} said no. Do we try again?` : `They want more for ${o.name}. Do we go on?`, text: o.text ?? '', facts: [...(o.fee ? [['We offered', cash(o.fee)] as [string, string]] : []), ['His wage', `${cash(o.wage)} a month`]], quiet: 'Say nothing, and we let it go.', answers: [{ name: 'Offer again', best: true, run: () => go({ at: 'transfers', tab: 'deals', offer: o.player }) }, { name: 'Leave it' }] });
    // an offer for one of them is an answer to him
    const names = d.deals?.tips.some((n) => d.deals!.offers.some((o) => o.player === n.id && o.made >= d.deals!.scouted!)) ? [] : d.deals?.tips ?? [];
    if (d.deals?.window && names.length && (home.hands?.buy ?? 'me') === 'me') all.push({ id: `tips/${d.deals.scouted}`, who: { role: signed(home.staff?.scout.name, 'your chief scout'), face: home.staff?.scout.face }, short: names.length === 1 ? 'A name for you' : `${names.length === 3 ? 'Three' : 'Two'} names for you`, title: names.length === 1 ? 'One man worth a look' : `${names.length === 3 ? 'Three' : 'Two'} men worth a look`, text: 'We can pay each of them, and they would come.', names, task: d.deals.task, profiles: d.deals.profiles, quiet: 'Say nothing, and he brings new names next Monday.', answers: [{ name: 'None of them' }] });
    setAsks(atOneStop(all, new Map([...(home.ideas ?? []).map((i): [string, string] => [`idea/${home.year}/${i.id}`, i.until]), ...(home.wants ?? []).filter((w) => !w.loses).map((w): [string, string] => [w.id, w.until])]), `${home.manager.club}/${home.date}`));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, home, ideas.filter((o) => tried(o.x)).length]);
  return null;
}
function stakeAsk(k: NonNullable<NonNullable<Home['end']>['stake']>, home: Home): Ask {
  const last = k.men.at(-1)!;
  return {
    id: `stake/${home.year}`, who: { role: 'The owner', face: k.owner }, short: 'One of your best has to go', title: 'Bottom two. One of these has to go.', till: 'Until 1 June', loses: last.name, men: k.men,
    text: `We stay up, but it costs us a quarter of the transfer budget and one of our ${k.men.length === 3 ? 'three ' : ''}most valuable men. The fee is yours to spend.`,
    quiet: `Say nothing, and ${last.name} is sold.`, answers: [],
    pick: async (id) => { await call('stake', { player: id }); await refresh(); set({ said: { text: `${k.men.find((m) => m.id === id)!.name} will be sold on 1 June.` } }); },
  };
}
function bidAsk(b: BidView, home: Home, coach: Ask['who']): Ask {
  const from = b.brother ?? clubOf(b.club).name, brother = b.brother ? get().place?.lobby?.people.find((p) => p.name === b.brother) : undefined, forced = b.kind === 'clause' || b.kind === 'free', last = b.until === home.date;
  const say = (answer: 'yes' | 'no') => async () => { const r = await call('bid', { id: b.id, answer, ...(b.brother && { brother: true }) }); await refresh(); set({ said: { text: r.text } }); }, deals = () => go({ at: 'transfers', tab: 'deals' }), talk = () => go({ at: 'transfers', tab: 'deals', keep: b.player });
  return {
    id: `bid/${b.brother ?? ''}/${b.id}${last ? '/last' : ''}`, who: brother ? { role: `Your brother, ${clubOf(b.club).name}`, face: { look: brother.look, g: brother.g, age: 40 }, club: b.club } : coach,
    short: forced ? `${b.name} may leave` : `${from} want${b.brother ? 's' : ''} ${b.name}`, title: forced ? `${b.name} may leave us.` : b.kind === 'loan' ? `Shall we lend ${b.name}?` : b.fee ? `${cash(b.fee)} for ${b.name}. Do we sell?` : `An offer for ${b.name}`,
    man: b.player,
    text: `${from} ${offerText(b)}${b.hoped ? ' He would like to go there.' : ''}${b.cannot ? ` You can’t say yes: ${b.cannot.charAt(0).toLowerCase()}${b.cannot.slice(1)}` : ''}`,
    facts: forced ? [] : [...(b.fee ? [['They pay', cash(b.fee)] as [string, string]] : []), ...(b.worth !== undefined && b.kind !== 'loan' ? [['He is worth', cash(b.worth)] as [string, string]] : [])],
    till: last ? 'Until tonight' : `Until ${longDay(b.until)}`, ...(forced && { loses: b.name }),
    quiet: forced ? `Say nothing, and he may go tomorrow.` : 'Say nothing, and he stays with you. A deal can’t be taken back.',
    answers: forced ? [{ name: 'Offer him a contract', best: true, run: talk }] : [...(b.cannot ? [] : [{ name: b.kind === 'loan' ? 'Lend him' : b.give || b.also || b.gets ? 'Agree' : `Sell for ${cash(b.fee)}`, run: say('yes') }]), ...(b.kind !== 'loan' || b.brother ? [{ name: 'Name a price', run: deals }] : []), { name: 'Say no', run: say('no') }],
  };
}
/** What an answer does, and then whoever is next */
async function answer(a: Ask, run?: () => void | Promise<void>): Promise<void> {
  if (get().working) return;
  const at = get().route;
  set({ working: true });
  try { await run?.(); if (get().route === at) leaveAsk(a.id); else set({ asking: undefined }); } catch (e) { fail(e); } finally { set({ working: false }); }
}
/** He stands where the next match usually stands */
export function Visit({ ask: a, home }: { ask: Ask; home: Home }) {
  const app = useApp(), club = clubOf(a.who.club ?? home.manager.club), f = a.who.face, tie = club.colours, off = app.working || !!home.handed;
  useEffect(() => {
    const key = (e: KeyboardEvent) => { const best = a.answers.find((x) => x.best); if (e.key === 'Enter' && best && !(e.target as HTMLElement).closest('button,input,select,textarea,a')) { e.preventDefault(); void answer(a, best.run); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  });
  return <section className="hero visit" aria-label={a.who.role} style={{ '--c': deepOf(club.colours) } as CSSProperties}>
    <div className="who">{f && <Figure key={a.who.role} who={{ id: 7000 + a.who.role.length, look: a.who.club === undefined ? { ...f.look, wear: { is: 'tracksuit', c: 0 } } : f.look, g: f.g, age: f.age }} height={420} clothes={{ tie }} frame={{ top: 1.9, bottom: 0.72, turn: 0.3 }} />}</div>
    <div className="say" key={a.id}><p className="from"><span>{a.who.role}</span>{a.till && <span>{a.till}</span>}</p><h1 aria-live="polite">{a.title}</h1><p>{a.text}</p>{a.against && <p className="against9 row"><Face who={{ id: 7050, ...a.against.face }} size={24} clothes="tracksuit" colours={club.colours} /><span><q>{a.against.text}</q> <span className="soft small">{a.against.role}</span></span></p>}
      <div className="proof">{a.man !== undefined && <ManCard id={a.man} />}{a.men ? <ul className="finds stake">{a.men.map((n) => <li key={n.id}><Face who={n} size={36} clothes={n.position === 'GK' ? club.kits.keeper : club.kits.home} /><span><button className="link name" data-man={n.id} onClick={() => go({ at: 'squad', player: n.id })}>{n.name}</button><span className="soft small"> {n.age} years</span></span><b>{n.position}</b><Ovr v={n.ovr} /><span className="num"><b>{cash(n.worth)}</b><span className="soft small">is his worth</span></span><button className="bt" disabled={off} onClick={() => void answer(a, () => a.pick!(n.id))}>Sell him</button></li>)}</ul> : a.names ? <ul className="finds">{a.names.map((n) => <li key={n.id}><Face who={n} size={36} clothes={n.club === undefined ? undefined : n.position === 'GK' ? clubOf(n.club).kits.keeper : clubOf(n.club).kits.home} /><span><button className="link name" data-man={n.id} onClick={() => go(n.club === undefined ? { at: 'transfers', tab: 'players', player: n.id } : { at: 'squad', club: n.club, player: n.id })}>{n.name}</button><span className="soft small"> {n.age} years, {n.club !== undefined ? clubOf(n.club).name : n.abroad ? `plays in ${countryOf(n.abroad)}` : 'no club'}</span><span className="small">{n.why}</span></span><b>{n.position}</b><Word v={n.view} /><span className="num"><b>{n.club === undefined && !n.abroad ? 'no fee' : cash(n.price)}</b><span className="soft small">{cash(n.wants)} a month</span></span><button className="bt" disabled={off} onClick={() => go({ at: 'transfers', tab: 'deals', offer: n.id })}>Make an offer</button></li>)}</ul> : a.bars ? <ul className="bars">{a.bars.map(([n, note, v], i) => <li key={n}><b>{n}</b><span className="soft small">{note}</span><span className="track"><i data-low={i > 0 || undefined} style={{ width: `${Math.max(4, Math.min(100, v))}%` }} /></span><b className="num">{Math.round(v)}</b></li>)}</ul> : !!a.facts?.length && <dl>{a.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl>}</div>
      <div className="row wrap">{a.answers.map((x) => <button key={x.name} className={x.best ? 'go' : 'bt'} disabled={off} onClick={() => void answer(a, x.run)}>{x.name}</button>)}{a.task && <button className="link" onClick={() => go({ at: 'transfers', tab: 'recruit' })}>Change your briefs</button>}</div><p className="soft small">{a.quiet}</p></div>
  </section>;
}
/** Everybody who has a question, and a few lines that ask nothing */
export function Waiting({ home }: { home: Home }) {
  const app = useApp(), asks = app.asks ?? [], colours = clubOf(home.manager.club).colours, since = new Date(Date.parse(home.date) - 7 * 86_400_000).toISOString().slice(0, 10), news = home.inbox.filter((m) => !isAsked(m) && !m.subject.startsWith('I understand ') && m.date && m.date >= since).slice(0, asks.length > 2 ? 0 : asks.length > 1 ? 1 : asks.length ? 2 : 3);
  return <>
    {asks.length ? <ul className="todo asks">{asks.map((a) => <li key={a.id}><button className="plain" aria-current={app.asking === a.id || undefined} onClick={() => set({ asking: a.id })}>{a.who.face && <Face who={{ id: 7000 + a.who.role.length, ...a.who.face }} size={34} colours={a.who.club === undefined ? colours : clubOf(a.who.club).colours} clothes={a.who.club === undefined ? 'tracksuit' : 'suit'} />}<span><b>{a.short}</b><span className="soft small">{a.quiet.split('. ')[0]!.replace(/\.$/, '')}.</span></span><em>{app.asking === a.id ? '' : app.left?.includes(a.id) ? 'Left open' : 'Waiting'}</em></button></li>)}</ul> : <p className="soft calm">Nobody is waiting for you.</p>}
    <DidLine home={home} />
    {news.length > 0 && <ul className="quietly">{news.map((m) => <li key={m.id}><button className="plain" title={m.body} onClick={() => follow(m)}><b>{m.subject}</b> <span className="soft">{m.body}</span></button></li>)}</ul>}
  </>;
}
/** Where a piece of news leads */
export function follow(m: MailView): void {
  if (!m.read) read(m);
  toLink(m.link);
}
export function toLink(link: string | undefined): void {
  const m = { link };
  if (m.link?.startsWith('player/')) go({ at: 'squad', player: Number(m.link.slice(7)) });
  else if (m.link?.startsWith('record')) go({ at: 'transfers', tab: 'record', player: Number(m.link.slice(7)) });
  else if (m.link?.startsWith('follow')) go({ at: 'transfers', tab: 'recruit', ...(m.link.length > 7 && { player: Number(m.link.slice(7)) }) });
  else if (m.link === 'recruit') go({ at: 'transfers', tab: 'recruit' });
  else if (m.link === 'table' || m.link === 'cup' || m.link === 'euro') go({ at: 'season', tab: m.link });
  else if (m.link?.startsWith('staff')) go(staffAt(m.link));
  else if (m.link === 'books') go({ at: 'mine', tab: 'money' });
  else if (m.link === 'sponsors') go({ at: 'mine', tab: 'sponsors' });
  else if (m.link === 'academy') go({ at: 'mine', tab: 'academy' });
  else if (m.link === 'deals' || m.link === 'contracts' || m.link === 'news') go({ at: 'transfers', tab: m.link });
  else if (m.link === 'team' || m.link === 'squad' || m.link === 'transfers' || m.link === 'club') go({ at: m.link });
}

/** Whom the question is about: his face, what he is, and what he has done for you */
function ManCard({ id }: { id: number }) {
  const [p, setP] = useState<PlayerCard>(), home = useApp().home!;
  useEffect(() => { let on = true; call('player', { id }).then((x) => { if (on) setP(x); }).catch(() => {}); return () => { on = false; }; }, [id, home]);
  if (!p) return null;
  const kits = clubOf(p.club ?? home.manager.club).kits;
  return <div className="mancard"><Face who={p} size={64} clothes={p.position === 'GK' ? kits.keeper : kits.home} />
    <div><button className="link name" onClick={() => go({ at: 'squad', player: p.id })}>{p.name}</button><span className="soft small">{p.position}, {p.age} years</span><Level p={p} /></div>
    <dl><div><dt>Earns a month</dt><dd>{p.money.wage === undefined ? '–' : cash(p.money.wage)}</dd></div><div><dt>Contract until</dt><dd>{p.money.ends?.slice(0, 4) ?? '–'}</dd></div><div><dt>This season</dt><dd>{p.apps} matches, {p.goals} goals</dd></div></dl>
  </div>;
}
