/** Plays a league season round by round. Pure: the same world and seed always give the same season. */
import { createRng, type Player, type Position, type Rng } from '@bl/shared';
import { assistantSubs, playMatch } from '../match/match.ts';
import { TUNED, type Tunables } from '../match/tunables.ts';
import { jobsOf, pickedFor, shapeName } from '../match/formations.ts';
import type { Duty, RoleId } from '../match/roles.ts';
import type { Ask, Match, Shape, Side, SquadPlayer, Tactics, TeamSheet } from '../match/types.ts';
import { type Condition, type Lineup, lineupProblems, inConditions, pickLineup, rateTeam, teamSheet } from '../tactics/lineup.ts';
import { fitAt, overBoth } from '../players/ratings.ts';
import { conditionOf, type Scores, SHIFT, shiftOf, showingAt } from '../players/conditions.ts';
import { type Bench, chooseSystem, manageMatch, pickPhilosophy, prepare, type Report, sitOnBench, type System } from '../tactics/manager.ts';
import type { PresetId } from '../tactics/presets.ts';
import { type Fixture, makeFixtures } from './fixtures.ts';
import { ageAt, type Club, type World } from './generate.ts';
import { freshMemory, grow, jobName, LEARN, type Memory, ovrOf, PAIRS, type Pairs, pairKey, remember, scoresFor, type Setting, tonight, understanding, watch } from './memory.ts';
import { makeTable, type Result, type TableRow } from './table.ts';

export const DISCIPLINE = { secondYellow: 1, straightRed: 3, /** every fifth booking */ yellows: 5, yellowBan: 1 };
/** [what it is, matches out, share of injuries]. Fixed lengths until the full injury system in M5. */
export const INJURIES: [string, number, number][] = [['a knock', 1, 0.45], ['a muscle strain', 3, 0.35], ['ligament damage', 8, 0.16], ['a serious knee injury', 24, 0.04]];
/** share of lost energy won back between matches a week apart */
const RECOVERY = 0.88;

export interface PlayerSeason { energy: number; apps: number; goals: number; assists: number; yellows: number; reds: number; ratings: number; /** matches still to miss */ banned: number; injured: number; injury?: string; /** starts in a row, and his last five ratings */ run: number; recent: number[]; memory: Memory }
/** How a club is playing this season, and what its manager has decided */
export interface Bossed { system: System; philosophy: PresetId; strength: number; points: number; played: number; switched: boolean; systems: number; /** matches in this system: the formation without the ball, and the one with it if it was learned separately */ tenure: number; tenureIn?: number; last?: Report['last'] }
export interface Decision { round: number; club: number; what: string; why: string }
export interface Played extends Result { seed: number; match: Match; lineups: [Lineup, Lineup]; tactics: [Tactics, Tactics]; /** what every starter showed, against an ordinary day, in points */ shown: [number[], number[]] }
export interface Season { world: World; division: 1 | 2; clubs: Map<number, Club>; fixtures: Fixture[]; results: Result[]; players: Map<number, PlayerSeason>; round: number; injuries: number; suspensions: number; bosses: Map<number, Bossed>; decisions: Decision[]; pairs: Pairs; /** clubs run by people */ humans: readonly number[] }

/** A squad that has been together for a while: the strongest eleven know each other best */
function oldFriends(clubs: readonly Club[], rng: Rng): Pairs {
  const pairs: Pairs = new Map();
  for (const c of clubs) {
    const xi = new Set(pickLineup(c.squad, c.system)!.xi);
    for (let i = 0; i < c.squad.length; i++) for (let j = i + 1; j < c.squad.length; j++) {
      const a = c.squad[i]!, b = c.squad[j]!;
      pairs.set(pairKey(a.id, b.id), Math.max(PAIRS.floor, Math.min(PAIRS.most, rng.normal(xi.has(a) && xi.has(b) ? 62 : 45, 13) + (a.nationality === b.nationality ? 4 : 0))));
    }
  }
  return pairs;
}
export function startSeason(world: World, division: 1 | 2, humans: readonly number[] = []): Season {
  const clubs = world.clubs.filter((c) => c.division === division), rng = createRng(`${world.seed}/${world.year}/${division}`);
  const players = new Map(clubs.flatMap((c) => c.squad).map((p): [number, PlayerSeason] => [p.id, { energy: 100, apps: 0, goals: 0, assists: 0, yellows: 0, reds: 0, ratings: 0, banned: 0, injured: 0, run: 0, recent: [], memory: freshMemory() }]));
  const bosses = new Map(clubs.map((c): [number, Bossed] => [c.id, { system: c.system, philosophy: c.manager.philosophy, strength: rateTeam(pickLineup(c.squad, c.system)!).overall, points: 0, played: 0, switched: false, systems: 0, tenure: 14 }]));
  return { world, division, clubs: new Map(clubs.map((c) => [c.id, c])), fixtures: makeFixtures(clubs.map((c) => c.id), rng.stream('fixtures'), humans), results: [], players, round: 0, injuries: 0, suspensions: 0, bosses, decisions: [], pairs: oldFriends(clubs, rng.stream('pairs')), humans: humans.filter((id) => clubs.some((c) => c.id === id)) };
}
export const conditionIn = (s: Season) => (p: Player): Condition => {
  const x = s.players.get(p.id)!;
  return { energy: x.energy, injured: x.injured > 0, suspended: x.banned > 0 };
};
/** What a manager weighs besides rating: form, how many starts in a row, and a liking for young players */
export const ROTATION = { form: 0.8, startsBefore: 4, perStart: 0.5, most: 4, youth: 2 };
export const edgeIn = (s: Season, c: Club) => (p: Player): Condition => {
  const x = s.players.get(p.id)!, form = x.recent.length >= 3 ? Math.max(-2.5, Math.min(2.5, (x.recent.reduce((a, b) => a + b, 0) / x.recent.length - 6.7) * ROTATION.form)) : 0;
  const stale = p.position === 'GK' ? 0 : Math.min(ROTATION.most, Math.max(0, x.run - ROTATION.startsBefore) * ROTATION.perStart), young = c.manager.youth > 0.6 && ageAt(p, s.world.year) <= 21 ? ROTATION.youth : 0;
  return { ...conditionIn(s)(p), edge: form - stale + young + (ovrOf(p, x.memory) - p.ability) };
};
/** A shape in words, such as "4-4-2" or "4-4-2, and 4-2-4 with the ball" */
export const describe = (x: Shape): string => { const a = shapeName(x.form), b = shapeName(x.formIn ?? x.form); return a === b ? a : `${a}, and ${b} with the ball`; };
/** Whether two shapes are the same for the men who play them, in each phase */
export const sameShape = (a: Shape, b: Shape): [boolean, boolean] => [a.form === b.form, (a.formIn ?? a.form) === (b.formIn ?? b.form)];
/** Matches a team counts as having played in a system. A new formation costs half of what it knew of that one, a new style half of both. */
export function knows(b: Pick<Bossed, 'system' | 'tenure' | 'tenureIn'>, next: Shape & { preset: PresetId }): [number, number] {
  const [out, into] = sameShape(b.system, next), style = b.system.preset === next.preset, both = [b.tenure, b.tenureIn ?? b.tenure] as const;
  return [style && out ? both[0] : Math.floor(both[0] / 2), style && into ? both[1] : Math.floor(both[1] / 2)];
}
/** Plan 3.1: a new philosophy at most once a season, after a long enough run well below what the squad should manage */
function review(s: Season, average: number): void {
  for (const [id, b] of s.bosses) {
    const c = s.clubs.get(id)!, should = Math.max(0.6, Math.min(2.4, 1.37 + (b.strength - average) * 0.075));
    if (s.humans.includes(id) || b.switched || b.played < 8 + Math.round(c.manager.patience * 8) || b.points / b.played >= 0.8 * should) continue;
    const rng = createRng(`${s.world.seed}/${s.world.year}/${s.division}/review/${id}/${s.round}`);
    b.switched = true;
    b.philosophy = pickPhilosophy(rng, 52 + (b.strength - average) * 4, b.philosophy); // by strength within the division: a strong squad does not turn to a low block
    const next = chooseSystem(c.squad, b.philosophy, rng);
    s.decisions.push({ round: s.round, club: id, what: `${b.system.preset}, ${describe(b.system)} to ${next.preset}, ${describe(next)}`, why: `${b.points} points from ${b.played} matches` });
    if (next.preset !== b.system.preset || next.form !== b.system.form || next.formIn !== b.system.formIn) b.systems++;
    b.system = next;
    b.tenure = 0; b.tenureIn = 0;
  }
}
/** Swaps a starter for a man on the bench when the whole eleven would show more. He sees what the lineup screen shows everybody. */
export const SWAPS = { most: 2, worth: 1.5 };
export function improve(l: Lineup, settingOf: (l: Lineup) => Setting, of: (p: Player) => Condition, memory: (id: number) => Memory): Lineup {
  const base = settingOf(l), jobs = jobsOf(l), places = pickedFor(l), value = (xi: Player[]) => tonight({ ...base, xi }).reduce((sum, x, i) => {
    const p = xi[i]!, k = of(p), taste = (k.edge ?? 0) - (ovrOf(p, memory(p.id)) - p.ability);
    return sum + overBoth(jobs[i]!, (pos) => showingAt(p, x.shift, pos) * fitAt(p, pos)) * (0.72 + (0.28 * (k.energy ?? 100)) / 100) + taste;
  }, 0);
  let best = l, score = value(l.xi);
  for (let n = 0; n < SWAPS.most; n++) {
    let next: Lineup | undefined, top = score + SWAPS.worth;
    for (let i = 1; i < 11; i++) for (const b of best.bench) {
      if (b.position === 'GK' || overBoth(jobs[i]!, (pos) => fitAt(b, pos)) < 0.82 || overBoth(places[i]!, (pos) => fitAt(b, pos)) < 0.82) continue;
      const xi = best.xi.slice(); xi[i] = b;
      const v = value(xi);
      if (v > top) { top = v; next = { ...best, xi, bench: best.bench.map((q) => (q === b ? best.xi[i]! : q)) }; }
    }
    if (!next) break;
    best = next; score = top;
  }
  return best;
}
/** Known scorers are watched from kickoff: goals a match before opponents plan for him, and shots' worth of attention for each goal a match above that */
export const SCOUTED = { from: 0.45, per: 6.5 };
function learn(s: Season, id: number, opponent: number, match: Match, t: Side, x: Setting, dressed: { p: Player; slot: number | undefined; scores: Scores; shift: number; partner?: number }[]): void {
  const c = s.clubs.get(id)!, seen = new Map(watch(match, t).map((v) => [v.id, v])), edge = s.bosses.get(id)!.strength - s.bosses.get(opponent)!.strength, tonightOf = new Map(dressed.map((d) => [d.p.id, d])), jobs = jobsOf(x);
  for (const p of c.squad) {
    const own = s.players.get(p.id)!, m = own.memory, d = tonightOf.get(p.id), v = seen.get(p.id), slot = d?.slot, last = own.recent.at(-1);
    // backed after a poor match, or left out: only when he could have played
    m.trust += (0.5 - m.trust) * 0.06;
    if (last !== undefined && last < LEARN.poor && !own.injured && !own.banned) m.trust = Math.max(0, Math.min(1, m.trust + (slot !== undefined ? LEARN.trust : -LEARN.distrust)));
    const scores = d?.scores ?? scoresFor(p, undefined, x), over = (d?.shift ?? shiftOf(p.needs, scores)) - SHIFT.ordinary, [pos, posIn]: [Position, Position] = slot === undefined ? [p.position, p.position] : jobs[slot]!;
    m.scores = scores;
    if (v && v.minutes >= 20) {
      remember(m, v, [pos, posIn], slot === undefined ? undefined : jobName(posIn, (x.rolesIn ?? x.roles)[slot]!, pos), edge);
      m.seen++; m.partner = d?.partner;
      m.now += (over - m.now) * LEARN.now;
      m.history.push({ round: s.round, over, scores });
      if (m.seen >= 3) { m.best = Math.max(m.best, m.now); m.worst = Math.min(m.worst, m.now); }
    } else { m.belief *= 0.92; m.now += (over - m.now) * LEARN.idle; }
  }
  const on = [...seen.values()].filter((v) => v.minutes >= 20), together: number[][] = [];
  for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) together.push([on[i]!.id, on[j]!.id, Math.min(on[i]!.minutes, on[j]!.minutes) / 90]);
  grow(s.pairs, together, c.squad.map((p) => p.id));
  const b = s.bosses.get(id)!;
  b.tenure++;
  if (b.tenureIn !== undefined) b.tenureIn++;
}
/** How big a match is: neighbours in the table, and the last weeks. The same for strong and weak clubs. */
export function stageOf(s: Season, a: number, b: number): number {
  const order = s.round > 5 ? tableOf(s).map((r) => r.club) : [...s.bosses].sort((x, y) => y[1].strength - x[1].strength).map(([id]) => id), gap = Math.abs(order.indexOf(a) - order.indexOf(b));
  return Math.min(1, 0.2 + (gap <= 3 ? 0.45 : gap <= 6 ? 0.2 : 0) + 0.3 * (s.round / 38));
}
/** What a person has decided for his club's next match */
export interface Choice { lineup: Lineup; tactics: Tactics; asks: Map<number, Ask[]>; style: PresetId }
interface Dressed { scores: Scores; shift: number; partner?: number }
/** A match that is ready to kick off */
export interface Ready extends Fixture { seed: number; lineups: [Lineup, Lineup]; tactics: [Tactics, Tactics]; sheets: [TeamSheet, TeamSheet]; /** an AI manager's plan for each bench. A club run by a person has none. */ minds: [Bench?, Bench?]; settings: [Setting, Setting]; conditions: [Dressed[], Dressed[]]; waiting: [Dressed[], Dressed[]] }
/** The two formations count the same */
export const tenureOf = (b: Pick<Bossed, 'tenure' | 'tenureIn'>): number => (b.tenure + (b.tenureIn ?? b.tenure)) / 2;
export const plainSetting = (s: Season, id: number, c: Choice, stage: number): Setting => ({ xi: c.lineup.xi, form: c.lineup.form, roles: c.tactics.roles as RoleId[], duty: c.tactics.duty as Duty[], formIn: c.lineup.formIn, rolesIn: c.tactics.rolesIn as RoleId[] | undefined, dutyIn: c.tactics.dutyIn as Duty[] | undefined, asks: c.asks, memory: (p) => s.players.get(p)!.memory, pairs: s.pairs, tenure: tenureOf(s.bosses.get(id)!), level: rateTeam(c.lineup).overall, stage, style: c.style, ment: c.tactics.ment, teaches: s.clubs.get(id)!.manager.teaches });
/** Sets up every match of the next round. Clubs in `choices` play what their manager chose; the rest decide for themselves. */
export const openRound = (s: Season, choices: ReadonlyMap<number, Choice> = new Map()): Ready[] => { beginRound(s); return readyMatches(s, s.fixtures.filter((x) => x.round === s.round), choices); };
/** A new round begins: the AI managers look at how things are going */
export function beginRound(s: Season): void {
  s.round++;
  review(s, [...s.bosses.values()].reduce((a, b) => a + b.strength, 0) / s.bosses.size);
}
/** Sets up some matches of the round that has begun, with the clubs as they are now. A round can be played in parts, one kick-off time after another. */
export function readyMatches(s: Season, fixtures: readonly Fixture[], choices: ReadonlyMap<number, Choice> = new Map()): Ready[] {
  const of = conditionIn(s);
  for (const [id, c] of choices) {
    // a new style or shape has to be learned: half of what the team knew still helps
    const b = s.bosses.get(id)!, next: System = { preset: c.style, form: c.lineup.form, formIn: c.lineup.formIn ?? c.lineup.form, base: c.lineup.base };
    if (b.system.preset !== c.style || sameShape(b.system, next).includes(false)) { [b.tenure, b.tenureIn] = knows(b, next); b.systems++; }
    b.system = next;
    b.strength = rateTeam(c.lineup).overall;
  }
  return fixtures.map((f) => {
    const rng = createRng(`${s.world.seed}/${s.world.year}/${s.division}/${f.round}/${f.home}`), seed = rng.int(1, 2 ** 31 - 1);
    const pick = (id: number): Lineup => {
      const c = s.clubs.get(id)!, l = choices.get(id)?.lineup ?? pickLineup(c.squad, s.bosses.get(id)!.system, edgeIn(s, c));
      if (!l) throw new Error(`${c.name} cannot field eleven players in round ${s.round}`);
      const wrong = lineupProblems(l, c.squad, of);
      if (wrong.length) throw new Error(`${c.name} picked an illegal team: ${wrong.join(', ')}`);
      return l;
    };
    const lineups: [Lineup, Lineup] = [pick(f.home), pick(f.away)], ids = [f.home, f.away] as const, stage = stageOf(s, f.home, f.away);
    const planFor = (t: Side) => {
      const own = choices.get(ids[t]), b = s.bosses.get(ids[t])!, them = s.bosses.get(ids[1 - t]!)!;
      return own ? { tactics: own.tactics, asks: own.asks, changes: [] } : prepare(lineups[t], b.system, s.clubs.get(ids[t])!.manager, rateTeam(lineups[t]).overall, { overall: them.strength, last: them.last }, t === 0);
    };
    const settingFor = (t: Side, l: Lineup, plan: ReturnType<typeof planFor>): Setting => plainSetting(s, ids[t], { lineup: l, tactics: plan.tactics, asks: plan.asks, style: s.bosses.get(ids[t])!.system.preset }, stage);
    // the first choice goes by recent level. Then he looks at what this eleven would show together, and makes up to two changes.
    for (const t of [0, 1] as const) if (!choices.has(ids[t])) { const c = s.clubs.get(ids[t])!; lineups[t] = improve(lineups[t], (l) => settingFor(t, l, planFor(t)), edgeIn(s, c), (id) => s.players.get(id)!.memory); }
    const plans = ([0, 1] as const).map(planFor);
    plans.forEach((ready, t) => { for (const what of ready.changes) s.decisions.push({ round: s.round, club: ids[t]!, what, why: 'next opponent' }); });
    const settings = ([0, 1] as const).map((t) => settingFor(t, lineups[t], plans[t]!)) as [Setting, Setting];
    const conditions = settings.map(tonight) as [Dressed[], Dressed[]], waiting = settings.map((x, t) => lineups[t]!.bench.map((p): Dressed => { const scores = scoresFor(p, undefined, x); return { scores, shift: shiftOf(p.needs, scores) }; })) as [Dressed[], Dressed[]];
    const sheets = ([0, 1] as const).map((t) => {
      const l = lineups[t], sheet = teamSheet(s.clubs.get(ids[t])!.name, l, of, 60, plans[t]!.tactics, plans[t]!.asks), all = [...l.xi, ...l.bench];
      const dress = (p: Player, x: Dressed, ask?: Ask[]): SquadPlayer => {
        const own = s.players.get(p.id)!, rate = own.apps >= 5 ? own.goals / own.apps : 0;
        return { ...inConditions(p, x.shift, of(p)), ask, known: Math.min(3, Math.max(0, rate - SCOUTED.from) * SCOUTED.per), partner: conditionOf(p.needs.main) === 'people' ? x.partner : undefined, knows: Object.fromEntries(all.filter((q) => q !== p).map((q) => [q.id, 0.5 + (understanding(s.pairs, p.id, q.id) - PAIRS.ordinary) / 100])) };
      };
      return { ...sheet, xi: l.xi.map((p, i) => dress(p, conditions[t]![i]!, plans[t]!.asks.get(i))), bench: l.bench.map((p, i) => dress(p, waiting[t]![i]!)) };
    }) as [TeamSheet, TeamSheet];
    const minds = ([0, 1] as const).map((t) => (choices.has(ids[t]) ? undefined : sitOnBench(s.clubs.get(ids[t])!.manager, sheets[t]!.bench ?? []))) as [Bench?, Bench?];
    return { ...f, seed, lineups, tactics: plans.map((p) => ({ ...p.tactics })) as [Tactics, Tactics], sheets, minds, settings, conditions, waiting };
  });
}
/** What a match needs to be played anywhere, also in another thread */
export type Job = Pick<Ready, 'seed' | 'sheets' | 'minds'>;
/** Plays one prepared match from start to finish. A club without an AI manager leaves its changes to an assistant. */
export function playReady(r: Job, tunables: Tunables = TUNED): Match {
  const hand = (t: Side) => { const mind = r.minds[t]; return (m: Match) => { if (mind) manageMatch(mind, m, t); else if (m.t % 300 < 60) assistantSubs(m, t, r.sheets[t].bench ?? []); }; };
  return playMatch({ home: r.sheets[0], away: r.sheets[1], seed: r.seed }, tunables, undefined, [hand(0), hand(1)]);
}
/** Plays the next round and returns its matches */
export const playRound = (s: Season, tunables: Tunables = TUNED, record = false): Played[] => closeRound(s, openRound(s).map((ready) => ({ ready, match: playReady(ready, tunables) })), record);
/** Everything that follows from the matches of a round: what players learned, energy, injuries, cards, results */
export function closeRound(s: Season, games: readonly { ready: Ready; match: Match }[], record = false): Played[] {
  const played: Played[] = [];
  for (const { ready, match } of games) {
    const { round, home, away, seed, lineups, tactics, settings, conditions, waiting } = ready, ids = [home, away] as const;
    played.push({ round, home, away, seed, match, lineups, tactics, score: [...match.score], shown: conditions.map((c) => c.map((x) => x.shift - SHIFT.ordinary)) as [number[], number[]] });
    // what everybody takes from it, before the energy and discipline below
    for (const t of [0, 1] as const) learn(s, ids[t], ids[1 - t]!, match, t, settings[t], [...lineups[t].xi.map((p, i) => ({ p, slot: i, ...conditions[t][i]! })), ...lineups[t].bench.map((p, i) => ({ p, slot: undefined, ...waiting[t][i]! }))]);
    if (!record) match.rec.length = 0;
  }
  // everybody at these clubs who missed this round is a match closer to coming back, and everybody rests. Every club plays once a round, so the round can be closed in parts.
  const here = [...new Set(games.flatMap((g) => [g.ready.home, g.ready.away]))].flatMap((id) => s.clubs.get(id)!.squad.map((p) => s.players.get(p.id)!));
  for (const x of here) { if (x.injured) x.injured--; if (x.banned) x.banned--; }
  for (const g of played) {
    const started = new Set(g.lineups.flatMap((l) => l.xi).map((p) => p.id));
    for (const id of [g.home, g.away]) for (const p of s.clubs.get(id)!.squad) { const x = s.players.get(p.id)!; x.run = started.has(p.id) ? x.run + 1 : 0; }
    for (const t of [0, 1] as const) {
      const b = s.bosses.get(t ? g.away : g.home)!, d = g.score[t] - g.score[1 - t]!, { form, formIn, ment, width, tempo, pass, press, line, compact, win, lose } = g.tactics[t];
      b.points += d > 0 ? 3 : d === 0 ? 1 : 0; b.played++; b.last = { form, formIn, ment, width, tempo, pass, press, line, compact, win, lose };
    }
    const rng = createRng(g.seed).stream('after');
    for (const a of [...g.match.P, ...g.match.gone]) {
      const x = s.players.get(a.q.id!)!;
      x.apps++; x.goals += a.g; x.assists += a.a; x.ratings += a.rt; x.recent = [...x.recent.slice(-4), a.rt]; x.energy = a.cond;
      const ban = a.sent === 'straight' ? DISCIPLINE.straightRed : a.sent ? DISCIPLINE.secondYellow : 0;
      if (ban) { x.reds++; x.banned = ban; }
      else if (a.yel && ++x.yellows % DISCIPLINE.yellows === 0) x.banned = DISCIPLINE.yellowBan;
      if (x.banned) s.suspensions++;
      if (a.hurt) {
        let roll = rng.next();
        const [name, length] = INJURIES.find(([, , share]) => (roll -= share) < 0) ?? INJURIES[0]!;
        x.injured = length; x.injury = name; s.injuries++;
      }
    }
    s.results.push({ round: g.round, home: g.home, away: g.away, score: g.score });
  }
  for (const x of here) x.energy = 100 - (100 - x.energy) * (1 - RECOVERY);
  return played;
}
export const tableOf = (s: Season): TableRow[] => makeTable([...s.clubs.keys()], s.results);
export const lastRound = (s: Season): number => s.fixtures.at(-1)!.round;
