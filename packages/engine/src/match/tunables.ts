/** Every number used to balance matches. Change them here, then run `npm run calibrate`. */
export interface Tunables {
  /** how much a gap in skill matters, 0 to 1 */
  skillSpread: number;
  /** how much a gap in pace matters for running speed */
  speedSpread: number;
  homeBoost: number;
  /** how much of the goal attackers can see */
  openness: number;
  /** a header worth less than this is not put at goal: he nods it back into play. 0: every header he wins in front of goal is a shot */
  headPoor: number;
  /** how much less often a header from far out goes in (from 6 metres, in full from 9), 0 to 1 */
  farHead: number;
  /** seconds of the match clock that pass at every stoppage, beyond the few it takes anyway */
  lost: number;
  longShotReluctance: number;
  shotReluctance: number;
  /** higher means skill matters less in front of goal */
  finishingScale: number;
  keepingScale: number;
  onTarget: number;
  headerFactor: number;
  /** size of the error on a pass */
  passError: number;
  interception: number;
  /** chance of bringing a pass under control */
  control: number;
  tackleScale: number;
  /** What a point of tackling is worth when he goes in, and when somebody tries to get past him: how much likelier he is to win it, above or below an ordinary defender. The rest of `tackleScale` hardly shows it. */
  tackleSkill: number;
  /** How far the men at the back stay up when somebody runs behind them, without being told to play for offside: 0 they go with him, 1 they hold the line. */
  steady: number;
  /** Alone with the keeper: how much sooner he shoots, how much rarer he goes round him, and how much faster a beaten keeper is up again. 0 to 1 */
  finishes: number;
  /** How much better a shot from outside the box is than distance alone makes it, 0 to 1: it can go over and around the men in front of it. */
  farShots: number;
  /** 1: in front of their own goal one man blocks the ball, and a free opponent there is picked up before anybody else helps him. */
  marksFree: number;
  /** what it costs a man with a real chance to take another touch */
  noDelay: number;
  /** What a point of finishing is worth to a shot, above or below 70. From outside the box his long shots count instead, and for more. */
  finishSkill: number;
  foulRate: number;
  booking: number;
  /** how often a defender avoids a foul in his own box */
  boxCaution: number;
  blockCorner: number;
  saveCorner: number;
  /** how often a cross under pressure is blocked behind */
  crossCorner: number;
  /** how often a defender near his goal heads a high ball behind for a corner */
  headCorner: number;
  /** how often a tackle near a team's own goal line goes behind */
  tackleCorner: number;
  /** chance of a straight red for a foul */
  straightRed: number;
  /** how often a booked player still fouls, compared with before. Lower means more careful. */
  bookedCare: number;
  /** how often a passer notices a teammate is offside, before vision is added */
  seesOffside: number;
  /** players without the ball wait for the pass in line with the last defender */
  staysOnside: boolean;
  /** how much a clever runner stays onside: the better he reads the game, the closer to the line. 0.7 is the first tuned value. */
  offsideSkill: number;
  /** metres a runner may stray past the line beyond the usual. 0: no extra room. */
  offsideOpen: number;
  /** a loose ball picked up counts as a completed pass only if it came from a pass */
  strictPasses: boolean;
  /** how much each small success, such as a tackle, adds to a player's rating. Does not affect play. */
  smallPraise: number;
  /** shots are judged by the defenders in the way, instead of Harrow Bay's fixed bonus for each style */
  realBodies: boolean;
  /** how much each defender in the way takes off a shot */
  bodyBlock: number;
  /** how often a passer spots a ball into the space behind the defence. 0 is never. */
  throughBalls: number;
  /** how often he spots a runner when an ordinary pass to him would land behind the last defender. 1 is always. */
  slips: number;
  /** a player with only the keeper to beat runs on at goal, at this share of his top speed. 0 switches it off. The nearest defender must be this many metres behind. */
  breakaways: number;
  daylight: number;
  /** metres behind the line before anybody looks for that ball, and how much more often a counter-attacking team does just after winning it */
  spaceFrom: number;
  breakBonus: number;
  /** metres between two settings of the defensive line */
  lineStep: number;
  /** how fast a high press tires players: 1 is normal */
  pressDrain: number;
  /** metres an attacking team pushes up with the ball, and a countering team springs forward */
  mentPush: number;
  breakPush: number;
  /** how much more a team values going forward just after winning the ball */
  breakDrive: number;
  /** who sprints forward on a counter-attack: everybody whose place is this far up the pitch (0 to 1) */
  breakFrom: number;
  /** how much harder it is to beat a defender near his own goal */
  boxTackle: number;
  /** how far up midfielders follow an attack, in metres from their own goal line. 0 means they hang back. */
  arrive: number;
  /** where strikers wait when their team attacks, in metres from their own goal line */
  strikerSpot: number;
  /** how much a passer avoids a crowded man near goal, and how far from goal (metres) two centre-backs share a lone striker */
  crowd: number;
  doubleTeam: number;
  /** how quickly defenders learn to watch a man who keeps shooting */
  attention: number;
  /** how much less room a closely watched man has to shoot */
  crampShot: number;
  /** how many points a closely watched man loses when he jumps for a cross */
  crampHead: number;
  /** a player at his best gets free and is found more often near goal, and takes his chances better. One out of sorts hides. */
  sharpFind: number;
  sharpShot: number;
  sharpRuns: number;
  /** how much understanding between two players helps the passes between them */
  understanding: number;
  /** how much goals, mistakes and losing a partner change a player's confidence during a match */
  mood: number;
  /** how much a player near goal prefers a pass or a shot to taking on a defender */
  dribbleCare: number;
  /** how much better shots from the edge of the box are than Harrow Bay's */
  rangeBoost: number;
  /** how closely a high press follows men in the other half. 0 is not at all. */
  pressMarks: number;
  /** metres further from goal that a defensive team sends a second man to the ball, and closer for an attacking one */
  doubleUp: number;
  /** metres a defensive team drops back without the ball */
  sitBack: number;
  /** a deep line covers its men more closely and a high line less. 0 switches this off. */
  cover: number;
  /** a counter-press leaves other men free, and tires players */
  swarmGap: number;
  swarmDrain: number;
  /** how much looser an attacking team marks */
  exposed: number;
  /** how much pressure spoils a pass */
  pressError: number;
  /** how high an attacking team stays without the ball */
  pushUp: number;
  /** changes during a match take this many match seconds to settle: instructions, then formations. 0 is at once. */
  settle: number;
  settleShape: number;
  /** how much better a chance is with only the keeper to beat, and how much more often such a shot is on target. 0 is off. */
  alone: number;
  aloneTarget: number;
  /** this close to his own goal (metres) a marker stays between his man and the goal, by so many metres, and sprints back when he is not. 0 is off. */
  goalSide: number;
  /** A defender runs to where a man who runs at his goal will be in this many seconds. It takes him 0.7 to get anywhere, so with less he always trails behind, however fast he is. 0 is off: 0.35. */
  tracks: number;
  /** against one man alone: how much further a keeper gets who knows how this man finishes, because he scores so often this season */
  studied: number;
  /** when nobody is between the man on the ball and the goal, the defender who can get there first leaves his own man and cuts him off, if he is at most this many seconds late. -9 is off: nobody does. */
  covers: number;
  /** how much a wide man prefers something else to a cross */
  crossCare: number;
  /** what a cross is worth to the man who has the ball out wide. 0: Harrow Bay's way, with `crossCare`. */
  crossing: number;
  /** who runs into the box when the ball is out wide: 1 strikers and the winger on the other side, 2 midfielders too */
  boxRuns: number;
  /** for four seconds after he got past his man: how much more a cross is worth, and running on into the space */
  freshCross: number;
  freshRun: number;
  /** from here on he makes straight for the goal then, and how fast (1 is a sprint) */
  freshFrom: number;
  freshPace: number;
  goalGap: number;
  /** a hard ball along the ground in front of the goal, and one pulled back to men arriving: how much they are worth to the man who has it out wide. 0: nobody ever plays one. */
  lowCross: number;
  cutBack: number;
  /** how much a wide man with room in front of him likes to run on to the goal line */
  byline: number;
  /** how much better a chance is for a man who meets such a ball first time, while the defenders still face their own goal */
  firstTime: number;
  /** A trial: for every choice, ask what he would have done without the manager's instructions, with the same luck. It never changes a match. 1 is on. */
  secondLook: number;
  /** a long ball to a man who is free on the other side */
  switchPlay: number;
  /** how much a passer dislikes a long ball that may well be lost */
  longCare: number;
  /** how often a man who has just played a short pass runs on for the return, and how much his partner looks for him */
  oneTwo: number;
  /** a short ball slipped between two defenders near the box, to a man on the run: how often it is seen */
  thread: number;
  /** a man who is closed down looks for a pass before the tackle comes: how likely he is to notice it in time, each quarter of a second. The better he sees the game, the sooner. 0: he waits for his moment to come. */
  release: number;
  /** how long a man takes with the ball before he decides: 1 is Harrow Bay's */
  thinkTime: number;
  /** how much longer a good passer takes on the ball: think time is multiplied by 1 + this * (passing - 50). 0 is Harrow Bay's. */
  thinkSkill: number;
  /** share of ordinary passes that are remembered as a possible assist. Crosses, corners and set pieces always count. 1 is every pass. */
  assistShare: number;
  /** Set pieces. Seconds that men who came up for one stay up, while the ball is loose or theirs. 0: they run home as soon as it is kicked. */
  stayFor: number;
  /** how often a free kick from the middle of the other half goes into the box, and how often a very strong man throws a throw-in there */
  boxKick: number;
  longThrow: number;
  /** what the defenders gain in the air at a set piece, in points: they face the ball and have had time to line up */
  headClear: number;
  /** how good a header from a set piece is against one from open play. The box is full of men then, and `openAt` takes them all for bodies in the way. He has a run at it, and most of them are beside him. */
  runUp: number;
  /** Tactical Control, step 3 (`attack.ts`). Who stays back stands on the defensive line, and everybody goes as far as the table says. Off: only roles and duties count. */
  jobs: boolean;
  /** how much a role moves a player from neutral: 1 is his whole role, 0 leaves playstyle and traits only */
  roleHabits: number;
  /** how much a role and duty decide how far a player goes when attacking: 1 is the whole choice, 0 is only his place in the shape */
  roleFar: number;
  /** how much of his duty counts: 1 is all of it, 0 leaves every man on support duty */
  roleDuty: number;
  /** metres an attacking duty pushes a player forward with the ball (and a defensive one pulls him back) */
  dutyPush: number;
  /** how much more a pass to the man an idea sets free is worth, and how often a team starts one when it can: often, and now and then */
  ideaPass: number;
  ideaOften: number;
  ideaRare: number;
  /** 1: an idea also changes how a team finishes and how far its men go; 0: only the pass bonus counts */
  ideaShape: number;
  /** how much sooner he crosses who has just got the ball outside his man because an idea sent him there: worth added to a cross */
  ideaCross: number;
  /** How far an AI manager's own habits change his style plan: 1 is every habit, 0 is the style alone. His reading of the opponent is `managerAdapt`. */
  managerHabits: number;
  managerAdapt: number;
  /** what an early shot or a long one is worth more to a team that asks for it */
  patience: number;
  fromFar: number;
  /** how much more often a kind of cross is chosen that the manager asked for */
  crossTold: number;
  /** Step 4 (`build.ts`): what a short pass under pressure, or a ball over the top, is worth more to a team that asks for it, a pass to the side it wants to go to, a long one across, taking a man on, and a pass to the man who leads the break */
  pressTold: number;
  wayTold: number;
  switchTold: number;
  takeTold: number;
  leadTold: number;
  /** how far the other team moves over, in metres, once it has seen where you always go */
  learns: number;
  /** Wing play (`Wing Play and Playstyles`, step 1). Dribbling, first touch, acceleration, shooting and finishing each count by themselves instead of blended. 0 is off. */
  apart: number;
  /** a wide man whose good foot is the inside one: how much he likes to come inside with it, and for how many seconds that lasts */
  inside: number;
  insideFor: number;
  /** how much more he likes to go on once he is on his way, and how much less he likes to do it again soon after */
  insideOn: number;
  insideRest: number;
  /** what he makes of it then: how much more he likes to shoot, to cross with the ball turning in, and how often he sees the pass between two defenders */
  curler: number;
  inswing: number;
  slipIn: number;
  /** how much of the men in the way a curled shot goes around */
  bend: number;
  /** how much a wide man dislikes to cross with his other foot */
  wrongCross: number;
  /** what each point of his own dribbling adds when he takes a man on, as `tackleSkill` does for the defender */
  dribbleSkill: number;
  /** a striker who waits stands where his role says, and not always on the last man */
  rolePlace: number;
  /** how much a keeper's own reflexes, handling and reach in the air count, instead of one number for all three */
  keeperOwn: number;
  /** how much a point of keeping above or below what the strikers ask for counts. 0: as little as any other rating (`skillSpread`). */
  keeperSpread: number;
  /** how far an ordinary keeper's reflexes, handling and aerial sit below an ordinary striker's finishing. Higher: every keeper saves more. See `npm run keepers`. */
  keeperUnder: number;
  /** Centre-backs with their own answers: carrying it out, going with a striker or passing him on, and a partner who covers. 0 is off. See `centre.ts` */
  centres: number;
  /** The hole a centre-back leaves when he goes with his man: how readily the man on the ball sees somebody running into it (0: the short ball in there does not exist), what that pass is worth to him, and how long the run into it lasts, in seconds */
  /** When his partner has left the line: how far across a centre-back moves (1: all the way to where he was) and how many metres he drops */ coverIn: number; coverLow: number;
  holeSeen: number; /** a centre-back who does not go with his man: how far goal side of a runner he gets before the ball is played, in metres (0: he holds the line like the others) */ lastMan: number; /** a centre-back told to cover: how much of what he is told he may drop behind the line, 0 to 1 */ coverJob: number; holePass: number; holeTime: number;
  /** 1: a keeper decides for himself, and each of his attributes has its own job. See `keeper.ts`. */
  keeps: number;
  /** how much a point of handling adds to what he holds and gets away from the goal */
  keeperHands: number;
  /** how much more a point of aerial counts once he is there, on top of `keeperSpread` */
  keeperHigh: number;
  /** A corner on top of the keeper: how many men around the ball it feels like to him when he decides whether to come. More keeps him on his line. */
  boxedIn: number;
  /** and what a header is worth there, against one with room: everybody stands between him and the goal. 1: as much */
  packedHead: number;
  /** points of passing for a point of distribution, on top of `handSpread` */
  keeperFeet: number;
  /** metres a second for a point of his pace */
  keeperPace: number;
  /** passes, shots and first touches say how well they came off, see `execute.ts` */
  grades: number;
  /* Strikers. See `strikers.ts`. All of it is off at 0. */
  /** he picks his runs by what he sees, and sets off when the man on the ball can play it */
  runsWell: number;
  /** he strikes the ball in the way that suits the moment */
  strikes: number;
  /** how much each kind of finish asks for its own attributes: touch, composure, a leap, power, heading */
  ownFinish: number;
  /** how often he meets a ball played to him in the box first time */
  atOnce: number;
  /** how much he likes to keep the ball with his back to goal, until the others are there */
  holdUp: number;
  /** how much a man who sees a team-mate in a better place leaves it to him */
  unselfish: number;
  /** how much a clever one waits for a good chance, and takes it when it is there */
  picksShot: number;
  /** In their box (everybody). How much a man prefers a real chance to a pass or another touch. He compares what he sees from here with what a team-mate or his next step would see, he decides quickly, and hits it first time more often. 0 is off. */
  decisive: number;
  /** Chances are worth what they are worth in real football: a free man close to goal nearly always scores, one with men in front of him seldom, and an empty goal is an empty goal. 0 is off: distance and angle, times `openness`. */
  trueChance: number;
  /** how much each man in the way takes off such a chance */
  inTheWay: number;
  /** how many defenders get between the ball and their goal when somebody is about to shoot from in front of it */
  screens: number;
  /** in and around the own box a pass is cut out by whoever it goes past, on its whole way and not only where it happens to be four times a second. 1 is on, more is a longer leg in metres. */
  cutsOut: number;
  /** what every second on the ball in there puts him off another touch */
  dwell: number;
  /** One against one (step 2). How often a wide man slows down and stands his man up, what it brings him when he goes then, and how much less he likes to run at a man at full speed. 0 is off. */
  standUp: number;
  stoodGo: number;
  wideCare: number;
  /** two men on him: how much he likes to put his body between them and the ball, how much that helps, and how much he likes the man they have left */
  shield: number;
  shieldHold: number;
  leftFree: number;
  /** nothing on: he turns round and brings it back */
  turnBack: number;
  /** a duel he has just lost puts him off the next one */
  sobered: number;
  /** nor does he run at his man all the time: above eight tries in ninety minutes each one more puts him off */
  varies: number;
  /** the defender shows him to his worse side, and learns which way he always goes */
  shows: number;
  /** out wide the defender is in place and sees him coming: harder to get past, the better he reads it */
  faced: number;
  /** after this many times past his man a second one comes to help */
  helps: number;
  /** Step 4b (`free.ts`): how much more often a man told to runs behind them, how much more often he is seen there, and what that pass is worth more; how likely two men are to change places by themselves, each second; and how far a man who roams goes, in metres */
  behindRuns: number;
  behindSeen: number;
  behindTold: number;
  swapOften: number;
  roams: number;
  /** Step 5 (`defend.ts`): where the team presses, how hard and which way are choices of their own, and only the defensive line moves the men at the back. Off: one switch for pressing, and a tight team with a deep line is a low block. */
  guards: boolean;
  /** metres the first man stands to one side of the ball, to block the inside or the wing */
  pushes: number;
  /** how firmly a man who is told to mark keeps to his man */
  sticks: number;
  /** metres the back line steps up when a ball behind it is coming */
  steps: number;
  /** how a man looks for the ball while the team waits for the moment to press, in metres more than usual */
  waits: number;
  /** how much a player likes to take on the man in front of him, added to what it is worth. 0 means nobody ever does. */
  takeOns: number;
  /** the chance between two equals with nobody covering, how little skill matters (higher is less), and how much harder it is close to goal */
  takeOnChance: number;
  takeOnScale: number;
  /** how much more often the very best dribblers get past, and the clumsy ones do not. A defender counts the same way. */
  takeOnGift: number;
  takeOnBox: number;
  /** how much less he likes to try it near the box */
  takeOnCare: number;
  /** the last man in front of the keeper holds off instead of diving in: how much harder he is to beat */
  takeOnLast: number;
  /** how much harder each extra defender behind his man makes it, and how much less a player likes to try again soon after the last time */
  takeOnPacked: number;
  takeOnRest: number;
  /** how much more the best dribblers of a team try it than the others */
  takeOnFlair: number;
  /** how much harder it gets for a man the defenders have learnt to watch */
  takeOnWatched: number;
  /** how often a beaten defender brings him down */
  takeOnFoul: number;
  /** an opponent goes for a pass along the ground only from this close to where it will arrive, in metres */
  reads: number;
  /** metres the chaser holds off the man on the ball at normal pressing. 0: he runs right up to him everywhere. */
  jockey: number;
  /** how much luck there is in what a player decides: 1 is Harrow Bay's */
  muddle: number;
  /** the keeper stays between his posts, stands right for set pieces, and this is how much a badly placed one gives away. 0 is off. */
  keeperSpot: number;
  /** One against one is played out: the keeper comes off his line, at most this many metres, and the striker picks his finish by where the keeper stands. 0 is off: he waits on his line, and `alone` decides. */
  rush: number;
  /** how far a keeper gets a hand or a leg to a shot from close by, in metres to either side, and how far a finish strays, in metres sideways for each metre it goes */
  oneReach: number;
  oneStray: number;
  /** how much harder it is to take the ball off such a man from behind: 1 is no harder */
  oneChase: number;
  /** how far apart short and direct passing are: 1 is Harrow Bay's */
  directness: number;
  /** what playing fast costs in clean first touches */
  haste: number;
  /** defenders stand in a wall at free kicks near goal */
  wall: boolean;
  /** whoever takes a set piece walks to the ball. The others wait for him at most this many seconds longer. 0: he is simply there. */
  walkUp: number;
  /** seconds a corner waits at most until the men who stay back are back */
  waitsBack: number;
  /** at a set piece he puts the ball down, goes back, stands, and runs up */
  ritual: boolean;
  /** shots that miss go wide or over by an amount that fits the distance */
  nearMiss: boolean;
  /** seconds in which nobody can take a ball that comes back off the post */
  postFree: number;
  /** Seconds a keeper is on the ground after a shot he could not hold. The ball comes off his gloves, and anybody else may get to it first. 0: it lies on the line and is his again at once. */
  parry: number;
  /** The ball goes out for a corner or a throw by itself, off the man who touched it last, and loses speed on its way. Without it a corner is simply given. */
  realBall: boolean;
  /** how much the wrong foot costs: 0 is nothing */
  feet: number;
  /** The referee judges what happened by the Laws of 2026/27 (`referee.ts`). Off: a foul and its card are simply drawn. */
  referee: boolean;
  /** force from which contact is a foul, a reckless one, and serious foul play, and which foul in a row is one too many */
  fair: number;
  reckless: number;
  excess: number;
  persist: number;
  /** how late challenges are: the usual spread of force that comes from it */
  late: number;
  /** a foul stops a promising attack when at most this many defenders, less half of the attackers beside him, are in the way */
  promising: number;
  /** how often the man fouled can play on, when there is an attack to go on with */
  advantage: number;
  /** contact in a duel in the air, and a marker who holds his man at a set piece */
  airFoul: number;
  grip: number;
  /** how much rarer fouls are near the own goal than further up, and how much more careful a man is after each foul of his. 0: all the same */
  foulPlace: number;
  foulCare: number;
  /** how quickly a man gains speed, and how quickly he brakes or turns, in metres a second gained in a second. 0: at once */
  push: number;
  brake: number;
  /* Defending. Each part is off at 0, as it was in Harrow Bay. */
  /** One man: how readily he goes in for the ball. He waits for his moment: a first touch, a ball ahead of the foot, a mate behind him. 0: he tries every 1.8 seconds, whatever happens. */
  timing: number;
  /** what such a moment adds to the chance of winning it */
  moment: number;
  /** how often he goes to ground for a ball he can't reach standing */
  slides: number;
  /** how much a man who reads the game well, and dares to, blocks more shots */
  brave: number;
  /** metres a man who reads the game badly stands off his place, and how much later he sees a run */
  astray: number;
  /** The team: how firmly the next man covers behind the one who goes to the ball */
  behind: number;
  /** men are picked up by who can get goal side of them first, from further away near the own goal */
  pickUp: number;
  /** how often a second a full-back who may join in thinks of going past his winger, what a pass to him is worth more while he goes, and how much more a winger comes inside then. 0: they do not look at each other. */
  joins: number;
  joinPass: number;
  joinRoom: number;
  /** a midfielder fills the hole behind him: 0 or 1 */
  holes: number;
  /** 1: he plays the ball only to somebody he has seen, and he has to look round for that. See `sight.ts`. */
  scan: number;
  /** 1: his first touch says how far the ball goes from his foot and when he can play it, and composure what pressure takes from him. See `execute.ts`. */
  receive: number;
  /** how much a midfielder's own way shows, 1 is meant */
  mids: number;
  /** 1: two midfielders with the same instructions take turns going forward */
  turns: number;
  /** 1: men look for the gap between their midfield and their defence, choose what to do with a man at their back, and a striker and the man behind him do not both come short. See `between.ts`. */
  between: number;
  /** how much more a midfielder who likes to shoot from distance wants to when he sees the goal from outside the box */
  fromEdge: number;
  /** how much of his own acceleration counts when he sets off, stops or turns, 0 to 1. 0: only his pace. */
  burst: number;
  /** What a man does with the ball itself, beside `skillSpread`: how far a cross goes astray, and whether he keeps a ball he has won. Points above or below an ordinary man (66) count this much. */
  handSpread: number;
  /** side by side at full speed the stronger man counts */
  shoulders: number;
  /** how much sooner a man who wants the duel goes in, and how much closer he stands */
  duels: number;
  /** whoever is caught in front of the ball runs back, the more so the harder he works */
  getBack: number;
  /** Wide men without the ball, see `wide.ts`: they offer themselves and come in to the far post, make room for the full-back who goes past them (0 to 1), and go back with theirs. 0: off. */
  offers: number;
  makesRoom: number;
  goesBack: number;
  /** the men at the back agree on one height and keep it: 0 or 1, see `heightOf` in defend.ts */
  holds: number;
  /** how closely the back line keeps level while the ball is further away */
  flat: number;
  /* weather, each at its worst. See `elements.ts`. All of it is 0 for Harrow Bay. */
  /** how much faster a ball runs on a wet pitch, and how much slower on a heavy one */
  skid: number;
  bog: number;
  /** how many metres further away an opponent goes for a ball that is dying in the mud */
  steal: number;
  /** what a wet ball costs in first touches, how often a turning defender slips, and how many more saves the keeper cannot hold */
  wetTouch: number;
  /** and how much further a pass goes astray on it: 0.1 is a tenth */
  wetPass: number;
  slip: number;
  spill: number;
  /** what a heavy pitch takes off everybody's speed, and how much faster it and great heat tire them */
  heavyLegs: number;
  heavyTire: number;
  heatTire: number;
  /** metres a high ball drifts in its first second in a storm. It grows with the square of the time in the air. */
  drift: number;
  /** metres by which players misjudge a high ball in snow */
  blur: number;
}

/** The original game's values. Used only to prove that the port is exact. Never change these. */
export const HARROW_BAY: Readonly<Tunables> = Object.freeze({
  skillSpread: 0.42, speedSpread: 1, homeBoost: 1.035, farHead: 0, lost: 0, headPoor: 0, openness: 1.16, longShotReluctance: 0.016, shotReluctance: 0.004,
  finishingScale: 85, keepingScale: 95, onTarget: 0.4, headerFactor: 1, passError: 1, interception: 0.3, control: 0.8,
  tackleScale: 120, foulRate: 0.027, booking: 0.145, boxCaution: 0.55, blockCorner: 0.34, saveCorner: 0.86, crossCorner: 0.28, headCorner: 0.3, tackleCorner: 0.3,
  straightRed: 0.004, bookedCare: 0.45, seesOffside: 0.62, staysOnside: false, offsideSkill: 0.7, offsideOpen: 0, strictPasses: false, smallPraise: 1, realBodies: false, bodyBlock: 0, throughBalls: 0, slips: 1, breakaways: 0, daylight: 0, spaceFrom: 26, breakBonus: 1, lineStep: 5, pressDrain: 1.14, exposed: 0, mentPush: 3, breakPush: 7, breakDrive: 1.6, breakFrom: 0.4, sitBack: 1.5, doubleUp: 0, pressMarks: 0, boxTackle: 0, arrive: 0, strikerSpot: 94, crowd: 0, doubleTeam: 0, dribbleCare: 0, attention: 0, crampShot: 0, crampHead: 0, sharpFind: 0, sharpShot: 0, sharpRuns: 0, understanding: 0, mood: 0, rangeBoost: 0, cover: 0, swarmGap: 0, swarmDrain: 1, pressError: 0.55, pushUp: 1, settle: 0, settleShape: 0, alone: 0, aloneTarget: 0, goalSide: 0, tracks: 0, studied: 0, covers: -9, goalGap: 1.3, crossCare: 0, crossing: 0, boxRuns: 0, freshCross: 0, freshRun: 0, freshFrom: 78, freshPace: 0, takeOns: 0, takeOnChance: 0, takeOnScale: 100, takeOnGift: 0, takeOnBox: 0, takeOnCare: 0, takeOnLast: 0, takeOnWatched: 0, takeOnPacked: 0, takeOnRest: 0, takeOnFlair: 0, takeOnFoul: 0,
  guards: false, pushes: 0, sticks: 0, steps: 0, waits: 0,
  jobs: false, roleHabits: 1, roleFar: 1, roleDuty: 1, dutyPush: 6, ideaPass: 0, ideaOften: 0, ideaRare: 0, ideaShape: 1, ideaCross: 0, managerHabits: 1, managerAdapt: 1, patience: 0, fromFar: 0, crossTold: 1, pressTold: 0, wayTold: 0, switchTold: 0, takeTold: 0, leadTold: 0, learns: 0, behindRuns: 1, behindSeen: 1, behindTold: 0, swapOften: 0, roams: 0,
  apart: 0, inside: 0, insideFor: 0, insideOn: 1, insideRest: 0, curler: 0, inswing: 0, slipIn: 0, bend: 0, wrongCross: 0, dribbleSkill: 0, rolePlace: 0, keeperOwn: 0, keeperSpread: 0, keeperUnder: 0, centres: 0, coverIn: 0.4, coverLow: 1.8, holeSeen: 0, lastMan: 0, coverJob: 0, holePass: 0, holeTime: 3, keeps: 0, keeperHands: 0, keeperHigh: 0, boxedIn: 2, packedHead: 1, keeperFeet: 0, keeperPace: 0, grades: 0,
  joins: 0, joinPass: 0, joinRoom: 0, holes: 0, scan: 0, receive: 0, mids: 0, turns: 0, between: 0, fromEdge: 0, burst: 0, tackleSkill: 0, steady: 0, finishes: 0, farShots: 0, marksFree: 0, noDelay: 0, finishSkill: 0, handSpread: 0, shoulders: 0, duels: 0,
  runsWell: 0, strikes: 0, ownFinish: 0, atOnce: 0, holdUp: 0, unselfish: 0, picksShot: 0, decisive: 0, trueChance: 0, inTheWay: 0, screens: 0, cutsOut: 0, dwell: 0,
  standUp: 0, stoodGo: 0, wideCare: 0, shield: 0, shieldHold: 0, leftFree: 0, turnBack: 0, sobered: 0, varies: 0, shows: 0, faced: 0, helps: 0,
  lowCross: 0, cutBack: 0, byline: 0, firstTime: 1, switchPlay: 0, longCare: 0, oneTwo: 0, thread: 0, secondLook: 0, release: 0, thinkTime: 1, thinkSkill: 0, assistShare: 1, stayFor: 0, boxKick: 0, longThrow: 0, headClear: 0, runUp: 1,
  directness: 1, haste: 0.035, reads: 999, jockey: 0, muddle: 1, keeperSpot: 0, rush: 0, oneReach: 0, oneStray: 0, oneChase: 1, wall: false, walkUp: 0, waitsBack: 0, ritual: false, nearMiss: false, postFree: 0, parry: 0, push: 0, brake: 0, realBall: false, feet: 0, foulPlace: 0, foulCare: 0, referee: false, fair: 0, reckless: 9, excess: 9, persist: 99, late: 0, promising: 0, advantage: 0, airFoul: 0, grip: 0,
  timing: 0, moment: 0, slides: 0, brave: 0, astray: 0, behind: 0, pickUp: 0, getBack: 0, offers: 0, makesRoom: 0, goesBack: 0, holds: 0, flat: 0,
  skid: 0, bog: 0, steal: 0, wetTouch: 0, wetPass: 0, slip: 0, spill: 0, heavyLegs: 0, heavyTire: 0, heatTire: 0, drift: 0, blur: 0,
});

/** What the game uses */
export const TUNED: Readonly<Tunables> = Object.freeze({
  ...HARROW_BAY,
  secondLook: 1, control: 0.72, skillSpread: 0.12, speedSpread: 0.28, homeBoost: 1.06, headerFactor: 0.55, farHead: 0.8, lost: 8, headPoor: 0.08, openness: 0.60, longShotReluctance: 0.0155, shotReluctance: 0.05, onTarget: 0.2, passError: 0.89, interception: 0.0258,
  foulRate: 0.272, booking: 0.175, boxCaution: 0.731, blockCorner: 0.194, saveCorner: 0.751, crossCorner: 0.115, headCorner: 0.115, tackleCorner: 0.13,
  straightRed: 0.00153, bookedCare: 0.15, seesOffside: 0.522, staysOnside: true, offsideSkill: 0.7, offsideOpen: 0, strictPasses: true, smallPraise: 0.42, realBodies: true, bodyBlock: 0.923, throughBalls: 0.315, slips: 0.0517, breakaways: 0.515, daylight: 1.7, spaceFrom: 33, breakBonus: 2.0, lineStep: 2, pressDrain: 1.08, exposed: 0.12, mentPush: 3, breakPush: 4, breakDrive: 1.75, breakFrom: 0.6, sitBack: 0.6, doubleUp: 15, pressMarks: 0.95, boxTackle: 0.359, arrive: 93, strikerSpot: 88, crowd: 2, doubleTeam: 60, dribbleCare: 0.03, attention: 0.5, crampShot: 0.6, crampHead: 9, sharpFind: 0.28, sharpShot: 0.14, sharpRuns: 0.4, understanding: 0.6, mood: 1, rangeBoost: 0.8, cover: -0.05, swarmGap: 0.08, swarmDrain: 1.04,  pressError: 1.1, pushUp: 0.4, settle: 360, settleShape: 600, alone: 1.8, aloneTarget: 0.34, goalSide: 50, tracks: 0.75, studied: 3, covers: -0.3, goalGap: 1.8, crossCare: 0.03, crossing: 0.0061, boxRuns: 1, freshCross: 0.6, freshRun: 0.03, freshFrom: 70, freshPace: 0.8,
  takeOns: 0.026, takeOnChance: 0.452, takeOnScale: 60, takeOnGift: 0.2, takeOnBox: 0.234, takeOnCare: 0.004, takeOnLast: 0.4, takeOnWatched: 0.35, takeOnPacked: 0.032, takeOnRest: 0.04, takeOnFlair: 0.03, takeOnFoul: 0.0534,
  guards: true, pushes: 1.4, sticks: 0.92, steps: 3.4, waits: 4,
  jobs: true, roleHabits: 0.3, roleFar: 0.3, roleDuty: 0.3, dutyPush: 1.8, ideaPass: 0.009, ideaOften: 0.27, ideaRare: 0.09, ideaShape: 1, ideaCross: 0.02, managerHabits: 0.3, managerAdapt: 1, patience: 0.008, fromFar: 0.010, crossTold: 2.2, pressTold: 0.018, wayTold: 0.006, switchTold: 0.045, takeTold: 0.019, leadTold: 0.03, learns: 4, behindRuns: 2.4, behindSeen: 5, behindTold: 0.015, swapOften: 0.035, roams: 20,
  apart: 1, inside: 0.013, insideFor: 3, insideOn: 1.6, insideRest: 0.055, curler: 0.13, inswing: 2.8, slipIn: 2.5, bend: 0.6, wrongCross: 1.5, dribbleSkill: 0.0025, rolePlace: 1, keeperOwn: 1, keeperSpread: 0.65, keeperUnder: 14, centres: 1, coverIn: 0.65, coverLow: 3.2, holeSeen: 1, lastMan: 5, coverJob: 0.3, holePass: 0.09, holeTime: 4.5, keeps: 1, keeperHands: 0.008, keeperHigh: 0.35, boxedIn: 18, packedHead: 0.22, keeperFeet: 2.6, keeperPace: 0.02, grades: 1,
  joins: 0.13, joinPass: 0.014, joinRoom: 0.8, holes: 1, scan: 1, receive: 1, mids: 1, turns: 1, between: 1, fromEdge: 0.03, burst: 0.8, tackleSkill: 0.004, steady: 1, finishes: 1, farShots: 1, marksFree: 1, noDelay: 0.05, finishSkill: 0.009, handSpread: 0.7, shoulders: 0.5, duels: 1,
  runsWell: 1, strikes: 1, ownFinish: 2, atOnce: 0.4, holdUp: 0.006, unselfish: 1.17, picksShot: 0.008, decisive: 0.09, trueChance: 1, inTheWay: 2, screens: 3, cutsOut: 2, dwell: 0.02,
  standUp: 0.026, stoodGo: 0.03, wideCare: 0.012, shield: 0.0045, shieldHold: 0.3, leftFree: 0.014, turnBack: 0.0005, sobered: 0.012, varies: 0.018, shows: 0.09, faced: 0.3, helps: 3,
  lowCross: 0.58, cutBack: 1.6, byline: 0.012, firstTime: 0.6, switchPlay: 0.014, longCare: 0.005, oneTwo: 0.4, thread: 0.25, release: 0.07, thinkTime: 1, thinkSkill: 0, assistShare: 0.82, stayFor: 6, boxKick: 0.7, longThrow: 1, headClear: 8, runUp: 6,
  directness: 1.5, haste: 0.03, reads: 3.4, jockey: 4, muddle: 0.8, keeperSpot: 0.25, rush: 12.5, oneReach: 1.24, oneStray: 0.055, oneChase: 0.5, wall: true, walkUp: 8, waitsBack: 4, ritual: true, nearMiss: true, postFree: 0.5, parry: 1, push: 8, brake: 13, realBall: true, feet: 1, foulPlace: 1, foulCare: 0.45, referee: true, fair: 0.33, reckless: 0.76, excess: 1.22, persist: 4, late: 0.36, promising: 1.5, advantage: 0.6, airFoul: 0.0484, grip: 0.022,
  timing: 0.45, moment: 0.3, slides: 0.9, brave: 0.6, astray: 0.6, behind: 0.6, pickUp: 1, getBack: 1, offers: 1, makesRoom: 0.85, goesBack: 1, holds: 1, flat: 0.4,
  skid: 0.15, bog: 0.3, steal: 1.1, wetTouch: 0.05, wetPass: 0.15, slip: 0.01, spill: 0.18, heavyLegs: 0.03, heavyTire: 0.35, heatTire: 0.3, drift: 2.9, blur: 2.4,
});
