/** One tactic against real AI managers. Part of the tactic finder (`finder.ts`). Pure: also runs in a browser, so nothing from Node here. */
import { type Actor, assistantSubs, forMatch, inConditions, isShape, type Lineup, makePlayer, manageMatch, type Match, pickLineup, playMatch, prepare, PRESETS, type PresetId, type Profile, readTactic, type Sheet, setPieces, settingsOf, SHIFT, type Side, sitOnBench, slotsOf, type System, type TacticFile, type Tactics, type TeamSheet, WITH_BALL, withBall } from '@bl/engine';
import { createRng, type Player, type Position, type Rng } from '@bl/shared';
import type { ImportedTeam } from './finder-export.ts';

/** Theirs. Ours is the same plus `gap`. */
export const LEVEL = 70;
export const STYLES = Object.keys(PRESETS) as PresetId[];
const BENCH: Position[] = ['GK', 'CB', 'RB', 'CM', 'LM', 'ST', 'ST'];
/** An ordinary manager: no habit is strong */
const ORDINARY = (philosophy: PresetId): Profile => ({ philosophy, risk: 0.5, thrift: 0.5, youth: 0.5, patience: 0.5, loyalty: 0.5, teaches: { Keeper: 0.5, Defence: 0.5, Midfield: 0.5, Attack: 0.5 } });

/** `tactic` is a file as the game loads it, or nothing: an AI manager on our side too, to see what better players are worth */
export interface Job { tactic?: string; /** the first match, and how many. The same number is always the same players, opponent and luck. */ from: number; n: number; gap: number; /** optional imported real squad */ team?: ImportedTeam }
export interface One { /** chances made and allowed, in expected goals */ xf: number; xa: number; gf: number; ga: number; /** how fresh our men are at the end */ energy: number; style: number }
export interface MappedSlot { slot: number; name: string; number: number; natural: Position; posIn: string; roleIn: string; posOut: string; roleOut: string; estimated: boolean }

/** Every starter is exactly as good as `level` in the place he is picked for: the tactic decides, not the squad */
function squadFor(rng: Rng, base: string, level: number, first: number): Player[] {
  return [...slotsOf(base).map((pos, i) => ({ ...makePlayer(rng, first + i, pos, level, 2026), number: i + 1 })), ...BENCH.map((pos, i) => ({ ...makePlayer(rng, first + 11 + i, pos, level - 6, 2026), number: i + 12 }))];
}
const lineupOf = (squad: Player[], s: { form: string; formIn?: string; base?: string }): Lineup => ({ ...pickLineup(squad, s)!, xi: squad.slice(0, 11), bench: squad.slice(11) });
/** `pickLineup` may order equal men differently, so who takes what is asked again for the eleven as it stands */
function takers(l: Lineup): Lineup {
  const top = (f: (p: Player) => number) => l.xi.reduce((a, p, i) => (i && (a < 1 || f(p) > f(l.xi[a]!)) ? i : a), 0);
  return { ...l, penalties: top((p) => p.attributes.finishing + p.attributes.composure * 0.5), corners: top((p) => p.attributes.crossing), captain: top((p) => p.attributes.leadership) };
}
const dressed = (p: Player) => inConditions(p, SHIFT.ordinary);

function managed(rng: Rng, k: number, level: number, first: number, against: { overall: number; last?: Partial<Tactics> & { form: string } }, home: boolean) {
  const style = STYLES[k % STYLES.length]!, forms = PRESETS[style].forms, form = forms[Math.floor(k / STYLES.length) % forms.length]!, squad = squadFor(rng, form, level, first), profile = ORDINARY(style);
  const system: System = WITH_BALL[style][form] ? withBall(squad, { preset: style, form }, rng.stream('shape')) : { preset: style, form }, l = takers(lineupOf(squad, system)), p = prepare(l, system, profile, level, against, home);
  const sheet: TeamSheet = { n: 'Them', fam: 60, tac: p.tactics, xi: l.xi.map((q, i) => ({ ...dressed(q), ask: p.asks.get(i) })), bench: l.bench.map(dressed) };
  return { sheet, mind: sitOnBench(profile, sheet.bench!) };
}
export class NotLegal extends Error {}
/** The game's own reader puts the file on a team, so what is played here is what the game would play */
export function ours(rng: Rng, text: string, level: number, team?: ImportedTeam): { sheet: TeamSheet; tactics: Tactics; read: Sheet; mapped?: MappedSlot[] } {
  // a file that is no tactic goes to the reader as well, which says what is wrong with it
  let base = '4-4-2'; try { const b = (JSON.parse(text) as Partial<TacticFile> | null)?.shape?.base; if (isShape(b)) base = b; } catch { /* the reader says so */ }
  const squad = team ? team.players.map((p) => p.player) : squadFor(rng, base, level, 1);
  const picked = team ? pickLineup(squad, { form: base }) : undefined;
  const l = takers(picked ?? lineupOf(squad, { form: base })), set = setPieces(l, PRESETS.balanced.plan), by = new Map(squad.map((p) => [p.id, p]));
  const estBy = new Map((team?.players ?? []).map((p) => [p.player.id, p.estimated]));
  const now = { form: base, formIn: base, base, style: 'balanced', xi: l.xi.map((p) => p.id), bench: l.bench.map((p) => p.id), captain: l.captain, penalties: l.penalties, corners: l.corners, plan: PRESETS.balanced.plan, roles: [], duty: [], rolesIn: [], dutyIn: [], asks: [], set: { cor: set.cor!, aim: set.aim!, wideFree: set.wideFree!, directFree: set.directFree!, defCorner: set.defCorner!, stayUp: set.stayUp! } } as Sheet;
  const r = readTactic(text, now, l.xi.map((p) => ({ id: p.id, q: forMatch(p) })));
  if ('problems' in r) throw new NotLegal(r.problems.join('; '));
  const asks = new Map(r.sheet.asks), tactics = settingsOf(r.sheet);
  const mapped: MappedSlot[] | undefined = team ? r.sheet.xi.map((id, i) => {
    const pl = by.get(id)!;
    return { slot: i, name: pl.name, number: pl.number, natural: pl.position, posIn: r.sheet.formIn[i] ?? '', roleIn: r.sheet.rolesIn[i] ?? '', posOut: r.sheet.form[i] ?? '', roleOut: r.sheet.roles[i] ?? '', estimated: estBy.get(id) ?? false };
  }) : undefined;
  return { sheet: { n: team?.club ?? 'Us', fam: 60, tac: tactics, xi: r.sheet.xi.map((id, i) => ({ ...dressed(by.get(id)!), ask: asks.get(i) })), bench: l.bench.map(dressed) }, tactics, read: r.sheet, ...(mapped ? { mapped } : {}) };
}
/** Maps a tactic JSON to the best starting XI from an imported real squad without playing a match. */
export function mapTacticToTeam(text: string, team: ImportedTeam): MappedSlot[] {
  const res = ours(createRng('map'), text, team.level, team);
  return res.mapped ?? [];
}
export function playOne(tactic: string | undefined, k: number, gap: number, team?: ImportedTeam): One {
  const rng = createRng(`finder/${k}`), us: Side = Math.floor(k / STYLES.length) % 2 ? 1 : 0, them = (1 - us) as Side;
  const baseLevel = team ? team.level : LEVEL;
  const oppLevel = baseLevel;
  const ownLevel = baseLevel + gap;
  const mine = tactic === undefined ? managed(rng.stream('us'), rng.int(0, 1e6), ownLevel, 1, { overall: oppLevel }, us === 0) : { ...ours(rng.stream('us'), tactic, ownLevel, team), mind: undefined };
  const theirs = managed(rng.stream('them'), k, oppLevel, 101, { overall: ownLevel, last: mine.sheet.tac }, them === 0), sheets = us ? [theirs.sheet, mine.sheet] : [mine.sheet, theirs.sheet], minds = us ? [theirs.mind, mine.mind] : [mine.mind, theirs.mind];
  // as `playReady` does it: an AI manager runs his own bench, ours is left to the assistant
  const hand = (t: Side) => (m: Match) => { const mind = minds[t]; if (mind) manageMatch(mind, m, t); else if (m.t % 300 < 60) assistantSubs(m, t, sheets[t]!.bench ?? []); };
  const m = playMatch({ home: sheets[0]!, away: sheets[1]!, seed: rng.stream('luck').int(1, 2 ** 31 - 1), neutral: true, record: false }, undefined, undefined, [hand(0), hand(1)]), men = m.P.filter((p: Actor) => p.t === us && p.slot > 0 && !p.came);
  return { xf: m.st[us].xg, xa: m.st[them].xg, gf: m.score[us], ga: m.score[them], energy: men.reduce((a, p) => a + p.cond, 0) / Math.max(1, men.length), style: k % STYLES.length };
}
export const playJob = (j: Job): One[] => Array.from({ length: j.n }, (_, i) => playOne(j.tactic, j.from + i, j.gap, j.team));
