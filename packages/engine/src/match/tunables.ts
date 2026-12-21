/** Every number used to balance matches. Change them here, then run `npm run calibrate`. */
export interface Tunables {
  /** how much a gap in skill matters, 0 to 1 */
  skillSpread: number;
  /** how much a gap in pace matters for running speed */
  speedSpread: number;
  homeBoost: number;
  /** how much of the goal attackers can see */
  openness: number;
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
  foulRate: number;
  booking: number;
  /** how often a defender avoids a foul in his own box */
  boxCaution: number;
  blockCorner: number;
  saveCorner: number;
  /** how often a cross under pressure is blocked behind */
  crossCorner: number;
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
  /** how much a wide man prefers something else to a cross */
  crossCare: number;
  goalGap: number;
}

/** The original game's values. Used only to prove that the port is exact. Never change these. */
export const HARROW_BAY: Readonly<Tunables> = Object.freeze({
  skillSpread: 0.42, speedSpread: 1, homeBoost: 1.035, openness: 1.16, longShotReluctance: 0.016, shotReluctance: 0.004,
  finishingScale: 85, keepingScale: 95, onTarget: 0.4, headerFactor: 1, passError: 1, interception: 0.3, control: 0.8,
  tackleScale: 120, foulRate: 0.027, booking: 0.145, boxCaution: 0.55, blockCorner: 0.34, saveCorner: 0.86, crossCorner: 0.28, tackleCorner: 0.3,
  straightRed: 0.004, bookedCare: 0.45, seesOffside: 0.62, staysOnside: false, strictPasses: false, smallPraise: 1, realBodies: false, bodyBlock: 0, throughBalls: 0, breakaways: 0, daylight: 0, spaceFrom: 26, breakBonus: 1, lineStep: 5, pressDrain: 1.14, exposed: 0, mentPush: 3, breakPush: 7, breakDrive: 1.6, breakFrom: 0.4, sitBack: 1.5, doubleUp: 0, pressMarks: 0, boxTackle: 0, arrive: 0, strikerSpot: 94, crowd: 0, doubleTeam: 0, dribbleCare: 0, attention: 0, crampShot: 0, sharpFind: 0, sharpShot: 0, sharpRuns: 0, understanding: 0, mood: 0, rangeBoost: 0, cover: 0, swarmGap: 0, swarmDrain: 1, pressError: 0.55, pushUp: 1, settle: 0, settleShape: 0, alone: 0, aloneTarget: 0, goalSide: 0, goalGap: 1.3, crossCare: 0,
});

/** What the game uses */
export const TUNED: Readonly<Tunables> = Object.freeze({
  ...HARROW_BAY,
  skillSpread: 0.36, speedSpread: 0.44, homeBoost: 1.034, openness: 1.6, longShotReluctance: 0.006, shotReluctance: 0.005, onTarget: 0.28, passError: 0.67, interception: 0.02,
  foulRate: 0.023, booking: 0.142, boxCaution: 0.71, blockCorner: 0.42, saveCorner: 0.89, crossCorner: 0.18, tackleCorner: 0.18,
  straightRed: 0.0015, bookedCare: 0.15, seesOffside: 0.27, staysOnside: true, strictPasses: true, smallPraise: 0.25, realBodies: true, bodyBlock: 0.5, throughBalls: 0.3, breakaways: 0.9, daylight: 1.7, spaceFrom: 33, breakBonus: 1.1, lineStep: 2.8, pressDrain: 1.1, exposed: 0, mentPush: 2, breakPush: 1, breakDrive: 1.1, breakFrom: 0.6, sitBack: 0, doubleUp: 15, pressMarks: 0.8, boxTackle: 0.25, arrive: 93, strikerSpot: 88, crowd: 2, doubleTeam: 60, dribbleCare: 0.03, attention: 0.4, crampShot: 0.6, sharpFind: 0.28, sharpShot: 0.14, sharpRuns: 0.4, understanding: 0.6, mood: 1, rangeBoost: 0.8, cover: -0.05, swarmGap: 0, swarmDrain: 1.06,  pressError: 1.1, pushUp: 0.4, settle: 360, settleShape: 600, alone: 1.8, aloneTarget: 0.42, goalSide: 50, goalGap: 1.8, crossCare: 0.03,
});
