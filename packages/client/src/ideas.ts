/** Changing who goes how far, the attacking ideas and the spots near their goal, and what to say when choices work against each other */
import { type Care, extraMan, extraMen, extraPair, type Far, finishingOf, FREE, type IdeaId, type Pair, PATTERNS, type RoleId, settingsOf, slotsOf, startOf, whoDoes } from '@bl/engine';
import type { TonightView } from '@bl/server/protocol';
import type { Plan, Sheet } from './types.ts';
import { ASKS, FAR, IDEA } from './words.ts';

export type Suits = TonightView['ideas'];
export type NameOf = (slot: number) => string;
/** Says how far a man goes. The same as his role says: then nothing is said, and he follows his role from now on. His own spot near their goal goes with it. */
export function setFar(x: Sheet, slot: number, far: Far): Sheet {
  const put = <T,>(list: (T | null)[] | undefined, v: T | null) => Array.from({ length: 11 }, (_, i) => (i === slot ? v : (list?.[i] ?? null))), next: Sheet = { ...x, near: put(x.near, null), far: put(x.far, null) }, now = whoDoes(settingsOf(next))[slot]!;
  return now.far === far && now.why !== 'rule' ? next : { ...next, far: put(x.far, far) };
}
export function setSpot(x: Sheet, slot: number, spot: number): Sheet {
  // whoever has this spot now goes back to what he did before
  return { ...x, near: Array.from({ length: 11 }, (_, i) => (i === slot ? spot || null : spot && x.near?.[i] === spot ? null : (x.near?.[i] ?? null))), far: Array.from({ length: 11 }, (_, i) => (i === slot ? null : (x.far?.[i] ?? null))) };
}
/** Turns an idea on, often or now and then, or off */
export function setIdea(x: Sheet, id: IdeaId, how: 'off' | 'rare' | 'often', suits?: Suits): Sheet {
  const all = x.plan.ideas ?? [], had = all.filter((i) => i.id === id), taken = new Set(all.map((i) => i.who)), list = suits?.[id] ?? [], who = (list.find((c) => !taken.has(c.slot)) ?? list[0])?.slot;
  const ideas = how === 'off' ? all.filter((i) => i.id !== id) : had.length ? all.map((i) => (i.id === id ? { ...i, often: how === 'often' } : i)) : [...all, { id, often: how === 'often', ...(who !== undefined && { who }) }];
  return { ...x, plan: { ...x.plan, ideas } };
}
/** Sets an idea to one specific player, clearing any others for that idea */
export const setWho = (x: Sheet, id: IdeaId, who: number): Sheet => {
  const all = x.plan.ideas ?? [], first = all.find((i) => i.id === id);
  if (!first) return x;
  return { ...x, plan: { ...x.plan, ideas: [...all.filter((i) => i.id !== id), { id, often: first.often, who, mine: true }] } };
};
/** Lets anyone eligible on the team do this idea (when allowed by the pattern) */
export const setIdeaAny = (x: Sheet, id: IdeaId): Sheet => {
  const all = x.plan.ideas ?? [], first = all.find((i) => i.id === id);
  if (!first || !PATTERNS[id].allowAny) return x;
  return { ...x, plan: { ...x.plan, ideas: [...all.filter((i) => i.id !== id), { id, often: first.often, any: true, mine: true }] } };
};
/** Adds a player to an idea, or removes him (switching to "anyone" if allowed, else keeping the last player) */
export function toggleIdeaWho(x: Sheet, id: IdeaId, who: number): Sheet {
  const all = x.plan.ideas ?? [], mine = all.filter((i) => i.id === id), first = mine[0];
  if (!first) return x;
  if (mine.some((i) => i.any)) return setWho(x, id, who);
  if (mine.some((i) => i.who === who)) {
    const rest = mine.filter((i) => i.who !== who);
    return rest.length ? { ...x, plan: { ...x.plan, ideas: all.filter((i) => i.id !== id || i.who !== who) } } : PATTERNS[id].allowAny ? setIdeaAny(x, id) : x;
  }
  return { ...x, plan: { ...x.plan, ideas: [...all, { id, often: first.often, who, mine: true }] } };
}
/** Two men who change places when you attack, or no longer do */
export function setSwap(x: Sheet, a: number, b: number): Sheet {
  const now = x.plan.swaps ?? [], same = (p: Pair) => p.includes(a) && p.includes(b); return { ...x, plan: { ...x.plan, swaps: now.some(same) ? now.filter((p) => !same(p)) : [...now, [Math.min(a, b), Math.max(a, b)]] } };
}
/** One of theirs, as the picker shows him */
export interface Them { id: number; name: string; position: string; foot: string; /** how good, in a word */ says: string }
/** What to do about one of theirs. Whoever is not in this opponent's team is forgotten, and only one can have two men on him. */
export function setWatch(x: Sheet, id: number, how: Care | undefined, them: readonly Them[]): Sheet {
  const now = (x.plan.watch ?? []).filter((w) => them.some((m) => m.id === w.id)).map((w) => (w.id !== id && how === 'two' && w.how === 'two' ? { ...w, how: 'close' as const } : w));
  return { ...x, plan: { ...x.plan, watch: !how ? now.filter((w) => w.id !== id) : now.some((w) => w.id === id) ? now.map((w) => (w.id === id ? { id, how } : w)) : [...now, { id, how }].slice(-3) } };
}
/** One instruction less for one man */
const without = (x: Sheet, slot: number, gone: readonly string[]): Sheet => ({ ...x, asks: x.asks.flatMap(([i, a]): Sheet['asks'] => { const rest = i === slot ? a.filter((q) => typeof q !== 'string' || !gone.includes(q)) : a; return rest.length ? [[i, rest]] : []; }) });
export interface Warning { text: string; fix: string; to: Sheet }
/** Choices that work against each other, in plain words. Each has a way out. Nothing is ever blocked. */
export function warningsOf(x: Sheet, name: NameOf, styleOf?: (slot: number) => string | undefined): Warning[] {
  const out: Warning[] = [], jobs = whoDoes(settingsOf(x)), p = x.plan, ideas = p.ideas ?? [], has = (id: IdeaId) => ideas.some((i) => i.id === id), set = (v: Partial<Plan>): Sheet => ({ ...x, plan: { ...p, ...v } });
  for (const i of ideas) {
    if (i.any) continue;
    const n = IDEA[i.id].name, least = PATTERNS[i.id].least;
    if (i.who === undefined) out.push({ text: `“${n}” needs ${IDEA[i.id].needs}, and your formation with the ball has none.`, fix: 'Take the idea off', to: setIdea(x, i.id, 'off') });
    else if (jobs[i.who]!.far < least) out.push({ text: `“${n}” needs ${name(i.who)} further forward. Now he ${jobs[i.who]!.far ? 'only supports' : 'stays back'}.`, fix: `${name(i.who)}: ${FAR[least]![0].toLowerCase()}`, to: setFar(x, i.who, least) });
  }
  for (const lap of ideas.filter((i) => i.id === 'overlap' && i.who !== undefined)) {
    const unders = ideas.filter((i) => i.id === 'underlap');
    if (unders.some((u) => u.who === lap.who)) out.push({ text: `${name(lap.who!)} should run outside the winger and inside him.`, fix: 'Take Underlap off', to: unders.length > 1 ? toggleIdeaWho(x, 'underlap', lap.who!) : setIdea(x, 'underlap', 'off') });
  }
  if (has('cut-back') && p.patience === 0) out.push({ text: '“Cut-back”: you ask for early balls, so few men get to the goal line.', fix: 'Normal patience', to: set({ patience: 1 }) });
  if (has('through ball') && p.patience === 2) out.push({ text: '“Through ball”: if you wait, the space behind them is gone.', fix: 'Normal patience', to: set({ patience: 1 }) });
  if (has('through ball') && p.tempo === 0) out.push({ text: '“Through ball”: a slow pass arrives when the space is gone.', fix: 'Normal tempo', to: set({ tempo: 1 }) });
  if (p.patience === 2 && p.longShots === 2) out.push({ text: 'You want to work it into the box and shoot from far out.', fix: 'Normal long shots', to: set({ longShots: 1 }) });
  // starting an attack and moving up
  const end = finishingOf(p), told = settingsOf(x), slots = slotsOf(x.formIn), helper = extraMan(told), extra = p.extra && p.extra !== 'none';
  if (p.keeperBall === 'long' && extra) out.push({ text: 'The keeper goes long, so the extra man at the back has little to do.', fix: 'Nobody extra', to: set({ extra: 'none' }) });
  if (p.keeperBall === 'long' && end.pressed === 'through') out.push({ text: 'You go long from the keeper but want to play through a press. You will hardly ever get to do it.', fix: 'Start short', to: set({ keeperBall: 'short' }) });
  if (extra && (p.extra === 'two' ? extraPair(told).length < 2 : helper === undefined)) out.push({ text: `Your formation with the ball has no ${p.extra === 'mid' ? 'midfielder' : p.extra === 'back' ? 'full-back' : 'two players'} who could help at the back.`, fix: 'Nobody extra', to: set({ extra: 'none' }) });
  if (p.extra === 'back' && helper !== undefined && ideas.some((i) => (i.id === 'overlap' || i.id === 'underlap') && i.who === helper)) { const other = extraMen(told, 'back').find((i) => !ideas.some((q) => q.who === i)); out.push({ text: `${name(helper)} should help at the back and run past the winger. He will be late.`, fix: other === undefined ? 'A midfielder helps' : `Let ${name(other)} help`, to: set(other === undefined ? { extra: 'mid', extraWho: undefined } : { extraWho: other }) }); }
  if ((p.way === 'left' || p.way === 'right') && end.switches === 2) out.push({ text: 'You gather your men on one side and often change sides.', fix: end.by.switches ? 'Go anywhere' : 'Change sides sometimes', to: set(end.by.switches ? { way: 'any' } : { switches: 1 }) });
  if (p.width === 0 && end.switches === 2) out.push({ text: 'A narrow team has nobody on the far side to change to.', fix: end.by.switches ? 'Normal width' : 'Change sides sometimes', to: set(end.by.switches ? { width: 1 } : { switches: 1 }) });
  if (p.pass === 0 && end.pressed === 'over' && !end.by.pressed) out.push({ text: 'Short passes, but a long ball as soon as they press you. Good teams will press you all the time.', fix: 'Play through a press', to: set({ pressed: 'through' }) });
  if (p.way === 'middle' && end.crossFrom === 'line') out.push({ text: 'You play through the middle, so hardly anybody gets to the goal line for a cross.', fix: 'Go anywhere', to: set({ way: 'any' }) });
  // defending
  const from = startOf(p), high = from === 'high', low = from === 'low', trigger = p.trigger ?? 'always';
  if (low && p.press === 2) out.push({ text: 'You wait in your own half and then four men hunt the ball. That opens gaps close to your goal.', fix: 'Press normally', to: set({ press: 1 }) });
  if (high && p.press === 0) out.push({ text: 'You start at their box, but only one man goes. They play around him.', fix: 'Press normally', to: set({ press: 1 }) });
  if (high && p.press === 2 && p.lose === 'regroup') out.push({ text: 'You hunt the ball at their box, but run back when you lose it.', fix: 'Win it back', to: set({ lose: 'press' }) });
  if (trigger !== 'always' && p.press === 0) out.push({ text: 'They wait for the right moment to go together, but standing off sends only one man.', fix: 'Press normally', to: set({ press: 1 }) });
  if (p.push === 'in' && trigger === 'wide') out.push({ text: 'You push them inside and wait for a pass to the wing. It seldom comes.', fix: 'Push them to the side', to: set({ push: 'out' }) });
  if (p.push === 'out' && trigger === 'middle') out.push({ text: 'You push them wide and wait for a central pass. It seldom comes.', fix: 'Push them inside', to: set({ push: 'in' }) });
  if (p.marking === 'men' && p.compact === 2) out.push({ text: 'Whoever follows his own man cannot stay close to the others.', fix: 'Normal side to side', to: set({ compact: 1 }) });
  if (high && p.line === 0) out.push({ text: 'Your first man is at their box and your last line far back. The middle is empty.', fix: 'Normal line', to: set({ line: 1 }) });
  else if (low && p.line === 2) out.push({ text: 'You wait in your own half with a high line. Nobody presses the man who plays it behind you.', fix: 'Normal line', to: set({ line: 1 }) });
  else if (p.trap && p.line === 0) out.push({ text: 'An offside trap close to your own goal gains little and risks a lot.', fix: 'Normal line', to: set({ line: 1 }) });
  if (p.trap && p.marking === 'men') out.push({ text: 'The offside trap needs one line. Whoever follows his own man breaks it.', fix: 'Trap off', to: set({ trap: false }) });
  if (p.lose === 'press' && low && p.line === 0) out.push({ text: 'You swarm the ball when you lose it, but want to wait near your own goal.', fix: 'Get back', to: set({ lose: 'regroup' }) });
  // the two at the back: who goes to the ball, and who stays
  const pair = slotsOf(x.form).flatMap((s, i) => (/CB$/.test(s) ? [i] : [])), goes = (i: number) => x.roles[i] === 'step out' || (styleOf?.(i) === 'stopper' && x.roles[i] !== 'cover');
  if (pair.length === 2 && pair.every(goes)) { const stays = pair.find((i) => x.roles[i] !== 'step out') ?? pair[1]!; out.push({ text: 'Your two centre-backs both go to the ball. Nobody stays behind them.', fix: `${name(stays)}: covers`, to: { ...x, roles: x.roles.map((v, i) => (i === stays ? 'cover' : v)) } }); }
  // moving freely
  for (const [i, a] of x.asks) { const free = ASKS.filter(([k]) => a.includes(k) && (FREE as readonly string[]).includes(k)); if (free.length && jobs[i]!.far === 0) out.push({ text: `${name(i)} stays back when you attack, so “${free[0]![1]}” does nothing.`, fix: `${name(i)}: supports`, to: setFar(x, i, 1) }); }
  for (const [a, b] of p.swaps ?? []) if ((jobs[a]!.far === 0) !== (jobs[b]!.far === 0)) { const back = jobs[a]!.far === 0 ? a : b, up = back === a ? b : a; out.push({ text: `${name(back)} stays back. When he changes places with ${name(up)}, ${name(up)} has to guard against the counter-attack.`, fix: 'They keep their places', to: setSwap(x, a, b) }); }
  for (const [side, where] of [['L', 'left'], ['R', 'right']] as const) {
    const men = slots.flatMap((s, i) => (s[0] === side ? [i] : [])), inside = (i: number) => ['inverted full-back', 'wide playmaker', 'inside forward'].includes(x.rolesIn[i]!), who = men.find((i) => x.rolesIn[i] === 'wide playmaker') ?? men.find((i) => x.rolesIn[i] === 'inverted full-back');
    if (who === undefined || !men.every(inside)) continue;
    const role: RoleId = x.rolesIn[who] === 'wide playmaker' ? 'winger' : 'full-back'; out.push({ text: `Nobody is wide on the ${where} when you attack, so they can crowd the middle.`, fix: `${name(who)}: ${role}`, to: { ...x, rolesIn: x.rolesIn.map((r, i) => (i === who ? role : r)) } });
  }
  return out;
}
