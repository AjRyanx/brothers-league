/** Everything that travels between the server and a screen. Hidden values (limits, exact needs) never appear here. */
import type { BoyKind, LookIn } from '@bl/engine';
import type { TicketPrice } from './matchday.ts';
import type { Slot, SponsorDeal } from './sponsors.ts';
import type { Badge, Kit, Kits, Look, Wear } from '@bl/art';
import type { Counted, FigureOf, Part, SearchProfile, Work, Since, CallId, Chance, Counts, Held, PlanLetter, Rule, IdeaId, Plan, PlanRow, Pull, StaffJob, PresetId, Reason, Renown, RoleId, Rung, Sheet, ShotResult, Strike, TeamStats, Verdict, Where, Why } from '@bl/engine';
import type { Course3, StaffDuty, Focus, Hand, MoneyLimits, MoneyJob, Trainer } from '@bl/engine';
import type { Attributes, Playstyle, Position, Trait, Unit } from '@bl/shared';

/** What a man would be in this manager's team, as his staff see it. `could`: what he may become. `sure`: 0 not, 1 fairly, 2 sure. */
export interface Judged { /** where in the league he belongs, 0.5 to 5 bars: `tierOf` */ tier: number; step: Rung; sure: 0 | 1 | 2; could?: Rung; /** another club's man: see `verdictOf` */ verdict?: 0 | 1 | 2 | 3 }
/** What one of them thinks. `seen`: the matches he goes by. */
export interface Opinion { tier: number; step: Rung; sure: 0 | 1 | 2; seen: number; says: string }
/** `analyst`: none for a man without matches. `settles`: he is yours, and in so many matches you will know him. */
export interface StaffView { analyst?: Opinion; scout: Opinion; settles?: number }
export interface SaveInfo { /** handed to a brother: this copy can only be looked at. `file` is the one for him, while it is still here. */ handed?: { to: string; file?: string }; file: string; name: string; club: string; colours: [string, string]; manager: string; round: number; date: string; changed: string; badge: Badge; kit: Kit; look: Look; g: 'm' | 'f'; /** men from the team sheet, for the shirts in the dressing room */ shirts: { name: string; number: number }[]; /** the one being played now */ open: boolean; /** played with others */ online: boolean; /** everybody's names */ managers: string }
export interface Wardrobe { /** the season being played */ year: number; keep: boolean; past: { year: number; kits: Kits }[] }
export interface ClubView { /** before a league starts: what you would have to spend there */ budget?: number; id: number; name: string; short: string; division: Where; colours: [string, string]; badge: Badge; kits: Kits; ground: string; capacity: number; stands: [number, number, number, number]; /** the stand they are building at, clockwise from the main one */ site?: 0 | 1 | 2 | 3; ovr: number; style: PresetId; /** both formations in words */ shape: string; /** none where one of you is the manager */ coach?: CoachView }
/** `idea`: the football he believes in. `known`: what everybody knows about him. */
export interface CoachView { id: number; name: string; g: 'm' | 'f'; age: number; nationality: string; look: Look; idea: PresetId; known: string[] }
export interface TableLine { club: number; place: number; played: number; won: number; drawn: number; lost: number; scored: number; conceded: number; points: number; /** taken away for debt */ docked?: number; ovr: number; form: ('W' | 'D' | 'L')[]; /** title group, after the cut: the points he began with, and his matches since */ start?: number; since?: Since; /** Division 1: wins against the club with the Crown, and whether he wears it now */ crowns?: number; wears?: true }
/** How a cup tie ended, if 90 minutes were not enough. The score is the one after extra time. */
export interface TieEnd { extra?: true; pens?: [number, number] }
/** One of the two cups this season: every tie that is drawn, and where the final is */
export interface CupView { ties: FixtureView[]; winner?: number; /** the club on whose ground the final is played */ ground?: number; /** the first draw comes after this matchday. None if there is no cup this season. */ draw?: number; /** only the Continental Cup: the clubs abroad and what each is known for */ giants?: { club: number; problem: string; /** the man everybody knows there */ star?: { id: number; name: string; position: Position; age: number; look: Look } }[]; /** the two home clubs in it, none in a first season */ entrants?: [number, number]; /** who would be in it next season if this one ended today, and whether that is certain */ next?: [number, number]; settled?: boolean }
export interface FixtureView extends TieEnd { /** his own next match: it is shown live */ tv?: true; /** of the home club, in the cup */ division: Where; /** from 101 on it is a round of the Open Cup, from 201 of the Continental Cup: `isCup`, `isEuro` */ round: number; date: string; /** kick-off, like 17:30 */ time: string; home: number; away: number; /** the final is played on another club's ground */ ground?: number; score?: [number, number]; reported?: boolean; /** the club in it that wore the Crown on that matchday: beating it is worth 4 points */ crown?: number; /** you want to watch it when its time comes */ marked?: boolean }
export type Status = 'fit' | 'tired' | 'injured' | 'suspended';
export interface PlayerRow { id: number; name: string; number: number; position: Position; unit: Unit; others: Position[]; age: number; nationality: string; foot: string; /** only of your own men. `guess`: he is new, and this is what your staff think. */ ovr?: number; guess?: true; view: Judged; /** change over the last weeks. Own men only, like `limit`. */ trend?: number; energy: number; status: Status; /** matches out, and why */ out?: { matches: number; why: string }; apps: number; goals: number; assists: number; yellows: number; reds: number; rating: number; recent: number[]; look: Look; /** a rough idea of the most he could become */ limit?: [number, number]; /** your own players only */ ends?: string; style?: Playstyle; /** the main thing holding him back or helping him, in a few words */ note?: { good: boolean; text: string } }
export type Hope = 'good' | 'even' | 'poor';
/** One match of his. `did`: what he did in it, as it was counted. */
export interface PlayedMatch { round: number; club: number; against: number; home: boolean; score?: [us: number, them: number]; position: Position; role?: RoleId; started: boolean; rating: number; did: Record<Counted, number> }
/** What he did in a season, among the men of his division who do the same work. Everybody may see it: it comes from matches everybody could watch. */
export interface NumbersView {
  year: number; /** seasons he has numbers for, the latest first */ years: number[]; division: number; work: Work; /** the role he had most often */ role?: RoleId; minutes: number; matches: number; /** minutes a man needs to be ranked */ least: number; /** see `Standing` */ beats: number; figures: FigureOf[]; /** what else he played */ also: { position: Position; minutes: number }[];
  /** only for this season and the last one: before that, only the sums are kept */ matchByMatch?: { games: PlayedMatch[]; on_ball: number[]; won_at: number[]; shots: { x: number; y: number; q: number; goal: boolean; round: number }[] };
}
/** `above`: how many of the men who do the same work in his division are not better, in percent, in the order of `FIGURES`. Null: too little to say. */
export interface RankedMan { id: number; work: Work; division: 1 | 2; minutes: number; matches: number; above: (number | null)[] }
/** One of the people who work for you. How good he is is not here: nobody knows. `fits`: 1 your football is his, -1 it is the opposite. `early`: too few matches to say anything. */
/** What somebody of the staff is busy with today */
export interface DoingView { title: string; /** a coach: what his training is about */ works?: string; men: { id: number; name: string; position: Position; age: number; look: Look; /** his club */ club?: number; note: string }[]; /** so many more than are shown */ more: number; /** what to say when there are none */ none: string }
export interface PersonView { now?: DoingView; /** Head of Youth: boys in the academy, and how many moved up in this person's time */ academy?: { boys: number; up: number }; /** he is unhappy, or waits for something */ feels?: string; /** your scout and analyst: what each is good at, 1 to 99 */ attrs?: [name: string, v: number][]; job: StaffJob; name: string; g: 'm' | 'f'; age: number; nationality: string; look: Look; renown: Renown; wage: number; ends: string; past: { club: number; years: number }[]; style?: PresetId; fits?: -1 | 0 | 1; early?: boolean; /** his men: what they show, and how much they gained on the rest of the league since he began */ men?: { id: number; name: string; position: Position; ovr?: number; change?: number; apps?: number }[]; picked?: [number, number, number]; hurt?: [number, number, number]; follows?: number; /** the day he began */ since: string; /** what it costs to send him away today */ off: number; /** in the last year of his contract: what he asks for one, two and three years more, and the most you can pay */ again?: { asks: [number, number, number]; most: number }; /** men who joined you: what he said of them, and what they are, in bars */ said?: { id: number; name: string; position: Position; said: number; found: number }[]; /** about all he spoke of, also men who did not join you */ judged?: JudgedView; /** so many of them until it says something */ sayings?: number }
/** Somebody without a club */
export interface FreeView { id: number; job: StaffJob; name: string; g: 'm' | 'f'; age: number; nationality: string; look: Look; renown: Renown; past: { club: number; years: number }[]; style?: PresetId; fits?: -1 | 0 | 1; /** a year, for one, two and three years */ asks: [number, number, number]; /** why it is more or less than usual */ pulls: Pull[]; friend?: string; /** he said no once: he takes no less */ firm?: true; /** he worked for you */ was?: true }
export interface StaffPage { since: string; /** yours, since then */ matches: number; /** the staff budget of a year, what is left of it, what all earn in a year, and what will be left at the end of June */ money: { budget: number; left: number; wages: number; until: number }; /** the most you can pay somebody new, by post */ most: Record<StaffJob, number>; offers: { job: StaffJob; person?: number; /** he works for this club, which has until then to keep him */ from?: number; until?: string; name: string; wage: number; ends: string }[]; free: FreeView[]; /** who came and went at your club and your brothers' */ moves: { date: string; club: number; name: string; job: StaffJob; what: 'hired' | 'sacked' | 'left' | 'taken' | 'head'; /** the club he was taken from, or where he was an assistant */ from?: number }[]; /** posts nobody has, and who covers them */ empty: { job: StaffJob; by: string }[]; /** so many until a record says something */ least: number; /** points that count as a change */ step: number; style: PresetId; people: PersonView[] }
/** Somebody who works for another club, or for a brother. `price`: what that club gets. `most`: the most you can pay him in a year. `shut`: why he can't be taken now. */
export interface OtherView extends Omit<FreeView, 'id' | 'firm' | 'was'> { club: number; brother?: string; price: number; most: number; shut?: string }
/** One of his people wants something, or is wanted elsewhere. `loses`: he goes if nobody says anything. */
export interface StaffAskView { id: string; job: StaffJob; name: string; face: NonNullable<MailView['face']>; short: string; title: string; text: string; facts?: [string, string][]; quiet: string; until: string; loses?: string; answers: { name: string; say: string; best?: true }[] }
/** Something one of his staff would like to do, and waits for his yes */
export interface IdeaView { id: number; job: StaffDuty; by: StaffJob; name: string; short: string; title: string; text: string; yes: string; quiet: string; until: string; /** the man it is about, where it costs or brings money */ man?: { id: number; own: boolean } }
/** Something one of them did without asking */
export interface DidView { date: string; job: StaffDuty; by: StaffJob; name: string; text: string; link?: string }
export interface JobsPage { jobs: { job: StaffDuty; hand: Hand; who: string[]; /** the last time somebody did it for him */ last?: { date: string; text: string } }[]; /** what they did, the latest first */ did: DidView[]; /** the jobs with money, and what they may do */ money: { jobs: { job: MoneyJob; hand: Hand; who: string }[]; limits: MoneyLimits; /** by the scout in the window that is open */ spent?: number; /** his own men, for those who are never sold */ men: { id: number; name: string; position: Position }[] } }
/** What each coach works on, with whom, and what he said in January (`says`) and July showed (`found`): 1 better, 0 the same, -1 worse */
export interface TrainingPage { style: PresetId; /** men a coach has time for */ most: number; /** the oldest of the youth coach's men */ young: number; /** the season of the last January report */ report?: number; coaches: { job: Trainer; name: string; /** somebody else does it, because nobody has the post */ covers: boolean; focus: Focus; /** when training is left to the coaches: did he choose this himself, or did the manager overrule him? */ chose?: 'he' | 'me'; /** what he would work on for your football */ suits: Focus; /** you chose his men */ own: boolean; /** how often January was right: so many of so many */ right?: [number, number]; men: { id: number; name: string; position: Position; age: number; apps: number; ovr?: number; change?: number; special: boolean; habit?: Trait; loan?: true; says?: Course3; found?: Course3 }[] }[] }
/** `at`: 'weak1' to 'weak3' for his weakest places, 'any' for any place in his base formation, or a position */
export interface BriefAsk { at: string; price?: number; wage?: number; age?: number; /** only men of clubs here, or only men abroad, and then talents for later too */ where?: 'home' | 'abroad' }
export interface BriefMan { id: number; name: string; position: Position; age: number; club?: number; /** he plays in this country */ abroad?: string; view: Judged; scout: Opinion; scoutWatched: boolean; /** the analyst's independent verdict, when he has match data */ analyst?: Opinion; numbers?: { year: number; division: number; matches: number; figures: { id: string; rank?: number; of: number; above?: number }[] }; price: number; wants: number; suits: 'yes' | 'partly'; why: string; risk: string; followed: boolean; starred: boolean; userWatched: boolean; stage: 'watched' | 'known'; /** the scout is on him this week */ watching: boolean }
/** On the analyst's long list: heard of, and no more */
export interface HeardMan { id: number; name: string; position: Position; age: number; price: number }
/** `dear`: men who would suit but cost too much */
export interface BriefView { positions: Position[]; weakest: Position[]; room: number; /** how many more men you can ask your scout to follow */ places: number; /** how many spaces remain in the user's independent five-man watch list */ userPlaces: number; briefs: (BriefAsk & { men: BriefMan[]; /** independent shortlist based on analyst verdicts and available match data */ analystMen: BriefMan[]; dear: number; heard: HeardMan[]; rationale?: string })[] }
/** Whom the scout follows, and what he thinks by now */
export interface FollowView { /** the scout chose him from a brief */ auto?: true; id: number; name: string; position: Position; age: number; look: Look; club?: number; /** he plays in this country */ abroad?: string; weeks: number; view: Judged; scout: Opinion; price: number }
/** One of the two who judge men: how often he was right, and what he always gets wrong, once that is no chance */
export interface JudgedView { n: number; right: number; /** names he brought himself on a Monday. They are not in `n`: he brings the men he rates highest, so he is wrong about more of them. */ tips?: { n: number; right: number }; /** of the men he would have had you sign, and leave: how often that was right */ calls?: { sign: { n: number; right: number }; leave: { n: number; right: number } }; habit?: { kind: string; high: boolean; n: number; of: number } }
interface ShownView { work: Work; division: number; matches: number; /** in percent, in the order of `FIGURES` */ above: (number | null)[]; over: number }
/** What came of the men who joined you, of your profiles, and of what your two men said. Levels are in bars. */
export interface RecordView {
  /** matches until a signing is judged */ after: number; /** bars that still count as right */ right: number;
  signings: { id: number; name: string; position: Position; date: string; age: number; from?: number; division?: number; fee: number; loan?: true; /** he still plays for you */ here: boolean; /** your matches since */ played: number; said: { tier: number; analyst?: number; scout: number }; before: ShownView | undefined; by: { name: string; parts: Part[]; score: number; now?: number }[]; found?: { date: string; is: number; apps: number; of: number; worth: number; why: string[]; after: ShownView | undefined }; left?: string }[];
  /** `bought`: judged signings it would have picked, and how many of them were as good as expected. `tests`: of its best five, how many were good again in the next matches, and how many in 100 of all men are. */ profiles: { id: number; name: string; work: Work; bought: number; good: number; tests: { date: string; held: number; of: number; usual: number }[]; open?: { date: string; men: { id: number; name: string }[]; left: number } }[];
  staff: { analyst: JudgedView; scout: JudgedView; /** men until a habit is looked for */ least: number; /** men who are still to be judged */ waiting: number };
}
/** What clubs pay more for now, the dearest first, and the four that buy by numbers */
export interface FashionView { hot: { /** a figure */ id: string; men: string; much: boolean }[]; clubs: number[] }
/** `year`: none before the first match. `matches`: how many a man can have played. */
export interface RecruitView { year?: number; years: number[]; matches: number; men: RankedMan[]; profiles: SearchProfile[]; drafts: { role: RoleId; work: Work; parts: Part[] }[]; follows: FollowView[] }
export interface CupPhoto { year: number; round: number; image: string }
export interface PlayerCard extends PlayerRow { userWatched: boolean; userWatchPlaces: number; shortlisted: boolean; /** what he sells in shirts in a year, at your club */ shirts?: number; /** awards and medals, the latest first */ awards: AwardRow[]; /** other clubs' men: one reason for and one against */ advice?: { why: string; risk: string }; /** other clubs' men: whether the scout follows him, for how many weeks he has, and how many more he could follow */ follow?: { on: boolean; auto?: boolean; weeks: number; room: number }; /** what he is being taught, and what he could be taught. Your own men only. */ teach?: { now?: { trait: Trait; weeks: number }; options: { trait: Trait; weeks: number; hope: Hope }[]; closed?: string }; /** only of your own men, once you know them */ attributes?: Attributes; traits: Trait[]; /** his other foot, 1 to 5 */ weak?: number; best?: number; worst?: number; /** for everybody else: what your two men think, and whether your scout knows his habits */ staff?: StaffView; habits: boolean; helps?: Reason; hurts?: Reason; reasons: Reason[]; /** what he did in the Open Cup this season. The league does not count it. */ cup?: { apps: number; goals: number; assists: number }; /** and in the Continental Cup */ euro?: { apps: number; goals: number; assists: number }; needs: { main?: string; second?: string; seen: number }; partner?: { name: string; bond: number }; levels: { round: number; ovr: number }[]; /** his seasons that are over, the latest first */ career: CareerLine[]; money: Price; /** none: he has no club, or `abroad` says where he plays */ club?: number; abroad?: string; /** on loan from this club */ loan?: number; /** his role in your team, or the one he would get, and the men around him */ job?: { role: RoleId; position: Position; plays: boolean; men: { id: number; name: string; position: Position; style?: Playstyle; role: RoleId }[] } }
/** What a player costs. Nobody sees what another club's men earn. */
export interface Price { /** what he is worth, for your own men and those of your brothers. Otherwise what his club asks. */ price: number; asked: boolean; /** what he would want in a month */ wants: number; /** what he earns: only your own men */ wage?: number; /** the price of his release clause: everybody can see it */ clause?: number; /** always a 30 June. Empty when he has no club. */ ends: string; /** what makes him dear or cheap */ why: string[] }
/** A line in the list of all players */
export interface MarketRow extends Pick<PlayerRow, 'id' | 'name' | 'position' | 'others' | 'age' | 'nationality' | 'ovr' | 'guess' | 'view' | 'status' | 'out' | 'apps' | 'goals' | 'rating' | 'style'>, Pick<Price, 'price' | 'asked' | 'wants' | 'ends'> { /** this manager's scout has had at least one direct look at him */ scouted: boolean; /** none: he has no club, or `abroad` says where he plays */ club?: number; abroad?: string; /** on loan from this club */ loan?: number; /** available to loan now, according to the club */ lends?: boolean; /** his manager explicitly put him on the transfer list */ listed?: boolean; /** his manager explicitly put him on the loan list */ loanListed?: boolean; /** this player would join this manager now */ interested?: boolean; /** both the player and his club currently allow a loan */ loanInterested?: boolean }
/** Your club's books: nobody else is sent them */
/** `price`: the club has named its price. `no`: a bad offer. `wage`: the club agreed, and he did not. */
export interface LoanBuy { kind: 'option' | 'obligation'; fee: number; /** percentage of the asking price when the offer was made */ percent?: number }
export interface OfferView { /** the manager whose man he is */ brother?: string; /** it pays his release clause */ pays?: boolean; id: number; player: number; name: string; club?: number; made: string; fee: number; wage: number; ends: string; clause?: number; /** he comes when his contract ends */ summer?: boolean; /** on loan, with this share of his wage */ loan?: number; /** buy option or obligation attached to a loan */ buy?: LoanBuy; give?: { id: number; name: string }[]; /** what the club pays */ gets?: number; also?: { id: number; name: string }; state: 'open' | 'done' | 'price' | 'no' | 'wage' | 'back' | 'summer' | 'asked' | 'lost' | 'gone'; text?: string; answered?: string; look?: Look; position?: Position }
/** A finished move. `from`: none when he had no club, or came from abroad: then there is a fee. */
export interface DoneView { id: number; date: string; player: number; name: string; from?: number; to: number; fee: number }
/** Everything on the offer form */
export interface DealForm { /** what he would have on 1 June without this offer, and the months until then */ june?: { low: number; high: number; months: number }; /** the highest fee, with what the bank lends, and what has to be owed for steps 2, 3 and 4 */ bank: { spend: number; from: number[]; step: 0 | 1 | 2 | 3 | 4 };
  /** he fears he would not play, and a promise helps. `barred`: you broke one this season */ place?: { made: boolean; barred?: boolean }; view?: Judged; id: number; name: string; position: Position; club?: number; /** he plays in this country, at a club that is no part of the game */ abroad?: string; /** what his club asks, and the least he comes for in a month */ asks: number; /** he plays for this manager. `worth`: what he is worth, whatever is asked. */ brother?: string; worth?: number; /** with this fee nobody can say no */ pays?: number; wants: number; comes: boolean; against: string[]; /** 0: he would start, 1: second choice, 2: further back */ staff: StaffView;
  /** the price of a release clause, whether he asks for one, and what he wants then */ clauseAt: number; asksClause: boolean; wantsWith: number; /** his contract ends in summer: what is left then. `only`: he can't be bought now. */ summer?: { wages: number; squad: number; ends: string[]; only: boolean };
  /** borrowing him, and who could go or come in the same deal */ loan?: { closed?: string; ends: string; terms: { share: number; fee: number; wage: number }[] }; swap?: { mine: SwapMan[]; also: SwapMan[] };
  /** what could go wrong */ risk?: string; promise: string; /** the days his contract can end on */ ends: string[]; /** what you have left for a fee and for wages, and your men, without this offer */ money: number; wages: number; squad: number; most: number;
  /** why no offer can be made now */ closed?: string; open?: OfferView; last?: OfferView;
}
export interface TipView extends Pick<PlayerRow, 'id' | 'name' | 'position' | 'age' | 'view' | 'look'> { club?: number; abroad?: string; price: number; wants: number; why: string }
/** Somebody in an exchange. `value`: what the club gives for him, or asks. `not`: why it does not take him. `frees`: what your man earns, in a month. */
export interface SwapMan { id: number; name: string; position: Position; ovr?: number; guess?: true; view: Judged; value?: number; wants?: number; frees?: number; not?: string }
/** Somebody on loan. `mine`: yours, playing elsewhere. `pays`: your part of his wage. `apps` of `of` matches since it began. */
export interface LoanView { id: number; name: string; look: Look; position: Position; age: number; ovr?: number; guess?: true; view: Judged; mine: boolean; club: number; since: string; until: string; pays: number; apps: number; of: number; goals: number; rating: number; buy?: LoanBuy; /** you can call him back now */ back: boolean }
/** Another club's offer for one of your men */
export interface BidView { id: number; player: number; name: string; club: number; made: string; /** the last day it stands */ until: string; kind: 'list' | 'ask' | 'clause' | 'free' | 'loan'; share?: number; fee: number; buy?: LoanBuy; state: 'open' | 'named' | 'done' | 'no' | 'gone' | 'stays'; named?: number; text?: string; answered?: string; /** he would like to go there */ hoped: boolean; look?: Look; position?: Position; worth?: number; /** from this manager */ brother?: string; /** what else is in it: men you get, a second one you give, and money you pay */ give?: DealMan[]; also?: DealMan; gets?: number; /** why you can't say yes */ cannot?: string }
export interface DealMan { id: number; name: string; position?: Position; view?: Judged; worth?: number }
/** One of your men: his contract, a new one, and his sale */
export interface KeepForm {
  id: number; name: string; position: Position; wage: number; ends: string; clause?: number; last: boolean; worth: number;
  /** what he wants in a month with a release clause and without, and whether he asks for one */ wantsWith: number; wantsWithout: number; asksClause: boolean; clauseAt: number; /** you turned a bigger club down for him */ grudge: boolean; /** how often he still says no before he stops talking */ tries: number; options: string[]; /** why there are no talks now */ closed?: string;
  /** what he can earn within your wage budget. More is allowed, but then nobody can be signed. */ room: number; listed?: number; /** why he can't be sold */ sale?: string; /** on the loan list, and why he can't be */ lending: boolean; noLending?: string; window: boolean; release: { cost: number; closed?: string }; offer?: BidView;
}
export interface DealsView { /** what his scouts look for */ task: { pos?: Position; age?: number; profile?: number; where?: 'home' | 'abroad' }; /** his own, for that task */ profiles: { id: number; name: string }[]; loans: LoanView[]; lending: { id: number; name: string }[]; bids: BidView[]; listed: { id: number; name: string; price: number; worth: number }[]; window?: { name: string; to: string; days: number }; next: { name: string; from: string }; /** false when the league was handed over */ buys: boolean; /** the rules against one-sided deals between brothers are on */ protects: boolean; /** the latest moves of all managers' clubs */ done?: DoneView[]; /** the days stop when the window opens, on Mondays and on its last day */ stops: boolean; offers: OfferView[]; tips: TipView[]; scouted?: string }
/** One month in his books */
export interface MonthView { month: string; tickets: number; /** the equal share */ tv: number; tvPlace: number; tvLive: number; shirts: number; sponsors: number; prize: number; wages: number; /** what your staff earned, and pay-offs */ staff: number; ground: number; /** on what he owes */ interest: number; /** its upkeep */ academy: number; /** stands and the academy */ building: number; bought: number; sold: number; /** what stayed in the staff budget. Below 0: what came out of it. */ aside: number; /** what he had at its end. Months from before the game kept it have none. */ balance?: number }
/** His sponsor deals. `year`: what the three pay now. `ground`: the old name. `unsigned`: the share of the safe offer his partner pays if he signs nothing. */
export interface SponsorsView { /** the ticket price. `levels`: what each would mean in a season like this one. `locked`: the season has begun. */ price: { now: TicketPrice; locked: boolean; levels: { level: TicketPrice; tickets: number; shirts: number; full: number }[] }; slots: { slot: Slot; now: SponsorDeal; offers?: SponsorDeal[]; next?: SponsorDeal }[]; ground: string; year: number; unsigned: number }
/** The look ahead to 1 June. `before`: without the prize. `june`: with the prize of the place he is expected to take, `low` and `high` from `places` worst to best. */
export interface AheadView { past: { month: string; money: number }[]; next: { month: string; money: number }[]; today: number; before: number; june: number; low: number; high: number; places: [number, number]; /** still to come until then */ come: { tickets: number; tv: number; shirts: number; sponsors: number; wages: number; staff: number; ground: number; academy: number; interest: number }; prize: [number, number]; /** wages against income, of a season */ share: number }
/** `from`: what has to be owed for steps 2, 3 and 4. `interest`: a month. `points`: taken this season. `spend`: what sales leave for buying. */
export interface DebtView { owed: number; step: 0 | 1 | 2 | 3 | 4; from: number[]; interest: number; points: number; warned?: true; spend?: number }
/** What he can build, and what is being built. `brings`: a year, in the middle of the table. */
/** A boy of your youth squad. `could` and `second`: what two of your staff think he can become, lowest and highest, in bars. `will`: what happens in July if you say nothing. */
export interface YouthBoy { focus: Focus; /** what he could be turned into */ positions: Position[]; mentor?: number; mentors: { id: number; name: string; position: Position }[]; /** he is lent, or could be, to this club */ loan?: { club: string; plays: boolean }; wants?: { club: string; plays: boolean }; /** he came from far and has not settled */ homesick?: true; id: number; name: string; age: number; position: Position; look: Look; /** the Head of Youth's opinion */ could: [number, number]; /** the youth coach's */ second: [number, number]; pro: boolean; /** came this July */ fresh: boolean; sign: boolean; up: boolean; due?: 'sign' | 'place'; will?: 'sign' | 'up' | 'release' }
export interface YouthView { where: LookIn; kind: BoyKind; /** a year, for looking there */ costs: Record<LookIn, number>; boys: YouthBoy[]; cap: number; /** a year, for a boy with a contract */ wage: number; head?: string; coach?: string; level: number; top: number; incoming: { id: string; player: number; name: string; age: number; from: string; promise?: 'team' | 'contract' }[]; targets: { seat: number; club: number; clubName: string; id: number; name: string; age: number; position: Position; could: [number, number] }[] }
export interface WorksView { academy: { level: number; top: number; upkeep: number; /** and one level higher */ next: number; cost: number; closed?: string }; ground: string; capacity: number; /** closed now */ shut: number; stands: { side: 'N' | 'E' | 'S' | 'W'; name: string; level: number; seats: number; cost: number; brings: number; closed?: string }[]; /** free to spend today */ money: number; now: { what: 'N' | 'E' | 'S' | 'W' | 'academy'; began: string; ends: string; seats?: number }[]; /** how long a stand and the academy take */ months: [number, number] }
export interface MoneyView { /** actual cash available outside the transfer budget */ bank: number; /** annual staff allocation and the amount still available */ staff: { budget: number; left: number; committed: number; scouting: number; scoutingCommitted: number }; /** cash held for an academy project */ academyReserve: number; debt: DebtView; /** set aside for open offers */ aside: { money: number; wages: number }; /** for transfers */ money: number; /** what all your men may earn together in a month, and what they earn */ wages: number; bill: number; men: (Pick<PlayerRow, 'id' | 'name' | 'position' | 'age' | 'guess' | 'look'> & { ovr: number; wage: number; wants: number; ends: string; worth: number; /** his contract ends next summer */ last: boolean; clause?: number; /** on the transfer list at this price */ listed?: number; /** he has agreed to join this club in summer */ next?: number; /** on loan from this club */ loan?: number })[] }
export interface CareerLine { /** the season began in this year */ year: number; club: number; division: Where; ovr?: number; apps: number; goals: number; assists: number; rating: number }
/** `champion`, `cup` and `euro` are medals: everybody who played for the winners has one */
export type AwardId = 'ballon' | 'young' | 'glove' | 'boot' | 'maker' | 'manager' | 'team' | 'champion' | 'cup' | 'euro';
/** One name on the list of a season. `place`: 1 to 3, in the team 1 to 11 from the goalkeeper on. `name`: of the player, or of the manager. The numbers are those of league and cups. */
export interface AwardRow { year: number; award: AwardId; place: number; club: number; name: string; player?: number; position?: Position; matches?: number; rating?: number; goals?: number; assists?: number; /** a goalkeeper's matches without a goal against */ clean?: number; /** where a manager's club finished */ finished?: number }
/** The final tables of a season */
export interface PastSeason { year: number; tables: [Omit<TableLine, 'ovr' | 'form'>[], Omit<TableLine, 'ovr' | 'form'>[]]; /** who scored most, by division */ scorers?: { id: number; name: string; club: number; goals: number }[]; /** the final of the Open Cup */ cup?: TieEnd & { home: number; away: number; score: [number, number] }; /** and of the Continental Cup */ euro?: TieEnd & { home: number; away: number; score: [number, number] } }
/** The season is over: who won it, and what it brings him */
export interface EndView { /** the winners, once the last final is over */ awards?: AwardRow[]; /** who won the Open Cup, if the final is over */ cup?: number; /** and the Continental Cup */ euro?: number; /** who plays in it next season */ abroad?: [number, number]; champions: number; points: number; /** and by how many they won it */ ahead: number; /** he lifts the trophy */ captain?: { id: number; name: string; look: Look; age: number; number: number; keeper: boolean }; /** the best of the lower group */ rest: number; scorer?: Scorer; /** his prize money, paid on 1 June */ prize: number; paid: boolean; /** he is in the bottom two: a share of his budget goes, and one of these men, the most valuable first */ stake?: { cut: number; men: (SummerMan & { worth: number })[]; chosen?: number; owner: NonNullable<MailView['face']> }; /** and that is done */ sold?: { name: string; club: number; fee: number; cut: number } }
export interface SummerMan { id: number; name: string; age: number; position: Position; look: Look; ovr: number; guess?: true; /** before the summer */ was?: number }
/** What happened between two seasons, for one manager */
export interface SummerView { /** the new season begins in this year */ year: number; place: number; division: 1 | 2; now: 1 | 2; champions: [number, number]; /** the best of the lower group */ rest?: number; /** he was in the bottom two: what that took from his budget, and who had to go */ cut?: number; sold?: { player: number; name: string; club: number; fee: number }; up: number[]; down: number[]; left: SummerMan[]; came: SummerMan[]; /** his men who went elsewhere, with their new club if they have one, and men who came for free */ went?: (SummerMan & { club?: number })[]; joined?: SummerMan[]; /** those who changed most, the biggest step first */ better: SummerMan[]; worse: SummerMan[]; /** new money on 1 June, and contracts that went on for a year. Summers from before there was money have none. */ money?: { got: number; has: number; wages: number; bill: number }; renewed?: (SummerMan & { wage: [number, number] })[] }
export interface MailView { /** the day it came */ date?: string; id: number; round: number; sender: string; subject: string; body: string; link?: string; read: boolean; face?: { look: Look; g: 'm' | 'f'; age: number } }
export interface OpponentReport { club: number; ovr: number; place: number; style: PresetId; shape: string; notes: string[]; danger?: { id: number; name: string; look: Look; age: number; goals: number; apps: number } }
/** What went on without him */
export interface Missed { from: number; to: number; results: FixtureView[]; /** none before the first matchday */ was?: number; place: number; points: number; out: { id: number; name: string; ovr: number; guess?: true; look: Look; age: number; matches: number; why: string }[]; unread: number }
/** An evening, or what was played of it. Everybody gets the same. */
export interface Recap { title: string; from: number; to: number; people: { id: number; name: string; look: Look; g: 'm' | 'f'; club: number; was?: number; place: number; points: number; results: FixtureView[] }[]; /** seasons that ended on this evening, and where everybody finished */ ended?: { year: number; places: { id: number; place: number; division: 1 | 2; now: 1 | 2 }[] }[]; /** games between brothers */ meetings: FixtureView[]; clubs: ClubView[]; /** the league goes on at his computer */ handed?: string }
/** One day's weather. `deg` at midday, `wind` in metres a second. */
export interface Weather { sky: 'sun' | 'cloud' | 'rain' | 'storm' | 'snow' | 'fog'; deg: number; wind: number }
/** The weather of a match, with what the days before have left on the ground, 0 to 1 */
export interface MatchWeather extends Weather { wet: number; mud: number; lying: number; /** where the wind blows in the first half, in radians. The teams change ends, so it turns after it. */ blows?: number }
export interface SimRules { /** men on the transfer list can still be sold, at his price */ listed: boolean; /** other offers for his men */ offers: 'no' | 'limits' | 'hold'; /** the staff may buy within his limits */ buy: boolean }
export const STOPS = ['offer', 'answer', 'question', 'injury', 'window', 'final', 'match'] as const;
/** What can bring him back early from a holiday */
export const HOLIDAY = ['bigoffer', 'longinjury', 'final'] as const;
export type StopKind = (typeof STOPS)[number] | (typeof HOLIDAY)[number];
/** Why it stopped before the day he chose. `link`: where to see it, as in a message. `more`: how many other things there are. */
export interface SimWhy { text: string; link: string; more: number }
export interface SimStep { why?: SimWhy; days: DayView[]; done: boolean; /** a new season began, and it stopped there */ turned?: true }
export interface BackPlace { place: number; points: number; played: number }
/** What happened while he was on holiday */
export interface BackReport { since: string; until: string; then: BackPlace; now: BackPlace; /** where the season ended, if it did */ ended?: BackPlace; money: { then: number; now: number }; results: FixtureView[]; hurt: { id: number; name: string; matches: number; still: boolean }[]; came: { id: number; name: string; fee?: number }[]; went: { id: number; name: string; fee?: number }[]; did: { date: string; name: string; text: string }[]; unread: MailView[] }
export interface DayView { date: string; weather: Weather; /** your match that day */ match?: FixtureView; /** in the calendar: how many other matches there are that day, and the ones you marked to watch */ games?: number; marked?: FixtureView[]; /** the hour reached, in minutes, when time went by */ clock?: number; /** results that came in at that hour */ results?: FixtureView[] }
export interface Home { /** tells one league and manager from another */ key: string; /** money at real Premier League size */ real?: true; /** his own people */ staff?: Record<'coach' | 'physio' | 'scout' | 'attack' | 'defence' | 'keepers', { name: string; face: NonNullable<MailView['face']> }>; /** those who want something from him, or are wanted elsewhere */ wants?: StaffAskView[]; /** what his staff want to know, and what they did in the last days */ ideas?: (IdeaView & { face: NonNullable<MailView['face']> })[]; did?: DidView[]; /** who picks the eleven and rests men, and whether the assistant sees today that somebody else should play */ hands?: { eleven: Hand; rest: Hand; sees: boolean; renew: Hand; buy: Hand; /** offers the scout made himself */ his: number[]; /** by offer: what the assistant would say, where he prepares it */ bids?: Record<number, { yes: boolean; why: string }> }; /** he could play one match early, and whether the physio would rather wait */ early?: { player: number; name: string; what: string; waits: boolean }; /** offers that are answered next morning */ waiting: number; /** the next round of deadline day */ hour?: string; /** other clubs' offers that wait for an answer */ bids?: number; /** whether a transfer window is open. None where nobody can buy yet. */ window?: boolean; /** today, with its weather, and the next seven days as forecast */ today: DayView; week: DayView[]; /** what the pitch will do in your next match, by the forecast. Empty when it does nothing, or is more than a week away */ pitch: string[]; /** this copy was handed to him: nothing can be changed */ handed?: string; missed?: Missed; save: string; date: string; /** the hour, in minutes */ clock: number; /** it is time for your match, or for the one in `watch` */ kickoff: boolean; /** a match you marked, which comes before your own next one */ watch?: FixtureView; /** matches being played now, when you play together */ matches: MatchNow[]; round: number; rounds: number; manager: { name: string; look: Look; g: 'm' | 'f'; club: number }; next?: FixtureView; opponent?: OpponentReport; problems: string[]; table: TableLine[]; last?: MatchReport; /** what is written and said about it, for the two days after it */ paper?: PaperView; inbox: MailView[]; form: ('W' | 'D' | 'L')[]; squad: { fit: number; tired: number; out: number; ovr: number }; over: boolean; live: boolean; /** the season began in this year */ year: number; /** what the summer brought, until he has seen it */ summer?: SummerView; /** a holiday he has not read about yet */ back?: true; /** the season is over: the day the next one is there */ turns?: string; end?: EndView }
export interface TonightView { overall: number; usual: number; units: Record<Unit, number>; style: number; /** without the ball, and with it */ settled: [number, number]; players: { player: number; /** a new man you don't know yet: his levels are what your staff think */ guess?: true; level: number; /** without the ball, with it, and in the base formation */ levels: [number, number, number]; usual: number; fit: number; energy: number; hurts?: Reason; helps?: Reason }[]; problems: string[]; /** who could do each attacking idea, best first, and how much better than the team's average he is at it */ ideas: Record<IdeaId, { slot: number; suits: number }[]> }
/** One of his three plans, as a button shows it */
export interface PlanLabel { key: PlanLetter; name: string; /** the formation in words. None: it is empty. */ shape?: string }
export interface TeamView { /** which plan this is, and the one that starts the match */ plan: PlanLetter; starts: PlanLetter; plans: PlanLabel[]; rules: Rule[]; /** the plan was empty: this is the one that starts */ copy?: boolean; /** what had to be changed because men are gone */ changes?: string[]; sheet: Sheet; tonight: TonightView; presets: string[] }
export interface ReportPlayer { id: number; name: string; slot: string; rating: number; goals: number; assists: number; energy: number; minutes: number; /** against an ordinary day, in points */ shown?: number; hurts?: Reason; helps?: Reason; yellow?: boolean; red?: boolean; injured?: boolean }
/** The player of the match, and up to two things he did: [2, 'goals'] */
export interface Best { id: number; side: 0 | 1; rating: number; did: [number, string][] }
/** What a screen needs for the ending. It is only sent when the result has been saved. */
export interface Ending { /** which match he was looking at */ home: number; best: Best; /** the league is won: by the team on this side of the match, with everybody at the club. `trophy`: it was the last matchday, so the trophy is handed over. */ title?: { side: 0 | 1; trophy: boolean; squad: (LivePlayer & { keeper?: true })[] } }
/** The champions' bus, once the season is over: a club with a manager of this league */
export interface ParadeView { year: number; club: number; players: (LivePlayer & { keeper?: true; captain?: true })[]; manager: { id: number; name: string; look: Look; g?: 'm' | 'f'; coach?: number } }
/** Awards night: the season's names, and how each of them looks. `people`: by `p` and the player's number, or `m` and the club's for a manager. */
/** Something that happens to one man and is shown once: he joins a manager's club, or stops playing there. */
export interface SmallMoment { kind: 'signing' | 'farewell'; club: number; id: number; name: string; number: number; age: number; look: Look; keeper: boolean; /** farewell: some who stay, to carry him off */ mates?: { id: number; name: string; number: number; age: number; look: Look }[] }
export interface GalaView { year: number; rows: AwardRow[]; people: Record<string, { id: number; look: Look; g?: 'm' | 'f'; age: number }> }
/** Only for the manager himself: the chance came from his plan, or from a price he chose to pay */
export interface Mark { text: string; good: boolean }
/** One idea or setting of his in this match. `past`: his latest matches with it, which the verdict is about. */
export interface WorkingRow extends PlanRow { name: string; past: { matches: number; tries: number }; verdict: Verdict }
/** one idea or setting over a season */
export interface IdeaRecord extends Omit<PlanRow, 'list' | 'plan'> { name: string; matches: number; verdict: Verdict }
/** "Is it working?" Only ever sent to the manager whose plan it is. `chances`: his and theirs, in goals' worth. */
export interface WorkingView { rows: WorkingRow[]; /** what his plans are called, when he used more than one */ names?: Partial<Record<PlanLetter, string>>; tip?: string; done: { tries: number; came: number }; chances: [number, number] }
export interface ChanceView { /** in his own report only */ mine?: Mark; minute: number; side: 0 | 1; name: string; result: ShotResult; move: Move }
export interface MatchReport extends TieEnd { /** the club whose ground it was, if it was not the home club's */ ground?: number; round: number; date: string; /** kick-off. Reports from before there were any have none. */ time?: string; home: number; away: number; score: [number, number]; goals: { minute: number; side: 0 | 1; text: string }[]; stats: [TeamStats, TeamStats]; events: { minute: number; text: string; side: 0 | 1 }[]; players: ReportPlayer[]; changes: { minute: number; what: string }[]; attendance: number; notes: string[]; /** every shot of both teams. Reports from before 24 December 2026 have none. */ chances?: ChanceView[]; /** how his plan did. Reports from before there was such a thing have none. */ working?: WorkingView; /** the team as he sent it out, the men who could not play, and what was counted. `away`: his assistant picked it. Reports from before 28 December 2026 have none. */ kick?: { sheet: Sheet; out: number[]; away?: true; /** the eleven his assistant left him with afterwards, when somebody had to be replaced */ mended?: number[]; counts: Counts } }
/** The world after his match. `says`: the other manager, never when one of you runs that club. */
export interface PaperView { round: number; headline: string; text: string; fans: string; says?: string }
/** One of his matches, with what is needed to put it beside another. `ideas`: how often each was tried, and came off. */
export interface PastView extends TieEnd, Pick<MatchReport, 'round' | 'date' | 'home' | 'away' | 'score' | 'stats' | 'kick'> { players: Pick<ReportPlayer, 'id' | 'name' | 'slot' | 'rating' | 'goals' | 'assists'>[]; ideas: { key: string; tries: number; came: number }[] }
export interface Scorer { id: number; name: string; club: number; goals: number; apps: number; rating: number }

/* ---- the live match ---- */
/** His numbers are the season's before this match */
export interface LivePlayer { id: number; name: string; number: number; look: Look; age: number; apps: number; goals: number; assists: number; style?: Playstyle }
/** Something that happened, once the clock has reached it, with what a graphic about it needs. `player` scored, had the chance, came on, was booked or is hurt. `second` set it up, went off, or was fouled. */
/** How a chance came about. Everybody in the ground could see it. */
export type Move = Pick<Chance, 'kind' | 'from' | 'q' | 'path' | 'how'>;
export interface LiveEvent { minute: number; side: 0 | 1; kind: string; text: string; big: boolean; player?: number; second?: number; /** for a goal: the score with it, how many he has now, metres from goal, how good the chance was, and what kind of shot */ score?: [number, number]; nth?: number; metres?: number; chance?: number; how?: 'header' | 'penalty' | 'free kick'; /** for every shot: how it came about */ move?: Move; /** in his own match only */ mine?: Mark; /** a red card for a second yellow */ again?: boolean; /** what a card was for */ why?: Why }
/** What a line-up card says about a team besides its men. Only what everybody can see on the pitch a moment later: never its style or instructions. */
export interface LineCard { /** how they line up for the kick-off */ base: string; /** player id */ captain: number; place: number; division: Where; form: ('W' | 'D' | 'L')[]; manager?: { id: number; name: string; look: Look; g: 'm' | 'f'; /** the head coach of another club: his age */ coach?: number } }
export interface LiveStart { /** only a final: everybody at each of the two clubs, for the stage when the cup is lifted */ squads?: [(LivePlayer & { keeper?: true })[], (LivePlayer & { keeper?: true })[]]; /** the club whose ground it is, when it is not the first one's: the final of the cup */ ground?: number; /** none on the try-out pages */ cards?: [LineCard, LineCard]; /** two brothers meet: their games so far this season */ met?: { round: number; home: number; score: [number, number] }[]; /** the club that wears the Crown, if it plays */ crown?: number; round: number; home: number; away: number; side: 0 | 1; kits: [Kit, Kit]; keepers: [Kit, Kit]; players: [LivePlayer[], LivePlayer[]]; bench: [LivePlayer[], LivePlayer[]]; attendance: number; date: string; /** kick-off, like 17:30 */ time: string; /** none on the try-out pages: a dry, sunny day */ /** what the weather does on the pitch, in words */ pitch?: string[]; weather?: MatchWeather; others: { division: Where; home: number; away: number; date: string; time: string }[]; /** seen from the stands */ watching?: boolean; /** another match, looked at while his own stands still: the home club of his own */ aside?: number; /** what he may do: everything as a manager who plays, only the clock when nobody does, or nothing */ may: 'all' | 'clock' | 'nothing'; /** on one clock with others, and goals are shown again beside the match */ beside: boolean }
/** A match that is being played, for whoever is not in it. `watching`: who looks at it from the stands. */
export interface MatchNow { home: number; away: number; division: Where; score: [number, number]; minute: number; over: boolean; /** the teams are coming out */ soon?: boolean; managers: number[]; watching: number[] }
/** Another match as it stands now. No score: it has not begun. */
export interface OtherNow extends TieEnd { score?: [number, number]; /** played so far. 90 and `over` when it is finished. */ minute: number; over: boolean; /** it can be watched now */ open?: boolean; /** its latest goal */ last?: { minute: number; side: 0 | 1; name: string } }
export type Phase = /** the teams come out, and the clock has not started */ 'walk-out' | 'play' | 'timeout' | 'half-time' | 'full time';
/** How a goal is celebrated: not at all, three fingers for three goals, everybody on top of him, his hand on the badge, an aeroplane, or his own way */
export type Cheer = 'none' | 'three' | 'pile' | 'badge' | 'plane' | 'own';
/** `off`: what his own hand has taken out of the call. `rules`: how many may still come. */
export interface LivePlans { on: PlanLetter; list: PlanLabel[]; call?: CallId; off: Held[]; rules: number }
export interface LiveNow { /** whose ground: which match this is about */ home: number; /** playing alone, he has stopped the match */ paused?: true; phase: Phase; /** seconds left of a timeout, half-time or the walk-out */ left: number; /** seconds since the teams began to come out */ walk?: number; minute: number; /** current estimate of added minutes */ added: number; /** the time of day at the ground, in minutes since midnight */ clock: number; /** 3 and 4 are extra time, 5 is the shoot-out. In a break it is the part that has just ended. */ half: 1 | 2 | 3 | 4 | 5; /** the teams have changed ends: what the server knows as left is right on the screen */ turned?: boolean; /** what comes after this break, when it is not the second half */ after?: 'extra' | 'extra 2' | 'pens'; /** the shoot-out, up to what the clock has reached */ pens?: PensNow; score: [number, number]; /** the match jumps to its next passage */ skips?: boolean; moment: boolean; /** the man with the chance in a key moment, once he has struck it */ chance?: number; /** a goal is being shown again: from which side (0 or 1), who scored and when */ replay?: { angle: number; scorer: number; side: 0 | 1; minute: number }; /** a goal is being celebrated */ cheer?: { scorer: number; side: 0 | 1; how: Cheer }; speed: 1 | 2 | 4; timeouts: number; events: LiveEvent[]; stats: [TeamStats, TeamStats]; /** the 22 on the pitch: player id, energy (only your own men, 0 for the others), cards, match rating */ on: { id: number; energy: number; yellow: boolean; off: boolean; hurt: boolean; rating: number; goals: number }[]; subs: [number, number]; /** who wears the captain's band, by player id. Some try-out pages do not say. */ captains?: [number, number]; /** a change on its way in, then how far it has settled, 0 to 1 */ change?: { waiting: boolean; settled: number; what: string }; others: OtherNow[]; /** your own, never your opponent's. None for a spectator. */ sheet?: Sheet; /** his plans and the quick call that is on: as secret as the sheet */ plans?: LivePlans; /** whether the assistant makes substitutions automatically for your side */ autoSub?: boolean; /** playing together */ shared?: SharedNow }
/** The other managers during a match. `assistant`: he is away, or gone for more than a minute. */
/** A shoot-out: who has taken one, in order, who is on his way to the spot, and for a manager his own order before it begins */
export interface PensNow { score: [number, number]; kicks: { side: 0 | 1; player: number; how: 'goal' | 'save' | 'post' | 'wide' }[]; next?: { side: 0 | 1; player: number }; over?: true }
export interface SharedNow { /** the managers of the match you are looking at */ here: number[]; people: { id: number; name: string; club: number; state: 'here' | 'lost' | 'assistant'; ready: boolean }[]; /** your match has reached the break or the end, another one has not */ waiting: boolean; /** whose timeout it is */ caller?: number; vote?: { what: 2 | 4 | 'skip'; by: number; yes: number[]; left: number }; /** what somebody just did */ said?: string; /** a goal in a brother's match */ flash?: string; matches: { home: number; away: number; score: [number, number]; minute: number; phase: Phase; managers: number[]; /** the penalties, once there are any */ pens?: [number, number] }[] }
/** Each frame: 47 positions in centimetres, match second x 4, who has the ball, 11 pairs of poses */
export const FRAME = { size: 95, /** who looks over his shoulder in this step: two bits for each man, eight men to a number. 1: to his one side of the ball, 2: to the other. With the ball at his feet he lifts his head instead. */ glance: 92, /** how well he strikes it (1 poor, 2 ordinary, 3 clean, 0 not said), plus four times the same for the first touch of who has the ball from here on, plus sixteen times the same for a tackle, plus sixty-four times who makes it (his place in the frame plus one), plus 2048 times what who has the ball from here on does with a man at his back (see BACKS) */ clean: 91, /** a foul, from before it happens: who fouls plus one, who is fouled plus one, how (see FOULS), steps since he hits him (hundredths, below zero before that), and 1 when it is a bad one plus 2 when the other stays on his feet */ foul: 86, /** what the referee decides, for a second: which of CALLS, and which man was fouled plus one */ call: 84, /** The man on the ball touches it in this step to push it on: which of the four points of the step (1 to 4, the last is the end of it), below zero with his left foot. In between it rolls by itself. */ push: 83, /** the foot of the man who kicks: above zero the right, below zero the left, 0 for anything else. 1 is a kick like any other, 2 one bent with the inside of the foot, and a shot has the place of its STRIKES plus one */ foot: 82, /** a man who takes on an opponent: which man plus one, how (see TRICKS), how far he turns to get past him (hundredths of a radian, over the pitch from x to y), and steps since it was decided (hundredths, below zero before that) */ trick: 78, /** two numbers for the 3D players. How far this kick goes (tenths of a metre, below zero when it is a high one). Then for a keeper on his feet who meets a ball: how high (centimetres and one more, below zero when he cannot hold it). */ touch: 76, /** the man who celebrates plus one: the camera goes with him */ star: 75, /** a kick, header or throw: which man plus one, which way (hundredths of a radian), and steps since he began it (hundredths, see SWING) */ kick: 72, /** numbers before the frames: first frame, where the clock is, key moment, time, then for a replay where it is (below zero: none), its angle, and the frames of the strike and the goal. Then for extra pictures of a celebration, which come between two frames: how far they are (below zero: none), the frame they follow, and how many of them are at the end of this message. Last, how often the clock has jumped: nobody glides over that */ header: 12, /** a keeper's dive: which way and how high his gloves go (centimetres, below zero for the near post), how far he is (hundredths, see dive.ts), and which man he is plus one */ dive: 69, /** three points of the ball's way here, evenly spread since the step before */ path: 60 };
/** Something the crowd reacts to or the commentators talk about, sent the moment the picture gets there. The words about it come later, with the news. Everybody in the ground can see all of it.
 * Besides the kinds of an event: `strike` (he shoots), `cross`, `past` (he goes past `second`), `won` (a tackle), `clear`, `claim` (the keeper and a high ball), `sweep`, `alone` (only the keeper to beat), `foul` (`player` fouls `second`) and `dead` (a restart is given). `what`: which kind of it. */
export type Cue = Pick<LiveEvent, 'kind' | 'side'> & { big?: boolean; what?: string; /** how the chance came about */ from?: Move['kind'] } & Partial<Pick<LiveEvent, 'player' | 'second' | 'score' | 'nth' | 'metres' | 'how' | 'why' | 'again'>>;
/** the ways to shoot, in the order of the engine's STRIKES. The first two are 1 and 2 at `foot` in a frame, and so on. */
export const STRIKES = ['laces', 'curl', 'placed', 'driven', 'chip', 'poke', 'outside', 'first time', 'stretch', 'overhead'] as const satisfies readonly Strike[];
/** the ways to get past an opponent, in the order of the engine's MOVES, what only a gifted man does, a feint from standing, and turning round with the ball. Counted from one in a frame. */
/** with a man at his back: he keeps his body in between, turns away from him, or lets the ball run past them both */
export const BACKS = ['atback', 'backturn', 'through'] as const;
export const TRICKS = ['feint', 'push', 'cut', 'show', 'still', 'turnback'] as const;
/** How he fouls him, counted from one in a frame: he slides into his legs, trips him standing, holds him by the shirt, or runs or jumps into him. */
export const FOULS = ['slide', 'trip', 'hold', 'shove'] as const;
/** what the referee shows for a foul: a free kick, a penalty, play goes on, or back to the foul because nothing came of the advantage. Counted from one in a frame. */
export const CALLS = ['free', 'penalty', 'advantage', 'back'] as const;
/** The goal in metres, for the ball's path and for the screen */
export const GOAL = { half: 3.66, high: 2.44, /** depth of the net at the top and on the grass */ top: 0.95, foot: 1.95 };

/* ---- playing together ---- */
/** what a manager is doing before a matchday. `lost`: his connection went a moment ago. */
export type Standing = 'choosing' | 'ready' | 'lost' | 'away';
export interface LobbyPerson { state: Standing; id: number; name: string; look: Look; g: 'm' | 'f'; club?: number; /** the day a holiday ends */ awayUntil?: string; /** a screen of his is connected */ here: boolean; /** a club is kept for him, and he has not come yet */ kept: boolean; /** somebody else wants the same club */ clash: boolean }
export interface LobbyView { /** the seat of the host */ host: number; /** once it has started: which league and which copy, to notice an old one */ league?: { id: string; copy: number }; title: string; /** false while clubs are still being chosen */ started: boolean; people: LobbyPerson[]; note?: string; /** the matchday is being played now */ playing: boolean; /** time has stopped at a kick-off, and these are in the dressing room until their teams are in */ dressing?: { ids: number[]; in: number[] }; /** seconds until it starts, ready or not */ left?: number; /** the limit once the first is ready, in seconds. 0 is none. */ timer: number; /** what the host did last, or what just happened */ said?: string; /** for the host only */ code?: string; addresses?: string[] }
/** Where a browser stands: outside, let in with the code, or signed in as somebody */
export interface Place { host: boolean; stage: 'code' | 'name' | 'signed'; me?: number; lobby?: LobbyView; /** this page is from an older version of the game */ reload?: boolean }
export interface Newcomer { name: string; g: 'm' | 'f'; face: number; /** what he wears, a suit if he does not say */ wear?: Wear; pin: string; club: number }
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
  away: [{ on: boolean; /** begins a holiday instead of a one matchday Away */ until?: string; saved?: boolean; rules?: SimRules; early?: StopKind[] }, null];
  'join.code': [{ code: string }, Place];
  'join.new': [Newcomer, { place: Place; key: string }];
  'join.sign': [{ id: number; pin: string }, { place: Place; key: string }];
  'lobby.club': [{ club: number }, null];
  'lobby.clubs': [undefined, ClubView[]];
  'lobby.face': [{ g: 'm' | 'f'; face: number; wear?: Wear }, Look];
}
export type Asked = Commands & RoomCommands;

/* ---- what a screen can ask for ---- */
export interface Commands {
  saves: [undefined, SaveInfo[]];
  clubs: [{ seed: string }, ClubView[]];
  new: [{ name: string; manager: string; seed: string; club: number; g: 'm' | 'f'; face: number; wear?: Wear }, Home];
  open: [{ file: string }, Home];
  close: [undefined, null];
  home: [undefined, Home];
  world: [undefined, ClubView[]];
  squad: [{ club?: number } | undefined, PlayerRow[]];
  player: [{ id: number }, PlayerCard];
  /** none: he has not played since numbers are kept */ numbers: [{ id: number; year?: number; /** as if everybody had the same team */ team?: boolean; /** and the same opponents */ rivals?: boolean }, NumbersView | null];
  /** every player of both divisions, and what he costs */
  market: [undefined, MarketRow[]];
  shortlist: [undefined, MarketRow[]];
  /** everybody by his numbers, with your profiles, your analyst's drafts and the men your scout follows */
  recruit: [{ year?: number } | undefined, RecruitView];
  /** a new profile has no `id` */
  'profile.save': [{ id?: number; name: string; work: Work; parts: Part[] }, { id: number; all: SearchProfile[] }];
  'profile.delete': [{ id: number }, SearchProfile[]];
  /** the people who work for you */
  staff: [undefined, StaffPage];
  training: [undefined, TrainingPage];
  jobs: [undefined, JobsPage];
  /** hands one job over or takes it back, or all of them: to the staff, or as they were at the start */ 'jobs.set': [{ job: StaffDuty; to: Hand } | { all: boolean }, JobsPage];
  /** what they may do with his money. Only what is given changes. */ 'jobs.limits': [{ [J in MoneyJob]: { job: J; limits: Partial<MoneyLimits[J]> } }[MoneyJob], JobsPage];
  /** his answer to something his staff would like to do */ 'jobs.answer': [{ id: number; yes: boolean }, null];
  'training.focus': [{ job: StaffJob; /** none: the coach chooses again */ focus?: Focus }, TrainingPage];
  /** a coach gives one man more of his time, or no longer. Without `on`: the coach of `job` chooses himself again. */ 'training.special': [{ player?: number; job?: StaffJob; on?: boolean }, TrainingPage];
  /** he plays one match before he is ready */ early: [{ player: number }, null];
  /** an offer to somebody without a club, or, without `person`, a new contract for whoever has the post. Answered next morning. */ 'staff.offer': [{ person?: number; /** he works for this club */ from?: number; job: StaffJob; wage: number; years: number }, StaffPage];
  'staff.back': [{ job: StaffJob }, StaffPage];
  /** who has this post at the other clubs */ 'staff.others': [{ job: StaffJob }, OtherView[]];
  /** an answer to somebody who stands at the Continue button because of himself */ 'staff.answer': [{ id: string; say: string }, null];
  'staff.sack': [{ job: StaffJob }, { text: string }];
  /** the scout follows him from today, or no longer */
  follow: [{ player: number; on: boolean }, FollowView[]];
  'watchPlayer': [{ player: number; on: boolean }, number[]];
  userWatch: [undefined, FollowView[]];
  star: [{ player: number; on: boolean }, number[]];
  /** what the scout brings for his briefs. With `briefs` they are changed first. */
  brief: [{ briefs?: BriefAsk[] } | undefined, BriefView];
  /** looking back at your signings, your profiles and your two judges */ record: [undefined, RecordView];
  /** your budgets, and what your men earn */
  money: [undefined, MoneyView];
  /** nothing from 1 June until the new season */ ahead: [undefined, AheadView | null];
  sponsors: [undefined, SponsorsView | null];
  'sponsor.price': [{ level: TicketPrice }, SponsorsView | null];
  /** he takes the first, second or third offer for a deal */ 'sponsor.sign': [{ slot: Slot; pick: number }, SponsorsView | null];
  /** allocate and move funds between bank, transfers, player wages, staff, scouting and academy reserve */
  budget: [{ wages: number; staff?: number; scouting?: number; academyReserve?: number; topUp?: number; bank?: number; transfers?: number }, MoneyView];
  /** the academy and the ground */ works: [undefined, WorksView];
  /** your youth squad, and what you do with one of them */ youth: [undefined, YouthView];
  'youth.act': [{ player: number; what: 'sign' | 'up' | 'release' | 'loan' | 'back' }, YouthView];
  /** what one of them works on, where he plays, and who of the first team looks after him (null: nobody) */ 'youth.path': [{ player: number; focus?: Focus; position?: Position; mentor?: number | null }, YouthView];
  /** where the Head of Youth looks, and for what */ 'youth.look': [{ where?: LookIn; kind?: BoyKind }, YouthView];
  /** approach a brother's unsigned academy boy; answer or promise on the owner's screen */ 'youth.approach': [{ seat: number; player: number }, YouthView];
  'youth.answer': [{ id: string; choice: 'team' | 'contract' | 'sign' | 'decide' }, YouthView];
  build: [{ what: 'N' | 'E' | 'S' | 'W' | 'academy' }, WorksView];
  /** the offer form for a player, an offer, and one taken back before it is answered. Answers come next morning. */
  deal: [{ player: number; /** how he would see it if you promised him a place */ promise?: boolean }, DealForm];
  offer: [{ player: number; fee: number; wage: number; ends: string; clause?: boolean; summer?: boolean; /** he will start: see `PLEDGE` */ promise?: boolean; loan?: number; /** fixed purchase fee or percentage of asking price for a loan option/obligation */ buy?: { kind: 'option' | 'obligation'; fee?: number; percent?: number }; /** men in exchange. The fee can be negative then. */ give?: number[]; also?: number }, DealForm];
  lending: [{ player: number; on: boolean }, null];
  /** the coach teaches him a habit, or stops */ teach: [{ player: number; trait: Trait | null }, null];
  recall: [{ player: number }, { text: string }];
  'loan.buy': [{ player: number }, { text: string }];
  /** one of your men: his contract and his sale. `renew` is answered at once. A price of null takes him off the list. */
  keep: [{ player: number }, KeepForm];
  renew: [{ player: number; wage: number; ends: string; clause: boolean }, { signed: boolean; text: string }];
  list: [{ player: number; price: number | null }, null];
  release: [{ player: number }, { text: string }];
  bid: [{ id: number; /** it came from a brother */ brother?: boolean; answer: 'yes' | 'no' | number }, { text: string }];
  /** the host: no one-sided deals between brothers */
  protect: [{ on: boolean }, null];
  'offer.back': [{ id: number }, null];
  deals: [undefined, DealsView];
  /** whether the days stop for the transfer window */
  /** his own books, month by month */ books: [undefined, MonthView[]];
  /** what the market pays for */ fashion: [undefined, FashionView];
  /** the latest moves in the whole league */ news: [undefined, DoneView[]];
  scouts: [{ stops: boolean }, null];
  'scout.task': [{ pos?: Position; age?: number; profile?: number; where?: 'home' | 'abroad' }, null];
  table: [{ division: 1 | 2 }, { table: TableLine[]; scorers: Scorer[] }];
  cup: [undefined, CupView];
  euro: [undefined, CupView];
  fixtures: [{ /** one day */ date?: string; club?: number; round?: number; division?: Where }, FixtureView[]];
  report: [{ round: number }, MatchReport];
  team: [{ plan?: PlanLetter } | undefined, TeamView];
  /** the plan that starts the match from now on */
  'plan.start': [{ plan: PlanLetter }, TeamView];
  'plan.name': [{ plan: PlanLetter; name: string }, PlanLabel[]];
  'plan.rules': [{ rules: Rule[] }, Rule[]];
  /** what his ideas have done this season */
  'season.ideas': [undefined, IdeaRecord[]];
  /** his own matches of this season, for what came of his changes */
  'season.past': [undefined, PastView[]];
  'team.try': [{ sheet: Sheet }, { sheet: Sheet; tonight: TonightView }];
  /** what each of these would bring tonight, for "what if he played instead" */
  'team.tries': [{ sheets: Sheet[] }, TonightView[]];
  'team.save': [{ sheet: Sheet; plan?: PlanLetter }, TeamView];
  'team.auto': [{ style?: PresetId; keepPlan?: boolean; playersOnly?: boolean; sheet?: Sheet }, { sheet: Sheet; tonight: TonightView }];
  'preset.save': [{ name: string; sheet: Sheet }, string[]];
  'preset.load': [{ name: string }, { sheet: Sheet; tonight: TonightView; changes: string[] }];
  'preset.delete': [{ name: string }, string[]];
  /** a tactic file put onto the team on the board. Nothing is saved until he saves it. */
  /** everything he can see, as one text file for an AI. `team`: his own. `opponent`: and the next one. `league`: every club. */
  export: [{ scope: 'team' | 'opponent' | 'league' }, { file: string; text: string }];
  'tactic.load': [{ text: string; sheet: Sheet }, { sheet: Sheet; tonight: TonightView; name: string; changes: string[] }];
  read: [{ id: number }, null];
  /** he has looked at what he missed */
  seen: [undefined, Home];
  /** he has seen what the summer brought */
  'summer.seen': [undefined, Home];
  /** his club's kits of seasons gone by */
  wardrobe: [undefined, Wardrobe];
  /** `keep`: the same kits again next season */
  'club.dress': [{ kits: Kits; badge: Badge; keep: boolean }, Wardrobe];
  /** bottom two: whom he sells on 1 June */
  stake: [{ player: number }, null];
  /** every season that is over, the latest first */
  history: [undefined, PastSeason[]];
  awards: [undefined, AwardRow[]];
  /** the team with the cup, one photo for each final a screen has seen */
  'parade': [undefined, ParadeView | null];
  'gala': [undefined, GalaView | null];
  /** opens awards night on everybody's screen */
  'gala.open': [undefined, null];
  'cup.photos': [undefined, CupPhoto[]];
  'cup.photo': [{ round: number; image: string }, null];
  kickoff: [undefined, LiveStart];
  live: [undefined, LiveStart];
  quick: [undefined, MatchReport];
  /** moves time on, to the day of your next match or sooner. Gives every day that went by. */
  continue: [{ to?: string } | undefined, DayView[]];
  /** the page about his holiday, until he has seen it */
  back: [undefined, BackReport | null];
  'back.seen': [undefined, Home];
  /** playing alone: one day of simulating towards `to`. Ask again until it is done. */
  sim: [{ to: string; /** his saved team plays. Else the assistant picks. */ saved?: boolean; /** his own transfer rules. Else the staff buy and sell. */ rules?: SimRules; /** he is away, and gets a page about it when he is back */ holiday?: boolean; /** what ends it before the day is reached */ stops?: StopKind[] }, SimStep];
  /** marks a match between AI clubs, to watch it live when its time comes */
  mark: [{ round: number; home: number; on: boolean }, null];
  /** one month, `2026-11` */
  calendar: [{ month: string }, DayView[]];
  'live.plan': [{ sheet: Sheet }, null];
  /** a quick call on, or off again */
  'live.call': [{ call?: CallId }, null];
  /** another of his three plans */
  'live.use': [{ plan: PlanLetter }, null];
  'live.sub': [{ off: number; on: number }, null];
  'live.autoSub': [{ on: boolean }, null];
  'live.swap': [{ a: number; b: number }, null];
  /** how his plan does so far, in his own match */
  'live.working': [undefined, WorkingView];
  'live.timeout': [undefined, null];
  /** playing alone: the match stands still until he goes on */ 'live.pause': [{ on: boolean }, null];
  /** his screen shows the ground */ 'live.drawn': [undefined, null]; 'live.resume': [undefined, null];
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
