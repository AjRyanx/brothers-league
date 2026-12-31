/** Who does what: jobs a manager has handed to his staff, what they bring him to decide, and what they did. The rules are in the engine, `world/jobs.ts`. They work on the morning of a match, and on Mondays. How good somebody is never leaves the server. Plan: Staff (v1), section 8. */
import { against, assistantSheet, dangerOf, daysBetween, type Focus, focusFor, FOCUS, FOOTBALL, type StaffDuty, type FootballJob, type Hand, HANDS, otherShape, picks, type Plan, PRESETS, rested, seesOpponent, type Sheet, sheetProblems, type StaffJob, takers, TASKS, type Trainer, TRAINERS } from '@bl/engine';
import type { Trait } from '@bl/shared';
import type { Tip } from './store.ts';
import { personAt, roomOf, worthOf } from './people.ts';
import { carryOut, type MoneyAct, moneyView, type Moved } from './purse.ts';
import type { Strength } from './buying.ts';
import type { DidView, IdeaView, JobsPage } from './protocol.ts';
import { follow, followed, SCOUT_FOLLOWS } from './recruit.ts';
import { youthCarry } from './youth.ts';
import type { BoyKind, LookIn } from '@bl/engine';
import { weeksOn } from './staff.ts';
import type { Backroom, Seat, State } from './store.ts';
import { teach, teaching } from './teaching.ts';
import { focusOf, hisTrainer, pupils } from './training.ts';

/** What a yes does. Everything is worked out again then, so an old idea can't bring back an old team. */
export type Act = { is: 'shape'; style: Sheet['style']; form: Sheet['form']; formIn: Sheet['formIn']; base: Sheet['base'] } | { is: 'takers'; penalties: number; corners: number } | { is: 'plan'; plan: Partial<Plan> } | { is: 'focus'; job: Trainer; focus: Focus } | { is: 'youth'; sign: number[]; up: number[]; release: number[]; lend?: number[]; look?: { where: LookIn; kind: BoyKind } } | { is: 'habit'; player: number; trait: Trait } | { is: 'follow'; players: number[] } | MoneyAct;
export interface Idea { id: number; job: StaffDuty; by: StaffJob; made: string; /** the last day it can be answered */ until: string; short: string; title: string; text: string; yes: string; quiet: string; act: Act }
export interface Did { date: string; job: StaffDuty; by: StaffJob; name: string; text: string; link?: string }
/** His next match, with what is known of the other side. `x` is the league or the cup it belongs to. */
export interface Coming { date: string; club: number; home: boolean; round: number }
const DAY = 86_400_000, later = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10), KEPT = 60;
const seasonAt = (s: State, me: Seat) => s.seasons.find((x) => x.clubs.has(me.club))!, squadOf = (s: State, me: Seat) => seasonAt(s, me).clubs.get(me.club)!.squad, list = (v: readonly string[]) => v.join(', ').replace(/, ([^,]*)$/, ' and $1');

/** Jobs the staff have only while time is being simulated. Never saved. */
export const borrowed = new WeakMap<Backroom, Partial<Record<StaffDuty, Hand>>>();
export const handOf = (r: Backroom, job: StaffDuty): Hand => borrowed.get(r)?.[job] ?? r.jobs?.[job] ?? TASKS[job].first;
const keyOf = (s: State, me: Seat, c: Coming) => `${s.world.seed}/${s.world.year}/${me.id}/${c.round}`;
/** Does the assistant see today that somebody else should play? A poor one often doesn't, and then nobody asks. */
export const notices = (s: State, me: Seat, round: number): boolean => { const q = worthOf(roomOf(s, me), 'assistant'); return ((n) => n < 0.4 + 0.6 * q)([...`${s.world.seed}/${me.id}/${round}/sees`].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261) / 2 ** 32); };

export function done(s: State, me: Seat, job: StaffDuty, by: StaffJob, text: string, link?: string): void { const r = roomOf(s, me); r.did = [...(r.did ?? []), { date: s.today, job, by, name: personAt(s, me, by).name, text, ...(link && { link }) }].slice(-KEPT); }
/** Brings him an idea, if the last one of its kind is long enough ago. Those for a match may come with every match. */
export function bring(s: State, me: Seat, i: Omit<Idea, 'id' | 'made'>, often = false, gap = HANDS.every): void {
  const r = roomOf(s, me), last = r.asked?.[i.job]; if (!often && last && daysBetween(last, s.today) < gap) return;
  (r.asked ??= {})[i.job] = s.today; const all = (r.ideas ?? []).filter((q) => q.job !== i.job); r.ideas = [...all, { ...i, id: Math.max(0, r.idea ?? 0) + 1, made: s.today }]; r.idea = (r.idea ?? 0) + 1;
}
/** Another plan for one match only: what it was is kept, and comes back after it */
function forOnce(s: State, me: Seat, plan: Partial<Plan>): boolean {
  const next = { ...me.sheet, plan: { ...me.sheet.plan, ...plan } }; if (sheetProblems(seasonAt(s, me), me.club, next).length) return false;
  roomOf(s, me).once = (Object.keys(plan) as (keyof Plan)[]).map((k) => ({ k, was: me.sheet.plan[k] ?? null, now: plan[k] ?? null })); me.sheet = next; return true;
}
/** After the match: whatever he has not changed himself since goes back to what it was */
export function backToUsual(s: State, me: Seat): void {
  const r = roomOf(s, me), once = r.once; if (!once) return; delete r.once;
  const plan = { ...me.sheet.plan } as Record<string, unknown>; for (const { k, was, now } of once) if (JSON.stringify(plan[k] ?? null) === JSON.stringify(now)) { if (was === null) delete plan[k]; else plan[k] = was; }
  me.sheet = { ...me.sheet, plan: plan as unknown as Plan };
}
const names = (s: State, me: Seat, ids: readonly number[]) => ids.map((id) => squadOf(s, me).find((p) => p.id === id)?.name ?? 'somebody');

/** The morning of his match: shape first, then the opponent, the men, who is tired, and the set pieces. `only`: he has just handed this one over. */
export function beforeMatch(s: State, me: Seat, c: Coming, only?: FootballJob): void {
  const r = roomOf(s, me), x = seasonAt(s, me), key = keyOf(s, me, c), club = me.club, does = (job: FootballJob) => (!only || only === job ? handOf(r, job) : 'me'), q = (job: StaffJob) => worthOf(r, job);
  const once = { until: c.date, quiet: 'Say nothing, and it stays as it is.' };
  // both look at the whole team, so they look only now and then
  const shape = does('tactics'); if (shape !== 'me' && (!r.asked?.tactics || daysBetween(r.asked.tactics, s.today) >= HANDS.every)) {
    const o = otherShape(x, club, me.sheet, q('assistant'), key);
    if (o && shape === 'he') { (r.asked ??= {}).tactics = s.today; me.sheet = o.sheet; done(s, me, 'tactics', 'assistant', `We now play ${o.says}.`, 'team'); }
    else if (o) bring(s, me, { ...once, job: 'tactics', by: 'assistant', short: 'Another way to play', title: `Shall we play ${o.says}?`, text: 'I think our men would show more in it. They need some matches to get used to it.', yes: 'We play it', act: { is: 'shape', style: o.sheet.style, form: o.sheet.form, formIn: o.sheet.formIn, base: o.sheet.base } });
  }
  const eye = does('opponent'); if (eye !== 'me' && !r.once) {
    const y = s.seasons.find((z) => z.clubs.has(c.club))!, b = y.bosses.get(c.club)!, danger = dangerOf(y, c.club), a = against(x, club, me.sheet, { overall: b.strength, ...(b.last && { last: b.last }), ...(danger && { danger }) }, c.home, q('analyst'), key), them = y.clubs.get(c.club)!.name;
    const says = a.changes.map((k) => (k === 'somebody watches their best man' && danger ? `Somebody watches ${y.clubs.get(c.club)!.squad.find((p) => p.id === danger.id)!.name}` : seesOpponent[k])).map((t) => `${t}.`).join(' ');
    if (says && eye === 'he') { if (forOnce(s, me, a.plan)) done(s, me, 'opponent', 'analyst', `Against ${them}: ${says}`, 'team'); }
    else if (says) bring(s, me, { ...once, job: 'opponent', by: 'analyst', short: `An idea against ${them}`, title: `An idea against ${them}`, text: `${says} After the match we play as before.`, yes: 'We do that', act: { is: 'plan', plan: a.plan } }, true);
  }
  if (does('eleven') === 'he') {
    const was = me.sheet.xi, next = picks(x, club, me.sheet, q('assistant'), key), on = next.xi.filter((p) => !was.includes(p)), off = was.filter((p) => !next.xi.includes(p));
    if (!sheetProblems(x, club, next).length) { me.sheet = next; if (on.length) done(s, me, 'eleven', 'assistant', `${list(names(s, me, on))} in for ${list(names(s, me, off))}.`, 'team'); }
  }
  if (does('rest') === 'he') {
    const got = rested(x, club, me.sheet, q('physio'), key);
    if (got.swaps.length) { me.sheet = got.sheet; done(s, me, 'rest', 'physio', `${list(names(s, me, got.swaps.map(([, off]) => off)))} ${got.swaps.length > 1 ? 'rest' : 'rests'}. ${list(names(s, me, got.swaps.map(([on]) => on)))} ${got.swaps.length > 1 ? 'play' : 'plays'}.`, 'team'); }
  }
  const ball = does('takers'); if (ball !== 'me') {
    const t = takers(x, club, me.sheet, q('attack'), key), who = (sh: Sheet, i: number) => names(s, me, [sh.xi[i]!])[0]!, parts = [...(t.sheet.penalties !== me.sheet.penalties ? [['penalties', who(t.sheet, t.sheet.penalties)]] : []), ...(t.sheet.corners !== me.sheet.corners ? [['corners', who(t.sheet, t.sheet.corners)]] : [])];
    if (ball === 'he') { const other = JSON.stringify(t.sheet.set) !== JSON.stringify(me.sheet.set); if (parts.length || other) { me.sheet = t.sheet; done(s, me, 'takers', 'attack', parts.length ? `${parts.map(([what, name]) => `${name} takes the ${what}`).join(', and ')}.` : 'He changed where our corners and free kicks go.', 'team'); } }
    else if (parts.length && t.gain >= HANDS.worth) bring(s, me, { ...once, job: 'takers', by: 'attack', short: 'Set pieces', title: `Shall ${parts.map(([what, name]) => `${name} take the ${what}`).join(', and ')}?`, text: 'I see them in training every day.', yes: 'Yes', act: { is: 'takers', penalties: t.sheet.xi[t.sheet.penalties]!, corners: t.sheet.xi[t.sheet.corners]! } });
  }
}
/** Mondays: what the coaches work on, habits, and whom the scout follows. `tips`: men he would like to see, worked out only when needed. */
export function monday(s: State, me: Seat, tips: () => readonly Tip[], only?: FootballJob): void {
  const r = roomOf(s, me), does = (job: FootballJob) => (!only || only === job ? handOf(r, job) : 'me'), until = later(s.today, HANDS.waits), quiet = 'Say nothing, and it stays as it is.';
  if (does('training') === 'ask') { const j = TRAINERS.find((t) => focusOf(s, me, t) !== focusFor(me.sheet.style, t)); if (j) { const f = focusFor(me.sheet.style, j); bring(s, me, { until, quiet, job: 'training', by: j, short: 'Training', title: `Shall I work on ${FOCUS[f].name.toLowerCase()}?`, text: 'It fits the way we play. The men learn less of the rest.', yes: 'Yes', act: { is: 'focus', job: j, focus: f } }); } }
  const teaches = does('habits'); if (teaches !== 'me') for (const j of TRAINERS) {
    if (pupils(s, me, j).length >= HANDS.pupils) continue;
    const best = squadOf(s, me).filter((p) => hisTrainer(s, p) === j).flatMap((p) => { const t = teaching(s, me, p); return t.now || t.closed ? [] : t.options.filter((o) => o.hope === 'good').slice(0, 1).map((o) => ({ p, o })); }).sort((a, b) => String(b.p.born).localeCompare(String(a.p.born)) || a.p.id - b.p.id).find(({ p, o }) => !(r.taught ??= []).includes(`${p.id}/${o.trait}`));
    if (!best) continue; const { p, o } = best;
    if (teaches === 'he') { if (!teach(s, me, p.id, o.trait)) { r.taught = [...(r.taught ?? []), `${p.id}/${o.trait}`].slice(-60); done(s, me, 'habits', j, `${p.name} learns a habit: he ${o.trait}. About ${o.weeks} weeks.`, `player/${p.id}`); } }
    else { const n = r.idea ?? 0; bring(s, me, { until, quiet, job: 'habits', by: j, short: `A habit for ${p.name}`, title: `Shall I teach ${p.name} a habit?`, text: `“${o.trait[0]!.toUpperCase()}${o.trait.slice(1)}.” It takes about ${o.weeks} weeks, and there is a good chance that he learns it.`, yes: 'Teach him', act: { is: 'habit', player: p.id, trait: o.trait } }); if ((r.idea ?? 0) > n) { r.taught = [...(r.taught ?? []), `${p.id}/${o.trait}`].slice(-60); break; } }
  }
  const eyes = does('follow'); if (eyes !== 'me') {
    // whoever he has seen for three weeks has been reported on
    if (eyes === 'he') for (const id of followed(s, me)) if (weeksOn(s, me, id) > 3) follow(s, me, id, false);
    const now = followed(s, me), personal = new Set(s.settings.userWatched?.[me.id] ?? []); if (now.length < SCOUT_FOLLOWS && (eyes === 'he' || !r.asked?.follow || daysBetween(r.asked.follow, s.today) >= HANDS.every)) {
      const men = tips().filter((t) => !now.includes(t.player) && !personal.has(t.player) && !weeksOn(s, me, t.player)).slice(0, SCOUT_FOLLOWS - now.length), who = men.map((t) => nameOf(s, t.player));
      if (men.length && eyes === 'he') { for (const t of men) follow(s, me, t.player, true); done(s, me, 'follow', 'scout', `He now follows ${list(who)}.`, 'follow'); }
      else if (men.length) bring(s, me, { until, quiet, job: 'follow', by: 'scout', short: 'Men to follow', title: `Shall I follow ${list(who)}?`, text: 'After three weeks I can tell you what they would be for us.', yes: 'Follow them', act: { is: 'follow', players: men.map((t) => t.player) } });
    }
  }
}
const nameOf = (s: State, id: number): string => { for (const x of s.seasons) for (const c of x.clubs.values()) for (const p of c.squad) if (p.id === id) return p.name; return s.free.get(id)?.p.name ?? 'somebody'; };
/** Hands a job over or takes it back */
export function setHand(s: State, me: Seat, job: StaffDuty, to: Hand): string | undefined {
  if (!Object.hasOwn(TASKS, job) || !TASKS[job].can.includes(to)) return 'Nobody can do that'; const r = roomOf(s, me); if (handOf(r, job) === to) return undefined;
  // what they work on now goes on when he takes training back, and is theirs to choose when he gives it away
  if (job === 'training') { if (to === 'he') delete r.focus; else r.focus = Object.fromEntries(TRAINERS.map((j) => [j, focusOf(s, me, j)])); }
  (r.jobs ??= {})[job] = to; r.ideas = r.ideas?.filter((i) => i.job !== job); if (r.asked) delete r.asked[job]; return undefined;
}
/** Ideas that can still be answered */
const open = (s: State, me: Seat): Idea[] => (roomOf(s, me).ideas ?? []).filter((i) => i.until >= s.today);
export const forget = (s: State, me: Seat): void => { const r = roomOf(s, me); if (r.ideas) r.ideas = open(s, me); };
/** His yes or no. Gives what is wrong with it. */
export function decide(s: State, me: Seat, id: number, yes: boolean, strong: Strength): string | Moved | undefined {
  const r = roomOf(s, me), i = open(s, me).find((q) => q.id === id); if (!i) return 'That is no longer open'; r.ideas = r.ideas!.filter((q) => q !== i); { const h = ((r.heed ??= {})[i.by] ??= [0, 0]); h[yes ? 0 : 1]++; } if (!yes) return undefined;
  const a = i.act, x = seasonAt(s, me);
  if (a.is === 'shape') {
    backToUsual(s, me); const was = me.sheet, next = { ...assistantSheet(x, me.club, { form: a.form, formIn: a.formIn, base: a.base }, a.style, a.style === was.style ? was.plan : PRESETS[a.style].plan), ...(was.shootout && { shootout: was.shootout }) };
    if (sheetProblems(x, me.club, next).length) return 'That team can’t play any more'; me.sheet = next; return undefined;
  }
  if (a.is === 'takers') { const at = (id: number, now: number) => { const i = me.sheet.xi.indexOf(id); return i < 0 ? now : i; }, next = { ...me.sheet, penalties: at(a.penalties, me.sheet.penalties), corners: at(a.corners, me.sheet.corners) }; if (sheetProblems(x, me.club, next).length) return 'That doesn’t go with your team any more'; me.sheet = next; return undefined; }
  if (a.is === 'plan') return forOnce(s, me, a.plan) ? undefined : 'That doesn’t go with your team any more';
  if (a.is === 'focus') { (r.focus ??= {})[a.job] = a.focus; return undefined; }
  if (a.is === 'youth') return { offers: [], deals: youthCarry(s, me, a), letters: [] };
  if (a.is === 'habit') return teach(s, me, a.player, a.trait);
  if (a.is === 'renew' || a.is === 'lend' || a.is === 'buy') return carryOut(s, me, a, strong);
  for (const p of a.players) { const wrong = follow(s, me, p, true); if (wrong) return wrong; } return undefined;
}
export const ideasFor = (s: State, me: Seat): IdeaView[] => open(s, me).map(({ id, job, by, short, title, text, yes, quiet, until, act }) => ({ ...((act.is === 'renew' || act.is === 'lend' || act.is === 'buy') && { man: { id: act.player, own: act.is !== 'buy' } }), id, job, by, name: personAt(s, me, by).name, short, title, text, yes, quiet, until }));
/** What they did in the last seven days, the latest first */
export const didLately = (s: State, me: Seat): DidView[] => (roomOf(s, me).did ?? []).filter((d) => daysBetween(d.date, s.today) < 7).reverse();
export function jobsPage(s: State, me: Seat): JobsPage {
  const r = roomOf(s, me);
  return { jobs: FOOTBALL.map((job) => { const last = (r.did ?? []).findLast((d) => d.job === job); return { job, hand: handOf(r, job), who: [...new Set(TASKS[job].who.map((j) => personAt(s, me, j).name))], ...(last && { last: { date: last.date, text: last.text } }) }; }), did: (r.did ?? []).slice(-14).reverse(), money: moneyView(s, me) };
}
