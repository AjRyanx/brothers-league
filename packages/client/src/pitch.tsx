/** The pitch on the team screen: your eleven in one of the three formations, or where they stand in a match */
import { type DragEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { moveTo, nearSpot, ROWS, settingsOf, shapeFacts, slotsOf, spotPosition, spotsOf, teamShape } from '@bl/engine';
import type { PlayerRow } from '@bl/server/protocol';
import type { Kits } from '@bl/art';
import type { Unit } from '@bl/shared';
import { Face, Diff, Ovr } from './bits.tsx';
import { sign } from './screens/club.tsx';
import { setSpot } from './ideas.ts';
import { formAt, isMoment, PHASE, type Phase, setForm, SPOTS, type View } from './tactics.tsx';
import { apart } from './spread.ts';
import type { Formation, Sheet } from './types.ts';

/** Where the 25 spots and the goalkeeper are drawn, in hundredths of the pitch */
const Y = [75.5, 59.7, 43.9, 28.1, 12.3], X = [12.5, 31.2, 50, 68.8, 87.5], at = (spot: number) => (spot ? { x: X[(spot % 10) - 1]!, y: Y[Math.floor(spot / 10) - 1]! } : { x: 50, y: 92 });
/** near their goal the spots are drawn at their real place */
const NEAR = (spot: number) => { const [x, y] = nearSpot(spot); return { x: (y / 68) * 100, y: ((105 - x) / 105) * 100 }; }, NEARBY = ['level with the halfway line', 'behind the ball', 'at the edge of the attack', 'at their box', 'in front of the goal'], /** how far from their goal the ball is then, from yours */ ENDS = 88;
export interface OnPitch { who: PlayerRow; /** what he shows here, and how much that changed */ level: number; diff: number; /** what the chosen man from the bench would show in this place */ trial?: { level: number; diff: number } }
/** A formation, small */
export const Thumb = ({ form }: { form: Formation }) => <svg className="thumb" viewBox="0 0 40 50" aria-hidden="true"><rect width="40" height="50" rx="4" /><path d="M0 25H40" />{[0, ...spotsOf(form)].map((s) => <circle key={s} cx={at(s).x * 0.4} cy={at(s).y * 0.5} r="2.5" />)}</svg>;
/** The slots whose place is another one than in the formation they come from */
export const movers = (sheet: Sheet, phase: Phase): number[] => { const from = spotsOf(comesFrom(sheet, phase)); return phase === 'base' ? [] : spotsOf(formAt(sheet, phase)).flatMap((s, i) => (s === from[i] ? [] : [i + 1])); };
const comesFrom = (sheet: Sheet, phase: Phase): Formation => (phase === 'formIn' || isMoment(phase) ? sheet.form : phase === 'form' ? sheet.formIn : sheet.base);
const LINES: [Unit, string[]][] = [['Attack', ['LW', 'RW', 'ST']], ['Midfield', ['DM', 'CM', 'AM', 'LM', 'RM']], ['Defence', ['LB', 'CB', 'RB', 'LWB', 'RWB']], ['Keeper', ['GK']]];

export function Pitch({ sheet, men, kits, short, phase, view, ball: at50, onBall, picked, onPick, onSwap, onChange, units, before }: { sheet: Sheet; /** in slot order */ men: OnPitch[]; kits: Kits; short: (name: string) => string; phase: Phase; view: View; ball: number; onBall: (v: number) => void; picked?: number; onPick: (id: number) => void; onSwap: (a: number, b: number) => void; onChange: (s: Sheet, say: string) => void; units: Record<Unit, number>; /** the units of the saved team, while there are changes */ before?: Record<Unit, number> }) {
  const box = useRef<HTMLDivElement>(null), [size, setSize] = useState({ w: 0, h: 0 }), [drag, setDrag] = useState(false), [over, setOver] = useState<string>();
  // arrows and bands are drawn in real pixels, so they need to know how big the pitch is
  useLayoutEffect(() => { const e = box.current!, look = () => setSize({ w: e.clientWidth, h: e.clientHeight }), o = new ResizeObserver(look); look(); o.observe(e); return () => o.disconnect(); }, []);
  const play = view !== 'places', goal = view === 'goal', ball = goal ? ENDS : at50, withBall = phase === 'formIn', form = formAt(sheet, phase), slots = slotsOf(form), spots = spotsOf(form), slot = picked === undefined ? -1 : sheet.xi.indexOf(picked), { w, h } = size;
  const tac = useMemo(() => settingsOf(sheet), [sheet]), real = play ? teamShape(tac, ball, withBall, new Map(sheet.asks)) : [], facts = view === 'play' ? shapeFacts(tac, ball, withBall) : undefined;
  // a team packed into one end has no room for eleven full labels: then they are small ones, which need less
  const roomy = play ? apart(real, 14, 11, 7, 97) : [], tight = roomy.some((a, i) => roomy.some((b, j) => j > i && Math.abs(a.x - b.x) < 12 && Math.abs(a.y - b.y) < 9));
  const places = play ? (tight ? apart(real, 10, 8.5, 7, 97) : roomy).map((s) => ({ x: (s.y / 68) * 100, y: ((105 - s.x) / 105) * 100 })) : sheet.xi.map((_, i) => at(i ? spots[i - 1]! : 0));
  const place = (who: number, spot: number) => { if (who > 0) onChange(setForm(sheet, phase, moveTo(form, who, spot)), `${short(men[who]!.who.name)} moves to ${spotPosition(form, spot)}${phase === 'base' ? '' : isMoment(phase) ? `, ${PHASE[phase].toLowerCase()}` : withBall ? ' with the ball' : ' without the ball'}.`); };
  const send = (who: number, spot: number) => { if (who > 0) onChange(setSpot(sheet, who, spot), `${short(men[who]!.who.name)} ends the attack ${NEARBY[Math.floor(spot / 10) - 1]}.`); };
  const drop = (e: DragEvent, to: { spot?: number; id?: number }) => {
    e.preventDefault(); setOver(undefined); setDrag(false);
    const id = Number(e.dataTransfer.getData('text/plain')), who = sheet.xi.indexOf(id), there = to.id === undefined ? to.spot : spots[sheet.xi.indexOf(to.id) - 1];
    if (!id || id === to.id) return;
    // the base formation is where men are picked: one dropped on another swaps with him everywhere. In the other two, a drag moves him in that one only.
    if (goal) { if (who > 0 && to.spot) send(who, to.spot); else if (who > 0 && to.id !== undefined) { const m = places[sheet.xi.indexOf(to.id)]!, gap = (s: number) => Math.hypot((NEAR(s).x - m.x) * 0.68, (NEAR(s).y - m.y) * 1.05); /* dropped on a man: the spot he stands on */ send(who, sheet.near?.[sheet.xi.indexOf(to.id)] || SPOTS.reduce((a, b) => (gap(b) < gap(a) ? b : a))); } return; }
    if (!play && who > 0 && there && (phase !== 'base' || to.id === undefined)) place(who, there); else if (to.id !== undefined) onSwap(id, to.id);
  };
  const hot = (key: string, to: { spot?: number; id?: number }) => ({ onDragOver: (e: DragEvent) => { e.preventDefault(); if (over !== key) setOver(key); }, onDragLeave: () => setOver(undefined), onDrop: (e: DragEvent) => drop(e, to) });
  const from = spotsOf(comesFrom(sheet, phase)), arrows = play ? [] : movers(sheet, phase).map((i) => { const a = at(from[i - 1]!), b = at(spots[i - 1]!), x1 = (a.x / 100) * w, y1 = (a.y / 100) * h, x2 = (b.x / 100) * w, y2 = (b.y / 100) * h, up = y1 > y2 && Math.abs(y1 - y2) > Math.abs(x1 - x2), cut = Math.max(0, 1 - (up ? 66 : 34) / Math.hypot(x2 - x1, y2 - y1)); return { i, x1, y1, x2: x1 + (x2 - x1) * cut, y2: y1 + (y2 - y1) * cut }; });
  const bands = (facts?.units ?? []).map((u) => { const own = real.filter((s) => s.unit === u.unit), xs = own.map((s) => (s.y / 68) * w), ys = own.map((s) => ((105 - s.x) / 105) * h), x = Math.max(4, Math.min(...xs) - 52), y = Math.max(4, Math.min(...ys) - 34); return { unit: u.unit, x, y, w: Math.min(w - 4, Math.max(...xs) + 52) - x, h: Math.max(...ys) + 34 - y }; });
  // each unit's rating stands beside its men, never on top of another
  const base = slotsOf(sheet.base), gut = LINES.flatMap(([unit, of]) => { const own = base.flatMap((s, i) => (of.includes(s) ? [places[i]!.y] : [])); return own.length ? [{ unit, y: own.reduce((a, b) => a + b, 0) / own.length }] : []; }).sort((a, b) => a.y - b.y);
  gut.forEach((o, i) => { if (i) o.y = Math.max(o.y, gut[i - 1]!.y + 10); });
  for (let i = gut.length - 1, most = 95; i >= 0; i--, most -= 10) gut[i]!.y = Math.min(gut[i]!.y, most);
  return <div className={`pw ${view === 'play' ? 'inplay' : ''} ${tight ? 'tight' : ''}`}>
    {view === 'play' && <label className="slide"><span>Ball</span><input type="range" min="15" max="90" value={ball} onChange={(e) => onBall(Number(e.target.value))} aria-label="Where the ball is, from your goal to theirs" /></label>}
    <div className={`pitch ${drag ? 'drag' : ''}`} ref={box}>
      <svg viewBox="0 0 68 105" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#fff" strokeOpacity=".38" strokeWidth="1.5"><path vectorEffect="non-scaling-stroke" d="M2 2H66V103H2ZM2 52.5H66M14 2V17H54V2M14 103V88H54V103M25 2V7.5H43V2M25 103V97.5H43V103" /><ellipse vectorEffect="non-scaling-stroke" cx="34" cy="52.5" rx="9.5" ry="9" /></g></svg>
      <svg className="moves" viewBox={`0 0 ${w || 1} ${h || 1}`} aria-hidden="true"><defs><marker id="arrow" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L8 4L0 8z" fill="#ffd84d" /></marker><marker id="both" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z" fill="#fff" /></marker></defs>
        {bands.map((b) => <g key={b.unit}><rect x={b.x} y={b.y} width={b.w} height={b.h} rx="16" fill="#fff" opacity=".13" /><text x={b.x + 9} y={b.y + 16} fill="#fff" opacity=".85" fontSize="11.5" fontWeight="700">{b.unit}</text></g>)}
        {arrows.map((a) => <g key={a.i} opacity={slot < 0 || slot === a.i ? 1 : 0.3}><circle cx={a.x1} cy={a.y1} r="6" fill="none" stroke="#ffd84d" strokeWidth="2" /><path d={`M${a.x1} ${a.y1}L${a.x2} ${a.y2}`} stroke="#ffd84d" strokeWidth="3" strokeDasharray="7 5" fill="none" markerEnd="url(#arrow)" /></g>)}
        {(phase === 'base' || withBall) && (sheet.plan.swaps ?? []).map(([a, b]) => { const p = places[a]!, q = places[b]!, x1 = (p.x / 100) * w, y1 = (p.y / 100) * h, x2 = (q.x / 100) * w, y2 = (q.y / 100) * h, cut = Math.min(0.4, 40 / Math.hypot(x2 - x1, y2 - y1)), bend = Math.abs(y1 - y2) < 20 ? 26 : 0; return <path key={`${a}/${b}`} opacity={slot < 0 || slot === a || slot === b ? 1 : 0.35} d={`M${x1 + (x2 - x1) * cut} ${y1 + (y2 - y1) * cut - bend}L${x2 + (x1 - x2) * cut} ${y2 + (y1 - y2) * cut - bend}`} stroke="#fff" strokeWidth="3" fill="none" markerStart="url(#both)" markerEnd="url(#both)" />; })}
        {play && <circle cx={w / 2} cy={((105 - ball) / 105) * h} r="7" fill="#fff" stroke="#1b1922" strokeWidth="2" />}</svg>
      {!play && SPOTS.filter((s) => !spots.includes(s)).map((s) => <button key={`s${s}`} className={`spot ${slot > 0 ? 'open' : ''} ${over === `s${s}` ? 'over' : ''}`} style={{ left: `${at(s).x}%`, top: `${at(s).y}%` }} tabIndex={slot > 0 ? undefined : -1} aria-label={`Move him to ${spotPosition(form, s)}, ${ROWS[Math.floor(s / 10) - 1]!.toLowerCase()}, lane ${s % 10}`} {...hot(`s${s}`, { spot: s })} onClick={() => place(slot, s)}>{spotPosition(form, s)}</button>)}
      {goal && SPOTS.filter((s) => !sheet.near?.includes(s)).map((s) => <button key={`n${s}`} className={`spot near ${slot > 0 ? 'open' : ''} ${over === `n${s}` ? 'over' : ''}`} style={{ left: `${NEAR(s).x}%`, top: `${NEAR(s).y}%` }} tabIndex={slot > 0 ? undefined : -1} aria-label={`Send him ${NEARBY[Math.floor(s / 10) - 1]}, lane ${s % 10}`} {...hot(`n${s}`, { spot: s })} onClick={() => send(slot, s)} />)}
      {men.map((m, i) => { const { who, trial } = m, d = trial ? Math.round(trial.diff) : m.diff, bad = who.status === 'injured' || who.status === 'suspended'; return <button key={who.id} data-spot={(goal && !!sheet.near?.[i]) || undefined} className={`man ${picked === who.id ? 'on' : ''} ${bad ? 'out' : ''} ${over === `m${who.id}` ? 'over' : ''}`} draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(who.id)); if (i) setDrag(true); }} onDragEnd={() => { setDrag(false); setOver(undefined); }} {...hot(`m${who.id}`, { id: who.id })} onClick={() => onPick(who.id)} style={{ left: `${places[i]!.x}%`, top: `${places[i]!.y}%` }}>
        <Face who={who} size={42} clothes={i ? kits.home : kits.keeper} />{sheet.captain === i && <abbr title="Captain">C</abbr>}<span className="nm">{short(who.name)}</span>
        {trial ? <span className="lv num" data-d={trial.level < 50 ? 'no' : d > 0 ? 'up' : d < 0 ? 'down' : undefined}>{trial.level < 50 ? '–' : <><Ovr v={trial.level} title="What he would show there" /> <Diff v={d} says /></>}</span> : <span className="lv num"><i>{slots[i]}</i> <Ovr v={m.level} /> <Diff v={d} hide={0.3} /></span>}
      </button>; })}
    </div>
    <div className="gut">{gut.map((o) => { const d = before ? units[o.unit] - before[o.unit] : 0; return <div key={o.unit} className="num" style={{ top: `${o.y}%` }}><Ovr v={units[o.unit]} title="The men of this part of your team together" /><span>{o.unit}</span><Diff v={d} /></div>; })}</div>
  </div>;
}
