/** Everything that travels between the server and a screen. Hidden values (limits, exact needs) never appear here. */
import type { Badge, Kit, Kits, Look } from '@bl/art';
import type { Plan, PresetId, Reason, RoleId, Sheet, TeamStats } from '@bl/engine';
import type { Attributes, Position, Trait, Unit } from '@bl/shared';

export interface SaveInfo { /** handed to a brother: this copy can only be looked at. `file` is the one for him, while it is still here. */ handed?: { to: string; file?: string }; file: string; name: string; club: string; colours: [string, string]; manager: string; round: number; date: string; changed: string; badge: Badge; kit: Kit; look: Look; g: 'm' | 'f'; /** men from the team sheet, for the shirts in the dressing room */ shirts: { name: string; number: number }[]; /** the one being played now */ open: boolean; /** played with others */ online: boolean; /** everybody's names */ managers: string }
export interface ClubView { id: number; name: string; short: string; division: 1 | 2; colours: [string, string]; badge: Badge; kits: Kits; ground: string; capacity: number; stands: [number, number, number, number]; ovr: number; style: PresetId; /** both formations in words */ shape: string }
export interface TableLine { club: number; place: number; played: number; won: number; drawn: number; lost: number; scored: number; conceded: number; points: number; ovr: number; form: ('W' | 'D' | 'L')[] }
export interface FixtureView { division: 1 | 2; round: number; date: string; /** kick-off, like 17:30 */ time: string; home: number; away: number; score?: [number, number]; reported?: boolean; /** you want to watch it when its time comes */ marked?: boolean }
export type Status = 'fit' | 'tired' | 'injured' | 'suspended';
export interface PlayerRow { id: number; name: string; number: number; position: Position; unit: Unit; others: Position[]; age: number; nationality: string; foot: string; ovr: number; /** change over the last weeks */ trend: number; energy: number; status: Status; /** matches out, and why */ out?: { matches: number; why: string }; apps: number; goals: number; assists: number; yellows: number; reds: number; rating: number; recent: number[]; look: Look; /** the main thing holding him back or helping him, in a few words */ note?: { good: boolean; text: string } }
export interface PlayerCard extends PlayerRow { attributes: Attributes; traits: Trait[]; best: number; worst: number; /** a rough idea of the most he could become */ limit: [number, number]; helps?: Reason; hurts?: Reason; reasons: Reason[]; needs: { main?: string; second?: string; seen: number }; partner?: { name: string; bond: number }; levels: { round: number; ovr: number }[] }
export interface MailView { id: number; round: number; sender: string; subject: string; body: string; link?: string; read: boolean; face?: { look: Look; g: 'm' | 'f'; age: number } }
export interface OpponentReport { club: number; ovr: number; place: number; style: PresetId; shape: string; notes: string[]; danger?: { id: number; name: string; look: Look; age: number; ovr: number; goals: number; apps: number } }
/** What went on without him */
export interface Missed { from: number; to: number; results: FixtureView[]; /** none before the first matchday */ was?: number; place: number; points: number; out: { id: number; name: string; ovr: number; look: Look; age: number; matches: number; why: string }[]; unread: number }
/** An evening, or what was played of it. Everybody gets the same. */
export interface Recap { title: string; from: number; to: number; people: { id: number; name: string; look: Look; g: 'm' | 'f'; club: number; was?: number; place: number; points: number; results: FixtureView[] }[]; /** games between brothers */ meetings: FixtureView[]; clubs: ClubView[]; /** the league goes on at his computer */ handed?: string }
/** One day's weather. `deg` at midday, `wind` in metres a second. */
export interface Weather { sky: 'sun' | 'cloud' | 'rain' | 'storm' | 'snow' | 'fog'; deg: number; wind: number }
export interface DayView { date: string; weather: Weather; /** your match that day */ match?: FixtureView; /** in the calendar: how many other matches there are that day, and the ones you marked to watch */ games?: number; marked?: FixtureView[]; /** the hour reached, in minutes, when time went by */ clock?: number; /** results that came in at that hour */ results?: FixtureView[] }
export interface Home { /** today, with its weather, and the next seven days as forecast */ today: DayView; week: DayView[]; /** this copy was handed to him: nothing can be changed */ handed?: string; missed?: Missed; save: string; date: string; /** the hour, in minutes */ clock: number; /** it is time for your match, or for the one in `watch` */ kickoff: boolean; /** a match you marked, which comes before your own next one */ watch?: FixtureView; /** matches being played now, when you play together */ matches: MatchNow[]; round: number; rounds: number; manager: { name: string; look: Look; g: 'm' | 'f'; club: number }; next?: FixtureView; opponent?: OpponentReport; problems: string[]; table: TableLine[]; last?: MatchReport; inbox: MailView[]; form: ('W' | 'D' | 'L')[]; squad: { fit: number; tired: number; out: number; ovr: number }; over: boolean; live: boolean }
export interface TonightView { overall: number; usual: number; units: Record<Unit, number>; style: number; /** without the ball, and with it */ settled: [number, number]; players: { player: number; level: number; /** without the ball, with it, and in the base formation */ levels: [number, number, number]; usual: number; fit: number; energy: number; hurts?: Reason; helps?: Reason }[]; problems: string[] }
export interface TeamView { sheet: Sheet; tonight: TonightView; presets: string[] }
export interface ReportPlayer { id: number; name: string; slot: string; rating: number; goals: number; assists: number; energy: number; minutes: number; /** against an ordinary day, in points */ shown?: number; hurts?: Reason; helps?: Reason; yellow?: boolean; red?: boolean; injured?: boolean }
export interface MatchReport { round: number; date: string; /** kick-off. Reports from before there were any have none. */ time?: string; home: number; away: number; score: [number, number]; goals: { minute: number; side: 0 | 1; text: string }[]; stats: [TeamStats, TeamStats]; events: { minute: number; text: string; side: 0 | 1 }[]; players: ReportPlayer[]; changes: { minute: number; what: string }[]; attendance: number; notes: string[] }
export interface Scorer { id: number; name: string; club: number; goals: number; apps: number; ovr: number }

/* ---- the live match ---- */
export interface LivePlayer { id: number; name: string; number: number; look: Look; age: number }
export interface LiveStart { round: number; home: number; away: number; side: 0 | 1; kits: [Kit, Kit]; keepers: [Kit, Kit]; players: [LivePlayer[], LivePlayer[]]; bench: [LivePlayer[], LivePlayer[]]; attendance: number; date: string; /** kick-off, like 17:30 */ time: string; others: { division: 1 | 2; home: number; away: number; date: string; time: string }[]; /** seen from the stands */ watching?: boolean; /** what he may do: everything as a manager who plays, only the clock when nobody does, or nothing */ may: 'all' | 'clock' | 'nothing'; /** on one clock with others, and goals are shown again beside the match */ beside: boolean }
/** A match that is being played, for whoever is not in it. `watching`: who looks at it from the stands. */
export interface MatchNow { home: number; away: number; division: 1 | 2; score: [number, number]; minute: number; over: boolean; managers: number[]; watching: number[] }
/** Another match as it stands now. No score: it has not begun. */
export interface OtherNow { score?: [number, number]; /** played so far. 90 and `over` when it is finished. */ minute: number; over: boolean; /** it can be watched now */ open?: boolean }
export type Phase = 'play' | 'timeout' | 'half-time' | 'full time';
export interface LiveNow { /** whose ground: which match this is about */ home: number; phase: Phase; /** seconds left of a timeout or half-time */ left: number; minute: number; /** the time of day at the ground, in minutes since midnight */ clock: number; half: 1 | 2; score: [number, number]; moment: boolean; /** a goal is being shown again: from which side (0 or 1), who scored and when */ replay?: { angle: number; scorer: number; side: 0 | 1; minute: number }; speed: 1 | 2 | 4; timeouts: number; events: { minute: number; side: 0 | 1; kind: string; text: string; big: boolean }[]; stats: [TeamStats, TeamStats]; /** the 22 on the pitch: player id, energy (only your own men, 0 for the others), cards, match rating */ on: { id: number; energy: number; yellow: boolean; off: boolean; hurt: boolean; rating: number; goals: number }[]; subs: [number, number]; /** a change on its way in, then how far it has settled, 0 to 1 */ change?: { waiting: boolean; settled: number; what: string }; others: OtherNow[]; /** your own, never your opponent's. None for a spectator. */ sheet?: Sheet; /** playing together */ shared?: SharedNow }
/** The other managers during a match. `assistant`: he is away, or gone for more than a minute. */
export interface SharedNow { /** the managers of the match you are looking at */ here: number[]; people: { id: number; name: string; club: number; state: 'here' | 'lost' | 'assistant'; ready: boolean }[]; /** your match has reached the break or the end, another one has not */ waiting: boolean; /** whose timeout it is */ caller?: number; vote?: { what: 2 | 4 | 'skip'; by: number; yes: number[]; left: number }; /** what somebody just did */ said?: string; /** a goal in a brother's match */ flash?: string; matches: { home: number; away: number; score: [number, number]; minute: number; phase: Phase; managers: number[] }[] }
/** Each frame: 47 positions in centimetres, match second x 4, who has the ball, 11 pairs of poses */
export const FRAME = { size: 75, /** a kick, header or throw: which man plus one, which way (hundredths of a radian), and steps since he began it (hundredths, see SWING) */ kick: 72, /** numbers before the frames: first frame, where the clock is, key moment, time, then for a replay where it is (below zero: none), its angle, and the frames of the strike and the goal */ header: 8, /** a keeper's dive: which way and how high his gloves go (centimetres, below zero for the near post), how far he is (hundredths, see dive.ts), and which man he is plus one */ dive: 69, /** three points of the ball's way here, evenly spread since the step before */ path: 60 };
/** The goal in metres, for the ball's path and for the screen */
export const GOAL = { half: 3.66, high: 2.44, /** depth of the net at the top and on the grass */ top: 0.95, foot: 1.95 };

/* ---- playing together ---- */
/** what a manager is doing before a matchday. `lost`: his connection went a moment ago. */
export type Standing = 'choosing' | 'ready' | 'lost' | 'away';
export interface LobbyPerson { state: Standing; id: number; name: string; look: Look; g: 'm' | 'f'; club?: number; /** a screen of his is connected */ here: boolean; /** a club is kept for him, and he has not come yet */ kept: boolean; /** somebody else wants the same club */ clash: boolean }
export interface LobbyView { /** the seat of the host */ host: number; /** once it has started: which league and which copy, to notice an old one */ league?: { id: string; copy: number }; title: string; /** false while clubs are still being chosen */ started: boolean; people: LobbyPerson[]; note?: string; /** the matchday is being played now */ playing: boolean; /** seconds until it starts, ready or not */ left?: number; /** the limit once the first is ready, in seconds. 0 is none. */ timer: number; /** what the host did last, or what just happened */ said?: string; /** for the host only */ code?: string; addresses?: string[] }
/** Where a browser stands: outside, let in with the code, or signed in as somebody */
export interface Place { host: boolean; stage: 'code' | 'name' | 'signed'; me?: number; lobby?: LobbyView; /** this page is from an older version of the game */ reload?: boolean }
export interface Newcomer { name: string; g: 'm' | 'f'; face: number; pin: string; club: number }
export interface RoomCommands {
  hello: [{ key?: string; page?: string } | undefined, Place];
  'host.new': [{ title: string; seed: string } & Newcomer, Place];
  'host.clubs': [{ seed: string }, ClubView[]];
  'host.open': [{ file: string }, Place];
  'host.stop': [undefined, null];
  /** gives the league to a brother as a file, and stops hosting */
  'host.hand': [{ to: number }, { file: string }];
  /** takes back a league that was handed over */
  'host.back': [{ file: string }, null];
  'host.keep': [{ name: string; club: number }, null];
  'host.drop': [{ id: number }, null];
  'host.start': [undefined, null];
  /** more seconds on the clock, another limit, or start at once */
  'host.more': [undefined, null];
  'host.timer': [{ seconds: number }, null];
  'host.go': [undefined, null];
  ready: [{ on: boolean }, null];
  away: [{ on: boolean }, null];
  'join.code': [{ code: string }, Place];
  'join.new': [Newcomer, { place: Place; key: string }];
  'join.sign': [{ id: number; pin: string }, { place: Place; key: string }];
  'lobby.club': [{ club: number }, null];
  'lobby.clubs': [undefined, ClubView[]];
  'lobby.face': [{ g: 'm' | 'f'; face: number }, Look];
}
export type Asked = Commands & RoomCommands;

/* ---- what a screen can ask for ---- */
export interface Commands {
  saves: [undefined, SaveInfo[]];
  clubs: [{ seed: string }, ClubView[]];
  new: [{ name: string; manager: string; seed: string; club: number; g: 'm' | 'f'; face: number }, Home];
  open: [{ file: string }, Home];
  close: [undefined, null];
  home: [undefined, Home];
  world: [undefined, ClubView[]];
  squad: [{ club?: number } | undefined, PlayerRow[]];
  player: [{ id: number }, PlayerCard];
  table: [{ division: 1 | 2 }, { table: TableLine[]; scorers: Scorer[] }];
  fixtures: [{ /** one day */ date?: string; club?: number; round?: number; division?: 1 | 2 }, FixtureView[]];
  report: [{ round: number }, MatchReport];
  team: [undefined, TeamView];
  'team.try': [{ sheet: Sheet }, { sheet: Sheet; tonight: TonightView }];
  'team.save': [{ sheet: Sheet }, TeamView];
  'team.auto': [{ style?: PresetId; keepPlan?: boolean; sheet?: Sheet }, { sheet: Sheet; tonight: TonightView }];
  'preset.save': [{ name: string; sheet: Sheet }, string[]];
  'preset.load': [{ name: string }, { sheet: Sheet; tonight: TonightView; changes: string[] }];
  'preset.delete': [{ name: string }, string[]];
  read: [{ id: number }, null];
  /** he has looked at what he missed */
  seen: [undefined, Home];
  kickoff: [undefined, LiveStart];
  live: [undefined, LiveStart];
  quick: [undefined, MatchReport];
  /** moves time on, to the day of your next match or sooner. Gives every day that went by. */
  continue: [{ to?: string } | undefined, DayView[]];
  /** marks a match between AI clubs, to watch it live when its time comes */
  mark: [{ round: number; home: number; on: boolean }, null];
  /** one month, `2026-11` */
  calendar: [{ month: string }, DayView[]];
  'live.plan': [{ sheet: Sheet }, null];
  'live.sub': [{ off: number; on: number }, null];
  'live.swap': [{ a: number; b: number }, null];
  'live.timeout': [undefined, null];
  'live.resume': [undefined, null];
  'live.speed': [{ speed: 1 | 2 | 4 }, null];
  'live.skip': [undefined, null];
  /** an answer to the question of somebody who wants to go faster */
  'live.vote': [{ yes: boolean }, null];
  /** look at any match that is being played, by its home club. Your screens are told to load it. */
  'live.watch': [{ home: number }, null];
  /** back to your own work, out of the stands */
  'live.leave': [undefined, null];
}
export type Command = keyof Commands;
export type { Badge, Kit, Kits, Look, Plan, PresetId, Reason, RoleId, Sheet };
