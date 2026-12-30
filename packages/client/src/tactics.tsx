/** The tactics board and the settings, used before a match and during one */
import { type DragEvent, type ReactNode, useEffect, useMemo, useState } from 'react';
import { type Far, isPreset, journeys, moveTo, pairUp, READY_MADE, ROLES, rolesFor, ROWS, settingsOf, shapeFacts, shapeName, slotsOf, spotPosition, spotsOf, teamShape, whoDoes, partnersOf } from '@bl/engine';
import type { Kit, Look } from '@bl/art';
import type { TonightView } from '@bl/server/protocol';
import { Face, Pick, lv, said, Diff, Ovr } from './bits.tsx';
import { apart } from './spread.ts';
import type { Ask, Duty, Formation, Plan, RoleId, Sheet } from './types.ts';
import { type NameOf, setFar, setSwap, type Them, warningsOf } from './ideas.ts';
import { call } from './net.ts';
import { Cards, type Page, PAGES, Settings, WhoDoes } from './making.tsx';
import { AGAINST, ASKS, cap, FAR, HEIGHT, JOBS, PIECES, PLAN } from './words.ts';

/** A surname, with an initial where two men in the team share it */
export function shortNames(names: Iterable<string>): (name: string) => string { const seen = new Map<string, number>(), last = (n: string) => n.split(' ').slice(1).join(' ') || n; for (const n of names) seen.set(last(n), (seen.get(last(n)) ?? 0) + 1); return (n) => ((seen.get(last(n)) ?? 0) > 1 ? `${n[0]}. ${last(n)}` : last(n)); }
type Three = readonly [number, number, number];
export const AT = { form: 0, formIn: 1, base: 2, high: 0, deep: 0 } as const;
export interface Man { id: number; name: string; number: number; /** what he shows in each formation: without the ball, with it, base */ levels?: Three; diffs?: Three; energy: number; look?: Look; age?: number; bad?: boolean; off?: boolean }
/** Where the 25 spots are drawn: rows up the pitch, lanes across it */
const ROW = [21, 38, 55, 72, 90], LANE = [8.5, 21.2, 34, 46.8, 59.5];
export const SPOTS = ROW.flatMap((_, r) => LANE.map((_, l) => (r + 1) * 10 + l + 1));
const drawn = (spot: number | undefined): { x: number; y: number } => (spot ? { x: ROW[Math.floor(spot / 10) - 1]!, y: LANE[(spot % 10) - 1]! } : { x: 7.5, y: 34 });
const css = (q: { x: number; y: number }) => ({ left: `${(q.y / 68) * 100}%`, top: `${((105 - q.x) / 105) * 100}%` });
/** Where a man at this spot stands on an upright pitch, for CSS. No spot is the keeper. */
export const onPitch = (spot: number | undefined) => css(drawn(spot));
/** The three formations: how you line up, with the ball, and without it. Without it there can be another place for everybody while they start at the back (`high`), and while they are near your goal (`deep`). */
export type Phase = 'base' | 'formIn' | 'form' | 'high' | 'deep';
export const isMoment = (p: Phase): p is 'high' | 'deep' => p === 'high' || p === 'deep';
/** The formation of a phase. A moment without one of its own is as usual. */
export const formAt = (x: Sheet, p: Phase): Formation => (isMoment(p) ? (x.plan[p] ?? x.form) : x[p]);
/** What the pitch shows: the formation, a match, or the end of an attack */
export type View = 'places' | 'play' | 'goal';
export const PHASE: Record<Phase, string> = { base: 'Base', formIn: 'With the ball', form: 'Without the ball', high: 'Pressing high', deep: 'Near your goal' };
/** Changes one formation and leaves the others alone. Only one that is still the same as the base follows it. */
export const setForm = (x: Sheet, phase: Phase, form: Formation): Sheet => (isMoment(phase) ? { ...x, plan: { ...x.plan, [phase]: form === x.form ? undefined : form } } : phase === 'base' ? { ...x, base: form, form: x.form === x.base ? form : x.form, formIn: x.formIn === x.base ? form : x.formIn } : { ...x, [phase]: form });
/** Picks a ready-made formation. Everybody takes the place nearest to his base one, so nobody runs for nothing. */
export function FormSelect({ sheet, phase, onChange, bare, onFocus }: { sheet: Sheet; phase: Phase; onChange: (s: Sheet) => void; /** without its label */ bare?: boolean; onFocus?: () => void }) {
  const own = !isMoment(phase) || !!sheet.plan[phase], form = formAt(sheet, phase), name = shapeName(form), label = PHASE[phase];
  const list = <select aria-label={label} onFocus={onFocus} value={!own ? 'usual' : isPreset(form) ? name : ''} onChange={(e) => onChange(setForm(sheet, phase, e.target.value === 'usual' ? sheet.form : pairUp(isMoment(phase) ? sheet.form : sheet.base, e.target.value)))}>{isMoment(phase) && <option value="usual">As usual</option>}{own && !isPreset(form) && <option value="" disabled>{`Custom ${name}`}</option>}{READY_MADE.map((f) => <option key={f}>{f}</option>)}</select>;
  return bare ? list : <label>{label}{list}</label>;
}
/** Without the ball: the same everywhere, or other places while they start at the back and near your own goal */
export function Moments({ sheet, phase, onPhase, onChange }: { sheet: Sheet; phase: Phase; onPhase: (p: Phase) => void; onChange: (s: Sheet) => void }) {
  return <div className="moments"><Pick label="Which moment without the ball" value={phase} options={[['form', 'Usual', 'Your shape without the ball'], ['high', `Pressing high${sheet.plan.high ? ' •' : ''}`, 'While the ball is near their goal'], ['deep', `Near your goal${sheet.plan.deep ? ' •' : ''}`, 'While the ball is near your goal']]} onChange={onPhase} />{isMoment(phase) && <FormSelect bare sheet={sheet} phase={phase} onChange={onChange} />}</div>;
}
/** The next opponent's men who could play, the best first. The goalkeeper is left out: nobody marks him. */
export function useThem(club: number | undefined, only?: ReadonlySet<number>): Them[] {
  const [rows, setRows] = useState<Them[]>([]);
  useEffect(() => { let on = true; setRows([]); if (club !== undefined) call('squad', { club }).then((r) => { if (on) setRows(r.filter((p) => p.position !== 'GK' && p.status !== 'injured' && p.status !== 'suspended').sort((a, b) => lv(b) - lv(a)).map((p) => ({ ...p, says: said(p) }))); }).catch(() => undefined); return () => { on = false; }; }, [club]);
  return only ? rows.filter((p) => only.has(p.id)) : rows;
}
/** Two men change places. The captain and the takers stay the same men. */
export function swapMen(x: Sheet, a: number, b: number): Sheet {
  const xi = x.xi.slice(), bench = x.bench.slice(), i = xi.indexOf(a), j = xi.indexOf(b);
  if (i >= 0 && j >= 0) { xi[i] = b; xi[j] = a; const at = (s: number) => (s === i ? j : s === j ? i : s); return { ...x, xi, captain: at(x.captain), penalties: at(x.penalties), corners: at(x.corners), set: { ...x.set, aim: at(x.set.aim), ...(x.set.holdWho && { holdWho: x.set.holdWho.map((s) => (s ? at(s) : 0)) }) } }; }
  if (i < 0 && j < 0) { const p = bench.indexOf(a), q = bench.indexOf(b); if (p >= 0 && q < 0) bench[p] = b; else if (q >= 0 && p < 0) bench[q] = a; else return x; return { ...x, bench }; }
  const slot = Math.max(i, j), on = i >= 0 ? b : a, off = i >= 0 ? a : b, seat = bench.indexOf(on);
  xi[slot] = on;
  if (seat >= 0) bench[seat] = off;
  return { ...x, xi, bench };
}
/** The small board beside a match. The team screen has its own, in pitch.tsx. */
export function Board({ sheet, phase, men, kit, keeper, picked, onPick, onChange }: { sheet: Sheet; phase: Phase; men: Map<number, Man>; kit: Kit; keeper: Kit; picked?: number; onPick: (id: number) => void; /** moves men on the grid */ onChange: (s: Sheet) => void }) {
  const [ball, setBall] = useState(phase === 'high' ? 78 : phase === 'deep' ? 25 : 50), [inPlay, setPlay] = useState(false), withBall = phase === 'formIn', play = inPlay && phase !== 'base', tac = useMemo(() => settingsOf(sheet), [sheet]), asks = useMemo(() => new Map(sheet.asks), [sheet]), facts = shapeFacts(tac, ball, withBall), short = shortNames(sheet.xi.map((id) => men.get(id)?.name ?? ''));
  const form = formAt(sheet, phase), other = phase === 'base' ? form : withBall || isMoment(phase) ? sheet.form : sheet.formIn, spots = spotsOf(form), from = spotsOf(other), slots = slotsOf(form), slot = picked === undefined ? -1 : sheet.xi.indexOf(picked);
  const real = play ? teamShape(tac, ball, withBall, asks) : [], at = play ? apart(real) : sheet.xi.map((_, i) => ({ slot: i, ...drawn(spots[i - 1]) }));
  const place = (who: number, spot: number) => { if (who < 1) return; onChange(setForm(sheet, phase, moveTo(form, who, spot))); if (slot === who) onPick(sheet.xi[who]!); };
  const dropped = (e: DragEvent, to: { spot?: number; id?: number }) => {
    e.preventDefault();
    const id = Number(e.dataTransfer.getData('text/plain')), who = sheet.xi.indexOf(id), there = to.id === undefined ? to.spot : spots[sheet.xi.indexOf(to.id) - 1];
    if (!id || id === to.id) return;
    if (!play && who > 0 && there) place(who, there);
  };
  const same = sheet.form === sheet.base && sheet.formIn === sheet.base, path = (i: number) => { const a = drawn(from[i - 1]), b = drawn(spots[i - 1]), d = Math.hypot(b.x - a.x, b.y - a.y), cut = Math.min(0.9, Math.max(0, 1 - 7 / d)); return `M${a.y} ${105 - a.x}L${a.y + (b.y - a.y) * cut} ${105 - a.x - (b.x - a.x) * cut}`; };
  const travels = !play && spots.length ? spots.flatMap((s, i) => (s === from[i] ? [] : [i + 1])) : [];
  return <div className="boardwrap smallboard">
    {phase !== 'base' && <div className="boardbar"><Pick label="View" value={play ? 1 : 0} options={[[0, 'Formation', 'Place your men'], [1, 'In play', 'Where they stand in a match, with your instructions']]} onChange={(v) => setPlay(v === 1)} /></div>}
    <div className="board">
      <svg viewBox="0 0 68 105" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="to" viewBox="0 0 6 6" refX="4" refY="3" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L6 3L0 6z" fill="#ffe27a" /></marker></defs>{Array.from({ length: 7 }, (_, i) => <rect key={i} y={i * 15} width="68" height="7.5" fill="#fff" opacity=".05" />)}<g fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth=".35"><rect x="1" y="1" width="66" height="103" /><path d="M1 52.5H67M13.8 1V17.5H54.2V1M13.8 104V87.5H54.2V104M24.8 1V6.5H43.2V1M24.8 104V98.5H43.2V104" /><circle cx="34" cy="52.5" r="9.15" /></g>
        {play && facts.units.map((u) => { const own = real.filter((s) => s.unit === u.unit), top = Math.max(...own.map((s) => s.x)), low = Math.min(...own.map((s) => s.x)), l = Math.min(...own.map((s) => s.y)), r = Math.max(...own.map((s) => s.y)); return <rect key={u.unit} x={l - 5} y={105 - top - 4} width={r - l + 10} height={top - low + 8} rx="4" fill="#fff" opacity=".1" />; })}
        {travels.map((i) => <path key={i} d={path(i)} stroke="#ffe27a" strokeWidth=".6" strokeDasharray="1.6 1.2" fill="none" markerEnd="url(#to)" opacity={slot < 0 || slot === i ? 0.95 : 0.3} />)}
        {play && <circle cx="34" cy={105 - ball} r="1" fill="#fff" stroke="#1d2430" strokeWidth=".3" />}</svg>
      {!play && SPOTS.filter((s) => !spots.includes(s)).map((s) => <button key={s} className={`spot ${slot > 0 ? 'open' : ''}`} style={css(drawn(s))} disabled={slot < 1} aria-label={`Move him to ${spotPosition(form, s)}, ${ROWS[Math.floor(s / 10) - 1]!.toLowerCase()}, lane ${s % 10}`} onDragOver={(e) => e.preventDefault()} onDrop={(e) => dropped(e, { spot: s })} onClick={() => place(slot, s)}>{spotPosition(form, s)}</button>)}
      {at.map((s) => { const m = men.get(sheet.xi[s.slot]!); if (!m) return null; return <button key={m.id} className={`man ${picked === m.id ? 'on' : ''} ${m.bad ? 'bad' : ''}`} disabled={m.off} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', String(m.id))} onDragOver={(e) => e.preventDefault()} onDrop={(e) => dropped(e, { id: m.id })} onClick={() => onPick(m.id)} style={css(s)}>
        {m.look && <Face who={{ id: m.id, look: m.look, age: m.age ?? 25 }} size={34} clothes={s.slot ? kit : keeper} />}<span className="nm">{short(m.name)}{sheet.captain === s.slot && <abbr title="Captain">C</abbr>}</span><span className="lv num"><i>{slots[s.slot]}</i>{m.levels && <Ovr v={m.levels[AT[phase]]} />}{m.diffs && <Diff v={m.diffs[AT[phase]]} hide={0.3} />}</span>
      </button>; })}
    </div>
    {play ? <div className="boardbar under"><label>Ball<input type="range" min="15" max="90" value={ball} onChange={(e) => setBall(Number(e.target.value))} aria-label="Where the ball is, from your goal to theirs" /></label></div>
      : <div className="boardbar under"><span className="small soft">{phase === 'base' ? `You line up like this for every kick-off, and the eleven is picked for these places. ${same ? 'You keep it all match.' : 'After that, the other two take over.'}` : isMoment(phase) ? `${phase === 'high' ? 'While the ball is near their goal' : 'While the ball is near your goal'}. ${travels.length ? 'Arrows show who leaves his usual place.' : 'Everybody stands as usual.'} Drag a man to change it.` : <>{travels.length ? `Arrows show where ${travels.length === 1 ? 'one man comes' : `${travels.length} men come`} from when ${withBall ? 'you win' : 'you lose'} the ball.` : 'The same as when ' + (withBall ? 'they have' : 'you have') + ' the ball.'} Drag a man to move him in this one only.</>}</span>{isMoment(phase) ? sheet.plan[phase] && <button type="button" className="bt" onClick={() => onChange(setForm(sheet, phase, sheet.form))}>As usual</button> : phase !== 'base' && form !== sheet.base && <button type="button" className="bt" onClick={() => onChange(setForm(sheet, phase, sheet.base))}>Same as base</button>}</div>}
    {play && <p className="small soft num">{Math.round(facts.length)} m long, {Math.round(facts.width)} m wide. {facts.units.map((u) => `${u.unit} ${Math.round(u.height)} m`).join(', ')} from your goal.</p>}
    {phase !== 'base' && facts.warnings.map((w) => <p key={w} className="small warnc">{w}</p>)}
  </div>;
}
/** The Instructions tab. `ideas`: who could do each attacking idea, as the server worked it out. */
/** the page he was on, also after another tab: once for the Team screen, once for the match */
const lastPage: { team: Page; match: Page } = { team: 'start', match: 'start' };
export function PlanPanel({ sheet, name, styleOf, ideas, them, rules, onChange }: { /** what stands on the page about changing plan by itself */ rules?: ReactNode; sheet: Sheet; name: NameOf; /** the playstyle of the man in this place */ styleOf?: (slot: number) => string | undefined; /** the men of the other team he can do something about */ them?: readonly Them[]; ideas?: TonightView['ideas']; onChange: (s: Sheet, say?: string) => void }) {
  const warnings = warningsOf(sheet, name, styleOf), place = rules ? 'team' : 'match', [at, setAt] = useState<Page>(lastPage[place]), open = (p: Page) => { lastPage[place] = p; setAt(p); };
  return <div className="plan" data-page={at}><div className="pages" role="group" aria-label="Instructions about">{[...PAGES, ...(rules ? [['rules', 'Change plan'] as const] : [])].map(([k, n]) => <button key={k} type="button" aria-pressed={at === k} onClick={() => open(k)}>{n}</button>)}</div>
    {at === 'start' && <Settings group="Always" sheet={sheet} onChange={onChange} />}
    {at === 'start' && warnings.length > 0 && <ul className="clash" aria-label="Choices that work against each other">{warnings.slice(0, 2).map((w) => <li key={w.text}><span>{w.text}</span><button type="button" className="bt" onClick={() => onChange(w.to, `${w.fix}.`)}>{w.fix}</button></li>)}{warnings.length > 2 && <li className="small">And {warnings.length - 2} more.</li>}</ul>}
    {at === 'who' ? <WhoDoes sheet={sheet} name={name} onChange={onChange} /> : at === 'rules' ? rules : <Cards page={at} open={open} sheet={sheet} suits={ideas} them={them} name={name} onChange={onChange} />}</div>;
}
export function PiecesPanel({ sheet, men, onChange, shootout }: { sheet: Sheet; men: Map<number, Man>; onChange: (s: Sheet) => void; /** the penalties are next: nothing else counts now */ shootout?: boolean }) {
  // the takers of a shoot-out, by man and not by place: a man who is taken off simply drops out
  const here = sheet.xi.filter((id) => !men.get(id)?.off), order = (sheet.shootout ?? []).filter((id) => here.includes(id)), taker = (k: number, id: number) => { const old = order[k], next = order.map((x) => (x === id && old !== undefined ? old : x)); if (!id) next.splice(k, 1); else if (k < next.length) next[k] = id; else next.push(id); const { shootout: _, ...rest } = sheet; onChange(next.length ? { ...rest, shootout: next } : rest); };
  const five = <fieldset className="pairs"><legend>If a cup match goes to penalties</legend><p className="small soft">Automatic: the best taker who is left comes next.</p>{Array.from({ length: Math.min(here.length, order.length + 1) }, (_, k) => <label key={k} className="set"><span>{k < order.length ? `Taker ${k + 1}` : order.length ? 'After them' : 'First taker'}</span><select value={order[k] ?? 0} onChange={(e) => taker(k, Number(e.target.value))}><option value={0}>{k < order.length ? 'Off the list' : 'Automatic'}</option>{here.filter((id) => k < order.length || !order.includes(id)).map((id) => <option key={id} value={id}>{men.get(id)?.name}</option>)}</select></label>)}</fieldset>;
  if (shootout) return <div className="plan pieces">{five}</div>;
  const who = (label: string, value: number, change: (slot: number) => void) => <label className="set"><span>{label}</span><select value={value} onChange={(e) => change(Number(e.target.value))}>{sheet.xi.map((id, i) => <option key={id} value={i}>{men.get(id)?.name}</option>)}</select></label>;
  const hold = sheet.set.hold ?? 2, held = (k: number) => sheet.set.holdWho?.[k] ?? 0;
  const holds = (k: number, slot: number) => onChange({ ...sheet, set: { ...sheet.set, holdWho: [0, 1, 2].map((j) => (j === k ? slot : slot && held(j) === slot ? 0 : held(j))) } });
  return <div className="plan pieces"><fieldset className="pairs"><legend>Who</legend>{who('Captain', sheet.captain, (captain) => onChange({ ...sheet, captain }))}{who('Penalties', sheet.penalties, (penalties) => onChange({ ...sheet, penalties }))}{who('Corners', sheet.corners, (corners) => onChange({ ...sheet, corners }))}{who('Main target', sheet.set.aim, (aim) => onChange({ ...sheet, set: { ...sheet.set, aim } }))}{Array.from({ length: hold }, (_, k) => <label key={k} className="set"><span>Stays back {hold > 1 ? k + 1 : ''}</span><select value={held(k)} onChange={(e) => holds(k, Number(e.target.value))}><option value={0}>Automatic: weakest in the air</option>{sheet.xi.map((id, i) => (i ? <option key={id} value={i}>{men.get(id)?.name}</option> : null))}</select></label>)}</fieldset>
    <fieldset><legend>How</legend>{PIECES.map((p) => <div key={p.key} className="set"><span>{p.name}</span><Pick label={p.name} value={(sheet.set[p.key] ?? 2) as string | number} options={p.options} onChange={(v) => onChange({ ...sheet, set: { ...sheet.set, [p.key]: v } as Sheet['set'] })} /></div>)}</fieldset>{five}</div>;
}
/** What one man does: a role with the ball, how far he goes, a job without it, and instructions of his own */
export function JobPanel({ part = 'job', sheet, slot, name, says, onChange }: { /** one sentence about this man in his role with the ball */ says?: ReactNode; /** his two roles, or what is only for him */ part?: 'job' | 'own'; sheet: Sheet; slot: number; name: NameOf; onChange: (s: Sheet) => void }) {
  const asks = new Map(sheet.asks), mine = asks.get(slot) ?? [], out = slotsOf(sheet.form)[slot]!, into = slotsOf(sheet.formIn)[slot]!, far = Math.round(journeys(sheet.form, sheet.formIn)[slot]!);
  const put = <T,>(list: T[], v: T): T[] => list.map((x, i) => (i === slot ? v : x));
  const ask = (a: Ask) => { const next = mine.includes(a) ? mine.filter((x) => x !== a) : [...mine.filter((x) => typeof x !== 'string' || !AGAINST[x]!.includes(a as string)), a]; asks.set(slot, next); if (!next.length) asks.delete(slot); onChange({ ...sheet, asks: [...asks] }); };
  const partners = partnersOf(sheet.plan, slot), told = ASKS.filter(([a]) => mine.includes(a)), gone = told.length ? told.map(([, n, what]) => `${n}: ${what[0]!.toLowerCase()}${what.slice(1)}.`).join(' ') : 'He plays as his role says.';
  const phase = (withBall: boolean) => {
    const pos = withBall ? into : out, list = rolesFor(pos, withBall), roles = withBall ? sheet.rolesIn : sheet.roles, duty = withBall ? sheet.dutyIn : sheet.duty, role = list.includes(roles[slot]!) ? roles[slot]! : list[0]!, words = HEIGHT, goes = withBall && slot > 0 ? whoDoes(settingsOf(sheet))[slot] : undefined;
    const set = (r: RoleId, d: Duty) => { const now = ROLES[r].duties.includes(d) ? d : ROLES[r].duties.includes(0) ? 0 : ROLES[r].duties[0]!; onChange(withBall ? { ...sheet, rolesIn: put(roles, r), dutyIn: put(duty, now) } : { ...sheet, roles: put(roles, r), duty: put(duty, now) }); };
    // a centre-back stays in line with the others: dropping one deeper does nothing in a match, so it is not offered
    const duties = ROLES[role].duties.filter((d) => withBall || pos !== 'CB' || d >= 0);
    return <fieldset><legend>{withBall ? 'With the ball' : 'Without the ball'}, {pos}</legend>
      <label className="set"><span>{withBall ? 'Role' : 'Job'}</span><select aria-label={withBall ? 'Role with the ball' : 'Job without the ball'} value={role} onChange={(e) => set(e.target.value as RoleId, duty[slot]!)}>{list.map((r) => <option key={r} value={r}>{cap(r)}</option>)}</select>{withBall && says ? null : <small>{JOBS[role]}</small>}</label>{withBall && says}
      {goes && <div className="set"><span>When you attack</span><Pick label="When you attack" value={goes.far as number} options={FAR.map(([n, what], f) => [f, n, what] as const)} onChange={(f) => onChange(setFar(sheet, slot, f as Far))} /><small>{goes.why === 'rule' ? 'At least two men stay back.' : goes.why === 'style' ? 'Your style keeps the full-backs at home.' : goes.why !== 'role' && goes.why !== 'you' ? 'Because of one of your attacking ideas.' : FAR[goes.far]![1]}</small></div>}
      {!withBall && pos !== 'GK' && duties.length > 1 && <div className="set"><span>Height</span><Pick label="Height" value={duty[slot]!} options={duties.map((d) => [d, words[d]!] as const)} onChange={(d: Duty) => set(role, d)} /></div>}{!withBall && far >= 8 && <p className="small soft far2">About {far} metres between his two places. He runs it every time the ball changes hands.</p>}</fieldset>;
  };
  if (part === 'job' || !slot) return <div className="job both">{phase(true)}{phase(false)}</div>;
  return <div className="job">
    {slot > 0 && <fieldset><legend>Personal instructions</legend><div className="chips">{ASKS.map(([a, what, how]) => <button key={a} type="button" title={how} aria-pressed={mine.includes(a)} onClick={() => ask(a)}>{what}</button>)}</div><p className="small soft">{gone}</p></fieldset>}
    {slot > 0 && <fieldset><legend>Changes places with</legend><div className="chips">{sheet.xi.map((_, i) => i).filter((i) => i && i !== slot).reverse().map((i) => <button key={i} type="button" aria-pressed={partners.includes(i)} onClick={() => onChange(setSwap(sheet, slot, i))}>{name(i)}, {slotsOf(sheet.formIn)[i]}</button>)}</div><p className="small soft">{partners.length ? `When one leaves his place, the other takes it until the attack is over. If you lose the ball during a change, both are out of place.` : 'Pick one or several. When one of them leaves his place, the other fills it.'}</p></fieldset>}</div>;
}
