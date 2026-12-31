import type { Youth } from './youth.ts';
import type { Away } from './back.ts';
import type { PastLine } from './past.ts';
/** Turns a running game into rows and back. Loading a save gives exactly the game that was saved. */
import type { TicketPrice } from './matchday.ts';
import type { Sponsorship } from './sponsors.ts';
import type { Badge, Kits, Look } from '@bl/art';
import { type Cup, CUP, cupSeason, cupWinner, drawCup, drawEuro, EURO, euroSeason, isEuro, qualified, type Seasons, type Where, type Tie, COUNTED, LEAGUE, type Lesson, type Numbers, type Played, type Month, type Bossed, type Club, type Contract, dateOf, feetOf, type Free, mannerOf, noPlans, ovrOf, type Plans, type Person, type StaffJob, type Market, type PlayerSeason, type SearchProfile, type Purse, type RoleId, type Season, type Sheet, standingOf, type Sums, workOf, tableOf, wholeSheet, WORLD, type World } from '@bl/engine';
import type { Course3, StaffDuty, Focus, Hand, MoneyLimits, Plan, Trainer } from '@bl/engine';
import type { Did, Idea } from './jobs.ts';
import type { DebtStep, Dock, OldHead, Works, Fashion, Habit, Part, Work } from '@bl/engine';
import type { Player, Playstyle, Position, WeakFoot } from '@bl/shared';
import { type Db, transaction } from './db.ts';
import type { LoanBuy, MonthView, CareerLine, DoneView, MatchReport, NumbersView, PastSeason, SummerView, TableLine } from './protocol.ts';

/** One person in the league, with everything that is his alone. A brother's seat never travels to another brother's screen. */
export interface Seat { /** what his coach is teaching, by player */ lessons: Map<number, Lesson>; /** who has learned something that is not in the file yet */ learned?: Player[]; /** matches he wants to watch when their time comes, see `markOf` */ marks: Set<string>; /** the last matchday he was there for, or has caught up with */ seen: number; id: number; name: string; club: number; look: Look; g: 'm' | 'f'; /** the team sheet in use, his other two plans, and saved ones by name */ sheet: Sheet; plans: Plans; presets: Map<string, Sheet>; inbox: Mail[]; /** this season's, by round, written from his side */ reports: Map<number, MatchReport>; /** every offer he made, the latest last */ offers: Offer[]; /** the names his scouts brought, the latest last */ tips: Tip[]; /** what other clubs offered for his men, the latest last */ bids: Bid[]; /** the transfer list: what he asks for whom */ listed: Map<number, number>; /** the loan list */ lending: Set<number>; /** what his men said to a new contract, the latest last */ talks: Talk[]; /** what the last summer brought him, until he has seen it */ summer?: SummerView; /** scrambled. None for a club kept for somebody who has not come yet */ pin?: string }
export interface Offer { id: number; player: number; /** none: he has no club */ club?: number; made: string; fee: number; wage: number; ends: string; /** `price`: the club has named its price. `no`: a bad offer. `wage`: the club agreed, and he did not. */ state: 'open' | 'done' | 'price' | 'no' | 'wage' | 'back' | 'summer' | /** it lies with the brother whose man he is */ 'asked' | /** he went to somebody else who bid for him */ 'lost' | /** no answer came */ 'gone'; /** the day it reached that brother, and what he wants instead */ asked?: string; named?: number; /** it pays the release clause of a brother's man */ pays?: boolean; /** with a release clause at this price */ clause?: number; /** for free, when his contract ends */ summer?: boolean; /** until 30 June, paying this share of his wage. `wage` is that part. */ loan?: number; /** purchase clause attached to a loan */ buy?: LoanBuy; /** his men in exchange. */ give?: number[]; /** what the club pays on top, when they are worth more */ gets?: number; /** a second man of the same club */ also?: { player: number; wage: number }; /** what the club asked and he wanted when it was made */ ask: number; wants: number; name: string; /** the answer in words, and its day */ text?: string; answered?: string }
/** `list`: he is on the list. `ask`: he is not. `clause`: they pay it, and nobody can say no. `free`: his contract ends in summer. */
export interface Bid { id: number; player: number; club: number; made: string; kind: 'list' | 'ask' | 'clause' | 'free' | 'loan'; /** of his wage, for a loan */ share?: number; fee: number; buy?: LoanBuy; /** what he would earn there */ wage: number; /** `named`: he named another price, answered next morning. `gone`: nothing came of it. `stays`: he signed a new contract instead. */ state: 'open' | 'named' | 'done' | 'no' | 'gone' | 'stays'; name: string; named?: number; text?: string; answered?: string; /** the club was clearly bigger, so he would have liked to go */ hoped?: boolean }
export interface Talk { player: number; date: string; wage: number; signed: boolean }
export interface Tip { date: string; player: number; why: string }
export interface Mail { id: number; round: number; sender: string; subject: string; body: string; link?: string; read: boolean; /** the day it came. Messages from before there was one have none. */ date?: string }
/** What one man did in one match, and which match it was */
export interface Counted { /** a cup match of this year: `clean` says whether nobody scored against his side */ cup?: { year: number; clean: boolean }; season: number; round: number; club: number; against: number; home: boolean; /** the match, see `matchKey` */ key: string; n: Numbers }
export interface State { /** what men did in matches that are not in the file yet */ counted?: Counted[]; /** the last month in the books, and what is not in the file yet */ paid?: string; ledger?: (Month & { club: number; month: string; /** what the club had at its end */ balance?: number })[]; /** the day it is in the league */ today: string; /** and the hour, in minutes */ clock: number; /** whose computer the league is played on */ host: number; /** the league itself, and which copy of it (handover.ts) */ league: string; copy: number; /** this copy was handed to him, and can only be looked at */ handed?: number; name: string; /** played with others over the network */ online: boolean; world: World; seasons: Seasons; /** single player is a league with one seat */ seats: Seat[]; looks: Map<number, Look>; badges: Map<number, Badge>; kits: Map<number, Kits>; settings: Settings; /** by player */ contracts: Map<number, Contract>; /** by club */ purses: Map<number, Purse>; /** men without a club */ free: Map<number, Free> }
export interface ScoutTask { pos?: Position; /** no older than this */ age?: number; /** one of his profiles: only men who fit it well */ profile?: number; /** only men of clubs here, or only men abroad */ where?: 'home' | 'abroad' }
/** A man's numbers in some matches: `above` in the order of `FIGURES`. `over`: goals he scored on top of what his chances were worth. */
export interface Shown { work: Work; division: number; matches: number; minutes: number; above: (number | null)[]; over: number }
/** Somebody who joined. `played`: matches of the club until then. `by`: how he scored then in the manager's profiles, or in the analyst's draft if there was none, and later. */
export interface Signed { id: number; name: string; position: Position; date: string; year: number; round: number; played: number; age: number; from?: number; division?: number; fee: number; loan?: true; said: { tier: number; analyst?: number; scout: number }; before?: Shown; by: { id?: number; name: string; parts: Part[]; score: number; now?: number }[]; found?: { date: string; tier: number; apps: number; of: number; after?: Shown; worth: number; why: string[] }; /** he left before anybody could say */ left?: string }
/** `men`: the best five on that day. `done`: how many of them were good again in the matches after it, and how many men of any kind are. */
export interface Trial { key: string; open?: { date: string; year: number; round: number; men: number[] }; done: { date: string; held: number; of: number; usual: number }[] }
/** What the market has learned. `month`: when it looked last. `hot`: the figures that are in the news. `buys`: signings that are still to be judged, `was`: what the market believed of him then. `men`: what it adds for a man's numbers, and his best score. */
export interface Learned { month?: string; now: Fashion; hot: string[]; buys: { id: number; date: string; seen: number; was: number; /** none: nobody had numbers on him then */ work?: Work; above?: (number | null)[]; to: number }[]; men: Record<number, [number, number?]> }
/** Somebody the scout watches every week, and since when */
export interface Follow { player: number; since: string }
/** The people who work for a manager. `began`: how far each of his men was above or below the league when they began with him. `picked`: matches won, drawn and lost with the assistant's team. `hurt`: men injured, the matches they missed, and how many that usually are. */
export interface Backroom { since: string; matches: number; began: Record<number, number>; picked: [number, number, number]; hurt: [number, number, number?]; people: Person[]; /** the Head of Youth's post has been filled once, also in a save from before there was one */ head?: true; /** boys who moved up from the academy, by day */ ups?: string[]; /** what each coach works on, and the men the manager chose for him. None: his own choice. */ focus?: Partial<Record<Trainer, Focus>>; special?: Partial<Record<Trainer, number[]>>; /** January's: what each coach said of his men, and what July made of them */ report?: { year: number; men: { player: number; by: Trainer; says: Course3; found?: Course3 }[] }; /** plays one match early. `wrong` must never leave the server. */ early?: { player: number; wrong: boolean; what: string }; /** football jobs he handed over or took back. Those that are missing are as at the start. */ jobs?: Partial<Record<StaffDuty, Hand>>; /** what they may do with his money */ limits?: Partial<MoneyLimits>; /** offers the scout made by himself. `told`: what came of it is on the list. */ buys?: { offer: number; player: number; date: string; told?: true }[]; /** offers for which the assistant named the price */ priced?: number[]; /** men whose contract he lets run out, by the day it ends */ lets?: Record<number, string>; /** what they want to know from him, the number of the last one, and when each kind was last asked */ ideas?: Idea[]; idea?: number; asked?: Partial<Record<StaffDuty, string>>; /** what they did, the latest last */ did?: Did[]; /** settings for one match only, and what they were before */ once?: { k: keyof Plan; was: unknown; now: unknown }[]; /** habits a coach has already tried or asked for */ taught?: string[]; /** the staff budget of this year, and what is left of it */ money?: { budget: number; left: number }; /** by month: what the budget got and nobody was paid */ aside?: Record<string, number>; offers?: StaffOffer[]; /** what they want from him, and how often and when somebody last asked */ wishes?: Wish[]; wished?: { year: number; n: number; last: string; id: number }; /** by post: how often he said yes and no to an idea */ heed?: Partial<Record<StaffJob, [number, number]>>; /** posts whose man may go to the club that wants him */ going?: StaffJob[]; /** the window in which computer clubs last looked at his people */ courted?: string; /** by post, for those who came later */ starts?: Partial<Record<StaffJob, Start>>; /** what the scout and the analyst said about men who joined, and what they turned out to be, both in bars */ said?: Saying[]; /** who had a post before, for old messages */ faces?: { job: StaffJob; key: string; until: string }[] }
/** What the scout or the analyst said of a man, and what he turned out to be, in bars. `other`: he plays for somebody else, and is judged once he has been seen in `RECORD.later` more matches than the `seen` of that day. `kinds`: what sort of man he is. `miss`: how far off it was, in points; it never leaves the server. */
export interface Saying { player: number; name: string; position: Position; by: 'scout' | 'analyst'; said: number; found?: number; /** the scout brought his name on a Monday */ tip?: true; other?: true; seen?: number; /** he thought him good enough to start for you */ buy?: boolean; /** and whether he was */ was?: boolean; level?: number; kinds?: Habit[]; miss?: number }
/** When somebody took a post. `from`: how good the work was before him, which wears off over some matches. */
export interface Start { since: string; matches: number; began: Record<number, number>; from?: number }
/** Waits for an answer. Without `person` it is a new contract for whoever has the post. */
export interface StaffOffer { job: StaffJob; person?: number; /** he works for this club, and this is his name. His club has until then to keep him. */ from?: number; name?: string; until?: string; wage: number; years: number; ends: string; made: string }
/** A computer club wants somebody who works for a manager */
export interface Courted { seat: number; job: StaffJob; name: string; club: number; wage: number; years: number; ends: string; made: string; until: string }
/** Somebody wants something from his manager */
export interface Wish { id: number; job: StaffJob; is: 'raise' | 'football' | 'promised'; wage?: number; why?: string; made: string; until: string }
export interface StaffMove { date: string; club: number; name: string; job: StaffJob; what: 'hired' | 'sacked' | 'left' | 'taken' | 'head'; /** the club he was taken from, or where he was an assistant */ from?: number }
/** Where a manager's debt stood when the last month was closed. `warned`: he has had his month's notice. `due`: the notice is over at the last step, so a man is sold. `sold`: the window in which his dearest man was last sold. */
export interface Owing { step: DebtStep; warned?: true; due?: true; sold?: string }
/** Every season knows the points that were taken in it */
export const dockSeasons = (s: Pick<State, 'seasons' | 'settings'>): void => { for (const x of s.seasons) { const docks = (s.settings.docks ?? []).filter((d) => d.year === x.world.year && x.clubs.has(d.club)); if (docks.length) x.docks = docks; else delete x.docks; } };
export interface Settings { /** actual cash held outside the transfer budget, by seat */ bankBalance?: Record<number, number>; /** analyst recommendations last brought during a transfer window */ analystTips?: Record<number, { date: string; player: number }[]>; /** seats whose opening cash has been split into bank and transfer funds */ bankInitialized?: Record<number, true>; /** by seat: money reserved for the next academy project */ academyReserve?: Record<number, number>; /** manager-chosen annual staff allocation */ staffAllocation?: Record<number, number>; /** annual part of the staff budget kept for the scout and analyst */ scoutingAllocation?: Record<number, number>; /** by seat: what happens while he is on holiday (back.ts) */ away?: Record<number, Away>; /** money at real Premier League size. Leagues from before keep the small one. */ real?: true; /** by seat: what he asks for a ticket */ price?: Record<number, TicketPrice>; /** by seat: the deals with his sponsors */ sponsors?: Record<number, Sponsorship>; /** by seat and player: places promised, and since when he is here. By seat: the season in which one was broken. */ places?: Record<number, Record<number, { since?: { year: number; round: number } }>>; brokenWord?: Record<number, number>; /** by club, brothers' only: the kits of seasons gone by */ museum?: Record<number, { year: number; kits: Kits }[]>; /** clubs that wear the same kits again next season */ sameKits?: number[]; /** head coaches who were sent away and have no club */ oldHeads?: OldHead[]; /** by seat: the academy and the ground */ works?: Record<number, Works>; /** by seat: his youth squad */ youth?: Record<number, Youth>; /** by seat, only while he owes something */ debt?: Record<number, Owing>; /** points taken away for debt, by the year of the season */ docks?: (Dock & { year: number })[]; /** by player: matches he has numbers for from before the league began */ past?: Record<number, number>; /** by seat: what he has asked the scout to look for, and whom he brought */ briefs?: Record<number, { at: string; price?: number; wage?: number; age?: number; where?: 'home' | 'abroad'; made: string; men: number[]; /** the analyst's long list behind them */ long?: number[] }[]>; /** by seat: whom the scout watches from his briefs, beside those he was told to follow */ watching?: Record<number, Follow[]>; /** by seat: men who have been on such a list */ looked?: Record<number, number[]>; /** by player: the day he last changed clubs. He stays until that window has closed. */ arrived?: Record<number, string>; /** by seat */ staff?: Record<number, Backroom>; /** people without a club, the same for all managers */ market?: Market; /** the eight people of a computer club, once one of them has changed. Before that they come from the seed. */ clubStaff?: Record<number, Person[]>; /** computer clubs that want somebody */ courts?: Courted[]; /** who lost somebody to another club, and when */ lost?: { club: number; date: string }[]; /** the latest changes, which everybody hears of */ staffNews?: StaffMove[]; /** the picture detail of the match view */ detail: 'low' | 'high'; /** playing together: seconds to get ready once the first one is */ timer?: number; /** what each manager's scouts look for, by seat. None: whatever helps most */ scout?: Record<number, ScoutTask>; /** by seat: men who joined him, and what came of it */ signed?: Record<number, Signed[]>; /** by seat and profile: whether the men it finds stay good */ trials?: Record<number, Record<number, Trial>>; /** what the market has learned, the same for everybody */ fashion?: Learned; /** by seat: how he looks for men by their numbers */ profiles?: Record<number, SearchProfile[]>; /** by seat: whom his scout follows now, and by player the weeks he followed others before */ follows?: Record<number, Follow[]>;
	/** by seat: men the user has watched via "Watch player", up to 5, independent of scout */
	userWatched?: Record<number, number[]>; /** by seat and player: when a personal watch began */ userWatchSince?: Record<number, Record<number, string>>;
/** by seat: men star'd to shortlist, unlimited, persists across windows/seasons */
	shortlisted?: Record<number, number[]>; /** last observed transfer details and one-shot contract alert state */ shortlistAlerts?: Record<number, Record<number, { price: number; wage: number; ends: string; contract?: true; rival?: true }>>;
	watched?: Record<number, Record<number, number>>; /** the days do not stop for the transfer window: no names on Mondays, nothing when it opens or closes */ quietScouts?: boolean; /** the host lets brothers make one-sided deals and lend each other as many as they like */ free?: boolean; /** other clubs' men have their clauses */ clauses?: boolean; /** by seat: men who joined, and how many matches they must have been watched in before their manager knows them */ fresh?: Record<number, Record<number, number>>; /** the January in which other clubs last renewed the men they need */ renewed?: number; /** bottom two, by seat: whom he chose to sell, and what became of it on 1 June. `year`: the season it is about. */ stakes?: Record<number, Stake> }
export interface Stake { year: number; player?: number; cut?: number; sold?: { player: number; name: string; club: number; fee: number } }
const J = JSON.stringify;
/** The number a season has in the save */
export const seasonId = (year: number, division: Where): number => (division === 3 ? 9000 + year - WORLD.firstYear : (year - WORLD.firstYear) * 2 + division);
/** How a club's division stands in the file: the column only knows 1 and 2 */
const divisionIn = (c: Pick<Club, 'division'>): 1 | 2 => (c.division === 3 ? 1 : c.division);
const idOf = (x: Season): number => seasonId(x.world.year, x.division);
/** The name the team sheet in use is saved under */
export const CURRENT = '(current)';
/** plans A, B and C. No name a manager gives can begin with a bracket. */
const PLANS = '(plans)';
export { dateOf };
/** The day it is once a matchday is over: the Monday after it, when the last results are in */
export const todayOf = (year: number, round: number): string => dateOf(year, round, round ? 2 : 0);
/** 17:30 */
export const hourOf = (at: number): string => `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;

/** The row of a club, with its ground */
function clubber(db: Db, s: State): (c: Club) => void {
  const stadium = db.prepare('INSERT INTO stadiums (id, name) VALUES (?,?)'), stand = db.prepare('INSERT INTO stands (stadium_id, side, level) VALUES (?,?,?)');
  const club = db.prepare('INSERT INTO clubs (id, name, short_name, colour_1, colour_2, reputation, stadium_id, division, capacity, form, system_json, manager_json, badge_json, kits_json, abroad) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  return (c) => {
    stadium.run(c.id, c.ground);
    for (const side of ['N', 'E', 'S', 'W']) stand.run(c.id, side, standLevel(c.capacity, side));
    club.run(c.id, c.name, c.short, c.colours[0], c.colours[1], c.reputation, c.id, divisionIn(c), c.capacity, c.form, J(c.system), J(c.manager), J(s.badges.get(c.id)), J(s.kits.get(c.id)), c.division === 3 ? 1 : 0);
  };
}
const compete = (db: Db, x: Season): void => { db.prepare('INSERT INTO competitions (id, name, type, tier) VALUES (?,?,?,?)').run(x.division, x.division === 3 ? 'Abroad' : `Division ${x.division}`, x.division === 3 ? 'cup' : 'league', x.division === 3 ? null : x.division); };
export function createSave(db: Db, s: State): void {
  transaction(db, () => {
    const run = (sql: string) => { const q = db.prepare(sql); return (...v: (string | number | null)[]) => q.run(...v); };
    run('INSERT INTO save_meta (id, name, seed, game_date, settings_json, online, host, league, copy) VALUES (1,?,?,?,?,?,?,?,?)')(s.name, s.world.seed, s.today, J(s.settings), s.online ? 1 : 0, s.host, s.league, s.copy);
    const club = clubber(db, s);
    const add = adder(db, s);
    for (const c of s.world.clubs) {
      club(c);
      for (const p of c.squad) add(p, c.id);
    }
    const human = run('INSERT INTO humans (id, display_name, club_id, look_json, pin) VALUES (?,?,?,?,?)');
    for (const h of s.seats) human(h.id, h.name, h.club, J({ look: h.look, g: h.g }), h.pin ?? null);
    for (const x of s.seasons) compete(db, x);
    begin(db, s);
    write(db, s, new Map());
    writePurses(db, s);
    writeFree(db, s, add);
  });
}
const fixtureIn = (db: Db) => db.prepare('INSERT INTO fixtures (id, season_id, round, date, home_id, away_id, seed) VALUES (?,?,?,?,?,?,0)');
/** The rows of two new seasons and their fixtures */
function begin(db: Db, s: State, seasons: readonly Season[] = s.seasons): void {
  const season = db.prepare('INSERT INTO seasons (id, competition_id, year) VALUES (?,?,?)'), fixture = fixtureIn(db);
  for (const x of seasons) {
    season.run(idOf(x), x.division, s.world.year);
    x.fixtures.forEach((f, i) => fixture.run(idOf(x) * 1000 + i, idOf(x), f.round, dateOf(s.world.year, f.round), f.home, f.away));
  }
}
/** The Giants join a league from before there were any. `s` holds them already. */
export function joinGiants(db: Db, s: State): void {
  const x = s.seasons[2]; if (!x) return;
  transaction(db, () => {
    const club = clubber(db, s), add = adder(db, s);
    for (const c of x.clubs.values()) { club(c); for (const p of c.squad) add(p, c.id); }
    compete(db, x);
    begin(db, s, [x]);
    write(db, s, new Map());
    writePurses(db, s);
  });
}
/** A new season has begun: `s` holds it already, `was` are the ones that are over. All of it is saved, or none. */
export function saveTurn(db: Db, s: State, was: Readonly<Seasons>): void {
  transaction(db, () => {
    const table = db.prepare('INSERT INTO final_tables VALUES (?,?,?,?)'), before = new Set<number>(), now = new Set(s.world.clubs.flatMap((c) => c.squad).map((p) => p.id));
    for (const x of was) {
      const id = idOf(x);
      if (x.division !== 3) { tableOf(x).forEach((r, i) => table.run(id, i + 1, r.club, J(r))); foldNumbers(db, x); }
      for (const c of x.clubs.values()) for (const p of c.squad) { const o = x.players.get(p.id)!; before.add(p.id); if (x.division !== 3) career(db, x, p, c.id, o); }
      db.prepare("UPDATE seasons SET state = 'over' WHERE id = ?").run(id);
      for (const t of ['player_seasons', 'club_seasons', 'season_state']) db.prepare(`DELETE FROM ${t} WHERE season_id = ?`).run(id);
    }
    const dressed = db.prepare('UPDATE clubs SET kits_json = ? WHERE id = ?');
    for (const c of s.world.clubs) dressed.run(J(s.kits.get(c.id)), c.id);
    db.exec('DELETE FROM pairs; DELETE FROM marks');
    const gone = db.prepare('DELETE FROM contracts WHERE player_id = ?');
    // whoever left keeps his row, for the seasons he played
    for (const id of before) if (!now.has(id)) gone.run(id);
    const club = db.prepare('UPDATE clubs SET division = ?, reputation = ?, form = ?, system_json = ?, manager_json = ? WHERE id = ?'), old = db.prepare('UPDATE players SET attributes_json = ?, limits_json = ?, ability = ?, potential = ?, number = ? WHERE id = ?'), add = adder(db, s);
    for (const c of s.world.clubs) {
      club.run(divisionIn(c), Math.max(1, Math.round(c.reputation)), c.form, J(c.system), J(c.manager), c.id);
      for (const p of c.squad) if (before.has(p.id)) old.run(J(p.attributes), J(p.limits), p.ability, p.potential, p.number, p.id); else add(p, c.id);
    }
    // men a club let go are a year older too, and those abroad
    for (const { p } of s.free.values()) old.run(J(p.attributes), J(p.limits), p.ability, p.potential, p.number, p.id);
    writeContracts(db, s);
    writePurses(db, s);
    writeFree(db, s, add);
    begin(db, s);
    write(db, s, new Map());
    const summer = db.prepare('INSERT INTO summers (human_id, year, summer_json) VALUES (?,?,?)');
    for (const h of s.seats) { writeKeep(db, h); for (const o of h.offers) saveOffer(db, h, o); }
    for (const h of s.seats) if (h.summer) summer.run(h.id, s.world.year, J(h.summer));
  });
}
export const summerSeen = (db: Db, h: Seat): void => { db.prepare('UPDATE summers SET seen = 1 WHERE human_id = ?').run(h.id); };
/** Every season that is over, the latest first */
export function pastSeasons(db: Db): PastSeason[] {
  const all = new Map<number, PastSeason>();
  for (const r of db.prepare('SELECT s.year, s.competition_id AS division, t.place, t.row_json FROM final_tables t JOIN seasons s ON s.id = t.season_id ORDER BY s.year DESC, division, t.place').all() as { year: number; division: 1 | 2; place: number; row_json: string }[]) {
    const x = all.get(r.year) ?? all.set(r.year, { year: r.year, tables: [[], []] }).get(r.year)!;
    x.tables[r.division - 1]!.push({ ...(JSON.parse(r.row_json) as Omit<TableLine, 'place'>), place: r.place });
  }
  // who scored most in each league. Whoever moved within it has a line for every club, and stands with the last one.
  for (const r of db.prepare('SELECT c.year, c.division, p.id, p.name, c.club_id AS club, sum(c.goals) AS goals, sum(c.apps) AS apps FROM careers c JOIN players p ON p.id = c.player_id GROUP BY c.year, c.division, p.id HAVING sum(c.goals) > 0 ORDER BY goals DESC, apps, p.id').all() as unknown as { year: number; division: 1 | 2; id: number; name: string; club: number; goals: number }[]) { const x = all.get(r.year); if (x) (x.scorers ??= [])[r.division - 1] ??= { id: r.id, name: r.name, club: r.club, goals: r.goals }; }
  for (const r of db.prepare('SELECT * FROM cup_ties WHERE round IN (?,?) AND home_goals IS NOT NULL').all(CUP.base + CUP.rounds, EURO.base + EURO.rounds) as unknown as (TieRow & { year: number })[]) { const x = all.get(r.year); if (x) { const { round, ...final } = tieOf(r); x[isEuro(round) ? 'euro' : 'cup'] = final; } }
  return [...all.values()];
}
/** His seasons that are over, the latest first */
export const careerOf = (db: Db, id: number): CareerLine[] => (db.prepare('SELECT year, club_id AS club, division, ovr, apps, goals, assists, rating FROM careers WHERE player_id = ? ORDER BY year DESC, club_id').all(id) as unknown as CareerLine[]).map((r) => ({ ...r }));
/** Every contract, with the club it is for. Whoever has none any more loses his row. */
function writeContracts(db: Db, s: State): void {
  const q = db.prepare('INSERT INTO contracts (player_id, club_id, wage, ends, clause, next_json, loan_json) VALUES (?,?,?,?,?,?,?) ON CONFLICT (player_id) DO UPDATE SET club_id = excluded.club_id, wage = excluded.wage, ends = excluded.ends, clause = excluded.clause, next_json = excluded.next_json, loan_json = excluded.loan_json'), gone = db.prepare('DELETE FROM contracts WHERE player_id = ?'), has = new Set<number>();
  for (const club of s.world.clubs) for (const p of club.squad) { const c = s.contracts.get(p.id)!; has.add(p.id); q.run(p.id, club.id, c.wage, c.ends, c.clause ?? null, c.next ? J(c.next) : null, c.loan ? J(c.loan) : null); }
  for (const { player_id: id } of db.prepare('SELECT player_id FROM contracts').all() as { player_id: number }[]) if (!has.has(id)) gone.run(id);
}
/** What other clubs offered, the list, and the talks */
function writeKeep(db: Db, h: Seat): void {
  for (const t of ['bids', 'listings', 'talks', 'loan_list']) db.prepare(`DELETE FROM ${t} WHERE human_id = ?`).run(h.id);
  const bid = db.prepare('INSERT INTO bids VALUES (?,?,?,?,?,?,?,?,?,?)'), list = db.prepare('INSERT INTO listings VALUES (?,?,?)'), talk = db.prepare('INSERT INTO talks (human_id, player_id, date, wage, signed) VALUES (?,?,?,?,?)');
  for (const { id, player, club, made, kind, fee, wage, state, ...rest } of h.bids) bid.run(id, h.id, player, club, made, kind, fee, wage, state, J(rest));
  db.prepare('DELETE FROM lessons WHERE human_id = ?').run(h.id);
  const lesson = db.prepare('INSERT OR REPLACE INTO lessons VALUES (?,?,?,?,?)'), habit = db.prepare('UPDATE players SET traits_json = ? WHERE id = ?');
  for (const l of h.lessons.values()) lesson.run(l.player, h.id, l.trait, l.began, l.ends);
  for (const p of h.learned ?? []) habit.run(J(p.traits), p.id);
  h.learned = [];
  for (const [id, price] of h.listed) list.run(h.id, id, price);
  const loan = db.prepare('INSERT INTO loan_list VALUES (?,?)'); for (const id of h.lending) loan.run(h.id, id);
  for (const t of h.talks) talk.run(h.id, t.player, t.date, t.wage, t.signed ? 1 : 0);
}
function writePurses(db: Db, s: State): void { const q = db.prepare('INSERT OR REPLACE INTO budgets VALUES (?,?,?,?)'); for (const [club, p] of s.purses) q.run(club, p.money, p.wages, p.year);
  const l = db.prepare('INSERT INTO ledger (club_id, month, tickets, tv, sponsors, prize, wages, staff, ground, interest, academy, building, balance, tv_place, tv_live, shirts) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET tv_place = tv_place + excluded.tv_place, tv_live = tv_live + excluded.tv_live, shirts = shirts + excluded.shirts, balance = coalesce(excluded.balance, balance), tickets = tickets + excluded.tickets, tv = tv + excluded.tv, sponsors = sponsors + excluded.sponsors, prize = prize + excluded.prize, wages = wages + excluded.wages, staff = staff + excluded.staff, ground = ground + excluded.ground, interest = interest + excluded.interest, academy = academy + excluded.academy, building = building + excluded.building');
  for (const m of s.ledger ?? []) l.run(m.club, m.month, m.tickets, m.tv, m.sponsors, m.prize, m.wages, m.staff, m.ground, m.interest ?? 0, m.academy ?? 0, m.building ?? 0, m.balance ?? null, m.tvPlace ?? 0, m.tvLive ?? 0, m.shirts ?? 0);
  s.ledger = [];
}
/** The last two years of a club, the newest month first, with what it paid and got for players */
export function monthsOf(db: Db, club: number, aside: Readonly<Record<string, number>> = {}): MonthView[] {
  return (db.prepare(`SELECT l.*, (SELECT coalesce(sum(fee), 0) FROM transfers WHERE to_id = l.club_id AND substr(date, 1, 7) = l.month) AS bought, (SELECT coalesce(sum(fee), 0) FROM transfers WHERE from_id = l.club_id AND substr(date, 1, 7) = l.month) AS sold FROM ledger l WHERE club_id = ? ORDER BY month DESC LIMIT 24`).all(club) as unknown as (Omit<MonthView, 'aside' | 'tvPlace' | 'tvLive'> & { club_id: number; tv_place: number; tv_live: number })[]).map(({ club_id: _, balance, tv_place: tvPlace, tv_live: tvLive, ...m }) => ({ ...m, tvPlace, tvLive, aside: aside[m.month] ?? 0, ...(balance !== null && { balance }) }));
}
/** Contracts and budgets together with the day, and the messages about them */
export const saveMoney = (db: Db, s: State): void => transaction(db, () => { writeContracts(db, s); writePurses(db, s); saveToday(db, s); for (const h of s.seats) saveMail(db, h); });
export const savePurse = (db: Db, club: number, p: Purse): void => { db.prepare('INSERT OR REPLACE INTO budgets VALUES (?,?,?,?)').run(club, p.money, p.wages, p.year); };
/** What he did this season at one club. Whoever moved has a line for each: the ones before are taken off. */
function career(db: Db, x: Season, p: Player, club: number, o: PlayerSeason): void {
  const b = db.prepare('SELECT count(*) AS n, coalesce(sum(apps),0) AS apps, coalesce(sum(goals),0) AS goals, coalesce(sum(assists),0) AS assists, coalesce(sum(yellows),0) AS yellows, coalesce(sum(reds),0) AS reds, coalesce(sum(rating * apps),0) AS ratings FROM careers WHERE player_id = ? AND year = ?').get(p.id, x.world.year) as Record<'n' | 'apps' | 'goals' | 'assists' | 'yellows' | 'reds' | 'ratings', number>, apps = o.apps - b.apps;
  if (b.n && !apps) return;
  db.prepare('INSERT INTO careers VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET rating = round((rating * apps + excluded.rating * excluded.apps) / max(1, apps + excluded.apps), 2), ovr = excluded.ovr, apps = apps + excluded.apps, goals = goals + excluded.goals, assists = assists + excluded.assists, yellows = yellows + excluded.yellows, reds = reds + excluded.reds')
    .run(p.id, x.world.year, club, x.division, Math.round(ovrOf(p, o.memory) * 10) / 10, apps, o.goals - b.goals, o.assists - b.assists, o.yellows - b.yellows, o.reds - b.reds, apps ? Math.round(((o.ratings - b.ratings) / apps) * 100) / 100 : 0);
}
/** The men without a club, all of them anew */
function writeFree(db: Db, s: State, add: ReturnType<typeof adder>): void {
  db.exec('DELETE FROM free_agents');
  const known = db.prepare('SELECT 1 FROM players WHERE id = ?'), put = db.prepare('INSERT INTO free_agents VALUES (?,?)');
  for (const { p, own, left, abroad } of s.free.values()) { if (!known.get(p.id)) add(p); put.run(p.id, J({ ...own, ...(left && { left }), ...(abroad && { abroad }) })); }
  db.prepare('UPDATE save_meta SET free_year = ?').run(s.world.year);
}
export const saveFree = (db: Db, s: State): void => transaction(db, () => writeFree(db, s, adder(db, s)));
/** Somebody has moved. `own`: his season as he leaves, for the line of his old club. */
export interface Deal { p: Player; from?: number; x?: Season; own: PlayerSeason; /** none: he has no club now */ to?: number; fee: number; date: string }
export const saveOffer = (db: Db, h: Seat, o: Offer): void => { db.prepare('INSERT OR REPLACE INTO offers VALUES (?,?,?,?,?,?,?,?,?,?)').run(o.id, h.id, o.player, o.club ?? null, o.made, o.fee, o.wage, o.ends, o.state, J({ ask: o.ask, wants: o.wants, name: o.name, text: o.text, answered: o.answered, clause: o.clause, summer: o.summer, loan: o.loan, buy: o.buy, give: o.give, gets: o.gets, also: o.also, asked: o.asked, named: o.named, pays: o.pays })); };
/** A morning: answers, new names, messages, and everybody who moved, in one go */
export function saveMorning(db: Db, s: State, offers: readonly Offer[], deals: readonly Deal[]): void {
  transaction(db, () => {
    const add = adder(db, s), log = db.prepare('INSERT INTO transfers (date, player_id, from_id, to_id, fee, wage, ends) VALUES (?,?,?,?,?,?,?)'), tip = db.prepare('INSERT OR IGNORE INTO tips VALUES (?,?,?,?)'), known = db.prepare('SELECT 1 FROM players WHERE id = ?');
    for (const d of deals) {
      if (!known.get(d.p.id)) add(d.p);
      const c = s.contracts.get(d.p.id);
      if (d.x && d.from !== undefined && d.own.apps) career(db, d.x, d.p, d.from, d.own);
      db.prepare('DELETE FROM player_seasons WHERE player_id = ? AND season_id IN (SELECT season_id FROM season_state)').run(d.p.id);
      db.prepare('DELETE FROM pairs WHERE player_a = ?').run(d.p.id); db.prepare('DELETE FROM pairs WHERE player_b = ?').run(d.p.id); db.prepare('DELETE FROM free_agents WHERE player_id = ?').run(d.p.id);
      db.prepare('UPDATE players SET number = ? WHERE id = ?').run(d.p.number, d.p.id);
      if (d.to !== undefined && c) log.run(d.date, d.p.id, d.from ?? null, d.to, d.fee, c.wage, c.ends);
    }
    for (const h of s.seats) { for (const o of h.offers) if (offers.includes(o)) saveOffer(db, h, o); for (const t of h.tips) tip.run(h.id, t.date, t.player, t.why); writeKeep(db, h); }
    writeContracts(db, s);
    if (deals.length) { writeFree(db, s, add); write(db, s, new Map()); writePurses(db, s); } else { saveToday(db, s); for (const h of s.seats) saveMail(db, h); }
  });
}
/** The latest moves to and from the managers' clubs. Everybody may see them. */
export const lastDeals = (db: Db, /** none: of the whole league */ clubs?: readonly number[]): DoneView[] => (db.prepare(`SELECT t.id, t.date, t.player_id AS player, p.name, t.from_id AS "from", t.to_id AS "to", t.fee FROM transfers t JOIN players p ON p.id = t.player_id ${clubs ? `WHERE t.from_id IN (${clubs.map(() => '?').join()}) OR t.to_id IN (${clubs.map(() => '?').join()})` : ''} ORDER BY t.id DESC LIMIT ${clubs ? 40 : 200}`).all(...(clubs ?? []), ...(clubs ?? [])) as unknown as DoneView[]).map((r) => ({ ...r, from: r.from ?? undefined }));
/** Puts players into the save */
function adder(db: Db, s: State): (p: Player, club?: number) => void {
  const player = db.prepare('INSERT INTO players (id, name, born, nationality, foot, attributes_json, ability, potential, look_json, number, limits_json, needs_json, traits_json, position, style, weak) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const learned = db.prepare('INSERT INTO player_positions (player_id, position, fit) VALUES (?,?,?)'), contract = db.prepare('INSERT INTO contracts (player_id, club_id, wage, ends, clause, next_json) VALUES (?,?,?,?,?,?)');
  return (p, club) => {
    player.run(p.id, p.name, p.born, p.nationality, p.foot, J(p.attributes), p.ability, p.potential, J(s.looks.get(p.id)), p.number, J(p.limits), J(p.needs), J(p.traits), p.position, p.style ?? '', p.weak ?? feetOf(p).weak!);
    for (const [pos, fit] of Object.entries(p.learned)) learned.run(p.id, pos, fit);
    if (club === undefined) return;
    const c = s.contracts.get(p.id)!;
    contract.run(p.id, club, c.wage, c.ends, c.clause ?? null, c.next ? J(c.next) : null);
  };
}
/** Bigger grounds have bigger stands. The main stand is always the biggest. */
export const standLevel = (capacity: number, side: string): number => Math.max(1, Math.min(4, Math.round(Math.log2(capacity / 6000) * 1.05 + (side === 'N' ? 1.4 : side === 'S' ? 0.6 : 0.8))));
/** Everything a matchday changes, in one go: either all of it is saved or none of it */
export function saveMatchday(db: Db, s: State, seeds: ReadonlyMap<string, number>): void {
  transaction(db, () => write(db, s, seeds));
  // only once they are in the file
  s.counted = s.counted?.filter((c) => !seeds.has(c.key));
}
/** Keeps what everybody did until the match is saved */
export function countIn(s: State, x: Season, p: Played): void {
  const key = matchKey(x.tie ? 0 : x.division, p.round, p.home), season = x.tie ? 0 : idOf(x);
  for (const n of p.numbers) (s.counted ??= []).push({ season, round: p.round, club: n.side ? p.away : p.home, against: n.side ? p.home : p.away, home: !n.side, key, n, ...(x.tie && { cup: { year: s.world.year, clean: !p.score[n.side ? 0 : 1] } }) });
}
const SUMS = COUNTED.join(', '), MARKS = COUNTED.map(() => '?').join();
/** The numbers of the matches that are saved now. The others wait for their result. */
function saveNumbers(db: Db, s: State, seeds: ReadonlyMap<string, number>): void {
  if (!s.counted?.length || !seeds.size) return;
  const put = db.prepare(`INSERT OR REPLACE INTO match_numbers (season_id, round, player_id, club_id, against_id, home, position, role, started, rating, ${SUMS}, on_ball, won_at, shot_list) VALUES (?,?,?,?,?,?,?,?,?,?,${MARKS},?,?,?)`);
  const sum = ['matches', 'minutes', 'ratings', 'goals', 'assists', 'chances', 'faced', 'saves', 'faced_xg', 'clean'], cup = db.prepare(`INSERT INTO cup_numbers (year, player_id, club_id, ${sum.join(', ')}) VALUES (?,?,?,1,?,?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET ${sum.map((k) => `${k} = ${k} + excluded.${k}`).join(', ')}`);
  for (const { cup: c, club, key, n } of s.counted) if (c && seeds.has(key)) cup.run(c.year, n.id, club, n.minutes, n.rating, n.goals, n.assists, n.chances, n.faced, n.saves, n.faced_xg, c.clean && n.position === 'GK' && n.minutes >= 60 ? 1 : 0);
  for (const { cup: c, season, round, club, against, home, key, n } of s.counted) if (!c && seeds.has(key)) put.run(season, round, n.id, club, against, home ? 1 : 0, n.position, n.role ?? null, n.started ? 1 : 0, n.rating, ...COUNTED.map((k) => n[k]), J(n.on_ball), J(n.won_at), J(n.shot_list));
}
/** A season is over: its sums stay for ever, and the matches of the season before it go */
function foldNumbers(db: Db, x: Season): void {
  const id = idOf(x);
  db.prepare(`INSERT OR REPLACE INTO season_numbers (season_id, player_id, club_id, position, matches, starts, ratings, ${SUMS}) SELECT season_id, player_id, club_id, position, count(*), sum(started), sum(rating), ${COUNTED.map((k) => `sum(${k})`).join(', ')} FROM match_numbers WHERE season_id = ? GROUP BY player_id, club_id, position`).run(id);
  db.prepare('DELETE FROM match_numbers WHERE season_id IN (SELECT id FROM seasons WHERE year < ?)').run(x.world.year);
}
/** How big the name of every club is */
export const namesOf = (db: Db): Map<number, number> => new Map((db.prepare('SELECT id, reputation FROM clubs ORDER BY id').all() as { id: number; reputation: number }[]).map((c) => [c.id, c.reputation]));
/** What a man did in a season (the last one he played, if none is asked for), and how he ranks */
export function numbersFor(db: Db, id: number, ask: { year?: number; team?: boolean; rivals?: boolean }): NumbersView | null {
  const years = (db.prepare('SELECT DISTINCT s.year FROM seasons s WHERE s.id IN (SELECT season_id FROM match_numbers WHERE player_id = ?1 UNION SELECT season_id FROM season_numbers WHERE player_id = ?1) ORDER BY s.year DESC').all(id) as { year: number }[]).map((r) => r.year), year = ask.year !== undefined && years.includes(ask.year) ? ask.year : years[0];
  if (year === undefined) return null;
  // both divisions, if he changed clubs in January: the one he played more in
  const most = (table: string) => (db.prepare(`SELECT n.season_id AS season, s.competition_id AS division FROM ${table} n JOIN seasons s ON s.id = n.season_id WHERE n.player_id = ? AND s.year = ? GROUP BY n.season_id ORDER BY sum(n.minutes) DESC LIMIT 1`).get(id, year) as { season: number; division: number } | undefined), kept = most('match_numbers'), at = (kept ?? most('season_numbers'))!;
  const rows = db.prepare(kept ? `SELECT player_id AS id, club_id AS club, against_id AS against, round, position, 1 AS matches, ${SUMS} FROM match_numbers WHERE season_id = ? ORDER BY round` : `SELECT player_id AS id, club_id AS club, position, matches, ${SUMS} FROM season_numbers WHERE season_id = ?`).all(at.season) as unknown as Sums[];
  const got = standingOf(rows, id, { team: !!ask.team && !!kept, rivals: !!ask.rivals && !!kept }, namesOf(db)); if (!got) return null;
  const also = new Map<Position, number>(); for (const r of rows) if (r.id === id && workOf(r.position) !== got.work) also.set(r.position, (also.get(r.position) ?? 0) + r.minutes);
  const view: NumbersView = { ...got, year, years, division: at.division, also: [...also].map(([position, minutes]) => ({ position, minutes })).sort((a, b) => b.minutes - a.minutes) };
  if (!kept) return view;
  const his = db.prepare(`SELECT n.round, n.club_id AS club, n.against_id AS against, n.home, n.position, n.role, n.started, n.rating, n.on_ball, n.won_at, n.shot_list, f.home_goals AS hg, f.away_goals AS ag, ${COUNTED.map((k) => `n.${k}`).join(', ')} FROM match_numbers n LEFT JOIN fixtures f ON f.season_id = n.season_id AND f.round = n.round AND f.home_id = CASE n.home WHEN 1 THEN n.club_id ELSE n.against_id END WHERE n.player_id = ? AND n.season_id = ? ORDER BY n.round DESC`).all(id, at.season) as unknown as (Record<(typeof COUNTED)[number], number> & { round: number; club: number; against: number; home: number; position: Position; role: RoleId | null; started: number; rating: number; on_ball: string; won_at: string; shot_list: string; hg: number | null; ag: number | null })[];
  const roles = new Map<RoleId, number>(), sum = (k: 'on_ball' | 'won_at') => his.reduce((a, r) => (JSON.parse(r[k]) as number[]).map((v, i) => v + a[i]!), Array<number>(18).fill(0));
  for (const r of his) if (r.role && workOf(r.position) === got.work) roles.set(r.role, (roles.get(r.role) ?? 0) + r.minutes);
  const role = [...roles].sort((a, b) => b[1] - a[1])[0]?.[0];
  return { ...view, ...(role && { role }), matchByMatch: {
    games: his.map((r) => ({ round: r.round, club: r.club, against: r.against, home: !!r.home, ...(r.hg !== null && { score: (r.home ? [r.hg, r.ag!] : [r.ag!, r.hg]) as [number, number] }), position: r.position, ...(r.role && { role: r.role }), started: !!r.started, rating: Math.round(r.rating * 10) / 10, did: Object.fromEntries(COUNTED.map((k) => [k, r[k]])) as Record<(typeof COUNTED)[number], number> })),
    on_ball: sum('on_ball'), won_at: sum('won_at'), shots: his.flatMap((r) => (JSON.parse(r.shot_list) as [number, number, number, 0 | 1][]).map(([x, y, q, goal]) => ({ x, y, q, goal: goal === 1, round: r.round }))),
  } };
}
export const matchKey = (division: number, round: number, home: number): string => `${division}/${round}/${home}`;
function write(db: Db, s: State, seeds: ReadonlyMap<string, number>): void {
  const state = db.prepare('INSERT OR REPLACE INTO season_state VALUES (?,?,?,?)'), player = db.prepare('INSERT OR REPLACE INTO player_seasons VALUES (?,?,?)'), club = db.prepare('INSERT OR REPLACE INTO club_seasons VALUES (?,?,?)'), pair = db.prepare('INSERT INTO pairs VALUES (?,?,?) ON CONFLICT DO UPDATE SET value = excluded.value WHERE value <> excluded.value');
  const decision = db.prepare('INSERT OR IGNORE INTO decisions VALUES (?,?,?,?,?,?)'), result = db.prepare('UPDATE fixtures SET home_goals = ?, away_goals = ?, seed = ? WHERE season_id = ? AND round = ? AND home_id = ?');
  for (const x of s.seasons) {
    const id = idOf(x);
    // the second half is drawn at the cut
    const has = (db.prepare('SELECT count(*) AS n FROM fixtures WHERE season_id = ?').get(id) as { n: number }).n;
    x.fixtures.slice(has).forEach((f, i) => fixtureIn(db).run(id * 1000 + has + i, id, f.round, dateOf(s.world.year, f.round), f.home, f.away));
    state.run(id, x.round, x.injuries, x.suspensions);
    for (const [man, p] of x.players) player.run(id, man, J(p));
    for (const [c, b] of x.bosses) club.run(id, c, J(b));
    for (const [k, v] of x.pairs) pair.run(Math.floor(k / 1e6), k % 1e6, v);
    x.decisions.forEach((d, i) => decision.run(id, i, d.round, d.club, d.what, d.why));
    for (const r of x.results.filter((q) => seeds.has(matchKey(x.division, q.round, q.home)))) result.run(r.score[0], r.score[1], seeds.get(matchKey(x.division, r.round, r.home))!, id, r.round, r.home);
  }
  writeCup(db, s, seeds);
  writePurses(db, s);
  saveNumbers(db, s, seeds);
  const round = s.seasons[0].round;
  db.prepare('UPDATE save_meta SET game_date = ?, game_clock = ?, settings_json = ? WHERE id = 1').run(s.today, s.clock, J(s.settings));
  // a report never changes once written
  const report = db.prepare('INSERT OR IGNORE INTO reports VALUES (?,?,?,?)');
  for (const h of s.seats) {
    saveSheets(db, h);
    saveSeen(db, h);
    saveMail(db, h);
    for (const [n, r] of h.reports) report.run(h.id, s.world.year, n, J(r));
  }
}
/** What is drawn and what has been played, with the prize money that came with it */
function writeCup(db: Db, s: State, seeds: ReadonlyMap<string, number>): void {
  const [{ cup, euro }] = s.seasons, { year } = s.world, put = db.prepare('INSERT INTO cup_ties (year, round, home_id, away_id, seed, home_goals, away_goals, extra, pens_home, pens_away) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET seed = coalesce(excluded.seed, seed), home_goals = excluded.home_goals, away_goals = excluded.away_goals, extra = excluded.extra, pens_home = excluded.pens_home, pens_away = excluded.pens_away');
  for (const c of [cup, euro]) for (const f of c?.fixtures ?? []) { const r = c!.results.find((q) => q.round === f.round && q.home === f.home); put.run(year, f.round, f.home, f.away, seeds.get(matchKey(0, f.round, f.home)) ?? null, r?.score[0] ?? null, r?.score[1] ?? null, r?.extra ? 1 : 0, r?.pens?.[0] ?? null, r?.pens?.[1] ?? null); }
}
type TieRow = { round: number; home_id: number; away_id: number; home_goals: number | null; away_goals: number | null; extra: number; pens_home: number | null; pens_away: number | null };
const tieOf = (r: TieRow): Tie => ({ round: r.round, home: r.home_id, away: r.away_id, score: [r.home_goals!, r.away_goals!], ...(r.extra && { extra: true as const }), ...(r.pens_home !== null && { pens: [r.pens_home, r.pens_away!] as [number, number] }) });
function readCup(db: Db, year: number, euro: boolean): Cup { const rows = (db.prepare('SELECT * FROM cup_ties WHERE year = ? ORDER BY round, home_id').all(year) as unknown as TieRow[]).filter((r) => isEuro(r.round) === euro); return { fixtures: rows.map((r) => ({ round: r.round, home: r.home_id, away: r.away_id })), results: rows.filter((r) => r.home_goals !== null).map(tieOf) }; }
export function saveMail(db: Db, h: Seat): void { const mail = db.prepare('INSERT OR REPLACE INTO inbox (id, club_id, round, sender, subject, body, link, read, date) VALUES (?,?,?,?,?,?,?,?,?)'); for (const m of h.inbox) mail.run(m.id, h.club, m.round, m.sender, m.subject, m.body, m.link ?? null, m.read ? 1 : 0, m.date ?? null); }
function plansIn(json: unknown): Plans { if (typeof json !== 'string') return noPlans(); const x = JSON.parse(json) as Plans; return { ...x, others: Object.fromEntries(Object.entries(x.others).map(([k, v]) => [k, wholeSheet(v as Sheet)])) }; }
export function saveSheets(db: Db, h: Seat): void {
  db.prepare('DELETE FROM sheets WHERE club_id = ?').run(h.club);
  const put = db.prepare('INSERT INTO sheets VALUES (?,?,?)');
  put.run(h.club, CURRENT, J(h.sheet)); put.run(h.club, PLANS, J(h.plans));
  for (const [name, x] of h.presets) put.run(h.club, name, J(x));
}
export const markOf = (round: number, home: number): string => `${round}/${home}`;
export const saveMark = (db: Db, h: Seat, round: number, home: number, on: boolean): void => { db.prepare(on ? 'INSERT OR IGNORE INTO marks VALUES (?,?,?)' : 'DELETE FROM marks WHERE human_id = ? AND round = ? AND home_id = ?').run(h.id, round, home); };
export const saveSeen = (db: Db, h: Seat): void => { db.prepare('UPDATE humans SET seen = ? WHERE id = ?').run(h.seen, h.id); };
export const savePin = (db: Db, h: Seat): void => { db.prepare('UPDATE humans SET pin = ? WHERE id = ?').run(h.pin ?? null, h.id); };
export const saveDevice = (db: Db, key: string, seat: number): void => transaction(db, () => { db.prepare('INSERT OR REPLACE INTO devices VALUES (?,?)').run(key, seat); });
export const deviceSeat = (db: Db, key: string): number | undefined => (db.prepare('SELECT human_id FROM devices WHERE key = ?').get(key) as { human_id: number } | undefined)?.human_id;
/** How one of his men is doing now */
export const saveShape = (db: Db, x: Season, id: number): void => { db.prepare('UPDATE player_seasons SET state_json = ? WHERE player_id = ? AND season_id = ?').run(J(x.players.get(id)!), id, idOf(x)); };
/** Save the small weekly changes to stored player attributes with the date, so a reload cannot apply the same week twice. */
export function saveDevelopment(db: Db, s: State): void {
  transaction(db, () => {
    const put = db.prepare('UPDATE player_seasons SET state_json = ? WHERE player_id = ? AND season_id = ?');
    for (const x of s.seasons) for (const [id, own] of x.players) put.run(J(own), id, idOf(x));
    const player = db.prepare('UPDATE players SET attributes_json = ?, limits_json = ?, ability = ?, potential = ? WHERE id = ?');
    for (const c of s.world.clubs) for (const p of c.squad) player.run(J(p.attributes), J(p.limits), p.ability, p.potential, p.id);
    db.prepare('UPDATE save_meta SET game_date = ?, game_clock = ? WHERE id = 1').run(s.today, s.clock);
  });
}
/** A stand is finished */
export const saveGround = (db: Db, id: number, capacity: number, side: string, level: number): void => transaction(db, () => { db.prepare('UPDATE clubs SET capacity = ? WHERE id = ?').run(capacity, id); db.prepare('UPDATE stands SET level = ? WHERE stadium_id = (SELECT stadium_id FROM clubs WHERE id = ?) AND side = ?').run(level, id, side); });
/** After a computer club has another coach */
export const saveManagers = (db: Db, s: State): void => { const put = db.prepare('UPDATE clubs SET manager_json = ? WHERE id = ?'); for (const c of s.world.clubs) put.run(J(c.manager), c.id); };
/** A club's badge and kits, as its manager drew them */
export function saveDress(db: Db, s: State, club: number): void {
  transaction(db, () => { db.prepare('UPDATE clubs SET badge_json = ?, kits_json = ? WHERE id = ?').run(J(s.badges.get(club)), J(s.kits.get(club)), club); saveSettings(db, s); });
}
export const saveSettings = (db: Db, s: State): void => { db.prepare('UPDATE save_meta SET settings_json = ? WHERE id = 1').run(J(s.settings)); };
export const markRead = (db: Db, id: number): void => { db.prepare('UPDATE inbox SET read = 1 WHERE id = ?').run(id); };

type Row = Record<string, string | number | null>;
export function loadState(db: Db): State {
  const all = (sql: string, ...v: (string | number)[]) => db.prepare(sql).all(...v) as Row[], P = <T>(v: unknown): T => JSON.parse(v as string) as T, meta = all('SELECT * FROM save_meta')[0], people = all('SELECT * FROM humans ORDER BY id');
  if (!meta || !people.length) throw new Error('This save is empty');
  // saves from before The Crown have 20 clubs a division. They are left as they are.
  if ((all('SELECT count(*) AS n FROM clubs WHERE abroad = 0')[0]!.n as number) !== 2 * LEAGUE.clubs) throw new Error('This save is from before The Crown, with 20 clubs in a division. The new game cannot open it. The file is kept as it is.');
  if ((all('SELECT max(round) AS n FROM fixtures')[0]!.n as number) > LEAGUE.rounds) throw new Error('This save is from before the season had two halves. The new game cannot open it. The file is kept as it is.');
  const looks = new Map<number, Look>(), badges = new Map<number, Badge>(), kits = new Map<number, Kits>(), learned = new Map<number, Player['learned']>(), squads = new Map<number, Player[]>(), contracts = new Map<number, Contract>(), free = new Map<number, Free>();
  /** men from before there were playstyles, or a weaker foot */ const asked: Player[] = [];
  for (const r of all('SELECT * FROM player_positions')) learned.set(r.player_id as number, { ...learned.get(r.player_id as number), [r.position as Position]: r.fit as number });
  for (const r of all('SELECT p.*, c.club_id, c.wage, c.ends, c.clause, c.next_json, c.loan_json, f.state_json FROM players p LEFT JOIN contracts c ON c.player_id = p.id LEFT JOIN free_agents f ON f.player_id = p.id WHERE c.club_id IS NOT NULL OR f.player_id IS NOT NULL ORDER BY p.id')) {
    const id = r.id as number, p: Player = { id, name: r.name as string, born: r.born as string, nationality: r.nationality as string, foot: r.foot as Player['foot'], number: r.number as number, position: r.position as Position, learned: learned.get(id) ?? {}, attributes: P(r.attributes_json), limits: P(r.limits_json), needs: P(r.needs_json), traits: P(r.traits_json), ability: r.ability as number, potential: r.potential as number, ...(r.style && { style: r.style as Playstyle }), ...(r.weak !== null && { weak: r.weak as WeakFoot }) };
    if (r.style === null) { Object.assign(p, mannerOf(p)); asked.push(p); }
    if (r.weak === null) { Object.assign(p, feetOf(p)); if (asked.at(-1) !== p) asked.push(p); }
    looks.set(id, P(r.look_json));
    if (r.club_id === null) { const { left, abroad, ...own } = P(r.state_json) as Free['own'] & Pick<Free, 'left' | 'abroad'>; free.set(id, { p, own, ...(left && { left }), ...(abroad && { abroad }) }); continue; }
    contracts.set(id, { wage: r.wage as number, ends: r.ends as string, ...(r.clause !== null && { clause: r.clause as number }), ...(r.next_json !== null && { next: P(r.next_json) }), ...(r.loan_json !== null && { loan: P(r.loan_json) }) });
    (squads.get(r.club_id as number) ?? squads.set(r.club_id as number, []).get(r.club_id as number)!).push(p);
  }
  if (asked.length) transaction(db, () => { const put = db.prepare('UPDATE players SET style = ?, traits_json = ?, weak = ? WHERE id = ?'); for (const p of asked) put.run(p.style ?? '', J(p.traits), p.weak!, p.id); });
  const clubs = all('SELECT c.*, s.name AS ground FROM clubs c JOIN stadiums s ON s.id = c.stadium_id ORDER BY c.id').map((r): Club => {
    const id = r.id as number;
    badges.set(id, P(r.badge_json)); kits.set(id, P(r.kits_json));
    return { id, name: r.name as string, short: r.short_name as string, colours: [r.colour_1 as string, r.colour_2 as string], ground: r.ground as string, reputation: r.reputation as number, capacity: r.capacity as number, division: r.abroad ? 3 : r.division as 1 | 2, form: r.form as Club['form'], system: P(r.system_json), manager: P(r.manager_json), squad: squads.get(id) ?? [] };
  });
  const year = all('SELECT year FROM seasons ORDER BY year DESC LIMIT 1')[0]!.year as number, world: World = { seed: meta.seed as string, year, clubs }, managed = new Set(people.map((h) => h.club_id as number));
  const seasons = ([1, 2, 3] as const).slice(0, clubs.some((c) => c.division === 3) ? 3 : 2).map((division): Season => {
    const sid = seasonId(year, division), st = all('SELECT * FROM season_state WHERE season_id = ?', sid)[0]!, own = clubs.filter((c) => c.division === division), rows = all('SELECT * FROM fixtures WHERE season_id = ? ORDER BY id', sid);
    const byId = <T>(sql: string, key: string) => new Map(all(sql, sid).map((r): [number, T] => [r[key] as number, P(r.state_json)])), players = byId<PlayerSeason>('SELECT * FROM player_seasons WHERE season_id = ?', 'player_id'), bosses = byId<Bossed>('SELECT * FROM club_seasons WHERE season_id = ?', 'club_id'), ids = new Set(own.flatMap((c) => c.squad).map((p) => p.id));
    return {
      world, division, clubs: new Map(own.map((c) => [c.id, c])), fixtures: rows.map((r) => ({ round: r.round as number, home: r.home_id as number, away: r.away_id as number })), results: rows.filter((r) => r.home_goals !== null).map((r) => ({ round: r.round as number, home: r.home_id as number, away: r.away_id as number, score: [r.home_goals as number, r.away_goals as number] })),
      // in squad order, as when the season began
      players: new Map([...ids].map((id) => [id, players.get(id)!])), bosses: new Map(own.map((c) => [c.id, bosses.get(c.id)!])), round: division === 3 ? 0 : st.round as number, injuries: st.injuries as number, suspensions: st.suspensions as number,
      decisions: all('SELECT * FROM decisions WHERE season_id = ? ORDER BY seq', sid).map((r) => ({ round: r.round as number, club: r.club_id as number, what: r.what as string, why: r.why as string })),
      pairs: new Map(all('SELECT * FROM pairs').filter((r) => ids.has(r.player_a as number)).map((r) => [(r.player_a as number) * 1e6 + (r.player_b as number), r.value as number])), humans: own.map((c) => c.id).filter((id) => managed.has(id)),
      ...((r) => division === 1 && r && { champion: r.id as number })(all('SELECT club_id AS id FROM final_tables WHERE season_id = ? AND place = 1', seasonId(year - 1, 1))[0]),
    };
  }) as Seasons;
  seasons[0].cup = seasons[1].cup = readCup(db, year, false); seasons[0].euro = readCup(db, year, true);
  cupSeason(seasons); euroSeason(seasons);
  const last = all('SELECT club_id AS id FROM final_tables WHERE season_id = ? ORDER BY place LIMIT 2', seasonId(year - 1, 1)).map((r) => r.id as number);
  if (last.length > 1) seasons[0].entrants = qualified(last, cupWinner(readCup(db, year - 1, false)));
  // a league from before there was a cup joins in if the first weekend is still to come
  drawCup(seasons); drawEuro(seasons);
  const seats = people.map((h): Seat => {
    const club = h.club_id as number, sheets = all('SELECT * FROM sheets WHERE club_id = ? ORDER BY name', club), me = P<{ look: Look; g: 'm' | 'f' }>(h.look_json);
    return {
      marks: new Set(all('SELECT * FROM marks WHERE human_id = ?', h.id as number).map((r) => markOf(r.round as number, r.home_id as number))), seen: h.seen as number, id: h.id as number, name: h.display_name as string, club, look: me.look, g: me.g, pin: (h.pin as string | null) ?? undefined, sheet: wholeSheet(P(sheets.find((r) => r.name === CURRENT)!.sheet_json)), plans: plansIn(sheets.find((r) => r.name === PLANS)?.sheet_json), presets: new Map(sheets.filter((r) => r.name !== CURRENT && r.name !== PLANS).map((r) => [r.name as string, wholeSheet(P(r.sheet_json))])),
      inbox: all('SELECT * FROM inbox WHERE club_id = ? ORDER BY id', club).map((r) => ({ id: r.id as number, round: r.round as number, sender: r.sender as string, subject: r.subject as string, body: r.body as string, link: (r.link as string | null) ?? undefined, read: r.read === 1, ...(r.date !== null && { date: r.date as string }) })),
      offers: all('SELECT * FROM offers WHERE human_id = ? ORDER BY id', h.id as number).map((r) => ({ id: r.id as number, player: r.player_id as number, ...(r.club_id !== null && { club: r.club_id as number }), made: r.made as string, fee: r.fee as number, wage: r.wage as number, ends: r.ends as string, state: r.state as Offer['state'], ...P<Pick<Offer, 'ask' | 'wants' | 'name' | 'buy'>>(r.offer_json) })),
      bids: all('SELECT * FROM bids WHERE human_id = ? ORDER BY id', h.id as number).map((r) => ({ id: r.id as number, player: r.player_id as number, club: r.club_id as number, made: r.made as string, kind: r.kind as Bid['kind'], fee: r.fee as number, wage: r.wage as number, state: r.state as Bid['state'], ...P<{ name: string }>(r.bid_json) })),
      listed: new Map(all('SELECT * FROM listings WHERE human_id = ? ORDER BY player_id', h.id as number).map((r) => [r.player_id as number, r.price as number])),
      lessons: new Map(all('SELECT * FROM lessons WHERE human_id = ? ORDER BY player_id', h.id as number).map((r) => [r.player_id as number, { player: r.player_id as number, trait: r.trait as Lesson['trait'], began: r.began as string, ends: r.ends as string }])),
      lending: new Set(all('SELECT * FROM loan_list WHERE human_id = ? ORDER BY player_id', h.id as number).map((r) => r.player_id as number)),
      talks: all('SELECT * FROM talks WHERE human_id = ? ORDER BY id', h.id as number).map((r) => ({ player: r.player_id as number, date: r.date as string, wage: r.wage as number, signed: r.signed === 1 })),
      tips: all('SELECT * FROM tips WHERE human_id = ? ORDER BY date, player_id', h.id as number).map((r) => ({ date: r.date as string, player: r.player_id as number, why: r.why as string })),
      reports: new Map(all('SELECT * FROM reports WHERE human_id = ? AND year = ? ORDER BY round', h.id as number, year).map((r) => [r.round as number, P<MatchReport>(r.report_json)])),
      ...((r) => r && { summer: P<SummerView>(r.summer_json) })(all('SELECT summer_json FROM summers WHERE human_id = ? AND year = ? AND seen = 0', h.id as number, year)[0]),
    };
  });
  const settings = P<Settings>(meta.settings_json);
  // a league from before this was kept has it in its list of transfers. Who came home from a loan on 1 July did not move.
  dockSeasons({ seasons, settings });
  settings.arrived ??= Object.fromEntries(all("SELECT player_id AS id, max(date) AS date FROM transfers WHERE NOT (fee = 0 AND substr(date, 6) = '07-01') GROUP BY player_id").map((r) => [r.id as number, r.date as string]));
  return {
    paid: (db.prepare('SELECT max(month) AS m FROM ledger WHERE tv > 0').get() as { m: string | null }).m ?? undefined, today: meta.game_date as string, clock: meta.game_clock as number, host: meta.host as number, league: meta.league as string, copy: meta.copy as number, handed: (meta.handed as number | null) ?? undefined, name: meta.name as string, online: meta.online === 1, world, seasons, seats, looks, badges, kits, settings, free, contracts, purses: new Map(all('SELECT * FROM budgets').map((r) => [r.club_id as number, { money: r.money as number, wages: r.wages as number, year: r.year as number }])),
  };
}
export const saveToday = (db: Db, s: State): void => { db.prepare('UPDATE save_meta SET game_date = ?, game_clock = ? WHERE id = 1').run(s.today, s.clock); };

/** The season before a new league, as numbers only: no results, no table and no careers. Who has numbers there is known to the analyst. */
export function savePast(db: Db, s: State, lines: readonly PastLine[]): void {
  const year = s.world.year - 1, past: Record<number, number> = {};
  for (const n of lines) past[n.player] = (past[n.player] ?? 0) + n.matches;
  transaction(db, () => {
    const season = db.prepare('INSERT OR IGNORE INTO seasons (id, competition_id, year) VALUES (?,?,?)'), put = db.prepare(`INSERT OR REPLACE INTO season_numbers (season_id, player_id, club_id, position, matches, starts, ratings, ${SUMS}) VALUES (?,?,?,?,?,?,?,${MARKS})`);
    for (const d of [1, 2] as const) season.run(seasonId(year, d), d, year);
    for (const n of lines) put.run(seasonId(year, n.division), n.player, n.club, n.position, n.matches, n.starts, n.ratings, ...COUNTED.map((k) => n[k]));
    s.settings.past = past; saveSettings(db, s);
  });
}
