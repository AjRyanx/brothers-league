/** The Instructions tab: who goes how far near their goal, the attacking ideas, and the cards with everything else */
import type { ReactNode } from 'react';
import { type Care, extraMan, extraMen, extraPair, type Far, finishingOf, IN_FRONT, type IdeaId, PATTERNS, settingsOf, slotsOf, startOf, type Task, whoDoes } from '@bl/engine';
import { Pick } from './bits.tsx';
import { type NameOf, setFar, setIdea, setIdeaAny, setWatch, setWho, type Suits, type Them, toggleIdeaWho } from './ideas.ts';
import type { Plan, Sheet } from './types.ts';
import { CARE, cap, FAR, IDEA, PLAN, SAYS } from './words.ts';

const WHY: Partial<Record<Task['why'], string>> = { you: 'Your choice', rule: 'Two must stay back', style: 'Your style' };
export function WhoDoes({ sheet, name, onChange }: { sheet: Sheet; name: NameOf; onChange: (s: Sheet, say?: string) => void }) {
  const jobs = whoDoes(settingsOf(sheet)), stay = jobs.map((j, i) => ({ j, i })).filter(({ j, i }) => i && j.far === 0), row = stay.filter(({ j }) => j.row).length, own = jobs.some((j) => j.why === 'you');
  const order = jobs.map((j, i) => ({ j, i })).slice(1);
  return <fieldset><legend>Who does what near their goal</legend>
    <table className="whodoes"><thead><tr><th scope="col"><span className="soft">{row}{stay.length > row && `+${stay.length - row}`} stay back</span></th>{FAR.map(([n]) => <th key={n} scope="col">{n}</th>)}</tr></thead>
      <tbody>{order.map(({ j, i }) => <tr key={i} role="radiogroup" aria-label={name(i)}><th scope="row"><b>{name(i)}</b><small>{slotsOf(sheet.formIn)[i]}, {j.why === 'role' ? sheet.rolesIn[i] : sheet.near?.[i] ? 'his own spot' : (WHY[j.why]?.toLowerCase() ?? `“${IDEA[j.why as IdeaId].name}”`)}</small></th>{FAR.map(([n, what], f) => <td key={n}><button type="button" role="radio" aria-checked={j.far === f} tabIndex={j.far === f ? 0 : -1} data-usual={j.usual === f || undefined} data-you={(j.far === f && j.why === 'you') || undefined} aria-label={n} title={`${name(i)}: ${what}${j.usual === f ? '. His role does this' : ''}`} onClick={() => { if (j.far !== f || j.why !== 'you') onChange(setFar(sheet, i, f as Far), `${name(i)}: ${n.toLowerCase()}.`); }} onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, to = Math.max(0, Math.min(3, f + d)); if (!d || to === f) return; e.preventDefault(); (e.currentTarget.closest('tr')!.querySelectorAll('button')[to] as HTMLElement).focus(); onChange(setFar(sheet, i, to as Far), `${name(i)}: ${FAR[to]![0].toLowerCase()}.`); }} /></td>)}</tr>)}</tbody></table>
    <p className="small soft">Defenders who stay stand on your defensive line, the others {IN_FRONT} metres in front of them. A ring shows what his role would do.{own && <> <button type="button" className="link" onClick={() => onChange({ ...sheet, far: undefined, near: undefined }, 'Everybody follows his role.')}>Everybody as his role says</button></>}</p></fieldset>;
}
const word = (v: number) => (v >= 6 ? 'suits him very well' : v >= 1 ? 'suits him' : v >= -5 ? 'he can do it' : 'does not suit him');
export function Ideas({ sheet, suits, name, onChange }: { sheet: Sheet; suits?: Suits; name: NameOf; onChange: (s: Sheet, say?: string) => void }) {
  const on = sheet.plan.ideas ?? [], often = new Set(on.filter((i) => i.often).map((i) => i.id)).size, slots = slotsOf(sheet.formIn);
  return <fieldset><legend>Attacking ideas</legend>
    {(Object.keys(IDEA) as IdeaId[]).map((id) => {
      const w = IDEA[id], mine = on.filter((i) => i.id === id), men = suits?.[id] ?? [], canAny = !!PATTERNS[id].allowAny, isAny = canAny && mine.some((i) => i.any), picked = mine.flatMap((i) => (i.who !== undefined ? [i.who] : []));
      const how = !mine.length ? 'off' : mine[0]!.often ? 'often' : 'rare', rest = men.filter((m) => !picked.includes(m.slot));
      const replaceWho = (oldSlot: number, newVal: string) => {
        if (newVal === 'any') return onChange(setIdeaAny(sheet, id), `${w.name}: anyone.`);
        const nextSlot = Number(newVal);
        if (picked.length <= 1) return onChange(setWho(sheet, id, nextSlot), `${w.name}: ${name(nextSlot)}.`);
        const updated = sheet.plan.ideas!.map((i) => (i.id === id && i.who === oldSlot ? { ...i, who: nextSlot, mine: true } : i));
        onChange({ ...sheet, plan: { ...sheet.plan, ideas: updated } }, `${w.name}: ${name(nextSlot)}.`);
      };
      return <div key={id} className="set idea" data-on={!!mine.length || undefined} title={w.what}><span><b>{w.name}</b></span><Pick label={w.name} value={how} options={[['off', 'Off'], ['rare', 'Now and then'], ['often', 'Often']]} onChange={(v: 'off' | 'rare' | 'often') => onChange(setIdea(sheet, id, v, suits), v === 'off' ? `${w.name} is off.` : `${w.name}, ${v === 'often' ? 'often' : 'now and then'}.`)} /><small>{w.what}</small>
        {!!mine.length && <><div className="whofor"><span>Who</span>
          {isAny ? <select aria-label={`Who does ${w.name}`} value="any" onChange={(e) => { if (e.target.value !== 'any') onChange(setWho(sheet, id, Number(e.target.value)), `${w.name}: ${name(Number(e.target.value))}.`); }}><option value="any">Anyone</option>{men.map((m) => <option key={m.slot} value={m.slot}>{name(m.slot)}, {slots[m.slot]}: {word(m.suits)}</option>)}</select>
          : !picked.length ? <select aria-label={`Who does ${w.name}`} value="" onChange={(e) => onChange(setWho(sheet, id, Number(e.target.value)), `${w.name}: ${name(Number(e.target.value))}.`)}><option value="" disabled>Nobody can</option>{men.map((m) => <option key={m.slot} value={m.slot}>{name(m.slot)}, {slots[m.slot]}: {word(m.suits)}</option>)}</select>
          : <div className="whorows">{picked.map((slot, idx) => {
            const fit = men.find((m) => m.slot === slot), avail = men.filter((m) => m.slot === slot || !picked.includes(m.slot));
            return <div key={slot} className="whorow"><select aria-label={`Who does ${w.name}`} value={slot} onChange={(e) => replaceWho(slot, e.target.value)}>{canAny && idx === 0 && picked.length === 1 && <option value="any">Anyone</option>}{!fit && <option value={slot}>{name(slot)}</option>}{avail.map((m) => <option key={m.slot} value={m.slot}>{name(m.slot)}, {slots[m.slot]}: {word(m.suits)}</option>)}</select>{idx === 0 && rest.length > 0 && <button type="button" className="whoadd" title="Add another player" aria-label={`Add another player for ${w.name}`} onClick={() => onChange(toggleIdeaWho(sheet, id, rest[0]!.slot), `${w.name}: + ${name(rest[0]!.slot)}.`)}>+</button>}{picked.length > 1 && <button type="button" className="whoadd" title={`Remove ${name(slot)}`} aria-label={`Remove ${name(slot)} from ${w.name}`} onClick={() => onChange(toggleIdeaWho(sheet, id, slot), `${w.name}: without ${name(slot)}.`)}>×</button>}</div>;
          })}</div>}
        </div><small>Good against {w.good}. The price: {w.price}.</small></>}</div>;
    })}
    {often > 3 && <p className="small soft">You try {often} ideas often. More ideas mean less of each.</p>}</fieldset>;
}
type Group = 'Always' | 'Starting' | 'Moving up' | 'Finishing' | 'Winning and losing' | 'Defending';
/** The choices of one group. `after` puts something below one of them. */
export function Settings({ group, keys, sheet, onChange, after, title }: { group: Group; /** only these, or all without them */ keys?: (key: string) => boolean; sheet: Sheet; onChange: (s: Sheet) => void; after?: (key: string) => ReactNode; title?: string }) {
  const end = finishingOf(sheet.plan) as Record<string, unknown> & { by: ReturnType<typeof finishingOf>['by'] }, plan = settingsOf(sheet) as unknown as Record<string, unknown>;
  return <fieldset><legend className={title ? undefined : 'sr'}>{title ?? group}</legend>{PLAN.filter((p) => p.group === group && (!keys || keys(p.key))).map((p) => { const by = end.by[p.key as 'patience'], now = end[p.key] ?? plan[p.key]; return <div key={p.key} className="set"><span>{p.name}</span><Pick label={p.name} value={now as number | string} options={p.options as readonly [string | number, string, string][]} disabled={!!by} onChange={(v) => onChange({ ...sheet, plan: { ...sheet.plan, start: startOf(sheet.plan), [p.key]: v } as Plan })} /><small>{by ? `“${IDEA[by].name}” needs this. Take the idea off to choose yourself.` : p.options.find((o) => o[0] === now)?.[2]}</small>{after?.(p.key)}</div>; })}</fieldset>;
}
/** Who it is for: one of these men, or whoever the assistant takes */
function Man({ label, value, men, nobody, name, onChange }: { label: string; value?: number; men: readonly number[]; nobody?: string; name: (i: number) => string; onChange: (slot?: number) => void }) {
  return <label className="whofor"><span>Who</span><select aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : undefined)}>{nobody && <option value="">{nobody}</option>}{!nobody && value === undefined && <option value="" disabled>Nobody can</option>}{men.map((i) => <option key={i} value={i}>{name(i)}</option>)}</select></label>;
}
/** One sentence about a card: everything in it that is not normal */
function says(sheet: Sheet, group: Group, plain: string, name: NameOf): string {
  const end = finishingOf(sheet.plan) as unknown as Record<string, unknown>, plan = settingsOf(sheet) as unknown as Record<string, unknown>, out = PLAN.filter((p) => p.group === group).flatMap((p) => { const w = SAYS[p.key]?.[String(end[p.key] ?? plan[p.key])]; return w ? [w] : []; });
  if (group === 'Finishing') out.unshift(...(sheet.plan.ideas ?? []).map((i) => IDEA[i.id].name.toLowerCase()));
  if (group === 'Defending' && sheet.plan.watch?.length) out.push(`${sheet.plan.watch.length} of theirs watched`);
  if (group === 'Winning and losing' && sheet.plan.win === 'counter' && sheet.plan.leads) out[0] += `, ${name(sheet.plan.leads)} leads`;
  return cap(out.join(', ')) || plain;
}
/** What to do about up to three of the next opponent's men */
function Against({ sheet, them, onChange }: { sheet: Sheet; them: readonly Them[]; onChange: (s: Sheet, say?: string) => void }) {
  const on = (sheet.plan.watch ?? []).flatMap((w) => { const m = them.find((q) => q.id === w.id); return m ? [{ m, how: w.how }] : []; }), rest = them.filter((m) => !on.some((o) => o.m.id === m.id)), foot = (m: Them) => (m.foot === 'both' ? 'both feet' : `${m.foot} foot`);
  return <fieldset className="against"><legend>Against one of theirs</legend>
    {on.map(({ m, how }) => <div key={m.id} className="set one"><span><b>{m.name}</b><small>{m.position}, {m.says}, {foot(m)}</small></span><select aria-label={`What to do about ${m.name}`} value={how} onChange={(e) => onChange(setWatch(sheet, m.id, e.target.value as Care, them), `${m.name}: ${CARE[e.target.value as Care].name.toLowerCase()}.`)}>{(Object.keys(CARE) as Care[]).filter((c) => c !== 'weak' || m.foot !== 'both').map((c) => <option key={c} value={c}>{CARE[c].name}</option>)}</select><button type="button" className="shut" aria-label={`Nothing special about ${m.name}`} onClick={() => onChange(setWatch(sheet, m.id, undefined, them), `Nothing special about ${m.name}.`)}>×</button><small>{CARE[how].what}</small></div>)}
    {on.length < 3 && <label className="add"><select aria-label="Pick one of theirs" value="" onChange={(e) => { const m = them.find((q) => q.id === Number(e.target.value)); if (m) onChange(setWatch(sheet, m.id, 'close', them), `${m.name}: marked closely.`); }}><option value="" disabled>{on.length ? 'Pick another one' : 'Pick one of their men'}</option>{rest.map((m) => <option key={m.id} value={m.id}>{m.name}, {m.position}, {m.says}</option>)}</select></label>}
  </fieldset>;
}
/** The pages of the Instructions tab, in the order in which football happens. Each one fits a screen. */
export const PAGES = [['start', 'Overview'], ['who', 'Who goes up'], ['Starting', 'Starting'], ['Moving up', 'Moving up'], ['ideas', 'Ideas'], ['Finishing', 'Finishing'], ['Winning and losing', 'Won and lost'], ['pressing', 'Pressing'], ['Defending', 'Defending'], ['against', 'Their men']] as const;
/** the part of defending that is about winning the ball */
const PRESSING = new Set(['start', 'press', 'push', 'trigger']);
export type Page = (typeof PAGES)[number][0] | 'rules';
/** The page he is on, or on the overview one line about every page */
export function Cards({ page, open, sheet, suits, them, name, onChange }: { page: Page; open: (p: Page) => void; sheet: Sheet; suits?: Suits; them?: readonly Them[]; name: NameOf; onChange: (s: Sheet, say?: string) => void }) {
  const plan = sheet.plan, slots = slotsOf(sheet.formIn), full = (i: number) => `${name(i)}, ${slots[i]}`, set = (v: Partial<Plan>, say?: string) => onChange({ ...sheet, plan: { ...plan, ...v } }, say), kind = plan.extra === 'mid' || plan.extra === 'back' || plan.extra === 'two' ? plan.extra : undefined, told = settingsOf(sheet), pair = extraPair(told);
  const card = (group: Group, title: string, plain: string, body: ReactNode) => (page === group ? body : page === 'start' ? <button type="button" className="goto" onClick={() => open(group as Page)}><b>{title}</b><small>{says(sheet, group, plain, name)}</small></button> : null);
  if (page === 'pressing') return <Settings group="Defending" keys={(k) => PRESSING.has(k)} sheet={sheet} onChange={onChange} />;
  if (page === 'against') return them?.length ? <Against sheet={sheet} them={them} onChange={onChange} /> : <p className="soft">When your next opponent is known, you can pick up to three of their men here and say what to do about them.</p>;
  if (page === 'ideas') return <Ideas sheet={sheet} suits={suits} name={name} onChange={onChange} />;
  return <>
    {card('Starting', 'Starting an attack', 'Mixed from the back', <Settings group="Starting" sheet={sheet} onChange={onChange} after={(key) => key === 'extra' && kind && (kind === 'two' ? <><Man label="First player at the back" value={pair[0]} men={extraMen(told, 'two').filter((i) => i !== pair[1])} name={full} onChange={(i) => set({ extraWho: i }, i ? `${name(i)} helps at the back.` : undefined)} /><Man label="Second player at the back" value={pair[1]} men={extraMen(told, 'two').filter((i) => i !== pair[0])} name={full} onChange={(i) => set({ extraWho2: i }, i ? `${name(i)} also helps at the back.` : undefined)} /></> : <Man label="Who helps at the back" value={extraMan(told)} men={extraMen(told, kind)} name={full} onChange={(i) => set({ extraWho: i }, i ? `${name(i)} helps at the back.` : undefined)} />)} />)}
    {card('Moving up', 'Moving up', 'Wherever there is room', <Settings group="Moving up" sheet={sheet} onChange={onChange} />)}
    {card('Finishing', 'Making chances', 'No special idea', <Settings group="Finishing" sheet={sheet} onChange={onChange} />)}
    {card('Winning and losing', 'Winning and losing the ball', '', <Settings group="Winning and losing" sheet={sheet} onChange={onChange} after={(key) => key === 'win' && plan.win === 'counter' && <Man label="Who leads the break" nobody="Whoever is free leads the break" value={plan.leads} men={slots.map((_, i) => i).slice(1).reverse()} name={(i) => `${full(i)} leads the break`} onChange={(i) => set({ leads: i }, i ? `${name(i)} leads the break.` : undefined)} />} />)}
    {card('Defending', 'Defending', 'Ordinary pressing and line', <Settings group="Defending" keys={(k) => !PRESSING.has(k)} sheet={sheet} onChange={onChange} />)}</>;
}
