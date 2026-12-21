/** What every screen can see. One object, replaced on each change. */
import { useSyncExternalStore } from 'react';
import { contrast, lightness, textOn } from '@bl/art';
import type { ClubView, DayView, FixtureView, Home, LiveNow, LiveStart, MatchNow, MatchReport, Place, Recap } from '@bl/server/protocol';
import { call, connect, heard } from './net.ts';
import { playback } from './match/playback.ts';

export type Route = { at: 'menu' } | { at: 'club' } | { at: 'team' } | { at: 'squad'; club?: number; player?: number } | { at: 'fixtures' } | { at: 'calendar'; month?: string } | { at: 'table'; division?: 1 | 2 } | { at: 'match' } | { at: 'report'; round: number };
export interface App { route: Route; /** a day going by after Continue */ passing?: DayView; /** results that came in while time went by, shown until the next match */ arrived?: FixtureView[]; /** whose screen this is, and the league that is being hosted */ place?: Place; /** the evening is over */ recap?: Recap; /** the file for the brother who hosts from now on */ gave?: string; /** the host has opened an older copy of the league than this browser has played on */ old?: boolean; /** the team on the screen has changes that are not saved */ unsaved?: boolean; home?: Home; clubs: Map<number, ClubView>; /** being played now, when you play together */ matches?: MatchNow[]; live?: LiveStart; now?: LiveNow; log: LiveNow['events']; problem?: string; linked: boolean; working: boolean }
let app: App = { route: { at: 'menu' }, clubs: new Map(), log: [], linked: true, working: false };
const listeners = new Set<() => void>();
export const get = (): App => app;
export const set = (change: Partial<App>): void => { app = { ...app, ...change }; for (const l of listeners) l(); };
export const useApp = (): App => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, get);
export const go = (route: Route): void => { set({ route, problem: undefined }); scrollTo(0, 0); };
export const fail = (e: unknown): void => set({ problem: e instanceof Error ? e.message : String(e), working: false });
export const clubOf = (id: number): ClubView => app.clubs.get(id)!;

/** Your club's colours paint the bar, the main button and your own row. A white club uses its second colour. */
export function paint(colours: readonly [string, string]): void {
  const [a, b] = colours, main = lightness(a) > 0.75 && contrast(b, '#fffdf8') > 1.6 ? b : a, s = document.documentElement.style;
  s.setProperty('--club', main); s.setProperty('--club-text', textOn(main));
}
export async function enter(home: Home): Promise<void> {
  const clubs = await call('world');
  set({ home, matches: home.matches, clubs: new Map(clubs.map((c) => [c.id, c])), log: [], now: undefined, live: undefined });
  paint(clubOf(home.manager.club).colours);
  go({ at: 'club' });
  if (home.live) await watch(await call('live'));
}
export async function refresh(): Promise<void> {
  const [home, clubs] = await Promise.all([call('home'), call('world')]);
  set({ home, matches: home.matches, clubs: new Map(clubs.map((c) => [c.id, c])) });
}
async function watch(live: LiveStart): Promise<void> {
  playback.start(live.beside); set({ live, now: undefined, log: [] });
  // a match he marked must not take changes to his team away from him: the way there is in the header
  const busy = live.watching && app.unsaved && !asked;
  asked = false;
  if (!isAway() && !busy) go({ at: 'match' });
}
let asked = false;
/** Into the stands of any match that is being played, or back to his own. The news `kickoff` brings it to the screen. */
export async function lookAt(home: number): Promise<void> { asked = true; try { if (isAway()) await call('away', { on: false }); await call('live.watch', { home }); } catch (e) { asked = false; fail(e); } }
/** Out of the stands, back to his own work */
export async function leaveMatch(): Promise<void> { try { await call('live.leave'); set({ live: undefined, now: undefined }); go({ at: 'club' }); await refresh(); } catch (e) { fail(e); } }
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
  if (old) { set({ home: undefined, live: undefined, route: { at: 'menu' } }); return; }
  if (place.stage !== 'signed' || (place.lobby && !place.lobby.started)) { if (app.home) set({ home: undefined, live: undefined, route: { at: 'menu' } }); return; }
  if (app.home) void call('home').then((h) => { set({ home: h, matches: h.matches }); if (h.live) void call('live').then(watch); else if (app.live) { set({ live: undefined }); if (app.route.at === 'match') go({ at: 'club' }); } }).catch(() => set({ home: undefined, live: undefined, route: { at: 'menu' } }));
  else if (!place.host) void call('home').then(enter).catch(fail);
}
/** The team screen leaves here how its changes are saved, while there are any */
let save: (() => Promise<boolean>) | undefined;
export function unsaved(how: (() => Promise<boolean>) | undefined): void { save = how; if (!!how !== !!app.unsaved) set({ unsaved: !!how }); }
/** Ready means with the team you see, so changes are saved first. If they cannot be, you are told why. */
export async function getReady(): Promise<void> { set({ problem: undefined }); try { if (save && !(await save())) return; await call('ready', { on: true }); } catch (e) { fail(e); } }
export async function kickoff(): Promise<void> {
  if (app.place?.lobby || app.home?.handed) return;
  if (app.live) { go({ at: 'match' }); return; }
  set({ working: true });
  try { playback.start(); set({ arrived: undefined }); const live = await call('kickoff'); playback.beside = live.beside; set({ live, now: undefined, log: [] }); go({ at: 'match' }); } catch (e) { fail(e); } finally { set({ working: false }); }
}
/** Moves time on. The days go by one after another on the screen, quickly. */
export async function onward(to?: string): Promise<void> {
  if (app.working || app.live || !app.home) return;
  set({ working: true, problem: undefined });
  try {
    await pass(await call('continue', to ? { to } : undefined));
    await refresh();
  } catch (e) { fail(e); } finally { set({ working: false, passing: undefined }); }
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
let skipping = false;
/** The results that are still to come are all shown at once */
export const skipDays = (): void => { skipping = true; };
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
  set({ working: true });
  try { set({ arrived: undefined }); const r: MatchReport = await call('quick'); await refresh(); go({ at: 'report', round: r.round }); } catch (e) { fail(e); } finally { set({ working: false }); }
}
/** The picture runs a moment behind the server, so words wait for it too */
export const BEHIND = 180;
/** The final whistle stays on the screen for a moment */
const END = 2600;
let ending = 0;
export function begin(): void {
  heard.frames = (b) => playback.push(b);
  heard.link = (up) => {
    set({ linked: up });
    if (up) void call('hello', { key: kept(() => localStorage, KEY), page: new URL(import.meta.url).pathname }).then(arrive).catch(fail);
  };
  heard.news = (n) => {
    if (n.type === 'place') { const was = app.place?.lobby?.started; set({ place: n.place }); if (n.place.stage !== 'signed' || !!n.place.lobby?.started !== !!was) arrive(n.place); return; }
    if (n.type === 'recap') { set({ recap: n.recap, clubs: new Map([...app.clubs, ...n.recap.clubs.map((c): [number, ClubView] => [c.id, c])]) }); scrollTo(0, 0); return; }
    // the matchday everybody waited for: each sees his own match
    if (n.type === 'played') { void refresh().then(() => { if (app.home && app.route.at !== 'menu') go({ at: 'report', round: n.round }); }).catch(fail); return; }
    // everybody was ready, and time went by to the next match of somebody here
    if (n.type === 'passing') { void pass(n.days).then(() => set({ passing: undefined })).then(refresh).catch(fail); return; }
    // right after the end of another match, that end is shown first
    if (n.type === 'kickoff') { if (app.home) setTimeout(() => void call('live').then(watch).catch(fail), Math.max(0, ending - performance.now())); return; }
    if (n.type === 'matches') { set({ matches: n.matches }); return; }
    // when others play the matchday, the other clubs have changed too
    if (n.type === 'home') { if (!app.live && app.home) void (app.place?.lobby ? refresh() : call('home').then((home) => set({ home }))).catch(() => undefined); return; }
    if (n.type === 'problem') { void refresh().then(() => { set({ live: undefined, matches: undefined }); go({ at: 'club' }); fail(n.text); }).catch(fail); return; }
    const was = app.live;
    if (n.type !== 'live') ending = performance.now() + END;
    setTimeout(() => {
      // one that was on its way when he turned to another match
      if (n.type === 'live' && n.now.home !== app.live?.home) return;
      if (n.type === 'live') set({ now: n.now, log: n.fresh ? n.now.events : [...app.log, ...n.now.events].slice(-400) });
      else void refresh().then(() => {
        // he may be at the next match already
        if (app.live !== was) return;
        set({ live: undefined });
        if (app.route.at === 'match') go(n.type === 'over' ? { at: 'report', round: n.report.round } : { at: 'club' });
      }).catch(fail);
    }, n.type === 'live' ? BEHIND : END);
  };
  connect();
}
