/** The world after his match: a headline with two sentences, the supporters, and the other manager. Everything is read from the match and the results. Nobody claims anything that did not happen, and nothing here changes a match. */
import type { Where } from '@bl/engine';
import type { MatchReport, PaperView } from './protocol.ts';

export interface Around {
  /** his club and the other one, as the paper calls them */ us: string; them: string;
  /** how strong the two are, as everybody sees it */ ovr: readonly [number, number];
  /** his results before this one, the latest last: goals for and against */ earlier: readonly (readonly [number, number])[];
  /** what the two played earlier this season, seen from him */ first?: readonly [number, number];
  place: number; of: number; division: Where; /** every match of that round has been played */ settled: boolean;
  /** one of you runs the other club: his words are only his own */ brother?: string;
  /** the other manager's team hunts the ball high up */ hunts?: boolean;
  ground: string;
  /** whether one of the two wore the Crown that day */ crown?: 'us' | 'them';
  /** a match of a cup: which one, which round, 5 is the final, whether we won it, and the penalties, ours first */ tie?: { step: number; cup: string; through: boolean; extra?: true; pens?: [number, number] };
}
interface Item { key: string; w: number; head?: string; line: string }
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], num = (n: number) => NUM[n] ?? String(n), cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`, last = (s: string) => s.split(' ').slice(1).join(' ') || s, own = (s: string) => (s.endsWith('s') ? `${s}’` : `${s}’s`), and = (l: string[]) => l.join(', ').replace(/, ([^,]*)$/, ' and $1');
/** how many of the latest results in a row are like this */
const run = (all: readonly (readonly [number, number])[], is: (d: number) => boolean) => { let n = 0; for (const [a, b] of all.toReversed()) { if (!is(a - b)) break; n++; } return n; };
/** What stands out in this match, the most telling first */
export function itemsOf(r: MatchReport, side: 0 | 1, a: Around): Item[] {
  const other = side ? 0 : 1, f = r.score[side], g = r.score[other], d = f - g, { us, them } = a, st = r.stats[side], ot = r.stats[other], out: Item[] = [], put = (key: string, w: number, line: string, head?: string) => { out.push({ key, w, line, ...(head && { head }) }); }, res = `${f}–${g}`, ends = d > 0 ? 'won' : d < 0 ? 'lost' : 'drew';
  const all = [...r.goals].sort((x, y) => x.minute - y.minute), at = (n: number): [number, number] => [all.slice(0, n).filter((q) => q.side === side).length, all.slice(0, n).filter((q) => q.side !== side).length], steps = all.map((_, i) => at(i + 1)), end = all.at(-1), whole = all.length === f + g;
  if (a.tie) {
    const { step, cup, through, extra, pens } = a.tie, into = ['the last 16', 'the quarter-finals', 'the semi-finals', 'the final'][step - 1], up = through ? us : them, no = through ? them : us;
    put('cup', step === 5 ? 99 : pens ? 96 : extra ? 89 : 46, pens ? `It was ${res} after extra time, and ${up} won ${Math.max(...pens)}–${Math.min(...pens)} on penalties.` : extra ? `It took extra time to decide it: ${up} won ${Math.max(f, g)}–${Math.min(f, g)}.` : step === 5 ? `${up} beat ${no} ${Math.max(f, g)}–${Math.min(f, g)} in the final.` : `${up} are in ${into}.`,
      step === 5 ? (through ? `${us} win the ${cup}` : `${us} lose the final`) : pens ? (through ? `${us} go through on penalties` : `${us} go out on penalties`) : through ? `${us} go through to ${into}` : `${us} are out of the ${cup}`);
  }
  const down = steps.toSorted((x, y) => x[0] - x[1] - (y[0] - y[1]))[0], up = steps.toSorted((x, y) => y[0] - y[1] - (x[0] - x[1]))[0], star = r.players.toSorted((x, y) => y.goals - x.goals)[0], best = r.players.toSorted((x, y) => y.rating - x.rating)[0], now = [...a.earlier, [f, g] as const];
  if (star && star.goals >= 2) put('star', star.goals >= 3 ? 95 : 62, star.goals === f ? `${star.name} scored ${f === 2 ? 'both' : `all ${num(f)}`} goals for ${us}.` : `${star.name} scored ${num(star.goals)} of ${own(us)} ${num(f)} goals.`, star.goals === 3 ? `Hat-trick for ${last(star.name)}` : `${cap(num(star.goals))} goals from ${last(star.name)}`);
  if (whole && end && end.minute >= 85) {
    const [x, y] = at(all.length - 1), mine = end.side === side;
    if (Math.abs(d) === 1 && mine === d > 0) put('late', mine ? 90 : 88, `It was ${x}–${y} until ${end.text} scored in minute ${end.minute}.`, mine ? `${last(end.text)} wins it in minute ${end.minute}` : `Late blow for ${us}`);
    else if (!d && !a.tie) put('late', 82, `${end.text} made it ${res} in minute ${end.minute}.`, mine ? `${last(end.text)} saves a point late on` : `${us} lose two points late on`);
  }
  if (whole && down && down[0] < down[1] && d > 0) put('turn', down[1] - down[0] > 1 ? 93 : 78, `${us} were ${down.join('–')} down and won ${res}.`, `${us} come from behind`);
  if (whole && up && up[0] > up[1] && d <= 0 && (up[0] - up[1] > 1 || d < 0)) put('turn', up[0] - up[1] > 1 ? 86 : 65, `${us} led ${up.join('–')} and ${ends} ${res}.`, `${us} let the lead slip`);
  if (a.crown === 'them' && d > 0) put('crown', 91, `${them} wore the Crown, so this win is worth four points.`, `${us} beat the club with the Crown`);
  if (a.crown === 'us' && d < 0) put('crown', 79, `${us} wore the Crown, so ${them} get four points for this.`, `${them} beat the club with the Crown`);
  const gap = Math.round(a.ovr[1]) - Math.round(a.ovr[0]);
  if (gap >= 4 && d > 0) put('paper', 84, `On paper ${them} are clearly the stronger team.`, `${us} surprise ${them}`);
  if (gap <= -4 && d < 0) put('paper', 70, `On paper ${us} are clearly the stronger team.`, `${us} slip up against ${them}`);
  if (Math.abs(d) >= 3) put('big', 74 + Math.abs(d), a.earlier.length >= 3 && a.earlier.every(([x, y]) => (x - y) * Math.sign(d) < Math.abs(d)) ? `It is ${own(us)} biggest ${d > 0 ? 'win' : 'defeat'} of the season.` : `${us} had ${st.sh} ${st.sh === 1 ? 'shot' : 'shots'}, ${them} ${ot.sh}.`, d > 0 ? `${us} sweep ${them} aside` : `Heavy defeat for ${us}`);
  const won = run(now, (x) => x > 0), lost = run(now, (x) => x < 0), dry = run(now, (x) => x <= 0), safe = run(now, (x) => x >= 0), wait = run(a.earlier, (x) => x <= 0);
  if (won >= 3) put('run', 50 + won * 5, `${us} have won their last ${num(won)} matches.`, `${cap(num(won))} wins in a row for ${us}`);
  else if (d > 0 && wait >= 3) put('run', 72, `It is ${own(us)} first win ${wait === a.earlier.length ? 'of the season' : `in ${num(wait + 1)} matches`}.`, `${us} win at last`);
  else if (lost >= 3) put('run', 60 + lost * 2, `${us} have lost their last ${num(lost)} matches.`, `${cap(num(lost))} defeats in a row for ${us}`);
  else if (dry >= 4) put('run', 55 + dry, `${us} have not won for ${num(dry)} matches.`, `Still no win for ${us}`);
  else if (safe >= 5) put('run', 48 + safe, `${us} have not lost for ${num(safe)} matches.`, `${us} stay unbeaten`);
  const off = r.players.find((p) => p.red); if (off) put('red', 64, `${off.name} was sent off.`, `${last(off.name)} sent off`); else if (ot.red) put('red', 45, `${them} finished with ${ot.red === 1 ? 'ten' : 'fewer than ten'} men.`);
  const worth = `${st.xg.toFixed(1)} goals’ worth against ${ot.xg.toFixed(1)}`;
  if (st.xg - ot.xg >= 0.6 && d < 0) put('luck', 63, `${us} had the better chances, ${worth}.`, `${us} pay for missed chances`);
  if (ot.xg - st.xg >= 0.6 && d > 0) put('luck', 58, `${them} had the better chances: ${us} made ${worth}.`, `${us} make their chances count`);
  const saves = ot.on - g, keeper = r.players.find((p) => p.slot === 'GK' && p.minutes >= 90); if (keeper && saves >= 5) put('saves', g ? 47 : 66, `${keeper.name} made ${num(saves)} saves.`, g ? undefined : `${last(keeper.name)} keeps ${them} out`);
  if (!f && !g) put('goals', 44, `${us} had ${st.sh} ${st.sh === 1 ? 'shot' : 'shots'}, ${them} ${ot.sh}. None went in.`, `No goals between ${us} and ${them}`);
  else if (f + g === 1 && end) put('goals', 34, `${end.text} scored the only goal in minute ${end.minute}.`, `One goal decides it`);
  else if (f && whole) { const names = [...new Set(all.filter((q) => q.side === side).map((q) => q.text))]; put('goals', 30, `${and(names)} scored for ${us}.`); }
  if (d > 0 && !g) put('sheet', 32, `${them} did not score.`);
  if (best) put('best', 25, `${best.name} was ${own(us)} best man, with a rating of ${best.rating.toFixed(1)}.`);
  put('shots', 20, `${us} had ${st.sh} ${st.sh === 1 ? 'shot' : 'shots'}, ${them} ${ot.sh}.`);
  put('plain', 10, `${r.attendance.toLocaleString('en-GB')} watched at ${a.ground}.`, d > 0 ? `${us} beat ${them}` : d < 0 ? `${them} too strong for ${us}` : `${us} and ${them} share the points`);
  return out.sort((x, y) => y.w - x.w);
}
/** What would say the same thing twice */
const SAME: Record<string, string[]> = { star: ['goals', 'best'], late: ['goals', 'turn'], turn: ['late'], big: ['shots'], goals: ['shots', 'star', 'sheet'], shots: ['goals', 'big'], saves: ['sheet', 'best'] };
/** `seed` with the round makes the choice of words the same each time it is read, and another one the week after */
export function paperOf(r: MatchReport, side: 0 | 1, a: Around, seed: number): PaperView {
  const items = itemsOf(r, side, a), top = items.find((i) => i.head)!, next = items.find((i) => i !== top && i.key !== top.key && !SAME[top.key]?.includes(i.key))!, pick = <T>(l: readonly T[]): T => l[(Math.abs(seed) + r.round) % l.length]!;
  const other = side ? 0 : 1, f = r.score[side], g = r.score[other], d = f - g, now = [...a.earlier, [f, g] as const], won = run(now, (x) => x > 0), lost = run(now, (x) => x < 0), dry = run(now, (x) => x <= 0), out = side === 1, played = now.length, soFar = a.settled ? '' : ' for now', has = (key: string) => items.find((i) => i.key === key);
  const fans = a.tie ? (a.tie.step === 5 ? (a.tie.through ? 'The cup is ours! Nobody is going home tonight.' : 'So close to the cup. Thank you for the ride.')
      : a.tie.pens ? (a.tie.through ? 'Penalties! Our hearts can’t take much more of this.' : 'Out on penalties. There is no crueller way.')
      : a.tie.through ? (a.brother ? `We knocked ${a.brother} out of the cup. That one stays with us.` : pick(['We’re through! Who’s next?', 'One round closer to the cup.'])) : a.brother ? `Knocked out by ${a.brother}. We will hear about it for months.` : pick(['Out of the cup. We had hoped for more.', 'No cup for us this year.']))
    : a.brother ? (d > 0 ? `We beat ${a.brother}. That one counts double for us.` : d < 0 ? `Losing to ${a.brother} hurts more than any other defeat.` : `A draw with ${a.brother}. Neither side can boast.`)
    : a.crown === 'them' && d > 0 ? 'We beat the club with the Crown. Four points!'
    : d > 0 && a.first && a.first[0] < a.first[1] ? `They beat us ${a.first[1]}–${a.first[0]} the first time. Now it’s even.`
    : d < 0 && a.first && a.first[0] < a.first[1] ? `Beaten by ${a.them} twice in one season.`
    : d > 0 && a.first && a.first[0] > a.first[1] ? `Two matches against ${a.them}, two wins.`
    : a.place === 1 && played >= 3 && d >= 0 ? `Top of the table${soFar}. We could get used to that.`
    : d > 0 && a.division === 2 && a.place <= 2 && played >= 5 ? `${cap(nth(a.place))}${soFar}, and the first two go up. We can dream.`
    : d <= 0 && a.division === 1 && a.place > a.of - 2 && played >= 5 ? `${cap(nth(a.place))}${soFar}, right at the bottom. We are worried.`
    : won >= 3 ? pick([`${cap(num(won))} wins in a row. Keep that team together.`, `${cap(num(won))} in a row. We can’t wait for the next one.`])
    : lost >= 3 ? pick([`${cap(num(lost))} defeats in a row. Something has to change.`, `${cap(num(lost))} in a row now. Our patience is wearing thin.`])
    : dry >= 4 ? `${cap(num(dry))} matches without a win. We need one badly.`
    : d >= 3 ? pick([`${cap(num(f))} goals! That was a joy to watch.`, `We’d pay to see that one again.`])
    : d <= -3 ? pick([`${cap(num(g))} goals against us. That was hard to watch.`, out ? 'A long way to travel for that.' : 'Not at home. Not like that.'])
    : d > 0 ? pick(out ? ['Three points away from home. We’ll take that anywhere.', 'It was worth the trip.', `Three points at ${a.ground}. Well done.`] : ['Three points at home. That’s how it should be.', 'We went home happy.', 'Same again next week, please.'])
    : !d ? pick(out ? ['A point away from home. It could be worse.', 'One point for the road.'] : ['Only a point at home. We wanted more.', 'A point is a point. But at home we want three.'])
    : pick(out ? ['All that way for nothing.', 'No points on the road. Put it right next time.'] : ['Beaten at home. We expect better.', 'Nothing to cheer today. Put it right next time.']);
  return { round: r.round, headline: top.head!, text: `${top.line} ${next.line}`, fans, ...(!a.brother && { says: saysOf(r, side, a, pick, has) }) };
}
function saysOf(r: MatchReport, side: 0 | 1, a: Around, pick: <T>(l: readonly T[]) => T, has: (key: string) => Item | undefined): string {
  const other = side ? 0 : 1, f = r.score[side], g = r.score[other], d = f - g, st = r.stats[side], ot = r.stats[other], edge = st.xg - ot.xg, c = r.kick?.counts, star = r.players.toSorted((x, y) => y.goals - x.goals)[0], end = [...r.goals].sort((x, y) => x.minute - y.minute).at(-1), saves = st.on - f, share = Math.round((st.pos / (st.pos + ot.pos || 1)) * 100);
  if (a.tie?.pens) return a.tie.through ? 'Nobody likes to go out on penalties. Well done to them.' : 'Penalties can go either way. My men kept calm.';
  if (d > 0) return star && star.goals >= 2 ? pick([`We never got hold of ${last(star.name)}.`, `${last(star.name)} was the difference. We had no answer to him.`])
    : has('late') && end ? `We were level until minute ${end.minute}. That hurts.`
    : edge <= -0.6 ? 'We had the better chances. We have to take them.'
    : c && c.high >= 18 ? `We lost the ball ${c.high} times near our own goal. That can’t happen.`
    : c && c.crosses[1] >= 8 ? `${cap(num(c.crosses[1]))} of their crosses found a man. We didn’t defend them well.`
    : has('red')?.head === undefined && has('red') ? 'The red card didn’t help us.'
    : edge >= 0.8 ? pick([`${a.us} deserved it. They had the better chances.`, 'They made more chances than we did. No complaints.']) : pick(['There wasn’t much in it. We’ll learn from it.', `It was close. Good luck to ${a.us}.`]);
  if (d < 0) return edge >= 0.6 ? 'They had the better chances. We were lucky today.'
    : saves >= 5 ? `My goalkeeper made ${num(saves)} saves. I owe him one.`
    : has('late') && end ? `We kept going, and in minute ${end.minute} it paid off.`
    : c && a.hunts && c.low >= 8 ? `We won the ball near their goal ${c.low} times. That is our game.`
    : share >= 58 ? `They had ${share}% of the ball. It didn’t worry us.`
    : d <= -3 ? 'I am proud of my team. That was a very good day.' : pick(['We worked hard for that. I’m pleased.', `${a.us} made it difficult. ${a.tie ? 'We are through, and that is what counts' : 'I’m happy with the points'}.`]);
  return Math.abs(edge) < 0.4 ? pick(['Neither side did enough to win. A draw is fair.', 'The chances were about even. I can live with a point.']) : edge > 0 ? 'They had the better chances. I’ll take the point.' : 'We had the better chances. We should have won.';
}
