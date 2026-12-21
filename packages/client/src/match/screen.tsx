import { useEffect, useMemo, useRef, useState } from 'react';
import { PRESETS, slotsOf } from '@bl/engine';
import type { LivePlayer, LiveStart } from '@bl/server/protocol';
import { Badge, Bar, Face, hour, Ovr, Pick, StatBars, STYLE_NAME, when } from '../bits.tsx';
import { call } from '../net.ts';
import { clubOf, fail, go, leaveMatch, lookAt, useApp } from '../state.ts';
import { Board, FormSelect, JobPanel, type Man, PiecesPanel, PlanPanel, shortNames } from '../tactics.tsx';
import type { PresetId, Sheet } from '../types.ts';
import { Stage, type View } from './stage.ts';
import { Brothers, Pause } from './together.tsx';

type Tab = 'team' | 'shape' | 'plan' | 'pieces' | 'stats' | 'scores';
const KEYS = { 't': 'timeout', '1': 1, '2': 2, '4': 4 } as const;
/** Changes he had not sent yet when he went to look at another match */
let unsent: { match: string; sheet: Sheet } | undefined;
export function MatchScreen({ live }: { live: LiveStart }) {
  const app = useApp(), now = app.now, box = useRef<HTMLDivElement>(null), stage = useRef<Stage>(null), name = useRef<HTMLDivElement>(null), [view, setView] = useState<View>('auto'), [tab, setTab] = useState<Tab>(live.watching ? 'stats' : 'team'), [broken, setBroken] = useState(false), [picked, setPicked] = useState<number>(), [draft, setDraft] = useState<Sheet | undefined>(() => (unsent?.match === `${live.round}/${live.home}` ? unsent.sheet : undefined)), [asking, setAsking] = useState(false);
  const people = useMemo(() => new Map<number, LivePlayer>([...live.players.flat(), ...live.bench.flat()].map((p) => [p.id, p])), [live]), short = useMemo(() => shortNames([...live.players.flat(), ...live.bench.flat()].map((p) => p.name)), [live]), home = clubOf(live.home), away = clubOf(live.away), side = live.side;
  useEffect(() => {
    let s: Stage;
    try { s = new Stage(box.current!, live, home); } catch { setBroken(true); return; }
    stage.current = s;
    s.label = (id, x, y) => { const e = name.current; if (!e) return; e.style.opacity = id ? '1' : '0'; if (id) { const p = people.get(id)!; e.textContent = short(p.name); e.style.left = `${x * 100}%`; e.style.top = `${y * 100}%`; } };
    return () => { s.end(); stage.current = null; };
    // the ground is built once for each match
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);
  useEffect(() => { if (now) stage.current?.now(now); }, [now]);
  useEffect(() => { if (stage.current) stage.current.view = view; }, [view]);
  // playing together: the clock is everybody's, and a goal is shown again in a corner
  const shared = now?.shared, me = app.place?.me ?? 0, watching = live.watching, corner = useRef<HTMLDivElement>(null), [closed, setClosed] = useState(''), again = shared && now.replay, key = again ? `${again.minute}/${again.scorer}` : '', small = !!again && closed !== key;
  useEffect(() => { if (stage.current) stage.current.corner = small ? corner.current : null; }, [small]);
  useEffect(() => { if (!live.watching) unsent = draft && { match: `${live.round}/${live.home}`, sheet: draft }; }, [draft, live]);
  const tell = (p: Promise<unknown>) => { p.catch(fail); };
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest('input,select')) return; const k = KEYS[e.key as keyof typeof KEYS]; if (k === 'timeout') { if (live.may === 'all') tell(call('live.timeout')); } else if (k && live.may !== 'nothing') tell(call('live.speed', { speed: k })); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [live]);
  const own = now?.sheet, sheet = own && (draft ?? own), over = now?.phase === 'full time', latest = app.log.findLast((e) => e.big || (now?.moment && e.text)), goals = app.log.filter((e) => e.kind === 'goal');
  const mine = now ? now.on.slice(side * 11, side * 11 + 11) : [], used = new Set(mine.map((p) => p.id)), bench = own ? live.bench[side].filter((p) => own.bench.includes(p.id) && !used.has(p.id)) : [], men = new Map<number, Man>(mine.map((p) => [p.id, { ...people.get(p.id)!, energy: p.energy, off: p.off }]));
  const pick = (id: number) => { if (picked === undefined || picked === id) { setPicked(picked === id ? undefined : id); return; } const a = used.has(picked), b = used.has(id); setPicked(undefined); if (a && b) tell(call('live.swap', { a: picked, b: id })); else if (a !== b) tell(call('live.sub', { off: a ? picked : id, on: a ? id : picked })); else setPicked(id); };
  const send = () => { if (draft) call('live.plan', { sheet: draft }).then(() => setDraft(undefined)).catch(fail); }, slot = mine.findIndex((p) => p.id === picked);
  return <div className="match">
    <div className="stage" ref={box}>
      {broken && <p className="nogl">This computer can’t draw the 3D ground. The match still plays, and everything on the right works.</p>}
      <div className="carrier" ref={name} />
      <div className="score"><span><Badge club={home} size={24} />{home.short} <Ovr v={home.ovr} title="Team overall" /></span><b className="num">{now ? now.score.join(' – ') : '0 – 0'}</b><span><Ovr v={away.ovr} title="Team overall" /> {away.short}<Badge club={away} size={24} /></span><b className="clock num">{now?.minute ?? 0}’</b><span className="hour num" title="The time at the ground">{when(live, true).slice(0, 3)} {now ? hour(now.clock) : live.time}</span></div>
      <div className="mode">{!now ? 'The teams are out' : now.phase === 'timeout' ? `Timeout, ${now.left} s` : now.phase === 'half-time' ? `Half-time, ${now.left} s` : over ? 'Full time' : now.replay && !shared ? <>Replay: {short(people.get(now.replay.scorer)?.name ?? 'goal')}, {now.replay.minute}’ <button className="bt" onClick={() => tell(call('live.resume'))}>Skip</button></> : now.moment ? 'Key moment' : 'Fast forward'}</div>
      {goals.length > 0 && <div className="scorers">{goals.map((g, i) => <span key={i} data-side={g.side}>{g.minute}’ {g.text}</span>)}</div>}
      {now?.change && <div className="change"><b>{now.change.what}</b><span>{now.change.waiting ? 'The message is on its way out' : now.change.settled < 1 ? 'The team is adjusting' : 'Done'}</span><i><u style={{ width: `${Math.round((now.change.waiting ? 0.04 : now.change.settled) * 100)}%` }} /></i></div>}
      {small && <div className="again" ref={corner}><span>{again.angle ? 'Replay from behind him' : 'Replay from behind the net'}: {short(people.get(again.scorer)?.name ?? 'goal')}, {again.minute}’</span><button aria-label="Close the replay" onClick={() => setClosed(key)}>×</button></div>}
      {shared && <Brothers shared={shared} me={me} watching={watching} live={live} />}
      {shared && <Pause now={now} shared={shared} me={me} side={side} watching={watching} may={live.may} />}
      {!shared && (now?.phase === 'half-time' || now?.phase === 'timeout') && <div className="pause"><h2>{now.phase === 'half-time' ? 'Half-time' : 'Timeout'}</h2><p>{now.phase === 'half-time' ? 'Change what you like. The second half starts when you are ready.' : 'The clock is stopped while you talk to the team.'}</p>{now.phase === 'half-time' && <StatBars stats={now.stats} side={side} />}<button className="go" onClick={() => tell(call('live.resume'))}>{now.phase === 'half-time' ? 'Start the second half' : 'Play on'} <span className="num">({now.left})</span></button></div>}
      <div className="line2" aria-live="polite">{latest ? <><b className="num">{latest.minute}’</b> {latest.text}</> : `${home.ground}, ${when(live)}. ${live.attendance.toLocaleString('en-GB')} in the ground.`}</div>
    </div>
    <div className="controls">
      {live.may === 'all' && <button className="go" disabled={!now || now.phase !== 'play' || !now.timeouts} title={shared ? 'Key T. Stops all the matches for 20 seconds' : 'Key T. Stops the clock for 20 seconds'} onClick={() => tell(call('live.timeout'))}>Timeout ({now?.timeouts ?? 2} left)</button>}
      {live.may !== 'nothing' && <label>Speed<Pick label="Speed" value={now?.speed ?? 1} options={[[1, '1×', 'A half lasts two minutes'], [2, '2×'], [4, '4×']]} onChange={(speed) => tell(call('live.speed', { speed }))} /></label>}
      <label>Camera<Pick label="Camera" value={view} options={[['auto', 'Auto'], ['tv', 'TV'], ['tactical', 'Tactical'], ['low', 'Pitchside']]} onChange={setView} /></label>
      {live.may === 'nothing' ? null : asking ? <span className="row end">{shared && shared.people.filter((p) => p.state === 'here').length > 1 ? 'Everybody here has to agree.' : 'Play the rest at once?'}<button className="bt" onClick={() => { setAsking(false); tell(call('live.skip')); }}>Yes, to the end</button><button className="bt" onClick={() => setAsking(false)}>Keep watching</button></span> : <button className="bt end" disabled={!now || (over && !shared?.waiting)} onClick={() => setAsking(true)}>Skip to the end</button>}
      {shared && live.may === 'all' && <button className="bt" title="The assistant takes over your team until you come back" onClick={() => call('away', { on: true }).then(() => go({ at: 'club' })).catch(fail)}>I’m away</button>}
      {live.may !== 'all' && <button className={live.may === 'nothing' ? 'bt end' : 'bt'} title={app.place?.lobby ? 'The match goes on without you' : 'The match is then played to the end at once'} onClick={() => void leaveMatch()}>Stop watching</button>}
    </div>
    <aside>
      <Pick label="Panel" value={tab} options={([['team', 'Team'], ['shape', 'Shape'], ['plan', 'Tactics'], ['pieces', 'Set pieces'], ['stats', 'Stats'], ['scores', 'Scores']] as [Tab, string][]).filter(([k]) => !watching || k === 'stats' || k === 'scores')} onChange={setTab} />
      {watching && <p className="small soft">You are watching from the stands.{live.may === 'all' ? ' Your own match goes on with the team and tactics you left.' : ''}</p>}
      {draft && !watching && <div className="send"><span>Changes ready</span><button className="go" onClick={send}>Send to the team</button><button className="bt" onClick={() => setDraft(undefined)}>Undo</button></div>}
      {now && <div className="pane">
        {tab === 'team' && own && sheet && <>
          <p className="small soft">{5 - now.subs[side]} substitutions left. Click two players to swap them, or a player and a substitute.</p>
          <ul className="men live">{mine.map((p, i) => { const id = p.id, who = people.get(id); if (!who) return null; return <li key={id}><button aria-pressed={picked === id} disabled={p.off} onClick={() => pick(id)}><i className="slot">{slotsOf(own.base)[i]}</i><Face who={who} size={26} clothes={i ? live.kits[side] : live.keepers[side]} /><span className="nm">{short(who.name)}{p.goals > 0 && <b className="tag">{p.goals}</b>}{p.yellow && <i className="cardy" title="Booked" />}{p.off && <i className="cardy red" title="Sent off" />}{p.hurt && <b className="tag down">Hurt</b>}</span><Bar v={p.energy} label={`${p.energy}% energy`} /><b className={`num rt ${p.rating >= 7.2 ? 'up' : p.rating < 5.8 ? 'down' : ''}`} title="Match rating">{p.rating.toFixed(1)}</b></button></li>; })}</ul>
          {slot >= 0 && <div className="selected"><b>{people.get(picked!)!.name}</b><JobPanel sheet={sheet} slot={slot} onChange={setDraft} /></div>}
          <h3 className="lh">Bench</h3><ul className="men live">{bench.map((p) => <li key={p.id}><button aria-pressed={picked === p.id} disabled={now.subs[side] >= 5} onClick={() => pick(p.id)}><Face who={p} size={26} clothes={live.kits[side]} /><span className="nm">{p.name}</span></button></li>)}</ul></>}
        {tab === 'shape' && own && sheet && <><div className="row two2"><FormSelect sheet={sheet} phase="base" onChange={setDraft} /><FormSelect sheet={sheet} phase="formIn" onChange={setDraft} /><FormSelect sheet={sheet} phase="form" onChange={setDraft} /></div><Board small sheet={{ ...sheet, xi: own.xi }} men={men} kit={live.kits[side]} keeper={live.keepers[side]} picked={picked} onPick={(id) => setPicked(picked === id ? undefined : id)} onChange={setDraft} /><p className="small soft">A new formation settles in about ten match minutes.</p></>}
        {tab === 'plan' && sheet && <><div className="row two2"><label>Style<select value={sheet.style} onChange={(e) => { const style = e.target.value as PresetId; setDraft({ ...sheet, style, plan: { ...PRESETS[style].plan } }); }}>{Object.entries(STYLE_NAME).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label></div><p className="small soft">Instructions settle in about six match minutes. The team is a little unsure until then.</p><PlanPanel sheet={sheet} onChange={setDraft} /></>}
        {tab === 'pieces' && sheet && <PiecesPanel sheet={sheet} men={men} onChange={setDraft} />}
        {tab === 'stats' && <><StatBars stats={now.stats} side={side} /><h3 className="lh">Moments</h3><ul className="notes small">{app.log.filter((e) => e.big || e.kind === 'yel' || e.kind === 'sub').slice(-30).reverse().map((e, i) => <li key={i}><b className="num">{e.minute}’</b> {e.text}</li>)}</ul></>}
        {tab === 'scores' && ([1, 2] as const).map((d) => <div key={d}><h3 className="lh">Division {d}</h3><div className="round small">{live.others.map((o, i) => (o.division === d ? <div key={o.home}><span className="h">{clubOf(o.home).name}</span><b className="num">{now.others[i]?.score ? now.others[i].score.join(' – ') : 'v'}</b><span>{clubOf(o.away).name}<small className="soft num end">{!now.others[i]?.score ? when(o, true) : now.others[i].over ? 'Full time' : `${Math.floor(now.others[i].minute)}’`}</small>{now.others[i]?.open && !now.others[i].over && <button className="bt" onClick={() => void lookAt(o.home)}>Watch</button>}</span></div> : null))}</div></div>)}
      </div>}
    </aside>
  </div>;
}
