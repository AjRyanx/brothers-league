/** A tactic as a file: everything a team sheet says that does not depend on who the players are, so it can be kept, sent to a brother or written by hand. The format is described in `docs/tactic-files.md`. Pure: text in, team sheet out. */
import { PATTERNS, castIdeas, type Far, type Idea, type IdeaId, whoDoes } from '../match/attack.ts';
import { extraMen } from '../match/build.ts';
import { isShape, shapeName, slotsOf, worthIn } from '../match/formations.ts';
import { type Duty, type RoleId, ROLES, rolesFor } from '../match/roles.ts';
import type { Ask, Formation, SquadPlayer, Tactics } from '../match/types.ts';
import { type Sheet, settingsOf } from '../world/choice.ts';
import { placesFor } from './calls.ts';
import { type Plan, type PresetId, PRESETS } from './presets.ts';

export const FILE_FORMAT = 'brothers-league-tactic';
export interface FileRole { /** only a check: what his spot is called */ position?: string; role: RoleId; duty?: Duty }
export interface FilePlayer { slot: number; withBall: FileRole; withoutBall: FileRole; /** near their goal: 0 stays back, 1 supports, 2 joins in, 3 into the box. Left out: his role decides. */ goes?: Far; /** his own spot near their goal */ spot?: number; instructions?: Extract<Ask, string>[] }
export interface TacticFile {
  format: typeof FILE_FORMAT; version: 1; name: string; notes?: string; style: PresetId;
  shape: { base: Formation; withBall: Formation; withoutBall: Formation };
  players: FilePlayer[];
  instructions: Partial<Omit<Plan, 'ideas' | 'watch'>>;
  ideas?: { id: IdeaId; often: boolean; who?: number | 'any' }[];
  setPieces?: Partial<Sheet['set']> & { captain?: number; corners?: number; penalties?: number };
}

const three = [0, 1, 2] as const;
/** Every value each instruction can have. A test holds this against the words on the screen. */
export const FILE_VALUES = {
  ment: [-1, -0.5, 0, 0.5, 1], width: three, tempo: three, pass: three, press: three, line: three, compact: three,
  win: ['counter', 'keep'], lose: ['press', 'regroup'],
  keeperBall: ['short', 'mixed', 'long'], extra: ['none', 'mid', 'back', 'two'], pressed: ['through', 'mixed', 'over'], way: ['left', 'flanks', 'any', 'middle', 'right'], switches: three, takeOn: three,
  patience: three, crossFrom: ['early', 'any', 'line'], crossKind: ['high', 'low', 'cut', 'any'], crossAim: ['near', 'far', 'any'], longShots: three, backsStay: [true, false],
  start: ['high', 'mid', 'low'], push: ['left', 'in', 'any', 'out', 'right'], trigger: ['always', 'slip', 'wide', 'middle'], marking: ['space', 'near', 'men'], theirs: ['stop', 'any', 'box'], trap: [true, false],
} as const satisfies Record<string, readonly unknown[]>;
/** An instruction that must be in every file */
export const FILE_REQUIRED = ['ment', 'width', 'tempo', 'pass', 'press', 'line', 'compact', 'win', 'lose'] as const;
export const FILE_SET_PIECES = { cor: ['near', 'mid', 'far', 'keeper', 'edge', 'short'], wideFree: ['near', 'far', 'short'], directFree: ['shoot', 'layoff'], defCorner: ['man', 'zonal', 'mixed'], hold: [0, 1, 2, 3], stayUp: three } as const;
/** Personal instructions, and those that cannot go together */
export const FILE_ASKS = ['shoot more', 'shoot less', 'simple', 'risk', 'wide', 'inside', 'behind', 'short', 'roam', 'hard', 'feet'] as const;
export const FILE_CLASHES: readonly (readonly [Ask, Ask])[] = [['shoot more', 'shoot less'], ['simple', 'risk'], ['wide', 'inside'], ['wide', 'roam'], ['behind', 'short'], ['hard', 'feet']];
/** Slots in the instructions: the man who helps at the back, the second one, and who leads the break */
const MEN = ['extraWho', 'extraWho2', 'leads'] as const;
const SHAPE_KEYS = ['high', 'deep'] as const;

/** The team on the board as a file */
export function tacticFile(x: Sheet, name: string, notes?: string): TacticFile {
  const asks = new Map(x.asks), into = slotsOf(x.formIn), out = slotsOf(x.form);
  const instructions = Object.fromEntries(Object.entries(x.plan).filter(([k, v]) => v !== undefined && k !== 'ideas' && k !== 'watch' && !(k === 'swaps' && !(v as unknown[]).length))) as TacticFile['instructions'];
  return {
    format: FILE_FORMAT, version: 1, name, ...(notes && { notes }), style: x.style,
    shape: { base: x.base, withBall: x.formIn, withoutBall: x.form },
    players: into.map((position, slot): FilePlayer => {
      const mine = (asks.get(slot) ?? []).filter((a): a is Extract<Ask, string> => (FILE_ASKS as readonly unknown[]).includes(a)), goes = x.far?.[slot], spot = x.near?.[slot];
      return { slot, withBall: { position, role: x.rolesIn[slot]!, duty: x.dutyIn[slot]! }, withoutBall: { position: out[slot]!, role: x.roles[slot]!, duty: x.duty[slot]! }, ...(goes !== undefined && goes !== null && { goes }), ...(spot && { spot }), ...(mine.length && { instructions: mine }) };
    }),
    instructions,
    ideas: (x.plan.ideas ?? []).map((i) => ({ id: i.id, often: i.often, ...(i.any ? { who: 'any' as const } : i.who !== undefined && { who: i.who }) })),
    setPieces: { captain: x.captain, corners: x.corners, penalties: x.penalties, ...x.set },
  };
}

/** One man at a time can leave a winger in midfield: change places two at a time for as long as the eleven gets better */
function settled(xi: number[], shape: Sheet, men: readonly { id: number; q: SquadPlayer }[]): number[] {
  const out = xi.slice(), who = new Map(men.map((m) => [m.id, m.q])), at = (id: number, slot: number) => worthIn(who.get(id)!, shape, slot);
  for (let changed = true, round = 0; changed && round < 20; round++) {
    changed = false;
    for (let a = 1; a < 11; a++) for (let b = a + 1; b < 11; b++) if (at(out[b]!, a) + at(out[a]!, b) > at(out[a]!, a) + at(out[b]!, b) + 1e-9) { [out[a], out[b]] = [out[b]!, out[a]!]; changed = true; }
  }
  return out;
}

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (v: readonly unknown[]) => v.map((x) => JSON.stringify(x)).join(', ');
export type Read = { sheet: Sheet; name: string; /** things that are allowed but will not do what the file seems to say */ notes: string[] } | { problems: string[] };
/**
 * A file put onto a team sheet. The eleven and the bench stay; the men are moved to where they suit the new shapes best.
 * Never trusts what it is given, and says everything that is wrong in words that say how to put it right.
 */
export function readTactic(text: string, now: Sheet, /** the eleven on the sheet, the keeper first */ men: readonly { id: number; q: SquadPlayer }[]): Read {
  if (text.length > 40_000) return { problems: ['The file is too big to be a tactic'] };
  let file: unknown;
  try { file = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) { return { problems: [`This is not valid JSON: ${(e as Error).message}`] }; }
  const bad: string[] = [];
  if (!object(file) || file.format !== FILE_FORMAT) return { problems: [`This is not a tactic file: "format" must be "${FILE_FORMAT}"`] };
  if (file.version !== 1) return { problems: ['"version" must be 1'] };
  const only = (o: Record<string, unknown>, where: string, keys: readonly string[]) => { for (const k of Object.keys(o)) if (!keys.includes(k)) bad.push(`${where}: there is no "${k}". Allowed: ${keys.join(', ')}`); };
  const oneOf = (v: unknown, of: readonly unknown[], where: string) => { if (!of.includes(v)) bad.push(`${where} is ${JSON.stringify(v) ?? 'missing'}. Allowed: ${list(of)}`); };
  const outfield = (v: unknown, where: string) => { if (!(Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 10)) bad.push(`${where} must be a slot from 1 to 10`); };
  only(file, 'The file', ['format', 'version', 'name', 'notes', 'style', 'shape', 'players', 'instructions', 'ideas', 'setPieces']);
  const name = typeof file.name === 'string' ? file.name.trim().slice(0, 30) : '';
  if (!name) bad.push('"name" is missing');
  oneOf(file.style, Object.keys(PRESETS), '"style"');
  const shape = object(file.shape) ? file.shape : {};
  only(shape, '"shape"', ['base', 'withBall', 'withoutBall']);
  for (const k of ['base', 'withBall', 'withoutBall']) if (!isShape(shape[k])) bad.push(`"shape.${k}" is not a formation: use a ready-made name, or ten different spots in slot order such as "11 12 14 15 23 32 34 43 51 54"`);
  if (bad.length) return { problems: bad };
  const form = shape.withoutBall as Formation, formIn = shape.withBall as Formation, base = shape.base as Formation;
  const slots = { withBall: slotsOf(formIn), withoutBall: slotsOf(form) };

  const players = Array.isArray(file.players) ? file.players : [];
  if (players.length !== 11 || !players.every(object) || new Set(players.map((p) => p.slot)).size !== 11 || !players.every((p) => Number.isInteger(p.slot) && (p.slot as number) >= 0 && (p.slot as number) <= 10)) return { problems: ['"players" needs eleven entries, one for each slot 0 to 10'] };
  const rolesIn: RoleId[] = [], dutyIn: Duty[] = [], roles: RoleId[] = [], duty: Duty[] = [], far: (Far | null)[] = Array(11).fill(null), near: (number | null)[] = Array(11).fill(null), asks: [number, Ask[]][] = [];
  for (const p of players as Record<string, unknown>[]) {
    const i = p.slot as number, at = `Slot ${i}`;
    only(p, at, ['slot', 'withBall', 'withoutBall', 'goes', 'spot', 'instructions']);
    for (const [key, into, duties] of [['withBall', rolesIn, dutyIn], ['withoutBall', roles, duty]] as const) {
      const r = object(p[key]) ? p[key] : {}, pos = slots[key][i]!, may = rolesFor(pos, key === 'withBall'), where = `${at} ${key}`;
      only(r, where, ['position', 'role', 'duty']);
      if (r.position !== undefined && r.position !== pos) bad.push(`${where}: "position" says ${String(r.position)}, but this formation puts slot ${i} at ${pos}`);
      if (!may.includes(r.role as RoleId)) { bad.push(`${where}: ${JSON.stringify(r.role) ?? 'no role'} is not a role for ${pos} ${key === 'withBall' ? 'with' : 'without'} the ball. Allowed: ${list(may)}`); continue; }
      const role = r.role as RoleId, can = ROLES[role].duties;
      into[i] = role;
      duties[i] = (r.duty ?? (can.includes(0) ? 0 : can[0])) as Duty;
      if (!can.includes(duties[i]!)) bad.push(`${where}: "${role}" cannot have duty ${JSON.stringify(r.duty)}. Allowed: ${list(can)}`);
    }
    if (p.goes !== undefined) { oneOf(p.goes, [0, 1, 2, 3], `${at} "goes"`); if (i === 0) bad.push('Slot 0 is the goalkeeper: he has no "goes"'); else far[i] = p.goes as Far; }
    if (p.spot !== undefined && p.spot !== 0) { if (i === 0 || !(Number.isInteger(p.spot) && (p.spot as number) >= 11 && (p.spot as number) <= 55 && (p.spot as number) % 10 >= 1 && (p.spot as number) % 10 <= 5)) bad.push(`${at} "spot" must be row then lane, 11 to 55, each digit 1 to 5, and not for the goalkeeper`); else near[i] = p.spot as number; }
    if (p.instructions !== undefined) {
      const mine = Array.isArray(p.instructions) ? (p.instructions as Ask[]) : [];
      if (!Array.isArray(p.instructions) || new Set(mine).size !== mine.length) bad.push(`${at}: "instructions" must be a list without repeats`);
      for (const a of mine) oneOf(a, FILE_ASKS, `${at} instruction`);
      for (const [a, b] of FILE_CLASHES) if (mine.includes(a) && mine.includes(b)) bad.push(`${at}: "${String(a)}" and "${String(b)}" cancel each other out`);
      if (i === 0 && mine.length) bad.push('Slot 0 is the goalkeeper: he takes no personal instructions');
      if (mine.length) asks.push([i, mine]);
    }
  }
  if (new Set(near.filter(Boolean)).size !== near.filter(Boolean).length) bad.push('Two men have the same "spot"');

  const told = object(file.instructions) ? file.instructions : {};
  only(told, '"instructions"', [...Object.keys(FILE_VALUES), ...SHAPE_KEYS, ...MEN, 'swaps']);
  for (const k of FILE_REQUIRED) if (told[k] === undefined) bad.push(`"instructions.${k}" is missing. Allowed: ${list(FILE_VALUES[k])}`);
  for (const [k, of] of Object.entries(FILE_VALUES)) if (told[k] !== undefined) oneOf(told[k], of, `"instructions.${k}"`);
  for (const k of SHAPE_KEYS) if (told[k] !== undefined && !isShape(told[k])) bad.push(`"instructions.${k}" is not a formation`);
  for (const k of MEN) if (told[k] !== undefined) outfield(told[k], `"instructions.${k}"`);
  const swaps = told.swaps ?? [];
  if (!Array.isArray(swaps) || !swaps.every((p) => Array.isArray(p) && p.length === 2 && p[0] !== p[1] && p.every((n) => Number.isInteger(n) && n >= 1 && n <= 10)) || new Set(swaps.map((p) => [...(p as number[])].sort((a, b) => a - b).join())).size !== swaps.length) bad.push('"instructions.swaps" is a list of pairs of different slots from 1 to 10, each pair once, such as [[9, 10]]');

  const wanted = file.ideas === undefined ? [] : Array.isArray(file.ideas) ? file.ideas : (bad.push('"ideas" must be a list'), []);
  const ideas: Idea[] = [];
  for (const [n, raw] of (wanted as unknown[]).entries()) {
    const x = object(raw) ? raw : {}, where = `Idea ${n + 1}`;
    only(x, where, ['id', 'often', 'who']);
    if (!Object.hasOwn(PATTERNS, x.id as string)) { bad.push(`${where}: "id" is ${JSON.stringify(x.id)}. Allowed: ${list(Object.keys(PATTERNS))}`); continue; }
    const id = x.id as IdeaId, p = PATTERNS[id], can = slots.withBall.flatMap((pos, i) => (p.positions.includes(pos) ? [i] : []));
    oneOf(x.often, [true, false], `${where} "often"`);
    if (x.who === 'any') { if (!p.allowAny) bad.push(`${where}: "${id}" cannot be for "any", name a slot`); ideas.push({ id, often: !!x.often, any: true, mine: true }); }
    else if (x.who !== undefined) { if (!can.includes(x.who as number)) bad.push(`${where}: slot ${JSON.stringify(x.who)} cannot do "${id}". It needs a ${p.positions.join('/')} with the ball: ${can.length ? `slot ${can.join(' or ')}` : 'this formation has none'}`); ideas.push({ id, often: !!x.often, who: x.who as number, mine: true }); }
    else ideas.push({ id, often: !!x.often });
  }
  if (new Set(ideas.map((i) => `${i.id}:${i.any ? 'any' : i.who ?? ''}`)).size !== ideas.length) bad.push('The same idea is in "ideas" twice for the same man');

  const pieces = object(file.setPieces) ? file.setPieces : {};
  only(pieces, '"setPieces"', [...Object.keys(FILE_SET_PIECES), 'captain', 'corners', 'penalties', 'aim', 'holdWho']);
  for (const [k, of] of Object.entries(FILE_SET_PIECES)) if (pieces[k] !== undefined) oneOf(pieces[k], of, `"setPieces.${k}"`);
  for (const k of ['captain', 'corners', 'penalties', 'aim']) if (pieces[k] !== undefined && !(Number.isInteger(pieces[k]) && (pieces[k] as number) >= 0 && (pieces[k] as number) <= 10)) bad.push(`"setPieces.${k}" must be a slot from 0 to 10`);
  if (pieces.holdWho !== undefined && !(Array.isArray(pieces.holdWho) && pieces.holdWho.length <= 3 && pieces.holdWho.every((n) => Number.isInteger(n) && n >= 0 && n <= 10))) bad.push('"setPieces.holdWho" is up to three slots; 0 lets the game pick');
  if (bad.length) return { problems: bad };

  const { swaps: _, ...rest } = told;
  const plan = { ...(rest as object), ...((swaps as number[][]).length && { swaps }), ideas, ...(now.plan.watch && { watch: now.plan.watch }) } as Plan;
  const shaped: Sheet = { ...now, form, formIn, base, style: file.style as PresetId, plan, roles, duty, rolesIn, dutyIn, asks, far, near, xi: [] };
  // the same eleven, each where he suits the new shapes best. What belongs to a man goes with him unless the file says otherwise.
  const xi = settled(placesFor(shaped, men), shaped, men), stays = (slot: number) => Math.max(0, xi.indexOf(now.xi[slot]!));
  // who is held back at corners belongs to the old tactic
  const { hold: _h, holdWho: _w, ...kept } = now.set;
  const { captain = stays(now.captain), corners = stays(now.corners), penalties = stays(now.penalties), ...set } = pieces as NonNullable<TacticFile['setPieces']>;
  const sheet: Sheet = { ...shaped, xi, captain, corners, penalties, set: { ...kept, aim: stays(now.set.aim), ...set } };
  const settings: Tactics = settingsOf(sheet);
  if (plan.extraWho !== undefined && plan.extra && plan.extra !== 'none' && !extraMen(settings, plan.extra).includes(plan.extraWho)) bad.push(`"instructions.extraWho": slot ${plan.extraWho} cannot be the extra man. Allowed: ${extraMen(settings, plan.extra).join(', ')}`);
  if (bad.length) return { problems: bad };
  const cast = castIdeas(settings, xi.map((id) => men.find((m) => m.id === id)!.q));
  sheet.plan = { ...plan, ideas: cast.filter((i) => i.any || i.who !== undefined) };
  const notes: string[] = [];
  for (const i of ideas) if (!cast.some((c) => c.id === i.id && (c.any || c.who !== undefined))) notes.push(`Nobody can do "${i.id}" in ${shapeName(formIn)}, so it was left out`);
  whoDoes(settingsOf(sheet)).forEach((j, i) => { if (j.why === 'rule' && far[i]) notes.push(`Slot ${i} stays back whatever the file says: at least two men must`); });
  return { sheet, name, notes };
}
