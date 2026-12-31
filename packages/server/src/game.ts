import { noWord, pledges } from './pledges.ts';
import { crowdShare, type MyMatch, live as onTv, lost, monthGate, PRICES, priceOf as ticketOf, setPrice, shareAt, shirtsOf, standing } from './matchday.ts';
import { playPast } from './past.ts';
/** The game: holds the running save, checks every command, and is the only thing that writes to it. */
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { awayChoice, badged, type Badge, keeperKit, type Kits, type Look, makeBadges, makeKits, makeLook, type Wear, wearOf } from '@bl/art';
import { believes, isCoach, JOBS, edgeIn, lineOf, pickLineup, leftOf, monthOf, academyUpkeep, WORKS, SIDES, type StandSide, interestOn, MONEY, coachOf, type Club as WorldClub, knownFor,
  ageAt, cast, FIGURES, CROWN, LEAGUE, CALL_IDS, noPlans, PLAN_KEYS, type Rule, rulesProblem, assistantPlayers, assistantSheet, atLeast, movers, monthsLeft, barred, beginRound, billOf, BREAK, choiceOf, daysAfter, daysBetween, firstClauses, lastHalf, renewNeeded, ROUNDS, firstContracts, firstPurses, ideaChoices, type Fixture, type Given, juneMoney, junePurses, nextContracts, outlook, shiftPurse, shownOf, stancesOf, type Stance, windowOn, forecast, matchWeather, pitchWords, readyMatches, wearersIn, weatherOn, type Club, closeRound, clubOvr, describe, explain, fixRoles, kickoffs, known, lastRound, mainReason, makeWorld, type Match, minuteAt, minutesBetween, byDate, CUP, cupName, cupOf, cupPrize, cupSeason, cupStep, cupWinner, drawCup, drawEuro, EURO, euroSeason, finalGround, giantOf, isCup, isEuro, isFinal, LONGEST, nextTies, qualified, roundName, type Seasons, tiesOf, weekAbroad, withGiants, punished, winnerOf, openRound, ovrOf, type Played, type PlayerSeason, PRESETS, type PresetId, rate, type Ready, type Reason, repair, type Season, type Sheet, sheetProblems, SHIFT, showing, showingAt, type Side, type Slot, slotsOf, startSeason, tableOf, teamTonight, timesOf, turnDay, turnYear, understanding, usualScores, useEconomy, wallAt, WHISTLE, type World, startOf, clinched, startMoney, developWeek } from '@bl/engine';
import { createRng, type Player, type Position, POSITIONS, UNIT_OF } from '@bl/shared';
import { aboutThem } from './theirs.ts';
import { countsOf, forMatch, PROFILE, readTactic } from '@bl/engine';
import { paperOf } from './paper.ts';
import { exportText, type Scope, SCOPES } from './export.ts';
import { answerBrother, askedOf } from './brothers.ts';
import { busy, clubsTrade } from './clubs.ts';
import { bought, dress, fashionView, market } from './fashion.ts';
import { lookBack, recordFor, signs } from './lookback.ts';
import { doing } from './doing.ts';
import { faceOf, heard, meetPeople, personAt, remember, roomOf, SIGNS, staffPage, workedOn, worthOf } from './people.ts';
import { FOOTBALL, type FootballJob, MONEY_JOBS, type MoneyJob, slips, type StaffJob, TASKS, TRAINING, usualOut } from '@bl/engine';
import type { SponsorsView, AheadView, DealForm, JobsPage, StaffPage, TrainingPage, SimRules, SimStep, StopKind, BackPlace, BackReport } from './protocol.ts';
import { adviceOn, answerOffers, big, buysTold, fixLimits, handled, hisOffers, type Moved, moneyDay, moneyDue, setLimits, simRules, wakes } from './purse.ts';
import { answerAsk, asksOf, comeFor, newHeads, offerAway, othersFor, settleMoves, wishes } from './ambition.ts';
import { answerStaff, backStaff, dismiss, offerStaff, payStaff, type StaffLetter, staffMonth, staffYear, wagesOf } from './hiring.ts';
import { eyesOf, fameOf, goes, guessed, habits, joins, knows, ownLevel, staffOn, viewOn, weeksOn } from './staff.ts';
import { adviceOf, analystNames, briefFor, names as namesFor } from './brief.ts';
import { yearsOf, dropProfile, follow, followed, followsOf, keepProfile, profilesOf, recruitOf, reports, starPlayer, watchPlayer, userWatchOf, SCOUT_FOLLOWS } from './recruit.ts';
import { lookAhead } from './ahead.ts';
import { ensureSponsors, groundName, juneSponsors, lapse, sign, sponsorshipOf, sponsorsOf, sponsorsView, turnSponsors, wearSponsors } from './sponsors.ts';
import { build, seatsOf, standsOf, worksDone, worksOf, worksView } from './works.ts';
import type { YouthView } from './protocol.ts';
import { ensureYouth, intakeWork, youthAct, youthAnswer, youthApproach, youthLook, youthPath, youthStaff, youthDay, youthEnd, youthIntake, youthMonth, youthSquad, youthView } from './youth.ts';
import { debtMonth, debtView, forcedSale, paidUp } from './debt.ts';
import { dayAway, leaving, planAway, planOf, report, returnAway, returned, type Away, type AwayPlan } from './back.ts';
import { before, news } from './stops.ts';
import { answers, asideOf, buyers, cash, dayOf, dealsOf, fillAbroad, fillFree, formFor, type Man, manOf, mindAt, noNames, offer, openNow, priceOf, seatOf, type Letter, waits } from './buying.ts';
import { backToUsual, beforeMatch, borrowed, type Coming, decide, didLately, forget, handOf, ideasFor, jobsPage, monday, notices, setHand } from './jobs.ts';
import { january, nearlyBack, outcome, playsEarly, setback, setFocus, setSpecial, trainedAll, trainingPage } from './training.ts';
import { endLessons, lessonsDue, teach, teaching } from './teaching.ts';
import { buyLoan, lending, loansDue, loansOn, noLoan, recall, toLend } from './loans.ts';
import { answerBid, atStake, bidLetter, keepForm, list, mayMove, mustSell, newBids, release, renew, running, settleBids, summerMoves } from './selling.ts';
import { Crew } from './crew.ts';
import { backupSave, type Db, openSave } from './db.ts';
import { Day, type Presence } from './day.ts';
import { copiesIn, type Copy, copyOf, outFolder, outName, settle, takeBack, writeOut, wrongWith } from './handover.ts';
import { LIVE, LiveMatch } from './live.ts';
import { chancesOf } from './moves.ts';
import { recordOf } from './working.ts';
import { bestOf } from './best.ts';
import { type CoachView, type Cue, FRAME } from './protocol.ts';
import type { AwardId, AwardRow, PaperView, ClubView, CupView, TieEnd, Command, Commands, DayView, Ending, EndView, FixtureView, Home, LineCard, LiveNow, LivePlayer, LiveStart, MailView, MarketRow, MoneyView, ParadeView, GalaView, SmallMoment, Price, MatchNow, MatchReport, Missed, OpponentReport, OtherNow, PlanLabel, PlayerCard, PlayerRow, Recap, ReportPlayer, SaveInfo, Status, SummerMan, SummerView, TableLine, TeamView, TonightView } from './protocol.ts';
import { dockSeasons, saveGround, saveManagers, monthsOf, lastDeals, type Deal, type Offer, createSave, countIn, CURRENT, dateOf, deviceSeat, hourOf, loadState, type Mail, markOf, markRead, matchKey, joinGiants, saveDevice, saveMark, saveShape, saveFree, saveMatchday, savePast, saveMoney, saveMail, saveMorning, saveOffer, savePin, savePurse, saveSeen, saveDress, saveSettings, saveSheets, type Seat, standLevel, type State, saveToday, saveTurn, careerOf, numbersFor, pastSeasons, summerSeen, todayOf, saveDevelopment } from './store.ts';
import { allAwards, allPhotos, savePhoto, awarded, awardsOf, awardsFor, saveAwards, seasonOver } from './awards.ts';
import { newKits, redress, wardrobe } from './kits.ts';

/** A mistake by the person, not by the program. The screen shows the message as it is. */
export class Refused extends Error {}
const no = (message: string): never => { throw new Refused(message); };
/** What the server tells every screen without being asked */
const labels = (me: Seat): PlanLabel[] => PLAN_KEYS.map((key) => { const x = key === me.plans.on ? me.sheet : me.plans.others[key]; return { key, name: me.plans.names[key] ?? `Plan ${key}`, ...(x && { shape: describe(x) }) }; });
/** A team the assistant picked, with the manager's own order for a shoot-out: whoever does not play drops out of it by himself */
const sameTakers = (made: Sheet, old: Sheet): Sheet => ({ ...made, ...(old.shootout && { shootout: old.shootout }) });
export type News = { type: 'home' } | { type: 'gala' } | { type: 'moment'; moment: SmallMoment } | { type: 'live'; now: LiveNow } | { type: 'frames'; data: ArrayBuffer } | { type: 'cues'; home: number; cues: Cue[] } | { type: 'over'; report: MatchReport; /** none when he was not looking at a match */ end?: Ending } | { type: 'played'; round: number } | /** time went by while everybody was ready: results came in */ { type: 'passing'; days: DayView[] } | /** the match has begun: ask for it */ { type: 'kickoff' } | /** the match he watched is over */ { type: 'ended'; end?: Ending } | /** what is being played now. Empty when nothing is. */ { type: 'matches'; matches: MatchNow[] } | { type: 'problem'; text: string; detail?: string };
/** seasons a man must have been with a manager, unless he was there from the start, to be carried off */
const STAYED = 3;
const round1 = (v: number) => Math.round(v * 10) / 10 + 0;
/** A save from before weekly development has no per-player marker. Bring that season up to its saved date once. */
function catchUpDevelopment(db: Db, s: State): void {
  if (s.seasons.some((x) => [...x.players.values()].some((p) => p.developmentStart !== undefined))) return;
  const from = Date.parse(`${turnDay(s.world.year - 1)}T12:00:00Z`), through = Date.parse(`${s.today}T12:00:00Z`), weeks = Math.max(0, Math.floor((through - from) / (7 * 86_400_000)));
  if (!weeks) return;
  const trained = trainedAll(s);
  for (let i = 0; i < weeks; i++) developWeek(s.world, s.seasons, trained);
  saveDevelopment(db, s);
}
/** A manager and his own match. Two brothers who meet share the match, not the view. */
interface View { me: Seat; side: Side; live: LiveMatch; ready: Ready; start: LiveStart; /** his team at the kick-off, and who could not play */ kick: { sheet: Sheet; out: number[]; away?: true } }
/** What one person's screens show: his own match, or one he watches from the stands. Whoever looks at nothing has no eye. */
interface Eye { me: Seat; on: { live: LiveMatch; ready: Ready }; /** he has been told that it is over */ told?: boolean; /** nothing is sent until his screen has asked for the other match */ hold?: boolean; /** the celebration whose extra pictures he has */ party?: LiveMatch['party']; seen: number; sent: number; /** how far the picture was when he was last told what the crowd reacts to */ heard?: number; again?: boolean; lastNow: number }
/** One kick-off time of a matchday weekend, and the matches that start then */
interface Moment { round: number; date: string; at: number; games: { x: Season; f: Fixture }[] }
interface Playing { /** when the clock last moved, on this computer's own clock. The screens need the moment itself: how long the work after it took must not show in the picture. */ moved?: number; /** the assistant picked their team */ away?: ReadonlySet<number>; views: View[]; eyes: Eye[]; /** the matches on the clock: those of managers, and any other that somebody watches */ lives: Map<Ready, LiveMatch>; moment: Moment; readies: Ready[]; /** every match of the round, in the order the screens were given them */ round: { x: Season; f: Fixture }[]; done: Map<Ready, Match>; all: Promise<void>; timer?: ReturnType<typeof setInterval>; /** on the shared clock */ day?: Day; /** playing alone, he has paused */ held?: boolean; /** when everybody heard last what is being played, and what they heard */ list?: { at: number; text: string }; /** the league was closed before the end */ stop?: () => void }
/** Somebody who wants a club in a new league */
export interface Person { name: string; club: number; g: 'm' | 'f'; face: number; wear?: Wear; pin?: string }
/** The first seat: whoever started the league, and the only one in single player. The league may be hosted by another one since: `Game.host`. */
export const HOST = 1;
/** 9 in the morning: where a day without a match starts */
const MORNING = 540;
const MOST = 3, HOSTS: ReadonlySet<Command> = new Set<Command>(['saves', 'clubs', 'new', 'open', 'close', 'kickoff', 'quick', 'sim', 'protect']), WRITES: ReadonlySet<Command> = new Set<Command>(['youth.path', 'youth.look', 'youth.act', 'youth.approach', 'youth.answer', 'sponsor.sign', 'sponsor.price', 'cup.photo', 'club.dress', 'team.save', 'preset.save', 'preset.delete', 'kickoff', 'quick', 'sim', 'back.seen', 'seen', 'summer.seen', 'continue', 'mark', 'offer', 'offer.back', 'scouts', 'renew', 'list', 'release', 'bid', 'lending', 'teach', 'recall', 'loan.buy', 'protect', 'budget', 'build', 'profile.save', 'profile.delete', 'follow', 'watchPlayer', 'star', 'jobs.set', 'jobs.limits', 'jobs.answer', 'training.focus', 'training.special', 'early', 'staff.offer', 'staff.answer', 'staff.back', 'staff.sack']);

const fileFor = (title: string): string => `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'save'}-${Date.now().toString(36)}.sqlite`;
/** Existing uncommitted cash is moved out of the transfer allowance and into the bank, without adding money. */
function seedBank(s: State): boolean {
  let changed = false; const initialized = (s.settings.bankInitialized ??= {}), bank = (s.settings.bankBalance ??= {});
  for (const me of s.seats) {
    if (initialized[me.id]) continue;
    const purse = s.purses.get(me.club); if (!purse) continue;
    const reserved = s.settings.academyReserve?.[me.id] ?? 0, committed = asideOf(me).money, opening = Math.max(0, purse.money - reserved - committed);
    bank[me.id] = (bank[me.id] ?? 0) + opening; initialized[me.id] = true;
    if (opening) s.purses.set(me.club, { ...purse, money: purse.money - opening });
    changed = true;
  }
  return changed;
}

/** Somebody of a club's staff, from the key he is drawn by */
const faceBy = (key: string): NonNullable<MailView['face']> => { const { g, age, nationality } = cast(key); return { look: makeLook(`staff/${key}`, nationality, age, g), g, age }; };
export class Game {
  readonly folder: string; readonly crew: Crew;
  /** without `to`, the news is for everybody */
  tell: (n: News, to?: number) => void = () => {};
  #db: Db | undefined; #s: State | undefined; #file = '';
  #playing: Playing | undefined;
  #busy = false;
  constructor(folder: string, crew = new Crew()) { this.folder = folder; this.crew = crew; mkdirSync(folder, { recursive: true }); }

  /** Whose computer this is. Only he opens, closes and starts leagues. */
  get host(): number { return this.#s?.host ?? HOST; }
  /** `who` is the seat of the asker. It comes from the connection, never from the message. */
  async run<K extends Command>(cmd: K, args: Commands[K][0], who = this.host): Promise<Commands[K][1]> {
    const f = Object.hasOwn(this.#commands, cmd) ? this.#commands[cmd] : undefined;
    if (!f) return no('Unknown command');
    if (who !== this.host && HOSTS.has(cmd)) return no('Only the host can do that');
    if (this.#s?.handed && WRITES.has(cmd)) return no(`This league was handed to ${this.#me(this.#s.handed).name}. Here you can only look at it.`);
    return (await f(args, who)) as Commands[K][1];
  }
  #commands: { [K in Command]: (a: Commands[K][0], who: number) => Commands[K][1] | Promise<Commands[K][1]> } = {
    saves: () => this.#saves(),
    clubs: ({ seed }) => this.preview(seed),
    new: (a) => { this.create(a.name, a.seed, [{ name: a.manager, club: a.club, g: a.g, face: a.face, wear: a.wear }]); return this.#home(this.#me(HOST)); },
    open: ({ file }) => this.#open(file),
    close: () => { this.#shut(); return null; },
    home: (_, who) => this.#home(this.#me(who)),
    world: () => { const s = this.#state(); return this.#clubViews(s.world, s.seasons, s); },
    squad: (a, who) => { const me = this.#me(who), id = a?.club ?? me.club; const eyes = eyesOf(this.#state(), me); return this.#club(id).squad.map((p) => this.#row(me, p, id === me.club, eyes)); },
    player: ({ id }, who) => { const me = this.#me(who), card = this.#card(me, id), man = manOf(this.#state(), Number(id))!, sold = Math.round(shirtsOf(this.#state(), me, this.#own(me)).man(man.p, man.own.memory) / 1000) * 1000; return sold > 0 ? { ...card, shirts: sold } : card; },
    numbers: ({ id, year, team, rivals }) => { manOf(this.#state(), Number(id)) ?? no('That player does not exist'); return numbersFor(this.#db!, Number(id), { ...(year !== undefined && { year: Number(year) }), team: !!team, rivals: !!rivals }); },
    market: (_, who) => this.#market(this.#me(who)),
    shortlist: (_, who) => { const me = this.#me(who), ids = new Set(this.#state().settings.shortlisted?.[me.id] ?? []); return this.#market(me).filter((p) => ids.has(p.id)); },
    recruit: (a, who) => recruitOf(this.#db!, this.#state(), this.#me(who), a?.year === undefined ? undefined : Number(a.year)),
    'profile.save': (a, who) => { const s = this.#state(), got = keepProfile(s, this.#me(who), a); if (typeof got === 'string') return no(got); saveSettings(this.#db!, s); return got; },
    'profile.delete': ({ id }, who) => { const s = this.#state(), got = dropProfile(s, this.#me(who), Number(id)); saveSettings(this.#db!, s); return got; },
    record: (_, who) => recordFor(this.#db!, this.#state(), this.#me(who)),
    brief: (a, who) => { const s = this.#state(), got = briefFor(s, this.#me(who), this.#strong, a?.briefs, this.#db!); if (!s.handed) saveSettings(this.#db!, s); return got; },
    follow: ({ player, on }, who) => { const s = this.#state(), me = this.#me(who), wrong = follow(s, me, Number(player), !!on); if (wrong) return no(wrong); saveSettings(this.#db!, s); return followsOf(s, me); },
    watchPlayer: ({ player, on }, who) => { const s = this.#state(), me = this.#me(who), wrong = watchPlayer(s, me, Number(player), !!on); if (wrong) return no(wrong); saveSettings(this.#db!, s); return s.settings.userWatched?.[me.id] ?? []; },
    userWatch: (_, who) => userWatchOf(this.#state(), this.#me(who)),
    star: ({ player, on }, who) => { const s = this.#state(), me = this.#me(who), wrong = starPlayer(s, me, Number(player), !!on); if (wrong) return no(wrong); saveSettings(this.#db!, s); return s.settings.shortlisted?.[me.id] ?? []; },
    money: (_, who) => this.#books(this.#me(who)),
    ahead: (_, who) => this.#forecast(this.#me(who)) ?? null,
    sponsors: (_, who) => { lapse(this.#state()); return this.#deals2(this.#me(who)); },
    'sponsor.price': ({ level }, who) => {
      const s = this.#state(), me = this.#me(who);
      if (this.#playing || this.#busy) no('A match is being played');
      if (s.handed) no('This league was handed over');
      const wrong = setPrice(s, me, this.#own(me), level); if (wrong) no(wrong);
      saveSettings(this.#db!, s); this.tell({ type: 'home' });
      return this.#deals2(me);
    },
    'sponsor.sign': ({ slot, pick }, who) => {
      const s = this.#state(), me = this.#me(who);
      if (this.#playing || this.#busy) no('A match is being played');
      if (s.handed) no('This league was handed over');
      this.#flush(); lapse(s);
      const got = sign(s, me, slot, Number(pick)); if (typeof got === 'string') return no(got);
      wearSponsors(s); saveDress(this.#db!, s, me.club); saveMoney(this.#db!, s); saveSettings(this.#db!, s); this.tell({ type: 'home' });
      return this.#deals2(me);
    },
    budget: ({ wages, staff, scouting, academyReserve, topUp = 0, bank: nextBankArg, transfers: nextTransfersArg }, who) => {
      const me = this.#me(who), s = this.#state(), club = this.#own(me).clubs.get(me.club)!, purse = s.purses.get(me.club)!, aside = asideOf(me), reserve = s.settings.academyReserve?.[me.id] ?? 0;
      const bank = s.settings.bankBalance?.[me.id] ?? 0, r = roomOf(s, me), staffNow = r.money!;
      const scoutingCommitted = r.people.filter((p) => p.job === 'scout' || p.job === 'analyst').reduce((n, p) => n + p.wage, 0);
      const totalStaffCommitted = wagesOf(r), nonScoutCommitted = Math.max(0, totalStaffCommitted - scoutingCommitted);
      const currentScouting = s.settings.scoutingAllocation?.[me.id] ?? scoutingCommitted;
      // Full flexible reallocation mode: any bucket <-> any bucket, conserving total club funds.
      if (nextBankArg !== undefined || nextTransfersArg !== undefined) {
        const oldTransfers = purse.money - reserve;
        const nextBank = nextBankArg === undefined ? bank : Number(nextBankArg);
        const nextTransfers = nextTransfersArg === undefined ? oldTransfers : Number(nextTransfersArg);
        const nextWages = Number(wages);
        const nextAcademy = academyReserve === undefined ? reserve : Number(academyReserve);
        const nextStaffBudget = staff === undefined ? staffNow.budget : Number(staff);
        const nextScouting = scouting === undefined ? currentScouting : Number(scouting);
        if (![nextBank, nextTransfers, nextWages, nextAcademy, nextStaffBudget, nextScouting].every((v) => Number.isSafeInteger(v))) return no('Choose whole amounts for every budget');
        if (nextBank < Math.min(0, bank)) return no('Bank balance cannot go below zero');
        if (nextTransfers < Math.min(oldTransfers, aside.money)) return no(`Open offers need at least ${cash(aside.money)} in the transfer budget`);
        const minWages = Math.min(purse.wages, billOf(club, s.contracts) + aside.wages);
        if (nextWages < minWages) return no(`Your wage bill and open offers need at least ${cash(minWages)} a month`);
        if (nextAcademy < 0) return no('Academy reserve cannot be negative');
        if (nextScouting < scoutingCommitted) return no(`Scouting must cover current scout and analyst contracts (${cash(scoutingCommitted)}/year)`);
        if (nextStaffBudget - nextScouting < nonScoutCommitted) return no(`Staff must cover current coaching and medical contracts (${cash(nonScoutCommitted)}/year)`);
        if (nextStaffBudget < 0 || nextStaffBudget > 1e9) return no('Choose a whole staff budget');
        const oldTotal = bank + oldTransfers + purse.wages * 12 + staffNow.budget + reserve;
        const newTotal = nextBank + nextTransfers + nextWages * 12 + nextStaffBudget + nextAcademy;
        if (newTotal !== oldTotal) return no('Allocations must add up to your total club funds');
        const committedDue = Math.ceil(totalStaffCommitted * monthsLeft(s.today) / 12);
        const nextLeft = staffNow.left + Math.round((nextStaffBudget - staffNow.budget) * monthsLeft(s.today) / 12);
        if (nextLeft < committedDue || nextStaffBudget < totalStaffCommitted) return no(`The staff budget must cover current contracts (${cash(committedDue)} still due)`);
        const nextPurse = { ...purse, money: nextTransfers + nextAcademy, wages: nextWages };
        s.purses.set(me.club, nextPurse);
        (s.settings.bankBalance ??= {})[me.id] = nextBank;
        (s.settings.academyReserve ??= {})[me.id] = nextAcademy;
        (s.settings.scoutingAllocation ??= {})[me.id] = nextScouting;
        staffNow.budget = nextStaffBudget; staffNow.left = nextLeft; (s.settings.staffAllocation ??= {})[me.id] = nextStaffBudget;
        savePurse(this.#db!, me.club, nextPurse); saveSettings(this.#db!, s);
        return this.#books(me);
      }
      if (!Number.isSafeInteger(topUp) || topUp < 0 || topUp > bank) return no('Choose an amount available in the bank');
      const nextReserve = academyReserve === undefined ? reserve : Number(academyReserve);
      if (!Number.isSafeInteger(nextReserve) || nextReserve < 0 || nextReserve > purse.money - aside.money) return no('The academy reserve must fit the money you have');
      const minWages = billOf(club, s.contracts) + aside.wages, shifted = shiftPurse(purse, Number(wages), aside.money + nextReserve, minWages);
      if (typeof shifted === 'string') return no(shifted);
      const next = { ...shifted, money: shifted.money + topUp };
      const nextStaffBudget = staff === undefined ? staffNow.budget : Number(staff), nextScouting = scouting === undefined ? currentScouting : Number(scouting);
      if (!Number.isSafeInteger(nextScouting) || nextScouting < scoutingCommitted || nextScouting > nextStaffBudget) return no('The scouting allocation must cover your scout and analyst and fit inside the staff budget');
      if (staff !== undefined) {
        const amount = Number(staff), committed = Math.ceil(totalStaffCommitted * monthsLeft(s.today) / 12);
        if (!Number.isSafeInteger(amount) || amount < 0 || amount > 1e9) return no('Choose a whole staff budget');
        const left = staffNow.left + Math.round((amount - staffNow.budget) * monthsLeft(s.today) / 12);
        if (left < committed || amount < totalStaffCommitted) return no(`The staff budget must cover current contracts (${cash(committed)} still due)`);
        const additional = Math.max(0, amount - staffNow.budget) + Math.max(0, nextReserve - reserve);
        if (additional > Math.max(0, next.money - aside.money - reserve)) return no('That allocation is more than the club has left to assign');
        staffNow.budget = amount; staffNow.left = left; (s.settings.staffAllocation ??= {})[me.id] = amount;
      }
      s.purses.set(me.club, next);
      (s.settings.bankBalance ??= {})[me.id] = bank - topUp;
      (s.settings.academyReserve ??= {})[me.id] = nextReserve;
      (s.settings.scoutingAllocation ??= {})[me.id] = nextScouting;
      savePurse(this.#db!, me.club, next); saveSettings(this.#db!, s);
      return this.#books(me);
    },
    works: (_, who) => worksView(this.#state(), this.#me(who)),
    youth: (_, who) => youthView(this.#state(), this.#me(who)),
    'youth.path': ({ player, ...a }, who) => this.#academy(who, (s, me) => youthPath(s, me, Number(player), a)),
    'youth.look': (a, who) => this.#academy(who, (s, me) => youthLook(s, me, a)),
    'youth.approach': ({ seat, player }, who) => { const s = this.#state(), me = this.#me(who), got = youthApproach(s, me, Number(seat), Number(player)); if (got.wrong) return no(got.wrong); if (got.letter) this.#mail(s, this.#me(got.letter.to), me.name, got.letter.subject, got.letter.body, got.letter.link); saveSettings(this.#db!, s); this.tell({ type: 'home' }); return youthView(s, me); },
    'youth.answer': ({ id, choice }, who) => { const s = this.#state(), me = this.#me(who), got = youthAnswer(s, me, String(id), choice); if (got.wrong) return no(got.wrong); if (got.deal) saveMorning(this.#db!, s, [], [got.deal]); saveMoney(this.#db!, s); saveSettings(this.#db!, s); if (got.went) { const other = s.seats.find((q) => q.id === got.from), destination = got.club ?? other?.name ?? 'the other club'; if (other) this.#mail(s, other, me.name, 'A boy has joined your academy', `He chose to join you. You paid ${cash(got.fee ?? 0)} compensation.`, 'academy'); this.#mail(s, me, 'Head of Youth', 'He chose to leave', `He joined ${destination} for ${cash(got.fee ?? 0)} compensation.`, 'academy'); } else if (got.went === false) this.#mail(s, me, 'Head of Youth', 'He chose to stay', 'He has decided to stay in your academy.', 'academy'); this.tell({ type: 'home' }); return youthView(s, me); },
    'youth.act': ({ player, what }, who) => { const s = this.#state(), me = this.#me(who); this.#flush(); const { wrong, moved } = youthAct(s, me, player, what); if (wrong) return no(wrong); if (moved) { this.#ovrs = new WeakMap(); saveMorning(this.#db!, s, [], [moved]); } saveSettings(this.#db!, s); this.tell({ type: 'home' }); return youthView(s, me); },
    build: ({ what }, who) => { const s = this.#state(), me = this.#me(who), wrong = build(s, me, what); if (wrong) return no(wrong); saveMoney(this.#db!, s); saveSettings(this.#db!, s); return worksView(s, me); },
    deal: ({ player, promise }, who) => this.#form_(this.#me(who), player, promise === undefined ? undefined : !!promise && !noWord(this.#state(), this.#me(who))),
    offer: ({ player, fee, wage, ends, clause, summer, loan, buy, give, also, promise }, who) => {
      const s = this.#state(), me = this.#me(who), mine = ((s.settings.places ??= {})[me.id] ??= {}), was = mine[Number(player)];
      if (promise !== undefined) { if (promise && noWord(s, me)) return no('You broke a promise this season. Nobody takes your word on a place again until the next.'); if (promise) mine[Number(player)] = was ?? {}; else delete mine[Number(player)]; }
      const got = offer(s, me, { player: Number(player), fee: Number(fee), wage: Number(wage), ends: String(ends), clause: !!clause, summer: !!summer, ...(loan !== undefined && { loan: Number(loan) }), ...(buy && { buy }), ...(Array.isArray(give) && { give: give.map(Number) }), ...(also !== undefined && { also: Number(also) }) }, this.#strong);
      if (typeof got === 'string') { if (was) mine[Number(player)] = was; else delete mine[Number(player)]; return no(got); }
      saveSettings(this.#db!, s);
      for (const o of [got.old, got.made]) if (o) saveOffer(this.#db!, me, o);
      this.#others(me);
      return this.#form_(me, got.made.player);
    },
    'offer.back': ({ id }, who) => { const me = this.#me(who), o = me.offers.find((q) => q.id === id && waits(q)) ?? no('That offer has been answered'); o.state = 'back'; saveOffer(this.#db!, me, o); this.#others(me); return null; },
    keep: ({ player }, who) => { const got = keepForm(this.#state(), this.#me(who), Number(player), this.#strong); return typeof got === 'string' ? no(got) : got; },
    renew: ({ player, wage, ends, clause }, who) => (({ signed, text }) => ({ signed, text }))(this.#keeping(who, (s, me) => renew(s, me, { player: Number(player), wage: Number(wage), ends: String(ends), clause: !!clause }, this.#strong))),
    list: ({ player, price }, who) => { this.#keeping(who, (s, me) => list(s, me, Number(player), price === null ? null : Number(price)) ?? {}); return null; },
    teach: ({ player, trait }, who) => { this.#keeping(who, (s, me) => teach(s, me, Number(player), trait) ?? {}); return null; },
    lending: ({ player, on }, who) => { this.#keeping(who, (s, me) => lending(s, me, Number(player), !!on) ?? {}); return null; },
    recall: ({ player }, who) => ({ text: this.#keeping(who, (s, me) => recall(s, me, Number(player))).text }),
    'loan.buy': ({ player }, who) => this.#keeping(who, (s, me) => buyLoan(s, me, Number(player))),
    release: ({ player }, who) => ({ text: this.#keeping(who, (s, me) => release(s, me, Number(player), this.#strong)).text }),
    bid: ({ id, answer, brother }, who) => { const say = answer === 'yes' || answer === 'no' ? answer : Number(answer); return { text: this.#keeping(who, (s, me): string | { text: string; deals: Deal[] } => (brother ? answerBrother(s, me, Number(id), say, this.#strong) : answerBid(s, me, Number(id), say))).text }; },
    protect: ({ on }) => { const s = this.#state(); s.settings.free = !on; saveSettings(this.#db!, s); this.tell({ type: 'home' }); return null; },
    deals: (_, who) => { const s = this.#state(); return { ...dealsOf(s, this.#me(who), this.#strong), ...(s.seats.length > 1 && { done: lastDeals(this.#db!, s.seats.map((h) => h.club)) }) }; },
    jobs: (_, who) => jobsPage(this.#state(), this.#me(who)),
    'jobs.set': (a, who) => {
      if ('job' in a && MONEY_JOBS.includes(a.job as MoneyJob)) return this.#purse(who, (s, me) => { const job = a.job as MoneyJob, had = handOf(roomOf(s, me), job), wrong = setHand(s, me, job, a.to); if (wrong) return wrong; if (a.to === 'me' || had === a.to) return undefined; fixLimits(s, me, job); return moneyDay(s, me, this.#strong, job); });
      const list = 'all' in a ? FOOTBALL.map((job) => ({ job, to: a.all ? 'he' as const : TASKS[job].first })) : [{ job: a.job as FootballJob, to: a.to }];
      return this.#handing(who, (s, me) => { for (const { job, to } of list) { const had = TASKS[job] && handOf(roomOf(s, me), job), wrong = setHand(s, me, job, to); if (wrong) return wrong; if (to !== 'me' && had !== to) this.#works(s, me, job); } return undefined; });
    },
    'jobs.limits': ({ job, limits }, who) => this.#purse(who, (s, me) => setLimits(s, me, job, limits as Record<string, unknown>)),
    'jobs.answer': ({ id, yes }, who) => { this.#purse(who, (s, me) => decide(s, me, Number(id), !!yes, this.#strong)); return null; },
    training: (_, who) => this.#trainingPage(this.#me(who)),
    'training.focus': ({ job, focus }, who) => { this.#hiring(who, (s, me) => setFocus(s, me, job, focus)); return this.#trainingPage(this.#me(who)); },
    'training.special': (a, who) => { this.#hiring(who, (s, me) => setSpecial(s, me, a)); return this.#trainingPage(this.#me(who)); },
    early: ({ player }, who) => { this.#hiring(who, (s, me) => { const wrong = playsEarly(s, me, Number(player)); if (!wrong) saveShape(this.#db!, this.#own(me), Number(player)); return wrong; }); return null; },
    staff: (_, who) => { const me = this.#me(who); return this.#staffPage(me); },
    'staff.offer': (a, who) => { const page = this.#hiring(who, (s, me) => (a.from !== undefined ? offerAway(s, me, { from: Number(a.from), job: String(a.job) as StaffJob, wage: Number(a.wage), years: Number(a.years) }, this.#away) : offerStaff(s, me, { job: String(a.job) as StaffJob, wage: Number(a.wage), years: Number(a.years), ...(a.person !== undefined && { person: Number(a.person) }) }))); if (a.from !== undefined) this.#others(this.#me(who)); return page; },
    'staff.others': ({ job }, who) => { const s = this.#state(), me = this.#me(who); if (!JOBS.includes(job)) no('There is no such post'); return othersFor(s, me, job, this.#away, (p, key) => ({ look: faceBy(key).look, age: s.world.year - p.born, ...(isCoach(p.job) && { style: p.style, fits: believes(p.style, me.sheet.style) }) })); },
    'staff.answer': ({ id, say }, who) => { this.#hiring(who, (s, me) => answerAsk(s, me, String(id), String(say))); this.#others(this.#me(who)); return null; },
    'staff.back': ({ job }, who) => { const page = this.#hiring(who, (s, me) => { backStaff(s, me, job); return undefined; }); this.#others(this.#me(who)); return page; },
    'staff.sack': ({ job }, who) => { let text = ''; this.#hiring(who, (s, me) => { const got = dismiss(s, me, job); if (typeof got === 'string') return got; text = got.text; return undefined; }); this.#others(this.#me(who)); return { text }; },
    books: (_, who) => ((me) => monthsOf(this.#db!, me.club, this.#state().settings.staff?.[me.id]?.aside))(this.#me(who)),
    fashion: () => fashionView(this.#state()),
    news: (_, who) => { this.#me(who); return lastDeals(this.#db!); },
    'scout.task': ({ pos, age, profile, where }, who) => { const me = this.#me(who), s = this.#state(); if (s.handed) no('This copy is only to look at'); if (pos !== undefined && !POSITIONS.includes(pos)) no('There is no such position'); const old = age === undefined ? undefined : Number(age); if (old !== undefined && !(Number.isInteger(old) && old >= 17 && old <= 45)) no('That is no age to look for'); s.settings.scout = { ...s.settings.scout, [me.id]: { ...(pos && { pos }), ...((where === 'home' || where === 'abroad') && { where }), ...(old && { age: old }), ...(profile !== undefined && { profile: profilesOf(s, me).find((p) => p.id === Number(profile))?.id ?? no('That profile is gone') }) } }; saveSettings(this.#db!, s); return null; },
    stake: ({ player }, who) => { const me = this.#me(who), s = this.#state(), { stake } = this.#end(me); if (s.handed) no('This copy is only to look at'); if (!stake) no('Nobody has to be sold'); const id = Number(player); if (!stake!.men.some((m) => m.id === id)) no('It has to be one of these three'); (s.settings.stakes ??= {})[me.id] = { year: s.world.year, player: id }; saveSettings(this.#db!, s); return null; },
    scouts: ({ stops }, who) => { const me = this.#me(who), s = this.#state(); if (s.seats.length > 1 && me.id !== s.host) no('Only the host can change that'); s.settings.quietScouts = !stops; saveSettings(this.#db!, s); return null; },
    table: ({ division }) => { const x = this.#season(division); return { table: this.#table(x), scorers: this.#scorers(x) }; },
    cup: (_, who) => this.#cup(this.#me(who)),
    euro: (_, who) => this.#cup(this.#me(who), true),
    fixtures: (a, who) => this.#fixtures(this.#me(who), a),
    report: ({ round }, who) => this.#me(who).reports.get(round) ?? no('There is no report for that match'),
    team: (a, who) => this.#team(this.#me(who), a?.plan),
    'plan.start': ({ plan }, who) => {
      const me = this.#me(who), p = me.plans; if (this.#view(who)) no('Your match is being played'); if (plan === p.on) return this.#team(me); const x = p.others[plan] ?? no(`Plan ${plan} is empty`), r = repair(this.#own(me), me.club, x); this.#legal(me, r.sheet);
      p.others[p.on] = me.sheet; delete p.others[plan]; p.on = plan; me.sheet = { ...r.sheet, ...(me.sheet.shootout && { shootout: me.sheet.shootout }) }; saveSheets(this.#db!, me); this.tell({ type: 'home' }, me.id); return { ...this.#team(me), ...(r.changes.length && { changes: r.changes }) };
    },
    'plan.name': ({ plan, name }, who) => { const me = this.#me(who), n = String(name).trim().slice(0, 24); if (!PLAN_KEYS.includes(plan)) no('Unknown plan'); if (n) me.plans.names[plan] = n; else delete me.plans.names[plan]; saveSheets(this.#db!, me); return labels(me); },
    'plan.rules': ({ rules }, who) => { const me = this.#me(who); if (!Array.isArray(rules)) no('Unknown rules'); const mine = rules.map((r): Rule => ({ when: r.when, after: r.after, use: r.use })), wrong = rulesProblem(mine, me.plans); if (wrong) no(wrong); me.plans.rules = mine; saveSheets(this.#db!, me); return mine; },
    'season.past': (_, who) => [...this.#me(who).reports.values()].sort(byDate).map(({ round, date, home, away, score, stats, players, kick, working, extra, pens }) => ({ round, date, home, away, score, ...this.#ended({ ...(extra && { extra }), ...(pens && { pens }) }), stats, players: players.map(({ id, name, slot, rating, goals, assists }) => ({ id, name, slot, rating, goals, assists })), ...(kick && { kick }), ideas: (working?.rows ?? []).map(({ key, tries, came }) => ({ key, tries, came })) })),
    'season.ideas': (_, who) => recordOf([...this.#me(who).reports.values()].sort(byDate)),
    'team.try': ({ sheet }, who) => { const me = this.#me(who), x = this.#fixed(me, sheet); return { sheet: x, tonight: this.#tonight(me, x) }; },
    'team.tries': ({ sheets }, who) => { const me = this.#me(who); if (!Array.isArray(sheets) || sheets.length > 40) no('Forty teams at most'); return sheets.map((s) => this.#tonight(me, this.#fixed(me, s))); },
    'team.save': ({ sheet, plan }, who) => { const me = this.#me(who); if (this.#view(who)) no('Your match is being played'); if (plan !== undefined && plan !== me.plans.on) { if (!PLAN_KEYS.includes(plan)) no('Unknown plan'); this.#readable(me, sheet); me.plans.others[plan] = structuredClone(sheet); saveSheets(this.#db!, me); return this.#team(me, plan); } this.#legal(me, sheet); me.sheet = structuredClone(sheet); saveSheets(this.#db!, me); this.tell({ type: 'home' }, me.id); return this.#team(me); },
    'team.auto': (a, who) => {
      const me = this.#me(who), x = this.#own(me), now = a.sheet ?? me.sheet, style = a.style ?? now.style;
      if (!Object.hasOwn(PRESETS, style)) no('Unknown style');
      this.#readable(me, now);
      if (a.playersOnly) {
        const made = assistantPlayers(x, me.club, now);
        return { sheet: made, tonight: this.#tonight(me, made) };
      }
      const made = sameTakers(assistantSheet(x, me.club, { form: now.form, formIn: now.formIn, base: now.base }, style, a.style && !a.keepPlan ? PRESETS[style].plan : now.plan), now);
      // who goes how far belongs to a place, and the places stay the same
      if (a.keepPlan) { made.far = now.far; made.near = now.near; }
      // other places near either goal, and what to do about their men, are not a matter of style
      else made.plan = { ...made.plan, high: now.plan.high, deep: now.plan.deep, watch: now.plan.watch };
      return { sheet: made, tonight: this.#tonight(me, made) };
    },
    'preset.save': ({ name, sheet }, who) => { const me = this.#me(who), n = String(name).trim().slice(0, 30); if (!n || n.startsWith('(')) no('Give it a name'); if (me.presets.size >= 12 && !me.presets.has(n)) no('You can keep twelve tactics'); this.#readable(me, sheet); me.presets.set(n, structuredClone(sheet)); saveSheets(this.#db!, me); return [...me.presets.keys()].sort(); },
    'preset.load': ({ name }, who) => { const me = this.#me(who), x = me.presets.get(name) ?? no('That tactic does not exist'), r = repair(this.#own(me), me.club, x); return { sheet: r.sheet, tonight: this.#tonight(me, r.sheet), changes: r.changes }; },
    export: ({ scope }, who) => this.#export(this.#me(who), SCOPES.includes(scope) ? scope : no('Unknown kind of export')),
    'tactic.load': ({ text, sheet }, who) => {
      const me = this.#me(who); this.#readable(me, sheet);
      const squad = this.#own(me).clubs.get(me.club)!.squad, read = readTactic(String(text), sheet, sheet.xi.map((id) => ({ id, q: forMatch(squad.find((p) => p.id === id)!) })));
      if ('problems' in read) return no(`${read.problems.slice(0, 3).join('. ')}${read.problems.length > 3 ? `. And ${read.problems.length - 3} more` : ''}`);
      return { sheet: read.sheet, tonight: this.#tonight(me, read.sheet), name: read.name, changes: read.notes };
    },
    'preset.delete': ({ name }, who) => { const me = this.#me(who); me.presets.delete(name); saveSheets(this.#db!, me); return [...me.presets.keys()].sort(); },
    read: ({ id }, who) => { const m = this.#me(who).inbox.find((x) => x.id === id); if (m && !this.#state().handed) { m.read = true; markRead(this.#db!, id); } return null; },
    seen: (_, who) => { const me = this.#me(who); me.seen = this.#played(this.#own(me)); saveSeen(this.#db!, me); return this.#home(me); },
    wardrobe: (_, who) => wardrobe(this.#state(), this.#me(who).club),
    'club.dress': ({ kits, badge, keep }, who) => {
      const me = this.#me(who), s = this.#state(); if (this.#view(who)) no('Your match is being played');
      const wrong = redress(s, me.club, kits, badge, !!keep); if (wrong) no(wrong);
      wearSponsors(s);
      saveDress(this.#db!, s, me.club); this.tell({ type: 'home' });
      return wardrobe(s, me.club);
    },
    'summer.seen': (_, who) => { const me = this.#me(who); me.summer = undefined; summerSeen(this.#db!, me); return this.#home(me); },
    history: () => { this.#state(); return pastSeasons(this.#db!); },
    awards: () => { this.#state(); return allAwards(this.#db!); },
    'parade': () => this.#parade(),
    'gala': () => this.#gala(),
    'gala.open': () => { if (!this.#gala()) no('The awards are given when the last final is over'); this.tell({ type: 'gala' }); return null; },
    'cup.photos': () => { this.#state(); return allPhotos(this.#db!); },
    'cup.photo': ({ round, image }) => { const wrong = savePhoto(this.#db!, this.#state(), Number(round), image); if (wrong) no(wrong); return null; },
    kickoff: (_, who) => this.#kickoff(who),
    live: (_, who) => { const e = this.#eye(who) ?? no('No match is being played'); e.hold = false; return this.#startFor(e); },
    'live.watch': ({ home }, who) => { this.#look(this.#me(who), Number(home)); this.tell({ type: 'kickoff' }, who); return null; },
    'live.leave': (_, who) => {
      const g = this.#playing, e = this.#eye(who);
      if (!g || !e) return null;
      if (this.#view(who)) no('Your own match is being played');
      g.eyes = g.eyes.filter((q) => q !== e);
      this.#list(true);
      return null;
    },
    mark: ({ round, home, on }, who) => { this.#mark(this.#me(who), Number(round), Number(home), !!on); this.tell({ type: 'home' }, who); return null; },
    quick: (_, who) => this.#quick(who),
    back: (_, who) => this.#back(this.#me(who)),
    'back.seen': (_, who) => { const s = this.#state(), me = this.#me(who); if (s.settings.away?.[me.id]) { delete s.settings.away[me.id]; saveSettings(this.#db!, s); } return this.#home(me); },
    sim: (a, who) => this.#sim(this.#me(who), a),
    continue: (a, who) => this.#continue(this.#me(who), a?.to),
    calendar: ({ month }, who) => this.#calendar(this.#me(who), String(month)),
    'live.plan': ({ sheet }, who) => { const me = this.#me(who), g = this.#begun(who), side = this.#view(who)!.side, now = g.sheets[side]!, x = this.#fixed(me, { ...sheet, xi: now.xi, bench: now.bench }), wrong = this.#planProblems(me, x); if (wrong.length) no(wrong[0]!); g.plan(x, side); return this.#pushed(); },
    'live.call': ({ call }, who) => { if (call !== undefined && !CALL_IDS.includes(call)) no('Unknown call'); const e = this.#begun(who).call(call, this.#view(who)!.side); if (e) no(e); return this.#pushed(); },
    'live.use': ({ plan }, who) => { if (!PLAN_KEYS.includes(plan)) no('Unknown plan'); const e = this.#begun(who).use(plan, this.#view(who)!.side); if (e) no(e); return this.#pushed(); },
    'live.sub': ({ off, on }, who) => { const e = this.#begun(who).sub(off, on, this.#view(who)!.side); if (e) no(e); return this.#pushed(); },
    'live.autoSub': ({ on }, who) => { const g = this.#begun(who), side = this.#view(who)!.side; g.autoSub[side] = !!on; return this.#pushed(); },
    'live.swap': ({ a, b }, who) => { const e = this.#begun(who).swap(a, b, this.#view(who)!.side); if (e) no(e); return this.#pushed(); },
    'live.working': (_, who) => { const v = this.#view(who), before = [...this.#me(who).reports.values()].sort(byDate); /* after the final whistle it is in the report */ return v ? v.live.working(v.side, before.filter((r) => r.round !== v.ready.round)) : before.at(-1)?.working ?? no('Your match is not being played'); },
    'live.timeout': (_, who) => { const g = this.#live(who), d = this.#playing!.day; this.#may(d ? d.timeout(who) : g.timeout()); return this.#pushed(); },
    'live.pause': ({ on }, who) => { if (this.#state().online) no('Playing together, the clock belongs to everybody. Take a timeout'); const live = this.#clock(who); if (on && live.phase !== 'play') no('The clock is not running'); this.#playing!.held = !!on; return this.#pushed(); },
    'live.drawn': (_, who) => { this.#playing?.day?.drawn(who); return null; },
    'live.resume': (_, who) => { const g = this.#clock(who), d = this.#playing!.day; this.#playing!.held = false; if (d) this.#may(d.resume(who)); else g.resume(); return this.#pushed(); },
    'live.speed': ({ speed }, who) => { if (![1, 2, 4].includes(speed)) no('The speed is 1, 2 or 4'); const g = this.#clock(who), d = this.#playing!.day; if (d) this.#may(d.speed(who, speed)); else g.speed = speed; return this.#pushed(); },
    'live.vote': ({ yes }, who) => { this.#clock(who); this.#may(this.#playing!.day?.answer(who, !!yes)); return this.#pushed(); },
    'live.skip': (_, who) => { const g = this.#clock(who), d = this.#playing!.day; if (d) this.#may(d.skip(who)); else g.finish(); return this.#pushed(); },
  };

  /* ---- what the room needs to know (room.ts) ---- */
  /** the clubs a world would have */
  preview(seed: string): ClubView[] { useEconomy(true); const w = this.#world(seed); return this.#clubViews(w, [startSeason(w, 1), startSeason(w, 2)]).map((v) => ({ ...v, budget: startMoney(w, w.clubs.find((c) => c.id === v.id)!) })); }
  /** the league that is open, if any */
  league(): { id: string; copy: number; handed: boolean; /** the season began in this year, and matchdays played in it */ year: number; round: number; name: string; online: boolean; over: boolean; timer?: number; seats: { id: number; name: string; club: number; look: Look; g: 'm' | 'f'; pin?: string }[] } | undefined { const s = this.#s; return s && { id: s.league, copy: s.copy, handed: !!s.handed, year: s.world.year, round: this.#played(s.seasons[0]), name: s.name, online: s.online, over: !s.seats.some((h) => this.#next(h)), timer: s.settings.timer, seats: s.seats.map(({ id, name, club, look, g, pin }) => ({ id, name, club, look, g, pin })) }; }
  /** A shared holiday uses the room's clock. The absent manager never advances it alone. */
  startHoliday(id: number, until: string, saved: boolean, rules: SimRules | undefined, early: StopKind[]): void {
    const s = this.#state(), me = this.#me(id);
    if (!s.online || s.seats.length < 2) no('Use Go on holiday from the Calendar when playing alone');
    if (s.handed) no('This league was handed over');
    if (!/^\d{4}-\d\d-\d\d$/.test(until) || until <= s.today) no('Choose a return day after today');
    if (rules && !(typeof rules.listed === 'boolean' && typeof rules.buy === 'boolean' && ['no', 'limits', 'hold'].includes(rules.offers))) no('Those rules can’t be set');
    if (!Array.isArray(early) || early.some((x) => !['bigoffer', 'longinjury', 'final'].includes(x))) no('Those return rules can’t be set');
    const old = s.settings.away?.[id]; if (old && !returned(old)) no('You are already away'); if (old) no('Read your last return page first');
    const plan: AwayPlan = { until, saved, ...(rules && { rules }), early };
    const a = leaving(s, me, this.#place(me)); planAway(a, plan); (s.settings.away ??= {})[id] = a; saveSettings(this.#db!, s); this.tell({ type: 'home' }, id);
  }
  /** A date or an early-return event has been reached. Save the return page before telling the room. */
  finishHoliday(id: number): void {
    const s = this.#state(), me = this.#me(id), a = s.settings.away?.[id]; if (!a || returned(a)) return;
    const plan = planOf(a); if (!plan) return;
    dayAway(s, me, a, this.#place(me), this.#fixtures(me, { club: me.club }), s.world.year !== Number(a.since.slice(0, 4)));
    returnAway(a); saveSettings(this.#db!, s); this.tell({ type: 'home' }, id);
  }
  /** Saved holidays restored when the shared room is opened again. */
  holidays(): { id: number; until: string }[] { const s = this.#state(); return s.seats.flatMap((me) => { const a = s.settings.away?.[me.id], p = a && planOf(a); return p && !p.returned ? [{ id: me.id, until: p.until }] : []; }); }
  /** Why an away manager should return, if any. */
  holidayReason(id: number): StopKind | 'date' | undefined {
    const s = this.#state(), me = this.#me(id), a = s.settings.away?.[id], p = a && planOf(a); if (!a || !p || p.returned) return undefined;
    if (s.today >= p.until) return 'date';
    if (p.early.includes('bigoffer') && me.bids.some((b) => b.state === 'open' && b.made >= a.since && big(s, me, b))) return 'bigoffer';
    if (p.early.includes('longinjury') && a.hurt.some((h) => h.matches >= 4)) return 'longinjury';
    const next = this.#next(me), moment = this.#nextMoment();
    if (p.early.includes('final') && next && isFinal(next.round) && moment?.round === next.round) return 'final';
    return undefined;
  }
  /** Record injuries, results and staff work after the room has moved its shared clock. */
  recordAwayProgress(): void {
    const s = this.#state(); let changed = false;
    for (const me of s.seats) { const a = s.settings.away?.[me.id]; if (!a || !planOf(a) || returned(a)) continue; dayAway(s, me, a, this.#place(me), this.#fixtures(me, { club: me.club }), s.world.year !== Number(a.since.slice(0, 4))); changed = true; }
    if (changed) saveSettings(this.#db!, s);
  }
  holidayUntil(id: number): string | undefined { const a = this.#state().settings.away?.[id], p = a && planOf(a); return p && !p.returned ? p.until : undefined; }
  #holidayHands(s: State, me: Seat): () => void {
    const a = s.settings.away?.[me.id], p = a && planOf(a); if (!p || p.returned) return () => {};
    const room = roomOf(s, me), rules = p.rules;
    borrowed.set(room, { renew: 'he', offers: !rules || rules.offers === 'limits' ? 'he' : 'me', lend: !rules || rules.offers === 'limits' ? 'he' : 'me', buy: !rules || rules.buy ? 'he' : 'me', subs: p.saved ? 'me' : 'he' });
    if (rules) simRules.set(me, rules);
    if (p.early.includes('bigoffer')) wakes.add(me);
    return () => { borrowed.delete(room); simRules.delete(me); wakes.delete(me); };
  }
  setTimer(seconds: number): void { const s = this.#state(); s.settings.timer = seconds; saveSettings(this.#db!, s); }
  /** Plays the next matchday weekend for everybody, by result. For those in `away` the assistant picks the team and keeps their system. The others play the team they saved. */
  async matchday(away: ReadonlySet<number>): Promise<void> {
    const round = await this.#weekend(away, async (m) => { const g = (this.#playing = this.#prepare(m, away)); for (const v of g.views) v.live.finish(); await this.#finish(g, true); return true; });
    if (round) for (const h of this.#state().seats) this.tell({ type: 'played', round }, h.id);
  }
  /** how long a second of a live matchday lasts, in milliseconds: shorter in tests */
  second = 1000;
  /** seconds the teams take to come out before a match somebody sees. None in tests that are about something else. */
  walk: number = LIVE.walkOut;
  /** playing alone, half-time waits for him. Off in tests that sit a whole match out. */
  waits = true;
  /** a new league begins with its first summer. In tests that are about matchdays it can begin right before the first one, and no day stops for the window. */
  summer = true;
  /** a new league gets numbers from the season before, worked out behind its back. Off where a test or a tool wants none. */
  past = false;
  /** Plays the next matchday weekend in kick-off order. Each kick-off of somebody here is played live, brothers who start together on one clock. What comes between is played at once, and everybody sees the results come in. Ends when the weekend is saved, or when the league is closed. */
  async together(away: ReadonlySet<number>, presence: Presence, /** waits until the teams of these are in */ dress?: (ids: number[]) => Promise<void>): Promise<void> {
    await this.#weekend(away, async (m) => {
      const s = this.#state(), who = this.#managersIn(m).map((h) => h.id).filter((id) => !away.has(id) && !presence.absent(id));
      if (dress && who.length) { this.tell({ type: 'home' }); await dress(who); if (this.#s !== s) return false; }
      return this.#playLive(m, away, presence);
    }, presence);
  }
  /** Every kick-off time of the next weekend in order. `play` plays the ones of somebody who is here. Gives the round. After the last one it is the summer that goes by, and there is no round. */
  async #weekend(away: ReadonlySet<number>, play: (m: Moment) => Promise<boolean>, presence?: Presence): Promise<number> {
    const s = this.#state(), days: DayView[] = [], tell = () => { if (days.length) this.tell({ type: 'passing', days: days.splice(0) }); };
    this.#away = away;
    const next = this.#nextMoment(), hour = this.#hour();
    if (!next) { days.push(...this.#summer(undefined, undefined, true)); tell(); this.tell({ type: 'home' }); return 0; }
    // time has come to a stop: whatever was played is saved, and everybody looks at what there is
    const rest = (played = 0) => { this.#flush(); saveToday(this.#db!, s); tell(); this.tell({ type: 'home' }); return played; };
    // a match somebody marked is played live too, if he is there to see it
    const here = (m: Moment) => this.#managersIn(m).some((h) => !away.has(h.id)) || (!!presence && s.seats.some((h) => presence.here(h.id) && this.#marked(h, m)));
    const reach = async (m: Moment) => { this.#flush(); s.today = m.date; s.clock = m.at; tell(); return play(m); };
    if (hour) {
      // a round of deadline day. A match that kicks off before it comes first.
      const today = s.today, m = await this.#advance((q) => q.date > today || q.at >= hour || here(q), days, undefined, away);
      if (typeof m === 'object' && m.date === today && m.at < hour) { if (await reach(m)) rest(); return this.#s === s && !this.#moments(next.round).length ? next.round : 0; }
      s.clock = hour; this.#flush(); this.#round(s, hour);
      days.push({ ...this.#step(undefined, today), clock: hour });
      return rest();
    }
    for (;;) {
      const m = await this.#advance(here, days, undefined, away, undefined, next.round, true);
      if (m === 'news') return rest();
      if (!m || m === 'until') break;
      if (this.#walk(days, undefined, m.date, true)) return rest();
      if (!(await reach(m))) return next.round;
    }
    return rest(next.round);
  }
  /** Who isn't there while the days go by. Nothing is taken from him. */
  #away: ReadonlySet<number> = new Set();
  /** One kick-off time live: every manager in it and everybody who watches, on one clock. False when the league was closed before the end. `quiet`: nobody is called to his screen, because he asked for the match himself. */
  async #playLive(m: Moment, away: ReadonlySet<number>, presence: Presence, quiet = false): Promise<boolean> {
    const g = (this.#playing = this.#prepare(m, away, true)), stands = () => g.eyes.filter((e) => !g.views.some((v) => v.me === e.me)).map(({ me }) => ({ id: me.id, name: me.name, club: me.club }));
    const day = (g.day = new Day(g.views.map(({ me, side, live }) => ({ id: me.id, name: me.name, club: me.club, side, live })), presence, (id) => this.#club(id).short, stands));
    // whoever marked a match of this time gets to see it, unless he plays himself
    for (const me of this.#state().seats) { const f = !this.#view(me.id) && presence.here(me.id) && this.#marked(me, m); if (f) this.#look(me, f.home); }
    day.untimed = this.waits && !this.#state().online;
    day.comesOut(this.walk);
    // a crash in here must not be lost while the clock runs
    g.all.catch(() => undefined);
    if (!quiet) for (const e of g.eyes) this.tell({ type: 'kickoff' }, e.me.id);
    const whole = await new Promise<boolean>((done, fail) => {
      let last = performance.now();
      g.stop = () => done(false);
      g.timer = setInterval(() => {
        try {
          const now = performance.now();
          // small steps, also when the computer was busy for a moment or a test is in a hurry
          for (let dt = g.held ? 0 : Math.min(500, now - last) / this.second; dt > 0 && !day.over; dt -= 0.05) day.advance(Math.min(0.05, dt));
          last = g.moved = now;
          // no manager plays, and whoever watched has gone: nobody waits for the end
          if (!g.views.length && !day.over && g.eyes.every((e) => presence.absent(e.me.id))) day.finish();
          this.#push(); this.#list();
          if (day.over) { clearInterval(g.timer); done(true); }
        } catch (e) { clearInterval(g.timer); this.#playing = undefined; this.tell({ type: 'matches', matches: [] }); this.tell({ type: 'problem', text: 'The matchday stopped. You are back before kick-off, and nothing else is lost.', detail: e instanceof Error ? e.stack : String(e) }); fail(e as Error); }
      }, 50);
    });
    if (!whole) return false;
    this.#push(true);
    const watched = stands();
    await this.#finish(g);
    // now that it is saved, every screen may show the ending of the match it was on
    for (const v of g.views) this.tell({ type: 'over', report: v.me.reports.get(v.ready.round)!, ...this.#ending(g, v.me.id) }, v.me.id);
    for (const w of watched) this.tell({ type: 'ended', ...this.#ending(g, w.id) }, w.id);
    return true;
  }
  setPin(seat: number, pin: string): void { const me = this.#me(seat); me.pin = pin; savePin(this.#db!, me); }
  /** a browser that has signed in, by the fingerprint of its key */
  remember(key: string, seat: number): void { saveDevice(this.#db!, key, seat); }
  remembered(key: string): number | undefined { return this.#db && deviceSeat(this.#db, key); }

  /* ---- saves ---- */
  #saves(): SaveInfo[] {
    return readdirSync(this.folder).filter((f) => f.endsWith('.sqlite')).flatMap((file) => {
      const path = join(this.folder, file);
      try {
        const db = path === this.#file ? this.#db! : openSave(path);
        try {
          const r = db.prepare("SELECT m.name, m.online, (SELECT display_name FROM humans WHERE id = m.handed) AS handed, (SELECT group_concat(display_name, ', ') FROM humans) AS everybody, m.game_date, h.display_name, c.name AS club, c.colour_1, c.colour_2, c.badge_json, c.kits_json, h.look_json, (SELECT sheet_json FROM sheets WHERE club_id = c.id AND name = ?) AS sheet, (SELECT max(round) FROM season_state) AS round FROM save_meta m, humans h JOIN clubs c ON c.id = h.club_id ORDER BY h.id = m.host DESC, h.id LIMIT 1").get(CURRENT) as Record<string, string | number> | undefined;
          if (!r) return [];
          const me = JSON.parse(String(r.look_json)) as { look: Look; g: 'm' | 'f' }, xi = (JSON.parse(String(r.sheet)) as Sheet).xi, man = db.prepare('SELECT name, number FROM players WHERE id = ?');
          const to = r.handed ? String(r.handed) : undefined, out = to && outName(file, to);
          return [{ handed: to ? { to, file: existsSync(join(outFolder(this.folder), out!)) ? out : undefined } : undefined, file, name: String(r.name), club: String(r.club), colours: [String(r.colour_1), String(r.colour_2)] as [string, string], manager: String(r.display_name), round: Number(r.round), date: String(r.game_date), changed: statSync(path).mtime.toISOString(), badge: JSON.parse(String(r.badge_json)) as Badge, kit: (JSON.parse(String(r.kits_json)) as Kits).home, look: me.look, g: me.g, shirts: xi.slice(-6).map((id) => man.get(id) as { name: string; number: number }).map((p) => ({ name: p.name, number: p.number })), open: path === this.#file, online: r.online === 1, managers: String(r.everybody) }];
        } finally { if (path !== this.#file) db.close(); }
      } catch { return []; }
    }).sort((a, b) => b.changed.localeCompare(a.changed));
  }
  #world(seed: string): World { const key = String(seed ?? '').slice(0, 40) || 'league'; return makeWorld(createRng(key), key); }
  /** Starts a league. The first person is the host; single player is a league of one. */
  create(title: string, seed: string, people: readonly Person[], online = false): void {
    const name = String(title ?? '').trim().slice(0, 40), named = people.map((p) => String(p.name ?? '').trim().slice(0, 30));
    if (!name) no('Give the save a name');
    if (!people.length || people.length > MOST) no(`A league has one to ${MOST} managers`);
    if (named.some((n) => !n)) no('Give yourself a name');
    if (new Set(named.map((n) => n.toLowerCase())).size < named.length) no('Two managers have the same name');
    useEconomy(true);
    const world = withGiants(this.#world(seed)), clubs = people.map((p) => world.clubs.find((c) => c.id === p.club && c.division === 1) ?? no('Pick a club from Division 1')), ids = clubs.map((c) => c.id);
    if (new Set(ids).size < ids.length) no('Two managers want the same club');
    const seasons: Seasons = [startSeason(world, 1, ids), startSeason(world, 2, ids), startSeason(world, 3)], badges = makeBadges(world.clubs, world.seed);
    const file = join(this.folder, fileFor(name));
    const seats = people.map((p, i): Seat => { const g = p.g === 'f' ? 'f' : 'm', wear = wearOf(p.wear); return { lessons: new Map(), marks: new Set(), seen: 0, id: HOST + i, name: named[i]!, club: ids[i]!, g, look: { ...makeLook(`manager/${world.seed}/${g}/${Math.abs(Math.trunc(p.face)) || 0}`, 'ENG', 40, g), ...(wear && { wear }) }, sheet: assistantSheet(seasons[0], ids[i]!), plans: noPlans(), presets: new Map(), inbox: [], offers: [], tips: [], bids: [], listed: new Map(), lending: new Set(), talks: [], reports: new Map(), pin: p.pin }; });
    const s: State = {
      // the first summer is there to build a team
      today: this.summer || people.length === 1 ? turnDay(world.year - 1) : todayOf(world.year, 0), clock: MORNING, host: HOST, league: randomBytes(8).toString('hex'), copy: 1, name, online, world, seasons, seats, looks: new Map(world.clubs.flatMap((c) => c.squad).map((p) => [p.id, makeLook(`${world.seed}/${p.id}/${p.name}`, p.nationality, ageAt(p, world.year), 'm', p.attributes.strength)])),
      badges: new Map(world.clubs.map((c, i) => [c.id, badges[i]!])), kits: new Map(world.clubs.map((c) => [c.id, makeKits(`${world.seed}/${c.name}`, c.colours)])), settings: { detail: 'high', real: true, ...(!this.summer && people.length > 1 && { quietScouts: true }) }, contracts: new Map(), purses: new Map(), free: new Map(),
    };
    cupSeason(seasons); euroSeason(seasons);
    fillFree(s); fillAbroad(s, s.today);
    this.#shut();
    seats.forEach((me, i) => {
      this.#mail(s, me, 'Owner', `Welcome to ${clubs[i]!.name}`, `We finished mid-table last year and nobody expects miracles. Show me a team that knows what it is doing. Your assistant has picked an eleven for the first match. Change whatever you like.`, 'team');
      this.#mail(s, me, 'Assistant coach', 'How the players work', `A player's number is what he is showing now, not what he could be. Each man needs something to play his best: the ball, a settled job, somebody he trusts. We learn what it is by playing him. The team screen shows what this eleven would bring together.`, 'squad');
    });
    this.#money(s);
    this.#clauses(s, s.today);
    meetPeople(s); ensureYouth(s);
    const db = openSave(file);
    try { createSave(db, s); } catch (e) { db.close(); rmSync(file, { force: true }); throw e; }
    this.#db = db; this.#s = s; this.#file = file;
    this.#deals(s, db);
    for (const me of seats) {
      const x = this.#own(me), eyes = eyesOf(s, me), slots = slotsOf(me.sheet.base), weakest = me.sheet.xi.flatMap((id, i) => { const p = x.clubs.get(me.club)!.squad.find((q) => q.id === id); return p ? [{ at: slots[i]!, level: ownLevel(s, me, manOf(s, id)!, shownOf(p, x.players.get(id)!.memory), eyes).ovr }] : []; }).sort((a, b) => a.level - b.level).map((q) => q.at).filter((p, i, all) => all.indexOf(p) === i).slice(0, 3), seen = ((s.settings.watched ??= {})[me.id] ??= {}), looked = ((s.settings.looked ??= {})[me.id] ??= []), pool = [...x.clubs.values()].filter((c) => c.id !== me.club).flatMap((c) => c.squad.map((p) => p.id)).concat([...s.free.keys()]);
      for (const at of weakest) for (const id of pool.filter((id) => { const p = manOf(s, id)?.p; return p && (p.position === at || (p.learned[at] ?? 0) >= 0.9); }).slice(0, 2)) { seen[id] = Math.max(1, seen[id] ?? 0); if (!looked.includes(id)) looked.push(id); }
    }
    for (const me of seats) briefFor(s, me, this.#strong);
    saveSettings(db, s);
    this.#givePast();
  }
  /** Plays the season before a new league and saves what men did in it. Also when a league was closed before that was done. */
  #givePast(): void {
    const db = this.#db!, s = this.#s!;
    if (!this.past || s.handed || s.settings.past || s.seasons[0].round > 0 || yearsOf(db).length) return;
    playPast(s.world).then((lines) => { if (this.#db !== db || this.#s !== s) return; savePast(db, s, lines); this.tell({ type: 'home' }); }).catch((e) => console.error('No numbers from last season:', e));
  }
  /** The best men at other clubs get their clauses, and in January those clubs renew the men they need. Gives whether anything changed. */
  #clauses(s: State, date: string): boolean {
    const year = Number(date.slice(0, 4)), ids = s.seats.map((h) => h.club), late = lastHalf(`${year}-06-30`, date) && s.settings.renewed !== year;
    if (!buyers(s).length || (s.settings.clauses && !late)) return false;
    if (!s.settings.clauses) firstClauses(s.world, s.seasons, s.contracts, ids);
    if (late) { renewNeeded(s.world, s.seasons, s.contracts, ids, date); s.settings.renewed = year; }
    s.settings.clauses = true;
    return true;
  }
  /** Something about who does what. His team, lessons and settings are saved at once. */
  #handing(who: number, act: (s: State, me: Seat) => string | undefined): JobsPage { this.#hiring(who, (s, me) => { const wrong = act(s, me); if (!wrong) saveSheets(this.#db!, me); return wrong; }); return jobsPage(this.#state(), this.#me(who)); }
  /** The same where money may move: whoever comes or goes is saved too */
  #purse(who: number, act: (s: State, me: Seat) => string | Moved | undefined): JobsPage { this.#keeping(who, (s, me) => act(s, me) ?? {}); const s = this.#state(), me = this.#me(who); saveSheets(this.#db!, me); saveMoney(this.#db!, s); saveSettings(this.#db!, s); return jobsPage(s, me); }
  /** Contracts, loans and buying, for those who handed them over. Who is away is not asked, but his staff go on. */
  #staffMoney(s: State): void {
    const on = buyers(s).filter((me) => { const a = s.settings.away?.[me.id]; return !!(a && planOf(a) && !returned(a)) || MONEY_JOBS.some((job) => handOf(roomOf(s, me), job) !== 'me'); }); if (!on.length) return;
    try {
      this.#flush(); const clean = on.map((me) => this.#holidayHands(s, me)); let got: Moved[]; try { got = on.map((me) => moneyDay(s, me, this.#strong)); } finally { clean.forEach((f) => f()); } for (const l of got!.flatMap((q) => q.letters)) this.#mail(s, this.#me(l.to), 'Assistant coach', l.subject, l.body, l.link);
      this.#moved(s, got.flatMap((q) => q.offers), got.flatMap((q) => q.deals)); saveSettings(this.#db!, s);
    } catch (e) { this.#dayLost(e); }
  }
  /** His next match, for those who prepare it */
  #coming(me: Seat): Coming | undefined { const f = this.#next(me); return f && { date: f.date, club: f.home === me.club ? f.away : f.home, home: f.home === me.club, round: f.round }; }
  /** His staff do what is due today. `only`: a job he has just handed over, which begins at once. */
  #works(s: State, me: Seat, only?: FootballJob): void {
    const clean = this.#holidayHands(s, me); try {
      const c = this.#coming(me); if (c?.date === s.today) beforeMatch(s, me, c, only);
      if (only || new Date(`${s.today}T12:00:00Z`).getUTCDay() === 1) monday(s, me, () => namesFor(s, me, s.today, this.#strong), only);
      // Mondays the analyst goes through his lists again, and the scout moves on to whoever is next
      if (!only && !s.handed && new Date(`${s.today}T12:00:00Z`).getUTCDay() === 1) { briefFor(s, me, this.#strong); saveSettings(this.#db!, s); }
    } finally { clean(); }
  }
  /** Every morning. Nobody has to stop for it: what waits for an answer stands at his Continue button. */
  #staffWorks(s: State, date: string): void {
    const day = new Date(`${date}T12:00:00Z`).getUTCDay() === 1, on = s.seats.filter((me) => day || this.#coming(me)?.date === date); if (!on.length) return;
    try { this.#flush(); for (const me of on) { forget(s, me); this.#works(s, me); saveSheets(this.#db!, me); } saveSettings(this.#db!, s); } catch (e) { this.#dayLost(e); }
  }
  /** A choice about the academy that moves nobody. Saved at once. */
  #academy(who: number, act: (s: State, me: Seat) => string | undefined): YouthView { const s = this.#state(), me = this.#me(who), wrong = act(s, me); if (wrong) throw new Error(wrong); saveSettings(this.#db!, s); this.tell({ type: 'home' }); return youthView(s, me); }
  #trainingPage(me: Seat): TrainingPage { const s = this.#state(); return trainingPage(s, me, (p) => knows(s, me, manOf(s, p.id)!)); }
  #staffPage(me: Seat): StaffPage { const s = this.#state(), d = staffPage(s, me, (key) => faceBy(key).look); return { ...d, people: d.people.map((p) => ({ ...p, now: doing(s, me, p.job) })) }; }
  /** Something he does with his staff. Saved at once. */
  #hiring(who: number, act: (s: State, me: Seat) => string | undefined): StaffPage {
    const s = this.#state(), me = this.#me(who);
    if (this.#playing || this.#busy) no('A match is being played');
    this.#flush();
    const wrong = act(s, me); if (wrong) return no(wrong);
    this.#ovrs = new WeakMap(); saveMoney(this.#db!, s); saveSettings(this.#db!, s);
    return this.#staffPage(me);
  }
  #tellStaff(s: State, letters: readonly StaffLetter[]): void { for (const l of letters) this.#mail(s, this.#me(l.to), l.sender ?? 'Assistant coach', l.subject, l.body, l.link); }
  /** A day that is not in the file did not happen: back to what was saved last */
  #dayLost(e: unknown): never {
    const file = basename(this.#file);
    this.#shut(); this.#open(file);
    this.tell({ type: 'problem', text: 'A day could not be saved', detail: e instanceof Error ? e.stack : String(e) });
    return no('The day could not be saved. You are back where it was saved last, and nothing else is lost.');
  }
  /** Answers to offers for staff, and a new month on their market. Gives whether somebody who is there should know. */
  #staffDay(s: State, date: string): boolean {
    const turn = date === turnDay(s.world.year), got = answerStaff(s, date, turn), month = turn ? undefined : staffMonth(s, date), moves = turn ? undefined : settleMoves(s, this.#away), come = comeFor(s, this.#away), wants = wishes(s, this.#away, (round, home) => this.#when(this.#seasonOf(home), round, home).date), letters = [...got.letters, ...(month?.letters ?? []), ...(moves?.letters ?? []), ...wants.letters, ...january(s, date)]; if (!letters.length && !month && !come && !moves?.changed && !wants.changed) return false;
    if (got.changed || moves?.moved) this.#ovrs = new WeakMap();
    try { this.#flush(); if (moves?.moved) saveManagers(this.#db!, s); this.#tellStaff(s, letters); saveMoney(this.#db!, s); saveSettings(this.#db!, s); } catch (e) { return this.#dayLost(e); }
    return letters.some((l) => !this.#away.has(l.to)) || (s.settings.courts ?? []).some((c) => c.made === date && !this.#away.has(c.seat)) || s.seats.some((h) => !this.#away.has(h.id) && roomOf(s, h).wishes?.some((w) => w.made === date));
  }
  /** Somebody's offers changed what his brothers may see */
  #others(me: Seat): void { for (const h of this.#state().seats) if (h !== me) this.tell({ type: 'home' }, h.id); }
  /** Something he does with one of his own men. Saved at once. */
  #keeping<T extends object>(who: number, act: (s: State, me: Seat) => string | T): T {
    const s = this.#state(), me = this.#me(who);
    if (this.#playing || this.#busy) no('A match is being played');
    this.#flush();
    const got = act(s, me);
    if (typeof got === 'string') return no(got);
    const { deals = [], offers = [], letters = [] } = got as { deals?: Deal[]; offers?: Offer[]; letters?: Letter[] };
    for (const l of letters) this.#mail(s, this.#me(l.to), 'Assistant coach', l.subject, l.body, l.link);
    this.#moved(s, offers, deals);
    if (deals.length || offers.length) this.#others(me);
    return got;
  }
  /** Saves who moved. His team sheets must do without whoever is gone. */
  #moved(s: State, offers: readonly Offer[], deals: readonly Deal[]): void {
    if (deals.length) this.#ovrs = new WeakMap();
    const joined: { to: number; moment: SmallMoment }[] = [];
    for (const d of deals) for (const me of s.seats) { if (d.from === me.club) goes(s, me, d.p.id, s.contracts.get(d.p.id)?.loan?.from === me.club); if (d.to === me.club) { joins(s, me, d.p.id, d.own.memory.seen); const man = manOf(s, d.p.id); if (signs(this.#db!, s, me, man, d) && man && !s.contracts.get(d.p.id)?.loan) joined.push({ to: me.id, moment: { kind: 'signing', club: me.club, ...this.#faceOf(s, man.p, s.world.year) } }); remember(s, me, man); } }
    for (const me of s.seats) if (deals.some((d) => d.from === me.club)) {
      const gone = deals.filter((d) => d.from === me.club), x = this.#own(me), fixed = repair(x, me.club, me.sheet);
      me.sheet = sheetProblems(x, me.club, fixed.sheet).length ? sameTakers(assistantSheet(x, me.club, { form: me.sheet.form, formIn: me.sheet.formIn, base: me.sheet.base }, me.sheet.style, me.sheet.plan), me.sheet) : fixed.sheet;
      if (fixed.changes.length) this.#mail(s, me, 'Assistant coach', 'I had to change your team', `${fixed.changes.join('. ').replace('A player', gone.length === 1 ? gone[0]!.p.name : 'A player')}. Have a look before the next match.`, 'team');
      saveSheets(this.#db!, me);
    }
    bought(this.#db!, s, deals); saveMorning(this.#db!, s, offers, deals); if (deals.length || s.seats.some((me) => MONEY_JOBS.some((job) => handOf(roomOf(s, me), job) === 'he'))) saveSettings(this.#db!, s);
    // The transfer is public in the league; the personal presentation is for the manager whose club signed him.
    for (const { moment, to } of joined) this.tell({ type: 'moment', moment }, to);
  }
  #faceOf(s: State, p: Player, year: number) { return { id: p.id, name: p.name, number: p.number, age: ageAt(p, year), look: s.looks.get(p.id)!, keeper: p.position === 'GK' }; }
  /** Contracts and budgets for a league that has none: a new one, or one from before there was money */
  #money(s: State): void {
    const ids = s.seats.map((h) => h.club);
    s.contracts = firstContracts(s.world, s.seasons, ids); s.purses = firstPurses(s.world, s.contracts, ids);
    // Keep the full opening transfer purse. Give the bank a separate
    // club-specific operating float: one month of actual wages, staff and
    // ground costs. Ongoing income and spending update it from here.
    s.settings.bankInitialized = Object.fromEntries(s.seats.map((me) => [me.id, true]));
    s.settings.bankBalance = Object.fromEntries(s.seats.map((me) => {
      const club = s.world.clubs.find((c) => c.id === me.club)!;
      const purse = s.purses.get(me.club)!;
      const costs = monthOf(club, purse, billOf(club, s.contracts), 0, 1);
      return [me.id, costs.wages + costs.staff + costs.ground];
    }));
    for (const me of s.seats) {
      const p = s.purses.get(me.club)!, squad = s.world.clubs.find((c) => c.id === me.club)!.squad, last = squad.filter((q) => s.contracts.get(q.id)!.ends === `${s.world.year + 1}-06-30`).map((q) => q.name);
      this.#mail(s, me, 'Owner', 'Your budgets', `You have ${cash(p.money - (s.settings.academyReserve?.[me.id] ?? 0))} for transfers and ${cash(s.settings.bankBalance?.[me.id] ?? 0)} in the bank. Move bank cash into transfers in Club → Finances → Allocate. Together your men may earn ${cash(p.wages)} a month, and now they earn ${cash(billOf({ squad } as Club, s.contracts))}. ${last.length ? `Next summer the contract${last.length > 1 ? 's' : ''} of ${last.join(', ').replace(/, ([^,]*)$/, ' and $1')} end${last.length > 1 ? '' : 's'}.` : 'Nobody’s contract ends next summer.'}`, 'transfers');
    }
  }
  #open(file: string): Home {
    const path = join(this.folder, basename(String(file)));
    if (!path.endsWith('.sqlite') || !existsSync(path)) no('That save does not exist');
    if (path !== this.#file) {
      const db = openSave(path);
      let s: State;
      try { s = loadState(db); catchUpDevelopment(db, s); useEconomy(!!s.settings.real); dress(s); if (!s.purses.size) { this.#money(s); saveMoney(db, s); } if (seedBank(s)) { saveMoney(db, s); saveSettings(db, s); } this.#deals(s, db); if (!s.free.size) { fillFree(s); saveFree(db, s); } if (!s.handed && ![...s.free.values()].some((f) => f.abroad)) { fillAbroad(s, s.today); saveFree(db, s); } if (!s.seasons[2] && !s.handed) { this.#giants(s); joinGiants(db, s); } if (this.#clauses(s, s.today)) { saveMoney(db, s); saveSettings(db, s); } if (meetPeople(s) && !s.handed) saveSettings(db, s); if (!s.handed && ensureYouth(s)) saveSettings(db, s); } catch (e) { db.close(); throw e; }
      this.#shut();
      this.#db = db; this.#s = s; this.#file = path;
      this.#backup(path);
      this.#givePast();
    }
    return this.#home(this.#me(this.host));
  }
  /** The Giants for a league from before there were any: their men, faces, colours, contracts and money. Nobody at home changes. */
  #giants(s: State): void {
    const before = s.world.clubs.length, { clubs } = withGiants(s.world), ids = s.seats.map((h) => h.club), badges = makeBadges(clubs, s.world.seed);
    s.world.clubs = clubs; s.seasons.push(startSeason(s.world, 3));
    const all = firstContracts({ ...s.world, clubs: clubs.slice(before) }, s.seasons, ids), purses = firstPurses({ ...s.world, clubs: clubs.slice(before) }, all, ids);
    clubs.forEach((c, i) => {
      if (i < before) return;
      s.badges.set(c.id, badges[i]!); s.kits.set(c.id, makeKits(`${s.world.seed}/${c.name}`, c.colours)); s.purses.set(c.id, purses.get(c.id)!);
      for (const p of c.squad) { s.contracts.set(p.id, all.get(p.id)!); s.looks.set(p.id, makeLook(`${s.world.seed}/${p.id}/${p.name}`, p.nationality, ageAt(p, s.world.year), 'm', p.attributes.strength)); }
    });
    euroSeason(s.seasons); drawEuro(s.seasons);
  }
  /* ---- handing over (handover.ts) ---- */
  #copies(): Copy[] { return copiesIn(this.folder, this.#db && { file: basename(this.#file), db: this.#db }); }
  /** Writes the file for a brother. From then on this copy can only be looked at. Gives the name of the file. */
  hand(to: number): string {
    const s = this.#state(), him = s.seats.find((h) => h.id === to) ?? no('He is not in this league');
    if (!s.online) no('Only a league with brothers can be handed over');
    if (to === s.host) no('You are hosting it yourself');
    if (s.handed) no('It has been handed over already');
    if (this.#busy || this.#playing) no('A matchday is being played');
    const name = outName(this.#file, him.name);
    writeOut(this.#db!, this.folder, name, to);
    s.handed = to;
    return name;
  }
  /** Where the file for a brother is */
  outFile(name: string): string | undefined { const path = join(outFolder(this.folder), basename(name)); return name.endsWith('.league') && existsSync(path) ? path : undefined; }
  takeBack(file: string): void {
    const c = this.#copies().find((q) => q.file === file && q.handed) ?? no('That league was not handed over'), path = join(this.folder, c.file);
    if (path === this.#file) this.#shut();
    const db = openSave(path);
    try { const to = db.prepare('SELECT display_name FROM humans WHERE id = ?').get(c.handed!) as { display_name: string }; takeBack(db); rmSync(join(outFolder(this.folder), outName(file, to.display_name)), { force: true }); } finally { db.close(); }
  }
  /** Is there a newer copy of the same league here? Then this one must not be played. */
  outdated(file: string): boolean { const all = this.#copies(), c = all.find((q) => q.file === file); return !!c && all.some((q) => q.league === c.league && q.copy > c.copy); }
  /** Takes in a file from a brother. An older copy of the same league goes to the backups. Gives the name of the save. */
  accept(bytes: Uint8Array): string {
    const part = join(this.folder, `incoming-${randomBytes(4).toString('hex')}.part`);
    try {
      if (Buffer.from(bytes.subarray(0, 15)).toString('latin1') !== 'SQLite format 3') no('That is not a league file.');
      writeFileSync(part, bytes);
      let c: Copy, title: string;
      try { const db = openSave(part); try { c = copyOf(db); title = loadState(db).name; db.exec('PRAGMA journal_mode = DELETE'); } finally { db.close(); } } catch (e) { return no(e instanceof Error && /newer version/.test(e.message) ? 'That league was played with a newer version of the game. Update the game on this computer first.' : 'That file is damaged, or it is not a league. Ask your brother to send it again.'); }
      const here = this.#copies(), wrong = wrongWith(c, here);
      if (wrong) no(wrong);
      const older = here.filter((q) => q.league === c.league).sort((a, b) => b.copy - a.copy), file = older[0]?.file ?? fileFor(title), path = join(this.folder, file);
      if (older.some((q) => join(this.folder, q.file) === this.#file)) this.#shut();
      for (const q of older) { const old = join(this.folder, q.file), db = openSave(old); try { this.#backup(old, db); } finally { db.close(); } if (old !== path) rmSync(old); }
      const db = openSave(part);
      try { db.exec('UPDATE save_meta SET sealed = 0'); db.exec('PRAGMA journal_mode = DELETE'); } finally { db.close(); }
      settle(part, path);
      return file;
    } finally { for (const x of ['', '-wal', '-shm', '-journal']) rmSync(part + x, { force: true }); }
  }
  /** One copy each time a save is opened. The last three are kept. */
  #backup(path: string, db = this.#db!): void {
    const dir = join(this.folder, 'backups'), stem = basename(path, '.sqlite');
    mkdirSync(dir, { recursive: true });
    backupSave(db, join(dir, `${stem}.${Date.now()}.sqlite`));
    for (const old of readdirSync(dir).filter((f) => f.startsWith(`${stem}.`) && /\.\d+\.sqlite$/.test(f)).sort().slice(0, -3)) rmSync(join(dir, old));
  }
  #shut(): void { this.#unsaved.clear(); if (this.#busy) no('A matchday is being saved. Try again in a moment.'); if (this.#playing?.timer) clearInterval(this.#playing.timer); this.#playing?.stop?.(); this.#playing = undefined; this.#db?.close(); this.#db = undefined; this.#s = undefined; this.#file = ''; }
  async close(): Promise<void> { this.#busy = false; this.#shut(); await this.crew.close(); }

  /* ---- looking things up ---- */
  #state(): State { const s = this.#s ?? no('No save is open'); useEconomy(!!s.settings.real); return s; }
  #me(who: number): Seat { return this.#state().seats.find((h) => h.id === who) ?? no('You have no club in this league'); }
  /** Team overall, worked out once a matchday: nothing changes it in between. Forgotten when a matchday ends, because somebody may have looked while it was played. */
  #ovrs = new WeakMap<Season, { round: number; of: Map<number, number> }>();
  #ovr(x: Season, id: number): number {
    let kept = this.#ovrs.get(x);
    if (kept?.round !== x.round) this.#ovrs.set(x, (kept = { round: x.round, of: new Map() }));
    let v = kept.of.get(id);
    if (v === undefined) kept.of.set(id, (v = clubOvr(x, id)));
    return v;
  }
  #season(d: number): Season { return this.#state().seasons[d === 2 ? 1 : 0]; }
  #seasonOf(club: number): Season { return this.#state().seasons.find((x) => x.clubs.has(club)) ?? no('That club does not exist'); }
  #own(me: Seat): Season { return this.#seasonOf(me.club); }
  /** Where the matches of a round are kept: in both divisions, or in the cup */
  #where(round: number): readonly Season[] { const { seasons } = this.#state(); return isCup(round) ? [tiesOf(seasons, round)] : seasons; }
  #in(round: number, club: number): Season { return isCup(round) ? this.#where(round)[0]! : this.#seasonOf(club); }
  /** how long after its kick-off a match is over for certain */
  #length(round: number): number { return isCup(round) ? LONGEST : WHISTLE; }
  #club(id: number): Club { return this.#seasonOf(id).clubs.get(id)!; }
  #find(id: number): { p: Player; club: Club; x: Season; own: PlayerSeason } { for (const x of this.#state().seasons) for (const club of x.clubs.values()) { const p = club.squad.find((q) => q.id === id); if (p) return { p, club, x, own: x.players.get(id)! }; } return no('That player does not exist'); }
  #clubViews(w: World, seasons: readonly Season[], s?: State): ClubView[] {
    const badges = s ? undefined : makeBadges(w.clubs, w.seed);
    return w.clubs.map((c, i) => { const x = seasons.find((q) => q.clubs.has(c.id))!, b = x.bosses.get(c.id)!; return { id: c.id, name: c.name, short: c.short, division: c.division, colours: c.colours, badge: s?.badges.get(c.id) ?? badges![i]!, kits: badged(s?.kits.get(c.id) ?? makeKits(`${w.seed}/${c.name}`, c.colours), s?.badges.get(c.id) ?? badges![i]!), ground: s ? groundName(s, c.id, c.ground) : c.ground, capacity: c.capacity, ...((w) => ({ stands: standsOf(c.capacity, w), ...((n) => n && { site: SIDES.indexOf(n.what as StandSide) as 0 | 1 | 2 | 3 })(w?.now.find((q) => q.what !== 'academy')) }))(((h) => h && s?.settings.works?.[h.id])(s?.seats.find((h) => h.club === c.id))), ovr: round1(this.#ovr(x, c.id)), style: b.system.preset, shape: describe(b.system), ...(!s?.seats.some((h) => h.club === c.id) && { coach: this.#coach(w, c) }) }; });
  }
  /** The head coach of another club, as everybody knows him. His face is made once. */
  #coach(w: World, c: WorldClub): CoachView {
    const q = coachOf(w, c.id), age = w.year - q.born, key = q.face ?? `${w.seed}/${c.id}${q.key ? `/${q.key}` : ''}`;
    let look = this.#coaches.get(key);
    if (!look) { const rng = createRng(`wear/${key}`), is = rng.pick(['suit', 'suit', 'open', 'tracksuit', 'tracksuit', 'shirt', 'jumper'] as const); look = { ...(q.key ? faceBy(q.key).look : makeLook(`coach/${key}/${q.name}`, q.nationality, age, 'm')), wear: wearOf({ is, c: rng.int(0, 11) })! }; this.#coaches.set(key, look); }
    return { id: 700_000 + c.id, name: q.name, g: q.g ?? 'm', age, nationality: q.nationality, look, idea: c.manager.philosophy, known: knownFor(c.manager) };
  }
  #coaches = new Map<string, Look>();
  #form(x: Season, club: number): ('W' | 'D' | 'L')[] { return x.results.filter((r) => r.home === club || r.away === club).slice(-5).map((r) => { const d = (r.score[0] - r.score[1]) * (r.home === club ? 1 : -1); return d > 0 ? 'W' : d < 0 ? 'L' : 'D'; }); }
  #table(x: Season): TableLine[] { return tableOf(x).map((r, i) => ({ ...r, place: i + 1, ovr: round1(this.#ovr(x, r.club)), form: this.#form(x, r.club) })); }
  #scorers(x: Season) { return [...x.clubs.values()].flatMap((c) => c.squad.map((p) => ({ id: p.id, name: p.name, club: c.id, goals: x.players.get(p.id)!.goals, apps: x.players.get(p.id)!.apps, rating: ((o) => (o.apps ? Math.round((o.ratings / o.apps) * 100) / 100 : 0))(x.players.get(p.id)!) }))).filter((p) => p.goals).sort((a, b) => b.goals - a.goals || a.apps - b.apps || a.id - b.id).slice(0, 15); }
  /** When a match kicks off, by season, matchday and home club */
  #slot(x: Season, round: number, home: number): Slot {
    let all = this.#slots.get(x);
    if (!all) this.#slots.set(x, (all = new Map()));
    let r = all.get(round);
    if (!r) all.set(round, (r = kickoffs(timesOf(this.#state().world), round, lastRound(x), x.division, x.fixtures.filter((f) => f.round === round))));
    return r.get(home)!;
  }
  #slots = new WeakMap<Season, Map<number, Map<number, Slot>>>();
  #when(x: Season, round: number, home: number): { date: string; time: string } { const k = this.#slot(x, round, home); return { date: dateOf(this.#state().world.year, round, k.day), time: hourOf(k.at) }; }
  /** Only ever from the views this manager's own screens get: see `export.ts` */
  #export(me: Seat, scope: Scope): { file: string; text: string } {
    const s = this.#state(), x = this.#own(me), clubs = this.#clubViews(s.world, s.seasons, s), next = this.#next(me), home = this.#home(me);
    const them = next && (next.home === me.club ? next.away : next.home), wanted = scope === 'league' ? clubs.map((c) => c.id) : scope === 'opponent' && them !== undefined ? [me.club, them] : [me.club];
    const plans = PLAN_KEYS.flatMap((key) => { const sheet = key === me.plans.on ? me.sheet : me.plans.others[key]; return sheet ? [{ key, name: me.plans.names[key] ?? `Plan ${key}`, starts: key === me.plans.on, sheet: key === me.plans.on ? sheet : repair(x, me.club, sheet).sheet }] : []; });
    const guide = readFileSync(new URL('../../../docs/tactic-files.md', import.meta.url), 'utf8'), from = guide.indexOf('## For the AI');
    const text = exportText({
      scope, date: s.today, manager: me.name, mine: me.club, clubs, tables: [this.#table(s.seasons[0]), this.#table(s.seasons[1])], scorers: [this.#scorers(s.seasons[0]), this.#scorers(s.seasons[1])],
      fixtures: this.#fixtures(me, {}).sort((a, b) => a.date.localeCompare(b.date) || a.home - b.home),
      squads: new Map(wanted.map((id) => [id, this.#club(id).squad.map((p) => this.#card(me, p.id))])), money: this.#books(me), plans,
      reports: [...me.reports.values()].sort(byDate), ...(next && { next: { match: next, report: home.opponent } }), guide: guide.slice(from).replace('## For the AI', '').replace(/^(#{2,}) /gm, '#$1 '),
    });
    const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return { file: `${slug(this.#club(me.club).name)}-${scope}-${s.today}.md`, text };
  }
  /* ---- days ---- */
  #day(me: Seat, date: string, matches: ReadonlyMap<string, FixtureView>): DayView { const s = this.#state(), match = matches.get(date); return { date, weather: forecast(s.world.seed, date, s.today), ...(match && { match }) }; }
  #myDays(me: Seat): Map<string, FixtureView> { return new Map(this.#fixtures(me, { club: me.club }).map((f) => [f.date, f])); }
  /** A day as time goes by: its weather, and for a manager his match */
  #step(me: Seat | undefined, date: string): DayView { const s = this.#state(), f = me && this.#fixtures(me, { club: me.club }).find((q) => q.date === date); return { date, weather: weatherOn(s.world.seed, date), ...(f && { match: f }), clock: MORNING }; }
  /** The days before `until` go by, each with its morning. With `halt` they stop where there is something for him: then that day is the last one in `days`, and it gives true. */
  #walk(days: DayView[], me: Seat | undefined, until: string, halt = false): boolean {
    const s = this.#state();
    while (s.today < until) {
      s.today = daysAfter(s.today, 1)[0]!; s.clock = MORNING;
      const news = this.#morning(s.today);
      if (news && halt) { days.push(this.#step(me, s.today)); return true; }
      if (s.today < until) days.push(this.#step(me, s.today));
    }
    return false;
  }
  /** The books of every month that is over. Days between matches can be skipped, so it asks what is missing and not whether today is the first. */
  #owes = false;
  #months(s: State, date: string): boolean {
    const now = date.slice(0, 7), after = (m: string) => { const [y, k] = m.split('-').map(Number) as [number, number]; return k === 12 ? `${y + 1}-01` : `${y}-${String(k + 1).padStart(2, '0')}`; };
    if (s.handed) return false;
    // a league from before there were books begins with the month it is in
    if (!s.paid) { const [y, k] = new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 7).split('-').map(Number) as [number, number]; s.paid = k === 1 ? `${y - 1}-12` : `${y}-${String(k - 1).padStart(2, '0')}`; }
    let any = false;
    for (let m = after(s.paid); m < now; m = after(m)) {
      for (const me of s.seats) {
        const x = this.#own(me), c = x.clubs.get(me.club)!, purse = s.purses.get(me.club)!;
        const got = monthOf({ division: x.division, capacity: c.capacity }, purse, billOf(c, s.contracts), 0, tableOf(x).findIndex((r) => r.club === me.club) + 1, roomOf(s, me).money!.budget, seatsOf(s, me), sponsorsOf(s, me)); Object.assign(got, monthGate(s, me, x, c, { capacity: c.capacity, ...((w) => ({ built: w.seats, closed: w.closed }))(seatsOf(s, me)) }, this.#matchesOf(me), m)); got.academy = Math.round(academyUpkeep(c.division, worksOf(s, me.id).academy) / 12) + youthMonth(s, me);
        got.interest = interestOn(purse.money);
        const bank = (s.settings.bankBalance?.[me.id] ?? 0) + leftOf(got);
        (s.settings.bankBalance ??= {})[me.id] = bank; (s.ledger ??= []).push({ ...got, staff: payStaff(s, me, m), club: me.club, month: m, balance: bank });
      }
      s.paid = m; any = true;
      for (const me of s.seats) { const got = debtMonth(s, me); for (const l of got.letters) this.#mail(s, this.#me(l.to), 'Owner', l.subject, l.body, l.link); if (got.letters.length) this.#owes = true; for (const o of got.offers) saveOffer(this.#db!, me, o); }
    }
    return any;
  }
  /** Answers to yesterday's offers, new money, and what the scouts found. Saved in one go. Gives whether time should stop for it. */
  #morning(date: string): boolean {
    const s = this.#state(), all = buyers(s), /* the world market has new men before the scouts look */ fresh = !s.handed && date.endsWith('-01-01') ? fillAbroad(s, date) : 0, day = date === turnDay(s.world.year) || s.settings.quietScouts ? undefined : dayOf(date);
    const weekFrom = Date.parse(`${turnDay(s.world.year - 1)}T12:00:00Z`), dayNumber = Math.round((Date.parse(`${date}T12:00:00Z`) - weekFrom) / 86_400_000);
    if (dayNumber > 0 && dayNumber % 7 === 0 && date < turnDay(s.world.year)) {
      this.#flush(); developWeek(s.world, s.seasons, trainedAll(s)); this.#ovrs = new WeakMap(); saveDevelopment(this.#db!, s);
    }
    if (fresh) { this.#flush(); saveFree(this.#db!, s); }
    this.#owes = false;
    if (this.#months(s, date)) { this.#flush(); saveMoney(this.#db!, s); saveSettings(this.#db!, s); }
    if (!s.handed) { const got = worksDone(s, date); if (got.letters.length) { this.#flush(); for (const l of got.letters) this.#mail(s, this.#me(l.to), 'Owner', l.subject, l.body, l.link); for (const g of got.stands) saveGround(this.#db!, g.club, g.capacity, g.side, g.level); saveMoney(this.#db!, s); saveSettings(this.#db!, s); this.#owes = true; this.tell({ type: 'home' }); } }
    let hired = (!s.handed && this.#staffDay(s, date)) || this.#owes;
    if (!s.handed) { const got = youthDay(s, date); if (got.changed || got.letters.length || got.resolved.length) { this.#flush(); for (const l of got.letters) this.#mail(s, this.#me(l.to), 'Head of Youth', l.subject, l.body, l.link); for (const q of got.resolved) { const owner = this.#me(q.owner), other = q.other === undefined ? undefined : this.#me(q.other), destination = q.club ?? other?.name ?? 'the other club'; this.#mail(s, owner, 'Head of Youth', q.went ? `${q.name} has left` : `${q.name} has stayed`, q.went ? `He chose ${destination} after the approach. The compensation was ${cash(q.fee)}.` : 'He chose to stay in your academy.', 'academy'); if (q.went && other) this.#mail(s, other, owner.name, `${q.name} joined your academy`, `You paid ${cash(q.fee)} compensation.`, 'academy'); } const deals = got.resolved.flatMap((q) => q.deal ? [q.deal] : []); if (deals.length) saveMorning(this.#db!, s, [], deals); else if (got.resolved.some((q) => q.went)) saveMoney(this.#db!, s); saveSettings(this.#db!, s); saveMorning(this.#db!, s, [], []); } }
    if (!s.handed) { const got = youthStaff(s, date); if (got.changed || got.letters.length) { this.#flush(); for (const l of got.letters) this.#mail(s, this.#me(l.to), 'Head of Youth', l.subject, l.body, l.link); if (got.moved.length) { this.#ovrs = new WeakMap(); saveMorning(this.#db!, s, [], got.moved); } if (got.letters.length) saveMoney(this.#db!, s); saveSettings(this.#db!, s); } }
    if (date === juneDay(s.world.year)) { this.#june(); saveMoney(this.#db!, s); }
    if (!s.handed && paidUp(s)) saveSettings(this.#db!, s);
    if (lessonsDue(s, date)) { this.#flush(); for (const l of endLessons(s, date)) this.#mail(s, this.#me(l.to), l.sender, l.subject, l.body, l.link); this.#ovrs = new WeakMap(); saveMorning(this.#db!, s, [], []); for (const me of s.seats) saveSheets(this.#db!, me); }
    for (const me of s.seats) if (s.settings.places?.[me.id]) { this.#flush(); const q = pledges(this.#db!, s, me); if (q.changed) { for (const l of q.letters) this.#mail(s, me, 'Assistant coach', l.subject, l.body, l.link); saveMorning(this.#db!, s, [], []); saveSettings(this.#db!, s); } }
    const told = s.seats.flatMap((me) => reports(s, me)); if (told.length) { this.#flush(); for (const l of told) this.#mail(s, this.#me(l.to), 'Scout', l.subject, l.body, l.link); saveMorning(this.#db!, s, [], []); }
    if (!s.handed) { const alerted = this.#shortlistAlerts(s); if (Object.keys(s.settings.shortlistAlerts ?? {}).length) saveSettings(this.#db!, s); if (alerted) saveMorning(this.#db!, s, [], []); }
    { const l = market(this.#db!, s, date, () => this.#flush()); if (l) { for (const q of l) this.#mail(s, this.#me(q.to), 'Analyst', q.subject, q.body, q.link); saveSettings(this.#db!, s); if (l.length) saveMorning(this.#db!, s, [], []); } }
    // the record: what is still in memory has to be in the file first
    if (!s.handed) { this.#flush(); const said = s.seats.filter((me) => heard(s, me)), back = lookBack(this.#db!, s); for (const l of back.letters) this.#mail(s, this.#me(l.to), 'Analyst', l.subject, l.body, l.link); if (said.length || back.changed) saveSettings(this.#db!, s); if (back.letters.length) saveMorning(this.#db!, s, [], []); }
    if (!s.handed) this.#staffWorks(s, date);
    if (moneyDue(date) && date !== turnDay(s.world.year)) this.#staffMoney(s);
    if (!all.length) return hired;
    for (const me of all) { const got = forcedSale(s, me, this.#strong); if (got) { this.#flush(); for (const l of got.letters) this.#mail(s, me, 'Owner', l.subject, l.body, l.link); this.#moved(s, [], got.deals); saveSettings(this.#db!, s); hired = true; } }
    if (this.#clauses(s, date)) { saveMoney(this.#db!, s); saveSettings(this.#db!, s); }
    const due = all.some((me) => me.offers.some((o) => o.state === 'asked' || (o.state === 'open' && o.made < date)) || mayMove(s, me, date)) || loansDue(s, date) || busy(s, date) > 0, costs = new Map(all.map((me) => [me, { fee: 0, wage: 0 }])), names = new Map(all.map((me) => [me, day && day !== 'last' ? namesFor(s, me, date, this.#strong, costs.get(me)) : []])), analystNamesByMe = new Map(all.map((me) => [me, day === 'opens' || day === 'scouts' ? analystNames(s, me, date, this.#strong, this.#db!) : []]));
    if (!due && !day) return hired;
    // what was played on the way must be in the file before somebody changes his club
    this.#flush();
    try {
      const got = this.#deal(s, date);
      for (const me of all) {
      const out = day === 'opens' ? running(s, me) : [], scouts = names.get(me)!, analysts = analystNamesByMe.get(me)!;
      if (out.length) { const names = out.map((p) => p.name).join(', ').replace(/, ([^,]*)$/, ' and $1'), one = out.length === 1; this.#mail(s, me, 'Assistant coach', one ? `${names} has no contract after June` : `${out.length} contracts end on 30 June`, `${names} will leave for nothing if ${one ? 'he doesn’t' : 'they don’t'} sign again. ${date.slice(5) < '06-01' ? 'From today other clubs may talk to them.' : 'This is the last month.'}`.replace('to them', one ? 'to him' : 'to them'), 'contracts'); }
      me.tips.push(...scouts);
      if (analysts.length) { const saved = ((s.settings.analystTips ??= {})[me.id] ??= []); saved.push(...analysts.map((t) => ({ date, player: t.player }))); s.settings.analystTips![me.id] = saved.filter((t) => daysBetween(t.date, date) < 60).slice(-90); }
      saveSettings(this.#db!, s);
      if (day === 'last') this.#mail(s, me, 'Assistant coach', 'The window closes today', 'Tonight offers are answered at 19:00, 20:00, 21:00, 22:00 and 23:00. Clubs that want to sell get cheaper every hour. Whatever is still open at 23:00 is gone.', 'transfers');
      else if (scouts.length) this.#mail(s, me, 'Scout', day === 'opens' ? 'The window is open' : 'Three names for you', `${scouts.map((t) => manOf(s, t.player)!).map(({ p }) => `${p.name} (${p.position})`).join(', ').replace(/, ([^,]*)$/, ' and $1')}. We can pay them, and they would come.${fresh ? ` There are ${fresh} new men on the world market.` : ''}`, 'deals');
      if (analysts.length) this.#mail(s, me, 'Analyst', day === 'opens' ? 'Numbers for the window' : 'Names from the numbers', `${analysts.map((t) => { const m = manOf(s, t.player)!; return `${m.p.name} (${m.p.position})`; }).join(', ').replace(/, ([^,]*)$/, ' and $1')}. I found match data for them in your briefs. Open Recruitment to see my verdict and the numbers behind it.`, 'recruit');
      // he says it once, not every Monday
      else if (day && me.inbox.findLast((m) => m.sender === 'Scout' && !m.link?.startsWith('follow'))?.subject !== 'No names this time') this.#mail(s, me, 'Scout', 'No names this time', noNames(s, me, costs.get(me)!), 'transfers');
      }
      this.#moved(s, got.offers, got.deals);
      return hired || got.news || day === 'opens' || day === 'last' || all.some((me) => !this.#away.has(me.id) && names.get(me)!.length > 0);
    } catch (e) {
      return this.#dayLost(e);
    }
  }
  /** Compare each manager's private shortlist with the last morning and send new alerts. */
  #shortlistAlerts(s: State): boolean {
    let sent = false;
    for (const me of s.seats) {
      const ids = s.settings.shortlisted?.[me.id] ?? [], snapshots = (s.settings.shortlistAlerts ??= {})[me.id] ??= {};
      for (const id of ids) {
        const man = manOf(s, id); if (!man) continue;
        const q = priceOf(s, man, false), prev = snapshots[id], parts: string[] = [];
        if (prev && (prev.price !== q.price || prev.wage !== q.wants)) parts.push(`Price/wage changed: ${cash(prev.price)} to ${cash(q.price)}; wage ask ${cash(prev.wage)} to ${cash(q.wants)} a month.`);
        const remaining = q.ends ? daysBetween(s.today, q.ends) : Infinity;
        if (remaining >= 0 && remaining <= 30 && !prev?.contract) { parts.push(`His contract ends on ${q.ends}.`); snapshots[id] = { ...(prev ?? { price: q.price, wage: q.wants, ends: q.ends }), contract: true }; }
        else if (remaining > 30 && prev?.contract) snapshots[id] = { ...prev, contract: undefined };
        const rival = s.seats.some((other) => other.id !== me.id && other.offers.some((o) => o.player === id && (o.state === 'open' || o.state === 'asked')));
        if (rival && !prev?.rival) parts.push('Another manager has made an offer for him.');
        const base = snapshots[id] ?? prev;
        snapshots[id] = { ...(base ?? { price: q.price, wage: q.wants, ends: q.ends }), price: q.price, wage: q.wants, ends: q.ends, ...(rival ? { rival: true } : { rival: undefined }) };
        if (parts.length) { this.#mail(s, me, 'Scout', `${man.p.name} on your shortlist`, parts.join(' '), `player/${id}`); sent = true; }
      }
      for (const id of Object.keys(snapshots)) if (!ids.includes(Number(id))) delete snapshots[Number(id)];
    }
    return sent;
  }
  /** Answers to everybody's offers, what became of those for their men, and new ones. `round`: of deadline day. `news`: for somebody who is there. */
  #deal(s: State, date: string, round = 0): { offers: Offer[]; deals: Deal[]; news: boolean } {
    const all = buyers(s), away = this.#away, got = answers(s, all, date, this.#strong, round > 0, away);
    if (got.deals.length) this.#ovrs = new WeakMap();
    const lent = round ? { deals: [], letters: [] } : loansOn(s, date), was = all.map((me) => ({ me, ...settleBids(s, me, date, round > 0, away.has(me.id)) })), sold = was.flatMap((q) => q.deals);
    if (sold.length + lent.deals.length) this.#ovrs = new WeakMap();
    const letters: Letter[] = [...all.flatMap((me) => { const l = bidLetter(s, newBids(s, me, date, this.#strong, round, away.has(me.id)).filter((b) => !handled(s, me, b))); return l ? [{ to: me.id, ...l }] : []; }), ...was.flatMap((q) => q.letters.map((l) => ({ to: q.me.id, ...l }))), ...lent.letters, ...got.letters];
    for (const l of letters) this.#mail(s, this.#me(l.to), 'Assistant coach', l.subject, l.body, l.link);
    // what his staff answer for him, and what came of the scout's own offers
    const own = all.map((me) => answerOffers(s, me)); for (const me of all) buysTold(s, me); if (own.some((q) => q.deals.length)) this.#ovrs = new WeakMap();
    // then the other clubs, among themselves
    const theirs = clubsTrade(s, date, this.#strong, round); if (theirs.length) this.#ovrs = new WeakMap();
    return { offers: got.answered, deals: [...got.deals, ...sold, ...lent.deals, ...own.flatMap((q) => q.deals), ...theirs], news: letters.some((l) => !away.has(l.to)) };
  }
  /** The next round of deadline day, if today is one. Who doesn't want the days to stop has none. */
  #hour(): number | undefined { const s = this.#state(), w = windowOn(s.today); return buyers(s).length && !s.settings.quietScouts && w?.to === s.today ? ROUNDS.find((r) => r > s.clock) : undefined; }
  /** One round. What kicks off before it is played first. Gives undefined if his own match comes before it. */
  async #evening(me: Seat, at: number): Promise<DayView[] | undefined> {
    const s = this.#state(), days: DayView[] = [], today = s.today, m = await this.#advance((q) => q.date > today || q.at >= at || this.#stops(me, q), days, me);
    if (typeof m === 'object' && m.date === today && m.at < at) { s.clock = m.at; days.push({ ...this.#step(me, today), clock: m.at }); return days; }
    s.clock = at;
    this.#flush();
    try { this.#round(s, at); } catch (e) {
      const file = basename(this.#file);
      this.#shut(); this.#open(file);
      this.tell({ type: 'problem', text: 'The round could not be saved', detail: e instanceof Error ? e.stack : String(e) });
      return no('The round could not be saved. You are back where it was saved last, and nothing else is lost.');
    }
    days.push({ ...this.#step(me, today), clock: at });
    return days;
  }
  #round(s: State, at: number): void { const got = this.#deal(s, s.today, ROUNDS.indexOf(at) + 1); this.#moved(s, got.offers, got.deals); }
  /** The next round of deadline day, for the room: from the second one on they come by themselves */
  get tonight(): boolean { const s = this.#s; return !!s && s.clock >= ROUNDS[0]! && this.#hour() !== undefined; }
  /** How strong a club is, for a man who thinks about joining it */
  #strong = (club: number): number => this.#ovr(this.#seasonOf(club), club);
  #form_(me: Seat, id: number, promise?: boolean): DealForm {
    const form = formFor(this.#state(), me, manOf(this.#state(), Number(id)) ?? no('That player does not exist'), this.#strong, promise), a = this.#forecast(me);
    if (!a) return form;
    // other open offers are promised already. This one is counted by the form itself.
    const months = a.next.length, aside = asideOf(me), own = me.offers.find((o) => o.player === form.id && waits(o)), others = aside.money + aside.wages * months - (own ? Math.max(0, own.fee) + own.wage * months : 0);
    return { ...form, june: { low: a.low - Math.max(0, others), high: a.high - Math.max(0, others), months } };
  }
  /** Sponsor deals for a league that has none, and the names they put on shirts */
  #deals(s: State, db: Db): void {
    const had = Object.keys(s.settings.sponsors ?? {}).length, open = ensureSponsors(s);
    wearSponsors(s);
    if (Object.keys(s.settings.sponsors ?? {}).length === had) return;
    for (const me of open) this.#mail(s, me, 'Owner', 'Our shirt is free', 'Three firms have made an offer for our shirt. Choose before the first match, or the one we have stays for the season.', 'sponsors');
    saveSettings(db, s); for (const me of s.seats) saveMail(db, me);
  }
  /** every match of his in league and cups this season, finals left out */
  #matchesOf(me: Seat): MyMatch[] {
    const x = this.#own(me);
    const drawn = [...x.fixtures, ...(x.cup?.fixtures ?? []), ...(x.euro?.fixtures ?? [])].filter((f) => (f.home === me.club || f.away === me.club) && !isFinal(f.round)).map((f) => ({ round: f.round, home: f.home, away: f.away, cup: isCup(f.round), month: this.#when(this.#in(f.round, me.club), f.round, f.home).date.slice(0, 7) }));
    // the run-in is drawn at the cut: until then it counts as every other match at home, against a side like any other
    const last = Math.max(0, ...x.fixtures.map((f) => f.round));
    for (let round = last + 1; round <= LEAGUE.rounds; round++) drawn.push({ round, home: round % 2 ? me.club : 0, away: round % 2 ? 0 : me.club, cup: false, month: dateOf(x.world.year, round).slice(0, 7) });
    return drawn;
  }
  /** his deals, and what each ticket price would mean */
  #deals2(me: Seat): SponsorsView | null {
    const s = this.#state(), x = this.#own(me), club = this.#club(me.club), view = sponsorsView(s, me); if (!view) return null;
    const matches = this.#matchesOf(me), months = [...new Set(matches.map((f) => f.month))], w = seatsOf(s, me), ground = { capacity: club.capacity, built: w.seats, closed: 0 }, home = matches.filter((f) => f.home === me.club && !f.cup).length;
    const levels = PRICES.map((level) => {
      const all = months.map((m) => monthGate(s, me, x, club, ground, matches, m, level)), tickets = all.reduce((a, g) => a + g.tickets, 0);
      // how full, on a usual day: against a side that is not one of the big names
      return { level, tickets, shirts: monthGate(s, me, x, club, ground, matches, '', level).shirts * 12, full: crowdShare(level, standing(x, me.club), lost(x, me.club, LEAGUE.rounds + 1), false, false) };
    });
    return { ...view, price: { now: ticketOf(s, me), locked: x.round > 0 || !home, levels } };
  }
  /** what he had at the end of each month of this season, and what is to come */
  #forecast(me: Seat): AheadView | undefined {
    const s = this.#state(), x = this.#own(me), club = this.#club(me.club);
    const past = monthsOf(this.#db!, me.club).flatMap((m) => (m.balance !== undefined && m.month >= `${s.world.year}-07` ? [{ month: m.month, money: m.balance }] : [])).reverse();
    return lookAhead(s, me, x, club, this.#matchesOf(me), past);
  }
  /** Moves on to the kick-off of your next match, or to a day you chose before it. The kick-off times on the way are played at once. */
  async #continue(me: Seat, to?: string): Promise<DayView[]> {
    const s = this.#state(), days: DayView[] = [];
    if (s.online) no('Playing together, time moves on when everybody is ready');
    if (this.#playing || this.#busy) no('A match is being played');
    const until = to && /^\d{4}-\d\d-\d\d$/.test(to) && to > s.today ? to : undefined;
    if (!this.#nextMoment()) return this.#summer(me, until);
    const mine = (m: Moment) => this.#stops(me, m), stop = this.#ahead(mine).at;
    if (stop && stop.date === s.today && stop.at === s.clock) no(this.#plays(me, stop) ? 'It is time for your match' : 'It is time for the match you want to watch');
    const hour = this.#hour();
    try {
      if (hour) return (await this.#evening(me, hour))!;
      const m = await this.#advance(mine, days, me, undefined, until, undefined, true);
      if (m === 'news') return days;
      if (m === 'until') { if (!this.#walk(days, me, until!, true)) days.push(this.#step(me, until!)); }
      else if (m) { if (this.#walk(days, me, m.date, true)) return days; s.today = m.date; s.clock = m.at; days.push({ ...this.#step(me, m.date), clock: m.at }); }
      else no('The season is over');
    } finally { if (this.#s === s) { this.#flush(); saveToday(this.#db!, s); } }
    return days;
  }
  /** One day of simulating: what is played today, the rounds of deadline day, then the next morning. Each day is saved, so he can stop after any of them. Plan: Simulate and Holiday (v1). */
  async #sim(me: Seat, a: { to?: unknown; saved?: unknown; rules?: SimRules; stops?: unknown; holiday?: unknown }): Promise<SimStep> {
    const s = this.#state(), to = String(a?.to), rules = a?.rules;
    if (s.online || s.seats.length > 1) no('Playing together, time moves on when everybody is ready');
    if (s.handed) no('This league was handed over');
    if (this.#playing || this.#busy) no('A match is being played');
    if (!/^\d{4}-\d\d-\d\d$/.test(to) || to <= s.today) no('Choose a day after today');
    if (rules && !(typeof rules.listed === 'boolean' && typeof rules.buy === 'boolean' && ['no', 'limits', 'hold'].includes(rules.offers))) no('Those rules can’t be set');
    const stops = new Set(Array.isArray(a.stops) ? a.stops as StopKind[] : []);
    const days: DayView[] = [], today = s.today, tomorrow = daysAfter(today, 1)[0]!, away: ReadonlySet<number> = new Set(a.saved ? [] : [me.id]), room = roomOf(s, me);
    borrowed.set(room, rules ? { renew: 'he', offers: rules.offers === 'limits' ? 'he' : 'me', lend: rules.offers === 'limits' ? 'he' : 'me', buy: rules.buy ? 'he' : 'me', subs: 'he' } : { renew: 'he', offers: 'he', lend: 'he', buy: 'he', subs: 'he' });
    if (rules) simRules.set(me, rules);
    try {
      // he follows it in the calendar, so there is nothing to catch up with afterwards
      const seen = () => { const played = this.#played(this.#own(me)); if (played > me.seen) { me.seen = played; this.#flush(); saveSeen(this.#db!, me); } };
      const holiday = a.holiday === true, previous = s.settings.away?.[me.id]; if (holiday && previous && returned(previous)) no('Read your last return page first');
      const away9 = holiday ? ((s.settings.away ??= {})[me.id] ??= leaving(s, me, this.#place(me))) : undefined;
      const noted = (turned: boolean) => { if (!away9) return; this.#flush(); dayAway(s, me, away9, this.#place(me), this.#fixtures(me, { club: me.club }), turned); saveSettings(this.#db!, s); };
      if (!this.#nextMoment()) {
        const year = s.world.year; this.#summer(me, tomorrow, false); seen(); noted(s.world.year !== year); if (away9 && (s.world.year !== year || s.today >= to)) { returnAway(away9); saveSettings(this.#db!, s); }
        return { days, done: s.world.year !== year || s.today >= to, ...(s.world.year !== year && { turned: true as const }) };
      }
      const was = before(s, me, !!a.saved);
      for (let hour = this.#hour(); hour !== undefined; hour = this.#hour()) {
        await this.#advance((q) => q.date > today || q.at >= hour!, days, me, away);
        s.clock = hour; this.#flush(); this.#round(s, hour);
      }
      await this.#advance(() => false, days, me, away, today);
      seen();
      this.#walk(days, me, tomorrow); days.push(this.#step(me, tomorrow));
      this.#flush(); saveToday(this.#db!, s); noted(false);
      const found = [...this.#simDay(me), ...news(s, me, was, !!a.saved)].filter((f) => stops.has(f.kind)), why = found[0] && { ...found[0].why, more: found.length - 1 };
      if (away9 && (s.today >= to || !!why)) { returnAway(away9); saveSettings(this.#db!, s); }
      return { days, done: s.today >= to || !!why, ...(why && { why }) };
    } finally { borrowed.delete(room); simRules.delete(me); }
  }
  #place(me: Seat): BackPlace { const table = tableOf(this.#own(me)), at = table.findIndex((r) => r.club === me.club), row = table[at]!; return { place: at + 1, points: row.points, played: row.played }; }
  #back(me: Seat): BackReport | null {
    const s = this.#state(), a = s.settings.away?.[me.id];
    return a && returned(a) ? report(s, me, a, me.inbox.filter((m) => !m.read && (m.date ?? '') >= a.since).reverse().map((m) => this.#mailView(me, m))) : null;
  }
  /** What the new morning itself brings: his match, a final, the window */
  #simDay(me: Seat): { kind: StopKind; why: { text: string; link: string } }[] {
    const s = this.#state(), out: { kind: StopKind; why: { text: string; link: string } }[] = [], f = this.#next(me), w = buyers(s).length ? dayOf(s.today) : undefined;
    if (f && f.date === s.today) {
      const them = this.#club(f.home === me.club ? f.away : f.home).name;
      if (isFinal(f.round)) out.push({ kind: 'final', why: { text: `The ${cupName(f.round)} final is today, against ${them}.`, link: 'club' } });
      out.push({ kind: 'match', why: { text: `You play ${them} today.`, link: 'club' } });
    }
    if (w === 'opens' || w === 'last') out.push({ kind: 'window', why: { text: w === 'opens' ? 'The transfer window opens today.' : 'It is deadline day. The window closes tonight.', link: 'transfers' } });
    return out;
  }
  /** The season is over: the days go by to the next one, or to a day before it. Gives them. */
  #summer(me: Seat | undefined, until?: string, halt = !!me): DayView[] {
    const s = this.#state(), days: DayView[] = [], turn = turnDay(s.world.year), to = until && until < turn ? until : turn;
    if (s.handed) no('This league was handed over');
    if (this.#busy || this.#playing) no('A match is being played');
    // the last night before the turn belongs to the old season, so it can't stop there
    if (!this.#walk(days, me, to, halt)) days.push(this.#step(me, to));
    if (s.today === turn) this.#turn(); else if (s.today >= juneDay(s.world.year)) { this.#june(); saveMoney(this.#db!, s); } else saveToday(this.#db!, s);
    return days;
  }
  /** 1 June: new budgets, once a year */
  #june(): Map<number, Given> | undefined {
    const s = this.#state(), first = s.seats[0]!.club;
    if (s.purses.get(first)!.year > s.world.year) return;
    const given = junePurses(s.world, s.seasons, s.contracts, s.purses, s.seats.map((h) => h.club));
    for (const me of s.seats) {
      const { got: prize } = given.get(me.club)!;
      (s.ledger ??= []).push({ club: me.club, month: juneDay(s.world.year).slice(0, 7), tickets: 0, tv: 0, sponsors: 0, prize, wages: 0, staff: 0, ground: 0, balance: s.settings.bankBalance?.[me.id] ?? 0 });
    }
    s.purses = new Map([...given].map(([id, g]) => [id, g.purse]));
    for (const me of s.seats) { const prize = given.get(me.club)!.got, purse = s.purses.get(me.club)!; s.purses.set(me.club, { ...purse, money: purse.money - prize }); (s.settings.bankBalance ??= {})[me.id] = (s.settings.bankBalance?.[me.id] ?? 0) + prize; const row = s.ledger!.find((r) => r.club === me.club && r.month === juneDay(s.world.year).slice(0, 7))!; row.balance = s.settings.bankBalance[me.id]; }
    // the sponsors: what they owe for the season, and new offers where a deal runs out
    for (const me of s.seats) {
      const { bonus, open } = juneSponsors(s, me), sum = bonus.top + bonus.final;
      if (sum) {
        const bank = (s.settings.bankBalance?.[me.id] ?? 0) + sum; (s.settings.bankBalance ??= {})[me.id] = bank;
        const row = s.ledger!.find((r) => r.club === me.club && r.month === juneDay(s.world.year).slice(0, 7))!; row.sponsors += sum; row.balance = bank;
        this.#mail(s, me, 'Owner', `${cash(sum)} from our sponsors`, `${[bonus.top && `${cash(bonus.top)} for finishing in the top half`, bonus.final && `${cash(bonus.final)} for the cup final`].filter(Boolean).join(', and ')}. It is in the bank; move it into the transfer budget when you need it.`, 'books'); me.inbox.at(-1)!.date = juneDay(s.world.year);
      }
      if (open.length) { this.#mail(s, me, 'Owner', open.length === 1 ? 'A sponsor deal is running out' : 'Sponsor deals are running out', `Three firms have made an offer for ${open.map((k) => ({ shirt: 'our shirt', maker: 'our kit', ground: 'the name of the ground' })[k]).join(' and ')}. Choose before 1 July.`, 'sponsors'); me.inbox.at(-1)!.date = juneDay(s.world.year); }
    }
    for (const me of s.seats) { const { got, cut, purse } = given.get(me.club)!; this.#mail(s, me, 'Owner', `${cash(got)} prize money`, `${cut ? `We finished in the bottom two, so ${cash(cut)} of your transfer budget is gone. ` : ''}${purse.money < 0 ? `We still owe ${cash(-purse.money)}.` : `With what was left you have ${cash(purse.money)} for transfers.`} Together your men may earn ${cash(purse.wages)} a month.`, 'transfers'); me.inbox.at(-1)!.date = juneDay(s.world.year); }
    const deals: Deal[] = [], date = juneDay(s.world.year);
    for (const me of s.seats) {
      const { cut } = given.get(me.club)!, all = (s.settings.stakes ??= {}), was = all[me.id];
      delete all[me.id];
      if (!cut) continue;
      const chosen = was?.year === s.world.year ? was.player : undefined, got = mustSell(s, me, chosen, date, this.#strong);
      all[me.id] = { year: s.world.year, cut, ...(got && { sold: { player: got.deals[0]!.p.id, name: got.name, club: got.club, fee: got.fee } }) };
      if (!got) continue;
      deals.push(...got.deals);
      this.#mail(s, me, 'Owner', `${got.name} is sold`, `We finished in the bottom two, so one of your best had to go. ${this.#club(got.club).name} paid ${cash(got.fee)}, and you can spend it.`, 'deals'); me.inbox.at(-1)!.date = date;
    }
    if (deals.length) { this.#flush(); this.#moved(s, [], deals); }
    saveSettings(this.#db!, s);
    return given;
  }
  /** The next season is there: divisions, ages, who left and who came, new fixtures. Saved in one go. */
  #turn(): void {
    const s = this.#state(), was = s.seasons, ids = s.seats.map((h) => h.club), before = new Map(s.seats.map((h) => { const x = this.#own(h); return [h, { x, club: x.clubs.get(h.club)!, place: tableOf(x).findIndex((r) => r.club === h.club) + 1 }]; }));
    this.#backup(this.#file);
    try {
      this.#flush(); this.#honour();
      this.#june();
      const heads = newHeads(s, this.#away);
      const { up, down } = movers(was.map((x) => tableOf(x).map((r) => r.club)), ids);
      const got = new Map(s.seats.map((h) => { const { x, place } = before.get(h)!, moved = down.includes(h.club) ? 'down' : up.includes(h.club) ? 'up' : undefined; return [h, juneMoney(moved === 'down' ? 2 : moved === 'up' ? 1 : x.division, place, moved)]; }));
      // decision day first, for whoever was not decided about: those who move up are a year older with everybody else
      const stepped = s.seats.map((me) => ({ me, ...youthEnd(s, me) }));
      if (stepped.some((q) => q.moved.length)) saveMorning(this.#db!, s, [], stepped.flatMap((q) => q.moved));
      for (const q of stepped) for (const l of q.letters) this.#mail(s, q.me, 'Head of Youth', l.subject, l.body, l.link);
      const all = buyers(s), trained = trainedAll(s), t = turnYear(s.world, was, ids, trained, new Map(s.seats.map((me) => [me.club, youthSquad(s, me.id).map((b) => b.p)])), true), years = (x: Season, p: Player, look: Look, old?: number): SummerMan & { ovr: number } => ({ id: p.id, name: p.name, age: ageAt(p, t.year), position: p.position, look, ovr: round1(ovrOf(p, x.players.get(p.id)!.memory)), ...(old !== undefined && { was: old }) });
      const gone = new Set(t.left.map((l) => l.id)), born = new Set(t.came.map((c) => c.id));
      // who has stopped at a manager's club after more than a few seasons is carried off. Taken now, while their faces are known.
      const farewells = s.seats.flatMap((me): SmallMoment[] => {
        const club = before.get(me)!.club, stay = club.squad.filter((p) => !gone.has(p.id) && p.position !== 'GK').sort((a, b) => b.ability - a.ability || a.id - b.id).slice(0, 6);
        return t.left.filter((l) => l.club === me.club && l.why === 'retired' && !s.settings.signed?.[me.id]?.some((q) => q.id === l.id && s.world.year - q.year < STAYED)).flatMap((l) => {
          const p = club.squad.find((q) => q.id === l.id);
          return p ? [{ kind: 'farewell' as const, club: me.club, ...this.#faceOf(s, p, t.world.year), mates: stay.map((q) => (({ keeper: _, ...m }) => m)(this.#faceOf(s, q, t.world.year))) }] : [];
        });
      });
      for (const q of stepped) for (const d of q.moved) born.add(d.p.id);
      for (const me of s.seats) { const y = s.settings.youth![me.id]!; y.boys = y.boys.filter((b) => !born.has(b.p.id)); }
      for (const c of t.world.clubs) for (const p of c.squad) if (born.has(p.id)) s.looks.set(p.id, makeLook(`${t.world.seed}/${p.id}/${p.name}`, p.nationality, ageAt(p, t.year), 'm', p.attributes.strength));
      outcome(s, t.grew);
      s.world = t.world; s.seasons = t.seasons; turnSponsors(s); newKits(s); dockSeasons(s); cupSeason(t.seasons); euroSeason(t.seasons); const staffed = staffYear(s, [...before].map(([me, b]) => ({ me, division: b.x.division, place: b.place, clubs: b.x.clubs.size, cup: cupWinner(was[0]!.cup) === me.club })), this.#away); meetPeople(s); s.today = turnDay(t.year - 1); s.clock = MORNING; this.#ovrs = new WeakMap();
      const deals = nextContracts(t.world, t.seasons, s.contracts, ids, all.length > 0);
      s.contracts = deals.contracts;
      const moves = summerMoves(s, all, this.#away, this.#strong, new Map([...trained].map(([club, c]) => [club, (c.youth - 0.5) * TRAINING.youth + ((c.academy ?? 1) - 1) * WORKS.lift])));
      {
        // those who came from the youth team need a contract too
        s.contracts = nextContracts(t.world, t.seasons, s.contracts, ids).contracts; firstClauses(t.world, t.seasons, s.contracts, ids); for (const me of all) { me.listed.clear(); me.lending.clear(); { const club = t.world.clubs.find((c) => c.id === me.club)!; for (const id of me.lessons.keys()) if (!club.squad.some((p) => p.id === id)) me.lessons.delete(id); } }
        for (const id of moves.young) born.add(id);
        for (const me of s.seats) { for (const l of youthIntake(s, me)) this.#mail(s, me, 'Head of Youth', l.subject, l.body, l.link); intakeWork(s, me); }
        for (const l of moves.letters) this.#mail(s, this.#me(l.to), 'Assistant coach', l.subject, l.body, l.link);
      }
      for (const c of t.world.clubs) if (!ids.includes(c.id)) s.purses.set(c.id, atLeast(s.purses.get(c.id)!, billOf(c, s.contracts)));
      for (const [me, { x: old, club, place }] of before) {
        for (const p of this.#club(me.club).squad) if (!born.has(p.id) && !club.squad.some((q) => q.id === p.id)) { joins(s, me, p.id, this.#own(me).players.get(p.id)!.memory.seen); signs(this.#db!, s, me, manOf(s, p.id), { ...((f) => f !== undefined && { from: f })(was.flatMap((y) => [...y.clubs.values()]).find((c) => c.squad.some((q) => q.id === p.id))?.id), fee: 0 }); remember(s, me, manOf(s, p.id)); bought(this.#db!, s, [{ p, own: this.#own(me).players.get(p.id)!, to: me.club }]); }
        const x = this.#own(me), ovr = (p: Player) => round1(ovrOf(p, old.players.get(p.id)!.memory)), now = this.#club(me.club), here = new Set(club.squad.map((p) => p.id)), stay = now.squad.filter((p) => here.has(p.id) && knows(s, me, manOf(s, p.id)!)).map((p) => years(x, p, s.looks.get(p.id)!, ovr(club.squad.find((q) => q.id === p.id)!))), step = (m: SummerMan & { ovr: number }) => Math.round(m.ovr) - Math.round(m.was!);
        me.summer = {
          year: t.year, place, division: old.division as 1 | 2, now: x.division as 1 | 2, champions: t.champions, rest: tableOf(was[0])[LEAGUE.group]!.club, ...((k) => (k?.year === t.year - 1 ? { cut: k.cut, sold: k.sold } : {}))(s.settings.stakes?.[me.id]), up: t.moved.filter((m) => m.to === 1).map((m) => m.club), down: t.moved.filter((m) => m.to === 2).map((m) => m.club),
          left: club.squad.filter((p) => gone.has(p.id)).map((p) => years(old, p, s.looks.get(p.id)!)), came: now.squad.filter((p) => born.has(p.id)).map((p) => years(x, p, s.looks.get(p.id)!)),
          ...({ went: club.squad.filter((p) => !gone.has(p.id) && !now.squad.some((q) => q.id === p.id)).map((p) => ({ ...years(old, p, s.looks.get(p.id)!), ...(moves.to.has(p.id) && { club: moves.to.get(p.id)! }) })), joined: now.squad.filter((p) => !here.has(p.id) && !born.has(p.id)).map((p) => { const m = years(x, p, s.looks.get(p.id)!); return { ...m, ...ownLevel(s, me, manOf(s, p.id)!, m.ovr) }; }) }),
          better: stay.filter((m) => step(m) > 0).sort((a, b) => step(b) - step(a) || b.ovr - a.ovr).slice(0, 5), worse: stay.filter((m) => step(m) < 0).sort((a, b) => step(a) - step(b) || b.ovr - a.ovr).slice(0, 5),
          money: { got: got.get(me)!, has: s.purses.get(me.club)!.money, wages: s.purses.get(me.club)!.wages, bill: billOf(now, s.contracts) }, renewed: deals.renewed.filter((r) => r.club === me.club).map((r) => { const p = now.squad.find((q) => q.id === r.id)!; return { ...years(x, p, s.looks.get(p.id)!), wage: [r.was, r.now] as [number, number] }; }).sort((a, b) => b.wage[1] - a.wage[1]),
        };
        me.reports = new Map(); me.marks = new Set(); me.seen = 0;
        const fixed = repair(x, me.club, me.sheet);
        me.sheet = sheetProblems(x, me.club, fixed.sheet).length ? sameTakers(assistantSheet(x, me.club, { form: me.sheet.form, formIn: me.sheet.formIn, base: me.sheet.base }, me.sheet.style, me.sheet.plan), me.sheet) : fixed.sheet;
        this.#mail(s, me, 'Owner', `A new season in Division ${x.division}`, `${x.division < old.division ? 'We are up. Now show them that we belong there.' : x.division > old.division ? 'A division lower. I want to be back within a year.' : place === 1 ? 'They all want to beat the champions. Do it again.' : 'A clean table, and everybody starts from nothing.'} The first match is on ${new Date(`${this.#next(me)!.date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}.`, 'table');
        if (fixed.changes.length) this.#mail(s, me, 'Assistant coach', 'I had to change your team', `${fixed.changes.join('. ')}. Have a look before the first match.`, 'team');
      }
      this.#tellStaff(s, [...heads, ...staffed]);
      // whoever has no club now keeps his face, as the save does
      const freed = [...t.freed, ...moves.freed], still = new Set(freed.map((p) => p.id)); for (const id of gone) if (!still.has(id)) s.looks.delete(id);
      fillFree(s, freed); fillAbroad(s, s.today, true);
      // the moves above looked at clubs that were not complete yet
      this.#ovrs = new WeakMap(); dress(s); wearSponsors(s);
      saveTurn(this.#db!, s, was); saveSettings(this.#db!, s);
      for (const moment of farewells) this.tell({ type: 'moment', moment });
    } catch (e) {
      const file = basename(this.#file);
      this.#shut(); this.#open(file);
      this.tell({ type: 'problem', text: 'The new season could not be started', detail: e instanceof Error ? e.stack : String(e) });
      no('The new season could not be started. The old one is still there, and nothing is lost.');
    }
  }
  /** Moves the hour on, never back */
  #reach(date: string, at: number): void { const s = this.#state(); if (date > s.today || (date === s.today && at > s.clock)) { s.today = date; s.clock = at; } }
  /** A round has begun and not all of its matches are played */
  #isOpen(x: Season): boolean { return x.division !== 3 && x.round > 0 && x.results.filter((r) => r.round === x.round).length < x.clubs.size / 2; }
  /** The kick-off times of a round that are still to come, in order */
  #moments(round: number): Moment[] {
    const s = this.#state(), all = new Map<string, Moment>();
    for (const x of this.#where(round)) {
      const played = new Set(x.results.filter((r) => r.round === round).map((r) => r.home));
      for (const f of x.fixtures) {
        if (f.round !== round || played.has(f.home)) continue;
        const k = this.#slot(x, round, f.home), date = dateOf(s.world.year, round, k.day), key = `${date} ${String(k.at).padStart(4, '0')}`;
        let m = all.get(key);
        if (!m) all.set(key, (m = { round, date, at: k.at, games: [] }));
        m.games.push({ x, f });
      }
    }
    return [...all.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, m]) => m);
  }
  /** A matchday of the league begins. The Giants have none, but time goes by for them too. */
  #begin(): void { const { seasons } = this.#state(); for (const x of seasons) if (x.division !== 3) beginRound(x); weekAbroad(seasons); }
  /** The next round of the league or of a cup, whichever comes first */
  #nextRound(): number | undefined { const { seasons } = this.#state(), x = seasons[0], league = seasons.some((q) => this.#isOpen(q)) ? x.round : x.round + 1, cup = nextTies(x); return league > lastRound(x) ? cup : cup !== undefined && byDate({ round: cup }, { round: league }) < 0 ? cup : league; }
  #nextMoment(): Moment | undefined { const round = this.#nextRound(); return round === undefined ? undefined : this.#moments(round)[0]; }
  #plays(me: Seat, m: Moment): boolean { return m.games.some((g) => g.f.home === me.club || g.f.away === me.club); }
  /** Time stops there for him: he plays, or he marked a match */
  #stops(me: Seat, m: Moment): boolean { return this.#plays(me, m) || !!this.#marked(me, m); }
  /** The match of this kick-off time that he wants to watch */
  #marked(me: Seat, m: Moment): Fixture | undefined { return m.games.find((g) => me.marks.has(markOf(m.round, g.f.home)))?.f; }
  /** Only matches without managers: a brother's match is live anyway. And none at the time of his own. */
  #mark(me: Seat, round: number, home: number, on: boolean): void {
    const s = this.#state(), x = this.#in(round, home), f = x.fixtures.find((q) => q.round === round && q.home === home) ?? no('There is no such match');
    if (on) {
      if (x.results.some((q) => q.round === round && q.home === home)) no('That match has been played');
      if (s.seats.some((h) => h.club === f.home || h.club === f.away)) no(me.club === f.home || me.club === f.away ? 'That is your own match' : 'A brother plays in it. You can watch it while he plays.');
      const own = this.#in(round, me.club).fixtures.find((q) => q.round === round && (q.home === me.club || q.away === me.club));
      if (own && !minutesBetween(this.#slot(x, round, home), this.#slot(this.#in(round, me.club), round, own.home))) no('You play at that time yourself');
      me.marks.add(markOf(round, home));
    } else me.marks.delete(markOf(round, home));
    saveMark(this.#db!, me, round, home, on);
  }
  #managersIn(m: Moment): Seat[] { return this.#state().seats.filter((h) => m.games.some((g) => g.f.home === h.club || g.f.away === h.club)); }
  /** Plays a kick-off time at once, by result. A manager in `away` has the assistant's team. */
  async #pass(m: Moment, away: ReadonlySet<number> = new Set(this.#state().seats.map((h) => h.id))): Promise<FixtureView[]> {
    const g = (this.#playing = this.#prepare(m, away));
    for (const v of g.views) v.live.finish();
    return this.#finish(g, true, true);
  }
  /** A match that started before `m` is still being played when `m` kicks off */
  #runningAt(q: Moment, m: Moment): boolean { return q.date === m.date && q.at < m.at && q.at + this.#length(q.round) > m.at && !this.#managersIn(q).length; }
  /** What comes before the next kick-off where `stop` holds, in this round: the kick-off times to play first. Those still running at that kick-off are played with it. */
  #ahead(stop: (m: Moment) => boolean): { at?: Moment; first: Moment[] } {
    const next = this.#nextMoment();
    if (!next) return { first: [] };
    const all = this.#moments(next.round), k = all.findIndex(stop), at = k < 0 ? undefined : all[k];
    return { at, first: (k < 0 ? all : all.slice(0, k)).filter((q) => !at || !this.#runningAt(q, at)) };
  }
  /** Plays what comes before the next kick-off where `stop` holds, at once, and gives that kick-off. Within `round` only, if it is given. Stops at the day `until`. Every result goes into `days`. */
  async #advance(stop: (m: Moment) => boolean, days: DayView[], me: Seat | undefined, away: ReadonlySet<number> = new Set(), until?: string, round?: number, halt = false): Promise<Moment | 'until' | 'news' | undefined> {
    for (;;) {
      const next = this.#nextMoment();
      if (!next || (round !== undefined && next.round !== round)) return undefined;
      const { at, first } = this.#ahead(stop);
      // also with nothing to play before his match, he goes no further than the day he chose
      if (!first.length) return at && until && at.date > until ? 'until' : at;
      if (until && first[0]!.date > until) return 'until';
      // kick-off times without managers are played together. One with a manager who is not here is played on its own, with his assistant's team.
      const quiet: Moment[] = [];
      for (const q of first) { if (this.#managersIn(q).length || (until && q.date > until) || (this.#awake(q.date) && quiet.length && q.date !== quiet[0]!.date)) break; quiet.push(q); }
      const run = quiet.length ? quiet : [first[0]!];
      if (this.#walk(days, me, run[0]!.date, halt)) return 'news';
      const got = quiet.length ? await this.#passQuiet(quiet) : [await this.#pass(first[0]!, away)];
      run.forEach((q, k) => days.push({ ...this.#step(me, q.date), clock: q.at + this.#length(q.round), results: got[k] }));
    }
  }
  /** Something can happen in a night before this day, so matches of different days can't be played together */
  #awake(date: string): boolean { const s = this.#state(), all = buyers(s); return all.length > 0 && ((!!dayOf(date) && !s.settings.quietScouts) || all.some((me) => me.offers.some(waits) || mayMove(s, me, date)) || loansDue(s, date) || busy(s, date) > 0); }
  /** Plays kick-off times without managers at once, all in parallel, and closes them in order. Gives the results of each. */
  async #passQuiet(run: readonly Moment[]): Promise<FixtureView[][]> {
    const s = this.#state();
    if (this.#busy || this.#playing) no('A match is already being played');
    this.#busy = true;
    try {
      if (!isCup(run[0]!.round) && !s.seasons.some((q) => this.#isOpen(q))) this.#begin();
      const had = this.#wearer(), at = this.#where(run[0]!.round), readies = run.map((m) => at.flatMap((q) => readyMatches(q, m.games.filter((g) => g.x === q).map((g) => g.f)))), played = await Promise.all(readies.map((rs) => Promise.all(rs.map((r) => this.crew.play(r)))));
      const all = run.map((m, k) => {
        const out = at.flatMap((x) => closeRound(x, readies[k]!.map((ready, i) => ({ ready, match: played[k]![i]! })).filter((q) => x.clubs.has(q.ready.home))).map((p): FixtureView => this.#played_(x, p, this.#unsaved)));
        this.#cupDay(m.round, out);
        this.#reach(m.date, m.at + this.#length(m.round));
        return out;
      });
      this.#crowned(had);
      return all;
    } finally { this.#ovrs = new WeakMap(); this.#busy = false; }
  }
  /** Counts a match that is over, and says how it ended. What men did in the cup is kept apart from the numbers of the league. */
  #played_(x: Season, p: Played, seeds: Map<string, number>): FixtureView {
    seeds.set(matchKey(x.tie ? 0 : x.division, p.round, p.home), p.seed); countIn(this.#state(), x, p);
    return { division: this.#seasonOf(p.home).division, round: p.round, ...this.#when(x, p.round, p.home), home: p.home, away: p.away, score: p.score, ...this.#ended(p) };
  }
  #ended(p: TieEnd): TieEnd { return { ...(p.extra && { extra: true as const }), ...(p.pens && { pens: p.pens }) }; }
  /** Cup ties are over: prize money, letters, and the next draw once its time has come. Also after a league matchday, for the first draw of each cup. */
  #cupDay(round: number, played: readonly FixtureView[]): void {
    const s = this.#state(), month = s.today.slice(0, 7), of = (r: number) => (isFinal(r) ? 'the final' : `the ${{ 'Last 32': 'last 32', 'Last 16': 'last 16', 'Quarter-final': 'quarter-finals', 'Semi-final': 'semi-finals' }[roundName(r, true)] ?? 'next round'}`), cup = cupName(round), link = isEuro(round) ? 'euro' : 'cup';
    if (isCup(round)) for (const p of played) {
      const won = winnerOf({ ...p, score: p.score! }), prize = cupPrize(round), purse = s.purses.get(won), last = isFinal(round);
      if (purse) { const me = seatOf(s, won); if (me) (s.settings.bankBalance ??= {})[me.id] = (s.settings.bankBalance?.[me.id] ?? 0) + prize; else s.purses.set(won, { ...purse, money: purse.money + prize }); }
      for (const id of [p.home, p.away]) {
        const me = seatOf(s, id); if (!me) continue;
        const them = this.#club(id === p.home ? p.away : p.home).name, side = id === p.home ? 0 : 1, sc = p.pens ?? p.score!, how = `${sc[side]}–${sc[1 - side]!}${p.pens ? ' on penalties' : p.extra ? ' after extra time' : ''}`;
        if (id === won) {
          (s.ledger ??= []).push({ club: id, month, tickets: 0, tv: 0, sponsors: 0, prize, wages: 0, staff: 0, ground: 0 });
          if (last) this.#mail(s, me, 'Owner', `We have won the ${cup}`, `${how} against ${them} in the final. ${isEuro(round) ? `We are the best club of all of them, and people will talk about this for as long as there is a club. ${cash(prize)} goes into your budget.` : `The cup stands in my office, and ${cash(prize)} goes into your budget. Whoever wins it is forgiven a place in the bottom two.`}`, link);
          else this.#mail(s, me, 'Owner', `We are in ${of(round + 1)} of the ${cup}`, `${how} against ${them}. That is ${cash(prize)} for your budget.`, link);
        } else this.#mail(s, me, 'Owner', last ? 'We have lost the final' : `We are out of the ${cup}`, `${how} against ${them}. ${last ? 'So close. I was proud of us today.' : 'Now everything goes into the league.'}`, link);
      }
    }
    // the league is over by the day of the Open Cup final, so now it is known who plays abroad next season
    if (isFinal(round) && !isEuro(round) && s.seasons[2]) for (const id of qualified(tableOf(s.seasons[0]).map((r) => r.club), cupWinner(s.seasons[0].cup))) {
      const me = seatOf(s, id), first = tableOf(s.seasons[0])[0]!.club === id, won = cupWinner(s.seasons[0].cup) === id;
      if (me) this.#mail(s, me, 'Owner', 'Next season we play in the Continental Cup', `${first ? 'The champions go there' : won ? 'Whoever wins the Open Cup goes there' : 'The champions won the Open Cup too, so the second place goes to us'}. Six Giants from abroad, one match each round, and ${cash(EURO.prize.reduce((a, b) => a + b, 0) * 1e6)} for whoever wins all three. The draw is in December.`, 'euro');
    }
    for (const next of [drawCup(s.seasons), drawEuro(s.seasons)]) {
      if (next === undefined) continue;
      const x = tiesOf(s.seasons, next), name = cupName(next), last = isFinal(next);
      for (const f of x.fixtures.filter((q) => q.round === next)) for (const id of [f.home, f.away]) {
        const me = seatOf(s, id); if (!me) continue;
        const other = id === f.home ? f.away : f.home, him = seatOf(s, other), c = this.#club(other), giant = giantOf(other), when = new Date(`${this.#when(x, next, f.home).date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
        this.#mail(s, me, 'Assistant coach', last ? `The final: ${c.name}` : `${name}: ${c.name} ${id === f.home ? 'at home' : 'away'}`, `${him ? `${him.name} is next. ` : ''}We play ${c.name}${!giant && c.division !== this.#club(id).division ? ` from Division ${c.division}` : ''} in ${of(next)} on ${when}${last ? `, at ${this.#club(finalGround(s.seasons, f)).ground}` : ''}.${giant ? ` What they do: ${giant.problem.charAt(0).toLowerCase()}${giant.problem.slice(1)}.` : ''} One match: if it is level, there is extra time and then penalties. ${next === CUP.base + 1 ? 'You can choose who takes them, in Team, under Set pieces.' : ''}`.trim(), isEuro(next) ? 'euro' : 'cup');
      }
    }
  }
  /** One of the two cups. For the Continental Cup also the Giants, and who plays in it or would next season. */
  #cup(me: Seat, euro = false): CupView {
    const { seasons } = this.#state(), top = seasons[0], cup = euro ? top.euro : top.cup, rules = euro ? EURO : CUP, ties = this.#fixtures(me, {}).filter((f) => isCup(f.round) && isEuro(f.round) === euro).sort((a, b) => a.round - b.round || a.home - b.home), winner = cupWinner(cup), final = cup?.fixtures.find((f) => isFinal(f.round)), table = tableOf(top).map((r) => r.club);
    return {
      ties, ...(winner !== undefined && { winner }), ...(final && { ground: finalGround(seasons, final) }), ...(!ties.length && top.round <= rules.before && (!euro || top.entrants) && { draw: rules.from }),
      ...(euro && seasons[2] && { giants: [...seasons[2].clubs.values()].sort((a, b) => b.reputation - a.reputation || a.id - b.id).map((c) => ({ club: c.id, problem: giantOf(c.id)?.problem ?? '', ...this.#star(seasons[2]!, c) })), ...(top.entrants && { entrants: top.entrants }), ...(top.round > 0 && { next: qualified(table, cupWinner(top.cup)), settled: cupWinner(top.cup) !== undefined && top.round >= lastRound(top) }) }),
    };
  }
  #star(x: Season, c: Club): Pick<NonNullable<CupView['giants']>[number], 'star'> {
    const s = this.#state(), fame = (p: Player) => fameOf(s, { p, club: c, x, own: x.players.get(p.id)! }), p = c.squad.reduce((a, b) => (fame(b) > fame(a) ? b : a));
    return { star: { id: p.id, name: p.name, position: p.position, age: ageAt(p, x.world.year), look: s.looks.get(p.id)! } };
  }
  /** Matches played at once and not saved yet, by their seed */
  #unsaved = new Map<string, number>();
  /** Saves what was played at once. If it cannot be saved, the league goes back to the file. */
  #flush(): void {
    if (!this.#unsaved.size) return;
    try { saveMatchday(this.#db!, this.#state(), this.#unsaved); this.#unsaved.clear(); this.#honour(); } catch (e) {
      const file = basename(this.#file);
      this.#shut(); this.#open(file);
      this.tell({ type: 'problem', text: 'A matchday could not be saved', detail: e instanceof Error ? e.stack : String(e) });
      no('The matchday could not be saved. You are back before kick-off, and nothing else is lost.');
    }
  }
  #calendar(me: Seat, month: string): DayView[] {
    if (!/^\d{4}-\d\d$/.test(month)) no('A month looks like 2026-11');
    const first = `${month}-01`, n = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate(), all = this.#myDays(me);
    const games = Map.groupBy(this.#fixtures(me, {}).filter((f) => f.date.startsWith(month) && f.home !== me.club && f.away !== me.club), (f) => f.date);
    return [first, ...daysAfter(first, n - 1)].map((d) => { const other = games.get(d) ?? [], marked = other.filter((f) => f.marked); return { ...this.#day(me, d, all), ...(other.length && { games: other.length }), ...(marked.length && { marked }) }; });
  }
  #fixtures(me: Seat, a: Commands['fixtures'][0]): FixtureView[] {
    const s = this.#state();
    const nights = euroSeason(s.seasons), all = [...s.seasons, ...(a.division ? [] : [cupSeason(s.seasons), ...(nights ? [nights] : [])])], out = all.filter((x) => (a.division ? x.division === a.division : a.club ? x.clubs.has(a.club) : true)).flatMap((x) => {
      const done = new Map(x.results.map((r): [string, TieEnd & { score: [number, number] }] => [`${r.round}/${r.home}`, r]));
      const worn = wearersIn(x), crown = (f: { round: number; home: number; away: number }) => { const id = worn[f.round]; return id !== undefined && (id === f.home || id === f.away) ? { crown: id } : {}; };
      return x.fixtures.filter((f) => (!a.round || f.round === a.round) && (!a.club || f.home === a.club || f.away === a.club)).map((f): FixtureView => ({ division: x.tie ? this.#seasonOf(f.home).division : x.division, round: f.round, ...this.#when(x, f.round, f.home), home: f.home, away: f.away, score: done.get(`${f.round}/${f.home}`)?.score, ...this.#ended(done.get(`${f.round}/${f.home}`) ?? {}), ...(isFinal(f.round) && { ground: finalGround(s.seasons, f) }), ...crown(f), reported: me.reports.has(f.round) && (f.home === me.club || f.away === me.club), ...(me.marks.has(markOf(f.round, f.home)) && { marked: true }) })).filter((f) => !a.date || f.date === a.date);
    });
    return a.club ? out.sort((p, q) => p.date.localeCompare(q.date)) : out;
  }
  #why(x: Season, p: Player): { hurts?: Reason; helps?: Reason; all: Reason[] } { const m = x.players.get(p.id)?.memory; if (!m?.seen) return { all: [] }; const all = explain(x, p, usualScores(m)).map((r) => ({ ...r, pull: round1(r.pull) })), r = mainReason(all); return { hurts: r.against, helps: r.for, all }; }
  #status(o: PlayerSeason): { status: Status; out?: PlayerRow['out'] } { return o.injured ? { status: 'injured', out: { matches: o.injured, why: o.injury ?? 'injured' } } : o.banned ? { status: 'suspended', out: { matches: o.banned, why: 'suspended' } } : { status: o.energy < 78 ? 'tired' : 'fit' }; }
  /** On loan, and the next match is against his own club */
  #apart(x: Season, id: number): { status: Status; out: PlayerRow['out'] } | undefined { const o = x.players.get(id); return o && !o.injured && !o.banned && barred(x, id) ? { status: 'suspended', out: { matches: 1, why: 'on loan from the next opponent' } } : undefined; }
  #row(me: Seat, p: Player, own: boolean, eyes = eyesOf(this.#state(), me)): PlayerRow {
    const man = manOf(this.#state(), p.id)!, o = man.own, x = man.x ?? this.#state().seasons[0], known = knows(this.#state(), me, man), m = o.memory, h = m.history, mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length), now = this.#why(x, p), r = own ? (now.hurts && (!now.helps || -now.hurts.pull >= now.helps.pull) ? now.hurts : now.helps ?? now.hurts) : undefined;
    return {
      id: p.id, name: p.name, number: p.number, position: p.position, unit: UNIT_OF[p.position], others: POSITIONS.filter((q) => q !== p.position && (p.learned[q] ?? 0) >= 0.88), age: ageAt(p, x.world.year), nationality: p.nationality, foot: p.foot, view: viewOn(this.#state(), me, man, eyes), ...(own && ownLevel(this.#state(), me, man, ovrOf(p, m), eyes)), ...(known && { trend: h.length >= 4 ? round1(mean(h.slice(-3).map((q) => q.over)) - mean(h.slice(-8, -3).map((q) => q.over))) : 0, limit: this.#limit(p, own, m) }),
      energy: Math.round(o.energy), ...this.#status(o), ...(own && this.#apart(x, p.id)), apps: o.apps, goals: o.goals, assists: o.assists, yellows: o.yellows, reds: o.reds, rating: o.apps ? Math.round((o.ratings / o.apps) * 100) / 100 : 0, recent: o.recent.map(round1), look: this.#state().looks.get(p.id)!, ...(own && { ends: this.#state().contracts.get(p.id)?.ends }), ...(p.style && { style: p.style }), note: r ? { good: r.pull > 0, text: r.text } : undefined,
    };
  }
  /** A rough idea of his limit: off by a little, and narrower the longer he has been watched. The real number never leaves the server. */
  #limit(p: Player, own: boolean, m: PlayerSeason['memory']): [number, number] {
    return outlook(this.#state().world.seed, p, m, ageAt(p, this.#state().world.year), own ? Math.min(1, m.seen / 24) : 0);
  }
  #card(me: Seat, id: number): PlayerCard {
    const man = manOf(this.#state(), id) ?? no('That player does not exist'), { p, club, own: o } = man, x = man.x ?? this.#state().seasons[0], own = club?.id === me.club, m = o.memory, now = this.#why(x, p), needs = known(p, m), ovr = ovrOf(p, m), level = (over: number) => round1(showingAt(p, SHIFT.ordinary + over));
    const s = this.#state(), eyes = eyesOf(s, me), sure = knows(s, me, man), habit = habits(s, me, man, eyes), attributes = showing(p, SHIFT.ordinary + m.now);
    for (const k of Object.keys(attributes) as (keyof typeof attributes)[]) attributes[k] = Math.round(attributes[k]);
    const mate = m.partner === undefined ? undefined : club?.squad.find((q) => q.id === m.partner);
    return {
      ...this.#row(me, p, own, eyes), userWatched: (s.settings.userWatched?.[me.id] ?? []).includes(id), userWatchPlaces: Math.max(0, 5 - (s.settings.userWatched?.[me.id]?.length ?? 0)), shortlisted: (s.settings.shortlisted?.[me.id] ?? []).includes(id), ...(!own && s.contracts.get(id)?.loan?.from !== me.club && { follow: ((f, a) => ({ on: f.includes(id) || a.some((q) => q.player === id), ...(a.some((q) => q.player === id) && !f.includes(id) && { auto: true }), weeks: weeksOn(s, me, id), room: Math.max(0, SCOUT_FOLLOWS - f.length - a.length) }))(followed(s, me), s.settings.watching?.[me.id] ?? []) }), ...(!own && { advice: adviceOf(s, me, man) }), ...(own && { teach: teaching(this.#state(), me, p) }), ...(o.cup?.apps && { cup: { apps: o.cup.apps, goals: o.cup.goals, assists: o.cup.assists } }), ...(o.euro?.apps && { euro: { apps: o.euro.apps, goals: o.euro.goals, assists: o.euro.assists } }), habits: habit, traits: habit ? p.traits : [], ...(habit && { weak: p.weak ?? 3 }),
      ...(sure ? { attributes, best: m.seen >= 3 ? level(m.best) : round1(ovr), worst: m.seen >= 3 ? level(m.worst) : round1(ovr) } : { staff: staffOn(s, me, man, numbersFor(this.#db!, id, {}), (f) => FIGURES.find((q) => q.id === f)?.name ?? f, eyes) }),
      hurts: own ? now.hurts : undefined, helps: own ? now.helps : undefined, reasons: own ? now.all : [], needs: { main: own ? needs.main : undefined, second: own ? needs.second : undefined, seen: m.seen }, partner: own && mate ? { name: mate.name, bond: Math.round(understanding(x.pairs, p.id, mate.id)) } : undefined, levels: sure ? m.history.map((h) => ({ round: h.round, ovr: level(h.over) })) : [], awards: awardsOf(this.#db!, id), career: careerOf(this.#db!, id).map(({ ovr: was, ...c }) => ({ ...c, ...(sure && { ovr: was }) })), money: priceOf(this.#state(), man, own), ...(club && { club: club.id }), ...(man.abroad && { abroad: man.abroad.country }), ...((l) => l && { loan: l.from })(this.#state().contracts.get(id)?.loan), ...((j) => j && { job: j })(this.#job(me, p, own)),
    };
  }
  /** The role he has in your team, or would have, and the men around him there */
  #job(me: Seat, p: Player, own: boolean): PlayerCard['job'] {
    const x = me.sheet, into = slotsOf(x.formIn), at = own ? x.xi.indexOf(p.id) : -1, like = (q: Position) => q === p.position ? 2 : lineOf(q) === lineOf(p.position) && (!/^[LR]/.test(q) || q[0] === p.position[0]) ? 1 : 0, level = (i: number) => { const q = this.#club(me.club).squad.find((z) => z.id === x.xi[i]); return q ? shownOf(q, this.#own(me).players.get(q.id)!.memory) : 0; },
      // a man from outside comes in for the weaker of two
      slot = at >= 0 ? at : into.map((q, i) => ({ i, k: like(q) })).filter((o) => o.k).sort((a, b) => b.k - a.k || level(a.i) - level(b.i))[0]?.i ?? -1;
    if (slot < 0) return undefined;
    const squad = this.#club(me.club).squad, men = x.xi.flatMap((id, i) => { const q = i === slot ? undefined : squad.find((z) => z.id === id); return q ? [{ id, name: q.name, position: into[i]!, ...(q.style && { style: q.style }), role: x.rolesIn[i]! }] : []; });
    return { role: x.rolesIn[slot]!, position: into[slot]!, plays: at >= 0, men };
  }
  #market(me: Seat): MarketRow[] {
    const s = this.#state(), eyes = eyesOf(s, me), row = (man: Man, stances?: ReadonlyMap<number, Stance>): MarketRow => {
      const { p, club, own: o } = man, x = man.x ?? s.seasons[0], { price, asked, wants, ends } = priceOf(s, man, false, stances);
      const owner = club && seatOf(s, club.id), external = club?.id !== me.club, interested = external && mindAt(s, me, man, this.#strong).comes, loanInterested = external && !noLoan(s, me, man) && interested;
      return { id: p.id, name: p.name, ...(club && { club: club.id }), ...(man.abroad && { abroad: man.abroad.country }), position: p.position, others: POSITIONS.filter((q) => q !== p.position && (p.learned[q] ?? 0) >= 0.88), age: ageAt(p, x.world.year), nationality: p.nationality, ...(club?.id === me.club && ownLevel(s, me, man, ovrOf(p, o.memory), eyes)), view: viewOn(s, me, man, eyes), scouted: habits(s, me, man, eyes), ...this.#status(o), apps: o.apps, goals: o.goals, rating: o.apps ? Math.round((o.ratings / o.apps) * 100) / 100 : 0, ...(p.style && { style: p.style }), price, asked, wants, ends, ...((l) => l && { loan: l.from })(s.contracts.get(p.id)?.loan), ...(owner?.listed.has(p.id) && { listed: true }), ...(owner?.lending.has(p.id) && { loanListed: true }), ...(interested && { interested: true }), ...(loanInterested && { loanInterested: true }), ...(windowOn(s.today) && club && (owner?.lending.has(p.id) || toLend(s, man, stances)) && { lends: true }) };
    };
    return [...s.seasons.flatMap((x) => [...x.clubs.values()].flatMap((club) => { const stances = stancesOf(club, x); return club.squad.map((p) => row({ p, club, x, own: x.players.get(p.id)! }, stances)); })), ...[...s.free.values()].map((f) => row(f))];
  }
  #books(me: Seat): MoneyView {
    const s = this.#state(), x = this.#own(me), club = this.#club(me.club), purse = s.purses.get(me.club)!, stances = stancesOf(club, x);
    const staff = roomOf(s, me).money!; const academyReserve = s.settings.academyReserve?.[me.id] ?? 0;
    const scoutingCommitted = roomOf(s, me).people.filter((p) => p.job === 'scout' || p.job === 'analyst').reduce((n, p) => n + p.wage, 0);
    return { bank: s.settings.bankBalance?.[me.id] ?? 0, staff: { budget: staff.budget, left: staff.left, committed: wagesOf(roomOf(s, me)), scouting: s.settings.scoutingAllocation?.[me.id] ?? scoutingCommitted, scoutingCommitted }, academyReserve, debt: debtView(s, me), aside: asideOf(me), money: purse.money - academyReserve, wages: purse.wages, bill: billOf(club, s.contracts), men: club.squad.map((p) => { const m = priceOf(s, { p, club, x, own: x.players.get(p.id)! }, true, stances); return { id: p.id, name: p.name, position: p.position, age: ageAt(p, x.world.year), ...ownLevel(s, me, { p, club, x, own: x.players.get(p.id)! }, ovrOf(p, x.players.get(p.id)!.memory)), look: s.looks.get(p.id)!, wage: m.wage!, wants: m.wants, ends: m.ends, worth: m.price, last: m.ends <= `${x.world.year + 1}-06-30`, ...(m.clause && { clause: m.clause }), ...(me.listed.has(p.id) && { listed: me.listed.get(p.id)! }), ...((n) => n && { next: n.club })(s.contracts.get(p.id)!.next), ...((l) => l && { loan: l.from })(s.contracts.get(p.id)!.loan) }; }) };
  }

  /* ---- the club screen ---- */
  /** Matchdays that are behind us. The engine counts one from its kick-off. */
  /** matchdays that are over */
  #played(x: Season): number { return x.round - (this.#isOpen(x) ? 1 : 0); }
  /** the report of his latest match */
  #last(me: Seat): MatchReport | undefined { return [...me.reports.values()].sort(byDate).at(-1); }
  #next(me: Seat): FixtureView | undefined { return this.#fixtures(me, { club: me.club }).find((f) => !f.score); }
  #home(me: Seat): Home {
    const s = this.#state(), x = this.#own(me), round = this.#played(x), club = me.club, next = this.#next(me), ahead = this.#ahead((q) => this.#stops(me, q)), stop = ahead.at, look = stop && !this.#plays(me, stop) ? this.#marked(me, stop) : undefined, rows = [...this.#club(club).squad].map((p) => this.#status(x.players.get(p.id)!).status), table = this.#table(x);
    return {
      staff: { coach: { name: personAt(s, me, 'assistant').name, face: this.#staff(me, SIGNS.assistant) }, physio: { name: personAt(s, me, 'physio').name, face: this.#staff(me, SIGNS.physio) }, scout: { name: personAt(s, me, 'scout').name, face: this.#staff(me, SIGNS.scout) }, attack: { name: personAt(s, me, 'attack').name, face: this.#staff(me, SIGNS.attack) }, defence: { name: personAt(s, me, 'defence').name, face: this.#staff(me, SIGNS.defence) }, keepers: { name: personAt(s, me, 'keepers').name, face: this.#staff(me, SIGNS.keepers) } }, ...(!s.handed && { wants: asksOf(s, me).map((a) => ({ ...a, face: this.#staff(me, SIGNS[a.job]) })) }), key: `${s.league}/${me.id}`, ...(s.settings.real && { real: true as const }), ...(!s.handed && { ideas: ideasFor(s, me).map((i) => ({ ...i, face: this.#staff(me, SIGNS[i.by]) })), hands: { eleven: handOf(roomOf(s, me), 'eleven'), rest: handOf(roomOf(s, me), 'rest'), sees: notices(s, me, round), renew: handOf(roomOf(s, me), 'renew'), buy: handOf(roomOf(s, me), 'buy'), his: hisOffers(s, me), ...((a) => Object.keys(a).length > 0 && { bids: a })(adviceOn(s, me)) } }), did: didLately(s, me), ...((e) => e && { early: e })(next && !s.handed ? nearlyBack(s, me) : undefined), waiting: asideOf(me).men, ...(buyers(s).length && { window: openNow(s), bids: me.bids.filter((b) => b.state === 'open').length + askedOf(s, me).length, ...((h) => h && { hour: hourOf(h) })(this.#hour()) }), handed: s.handed ? this.#me(s.handed).name : undefined, missed: me.seen < round && !s.handed ? this.#missed(me, round) : undefined, save: s.name, date: s.today, clock: s.clock, kickoff: !ahead.first.length && !!stop && stop.date === s.today && stop.at === s.clock, watch: look && this.#fixtures(me, { club: look.home, round: look.round })[0], matches: this.#matches(), pitch: next && daysBetween(s.today, next.date) <= 7 ? pitchWords(matchWeather(s.world.seed, next.date, (d) => forecast(s.world.seed, d, s.today))) : [], today: this.#day(me, s.today, this.#myDays(me)), week: ((all) => daysAfter(s.today, 7).map((d) => this.#day(me, d, all)))(this.#myDays(me)), round, rounds: lastRound(x), manager: { name: me.name, look: me.look, g: me.g, club }, next: next && (onTv(s, x, { ...next, month: '', cup: isCup(next.round) }) ? { ...next, tv: true as const } : next), opponent: next && this.#scout(next.home === club ? next.away : next.home, next.crown === club, club), problems: next ? sheetProblems(x, club, me.sheet) : [], table, last: this.#last(me), paper: this.#paper(me, next), /* last week's names from the scouts are old news */ inbox: me.inbox.filter((m, i, all) => m.sender !== 'Scout' || !!m.link?.startsWith('follow') || i === all.findLastIndex((q) => q.sender === 'Scout' && !q.link?.startsWith('follow'))).slice(-12).reverse().map((m) => this.#mailView(me, m)),
      form: this.#form(x, club), squad: { fit: rows.filter((r) => r === 'fit').length, tired: rows.filter((r) => r === 'tired').length, out: rows.filter((r) => r === 'injured' || r === 'suspended').length, ovr: round1(this.#ovr(x, club)) }, over: !next, live: !!this.#eye(me.id), year: s.world.year, summer: me.summer, ...(s.settings.away?.[me.id] && returned(s.settings.away[me.id]!) && { back: true as const }), turns: next ? undefined : turnDay(s.world.year), end: next ? undefined : this.#end(me),
    };
  }
  /** The season is over: who won it, his prize, and in the bottom two what it costs him */
  #end(me: Seat): EndView {
    const s = this.#state(), top = s.seasons[0], t = tableOf(top), x = this.#own(me), champ = t[0]!.club, seat = seatOf(s, champ), { squad } = this.#club(champ), paid = s.purses.get(me.club)!.year > s.world.year, k = s.settings.stakes?.[me.id], mine = k?.year === s.world.year ? k : undefined;
    const often = [...squad].sort((a, b) => top.players.get(b.id)!.apps - top.players.get(a.id)!.apps || a.id - b.id).slice(0, 11), cap = squad.find((p) => p.id === seat?.sheet.xi[seat.sheet.captain]) ?? often.reduce<Player | undefined>((a, b) => (a && a.attributes.leadership >= b.attributes.leadership ? a : b), undefined);
    const { up, down } = movers(s.seasons.map((q) => tableOf(q).map((r) => r.club)), s.seats.map((h) => h.club)), moved = up.includes(me.club) ? 'up' : down.includes(me.club) ? 'down' : undefined;
    return {
      ...((id) => id !== undefined && { cup: id })(cupWinner(top.cup)), ...((id) => id !== undefined && { euro: id })(cupWinner(top.euro)), ...(s.seasons[2] && { abroad: qualified(t.map((r) => r.club), cupWinner(top.cup)) }), champions: champ, points: t[0]!.points, ahead: t[0]!.points - t[1]!.points, rest: t[LEAGUE.group]!.club, scorer: this.#scorers(top)[0], paid, prize: juneMoney(moved === 'up' ? 1 : x.division, tableOf(x).findIndex((r) => r.club === me.club) + 1, moved),
      ...(cap && { captain: { id: cap.id, name: cap.name, look: s.looks.get(cap.id)!, age: ageAt(cap, s.world.year), number: cap.number, keeper: cap.position === 'GK' } }),
      ...(!paid && punished(s.seasons).includes(me.club) && { stake: { cut: MONEY.cut, chosen: mine?.player, owner: this.#staff(me, 'Owner')!, men: atStake(s, me).map((m) => ({ id: m.p.id, name: m.p.name, age: ageAt(m.p, s.world.year), position: m.p.position, look: s.looks.get(m.p.id)!, ...ownLevel(s, me, m, ovrOf(m.p, m.own.memory)), worth: m.worth })) } }),
      ...((a) => a.length > 0 && { awards: a })(allAwards(this.#db!).filter((r) => r.year === s.world.year && r.place === 1 && r.award !== 'team')),
      ...(paid && mine?.sold && { sold: { name: mine.sold.name, club: mine.sold.club, fee: mine.sold.fee, cut: mine.cut ?? 0 } }),
    };
  }
  /** What the world makes of his last match. Gone after two days, and on the day of the next one. */
  #paper(me: Seat, next?: FixtureView): PaperView | undefined {
    const s = this.#state(), r = this.#last(me); if (!r || daysBetween(r.date, s.today) > 2 || next?.date === s.today) return undefined;
    const x = this.#own(me), side = r.home === me.club ? 0 as const : 1 as const, them = side ? r.home : r.away, seen = (q: { home: number; score: [number, number] }) => (q.home === me.club ? q.score : q.score.toReversed()) as [number, number], ties = [...(x.cup?.results ?? []), ...(x.euro?.results ?? [])], cup = ties.find((q) => q.round === r.round && q.home === r.home), mine = [...x.results, ...ties].filter((q) => byDate(q, r) < 0 && (q.home === me.club || q.away === me.club)).sort(byDate), before = mine.filter((q) => q.home === them || q.away === them), met = before.length === 1 ? before[0] : undefined, brother = seatOf(s, them), y = this.#seasonOf(them);
    return paperOf(r, side, { us: this.#club(me.club).name, them: this.#club(them).name, ovr: [this.#ovr(x, me.club), this.#ovr(y, them)], earlier: mine.map(seen), ...(met && { first: seen(met) }), place: this.#placeAt(me.club, r.round)!, of: x.clubs.size, division: x.division, settled: isCup(r.round) || x.results.filter((q) => q.round === r.round).length === x.clubs.size / 2, ...(cup && { tie: { step: CUP.rounds - cupOf(r.round).rounds + cupStep(r.round), cup: cupName(r.round), through: winnerOf(cup) === me.club, ...(cup.extra && { extra: true as const }), ...(cup.pens && { pens: (side ? cup.pens.toReversed() : cup.pens) as [number, number] }) } }), ...(brother && { brother: brother.name }), hunts: ['high press', 'gegenpress'].includes(y.bosses.get(them)!.system.preset), ground: this.#club(r.ground ?? r.home).ground, ...((id) => (id === me.club ? { crown: 'us' as const } : id === them ? { crown: 'them' as const } : {}))(wearersIn(x)[r.round]) }, me.club);
  }
  /** His place after a matchday, if there was one */
  #placeAt(club: number, round: number): number | undefined { const x = this.#seasonOf(club); return round ? tableOf({ ...x, results: x.results.filter((r) => r.round <= round) }).findIndex((r) => r.club === club) + 1 : undefined; }
  /** One club's part of matchdays `from` to `to` */
  #stretch(me: Seat, from: number, to: number) {
    const { club } = me, results = this.#fixtures(me, { club }).filter((f) => (isCup(f.round) ? !!f.score && (from < 2 || byDate(f, { round: from - 1 }) > 0) : f.round >= from && f.round <= to));
    return { results, was: this.#placeAt(club, from - 1), place: this.#placeAt(club, to) ?? 0, points: results.filter((f) => !isCup(f.round)).reduce((n, f) => { const d = f.score ? (f.score[0] - f.score[1]) * (f.home === club ? 1 : -1) : -1; return n + (d > 0 ? (f.crown !== undefined && f.crown !== club ? CROWN.win : 3) : d === 0 ? 1 : 0); }, 0) };
  }
  #missed(me: Seat, to: number): Missed {
    const from = me.seen + 1, x = this.#own(me);
    return { from, to, ...this.#stretch(me, from, to), out: this.#club(me.club).squad.flatMap((p) => { const o = this.#status(x.players.get(p.id)!).out; return o ? [{ id: p.id, name: p.name, ...ownLevel(this.#state(), me, manOf(this.#state(), p.id)!, ovrOf(p, x.players.get(p.id)!.memory)), look: this.#state().looks.get(p.id)!, age: ageAt(p, x.world.year), ...o }] : []; }), unread: me.inbox.filter((m) => !m.read).length };
  }
  /** What was played after matchday `after`, for everybody: results, places and the games between brothers */
  recap(after: number, year = this.#state().world.year): Recap {
    // seasons that ended since then
    const ended = pastSeasons(this.#db!).filter((p) => p.year >= year).map((p) => ({ year: p.year, places: this.#state().seats.map((h) => { const d = p.tables[0].some((r) => r.club === h.club) ? 1 : 2 as const, later = pastSeasons(this.#db!).find((q) => q.year === p.year + 1); return { id: h.id, place: p.tables[d - 1]!.find((r) => r.club === h.club)!.place, division: d as 1 | 2, now: later ? (later.tables[0].some((r) => r.club === h.club) ? 1 : 2) as 1 | 2 : this.#own(h).division as 1 | 2 }; }) }));
    if (ended.length) after = 0;
    const s = this.#state(), to = this.#played(s.seasons[0]), from = after + 1, managed = new Set(s.seats.map((h) => h.club)), people = s.seats.map((h) => ({ id: h.id, name: h.name, look: h.look, g: h.g, club: h.club, ...this.#stretch(h, from, to) }));
    const meetings = people.flatMap((p) => p.results).filter((f) => f.home !== undefined && managed.has(f.home) && managed.has(f.away)).filter((f, i, all) => all.findIndex((q) => q.round === f.round && q.home === f.home) === i), seen = new Set(people.flatMap((p) => [p.club, ...p.results.flatMap((f) => [f.home, f.away])]));
    // whether somebody has a report of a match is his own business
    for (const f of [...people.flatMap((p) => p.results), ...meetings]) delete f.reported;
    return { title: s.name, from, to, ...(ended.length && { ended }), people, meetings, clubs: this.#clubViews(s.world, s.seasons, s).filter((c) => seen.has(c.id)), handed: s.handed ? this.#me(s.handed).name : undefined };
  }
  #scout(id: number, /** you wear the Crown */ hunted = false, mine?: number): OpponentReport {
    const x = this.#seasonOf(id), c = this.#club(id), b = x.bosses.get(id)!, last = b.last, notes: string[] = [];
    if (last) {
      const from = startOf({ start: last.start, press: last.press ?? 1 });
      if (from === 'high') notes.push(last.press === 2 ? 'They start at your box and hunt the ball.' : 'They press you at your own box.'); else if (from === 'low') notes.push('They wait in their own half and let you have the ball.'); else if (last.press === 2) notes.push('They hunt the ball from halfway.');
      if (last.push === 'in') notes.push('They push you inside.'); else if (last.push === 'out') notes.push('They push you to the side.');
      if (last.marking === 'men') notes.push('Everybody follows his own man. Runs pull them apart.');
      if (last.trap) notes.push('They play an offside trap.');
      if (last.line === 2) notes.push('Their defence stands high. There is space behind it.'); else if (last.line === 0 && last.compact === 2) notes.push('They defend deep and tight. Space will be wide.');
      if (last.win === 'counter') notes.push('They break fast when they win the ball.');
      if (last.tempo === 0 && last.pass === 0) notes.push('They keep the ball and wait for a gap.');
    } else notes.push(giantOf(id) ? 'They play no league, so we only know their usual style.' : 'First match of the season, so we only know their usual style.');
    { const k = c.manager.who; if (k?.was !== undefined && k.was === mine) notes.unshift(`${k.g === 'f' ? 'She' : 'He'} was your assistant until July ${k.since.slice(0, 4)}.`); if (k?.led) notes.unshift(k.led.club === mine ? `${k.g === 'f' ? 'She' : 'He'} led your club until July ${k.led.until.slice(0, 4)}.` : `${k.g === 'f' ? 'She' : 'He'} led ${this.#club(k.led.club).name} until July ${k.led.until.slice(0, 4)}.`); }
    if (hunted) notes.unshift('You wear the Crown, so they pick their strongest men.');
    const fame = (p: Player) => fameOf(this.#state(), { p, club: c, x, own: x.players.get(p.id)! });
    // the men you will notice most, by what they do on the pitch: the assistant guesses who plays
    const eleven = pickLineup(c.squad, b.system, edgeIn(x, c, undefined, hunted)), into = slotsOf(b.system.formIn ?? b.system.form);
    if (eleven) notes.push(...aboutThem(eleven.xi.map((p, i) => ({ name: p.name, style: p.style, at: into[i]!, level: fame(p) }))));
    const best = c.squad.filter((p) => { const o = x.players.get(p.id)!; return !o.injured && !o.banned; }).map((p) => ({ p, o: x.players.get(p.id)! })).sort((a, q) => (q.o.goals * 3 + fame(q.p)) - (a.o.goals * 3 + fame(a.p)))[0];
    return { club: id, ovr: round1(this.#ovr(x, id)), place: tableOf(x).findIndex((r) => r.club === id) + 1, style: b.system.preset, shape: describe(b.system), notes, danger: best && { id: best.p.id, name: best.p.name, look: this.#state().looks.get(best.p.id)!, age: ageAt(best.p, x.world.year), goals: best.o.goals, apps: best.o.apps } };
  }
  /** Numbers run through the whole league, so no two messages share one */
  #mail(s: State, me: Seat, sender: string, subject: string, body: string, link?: string): void { me.inbox.push({ id: Math.max(0, ...s.seats.map((h) => h.inbox.at(-1)?.id ?? 0)) + 1, round: s.seasons[0].round, sender, subject, body, link, read: false, date: s.today }); }
  #mailView(me: Seat, m: Mail): MailView { return { ...m, face: this.#staff(me, m.sender, m.date) }; }
  #staff(me: Seat, job: string, date?: string): NonNullable<MailView['face']> {
    // every club has its own people. The host's keep the faces they had before there were seats.
    return faceBy(faceOf(this.#state(), me, job, date));
  }

  /* ---- the team ---- */
  /** After somebody moves, his role must fit the new position. Anything else wrong is left for the checks. */
  #fixed(me: Seat, sheet: Sheet): Sheet { const wrong = sheetProblems(this.#own(me), me.club, sheet); if (wrong.some((w) => /Unknown shape|eleven players from|incomplete/.test(w))) no(wrong[0]!); return fixRoles(this.#own(me), me.club, sheet); }
  /** Safe to do sums with: ids exist and every part is there. It may still name injured players. */
  #readable(me: Seat, sheet: Sheet): void { const wrong = sheetProblems(this.#own(me), me.club, sheet).filter((w) => !/injured|suspended|twice|goalkeeper/.test(w)); if (wrong.length) no(wrong[0]!); }
  #planProblems(me: Seat, sheet: Sheet): string[] { return sheetProblems(this.#own(me), me.club, sheet).filter((w) => !/injured|suspended|twice|goalkeeper/.test(w)); }
  #legal(me: Seat, sheet: Sheet): void { const wrong = sheetProblems(this.#own(me), me.club, sheet); if (wrong.length) no(wrong[0]!); }
  #tonight(me: Seat, sheet: Sheet): TonightView {
    const x = this.#own(me);
    this.#readable(me, sheet);
    const t = teamTonight(x, me.club, sheet);
    // a man he doesn't know yet counts as what his staff think of him, and his own numbers stay away
    const s = this.#state(), new_ = t.players.flatMap((p, i) => { const man = manOf(s, p.player); return man && !knows(s, me, man) ? [{ id: p.player, off: guessed(s, me, man) - shownOf(man.p, man.own.memory), unit: UNIT_OF[slotsOf(sheet.form)[i]!] }] : []; }), off = new_.reduce((a, q) => a + q.off, 0) / 11, units = { ...t.units };
    for (const q of new_) units[q.unit] += q.off / Math.max(1, slotsOf(sheet.form).filter((z) => UNIT_OF[z] === q.unit).length);
    return { overall: round1(t.overall + off), usual: round1(t.usual + off), units, style: round1(t.style), settled: t.settled, players: t.players.map((p) => { const r = mainReason(p.reasons); const k = new_.find((q) => q.id === p.player), at = (v: number) => (k ? Math.round(v + k.off) : round1(v)); return { player: p.player, ...(k && { guess: true as const }), level: at(p.level), levels: [at(p.levels[0]), at(p.levels[1]), at(p.levels[2])], usual: at(p.usual), fit: p.fit, energy: Math.round(p.energy), hurts: r.against, helps: r.for }; }), problems: sheetProblems(x, me.club, sheet), ideas: ideaChoices(x, me.club, sheet) };
  }
  #team(me: Seat, plan = me.plans.on): TeamView {
    const p = me.plans, more = { plan, starts: p.on, plans: labels(me), rules: p.rules, presets: [...me.presets.keys()].sort() }, x = plan === p.on ? undefined : p.others[plan]; if (!PLAN_KEYS.includes(plan)) no('Unknown plan');
    if (!x) return { ...more, ...(plan !== p.on && { copy: true }), sheet: me.sheet, tonight: this.#tonight(me, me.sheet) };
    // men may have left since he made it
    const r = repair(this.#own(me), me.club, x); return { ...more, ...(r.changes.length && { changes: r.changes }), sheet: r.sheet, tonight: this.#tonight(me, r.sheet) };
  }

  /* ---- a matchday ---- */
  #view(who: number): View | undefined { return this.#playing?.views.find((v) => v.me.id === who); }
  #eye(who: number): Eye | undefined { return this.#playing?.eyes.find((e) => e.me.id === who); }
  #may(wrong: string | undefined): void { if (wrong) no(wrong); }
  /** Does he decide about the clock? Also when his own match is over, and from the stands when no manager plays. Gives the match he does it for. */
  #clock(who: number): LiveMatch {
    const day = this.#playing?.day, e = this.#eye(who);
    if (!day) { const mine = this.#live(who); return e?.on.live ?? mine; }
    if (!e || day.over) return no('No match is being played');
    if (!day.decides(who)) no('Only those who play decide about the clock');
    if (!day.presence.here(who)) no('You are away and the assistant is in charge. Say that you are back first.');
    return e.on.live;
  }
  /** His match, if he may do something in it */
  #live(who: number): LiveMatch {
    const v = this.#view(who), day = this.#playing?.day;
    if (!v && this.#eye(who)) return no('You are watching. Only those who play can do that');
    if (!v || day?.over || v.live.over) return no('No match is being played');
    if (day && !day.presence.here(who)) no('You are away and the assistant is in charge. Say that you are back first.');
    return v.live;
  }
  /** His match, once it has begun. Whoever sees the other line-up first has nothing from it. */
  #begun(who: number): LiveMatch { const g = this.#live(who); return g.phase === 'walk-out' ? no('The match has not begun. You can change things as soon as the clock starts') : g; }
  #pushed(): null { this.#push(true); return null; }
  /** What a manager's club plays with. In a league played together nobody is there to be asked, so a team that cannot play is put right. */
  #sheetFor(me: Seat, away: ReadonlySet<number>): Sheet {
    const x = this.#own(me), { sheet: s } = me;
    const awayPlan = this.#state().settings.away?.[me.id], holiday = awayPlan && planOf(awayPlan);
    if (away.has(me.id)) return slips(x, me.club, holiday?.saved ? s : sameTakers(assistantSheet(x, me.club, { form: s.form, formIn: s.formIn, base: s.base }, s.style, s.plan), s), worthOf(roomOf(this.#state(), me), 'assistant'), `${x.world.seed}/${x.world.year}/${me.id}/${this.#next(me)?.round}`);
    return sheetProblems(x, me.club, s).length ? repair(x, me.club, s).sheet : s;
  }
  /** Sets up the matches of one kick-off time, with every team as it is now. The round begins with its first kick-off. */
  #prepare(m: Moment, away?: ReadonlySet<number>, shared = false): Playing {
    const s = this.#state(), them = this.#managersIn(m);
    if (this.#busy || this.#playing) no('A match is already being played');
    if (!away) for (const me of them) this.#legal(me, me.sheet);
    const sheets = new Map(them.map((h) => [h, away ? this.#sheetFor(h, away) : h.sheet]));
    if (!isCup(m.round) && !s.seasons.some((q) => this.#isOpen(q))) this.#begin();
    // matches without a manager that kicked off earlier and are still going are played with these
    const games = [...this.#moments(m.round).filter((q) => this.#runningAt(q, m)).flatMap((q) => q.games), ...m.games];
    const readies = this.#where(m.round).flatMap((q) => readyMatches(q, games.filter((g) => g.x === q).map((g) => g.f), new Map(them.filter((h) => q.clubs.has(h.club)).map((h) => [h.club, choiceOf(q, h.club, sheets.get(h)!)]))));
    const done = new Map<Ready, Match>(), lives = new Map<Ready, LiveMatch>(), round = this.#where(m.round).flatMap((x) => x.fixtures.filter((f) => f.round === m.round).map((f) => ({ x, f })));
    const views = them.map((me): View => {
      const ready = readies.find((r) => r.home === me.club || r.away === me.club)!, side: Side = ready.home === me.club ? 0 : 1, met = lives.get(ready), live = met ?? new LiveMatch(ready, side, undefined, shared);
      live.join(side, sheets.get(me)!, me.plans); if (handOf(roomOf(s, me), 'subs') === 'he') live.autoSub[side] = true;
      lives.set(ready, live);
      return { me, side, live, ready, start: this.#start(ready, round, { side, may: 'all', beside: shared }), kick: { sheet: structuredClone(sheets.get(me)!), out: this.#club(me.club).squad.filter((p) => { const o = this.#own(me).players.get(p.id)!; return o.injured || o.banned; }).map((p) => p.id), ...(away?.has(me.id) && { away: true as const }) } };
    });
    const all = Promise.all(readies.filter((r) => !lives.has(r)).map(async (r) => { done.set(r, await this.crew.play(r)); })).then(() => undefined);
    this.#reach(m.date, m.at);
    return { away, views, eyes: views.map(({ me, live, ready }) => ({ me, on: { live, ready }, seen: 0, sent: 0, lastNow: 0 })), lives, moment: m, readies, round, done, all };
  }
  /** Turns somebody's screens to a match that is being played. One between AI clubs is played on the clock from then on, and starts at the minute it has reached. */
  #look(me: Seat, home: number): void {
    const g = this.#playing, day = g?.day;
    if (g && !day) return this.#glance(g, me, home);
    // before the first match is on the clock nothing is over
    if (!g || !day || (day.lives.length && day.over)) return no('No match is being played');
    if (!day.presence.here(me.id)) no('You are away. Say that you are back first.');
    const ready = g.readies.find((r) => r.home === home) ?? no('That match is not being played now');
    let live = g.lives.get(ready);
    if (!live) {
      const k = this.#slot(this.#in(ready.round, home), ready.round, home), before = minutesBetween(k, { ...k, at: g.moment.at }), lead = day.lead, wall = (lead ? this.#wall(lead) : 0) + before;
      if (wall >= this.#length(ready.round)) no('That match is over');
      live = new LiveMatch(ready, 0, undefined, true);
      if (before) { const rest = wall >= 45 && wall < 45 + BREAK; live.enter(minuteAt(wall)!, wall >= 45 + BREAK ? 2 : 1, rest ? LIVE.halfTime * (1 - (wall - 45) / BREAK) : undefined); } else if (lead) live.beside(lead);
      // a tie that needed no extra time
      if (live.over) no('That match is over');
      day.join(live, before > 0); g.lives.set(ready, live);
    }
    let e = this.#eye(me.id);
    if (!e) g.eyes.push((e = { me, on: { live, ready }, seen: 0, sent: 0, lastNow: 0 }));
    Object.assign(e, { on: { live, ready }, seen: 0, sent: live.visible, heard: undefined, again: false, party: undefined, told: false, hold: true });
    this.#list(true);
  }
  /** Playing alone: another match of the same hour, while his own stands still. Nothing of it is kept: played again later it ends the same. */
  #glance(g: Playing, me: Seat, home: number): void {
    const v = this.#view(me.id), e = this.#eye(me.id);
    if (!v || !e || v.live.over || this.#state().online) return no('No match is being played');
    if (home === e.on.ready.home) return;
    let on = { live: v.live, ready: v.ready };
    if (home !== v.ready.home) {
      const ready = g.readies.find((r) => r.home === home) ?? no('That match is not being played now');
      const k = this.#slot(this.#in(ready.round, home), ready.round, home), wall = this.#wall(v.live) + minutesBetween(k, { ...k, at: g.moment.at });
      if (wall >= this.#length(ready.round)) no('That match is over');
      const live = new LiveMatch(ready, 0);
      if (wall >= 1) { const rest = wall >= 45 && wall < 45 + BREAK; live.enter(minuteAt(wall)!, wall >= 45 + BREAK ? 2 : 1, rest ? LIVE.halfTime * (1 - (wall - 45) / BREAK) : undefined); }
      if (live.over) no('That match is over');
      live.speed = v.live.speed;
      on = { live, ready };
    }
    // back at his own, it waits for him to go on
    g.held = on.live === v.live && v.live.phase === 'play';
    Object.assign(e, { on, seen: 0, sent: on.live.visible, heard: undefined, again: false, party: undefined, told: false, hold: true });
  }
  #startFor(e: Eye): LiveStart {
    const v = this.#view(e.me.id), g = this.#playing!;
    if (v && v.ready === e.on.ready) return v.start;
    if (v && !g.day) return this.#start(e.on.ready, g.round, { side: 0, watching: true, may: 'clock', beside: false, aside: v.ready.home });
    return this.#start(e.on.ready, g.round, { side: 0, watching: true, may: v ? 'all' : g.day!.decides(e.me.id) ? 'clock' : 'nothing', beside: true });
  }
  #start(ready: Ready, round: Playing['round'], how: Pick<LiveStart, 'side' | 'watching' | 'may' | 'beside' | 'aside'>): LiveStart {
    const s = this.#state(), x = this.#in(ready.round, ready.home), own = this.#seasonOf(ready.home), final = isFinal(ready.round), [h, a] = [ready.home, ready.away].map((id) => badged(s.kits.get(id)!, s.badges.get(id)!)) as [Kits, Kits], away = a[awayChoice(h, a)], k0 = { ...keeperKit(h.home, away, h.keeper), badge: h.home.badge }, k1 = { ...keeperKit(away, h.home, a.keeper, k0), badge: away.badge }, rng = createRng(ready.seed).stream('day'), c = this.#club(final ? finalGround(s.seasons, ready) : ready.home);
    const person = (p: Player): LivePlayer => ({ id: p.id, name: p.name, number: p.number, look: s.looks.get(p.id)!, age: ageAt(p, s.world.year), apps: x.players.get(p.id)?.apps ?? 0, goals: x.players.get(p.id)?.goals ?? 0, assists: x.players.get(p.id)?.assists ?? 0, ...(p.style && { style: p.style }) }), place = final || isEuro(ready.round) ? -14 : tableOf(own).findIndex((r) => r.club === ready.home);
    const cards: [LineCard, LineCard] = [this.#sheetCard(ready, 0), this.#sheetCard(ready, 1)], met = cards.every((q) => q.manager && !q.manager.coach) ? [...own.results, ...(own.cup?.results ?? []), ...(own.euro?.results ?? [])].filter((r) => (r.home === ready.home && r.away === ready.away) || (r.home === ready.away && r.away === ready.home)).map((r) => ({ round: r.round, home: r.home, score: r.score })) : undefined;
    return {
      cards, ...(final && { squads: [ready.home, ready.away].map((id) => this.#club(id).squad.map((p) => ({ ...person(p), ...(p.position === 'GK' && { keeper: true as const }) }))) as NonNullable<LiveStart['squads']> }), ...(met && { met }), ...((id) => id !== undefined && (id === ready.home || id === ready.away) && { crown: id })(wearersIn(x)[ready.round]), round: ready.round, ...(final && { ground: c.id }), home: ready.home, away: ready.away, ...how, kits: [h.home, away], keepers: [k0, k1], players: [ready.lineups[0].xi.map(person), ready.lineups[1].xi.map(person)], bench: [ready.lineups[0].bench.map(person), ready.lineups[1].bench.map(person)],
      attendance: Math.round(Math.min(c.capacity, (c.capacity - ((h) => (h ? seatsOf(s, h).closed : 0))(seatOf(s, c.id))) * shareAt(s, own, ready.home, ready.away, ready.round, isCup(ready.round)) * (0.98 + rng.next() * 0.04))), ...this.#when(x, ready.round, ready.home), weather: ready.weather, pitch: pitchWords(ready.weather), others: round.filter((q) => q.f.home !== ready.home).map(({ x: q, f }) => ({ division: this.#seasonOf(f.home).division, home: f.home, away: f.away, ...this.#when(q, f.round, f.home) })),
    };
  }
  /** What everybody may know about a team before the kick-off */
  #sheetCard(ready: Ready, side: Side): LineCard {
    const s = this.#state(), club = side ? ready.away : ready.home, x = this.#seasonOf(club), l = ready.lineups[side], me = s.seats.find((h) => h.club === club);
    return { base: l.base ?? l.form, captain: l.xi[l.captain]?.id ?? 0, place: tableOf(x).findIndex((r) => r.club === club) + 1, division: x.division, form: this.#form(x, club), manager: me ? { id: me.id, name: me.name, look: me.look, g: me.g } : ((q) => ({ id: q.id, name: q.name, look: q.look, g: q.g, coach: q.age }))(this.#coach(s.world, x.clubs.get(club)!)) };
  }
  /** Plays what comes before your next kick-off, at once. With `marks` it stops before that at a match you marked. */
  async #toMine(who: number, alone = true, marks = false): Promise<Moment> {
    const me = this.#me(who);
    if (alone && this.#state().seats.length > 1) no('A league with several managers is played together, under Online');
    // another manager's match on the way is played with the team he saved
    const m = (await this.#advance((q) => (marks ? this.#stops(me, q) : this.#plays(me, q)), [], me)) || no('The season is over');
    if (m === 'until' || m === 'news') return no('The season is over');
    this.#flush();
    return m;
  }
  async #kickoff(who: number): Promise<LiveStart> {
    const m = await this.#toMine(who, true, true), me = this.#me(who);
    if (!this.#plays(me, m)) {
      // from the stands. If the page is closed, the match still ends by itself.
      this.#playLive(m, new Set(), { here: () => true, absent: () => false }, true).catch((e: unknown) => this.tell({ type: 'problem', text: e instanceof Error ? e.message : String(e) }));
      const e = this.#eye(who) ?? no('No match is being played');
      e.hold = false;
      return this.#startFor(e);
    }
    const g = (this.#playing = this.#prepare(m)), v = g.views[0]!;
    v.live.comesOut(this.walk);
    v.live.unhurried = this.waits && !this.#state().online;
    let last = performance.now();
    g.timer = setInterval(() => {
      const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000);
      last = g.moved = now;
      if (this.#playing !== g) return;
      // the one on his screen runs: his own, or another he has turned to while his own waits
      if (!g.held) (this.#eye(who)?.on.live ?? v.live).advance(dt);
      this.#push();
      if (v.live.over && !this.#busy) { clearInterval(g.timer); this.#finish(g).then(() => this.tell({ type: 'over', report: v.me.reports.get(v.ready.round)!, ...this.#ending(g, v.me.id) }, v.me.id), (e: unknown) => this.tell({ type: 'problem', text: e instanceof Error ? e.message : String(e) })); }
    }, 50);
    return v.start;
  }
  #ending(g: Playing, who: number): { end?: Ending } { const on = g.eyes.find((e) => e.me.id === who)?.on; return on ? { end: { home: on.ready.home, best: bestOf(on.live.m), ...this.#title(on.ready) } } : {}; }
  /** Is this the match in which the league is won, or the last one of the club that has won it? */
  #title(ready: Ready): { title?: NonNullable<Ending['title']> } {
    if (isCup(ready.round)) return {};
    const x = this.#seasonOf(ready.home), champ = clinched(x), side = champ === ready.home ? 0 as const : champ === ready.away ? 1 as const : undefined;
    if (side === undefined) return {};
    const trophy = ready.round === LEAGUE.rounds;
    if (!trophy && clinched(x, x.results.filter((r) => r.round < ready.round)) === champ) return {};
    return { title: { side, trophy, squad: this.#everybody(champ!) } };
  }
  /** everybody at a club, as he is shown in a celebration */
  #everybody(club: number): (LivePlayer & { keeper?: true })[] {
    const s = this.#state(), x = this.#seasonOf(club);
    return this.#club(club).squad.map((p) => ({ id: p.id, name: p.name, number: p.number, look: s.looks.get(p.id)!, age: ageAt(p, s.world.year), apps: x.players.get(p.id)?.apps ?? 0, goals: x.players.get(p.id)?.goals ?? 0, assists: x.players.get(p.id)?.assists ?? 0, ...(p.position === 'GK' && { keeper: true as const }) }));
  }
  /** The champions' bus: once every league match is played, and only for a club that one of the managers looks after */
  #parade(): ParadeView | null {
    const s = this.#state(), x = s.seasons[0];
    if (!x.results.some((r) => r.round === LEAGUE.rounds)) return null;
    const club = tableOf(x)[0]!.club, me = s.seats.find((h) => h.club === club); if (!me) return null;
    const players = this.#everybody(club), named = me.sheet?.xi[me.sheet.captain], lead = players.find((p) => p.id === named) ?? [...players].filter((p) => !p.keeper).sort((a, b) => b.apps - a.apps)[0];
    return { year: s.world.year, club, players: players.map((p) => (p === lead ? { ...p, captain: true as const } : p)), manager: { id: me.id, name: me.name, look: me.look, g: me.g } };
  }
  /** this season's awards, with the looks of everybody who is named */
  #gala(): GalaView | null {
    const s = this.#state(), rows = allAwards(this.#db!).filter((r) => r.year === s.world.year);
    if (!rows.length) return null;
    const people: GalaView['people'] = {};
    for (const r of rows) {
      if (r.player === undefined) { const me = seatOf(s, r.club), c = me ? undefined : this.#coach(s.world, this.#club(r.club)); people[`m${r.club}`] = c ? { id: c.id, look: c.look, g: c.g, age: c.age } : { id: me!.id, look: me!.look, g: me!.g, age: 45 }; continue; }
      const man = manOf(s, r.player);
      if (man) people[`p${r.player}`] = { id: r.player, look: s.looks.get(r.player)!, age: ageAt(man.p, s.world.year) };
    }
    return { year: s.world.year, rows, people };
  }
  /** Sends what the clock has reached, and nothing after it */
  #push(now = false): void { for (const e of this.#playing?.eyes ?? []) this.#send(e, now); }
  /** Tells everybody what is being played, once a second at most and only when something changed */
  #list(now = false): void {
    const g = this.#playing, at = performance.now();
    if (!g?.day || (!now && g.list && at - g.list.at < 1000)) return;
    const matches = this.#matches(), text = JSON.stringify(matches);
    if (text !== g.list?.text) this.tell({ type: 'matches', matches });
    g.list = { at, text };
  }
  /** The matches of this hour, those with a manager or a watcher first */
  #matches(): MatchNow[] {
    const g = this.#playing, lead = g?.day?.lead;
    if (!g || !lead) return [];
    const wall = this.#wall(lead), seats = this.#state().seats;
    return g.readies.map((r): MatchNow => {
      const x = this.#in(r.round, r.home), now = this.#standing(g, x, r, g.moment, wall);
      return { home: r.home, away: r.away, division: this.#seasonOf(r.home).division, score: now.score ?? [0, 0], minute: Math.floor(now.minute), over: now.over, ...(lead.phase === 'walk-out' && now.minute <= 1 && { soon: true }), managers: seats.filter((h) => h.club === r.home || h.club === r.away).map((h) => h.id), watching: g.eyes.filter((e) => e.on.ready === r && !g.views.some((v) => v.me === e.me && v.ready === r)).map((e) => e.me.id) };
    }).sort((a, b) => b.managers.length - a.managers.length || b.watching.length - a.watching.length);
  }
  #send(g: Eye, now: boolean): void {
    if (g.hold) return;
    const { live } = g.on;
    const cues = g.heard === undefined ? [] : live.cues(g.heard); g.heard = live.head;
    if (cues.length) this.tell({ type: 'cues', home: g.on.ready.home, cues }, g.me.id);
    const to = live.visible, from = Math.max(Math.min(g.sent, to), to - 2400);
    // while a goal is shown again there are no new frames, but the screens must know where the replay is, and when it is over
    if (to >= g.sent || live.phase === 'play' || live.replay || live.party || g.again) {
      g.again = !!live.replay || !!live.party;
      // extra pictures are sent once
      const p = live.party, extra = p && g.party !== p ? live.extra : [], n = Math.max(0, to - from + 1), size = FRAME.size * 2, first = FRAME.header * 8, head = new Float64Array(FRAME.header), data = new Uint8Array(first + (n + extra.length) * size);
      g.party = p;
      head[0] = from; head[1] = live.head; head[2] = live.skips ? 0 : 1; head[3] = this.#playing?.moved ?? performance.now();
      const r = live.replay;
      head[4] = r ? r.at : -1; head[5] = r?.angle ?? 0; head[6] = r?.strike ?? 0; head[7] = r?.goal ?? 0;
      head[8] = p ? p.at : -1; head[9] = p?.what.end ?? 0; head[10] = extra.length; head[11] = live.cuts;
      data.set(new Uint8Array(head.buffer), 0);
      for (let i = 0; i < n; i++) { const f = live.shown(from + i); data.set(new Uint8Array(f.buffer), first + i * size); }
      extra.forEach((f, i) => data.set(new Uint8Array(f.buffer), first + (n + i) * size));
      g.sent = Math.max(g.sent, to + 1);
      this.tell({ type: 'frames', data: data.buffer }, g.me.id);
    }
    if (now || performance.now() - g.lastNow > 240 || (live.over && !g.told)) { g.told = live.over; g.lastNow = performance.now(); this.tell({ type: 'live', now: this.#nowFor(g) }, g.me.id); }
  }
  /** For a screen that has just joined: everything it missed */
  catchUp(who = this.host): LiveNow | undefined { const e = this.#eye(who); return e && this.#nowFor(e, 0); }
  #nowFor(e: Eye, from = e.seen): LiveNow {
    const g = this.#playing!, own = this.#view(e.me.id), { live, ready } = e.on, { seen: upTo, ...now } = live.now(from, own?.ready === ready ? own.side : null);
    e.seen = upTo;
    if (own) now.timeouts = own.live.timeouts[own.side];
    if (g.day) now.shared = g.day.view(e.me.id, live);
    if (g.held) now.paused = true;
    const x = this.#in(ready.round, ready.home), mine = this.#slot(x, ready.round, ready.home), wall = this.#wall(live), at = { date: this.#when(x, ready.round, ready.home).date, at: mine.at };
    now.clock = mine.at + wall;
    now.others = g.round.filter((q) => q.f.home !== ready.home).map(({ x, f }) => this.#standing(g, x, f, at, wall));
    return now;
  }
  /** Minutes on the wall since a live match kicked off */
  #wall(l: LiveMatch): number { return l.over ? (l.m.half > 2 ? LONGEST : WHISTLE) : l.phase === 'half-time' && l.half === 1 ? 45 + BREAK * (1 - Math.max(0, l.left) / LIVE.halfTime) : wallAt(l.minute, l.half); }
  /** Another match as it stands `wall` minutes after the kick-off `at`: some finished yesterday, some have not begun */
  #standing(g: Playing, x: Season, f: Fixture, at: { date: string; at: number }, wall: number): OtherNow {
    const r = g.readies.find((q) => q.home === f.home);
    // played at an earlier kick-off, or still to come
    if (!r) { const done = x.results.find((q) => q.round === f.round && q.home === f.home); return done ? { score: done.score, ...this.#ended(done as TieEnd), minute: 'extra' in done ? 120 : 90, over: true } : { minute: 0, over: false }; }
    // playing alone, the others of this hour can be looked at while his own is being played
    const live = g.lives.get(r), open = g.day ? !g.day.over : !this.#state().online && g.views.length > 0;
    if (live) { const l = live.lastGoal(); return { score: live.score, ...(live.over && this.#ended({ ...(live.m.half > 2 && { extra: true as const }), ...(live.m.pens && { pens: live.m.pens.score }) })), minute: live.minute, over: live.over, ...(open && { open }), ...(l && { last: { minute: l.minute, side: l.side, name: l.scorer } }) }; }
    const k = this.#slot(x, f.round, f.home), late = wall + daysBetween(this.#when(x, f.round, f.home).date, at.date) * 1440 + at.at - k.at, m = g.done.get(r), long = !!m && m.half > 2, minute = minuteAt(late, long);
    if (minute === undefined) return { minute: 0, over: false };
    const over = late >= (long ? LONGEST : WHISTLE), score: [number, number] = [0, 0];
    let last: OtherNow['last'];
    for (const e of m?.ev ?? []) if (e.k === 'goal' && (over || e.m <= minute)) { score[e.t]++; last = { minute: e.m, side: e.t, name: e.n }; }
    return { score, ...(over && long && this.#ended({ extra: true, ...(m.pens && { pens: m.pens.score }) })), minute, over, ...(last && { last }), ...(open && !over && { open }) };
  }
  async #quick(who: number): Promise<MatchReport> { const g = (this.#playing = this.#prepare(await this.#toMine(who, false))); for (const v of g.views) v.live.finish(); await this.#finish(g); return this.#me(who).reports.get(g.views[0]!.ready.round)!; }
  /** Closes the matches of a kick-off time and saves them, or with `later` keeps them for `#flush`. Gives their results. */
  async #finish(g: Playing, quiet = false, later = false): Promise<FixtureView[]> {
    this.#busy = true;
    try {
      await g.all;
      const s = this.#state(), seeds = new Map<string, number>(), before = new Map(g.views.map(({ me }) => [me, new Map(this.#club(me.club).squad.map((p) => [p.id, known(p, this.#own(me).players.get(p.id)!.memory)]))]));
      for (const [ready, live] of g.lives) { live.finish(); g.done.set(ready, live.m); }
      // the report reads the event record, so it is written before the record is cleared
      const had = this.#wearer(), at = this.#where(g.moment.round), played = at.map((x) => closeRound(x, g.readies.filter((r) => x.clubs.has(r.home)).map((ready) => ({ ready, match: g.done.get(ready)! })), true));
      this.#ovrs = new WeakMap();
      this.#reach(g.moment.date, g.moment.at + this.#length(g.moment.round));
      const out = at.flatMap((x, i) => played[i]!.map((p) => this.#played_(x, p, seeds)));
      for (const v of g.views) {
        const { me } = v, mine = played.flat().find((p) => p.home === me.club || p.away === me.club)!, report = this.#report(v, mine);
        me.reports.set(mine.round, report);
        // whoever was not there at the end is told about it when he comes back
        if (me.seen === mine.round - 1 && !(g.day ? g.day.presence.absent(me.id) : g.away?.has(me.id))) me.seen = mine.round;
        this.#after(me, report, before.get(me)!);
        backToUsual(s, me);
        const again = setback(s, me, report); if (again) this.#tellStaff(s, [again]);
        workedOn(s, me, { result: ((q) => (q[0] - q[1]) * (report.home === me.club ? 1 : -1))(report.pens ?? report.score), picked: !!(g.day ? g.day.presence.absent(me.id) : g.away?.has(me.id)), hurt: report.players.filter((p) => p.injured).map((p) => { const o = this.#own(me).players.get(p.id)!; return [o.injured, usualOut(o.injury)] as const; }) });
        // the plan he ended the match with is not kept: the team sheet is, with anybody who cannot play next week replaced
        const fixed = repair(this.#own(me), me.club, me.sheet);
        if (fixed.changes.length && this.#next(me)) this.#mail(s, me, 'Assistant coach', 'I had to change your team', `${fixed.changes.join('. ')}. Have a look before the next match.`, 'team');
        if (fixed.changes.length && report.kick) report.kick.mended = fixed.sheet.xi;
        me.sheet = fixed.sheet;
        if (mine.round === LEAGUE.cut) this.#cut(me);
      }
      this.#cupDay(g.moment.round, out);
      for (const { me } of g.views) if (!this.#next(me)) this.#seasonEnd(me);
      this.#crowned(had);
      for (const [k, v] of seeds) this.#unsaved.set(k, v);
      if (!later) { saveMatchday(this.#db!, s, this.#unsaved); this.#unsaved.clear(); this.#honour(); }
      return out;
    } catch (e) {
      // what is in memory has moved on but the file has not, so go back to the file
      const file = basename(this.#file);
      this.#busy = false; this.#shut(); this.#open(file);
      this.tell({ type: 'problem', text: 'A matchday could not be saved', detail: e instanceof Error ? e.stack : String(e) });
      return no('The matchday could not be saved. You are back before kick-off, and nothing else is lost.');
    } finally { this.#busy = false; this.#playing = undefined; if (g.day) this.tell({ type: 'matches', matches: [] }); if (!quiet) this.tell({ type: 'home' }); }
  }
  #report(g: View, p: Played): MatchReport {
    const s = this.#state(), { side } = g, m = p.match, x = this.#own(g.me), l = p.lineups[side], squad = this.#club(g.me.club).squad, places = slotsOf(l.base ?? l.form), off = new Map(m.rec.filter((e) => e.action === 'sub' && e.team === side).map((e) => [e.second!, Math.min(m.half > 2 ? 120 : 90, Math.floor(e.s / 60) + 1)]));
    const players = [...m.P, ...m.gone].filter((a) => a.t === side).map((a): ReportPlayer => {
      const q = squad.find((z) => z.id === a.q.id)!, i = l.xi.indexOf(q), scores = i >= 0 ? g.ready.conditions[side][i]!.scores : undefined, r = scores ? mainReason(explain(x, q, scores)) : {};
      return { id: q.id, name: q.name, slot: i >= 0 ? places[i]! : 'on', rating: round1(a.rt), goals: a.g, assists: a.a, energy: Math.round(a.cond), minutes: Math.max(0, (off.get(a.num) ?? (m.half > 2 ? 120 : 90)) - a.came), shown: i >= 0 ? round1(p.shown[side][i]!) : undefined, hurts: r.against, helps: r.for, yellow: a.yel > 0, red: !!a.sent, injured: a.hurt > 0 };
    }).sort((a, b) => (a.slot === 'on' ? 1 : 0) - (b.slot === 'on' ? 1 : 0) || l.xi.findIndex((q) => q.id === a.id) - l.xi.findIndex((q) => q.id === b.id));
    const started = players.filter((q) => q.shown !== undefined), mean = started.reduce((a, q) => a + q.shown!, 0) / started.length, notes: string[] = [], up = started.toSorted((a, b) => b.shown! - a.shown!)[0]!, down = started.toSorted((a, b) => a.shown! - b.shown!)[0]!;
    const [us, them] = [m.st[side], m.st[1 - side]!], better = us.xg - them.xg, result = m.score[side]! - m.score[1 - side]!;
    notes.push(`${Math.abs(better) < 0.4 ? 'The chances were about even' : better > 0 ? 'You had the better chances' : 'They had the better chances'} (quality ${us.xg.toFixed(1)} against ${them.xg.toFixed(1)})${better > 0.4 && result < 0 ? ', but they took theirs' : better < -0.4 && result > 0 ? ', but you took yours' : ''}.`);
    notes.push(Math.abs(mean) < 0.35 ? 'The eleven went in about as usual.' : `The eleven went in ${Math.abs(round1(mean))} ${Math.abs(round1(mean)) === 1 ? 'point' : 'points'} ${mean > 0 ? 'above' : 'below'} an ordinary day.`);
    if (up.shown! > 1 && up.helps) notes.push(`${up.name} had the most going for him (+${up.shown}): ${up.helps.text}.`);
    if (down.shown! < -1 && down.hurts) notes.push(`${down.name} had the most against him (${down.shown}): ${down.hurts.text}.`);
    return { round: p.round, ...this.#when(this.#in(p.round, p.home), p.round, p.home), home: p.home, away: p.away, score: p.score, ...this.#ended(p), ...(g.start.ground && { ground: g.start.ground }), goals: m.ev.filter((e) => e.k === 'goal').map((e) => ({ minute: e.m, side: e.t, text: e.n })), stats: m.st, events: m.ev.filter((e) => e.big || e.k === 'yel' || e.k === 'sub').map((e) => ({ minute: e.m, text: e.x, side: e.t })), players, changes: g.live.changes[side], attendance: g.start.attendance, notes, chances: chancesOf(m, g.live.told(side)), working: g.live.working(side, [...g.me.reports.values()].filter((r) => byDate(r, p) < 0).sort(byDate)), kick: { ...g.kick, counts: countsOf(m.rec, side, (num) => [...m.P, ...m.gone].some((q) => q.t === side && q.num === num && q.slot === 0)) } };
  }
  /** Messages about things that really happened */
  #after(me: Seat, r: MatchReport, before: Map<number, ReturnType<typeof known>>): void {
    const s = this.#state(), x = this.#own(me), squad = this.#club(me.club).squad;
    for (const p of r.players) {
      const o = x.players.get(p.id)!;
      if (p.injured) this.#mail(s, me, 'Head physio', `${p.name}: ${o.injury}`, `He misses the next ${o.injured === 1 ? 'match' : `${o.injured} matches`}.`, `player/${p.id}`);
      else if (o.banned) this.#mail(s, me, 'Assistant coach', `${p.name} is suspended`, `He misses the next ${o.banned === 1 ? 'match' : `${o.banned} matches`}${p.red ? ' after the red card' : ' for too many bookings'}.`, `player/${p.id}`);
    }
    for (const p of squad) {
      const now = known(p, x.players.get(p.id)!.memory), was = before.get(p.id)!;
      const need = !was.main && now.main ? now.main : !was.second && now.second ? now.second : undefined;
      if (need) this.#mail(s, me, 'Assistant coach', `I understand ${p.name} better now`, `${need === now.main && !was.main ? 'More than anything, he needs' : 'He also needs'} ${need === 'involvement' ? 'to feel involved' : need}. ${NEED_TIP[need]}`, `player/${p.id}`);
    }
    const tired = me.sheet.xi.map((id) => ({ p: squad.find((q) => q.id === id)!, e: x.players.get(id)!.energy })).filter((q) => q.e < 78);
    if (tired.length >= 3) this.#mail(s, me, 'Head physio', `${tired.length} starters are tired`, `${tired.sort((a, b) => a.e - b.e).slice(0, 3).map((q) => `${q.p.name} (${Math.round(q.e)}%)`).join(', ')}. Rest one or two if you can.`, 'team');
  }
  /** Who has the Crown for the next match of Division 1 */
  #wearer(): number | undefined { return wearersIn(this.#state().seasons[0]).at(-1); }
  /** The Crown has gone to another club: whoever of you gained or lost it is told. After the last matchday the letter about the season is enough. */
  #crowned(had: number | undefined): void {
    const s = this.#state(), x = s.seasons[0], now = this.#wearer(); if (now === had || now === undefined || x.results.length === x.fixtures.length && x.round >= LEAGUE.rounds) return;
    const points = tableOf(x).find((r) => r.club === now)!.points, us = seatOf(s, now), them = had === undefined ? undefined : seatOf(s, had);
    if (us) this.#mail(s, us, 'Owner', 'We wear the Crown', `We lead Division 1 with ${points} points. The Crown is ours until another club has more points than we do. Whoever beats us gets ${CROWN.win} points instead of 3, so they will all send their strongest men.`, 'table');
    if (them) this.#mail(s, them, 'Owner', 'We have lost the Crown', `${this.#club(now).name} are above us now, with ${points} points. Beating them is worth ${CROWN.win} points.`, 'table');
  }
  /** The first half is over: which group he is in, and what he starts with */
  #cut(me: Seat): void {
    const x = this.#own(me), t = tableOf(x), place = t.findIndex((r) => r.club === me.club) + 1, row = t[place - 1]!, when = new Date(`${this.#next(me)!.date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
    if (row.start) this.#mail(this.#state(), me, 'Owner', `We are in the title group`, `${ordinal(place)} at the cut. Points start again: we begin with ${row.start}${place === 1 ? ', more than anybody' : `, the leaders with ${LEAGUE.group}`}. Now everybody in the group twice, from ${when}.`, 'table');
    else this.#mail(this.#state(), me, 'Owner', `We are in the lower group`, `${ordinal(place)} at the cut, so the title is out of reach this year. We keep our ${row.points} points. Now everybody in the group twice, from ${when}. ${x.division === 1 ? 'Finish 9th, and stay away from the bottom two.' : 'Finish it well.'}`, 'table');
  }
  /** The season's awards, once its last match is in the file. Every manager gets the list. */
  #honour(): void {
    const s = this.#state(), year = s.world.year;
    if (s.handed || !seasonOver(s) || awarded(this.#db!, year)) return;
    const rows = awardsFor(this.#db!, s, (club) => seatOf(s, club)?.name ?? this.#coach(s.world, this.#club(club)).name);
    if (!rows.length) return;
    saveAwards(this.#db!, rows);
    const first = (award: AwardId) => rows.find((r) => r.award === award && r.place === 1), of = (label: string, award: AwardId, more?: (r: AwardRow) => string) => { const r = first(award); return r ? `${label}: ${r.name}, ${this.#club(r.club).name}${more ? `, ${more(r)}` : ''}. ` : ''; };
    const list = of('Ballon d’Or', 'ballon') + of('Golden Ball', 'young') + of('Golden Glove', 'glove') + of('Golden Boot', 'boot', (r) => `${r.goals} ${r.goals === 1 ? 'goal' : 'goals'}`) + of('Playmaker', 'maker', (r) => `${r.assists} ${r.assists === 1 ? 'assist' : 'assists'}`) + of('Manager of the Year', 'manager');
    for (const me of s.seats) {
      const ours = rows.filter((r) => r.club === me.club && r.place === 1 && ['ballon', 'young', 'glove', 'boot', 'maker', 'manager'].includes(r.award)), eleven = rows.filter((r) => r.club === me.club && r.award === 'team').length, id = (ours.find((r) => r.player !== undefined) ?? first('ballon'))?.player;
      this.#mail(s, me, 'Owner', 'The awards of the season', `${list}${ours.length ? (ours.some((r) => r.award === 'manager') ? 'And they named you. I knew it first.' : 'One of ours is up there. Enjoy it.') : 'None for us this year. Next year.'}${eleven ? ` ${eleven} of our men ${eleven === 1 ? 'is' : 'are'} in the Team of the Season.` : ''}`, id === undefined ? undefined : `player/${id}`);
    }
    saveMorning(this.#db!, s, [], []);
  }
  #seasonEnd(me: Seat): void {
    const s = this.#state(), t = tableOf(this.#own(me)), place = t.findIndex((r) => r.club === me.club) + 1, row = t[place - 1]!;
    this.#mail(s, me, 'Owner', `The season is over: you finished ${ordinal(place)}`, `${row.points} points, ${row.won} wins, ${row.scored} goals scored and ${row.conceded} conceded. ${this.#own(me).division === 2 ? (place === 1 ? 'Champions, and we are going up. What a year.' : place <= 2 ? 'We are going up. This is what I hoped for.' : place <= 6 ? 'Close, but close is not up. Again next year.' : 'I want this club back in Division 1. This was not enough.') : place === 1 ? 'Champions. I will never forget this.' : place <= 5 ? 'Better than anybody expected.' : place <= LEAGUE.group ? 'A solid year. Next time, more.' : place === LEAGUE.group + 1 ? `Best of the rest, and that pays as much as ${ordinal(MONEY.bestOfRest)} place.` : place <= LEAGUE.clubs - LEAGUE.move ? 'Not the year I wanted. Next time, the title group.' : cupWinner(s.seasons[0].cup) === me.club ? 'Bottom two, and any other year it would cost us. But we won the Open Cup, so I say no more about it.' : `Bottom two. We stay up, but it costs us: on 1 June a quarter of your transfer budget goes, and one of your ${MONEY.stake} most valuable men. You choose which.`}${this.#own(me).division === 1 ? ` The prize money is ${cash(juneMoney(1, place))}, on 1 June.` : ''}`, 'table');
  }
}
/** The day new budgets come, after the season that began in this year */
const juneDay = (year: number): string => `${year + 1}-06-01`;
export const ordinal = (n: number): string => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
const NEED_TIP: Record<string, string> = {
  'a clear role': 'Keep him in one position and one role.', freedom: 'Let him go forward when you attack, with few personal instructions.', 'the ball': 'Play through him.', space: 'Quick, forward passing puts him in behind.', backing: 'Keep picking him after a bad day.', teaching: 'He grows with a coach who is strong with his unit, and a settled system.',
  'a trusted partner': 'Keep the same men beside him.', 'a leader': 'Put an experienced leader near him.', involvement: 'Good matches feed him, bad ones linger.', 'the big stage': 'He comes alive when a match matters.',
};
