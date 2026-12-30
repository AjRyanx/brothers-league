/** What he changed since his last match, and what was counted in both. It never says that one led to the other. */
import { byDate, type Counts } from '@bl/engine';
import type { PastView } from '@bl/server/protocol';
import type { Sheet } from './types.ts';
import { ASKS, FAR, IDEA, PIECES, PLAN, STYLE_NAME } from './words.ts';

/** One change: what it was, and the same thing counted in this match and in the one before */
export interface Came { key: string; kind: 'team' | 'man'; what: string; now: string; was?: string }
export type Told = PastView & { kick: NonNullable<PastView['kick']> };
const n = (v: number, one: string, more = `${one}s`) => one === 'time' && v === 1 ? 'once' : `${v} ${v === 1 ? one : more}`, of = ([all, came]: readonly [number, number], what: string) => `${came} of ${all} ${what}`, same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** how each number is said, for this match and for the one before */
type Say = (c: Counts, r: Told, side: 0 | 1) => string;
const share = (r: Told, side: 0 | 1) => { const [a, b] = [r.stats[side].pos, r.stats[side ? 0 : 1].pos]; return Math.round((a / (a + b || 1)) * 100); };
const chances: Say = (_, r, side) => `chances ${r.stats[side].xg.toFixed(1)} to ${r.stats[side ? 0 : 1].xg.toFixed(1)}`, theirs: Say = (_, r, side) => { const s = r.stats[side ? 0 : 1]; return `${n(s.sh, 'shot')} against you, worth ${s.xg.toFixed(1)}`; };
const high: Say = (c) => `ball won near their goal ${n(c.high, 'time')}`, ball: Say = (_, r, side) => `${share(r, side)}% of the ball, ${r.stats[side].pas ? Math.round((r.stats[side].ok / r.stats[side].pas) * 100) : 0}% of passes arrived`, crosses: Say = (c) => of(c.crosses, 'crosses reached a man'), lanes: Say = (c) => `shots from the left ${c.from[0]}, middle ${c.from[1]}, right ${c.from[2]}`, sent: Say = (c) => of(c.keeper, 'balls from the keeper arrived'), low: Say = (c) => `ball lost near your goal ${n(c.low, 'time')}`;
const SETTING: Record<string, Say> = {
  ment: chances, keeperBall: sent, extra: low, pressed: low, way: lanes, switches: (c) => of(c.switches, 'long switches arrived'), takeOn: (c) => of(c.duels, 'duels won with the ball'), width: crosses, tempo: ball, pass: ball,
  patience: (_, r, side) => `${n(r.stats[side].sh, 'shot')}, worth ${r.stats[side].xg.toFixed(1)}`, crossFrom: crosses, crossKind: crosses, crossAim: crosses, longShots: (c) => of(c.far, 'long shots on target'), start: high, press: high, trigger: high, push: (c) => `shots against: left ${c.against[0]}, middle ${c.against[1]}, right ${c.against[2]}`,
  line: (c) => `they got in behind you ${n(c.behind, 'time')}`, compact: theirs, marking: theirs, theirs: (c) => of(c.theirCrosses, 'crosses from them arrived'), trap: (c) => `caught them offside ${n(c.offside, 'time')}`, win: (c) => `${n(c.breaks[1], 'quick break')} from ${n(c.breaks[0], 'ball')} won`, lose: (c) => of(c.again, 'lost balls won back at once'),
};
const corners: Say = (c) => `${n(c.corners[0], 'corner')}, ${n(c.corners[1], 'shot')} from them`, theirCorners: Say = (c) => `${n(c.theirCorners[0], 'corner')} against you, ${n(c.theirCorners[1], 'shot')} from them`;
const PIECE: Partial<Record<string, Say>> = { cor: corners, hold: corners, defCorner: theirCorners, stayUp: theirCorners };
/** the last name, or the whole one where two share it */
const names = (r: readonly { name: string }[]) => { const last = (s: string) => s.split(' ').slice(1).join(' ') || s, all = r.map((p) => p.name); return (s: string) => (new Set(all.filter((x) => last(x) === last(s))).size > 1 ? s : last(s)); };
function played(r: Told, id: number): string | undefined {
  const p = r.players.find((q) => q.id === id); if (!p) return undefined;
  return [...(p.goals ? [n(p.goals, 'goal')] : []), ...(p.assists ? [n(p.assists, 'assist')] : []), `rating ${p.rating.toFixed(1)}`].join(', ');
}
const change = <T extends string | number>(list: readonly (readonly [T, string, string?])[], v: unknown): string | undefined => list.find((o) => o[0] === v)?.[1];

/** Everything he changed between two matches. The most telling first: tactics and men in turn. */
export function cameOf(now: Told, before: Told, me: number): Came[] {
  const a = before.kick.sheet, b = now.kick.sheet, side = (r: Told): 0 | 1 => (r.home === me ? 0 : 1), both = (say: Say) => ({ now: say(now.kick.counts, now, side(now)), was: say(before.kick.counts, before, side(before)) }), team: Came[] = [], man: Came[] = [], short = names([...now.players, ...before.players]), nameOf = (id: number) => { const p = now.players.find((q) => q.id === id) ?? before.players.find((q) => q.id === id); return p && short(p.name); };
  const at = (r: Sheet, id: number) => r.xi.indexOf(id);
  // a style brings its own settings: they are one change, not ten
  const style = a.style !== b.style;
  if (style) team.push({ key: 'style', kind: 'team', what: `Style: ${STYLE_NAME[b.style]}`, ...both((c, r, s) => `${share(r, s)}% of the ball, ${chances(c, r, s)}`) });
  if (!same([a.form, a.formIn], [b.form, b.formIn])) team.push({ key: 'form', kind: 'team', what: a.form === b.form ? `${b.formIn} with the ball` : a.formIn === b.formIn ? `${b.form} without the ball` : `${b.formIn} with the ball, ${b.form} without it`, ...both(chances) });
  if (!style) {
    const norm = (p: Sheet['plan'], k: string) => (p as unknown as Record<string, unknown>)[k] ?? USUAL[k];
    for (const s of PLAN) if (norm(a.plan, s.key) !== norm(b.plan, s.key)) { const name = change(s.options as readonly (readonly [string | number, string, string])[], norm(b.plan, s.key)), say = SETTING[s.key]; if (name && say) team.push({ key: s.key, kind: 'team', what: `${CALLED[s.key] ?? s.name}: ${name.charAt(0).toLowerCase()}${name.slice(1)}`, ...both(say) }); }
  }
  for (const i of b.plan.ideas ?? []) if (!a.plan.ideas?.some((x) => x.id === i.id)) { const row = now.ideas.filter((q) => q.key === i.id), tries = row.reduce((v, q) => v + q.tries, 0), came = row.reduce((v, q) => v + q.came, 0); if (!style) team.push({ key: `idea/${i.id}`, kind: 'team', what: `New idea: ${IDEA[i.id].name.toLowerCase()}`, now: tries ? `tried ${n(tries, 'time')}, ${came} came off` : 'not tried once' }); }
  for (const p of PIECES) { const say = PIECE[p.key], v = (s: Sheet) => (s.set as unknown as Record<string, unknown>)[p.key]; if (say && v(a) !== v(b)) { const name = change(p.options, v(b)); if (name) team.push({ key: `set/${p.key}`, kind: 'team', what: `${p.name}: ${name.charAt(0).toLowerCase()}${name.slice(1)}`, ...both(say) }); } }

  // who came in, each beside the man whose place he took, as far as that can be told
  // whoever his assistant had to put in for a man who was out is not his own change
  const mended = before.kick.mended ?? [], outs = a.xi.filter((id) => !b.xi.includes(id)), ins = b.xi.filter((id) => !a.xi.includes(id)), pairs: [number, number][] = [];
  for (const id of ins) { const there = a.xi[at(b, id)]!; if (outs.includes(there)) { pairs.push([id, there]); outs.splice(outs.indexOf(there), 1); } }
  for (const id of ins) if (!pairs.some((p) => p[0] === id) && outs.length) pairs.push([id, outs.shift()!]);
  const away = new Set(now.kick.out);
  for (const [on, off] of pairs) { if (mended.includes(on)) continue; const x = nameOf(on), y = nameOf(off), did = played(now, on), was = played(before, off); if (x && y && did) man.push({ key: `in/${on}`, kind: 'man', what: `${x} for ${y}${away.has(off) ? ', who could not play' : ''}`, now: did, ...(was && { was: `${y}, ${was}` }) }); }
  for (const id of b.xi) {
    const i = at(b, id), k = at(a, id), who = nameOf(id); if (k < 0 || !who) continue;
    const told: string[] = [], slot = now.players.find((p) => p.id === id)?.slot, old = before.players.find((p) => p.id === id)?.slot, moved = a.base === b.base && i !== k && mended.indexOf(id) !== i;
    // the same men in another shape stand elsewhere without anybody having moved them
    if (moved && slot && old && slot !== old) told.push(`at ${slot}, no longer at ${old}`);
    // roles come with a style or a shape: only what he said to this man himself counts
    if (!style && i === k && a.base === b.base && a.formIn === b.formIn && a.rolesIn[k] !== b.rolesIn[i]) told.push(b.rolesIn[i]!);
    const far = b.far?.[i]; if (far != null && far !== a.far?.[k]) told.push(FAR[far]![0].toLowerCase());
    // instructions belong to a place in the team
    const asks = (s: Sheet) => s.asks.find((x) => x[0] === i)?.[1] ?? [], fresh = i !== k ? [] : asks(b).filter((x) => !asks(a).some((y) => same(x, y)));
    for (const q of fresh) { const w = typeof q === 'string' ? ASKS.find((x) => x[0] === q)?.[1] : undefined; if (w) told.push(w.toLowerCase()); }
    if (!told.length) continue;
    const did = played(now, id), was = played(before, id), wing = /^L(B|WB)$/.test(slot ?? '') ? 0 : /^R(B|WB)$/.test(slot ?? '') ? 2 : undefined;
    // for a full-back who goes up more or less, what came down his side says more than his rating
    if (far != null && wing !== undefined && slot === old) man.push({ key: `man/${id}`, kind: 'man', what: `${who}: ${told.join(', ')}`, ...both((c) => `${n(c.against[wing], 'shot')} against you from his side`) });
    else if (did) man.push({ key: `man/${id}`, kind: 'man', what: `${who}: ${told.join(', ')}`, now: did, ...(was && { was }) });
  }
  const out: Came[] = []; for (let i = 0; i < Math.max(team.length, man.length); i++) { if (team[i]) out.push(team[i]!); if (man[i]) out.push(man[i]!); }
  return out;
}
/** names that need their page around them, said so that they stand alone */
const CALLED: Record<string, string> = { start: 'Pressing starts', trigger: 'Pressing starts with', push: 'Pushing them', way: 'Attacking side', compact: 'Side to side in defence' };
/** what a setting is when a plan says nothing about it */
const USUAL: Record<string, unknown> = { keeperBall: 'mixed', extra: 'none', pressed: 'mixed', way: 'any', switches: 1, takeOn: 1, patience: 1, crossFrom: 'any', crossKind: 'any', crossAim: 'any', longShots: 1, start: 'mid', push: 'any', trigger: 'always', marking: 'space', theirs: 'any', trap: false };

/** One match of his with what came of his changes. `before`: the one it is put beside. */
export interface Looked { report: PastView; before?: PastView; list: Came[]; /** his assistant picked the team */ away?: boolean }
const told = (r?: PastView): r is Told => !!r?.kick;
/** All his matches, the latest first. A match is put beside the last one he picked the team for. */
export function lookBack(reports: readonly PastView[], me: number): Looked[] {
  const all = [...reports].sort(byDate);
  return all.map((r, i): Looked => { if (!told(r)) return { report: r, list: [] }; if (r.kick.away) return { report: r, list: [], away: true }; const before = all.slice(0, i).findLast((x) => told(x) && !x.kick.away) as Told | undefined; return { report: r, ...(before && { before }), list: before ? cameOf(r, before, me) : [] }; }).reverse();
}
