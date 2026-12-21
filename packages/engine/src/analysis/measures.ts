/** What a team's football looked like, from the event record and the once-a-second shape. Every instruction must move one of these. */
import type { Match, MatchRecord, Side } from '../match/types.ts';

export interface Measures {
  goals: number; conceded: number; shots: number; xg: number; xgAgainst: number; possession: number; completion: number;
  /** average metres of a pass, and share of passes that gain 15 metres or more */
  passLength: number; forwardPasses: number; passesPerMinute: number; spell: number;
  /** share of passes received within 14 metres of a touchline */
  wideReceptions: number;
  /** tackles tried, and balls won, in the attacking third */
  highPressures: number; highRegains: number;
  /** share of tackles won after minute 70 */
  lateTackles: number;
  /** back line height without the ball, width with it, defence to midfield, and team length without it. Metres. */
  line: number; width: number; gap: number; length: number;
  /** average metres from goal of shots after corners and free kicks, penalties and direct free kicks left out */
  setPieceRange: number;
  /** share of balls lost in the opponent's half that are won back within 6 seconds */
  quickRegains: number;
  /** spells that reach the final third within 8 seconds of winning the ball */
  fastBreaks: number;
  /** shots faced from the middle, and passes received behind the back line against us */
  centralShotsFaced: number; crosses: number; longShots: number; setPieceGoals: number; fouls: number; offsides: number; energy: number;
}
const COUNTED = (e: MatchRecord) => e.action === 'pass' || e.action === 'cross';
export function measure(m: Match, t: Side): Measures {
  const own = (e: MatchRecord) => e.team === t, X = (x: number, side: Side) => (side ? 105 - x : x), pct = (a: number, b: number) => (b ? (100 * a) / b : 0);
  const mine = m.rec.filter(own), theirs = m.rec.filter((e) => !own(e)), passes = mine.filter((e) => e.action === 'pass' && e.from && e.to), done = passes.filter((e) => e.outcome === 'complete');
  const spells = m.rec.filter((e) => e.action === 'spell'), shots = mine.filter((e) => e.action === 'shot'), faced = theirs.filter((e) => e.action === 'shot'), st = m.st[t], sh = m.shape[t];
  const length = (e: MatchRecord) => Math.hypot(e.to![0] - e.from![0], e.to![1] - e.from![1]);
  const tackles = mine.filter((e) => e.action === 'tackle'), late = tackles.filter((e) => e.s > 4200), high = (e: MatchRecord, at: [number, number]) => X(at[0], t) > 70;
  const after = shots.filter((e) => e.factors!.set && e.factors!.kind! < 2);
  let lostHigh = 0,
    quick = 0, fast = 0;
  spells.forEach((e, i) => {
    if (e.team !== t && e.from && X(e.from[0], t) > 52.5) {
      lostHigh++;
      const next = spells[i + 1];
      if (next?.team === t && next.half === e.half && next.s - e.s <= 6) quick++;
    }
    if (e.team !== t) return;
    if (e.from && X(e.from[0], t) < 60 && mine.some((x) => x.spell === e.spell && x.from && x.s - e.s <= 8 && X(x.from[0], t) > 70)) fast++;
  });
  const minutes = st.pos / 60;
  return {
    goals: m.score[t], conceded: m.score[1 - t]!, shots: st.sh, xg: st.xg, xgAgainst: m.st[1 - t]!.xg, possession: pct(st.pos, st.pos + m.st[1 - t]!.pos), completion: pct(st.ok, st.pas),
    passLength: passes.reduce((a, e) => a + length(e), 0) / Math.max(1, passes.length), forwardPasses: pct(passes.filter((e) => X(e.to![0], t) - X(e.from![0], t) > 15).length, passes.length),
    passesPerMinute: mine.filter(COUNTED).length / Math.max(1, minutes), spell: st.pos / Math.max(1, spells.filter(own).length),
    wideReceptions: pct(done.filter((e) => X(e.to![0], t) > 45 && Math.abs(e.to![1] - 34) > 20).length, done.filter((e) => X(e.to![0], t) > 45).length),
    highPressures: tackles.filter((e) => high(e, e.from!)).length, highRegains: tackles.filter((e) => e.outcome === 'won' && high(e, e.from!)).length + theirs.filter((e) => e.outcome === 'intercepted' && e.to && high(e, e.to)).length,
    lateTackles: pct(late.filter((e) => e.outcome === 'won').length, late.length), line: sh.line / Math.max(1, sh.without), width: sh.width / Math.max(1, sh.with), gap: sh.gap / Math.max(1, sh.without), length: sh.length / Math.max(1, sh.without),
    setPieceRange: after.reduce((a, e) => a + e.factors!.distance!, 0) / Math.max(1, after.length), quickRegains: pct(quick, lostHigh), fastBreaks: fast, centralShotsFaced: faced.filter((e) => Math.abs(e.from![1] - 34) < 9).length, crosses: mine.filter((e) => e.action === 'cross').length,
    longShots: pct(shots.filter((e) => e.factors!.distance! > 18).length, shots.length), setPieceGoals: shots.filter((e) => e.outcome === 'goal' && e.factors!.set).length, fouls: st.foul, offsides: st.off,
    energy: m.P.filter((p) => p.t === t && p.role !== 'GK' && !p.came).reduce((a, p, _, all) => a + p.cond / all.length, 0),
  };
}
/** The same idea for one player, by shirt number */
export function measurePlayer(m: Match, t: Side, num: number) {
  const mine = m.rec.filter((e) => e.team === t && e.who === num), passes = mine.filter((e) => e.action === 'pass'), X = (x: number) => (t ? 105 - x : x), touches = mine.filter((e) => e.from && ['pass', 'cross', 'shot', 'dribble'].includes(e.action));
  const tackles = mine.filter((e) => e.action === 'tackle');
  return {
    shots: mine.filter((e) => e.action === 'shot').length, passes: passes.length, completed: passes.filter((e) => e.outcome === 'complete').length, forward: passes.filter((e) => e.to && X(e.to[0]) - X(e.from![0]) > 12).length,
    touches: touches.length, wide: touches.reduce((a, e) => a + Math.abs(e.from![1] - 34), 0), height: touches.reduce((a, e) => a + X(e.from![0]), 0),
    tackles: tackles.length, won: tackles.filter((e) => e.outcome === 'won').length, fouls: mine.filter((e) => e.action === 'foul').length, goals: mine.filter((e) => e.action === 'shot' && e.outcome === 'goal').length,
  };
}
