/** The tactics board and the settings, used before a match and during one */
import { type DragEvent, useMemo, useState } from 'react';
import { isPreset, journeys, moveTo, pairUp, READY_MADE, ROLES, rolesFor, ROWS, settingsOf, shapeFacts, shapeName, slotsOf, type Spot, spotPosition, spotsOf, teamShape } from '@bl/engine';
import type { Kit } from '@bl/art';
import { KitPic, Pick } from './bits.tsx';
import type { Ask, Duty, Formation, Plan, RoleId, Sheet } from './types.ts';
import { AGAINST, ASKS, cap, DUTY, HEIGHT, JOBS, PIECES, PLAN } from './words.ts';

/** A surname, with an initial where two men in the team share it */
export function shortNames(names: Iterable<string>): (name: string) => string { const seen = new Map<string, number>(), last = (n: string) => n.split(' ').slice(1).join(' ') || n; for (const n of names) seen.set(last(n), (seen.get(last(n)) ?? 0) + 1); return (n) => ((seen.get(last(n)) ?? 0) > 1 ? `${n[0]}. ${last(n)}` : last(n)); }
type Three = readonly [number, number, number];
const AT = { form: 0, formIn: 1, base: 2 } as const;
export interface Man { id: number; name: string; number: number; /** what he shows in each formation: without the ball, with it, base */ levels?: Three; diffs?: Three; energy: number; bad?: boolean; off?: boolean }
const UNIT = { Keeper: 0, Defence: 1, Midfield: 2, Attack: 3 };
/** Labels need room. Men who would cover each other are moved apart a little, up and down the pitch. */
function apart(spots: Spot[]): Spot[] {
  const out = spots.map((s) => ({ ...s, x: Math.max(5, Math.min(99, s.x)), y: Math.max(8, Math.min(60, s.y)) }));
  for (let k = 0; k < 40; k++) for (const a of out) for (const b of out) if (a.slot < b.slot) { const dy = Math.abs(a.y - b.y), gap = 11.5 - Math.abs(a.x - b.x); if (dy < 9.5 && gap > 0) { const ahead = UNIT[a.unit] - UNIT[b.unit] || a.x - b.x || a.slot - b.slot; if (ahead > 0) { a.x += gap / 2; b.x -= gap / 2; } else { a.x -= gap / 2; b.x += gap / 2; } } }
  return out;
}
/** Where the 25 spots are drawn: rows up the pitch, lanes across it */
const ROW = [21, 38, 55, 72, 90], LANE = [8.5, 21.2, 34, 46.8, 59.5], SPOTS = ROW.flatMap((_, r) => LANE.map((_, l) => (r + 1) * 10 + l + 1));
const drawn = (spot: number | undefined): { x: number; y: number } => (spot ? { x: ROW[Math.floor(spot / 10) - 1]!, y: LANE[(spot % 10) - 1]! } : { x: 7.5, y: 34 });
const css = (q: { x: number; y: number }) => ({ left: `${(q.y / 68) * 100}%`, top: `${((105 - q.x) / 105) * 100}%` });
/** The three formations: how you line up, with the ball, and without it */
export type Phase = 'base' | 'formIn' | 'form';
export const PHASE: Record<Phase, string> = { base: 'Base', formIn: 'With the ball', form: 'Without the ball' };
/** Changes one formation and leaves the others alone. Only one that is still the same as the base follows it. */
export const setForm = (x: Sheet, phase: Phase, form: Formation): Sheet => (phase === 'base' ? { ...x, base: form, form: x.form === x.base ? form : x.form, formIn: x.formIn === x.base ? form : x.formIn } : { ...x, [phase]: form });
/** Picks a ready-made formation. Everybody takes the place nearest to his base one, so nobody runs for nothing. */
export function FormSelect({ sheet, phase, onChange }: { sheet: Sheet; phase: Phase; onChange: (s: Sheet) => void }) {
  const form = sheet[phase], name = shapeName(form), label = PHASE[phase];
  return <label>{label}<select aria-label={label} value={isPreset(form) ? name : ''} onChange={(e) => onChange(setForm(sheet, phase, pairUp(sheet.base, e.target.value)))}>{!isPreset(form) && <option value="" disabled>{`Custom ${name}`}</option>}{READY_MADE.map((f) => <option key={f}>{f}</option>)}</select></label>;
}
export function Board({ sheet, men, kit, keeper, picked, onPick, onDrop, onChange, small }: { sheet: Sheet; men: Map<number, Man>; kit: Kit; keeper: Kit; picked?: number; onPick: (id: number) => void; onDrop?: (from: number, to: number) => void; /** moves men on the grid */ onChange: (s: Sheet) => void; small?: boolean }) {
  const [ball, setBall] = useState(50), [phase, setPhase] = useState<Phase>('base'), [inPlay, setPlay] = useState(false), withBall = phase === 'formIn', play = inPlay && phase !== 'base', tac = useMemo(() => settingsOf(sheet), [sheet]), asks = useMemo(() => new Map(sheet.asks), [sheet]), facts = shapeFacts(tac, ball, withBall), short = shortNames(sheet.xi.map((id) => men.get(id)?.name ?? ''));
  const form = sheet[phase], other = phase === 'base' ? form : withBall ? sheet.form : sheet.formIn, spots = spotsOf(form), from = spotsOf(other), slots = slotsOf(form), slot = picked === undefined ? -1 : sheet.xi.indexOf(picked);
  const real = play ? teamShape(tac, ball, withBall, asks) : [], at = play ? apart(real) : sheet.xi.map((_, i) => ({ slot: i, ...drawn(spots[i - 1]) }));
  const place = (who: number, spot: number) => { if (who < 1) return; onChange(setForm(sheet, phase, moveTo(form, who, spot))); if (slot === who) onPick(sheet.xi[who]!); };
  const dropped = (e: DragEvent, to: { spot?: number; id?: number }) => {
    e.preventDefault();
    const id = Number(e.dataTransfer.getData('text/plain')), who = sheet.xi.indexOf(id), there = to.id === undefined ? to.spot : spots[sheet.xi.indexOf(to.id) - 1];
    if (!id || id === to.id) return;
    // the base formation is where men are picked: one dropped on another swaps with him everywhere. In the other two, a drag moves him in that one only.
    if (!play && who > 0 && there && (phase !== 'base' || to.id === undefined || !onDrop)) place(who, there); else if (to.id !== undefined) onDrop?.(id, to.id);
  };
  const same = sheet.form === sheet.base && sheet.formIn === sheet.base, path = (i: number) => { const a = drawn(from[i - 1]), b = drawn(spots[i - 1]), d = Math.hypot(b.x - a.x, b.y - a.y), cut = Math.min(0.9, Math.max(0, 1 - 7 / d)); return `M${a.y} ${105 - a.x}L${a.y + (b.y - a.y) * cut} ${105 - a.x - (b.x - a.x) * cut}`; };
  const travels = !play && spots.length ? spots.flatMap((s, i) => (s === from[i] ? [] : [i + 1])) : [];
  return <div className={`boardwrap ${small ? 'smallboard' : ''}`}>
    <div className="boardbar"><Pick label="Phase" value={phase} options={[['base', 'Base', 'How you line up for a kick-off. Pick your eleven here.'], ['formIn', 'With the ball'], ['form', 'Without it']]} onChange={setPhase} />{phase !== 'base' && <Pick label="View" value={play ? 1 : 0} options={[[0, 'Formation', 'Place your men'], [1, 'In play', 'Where they stand in a match, with your instructions']]} onChange={(v) => setPlay(v === 1)} />}</div>
    <div className="board">
      <svg viewBox="0 0 68 105" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="to" viewBox="0 0 6 6" refX="4" refY="3" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L6 3L0 6z" fill="#ffe27a" /></marker></defs>{Array.from({ length: 7 }, (_, i) => <rect key={i} y={i * 15} width="68" height="7.5" fill="#fff" opacity=".05" />)}<g fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".35"><rect x="1" y="1" width="66" height="103" /><path d="M1 52.5H67M13.8 1V17.5H54.2V1M13.8 104V87.5H54.2V104M24.8 1V6.5H43.2V1M24.8 104V98.5H43.2V104" /><circle cx="34" cy="52.5" r="9.15" /></g>
        {play && facts.units.map((u) => { const own = real.filter((s) => s.unit === u.unit), top = Math.max(...own.map((s) => s.x)), low = Math.min(...own.map((s) => s.x)), l = Math.min(...own.map((s) => s.y)), r = Math.max(...own.map((s) => s.y)); return <rect key={u.unit} x={l - 5} y={105 - top - 4} width={r - l + 10} height={top - low + 8} rx="4" fill="#fff" opacity=".1" />; })}
        {travels.map((i) => <path key={i} d={path(i)} stroke="#ffe27a" strokeWidth=".6" strokeDasharray="1.6 1.2" fill="none" markerEnd="url(#to)" opacity={slot < 0 || slot === i ? 0.95 : 0.3} />)}
        {play && <circle cx="34" cy={105 - ball} r="1" fill="#fff" stroke="#1d2430" strokeWidth=".3" />}</svg>
      {!play && SPOTS.filter((s) => !spots.includes(s)).map((s) => <button key={s} className={`spot ${slot > 0 ? 'open' : ''}`} style={css(drawn(s))} disabled={slot < 1} aria-label={`Move him to ${spotPosition(form, s)}, ${ROWS[Math.floor(s / 10) - 1]!.toLowerCase()}, lane ${s % 10}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => dropped(e, { spot: s })} onClick={() => place(slot, s)}>{spotPosition(form, s)}</button>)}
      {at.map((s) => { const m = men.get(sheet.xi[s.slot]!); if (!m) return null; return <button key={m.id} className={`man ${picked === m.id ? 'on' : ''} ${m.bad ? 'bad' : ''}`} disabled={m.off} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', String(m.id))} onDragOver={(e) => e.preventDefault()} onDrop={(e) => dropped(e, { id: m.id })} onClick={() => onPick(m.id)} style={css(s)}>
        <span className="shirt"><KitPic kit={s.slot ? kit : keeper} size={34} label="" /></span><span className="nm">{short(m.name)}{sheet.captain === s.slot && <abbr title="Captain">C</abbr>}</span><span className="lv num"><i>{slots[s.slot]}</i>{m.levels && <b>{Math.round(m.levels[AT[phase]])}</b>}{m.diffs && Math.abs(m.diffs[AT[phase]]) >= 0.3 && <em className={m.diffs[AT[phase]] > 0 ? 'up' : 'down'}>{m.diffs[AT[phase]] > 0 ? '+' : '−'}{Math.abs(m.diffs[AT[phase]]).toFixed(1)}</em>}</span>
      </button>; })}
    </div>
    {play ? <div className="boardbar under"><label>Ball<input type="range" min="15" max="90" value={ball} onChange={(e) => setBall(Number(e.target.value))} aria-label="Where the ball is, from your goal to theirs" /></label></div>
      : <div className="boardbar under"><span className="small soft">{phase === 'base' ? `You line up like this for every kick-off, and the eleven is picked for these places. ${same ? 'You keep it all match.' : 'After that, the other two take over.'}` : <>{travels.length ? `Arrows show where ${travels.length === 1 ? 'one man comes' : `${travels.length} men come`} from when ${withBall ? 'you win' : 'you lose'} the ball.` : 'The same as when ' + (withBall ? 'they have' : 'you have') + ' the ball.'} Drag a man to move him in this one only.</>}</span>{phase !== 'base' && form !== sheet.base && <button type="button" className="bt" onClick={() => onChange(setForm(sheet, phase, sheet.base))}>Same as base</button>}</div>}
    {play && <p className="small soft num">{Math.round(facts.length)} m long, {Math.round(facts.width)} m wide. {facts.units.map((u) => `${u.unit} ${Math.round(u.height)} m`).join(', ')} from your goal.</p>}
    {phase !== 'base' && facts.warnings.map((w) => <p key={w} className="small warnc">{w}</p>)}
  </div>;
}
export function PlanPanel({ sheet, onChange }: { sheet: Sheet; onChange: (s: Sheet) => void }) {
  return <div className="plan">{[...new Set(PLAN.map((p) => p.group))].map((g) => <fieldset key={g}><legend>{g}</legend>{PLAN.filter((p) => p.group === g).map((p) => { const now = p.options.find((o) => o[0] === sheet.plan[p.key]); return <div key={p.key} className="set"><span>{p.name}<small>{now?.[2]}</small></span><Pick label={p.name} value={sheet.plan[p.key]} options={p.options as readonly [string | number, string, string][]} onChange={(v) => onChange({ ...sheet, plan: { ...sheet.plan, [p.key]: v } as Plan })} /></div>; })}</fieldset>)}</div>;
}
export function PiecesPanel({ sheet, men, onChange }: { sheet: Sheet; men: Map<number, Man>; onChange: (s: Sheet) => void }) {
  const who = (label: string, value: number, change: (slot: number) => void) => <label className="set"><span>{label}</span><select value={value} onChange={(e) => change(Number(e.target.value))}>{sheet.xi.map((id, i) => <option key={id} value={i}>{men.get(id)?.name}</option>)}</select></label>;
  return <div className="plan"><fieldset><legend>Who</legend>{who('Captain', sheet.captain, (captain) => onChange({ ...sheet, captain }))}{who('Penalties', sheet.penalties, (penalties) => onChange({ ...sheet, penalties }))}{who('Corners', sheet.corners, (corners) => onChange({ ...sheet, corners }))}{who('Main target in the box', sheet.set.aim, (aim) => onChange({ ...sheet, set: { ...sheet.set, aim } }))}</fieldset>
    <fieldset><legend>How</legend>{PIECES.map((p) => <div key={p.key} className="set"><span>{p.name}</span><Pick label={p.name} value={sheet.set[p.key] as string | number} options={p.options} onChange={(v) => onChange({ ...sheet, set: { ...sheet.set, [p.key]: v } as Sheet['set'] })} /></div>)}</fieldset></div>;
}
/** What one man does: a role with the ball, a job without it, and up to two instructions of his own */
export function JobPanel({ sheet, slot, onChange }: { sheet: Sheet; slot: number; onChange: (s: Sheet) => void }) {
  const asks = new Map(sheet.asks), mine = asks.get(slot) ?? [], out = slotsOf(sheet.form)[slot]!, into = slotsOf(sheet.formIn)[slot]!, far = Math.round(journeys(sheet.form, sheet.formIn)[slot]!);
  const put = <T,>(list: T[], v: T): T[] => list.map((x, i) => (i === slot ? v : x));
  const ask = (a: Ask) => { const next = mine.includes(a) ? mine.filter((x) => x !== a) : [...mine.filter((x) => typeof x !== 'string' || AGAINST[x] !== a), a].slice(-2); asks.set(slot, next); if (!next.length) asks.delete(slot); onChange({ ...sheet, asks: [...asks] }); };
  const phase = (withBall: boolean) => {
    const pos = withBall ? into : out, list = rolesFor(pos, withBall), roles = withBall ? sheet.rolesIn : sheet.roles, duty = withBall ? sheet.dutyIn : sheet.duty, role = list.includes(roles[slot]!) ? roles[slot]! : list[0]!, words = withBall ? DUTY : HEIGHT;
    const set = (r: RoleId, d: Duty) => { const now = ROLES[r].duties.includes(d) ? d : ROLES[r].duties.includes(0) ? 0 : ROLES[r].duties[0]!; onChange(withBall ? { ...sheet, rolesIn: put(roles, r), dutyIn: put(duty, now) } : { ...sheet, roles: put(roles, r), duty: put(duty, now) }); };
    // a centre-back stays in line with the others: dropping one deeper does nothing in a match, so it is not offered
    const duties = ROLES[role].duties.filter((d) => withBall || pos !== 'CB' || d >= 0);
    return <fieldset><legend>{withBall ? 'With the ball' : 'Without the ball'}, {pos}</legend>
      <label className="set"><span>{withBall ? 'Role' : 'Job'}<small>{JOBS[role]}</small></span><select aria-label={withBall ? 'Role with the ball' : 'Job without the ball'} value={role} onChange={(e) => set(e.target.value as RoleId, duty[slot]!)}>{list.map((r) => <option key={r} value={r}>{cap(r)}</option>)}</select></label>
      {pos !== 'GK' && duties.length > 1 && <div className="set"><span>{withBall ? 'Duty' : 'Height'}</span><Pick label={withBall ? 'Duty' : 'Height'} value={duty[slot]!} options={duties.map((d) => [d, words[d]!] as const)} onChange={(d: Duty) => set(role, d)} /></div>}</fieldset>;
  };
  return <div className="job">{phase(true)}{phase(false)}{far >= 8 && <p className="small soft">About {far} metres between his two places. He runs it every time the ball changes hands.</p>}
    {slot > 0 && <div><span>Personal instructions <small className="soft">two at most</small></span><div className="chips">{ASKS.map(([a, name]) => <button key={a} type="button" aria-pressed={mine.includes(a)} onClick={() => ask(a)}>{name}</button>)}</div></div>}</div>;
}
