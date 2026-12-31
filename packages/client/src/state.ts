/** What every screen can see. One object, replaced on each change. */
import { changingPage } from './menu-idle.ts';
import { cued } from './match/sound.ts';
import { useEconomy } from '@bl/engine';
import { useSyncExternalStore } from 'react';
import { contrast, lightness, type Look, textOn } from '@bl/art';
import type { SmallMoment, EndView, ClubView, DayView, DealsView, FixtureView, Ending, Home, LiveNow, LiveStart, MatchNow, MatchReport, Place, Recap, TipView, SimRules, SimWhy, StopKind } from '@bl/server/protocol';
import { call, clearPages, connect, heard } from './net.ts';
import type { PlanLetter, StaffJob } from '@bl/engine';
import type { Sheet } from './types.ts';
import { playback } from './match/playback.ts';
import { presentationSetting } from './match/walkout.ts';

export type TransferTab = 'players' | 'scouted' | 'shortlist' | 'recruit' | 'numbers' | 'record' | 'deals' | 'contracts' | 'news';
export type TeamTab = 'players' | 'plan' | 'pieces' | 'them' | 'ideas';
export type ReportPart = 'match' | 'chances' | 'plan';
export type SeasonTab = 'table' | 'fixtures' | 'cup' | 'euro' | 'calendar' | 'scorers' | 'ideas' | 'history' | 'awards';
export type FinanceTab = 'now' | 'books' | 'deals';
export type ScoutingTab = 'briefs' | 'numbers' | 'scouted' | 'shortlist' | 'record' | 'staff';
export type Route = { at: 'menu' } | { at: 'mine'; tab?: 'stadium' | 'money' | 'sponsors' | 'academy'; club?: number } | { at: 'finances'; tab?: FinanceTab } | { at: 'scouting'; tab?: ScoutingTab; player?: number; like?: number } | { at: 'club' } | { at: 'staff'; job?: StaffJob; tab?: 'jobs' | 'market' | 'training'; money?: boolean } | { at: 'team'; /** opens with him chosen, to replace him or to see his job */ player?: number; replace?: boolean; tab?: TeamTab } | { at: 'squad'; club?: number; player?: number } | { at: 'transfers'; tab?: TransferTab; player?: number; /** Recruitment looks for men like him */ like?: number; /** opens the offer for him, or the talk about his contract */ offer?: number; keep?: number } | { at: 'season'; tab?: SeasonTab; division?: 1 | 2; month?: string; day?: string } | { at: 'match' } | { at: 'report'; round: number; part?: ReportPart };
/** Somebody with a question. An answer without `run` keeps things as they are. */
export interface Ask { /** the player it is about: his card stands with the question */ man?: number; id: string; who: { role: string; face?: { look: Look; g: 'm' | 'f'; age: number }; /** a brother's club */ club?: number }; /** in the list */ short: string; title: string; text: string; /** somebody else on the staff sees it differently */ against?: { role: string; face: { look: Look; g: 'm' | 'f'; age: number }; text: string }; till?: string; names?: TipView[]; /** one of his own men has to go: these, and what happens to the one he picks */ men?: NonNullable<EndView['stake']>['men']; pick?: (id: number) => Promise<void>; task?: DealsView['task']; profiles?: DealsView['profiles']; bars?: [name: string, note: string, value: number][]; facts?: [string, string][]; /** what happens without an answer */ quiet: string; /** who may be gone then */ loses?: string; answers: { name: string; best?: boolean; run?: () => void | Promise<void> }[] }
export interface App { /** confirmation before leaving the league for the menu */ leaving?: boolean; /** the search is open */ finding?: boolean; /** where this page stands among those he has been to, and the first one Back may reach */ step: number; root: number; /** goes up when a page has to open afresh */ fresh: number; /** what the player is waiting for, in words, while the server works on it */ busy?: [string, string]; /** who has a question, the most pressing first, and who is in front of him */ asks?: Ask[]; asking?: string; /** questions he has passed without an answer */ left?: string[]; route: Route; /** a day going by after Continue */ passing?: DayView; /** time is being simulated to this day */ sim?: { to: string; stopping?: boolean; /** he is away until then */ holiday?: boolean }; /** why the last simulation stopped before its day. It is told on that day only. */ stopped?: SimWhy & { date: string; holiday?: boolean }; /** results that came in while time went by, shown until the next match */ arrived?: FixtureView[]; /** whose screen this is, and the league that is being hosted */ place?: Place; /** the evening is over */ recap?: Recap; /** the file for the brother who hosts from now on */ gave?: string; /** the host has opened an older copy of the league than this browser has played on */ old?: boolean; /** the team on the screen has changes that are not saved */ unsaved?: boolean; home?: Home; clubs: Map<number, ClubView>; /** being played now, when you play together */ matches?: MatchNow[]; live?: LiveStart; now?: LiveNow; /** his match is over and saved, and the ending is on the screen. `called`: another match is waiting for him */ ending?: { end: Ending; to: Route; called?: boolean }; /** signings and farewells still to be shown */ moments?: SmallMoment[]; /** awards night is on the screen */ gala?: true | boolean; log: LiveNow['events']; problem?: string; /** something that was done, and how to take it back */ said?: { text: string; undo?: () => void; /** a way to where it is about */ does?: { name: string; run: () => void } }; linked: boolean; working: boolean }
let app: App = { route: { at: 'menu' }, clubs: new Map(), log: [], linked: true, working: false, step: 0, root: 0, fresh: 0 };
const listeners = new Set<() => void>();
export const get = (): App => app;
export const set = (change: Partial<App>): void => {
  if (change.route) changingPage();
  if ('home' in change && change.home !== app.home) clearPages();
  app = { ...app, ...change };
  // changes to a team are for the next match. After it they are out of date.
  // the league says how big its money is: prize money and the filters follow
  if (change.home) useEconomy(!!change.home.real);
  if (change.home && draft && draft.of !== moment(change.home)) { draft = undefined; if (!save) app.unsaved = false; }
  for (const l of listeners) l();
};
export const useApp = (): App => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, get);
/** back to the top of the page, whatever scrolls: the page itself or its middle */
export const toTop = (): void => { scrollTo(0, 0); document.querySelector('main')?.scrollTo(0, 0); };
/** Back leads through the pages he has been to. A page of another league or season is not one of them. */
interface Been { route: Route; n: number; key?: string }
const league = (): string | undefined => app.home && `${app.home.key}/${app.home.year}`;
/** Legacy finance links now open the standalone Finances screen. */
const canonical = (route: Route): Route => route.at === 'mine' && route.club === undefined && (route.tab === 'money' || route.tab === 'sponsors')
  ? { at: 'finances', tab: route.tab === 'sponsors' ? 'deals' : 'now' }
  : route.at === 'transfers' && (route.tab === 'recruit' || route.tab === 'numbers' || route.tab === 'scouted' || route.tab === 'shortlist' || route.tab === 'record' || route.like !== undefined)
    ? { at: 'scouting', tab: route.like !== undefined || route.tab === 'numbers' ? 'numbers' : route.tab === 'recruit' ? 'briefs' : route.tab === 'scouted' ? 'scouted' : route.tab === 'shortlist' ? 'shortlist' : 'record', ...(route.player !== undefined && { player: route.player }), ...(route.like !== undefined && { like: route.like }) }
    : route;
export const go = (destination: Route): void => {
  const route = canonical(destination);
  const was = app.route, same = JSON.stringify(route) === JSON.stringify(was);
  // a match that is over is no page to come back to
  if (was.at === 'match' && route.at !== 'match') history.replaceState({ route, n: app.step, key: league() } satisfies Been, '');
  else if (!same) { const n = app.step + 1; history.pushState({ route, n, key: league() } satisfies Been, ''); set({ step: n, ...(was.at === 'menu' && { root: n }) }); }
  set({ route, problem: undefined, said: undefined }); toTop();
};
/** Goes there and opens the page afresh, also when he is on it already */
export const jump = (route: Route): void => { go(route); set({ fresh: app.fresh + 1 }); };
/** What he looks at on this page now, so that Back finds it like this again */
export const stay = (route: Route): void => { const b = history.state as Been | null; if (app.route.at === route.at && b?.n === app.step) history.replaceState({ route, n: app.step, key: league() } satisfies Been, ''); };
/** Back or forward, by the arrow in the bar, the browser or the mouse */
function moved(e: PopStateEvent): void {
  const b = e.state as Been | null;
  if (!b?.route) return;
  set({ step: b.n, finding: false });
  // out of the ending of a match he goes on, as with its own button
  if (app.ending) { endOver(); return; }
  if (!app.home) return;
  const route: Route = b.route.at === 'menu' ? b.route : b.key !== league() || (b.route.at === 'match' && !app.live) ? { at: 'club' } : canonical(b.route);
  set({ route, fresh: app.fresh + 1, problem: undefined, said: undefined }); toTop();
}
/** It is time for his own match, and he sends out the team */
export const beforeMatch = (h: Home): boolean => h.kickoff && !h.watch && !h.handed && !!h.next && !!h.opponent && (!isTogether() || !!app.place!.lobby!.dressing?.ids.includes(app.place!.me!));
/** Together: the moment comes to him wherever he is, once for each match. He may go elsewhere again. */
let dressedFor = '';
function toDressing(): void {
  const h = app.home, key = h && `${h.key}/${h.date}/${h.clock}`;
  if (!h || !isTogether() || app.passing || app.live || app.ending || app.route.at === 'menu' || app.route.at === 'match' || !beforeMatch(h) || dressedFor === key) return;
  dressedFor = key!; go({ at: 'club' });
}
export const fail = (e: unknown): void => set({ problem: e instanceof Error ? e.message : String(e), working: false });
/** He plays in a league with his brothers, not alone */
export const isTogether = (): boolean => !!app.place?.lobby;
export const clubOf = (id: number): ClubView => app.clubs.get(id)!;

/** The colour people know a club by: a white one is known by its other colour */
export const mainOf = ([a, b]: readonly [string, string]): string => (lightness(a) > 0.75 && contrast(b, '#fffdf8') > 1.6 ? b : a);
/** A club's colour, dark enough for white words on it and for words of it on white */
export function deepOf(colours: readonly [string, string]): string {
  let c = mainOf(colours);
  for (let i = 0; i < 20 && contrast(c, '#ffffff') < 4.8; i++) c = `#${[1, 3, 5].map((k) => Math.round(parseInt(c.slice(k, k + 2), 16) * 0.9).toString(16).padStart(2, '0')).join('')}`;
  return c;
}
/** Your club's colours paint the bar, the main button and your own row. A white club uses its second colour. */
export function paint(colours: readonly [string, string]): void {
  const main = mainOf(colours), s = document.documentElement.style;
  s.setProperty('--club', main); s.setProperty('--club-text', textOn(main)); s.setProperty('--club-deep', deepOf(colours));
}
export async function enter(home: Home): Promise<void> {
  const clubs = await call('world');
  set({ asks: undefined, asking: undefined, left: oldAsks(home), home, matches: home.matches, clubs: new Map(clubs.map((c) => [c.id, c])), log: [], now: undefined, live: undefined, ending: undefined });
  paint(clubOf(home.manager.club).colours);
  go({ at: 'club' });
  if (home.live) await watch(await call('live')); else toDressing();
}
/** Answered ones never come back. This browser remembers them for the league played last. */
const answered = new Set<string>(), ASKS = 'bl-asks';
const keepAsks = (): void => keep(() => localStorage, ASKS, JSON.stringify({ key: app.home?.key, date: app.home?.date, answered: [...answered].slice(-200), left: (app.left ?? []).slice(-200) }));
function oldAsks(home: Home): string[] {
  answered.clear();
  try { const o = JSON.parse(kept(() => localStorage, ASKS) ?? '{}') as { key?: string; date?: string; answered?: string[]; left?: string[] }; // an older copy of the league starts afresh
    if (o.key === home.key && o.date! <= home.date) { for (const id of o.answered ?? []) answered.add(id); return o.left ?? []; } } catch { /* asks again */ }
  return [];
}
/** Who has not been in front of him yet */
export const nextAsk = (a: App = app): Ask | undefined => a.asks?.find((q) => q.id !== a.asking && !a.left?.includes(q.id));
/** At most three at a time, and never without those who may cost him a man */
export const setAsks = (asks: Ask[]): void => { const all = asks.filter((a) => !answered.has(a.id)).sort((a, b) => Number(!!b.loses) - Number(!!a.loses)), now = all.slice(0, Math.max(3, all.filter((a) => a.loses).length)); set({ asks: now, asking: now.some((a) => a.id === app.asking) ? app.asking : undefined }); };
/** He has answered: on to whoever is next */
export function leaveAsk(id: string): void { answered.add(id); keepAsks(); set({ asks: app.asks?.filter((a) => a.id !== id), asking: undefined }); set({ asking: nextAsk()?.id }); }
/** The next one with a question comes in. Whoever stood there is left open. Gives false when nobody is left, and time may move on. */
export function stepAsk(): boolean {
  if (app.live || app.working || app.passing) return false;
  const q = nextAsk(), left = app.asking ? [...(app.left ?? []), app.asking] : app.left;
  if (q && app.route.at !== 'club') go({ at: 'club' });
  set({ asking: q?.id, left });
  keepAsks();
  return !!q;
}
export async function refresh(): Promise<void> {
  const [home, clubs] = await Promise.all([call('home'), call('world')]);
  set({ home, matches: home.matches, clubs: new Map(clubs.map((c) => [c.id, c])) });
}
async function watch(live: LiveStart): Promise<void> {
  playback.start(live.beside); set({ live, now: undefined, log: [], ending: undefined });
  // a match he marked must not take changes to his team away from him: the way there is in the header
  const busy = live.watching && app.unsaved && app.route.at === 'team' && !asked;
  asked = false;
  if (!isAway() && !busy) go({ at: 'match' });
}
let asked = false;
/** Into the stands of any match that is being played, or back to his own. The news `kickoff` brings it to the screen. */
export async function lookAt(home: number): Promise<void> { asked = true; try { if (isAway()) await call('away', { on: false }); await call('live.watch', { home }); } catch (e) { asked = false; fail(e); } }
/** Out of the stands, back to his own work */
export async function leaveMatch(): Promise<void> { try { await call('live.leave'); set({ live: undefined, now: undefined, ending: undefined }); go({ at: 'club' }); await refresh(); } catch (e) { fail(e); } }
/** what comes after the ending: the next match he is called to */
let next: (() => void) | undefined;
/** The screens after a match. He may be at the next one already. */
const after = (was: LiveStart | undefined, to: Route): Promise<void> => refresh().then(() => { if (app.live !== was) return; set({ live: undefined }); if (app.route.at === 'match') go(to); }).catch(fail);
/** He has seen the ending, or enough of it */
export function endOver(): void { const e = app.ending; if (!e) return; const then = next; next = undefined; set({ ending: undefined }); void after(app.live, e.to); then?.(); }
/** He does not want to see the match he marked after all: only its result */
export async function passBy(): Promise<void> { const w = app.home?.watch; if (!w || app.working) return; try { await call('mark', { round: w.round, home: w.home, on: false }); await refresh(); await onward(); } catch (e) { fail(e); } }
/** He has said that he is away: the assistant plays his match, and his screen stays where it is */
const isAway = (): boolean => app.place?.lobby?.people.find((p) => p.id === app.place?.me)?.state === 'away';
/** Back to a match that is running. Whoever goes there takes over from the assistant. */
export async function backToMatch(): Promise<void> { try { if (isAway()) await call('away', { on: false }); go({ at: 'match' }); } catch (e) { fail(e); } }
/** Where this browser keeps the key that says who it is. Private windows may refuse. */
const KEY = 'brothers-league-key', kept = (s: () => Storage, k: string): string | undefined => { try { return s().getItem(k) ?? undefined; } catch { return undefined; } }, keep = (s: () => Storage, k: string, v: string): void => { try { s().setItem(k, v); } catch { /* he signs in again next time */ } };
export const signedIn = ({ place, key }: { place: Place; key: string }): void => { keep(() => localStorage, KEY, key); arrive(place); };
/** The newest copy of each league this browser has played on. An older one must not be played by mistake. */
const COPIES = 'brothers-league-copies';
function tooOld(place: Place): boolean {
  const l = place.lobby?.league;
  if (!l || place.host) return false;
  let all: Record<string, number> = {};
  try { all = JSON.parse(kept(() => localStorage, COPIES) ?? '{}') as Record<string, number>; } catch { /* starts again */ }
  if ((all[l.id] ?? 0) > l.copy) return true;
  if (all[l.id] !== l.copy) keep(() => localStorage, COPIES, JSON.stringify({ ...all, [l.id]: l.copy }));
  return false;
}
/** The server says where we stand: at the door, in the lobby, or in the league */
export function arrive(place: Place): void {
  const page = import.meta.url;
  if (place.reload && kept(() => sessionStorage, 'reloaded') !== page) { keep(() => sessionStorage, 'reloaded', page); location.reload(); return; }
  const old = tooOld(place);
  set({ place, old });
  if (old) { set({ home: undefined, live: undefined, ending: undefined, route: { at: 'menu' } }); return; }
  if (place.stage !== 'signed' || (place.lobby && !place.lobby.started)) { if (app.home) set({ home: undefined, live: undefined, ending: undefined, route: { at: 'menu' } }); return; }
  if (app.home) void call('home').then((h) => { set({ home: h, matches: h.matches }); if (h.live) void call('live').then(watch); else if (app.live && !app.ending) { set({ live: undefined }); if (app.route.at === 'match') go({ at: 'club' }); } }).catch(() => set({ home: undefined, live: undefined, route: { at: 'menu' } }));
  else if (!place.host) void call('home').then(enter).catch(fail);
}
/** The team screen leaves here how its changes are saved, while there are any */
let save: (() => Promise<boolean>) | undefined;
/** Changes to his team that he left without saving. `from` is the saved team they were made to. */
export interface Draft { of: string; plan: PlanLetter; sheet: Sheet; from: Sheet }
let draft: Draft | undefined;
const moment = (h: Home): string => `${h.key}/${h.year}/${h.round}`;
export function unsaved(how: (() => Promise<boolean>) | undefined, left?: Omit<Draft, 'of'>): void { save = how; draft = left && app.home && { ...left, of: moment(app.home) }; const is = !!how || !!draft; if (is !== !!app.unsaved) set({ unsaved: is }); }
export const leftDraft = (): Draft | undefined => draft;
const MEN = ['xi', 'bench', 'captain', 'penalties', 'corners'] as const;
/** His changes on top of the team as it is saved now. Where an answer to his coach has changed the men since, those men stay. */
export function onTop({ sheet, from }: Pick<Draft, 'sheet' | 'from'>, now: Sheet): Sheet {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b), out: Record<string, unknown> = { ...now }, mine = sheet as unknown as Record<string, unknown>, was = from as unknown as Record<string, unknown>, men = MEN.some((k) => !same(from[k], now[k]));
  for (const k of new Set([...Object.keys(mine), ...Object.keys(was)])) if (!same(mine[k], was[k]) && !(men && (MEN as readonly string[]).includes(k))) { if (mine[k] === undefined) delete out[k]; else out[k] = mine[k]; }
  return out as unknown as Sheet;
}
/** Ready means with the team you see, so changes are saved first. If they cannot be, you are told why. */
export async function getReady(): Promise<void> { set({ problem: undefined }); try { if (save && !(await save())) return; await call('ready', { on: true }); } catch (e) { fail(e); } }
/** The team goes in as he sees it: what he changed is saved first, also when he has left the page. False when it can't be. */
async function handIn(): Promise<boolean> {
  try {
    if (save) return await save();
    if (draft) { const d = draft, now = await call('team', { plan: d.plan }); await call('team.save', { sheet: onTop(d, now.sheet), plan: d.plan }); unsaved(undefined); }
    return true;
  } catch (e) { fail(e); return false; }
}
/** The team goes in: alone the match begins, together it begins when everybody in it is ready */
export const sendIn = (): Promise<void> => submit(isTogether() ? async () => { try { await call('ready', { on: true }); } catch (e) { fail(e); } } : kickoff);
/** To the match, or to its result */
export async function submit(run: () => Promise<void>): Promise<void> { if (app.working || app.live) return; set({ problem: undefined }); if (await handIn()) await run(); }
export async function kickoff(): Promise<void> {
  if (app.place?.lobby || app.home?.handed) return;
  if (app.live) { go({ at: 'match' }); return; }
  set({ working: true, busy: ['To the ground…', 'the teams get ready'] });
  try { playback.start(); set({ arrived: undefined }); const live = await call('kickoff'); playback.beside = live.beside; set({ live, now: undefined, log: [] }); go({ at: 'match' }); } catch (e) { fail(e); } finally { set({ working: false, busy: undefined }); }
}
/** Why time stopped: an answer, the scouts, the window. `old`: the messages he had before. */
function whyStopped(old: ReadonlySet<number>): void {
  const now = app.home!, m = now.window === undefined ? undefined : now.inbox.find((q) => !q.read && !old.has(q.id) && q.date === now.date && !/^(An offer for|Offers for) | may leave$|^Three names for you$/.test(q.subject) && (q.link === 'deals' || q.link === 'transfers' || q.link?.startsWith('player/'))), many = now.inbox.filter((q) => !q.read && !old.has(q.id) && q.date === now.date && (q.link === 'deals' || q.link?.startsWith('player/'))).length;
  const hired = m ? undefined : now.inbox.find((q) => !q.read && !old.has(q.id) && q.date === now.date && q.link?.startsWith('staff'));
  if (hired) set({ said: { text: hired.subject, does: { name: 'See my staff', run: () => { set({ said: undefined }); go(staffAt(hired.link!)); } } } });
  if (m) set({ said: { text: many > 1 ? `${m.subject}, and ${many - 1} more ${many > 2 ? 'messages' : 'message'}` : m.subject, does: { name: 'See my deals', run: () => { set({ said: undefined }); go({ at: 'transfers', tab: 'deals' }); } } } });
}
/** Moves time on. The days go by one after another on the screen, quickly. */
export async function onward(to?: string): Promise<void> {
  if (app.working || app.live || !app.home) return;
  // done with the last match: the days go by on the home screen
  if (app.route.at === 'report') go({ at: 'club' });
  set({ asking: undefined, working: true, busy: ['Time goes by…', 'one moment'], problem: undefined, said: undefined });
  const old = new Set(app.home.inbox.map((q) => q.id));
  try {
    await pass(await call('continue', to ? { to } : undefined));
    await refresh();
    whyStopped(old);
    if (app.home && beforeMatch(app.home) && app.route.at !== 'menu') go({ at: 'club' });
  } catch (e) { fail(e); } finally { set({ working: false, busy: undefined, passing: undefined }); }
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
let skipping = false;
/** The results that are still to come are all shown at once */
export const skipDays = (): void => { skipping = true; };
/** Simulates a day at a time, so that he can stop after any of them. He stays on the page and watches the calendar. */
export async function simulate(to: string, { holiday, ...choices }: { saved?: boolean; rules?: SimRules; stops?: StopKind[]; holiday?: boolean }): Promise<void> {
  if (app.working || app.live || !app.home) return;
  set({ sim: { to, holiday }, stopped: undefined, working: true, problem: undefined, said: undefined, asking: undefined, arrived: undefined });
  try {
    for (;;) {
      const got = await call('sim', { to, holiday, ...choices });
      await refresh();
      // a new season has things to show him on his home page
      if (got.turned) { go({ at: 'club' }); break; }
      if (got.why) set({ stopped: { ...got.why, date: app.home!.date, holiday } });
      // back from a holiday, he is told so even when nothing called him
      else if (holiday && (got.done || app.sim?.stopping)) set({ stopped: { text: '', link: 'club', more: 0, date: app.home!.date, holiday } });
      if (got.done || app.sim?.stopping) break;
      await pause(got.days.some((d) => d.results?.length) ? 500 : 120);
      if (app.sim?.stopping) { if (holiday) set({ stopped: { text: '', link: 'club', more: 0, date: app.home!.date, holiday } }); break; }
    }
    // the page about it is on his home page
    if (holiday) go({ at: 'club' });
  } catch (e) { fail(e); } finally { set({ sim: undefined, working: false }); }
}
export const stopSim = (): void => { if (app.sim) set({ sim: { ...app.sim, stopping: true } }); };
/** The days go by on the screen: quickly when nothing happens, more slowly when results come in */
async function pass(days: readonly DayView[]): Promise<void> {
  const scores = days.filter((d) => d.results?.length).length, quiet = Math.min(110, 900 / Math.max(1, days.length)), loud = Math.min(500, 2400 / Math.max(1, scores));
  skipping = false;
  for (const d of days.slice(0, -1)) {
    if (skipping) { const rest = days.slice(days.indexOf(d)).flatMap((q) => q.results ?? []); set({ arrived: [...(app.arrived ?? []), ...rest] }); break; }
    set({ passing: d, arrived: d.results?.length ? [...(app.arrived ?? []), ...d.results] : app.arrived });
    await pause(d.results?.length ? loud : quiet);
  }
}
export async function quick(): Promise<void> {
  if (app.working || app.live) return;
  set({ working: true, busy: ['Your match is on…', 'the result comes in a moment'] });
  try { set({ arrived: undefined }); const r: MatchReport = await call('quick'); await refresh(); go({ at: 'report', round: r.round }); } catch (e) { fail(e); } finally { set({ working: false, busy: undefined }); }
}
/** The picture runs a moment behind the server, so words wait for it too */
export const BEHIND = 180;
/** The final whistle stays on the screen for a moment */
const END = 2600;
let ending = 0;
export function begin(): void {
  { const n = (history.state as Been | null)?.n ?? 0; set({ step: n, root: n }); history.replaceState({ route: app.route, n } satisfies Been, ''); addEventListener('popstate', moved); }
  heard.frames = (b) => playback.push(b);
  heard.link = (up) => {
    set({ linked: up });
    if (up) void call('hello', { key: kept(() => localStorage, KEY), page: new URL(import.meta.url).pathname }).then(arrive).catch(fail);
  };
  heard.news = (n) => {
    if (n.type === 'place') { const was = app.place?.lobby?.started; set({ place: n.place }); if (n.place.stage !== 'signed' || !!n.place.lobby?.started !== !!was) arrive(n.place); toDressing(); return; }
    if (n.type === 'recap') { set({ recap: n.recap, clubs: new Map([...app.clubs, ...n.recap.clubs.map((c): [number, ClubView] => [c.id, c])]) }); toTop(); return; }
    // the matchday everybody waited for: each sees his own match
    if (n.type === 'played') { void refresh().then(() => { if (app.home && app.route.at !== 'menu') go({ at: 'report', round: n.round }); }).catch(fail); return; }
    // everybody was ready, and time went by to the next match of somebody here
    if (n.type === 'passing') { const old = new Set(app.home?.inbox.map((q) => q.id)); void pass(n.days).then(() => set({ passing: undefined })).then(refresh).then(() => { if (app.home && !app.live) whyStopped(old); toDressing(); }).catch(fail); return; }
    // right after the end of another match, that end is shown first
    // awards night begins for everybody at once
    if (n.type === 'moment') { if (app.home) set({ moments: [...(app.moments ?? []), n.moment] }); return; }
    if (n.type === 'gala') { if (app.home && !app.live) set({ gala: true }); return; }
    if (n.type === 'kickoff') {
      const there = () => void call('live').then(watch).catch(fail);
      if (app.home) setTimeout(() => { if (app.ending) { next = there; set({ ending: { ...app.ending, called: true } }); } else there(); }, Math.max(0, ending - performance.now()));
      return;
    }
    // as far behind as the picture, or the crowd would know before it is seen
    if (n.type === 'cues') { setTimeout(() => { if (n.home === app.live?.home) cued.to?.(n.cues); }, BEHIND); return; }
    if (n.type === 'matches') { set({ matches: n.matches }); return; }
    // when others play the matchday, the other clubs have changed too
    // while days go by on the screen, the news waits: afterwards everything is asked for anyway
    if (n.type === 'home' && app.passing) return;
    if (n.type === 'home') { if (!app.live && app.home) void (app.place?.lobby ? refresh().then(toDressing) : call('home').then((home) => set({ home }))).catch(() => undefined); return; }
    if (n.type === 'problem') { void refresh().then(() => { set({ live: undefined, matches: undefined, ending: undefined }); go({ at: 'club' }); fail(n.text); }).catch(fail); return; }
    const was = app.live;
    // the result is saved: the ending of the match on his screen, if he wants one. The rest waits until he has seen it.
    if (n.type !== 'live' && n.end && n.end.home === was?.home && app.route.at === 'match' && presentationSetting.get(isTogether()) !== 'off') {
      const { end } = n, to: Route = n.type === 'over' ? { at: 'report', round: n.report.round } : { at: 'club' };
      ending = performance.now() + BEHIND + 50; setTimeout(() => { if (app.live === was && app.route.at === 'match') set({ ending: { end, to } }); else void after(was, to); }, BEHIND + 20); return;
    }
    if (n.type !== 'live') ending = performance.now() + END;
    setTimeout(() => {
      // one that was on its way when he turned to another match
      if (n.type === 'live' && n.now.home !== app.live?.home) return;
      if (n.type === 'live') set({ now: n.now, log: n.fresh ? n.now.events : [...app.log, ...n.now.events].slice(-400) });
      else void after(was, n.type === 'over' ? { at: 'report', round: n.report.round } : { at: 'club' });
    }, n.type === 'live' ? BEHIND : END);
  };
  connect();
}
/** Where a message about staff leads */
export const staffAt = (link: string): Route => (link === 'staff/training' ? { at: 'staff', tab: 'training' } : { at: 'staff', ...(link.length > 6 && { job: link.slice(6) as StaffJob }) });
