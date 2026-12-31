/** Picking the team: three formations, who plays, what each man does, and what all of it would bring */
import { type DragEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { jobsOf, type PlanLetter, settingsOf, tacticFile, shapeFacts, shapeName, slotsOf, tierName, tierOf } from '@bl/engine';
import type { PlayerRow, TeamView, TonightView } from '@bl/server/protocol';
import { Bar, Card, Diff, Face, Ovr, Pick, StatusPill, STYLE_NAME, Why, Level, lv } from '../bits.tsx';
import { useOpening } from '../opening.tsx';
import { call } from '../net.ts';
import { movers, type OnPitch, Pitch, Thumb } from '../pitch.tsx';
import { clubOf, type Draft, fail, getReady, go, leftDraft, onTop, stay, type TeamTab, unsaved, useApp } from '../state.ts';
import { AT, FormSelect, isMoment, JobPanel, type Man, Moments, PHASE, type Phase, PiecesPanel, PlanPanel, setForm, shortNames, swapMen, useThem, type View } from '../tactics.tsx';
import { setSpot } from '../ideas.ts';
import { PlansBox, Rules } from '../plans.tsx';
import { Ideas } from './season.tsx';
import { useTries } from '../tries.ts';
import type { PresetId, Sheet } from '../types.ts';
import { besideOf, himself, inRole, type Mate, pairOf, pairSays } from '../people.ts';
import { cap, styleSays } from '../words.ts';
import { sign } from './club.tsx';
import { Opponent } from './matchday.tsx';

const same = (a: Sheet, b: Sheet) => JSON.stringify(a) === JSON.stringify(b);
export function Team({ player, replace, at: first }: { player?: number; replace?: boolean; at?: TeamTab }) {
  const app = useApp(), home = app.home!, me = home.manager.club, lobby = app.place?.lobby;
  const [initial, players] = useOpening(() => [call('team', { plan: leftDraft()?.plan }), call('squad', { club: me })]);
  const [rows, setRows] = useState<PlayerRow[]>(players), [saved, setSaved] = useState<TeamView>(initial), [sheet, setSheet] = useState<Sheet>(() => leftDraft() ? onTop(leftDraft()!, initial.sheet) : initial.sheet), [t, setT] = useState<TonightView>(initial.tonight), last = useRef(0), latest = useRef<Sheet>(undefined);
  const [tab, setTab] = useState<TeamTab>(first ?? 'players'), [picked, setPicked] = useState<number | undefined>(player), [sub, setSub] = useState<'job' | 'own' | 'swap'>(replace ? 'swap' : 'job'), [phase, setPhase] = useState<Phase>('base'), [wish, setView] = useState<View>('places'), [ball, setBall] = useState(50), [tactics, setTactics] = useState(false), [pickMenu, setPickMenu] = useState(false), [others, setOthers] = useState(false), [said, setSaid] = useState<{ text: string; undo?: () => void }>();
  const next = home.next && (home.next.home === me ? home.next.away : home.next.home), them = useThem(next);
  useEffect(() => { stay({ at: 'team', tab, player: picked }); }, [tab, picked]);
  /** another formation to look at, with the ball where it counts */
  const show = (f: Phase) => { setPhase(f); if (f === 'high' || f === 'deep' || isMoment(phase)) setBall(f === 'high' ? 78 : f === 'deep' ? 25 : 50); };
  latest.current = sheet;
  // a new day changes the men, not what he was working on
  const held = useRef(leftDraft()), at = useRef<PlanLetter>(held.current?.plan), round = useRef(home.round), clean = useRef(true);
  useEffect(() => { const mineAtOpen = latest.current; let active = true; Promise.all([call('team', { plan: at.current }), call('squad', { club: me })]).then(async ([v, r]) => {
    if (!active) return;
    // he left with changes that were not saved: they are still here
    const left = held.current; held.current = undefined;
    if (left && latest.current === mineAtOpen) {
      const x = await call('team.try', { sheet: onTop(left, v.sheet) }).catch(() => undefined);
      if (!active || latest.current !== mineAtOpen) return;
      setSaved(v); setRows(r); round.current = home.round;
      if (x) { setSheet(x.sheet); setT(x.tonight); if (!same(x.sheet, v.sheet)) setSaid({ text: 'Your changes are still here, not saved yet.' }); }
      else { setSheet(v.sheet); setT(v.tonight); setSaid({ text: 'Your changes no longer fit your squad. This is the team you saved.' }); }
      return;
    }
    setSaved(v); setRows(r);
    const mine = latest.current, keep = mine && !clean.current && round.current === home.round;
    round.current = home.round;
    if (!keep) { setSheet(v.sheet); setT(v.tonight); return; }
    const x = await call('team.try', { sheet: mine });
    if (latest.current === mine) setT(x.tonight);
  }).catch(fail); return () => { active = false; }; }, [me, home.round, home.date]);
  // the Ready button needs to know what is not saved yet, on whatever screen it is pressed
  const how = useRef<() => Promise<boolean>>(undefined), dirty = !!sheet && !!saved && (!!saved.copy || !same(sheet, saved.sheet));
  clean.current = !dirty;
  const work = useRef<Omit<Draft, 'of'>>(undefined); work.current = sheet && saved && !same(sheet, saved.sheet) ? { plan: saved.plan, sheet, from: saved.sheet } : undefined;
  // until the page has loaded, what he left stays where it is
  const ready = !!sheet;
  useEffect(() => { if (!ready) return; unsaved(dirty ? () => how.current!() : undefined); return () => unsaved(undefined, work.current); }, [dirty, ready]);
  useEffect(() => { if (!said) return; const x = setTimeout(() => setSaid(undefined), 6000); return () => clearTimeout(x); }, [said]);
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setTactics(false); setPickMenu(false); setPicked(undefined); } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, []);
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]), short = useMemo(() => shortNames(rows.map((r) => r.name)), [rows]);
  // what other men would bring: the chosen one from the bench in every place, or everybody else in the place of the chosen one
  const slot = picked === undefined || !sheet ? -1 : sheet.xi.indexOf(picked), wanted = tab === 'players' && sheet && picked !== undefined && byId.has(picked) ? slot < 0 ? sheet.xi.map((id) => swapMen(sheet, picked, id)) : sub === 'swap' ? [...rows.filter((r) => !sheet.xi.includes(r.id)), ...sheet.xi.filter((id) => id !== picked).map((id) => ({ id }))].map((r) => swapMen(sheet, picked, r.id)) : [] : [];
  const tried = useTries(wanted, `${me}/${home.round}/${home.date}`);
  if (!rows.length || !sheet.xi.every((id) => byId.has(id))) {
    return <section role="alert"><p>The team no longer matches your squad.</p><button className="bt" onClick={() => go({ at: 'squad' })}>View squad</button></section>;
  }

  const put = (x: Sheet, v: TonightView) => { last.current++; setSheet(x); setT(v); };
  /** Shows a change at once, then asks what it would bring out */
  const change = (x: Sheet, text = 'Changed.') => {
    if (same(x, sheet)) return;
    const n = ++last.current, was = { sheet, t };
    setSheet(x);
    setSaid({ text, undo: () => { put(was.sheet, was.t); setSaid(undefined); } });
    call('team.try', { sheet: x }).then((r) => { if (n === last.current) { setSheet(r.sheet); setT(r.tonight); } }).catch((e: unknown) => { if (n === last.current) put(was.sheet, was.t); fail(e); });
  };
  const take = (p: Promise<{ sheet: Sheet; tonight: TonightView; changes?: string[] }>, text: string) => { const n = ++last.current, was = { sheet, t }; setTactics(false); setPickMenu(false); p.then((r) => { if (n !== last.current) return; setSheet(r.sheet); setT(r.tonight); setPicked(undefined); setSaid({ text: r.changes?.length ? `${r.changes.join('. ')}.` : text, undo: () => { put(was.sheet, was.t); setSaid(undefined); } }); }).catch(fail); };
  const toFile = (name: string) => { const url = URL.createObjectURL(new Blob([`${JSON.stringify(tacticFile(sheet, name), null, 2)}\n`], { type: 'application/json' })), a = document.createElement('a'); a.href = url; a.download = `${name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'tactic'}.tactic.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); setTactics(false); setSaid({ text: `“${name}” is saved as ${a.download}.` }); };
  const fromFile = (f: File) => take((f.size > 40_000 ? Promise.reject(new Error('The file is too big to be a tactic')) : f.text()).then((text) => call('tactic.load', { text, sheet })).then((r) => ({ ...r, changes: r.changes.length ? [`“${r.name}” is on the board`, ...r.changes] : [] })), 'The tactic from the file is on the board. Assistant’s pick can choose an eleven for it.');
  const swap = (a: number, b: number) => { const i = sheet.xi.indexOf(a), j = sheet.xi.indexOf(b), n = (id: number) => short(byId.get(id)!.name); setPicked(undefined); change(swapMen(sheet, a, b), i >= 0 && j >= 0 ? `${n(a)} and ${n(b)} change places.` : i < 0 && j < 0 ? 'Bench changed.' : `${n(i >= 0 ? b : a)} in for ${n(i >= 0 ? a : b)}.`); };
  /** A click only selects. Men are swapped by dragging one onto another, or from the lists of who could play instead. */
  const pick = (id: number) => { setTab('players'); setPicked(picked === id ? undefined : id); };
  const save = async (): Promise<boolean> => { try { const v = await call('team.save', { sheet, plan: saved.plan }); last.current++; setSaved(v); setSheet(v.sheet); setT(v.tonight); setPicked(undefined); setSaid({ text: v.plan === v.starts ? 'Your team is saved.' : `${v.plans.find((p) => p.key === v.plan)!.name} is saved.` }); return true; } catch (e) { fail(e); return false; } };
  how.current = save;
  /** another of his three plans on the board */
  const turn = (p: Promise<TeamView>, text: (v: TeamView) => string) => { setTactics(false); p.then((v) => { at.current = v.plan; last.current++; setSaved(v); setSheet(v.sheet); setT(v.tonight); setPicked(undefined); setSaid({ text: v.changes?.length ? `${v.changes.join('. ')}.` : text(v) }); }).catch(fail); };
  const plan = saved.plans.find((p) => p.key === saved.plan)!, open = (p: PlanLetter) => turn(call('team', { plan: p }), (v) => { const n = v.plans.find((q) => q.key === v.plan)!.name; return v.copy ? `${n} is empty, so this is a copy of the one that starts. Change it and save it.` : `${n} is open.`; });

  const kits = clubOf(me).kits, now = new Map(t.players.map((p) => [p.player, p])), old = new Map(saved.tonight.players.map((p) => [p.player, p]));
  /** himself in the saved team, or else the man whose place he takes */
  const before = (id: number, i: number) => old.get(id) ?? (sheet.form === saved.sheet.form && sheet.formIn === saved.sheet.formIn ? saved.tonight.players[i] : undefined);
  const view: View = phase === 'base' || (wish === 'goal' && phase !== 'formIn') ? 'places' : wish, play = view === 'play', goal = view === 'goal', k = AT[phase], withBall = phase === 'formIn', jobs = jobsOf(sheet), base = slotsOf(sheet.base), known = t.settled.map((v) => Math.round(v * 100));
  const men = sheet.xi.map((id, i): OnPitch => {
    const p = now.get(id), b = before(id, i), who = byId.get(id)!, x = slot < 0 && picked !== undefined ? tried(swapMen(sheet, picked, id))?.players[i] : undefined;
    const show = (q: NonNullable<typeof p>) => (phase === 'base' ? q.level : q.levels[k]);
    return { who, level: p ? show(p) : lv(who), diff: !p ? 0 : dirty ? (b ? show(p) - show(b) : 0) : p.level - p.usual, trial: x && { level: x.level, diff: Math.round(x.level) - Math.round(p?.level ?? lv(who)) } };
  });
  const names = new Map<number, Man>(rows.map((r) => [r.id, { id: r.id, name: r.name, number: r.number, energy: r.energy }]));
  const keep = same3(sheet), far = movers(sheet, phase).length, spotted = sheet.xi.filter((_, i) => sheet.near?.[i]), warnings = phase === 'base' || goal ? [] : shapeFacts(settingsOf(sheet), ball, withBall).warnings, facts = play ? shapeFacts(settingsOf(sheet), ball, withBall) : undefined;
  /** who plays around him with the ball, by the sheet on the board */
  const intoNow = slotsOf(sheet.formIn), mates = (without: number): Mate[] => sheet.xi.flatMap((id, i) => (i === without ? [] : [{ id, name: short(byId.get(id)!.name), position: intoNow[i]!, style: byId.get(id)!.style, role: sheet.rolesIn[i]! }]));
  /** what he would do in this place, himself, and with whom he goes well there */
  const says = (r: PlayerRow, i: number) => { const men = mates(i), pos = intoNow[i]!, pair = pairOf(r.id, pos, r.style, men); return { himself: himself(r.style, pos, besideOf(r.id, pos, men)), pair }; };
  const drag = (id: number) => ({ draggable: true, onDragStart: (e: DragEvent) => e.dataTransfer.setData('text/plain', String(id)), onDragOver: (e: DragEvent) => e.preventDefault(), onDrop: (e: DragEvent) => { e.preventDefault(); const f = Number(e.dataTransfer.getData('text/plain')); if (f && f !== id) swap(f, id); } });
  const row = (id: number, side: ReactNode, onClick = () => pick(id), about?: ReactNode) => { const r = byId.get(id)!; return <li key={id}><button aria-pressed={picked === id} {...drag(id)} onClick={onClick}><Face who={r} size={32} clothes={r.position === 'GK' ? kits.keeper : kits.home} /><span className="nm" title={[r.position, ...r.others].join(', ')}>{r.name} <StatusPill p={r} /><small>{[r.position, ...r.others.slice(0, 2)].join(', ')}</small></span>{side}</button>{about}</li>; };
  const step = (d: number) => <b className="step"><Diff v={d} says /></b>;

  /** Everybody he takes along, as on the sheet that goes to the referee, with how each of them is today */
  const teamSheet = () => {
    const played = rows.some((r) => r.apps), tired = sheet.xi.flatMap((id) => { const r = byId.get(id)!; return r.energy < 78 ? [short(r.name)] : []; }), does = (i: number) => ([['C', sheet.captain, 'Captain'], ['P', sheet.penalties, 'Takes the penalties'], ['K', sheet.corners, 'Takes the corners']] as const).filter(([, s]) => s === i), games = (r: PlayerRow) => <span className="last5" aria-label="His last ratings">{r.recent.slice(-5).map((v, i) => <i key={i} title={v.toFixed(1)} data-k={v >= 7 ? 'good' : v < 6 ? 'bad' : 'even'} style={{ height: `${Math.max(15, Math.min(100, (v - 4) * 22))}%` }} />)}</span>;
    const line = (id: number, at: string, i: number) => { const r = byId.get(id)!, p = now.get(id), x = dirty ? p && (before(id, i)?.level ?? p.level) : p?.usual; return <tr key={id} className="pick" aria-selected={picked === id} {...drag(id)} onClick={() => pick(id)}><td><b>{at}</b></td><td><span className="row"><Face who={r} size={22} clothes={r.position === 'GK' ? kits.keeper : kits.home} /><button className="link name" data-man={id}>{r.name}</button>{does(i).map(([k, , what]) => <i key={k} className="duty1" title={what}>{k}</i>)}<StatusPill p={r} /></span></td><td><Bar v={r.energy} label={`${r.energy}% energy`} /></td>{played && <><td>{games(r)}</td><td className="r num">{r.apps || ''}</td><td className="r num">{r.goals || ''}</td></>}<td className="r">{p && x !== undefined && <Diff v={p.level - x} hide={0.3} />}</td><td className="r"><Ovr v={p?.level ?? lv(r)} {...(r.guess && { guess: true })} title={p ? 'What he shows today' : undefined} /></td></tr>; };
    return <div className="sheet1"><p className="small">{tired.length ? <><b className="warnc">Short of energy:</b> {tired.join(', ')}.</> : 'Everybody in your eleven is fresh.'} <span className="soft">{dirty ? 'Green and red: what your changes do.' : 'Green and red: today against his usual level.'}</span></p>
      <table className="players"><thead><tr><th></th><th>Starting eleven</th><th>Energy</th>{played && <><th>Last 5</th><th className="r">Apps</th><th className="r">Goals</th></>}<th></th><th className="r">Today</th></tr></thead><tbody>{sheet.xi.map((id, i) => line(id, base[i]!, i))}<tr className="group"><th colSpan={played ? 8 : 5}><span className="row sp">Bench <button className="link small" onClick={() => setOthers(true)}>Not in the squad: {rows.length - sheet.xi.length - sheet.bench.length}</button></span></th></tr>{sheet.bench.map((id) => line(id, byId.get(id)!.position, -1))}</tbody></table></div>;
  };
  const lists = () => {
    const rest = rows.filter((r) => !sheet.xi.includes(r.id) && !sheet.bench.includes(r.id)).sort((a, b) => lv(b) - lv(a)), plain = (id: number) => { const r = byId.get(id)!; return row(id, <><Bar v={r.energy} label={`${r.energy}% energy`} /><Level p={r} /></>); };
    const moved = dirty ? t.players.map((p, i) => { const b = before(p.player, i); return { p, b, d: p.level - (b?.level ?? p.level) }; }).filter((x) => Math.abs(x.d) >= 0.3).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 6) : [];
    return <>
      {moved.length ? <div className="changes"><h3>What your changes do</h3><ul>{moved.map(({ p, b, d }) => { const r = d > 0 ? p.helps : p.hurts; return <li key={p.player}><span><b>{byId.get(p.player)!.name}</b>{!old.has(p.player) && b && ` for ${byId.get(b.player)!.name}`}{p.fit < 0.88 ? <small className="bad">Out of position</small> : r && <small>{cap(r.text)}</small>}</span><Diff v={d} /></li>; })}</ul></div>
        : <p className="soft">Click a player to set his job or find a replacement. To swap two players, drag one onto the other, here or in the base formation.</p>}
      <div className="lh row sp"><h3>Bench</h3><span className="soft small">{sheet.bench.length} of 7</span></div><ul className="men">{sheet.bench.map(plain)}</ul>
      <div className="lh"><h3>Not in the squad</h3></div><ul className="men">{rest.map((r) => plain(r.id))}</ul></>;
  };
  const chosen = (sel: PlayerRow) => {
    const mine = now.get(sel.id), job = jobs[slot], tasks = [['captain', sheet.captain], ['penalties', sheet.penalties], ['corners', sheet.corners]].flatMap(([n, s]) => (s === slot ? [n] : []));
    return <div className="selected">
      <div className="top"><Face who={sel} size={60} clothes={(slot < 0 ? sel.position === 'GK' : !slot) ? kits.keeper : kits.home} /><div><h2><b>{sel.name}</b> <Ovr v={mine?.level ?? lv(sel)} guess={sel.guess} /></h2><span className="soft">{slot < 0 ? [sel.position, ...sel.others].join(', ') : [base[slot], ...tasks].join(', ')}, {sel.energy}% energy</span> {sel.style && <span className="tag badge1" title={styleSays(sel.style, sel.position)}>{cap(sel.style)}</span>} <StatusPill p={sel} /></div><button className="shut" aria-label="Close" onClick={() => setPicked(undefined)}>×</button></div>
      {slot < 0 ? <>
        <p className="soft hint">The pitch shows what he would bring in each place. Drag him onto a man, or click one of these, to put him in.</p>
        <div className="lh"><h3>Best places for him</h3></div><ul className="men">{men.map((m, i) => ({ m, i, x: m.trial })).filter((o) => o.x).sort((a, b) => b.x!.diff - a.x!.diff || b.x!.level - a.x!.level).slice(0, 4).map(({ m, i, x }) => row(m.who.id, <><span className="soft small">at {base[i]}</span><span className="rt">{step(x!.diff)}<Ovr v={x!.level} title="What he would show there" /></span></>, () => swap(sel.id, m.who.id)))}</ul></>
        : <>
          <Why r={mine?.helps} good /><Why r={mine?.hurts} good={false} />
          {mine && job && job[0] !== job[1] && <p className="small num">With the ball at {job[1]} <Ovr v={mine.levels[1]} />, without it at {job[0]} <Ovr v={mine.levels[0]} /></p>}
          {mine && job && !job.includes(base[slot]!) && <p className="small num">At {base[slot]}, where he lines up <Ovr v={mine.levels[2]} /></p>}
          {mine && job && mine.fit < 0.88 && <p className="small bad">He does not know {job[0] === job[1] ? 'this position' : Math.abs(mine.levels[0] - mine.levels[1]) < 5 ? 'these positions' : job[mine.levels[0] < mine.levels[1] ? 0 : 1]} well.</p>}
          <Pick label="What to do with him" value={sub} options={[['job', 'His role'], ...(slot ? [['own', 'Only for him'] as const] : []), ['swap', 'Replace or move him']]} onChange={setSub} />
          {sub !== 'swap' ? <JobPanel part={sub} sheet={sheet} slot={slot} name={(i) => short(byId.get(sheet.xi[i]!)!.name)} says={(({ himself: he, pair }) => <div className="small says"><p>{inRole(sheet.rolesIn[slot]!)} {he}</p>{pair && <p className={pair.good ? 'good' : 'bad'}>{pairSays(pair)}</p>}</div>)(says(sel, slot))} onChange={(x) => change(x)} /> : instead(sel, mine?.level ?? lv(sel))}</>}
      <div className="row sp foot2"><button className="link" onClick={() => go({ at: 'squad', player: sel.id })}>Open his card</button>{slot >= 0 && sheet.captain !== slot && <button className="link" onClick={() => change({ ...sheet, captain: slot }, `${sel.name} is captain.`)}>Make him captain</button>}</div>
    </div>;
  };
  /** his playstyle in this place, in one sentence */
  const manner = (r: PlayerRow) => { const { himself: he, pair } = says(r, slot); return <span className="manner" title={`${r.style ? `${cap(r.style)}. ${he}` : 'No playstyle of his own.'}${pair ? ` ${pairSays(pair)}` : ''}`}>{r.style && <b>{cap(r.style)}. </b>}{r.style ? he : 'No playstyle of his own.'}{pair && <i className={pair.good ? 'good' : 'bad'}> {pairSays(pair)}</i>}</span>; };
  const instead = (sel: PlayerRow, level: number) => {
    const others = rows.filter((r) => !sheet.xi.includes(r.id)).flatMap((r) => { const x = tried(swapMen(sheet, sel.id, r.id))?.players[slot]; return x ? [{ r, v: x.level }] : []; }).sort((a, b) => b.v - a.v).filter((o, i) => i < 8 && (i < 3 || o.v > level - 14));
    const places = sheet.xi.flatMap((id, i) => { const x = i === slot ? undefined : tried(swapMen(sheet, sel.id, id)); return x ? [{ id, i, d: x.overall - t.overall }] : []; }).sort((a, b) => b.d - a.d).slice(0, 4);
    return <div className="swap1"><p className="small says">{inRole(sheet.rolesIn[slot]!)} {manner(sel)}</p><div className="halves">
      <div><div className="lh row sp"><h3>Instead of him at {base[slot]}</h3><span className="soft small">He shows <Ovr v={level} /></span></div><ul className="men tell">{others.map(({ r, v }) => row(r.id, <><span className="soft small">{sheet.bench.includes(r.id) ? 'Bench' : 'Reserve'}</span><span className="rt">{step(Math.round(v) - Math.round(level))}<Ovr v={v} title="What he would show there" /></span></>, () => swap(sel.id, r.id), manner(r)))}</ul></div>
      <div><div className="lh row sp"><h3>Change places with</h3><span className="soft small">Effect on the team</span></div><ul className="men">{places.map(({ id, i, d }) => row(id, <><span className="soft small">at {base[i]}</span><span className="rt">{Math.abs(d) < 0.05 ? <b className="soft">same</b> : <Diff v={d} />}</span></>, () => swap(sel.id, id)))}</ul></div></div></div>;
  };
  const sel = picked === undefined ? undefined : byId.get(picked), change0 = t.overall - (dirty ? saved.tonight.overall : t.usual);
  return <div className="team">
    <section className="left">
      <div className="ctl">
        <label>Style<select value={sheet.style} onChange={(e) => { const style = e.target.value as PresetId; take(call('team.auto', { sheet, style }), `${STYLE_NAME[style]}. Instructions and eleven follow the style.`); }}>{Object.entries(STYLE_NAME).map(([key, n]) => <option key={key} value={key}>{n}</option>)}</select></label>
        <div className="pop"><button className="bt" aria-expanded={tactics} title="Your three plans for a match, and tactics kept for later" onClick={() => { setPickMenu(false); setTactics(!tactics); }}>Plan {plan.key}{plan.name !== `Plan ${plan.key}` && `: ${plan.name}`} ▾</button>{tactics && <PlansBox view={saved} dirty={dirty} open={open} start={(p) => turn(call('plan.start', { plan: p }), (v) => `${v.plans.find((q) => q.key === p)!.name} starts the match.`)} rename={(p, name) => void call('plan.name', { plan: p, name }).then((plans) => setSaved({ ...saved, plans })).catch(fail)} copy={(to) => void call('team.save', { sheet, plan: to }).then((v) => { setSaved({ ...saved, plans: v.plans }); setSaid({ text: `Plan ${to} is now a copy of this one.` }); }).catch(fail)} toFile={toFile} fromFile={fromFile} load={(name) => take(call('preset.load', { name }), `“${name}” is on the board.`)} drop={(name) => void call('preset.delete', { name }).then((presets) => setSaved({ ...saved, presets })).catch(fail)} keep={(name) => void call('preset.save', { name, sheet }).then((presets) => { setSaved({ ...saved, presets }); setSaid({ text: `Kept as “${name}”.` }); setTactics(false); }).catch(fail)} shut={() => setTactics(false)} />}</div>
        <div className="pop"><button className="bt" aria-expanded={pickMenu} title="Let your assistant pick the starting eleven and bench" onClick={() => { setTactics(false); setPickMenu(!pickMenu); }}>Assistant’s pick ▾</button>{pickMenu && <div className="popin" role="dialog" aria-label="Assistant’s pick"><ul><li><button type="button" onClick={() => take(call('team.auto', { sheet, playersOnly: true }), 'Your assistant picked the eleven and bench. Tactics kept.')}><b>XI &amp; bench only</b><br /><small className="soft">For {shapeName(sheet.base)}, without changing your tactics</small></button></li><li><button type="button" onClick={() => take(call('team.auto', { sheet, keepPlan: true }), 'Your assistant picked the eleven and roles.')}><b>XI, bench &amp; roles</b><br /><small className="soft">Picks players and adjusts roles to fit them</small></button></li></ul></div>}</div>
        <div className="overall"><span><b>{tierName(tierOf(t.overall))} level</b><br />{Math.abs(change0) < 0.05 ? 'Same as' : <><Diff v={change0} /> against</>} {dirty ? 'before' : 'an ordinary day'}</span><Ovr big v={t.overall} title="The eleven in this match together" /></div>
      </div>
      <div className="phases" role="group" aria-label="Your three formations">{(['base', 'formIn', 'form'] as const).map((f) => <div key={f} className={phase === f || (f === 'form' && isMoment(phase)) ? 'on' : ''}><button aria-pressed={phase === f || (f === 'form' && isMoment(phase))} title={f === 'base' ? 'How you line up for a kick-off. Pick your eleven here.' : `Your shape ${PHASE[f].toLowerCase()}`} onClick={() => show(f)}><Thumb form={sheet[f]} /><span>{PHASE[f]}</span></button><FormSelect bare sheet={sheet} phase={f} onFocus={() => setPhase(f)} onChange={(x) => { setPhase(f); change(x, `${PHASE[f]}: ${shapeName(x[f])}.`); }} /><small className="num" title={f === 'base' ? undefined : 'How well they know this style and this formation'}>{f === 'base' ? 'Kick-off' : `${known[f === 'formIn' ? 1 : 0]}% settled`}</small></div>)}</div>
      {(phase === 'form' || isMoment(phase)) && <Moments sheet={sheet} phase={phase} onPhase={show} onChange={(x) => change(x, isMoment(phase) ? `${PHASE[phase]}: ${x.plan[phase] ? shapeName(x.plan[phase]) : 'as usual'}.` : undefined)} />}
      <div className="caption">{goal ? <p><b>The end of an attack.</b> {picked !== undefined && slot > 0 ? `Click a spot to send ${short(byId.get(picked)!.name)} there.` : 'Everybody stands where his job takes him. Drag a man to give him a spot of his own.'}</p> : facts ? <p><b className="num">{Math.round(facts.length)} m long, {Math.round(facts.width)} m wide.</b> {facts.units.map((u) => `${u.unit} ${Math.round(u.height)} m`).join(', ')} from your goal.</p>
        : <p>{phase === 'base' ? `You line up like this for every kick-off, and the eleven is picked for these places. ${keep ? 'You keep it all match.' : 'After that, the other two take over.'}` : isMoment(phase) ? `${phase === 'high' ? 'While the ball is near their goal.' : 'While the ball is near your goal.'} ${far ? 'Arrows show who leaves his usual place.' : 'Everybody stands as usual.'} Drag a man to change it.` : `${far ? `Arrows show where ${far === 1 ? 'one man comes' : `${far} men come`} from when ${withBall ? 'you win' : 'you lose'} the ball.` : `The same as when ${withBall ? 'they have' : 'you have'} the ball.`} Drag a man to move him in this one only.`}</p>}
        {goal && slot > 0 && sheet.near?.[slot] ? <button className="link" onClick={() => change(setSpot(sheet, slot, 0), `${short(byId.get(picked!)!.name)}: back to what his job says.`)}>Take his spot away</button> : goal && spotted.length > 0 && <button className="link" onClick={() => change({ ...sheet, near: undefined }, 'Nobody has a spot of his own.')}>Take all spots away</button>}
        {view === 'places' && phase !== 'base' && !isMoment(phase) && sheet[phase] !== sheet.base && <button className="link" onClick={() => change(setForm(sheet, phase, sheet.base), `${PHASE[phase]}: the same as the base.`)}>Same as base</button>}
        {phase !== 'base' && <Pick label="View" value={view} options={[['places', 'Formation', 'Place your men'], ['play', 'In play', 'Where they stand in a match, with your instructions'], ...(withBall ? [['goal', 'Near their goal', 'Where each man is when the attack ends'] as const] : [])]} onChange={(v: View) => setView(v)} />}</div>
      <Pitch sheet={sheet} men={men} kits={kits} short={short} phase={phase} view={view} ball={ball} onBall={setBall} picked={picked} onPick={pick} onSwap={swap} onChange={change} units={t.units} before={dirty ? saved.tonight.units : undefined} />
      {warnings.length > 0 && <ul className="warnings">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
    </section>
    <Card className="side">
      <div><Pick label="What to set" value={tab} options={[['players', 'Team sheet'], ['plan', 'Instructions'], ['pieces', 'Set pieces'], ...(home.opponent ? [['them', 'Opponent'] as const] : []), ['ideas', 'Ideas']]} onChange={setTab} /></div>
      <div className="body" key={`${tab}/${picked}/${sub}`}>{tab === 'plan' ? <><PlanPanel sheet={sheet} name={(i) => short(byId.get(sheet.xi[i]!)!.name)} styleOf={(i) => byId.get(sheet.xi[i]!)?.style} ideas={t.ideas} them={them} onChange={change} rules={<Rules rules={saved.rules} plans={saved.plans} starts={saved.starts} onChange={(rules) => void call('plan.rules', { rules }).then((x) => setSaved({ ...saved, rules: x })).catch(fail)} />} /></> : tab === 'pieces' ? <PiecesPanel sheet={sheet} men={names} onChange={(x) => change(x)} /> : tab === 'ideas' ? <Ideas /> : tab === 'them' && home.opponent ? <Opponent home={home} /> : sel ? chosen(sel) : !others ? teamSheet() : <><button className="link" onClick={() => setOthers(false)}>Back to the team sheet</button>{lists()}</>}</div>
      <div className={`foot ${dirty ? 'dirty' : ''}`}>
        {t.problems.length ? <p className="bad"><b>{t.problems.join('. ')}.</b></p> : <p role="status">{said ? <b>{said.text}</b> : dirty ? <b>Not saved yet</b> : <><b className="up">✓</b> {saved.plan === saved.starts ? 'Your team is set' : `Plan ${saved.plan} is saved. Plan ${saved.starts} starts the match`}</>}</p>}
        {said?.undo && dirty && <button className="link" onClick={said.undo}>Undo</button>}
        {dirty && <><button className="bt" onClick={() => { if (saved.copy) return open(saved.starts); put(saved.sheet, saved.tonight); setPicked(undefined); setSaid(undefined); }}>Undo all</button><button className={lobby ? 'bt' : 'go'} disabled={t.problems.length > 0} onClick={() => void save()}>{saved.plan === saved.starts ? 'Use this team' : `Save plan ${saved.plan}`}</button></>}
        {dirty && lobby && !lobby.playing && !lobby.dressing && <button className="go" disabled={t.problems.length > 0} onClick={() => void getReady()}>{saved.plan === saved.starts ? 'Use this team and get ready' : 'Save it and get ready'}</button>}
      </div>
    </Card>
  </div>;
}
const same3 = (x: Sheet) => x.form === x.base && x.formIn === x.base;
