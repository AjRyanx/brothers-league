import { useEffect, useMemo, useRef, useState } from 'react';
import { jobsOf, slotsOf } from '@bl/engine';
import type { PlayerRow, TeamView, TonightView } from '@bl/server/protocol';
import { Bar, Card, Diff, Face, Ovr, Pick, StatusPill, STYLE_NAME, Why } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, get, getReady, go, kickoff, unsaved, useApp } from '../state.ts';
import { Board, FormSelect, JobPanel, type Man, PiecesPanel, PlanPanel } from '../tactics.tsx';
import type { PresetId, Sheet } from '../types.ts';

const same = (a: Sheet, b: Sheet) => JSON.stringify(a) === JSON.stringify(b);
export function Team() {
  const { home } = useApp(), me = home!.manager.club, [rows, setRows] = useState<PlayerRow[]>([]), [saved, setSaved] = useState<TeamView>(), [sheet, setSheet] = useState<Sheet>(), [t, setT] = useState<TonightView>(), [tab, setTab] = useState<'players' | 'plan' | 'pieces'>('players'), [picked, setPicked] = useState<number>(), [preset, setPreset] = useState(''), [said, setSaid] = useState<string>(), last = useRef(0);
  useEffect(() => { Promise.all([call('team'), call('squad', { club: me })]).then(([v, r]) => { setSaved(v); setSheet(v.sheet); setT(v.tonight); setRows(r); }).catch(fail); }, [me, home!.round]);
  // the Ready button needs to know what is not saved yet, on whatever screen it is pressed
  const how = useRef<() => Promise<boolean>>(undefined), changed = !!sheet && !!saved && !same(sheet, saved.sheet);
  useEffect(() => { unsaved(changed ? () => how.current!() : undefined); return () => unsaved(undefined); }, [changed]);
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  if (!sheet || !t || !saved || !rows.length) return null;
  /** Shows a change at once, then asks what it would bring out */
  const change = (x: Sheet) => { const n = ++last.current; setSheet(x); setSaid(undefined); call('team.try', { sheet: x }).then((r) => { if (n === last.current) { setSheet(r.sheet); setT(r.tonight); } }).catch(fail); };
  const take = (p: Promise<{ sheet: Sheet; tonight: TonightView; changes?: string[] }>) => { const n = ++last.current; p.then((r) => { if (n !== last.current) return; setSheet(r.sheet); setT(r.tonight); setPicked(undefined); setSaid(r.changes?.length ? `${r.changes.join('. ')}.` : undefined); }).catch(fail); };
  const swap = (a: number, b: number) => {
    const xi = sheet.xi.slice(), bench = sheet.bench.slice(), i = xi.indexOf(a), j = xi.indexOf(b);
    setPicked(undefined);
    if (i >= 0 && j >= 0) { xi[i] = b; xi[j] = a; const at = (s: number) => (s === i ? j : s === j ? i : s); change({ ...sheet, xi, captain: at(sheet.captain), penalties: at(sheet.penalties), corners: at(sheet.corners), set: { ...sheet.set, aim: at(sheet.set.aim) } }); return; }
    if (i < 0 && j < 0) { const p = bench.indexOf(a), q = bench.indexOf(b); if (p >= 0 && q < 0) bench[p] = b; else if (q >= 0 && p < 0) bench[q] = a; else return; change({ ...sheet, bench }); return; }
    const slot = Math.max(i, j), on = i >= 0 ? b : a, off = i >= 0 ? a : b, seat = bench.indexOf(on);
    xi[slot] = on;
    if (seat >= 0) bench[seat] = off;
    change({ ...sheet, xi, bench });
  };
  /** A click only selects. Men are swapped by dragging one onto another. */
  const pick = (id: number) => setPicked(picked === id ? undefined : id);
  const old = new Map(saved.tonight.players.map((p) => [p.player, p])), /** himself in the saved team, or else the man whose place he takes */ before = new Map(t.players.map((p, i) => [p.player, old.get(p.player) ?? (sheet.form === saved.sheet.form && sheet.formIn === saved.sheet.formIn ? saved.tonight.players[i] : undefined)])), now = new Map(t.players.map((p) => [p.player, p])), dirty = !same(sheet, saved.sheet);
  const men = new Map<number, Man>(rows.map((r) => { const p = now.get(r.id), b = before.get(r.id); return [r.id, { id: r.id, name: r.name, number: r.number, energy: r.energy, levels: p?.levels, diffs: p && ([0, 1, 2] as const).map((k) => (dirty && b ? p.levels[k] - b.levels[k] : p.level - p.usual)) as [number, number, number], bad: r.status === 'injured' || r.status === 'suspended' }]; }));
  const moved = dirty ? t.players.map((p) => ({ p, d: p.level - (before.get(p.player)?.level ?? p.level) })).filter((x) => Math.abs(x.d) >= 0.3).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)) : [], sel = picked === undefined ? undefined : byId.get(picked), slot = picked === undefined ? -1 : sheet.xi.indexOf(picked), mine = picked === undefined ? undefined : now.get(picked), kits = clubOf(me).kits, jobs = jobsOf(sheet), base = slotsOf(sheet.base), known = t.settled.map((v) => Math.round(v * 100));
  const save = async (): Promise<boolean> => { try { const v = await call('team.save', { sheet }); setSaved(v); setSheet(v.sheet); setT(v.tonight); return true; } catch (e) { fail(e); return false; } };
  how.current = save;
  const list = (title: string, ids: number[], note?: string) => <><h3 className="lh">{title}{note && <span className="soft small"> {note}</span>}</h3><ul className="men">{ids.map((id) => { const r = byId.get(id)!, p = now.get(id); return <li key={id}><button aria-pressed={picked === id} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', String(id))} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = Number(e.dataTransfer.getData('text/plain')); if (f && f !== id) swap(f, id); }} onClick={() => pick(id)}><Face who={r} size={28} clothes={kits.home} /><span className="nm">{r.name} <StatusPill p={r} /></span><span className="soft small">{r.position}{r.others.length > 0 && `, ${r.others.slice(0, 2).join(', ')}`}</span><Bar v={r.energy} label={`${r.energy}% energy`} /><Ovr v={p?.level ?? r.ovr} title={p ? 'Tonight, with and without the ball together' : 'Overall'} /></button></li>; })}</ul></>;
  const rest = rows.filter((r) => !sheet.xi.includes(r.id) && !sheet.bench.includes(r.id)).sort((a, b) => b.ovr - a.ovr).map((r) => r.id);
  return <div className="g team">
    <Card className="full bar3">
      <FormSelect sheet={sheet} phase="base" onChange={change} /><FormSelect sheet={sheet} phase="formIn" onChange={change} /><FormSelect sheet={sheet} phase="form" onChange={change} />
      <label>Style<select value={sheet.style} onChange={(e) => take(call('team.auto', { sheet, style: e.target.value as PresetId }))}>{Object.entries(STYLE_NAME).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <div className="tonight"><span>Tonight <Ovr v={t.overall} big title="Average of the eleven, tonight" /> <Diff v={dirty ? t.overall - saved.tonight.overall : t.overall - t.usual} /></span><span className="small soft">{dirty ? 'against your saved team' : 'against an ordinary day'}</span></div>
      <div className="units">{(['Keeper', 'Defence', 'Midfield', 'Attack'] as const).map((u) => <span key={u}><small>{u}</small><b className="num">{Math.round(t.units[u])}</b>{dirty && <Diff v={t.units[u] - saved.tonight.units[u]} />}</span>)}<span title={`How well they know this style and each formation: ${known[1]}% with the ball, ${known[0]}% without it`}><small>Settled</small><b className="num">{known[0] === known[1] ? `${known[0]}%` : `${known[1]}% / ${known[0]}%`}</b></span></div>
      <span className="row end"><button className="bt" title="The assistant picks the strongest eleven for your base formation and this style" onClick={() => take(call('team.auto', { sheet, keepPlan: true }))}>Let the assistant pick</button>{dirty && <button className="bt" onClick={() => { last.current++; setSheet(saved.sheet); setT(saved.tonight); setPicked(undefined); }}>Undo</button>}<button className="go" disabled={!dirty || t.problems.length > 0} onClick={() => void save()}>{dirty ? 'Use this team' : 'Team is set'}</button></span>
      {(t.problems.length > 0 || said) && <p className={t.problems.length ? 'bad' : 'soft'}>{t.problems.length ? `${t.problems.join('. ')}.` : said}</p>}
    </Card>
    <Card><Board sheet={sheet} men={men} kit={kits.home} keeper={kits.keeper} picked={picked} onPick={pick} onDrop={swap} onChange={change} /></Card>
    <Card className="side" side={<Pick label="What to set" value={tab} options={[['players', 'Players'], ['plan', 'Instructions'], ['pieces', 'Set pieces']]} onChange={setTab} />}>
      {tab === 'plan' ? <PlanPanel sheet={sheet} onChange={change} /> : tab === 'pieces' ? <PiecesPanel sheet={sheet} men={men} onChange={change} /> : <>
        {sel ? <div className="selected"><div className="row"><Face who={sel} size={52} clothes={slot === 0 ? kits.keeper : kits.home} /><div><b>{sel.name}</b> {slot >= 0 && base[slot]} <Ovr v={mine?.level ?? sel.ovr} /><div className="small soft">Drag him onto another player to swap them, or <button className="link" onClick={() => go({ at: 'squad', player: sel.id })}>open his card</button></div></div></div>
          {mine && <>{jobs[slot] && jobs[slot]![0] !== jobs[slot]![1] && <p className="small num"><b>{Math.round(mine.level)}</b> overall: <b>{Math.round(mine.levels[1])}</b> with the ball at {jobs[slot]![1]}, <b>{Math.round(mine.levels[0])}</b> without it at {jobs[slot]![0]}.</p>}{base[slot] && !jobs[slot]!.includes(base[slot]!) && <p className="small num"><b>{Math.round(mine.levels[2])}</b> at {base[slot]}, where he lines up.</p>}{mine.fit < 0.88 && <p className="small bad">He does not know {jobs[slot]![0] === jobs[slot]![1] ? 'this position' : Math.abs(mine.levels[0] - mine.levels[1]) < 5 ? 'these positions' : jobs[slot]![mine.levels[0] < mine.levels[1] ? 0 : 1]} well.</p>}<Why r={mine.helps} good /><Why r={mine.hurts} good={false} /><JobPanel sheet={sheet} slot={slot} onChange={change} /></>}</div>
          : moved.length ? <div className="selected"><h3>What your changes do</h3><ul className="reasons">{moved.slice(0, 6).map(({ p, d }) => { const r = d > 0 ? p.helps : p.hurts; return <li key={p.player}><span><b>{byId.get(p.player)!.name}</b>{!old.has(p.player) && before.get(p.player) && ` for ${byId.get(before.get(p.player)!.player)!.name}`}{p.fit < 0.88 && <span className="bad">, out of position</span>}{r && <><br /><span className="small">{r.text}</span></>}</span><Diff v={d} /></li>; })}</ul></div> : <p className="soft">Click a player to see what drives him and set his job. To swap two players, drag one onto the other in the base formation or in the lists.</p>}
        {list('Bench', sheet.bench, `${sheet.bench.length} of 7`)}{list('Not in the squad', rest)}</>}
    </Card>
    <Card className="full"><div className="row wrap"><b>Your tactics</b>{saved.presets.map((n) => <span key={n} className="saved"><button className="bt" onClick={() => take(call('preset.load', { name: n }))}>{n}</button><button className="x" aria-label={`Delete ${n}`} onClick={() => call('preset.delete', { name: n }).then((presets) => setSaved({ ...saved, presets })).catch(fail)}>×</button></span>)}<form className="row" onSubmit={(e) => { e.preventDefault(); call('preset.save', { name: preset, sheet }).then((presets) => { setSaved({ ...saved, presets }); setPreset(''); }).catch(fail); }}><input value={preset} maxLength={30} placeholder="Name this one" aria-label="Name for these tactics" onChange={(e) => setPreset(e.target.value)} /><button className="bt" disabled={!preset.trim()}>Save these tactics</button></form>{get().place?.lobby ? changed && <button className="go end" disabled={t.problems.length > 0} onClick={() => void getReady()}>Use this team and get ready</button> : <button className="go end" disabled={t.problems.length > 0 || get().working || home!.over} onClick={async () => { if (!dirty || (await save())) void kickoff(); }}>{dirty ? 'Use this team and play' : 'Play match'}</button>}</div></Card>
  </div>;
}
