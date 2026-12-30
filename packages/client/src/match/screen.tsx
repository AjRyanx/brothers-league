import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { CALL_NAMES, called, PRESETS } from '@bl/engine';
import type { LiveNow, LivePlayer, LiveStart } from '@bl/server/protocol';
import { Badge, hour, Ovr, Pick, SKY, STYLE_NAME, when } from '../bits.tsx';
import { call } from '../net.ts';
import { BALLS, ballSetting } from './balls.ts';
import { clubOf, deepOf, fail, go, isTogether, leaveMatch, lookAt, useApp } from '../state.ts';
import { type Man, PiecesPanel, PlanPanel, shortNames, useThem } from '../tactics.tsx';
import type { PresetId, Sheet } from '../types.ts';
import { breakOf, Chance, Scoreboard, Small, useGraphics } from './graphics.tsx';
import { Break, Eleven, type ManTab, type Move, ScoresTab, ShapeTab, StatsTab, TeamTab, useSquad } from './panel.tsx';
import { type Players, playersSetting } from './men-files.ts';
import { type Quality, qualitySetting } from './quality.ts';
import { arrowsSetting } from './arrows.ts';
import { holdFaces } from '../faces.ts';
import { CAMERAS, cameraSetting, SPEEDS, speedSetting } from '../prefs.ts';
import { FullTimeCard, useEnding } from './ending.tsx';
import { Calls } from './calls.tsx';
import { marksSetting, planSetting, useWorking, Working } from './working.tsx';
import { Before, useWalk } from './lineup.tsx';
import { soundSetting } from './sound.ts';
import { commentarySetting } from './commentary.ts';
import { Stage, type View } from './stage.ts';
import { Brothers, names, Pause } from './together.tsx';
import { type Presentation, presentationSetting } from './walkout.ts';

/** in the break before the penalties */
export const takers = (live: LiveStart): string => (live.may === 'all' && !live.watching ? 'Choose the takers and their order under Set pieces, then send it to the team.' : 'Everybody waits for the first taker.');
type Tab = 'team' | 'men' | 'shape' | 'plan' | 'pieces' | 'working' | 'stats' | 'scores';
const NOT_YET = 'You can change things as soon as the clock starts';
const KEYS = { 't': 'timeout', 'p': 'pause', '1': 1, '2': 2, '4': 4 } as const;
/** What the scorer is doing, in a few words */
const cheers = (c: NonNullable<LiveNow['cheer']>, named: (id: number) => string): string => (c.how === 'none' ? `${named(c.scorer)} wants the ball back` : `Goal: ${named(c.scorer)}`);
/** Changes he had not sent yet when he went to look at another match */
let unsent: { match: string; sheet: Sheet } | undefined;
export function MatchScreen({ live }: { live: LiveStart }) {
  const app = useApp(), now = app.now, box = useRef<HTMLDivElement>(null), stage = useRef<Stage>(null), name = useRef<HTMLDivElement>(null), [view, setView] = useState<View>(cameraSetting.get), [players, setPlayers] = useState<Players>(playersSetting.get), [ball, setBall] = useState(ballSetting.get), [quality, setQuality] = useState<Quality>(qualitySetting.get), [tab, setTab] = useState<Tab>(live.watching ? 'stats' : 'team'), [broken, setBroken] = useState(false), [picked, setPicked] = useState<number>(), [draft, setDraft] = useState<Sheet | undefined>(() => (unsent?.match === `${live.round}/${live.home}` ? unsent.sheet : undefined)), [asking, setAsking] = useState(false);
  const people = useMemo(() => new Map<number, LivePlayer>([...live.players.flat(), ...live.bench.flat()].map((p) => [p.id, p])), [live]), short = useMemo(() => shortNames([...live.players.flat(), ...live.bench.flat()].map((p) => p.name)), [live]), home = clubOf(live.home), away = clubOf(live.away), side = live.side;
  useEffect(() => {
    let s: Stage;
    try { const at = clubOf(live.ground ?? live.home); s = new Stage(box.current!, live, home, away.short, away.name, at === home ? home : { ...at, colours: home.colours }); } catch { setBroken(true); void call('live.drawn').catch(() => undefined); return; }
    stage.current = s; s.seen = () => void call('live.drawn').catch(() => undefined);
    s.label = (id, x, y) => { const e = name.current; if (!e) return; e.style.opacity = id ? '1' : '0'; if (id) { const p = people.get(id)!; e.textContent = short(p.name); e.style.left = `${x * 100}%`; e.style.top = `${y * 100}%`; } };
    return () => { s.end(); stage.current = null; };
    // the ground is built once for each match
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);
  useEffect(() => { if (now) stage.current?.now(now); }, [now]);
  useEffect(() => { if (stage.current) stage.current.view = view; }, [view]);
  useEffect(() => { if (stage.current) stage.current.players = players; }, [players, live]);
  useEffect(() => { if (stage.current && quality !== stage.current.quality) stage.current.quality = quality; }, [quality, live]);
  // before the kick-off
  const [how, setHow] = useState<Presentation>(() => presentationSetting.get(isTogether())), scene = useWalk(live, now, how), before = scene !== undefined;
  useEffect(() => { if (stage.current) stage.current.presentation = how; }, [how, live]);
  // after the final whistle, once the result is saved
  const closing = useEnding(live, now, broken ? 'short' : how, stage), ends = !!closing.scene, card = closing.scene === 'card';
  // playing together: the clock is everybody's, and a goal is shown again in a corner
  const shared = now?.shared, me = app.place?.me ?? 0, watching = live.watching, corner = useRef<HTMLDivElement>(null), [closed, setClosed] = useState(''), again = shared && now.replay, key = again ? `${again.minute}/${again.scorer}` : '', small = !!again && closed !== key;
  useEffect(() => { if (stage.current) stage.current.corner = small ? corner.current : null; }, [small]);
  // the move behind the goal, on the grass while it is shown again
  const [arrows, setArrows] = useState(arrowsSetting.get), shows = now?.replay, story = arrows && shows ? app.log.findLast((e) => e.kind === 'goal' && e.player === shows.scorer && e.minute === shows.minute)?.move?.path : undefined;
  useEffect(() => { if (stage.current) stage.current.story = story; }, [story, live]);
  useEffect(() => { if (!live.watching) unsent = draft && { match: `${live.round}/${live.home}`, sheet: draft }; }, [draft, live]);
  const [volume, setVolume] = useState(soundSetting.get);
  useEffect(() => { if (stage.current) stage.current.volume = volume; }, [volume, live]);
  const [voice, setVoice] = useState(commentarySetting.get);
  useEffect(() => { if (stage.current) stage.current.commentary = voice; }, [voice, live]);
  const tell = (p: Promise<unknown>) => { p.catch(fail); };
  // his own speed, when he plays alone. With brothers the clock belongs to all of them.
  const paced = useRef(false);
  useEffect(() => { if (!now || paced.current || live.may === 'nothing') return; paced.current = true; const speed = speedSetting.get(); if (!now.shared && speed !== now.speed) tell(call('live.speed', { speed })); }, [now, live]);
  const playing = now?.phase === 'play' && !before;
  useEffect(() => { holdFaces(playing); return () => holdFaces(false); }, [playing]);
  // seen enough of a goal: Space, or a click on the picture
  const pressed = !!shared?.people.find((p) => p.id === me)?.ready, skips = useRef(false); skips.current = ends || live.may !== 'nothing' && !now?.paused && (before ? !pressed && scene !== 'wait' : !shared && !!(now?.replay || now?.cheer));
  const enough = () => { if (ends) closing.on(); else if (skips.current) tell(call('live.resume')); }, does = useRef(enough); does.current = enough;
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key !== ' ' || e.repeat || !skips.current || (e.target as HTMLElement).closest('input,select,textarea,button')) return; e.preventDefault(); does.current(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, []);
  // alone he stops the clock as he likes. With brothers there are timeouts.
  const alone = !app.place?.lobby, halt = useRef(() => {});
  halt.current = () => { if (alone && live.may !== 'nothing' && now?.phase === 'play' && !before) tell(call('live.pause', { on: !now.paused })); };
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest('input,select')) return; const k = KEYS[e.key.toLowerCase() as keyof typeof KEYS]; if (k === 'pause' || (k === 'timeout' && alone)) { if (!e.repeat) halt.current(); } else if (k === 'timeout') { if (live.may === 'all') tell(call('live.timeout')); } else if (k && live.may !== 'nothing') { speedSetting.set(k); tell(call('live.speed', { speed: k })); } }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [live]);
  // his plan on the grass: key V
  const [marks, setMarks] = useState(marksSetting.get), [lies, setLies] = useState(planSetting.get), played = useMemo(() => now?.sheet && called(now.sheet, now.plans?.call, now.plans?.off), [now?.sheet, now?.plans]), drawn = lies && !watching && !before && !ends ? played : undefined, lay = (on: boolean) => { planSetting.set(on); setLies(on); }, half = now?.phase === 'half-time', working = useWorking(!watching && live.may === 'all' && !!now && !before && (tab === 'working' || half), `${live.round}/${now?.phase}`);
  useEffect(() => { if (stage.current) stage.current.plan = drawn; }, [drawn, live]);
  useEffect(() => { if (watching) return; const key = (e: KeyboardEvent) => { if (e.key.toLowerCase() !== 'v' || e.repeat || e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest('input,select')) return; setLies((on) => { planSetting.set(!on); return !on; }); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, [watching]);
  // at half-time the first thing he sees is how it goes
  useEffect(() => { if (half && !watching && live.may === 'all') setTab(now?.after === 'pens' ? 'pieces' : 'working'); }, [half, now?.after, watching, live]);
  const own = now?.sheet, sheet = own && (draft ?? own), over = now?.phase === 'full time', /* always the newest: it never goes back to something older */ latest = app.log.findLast((e) => e.text);
  const mine = now ? now.on.slice(side * 11, side * 11 + 11) : [], men = new Map<number, Man>(mine.map((p) => [p.id, { ...people.get(p.id)!, energy: p.energy, off: p.off }]));
  const [move, setMove] = useState<Move>(), squad = useSquad(live, sheet, own, tab === 'team' ? picked : undefined), [usual, setUsual] = useState<ManTab>('job'), [here, setHere] = useState<ManTab>(), choose = (id?: number) => { setPicked(id); setMove(undefined); setHere(undefined); };
  // it opens where he last was. For a man who is hurt or sent off, replacing him comes first.
  const ill = mine.find((p) => p.id === picked), manTab = here ?? (ill?.hurt || ill?.off ? 'swap' : usual), pickTab = (t: ManTab) => { setHere(t); setUsual(t); setMove(undefined); };
  const graphic = useGraphics(live, now), goal = graphic?.kind === 'goal' ? graphic.events[0] : undefined, named = (id: number) => { const p = people.get(id); return p ? `${p.number} ${short(p.name)}` : 'goal'; };
  const them = useThem(live.watching || live.may !== 'all' ? undefined : side ? live.home : live.away, new Set(people.keys()));
  /** opens one of his men in the panel */
  const look = (id: number) => { setTab('team'); choose(id); };
  const make = () => { if (!move) return; call(move.sub ? 'live.sub' : 'live.swap', (move.sub ? { off: move.a, on: move.b } : { a: move.a, b: move.b }) as never).then(() => choose()).catch(fail); };
  const send = () => { if (draft) call('live.plan', { sheet: draft }).then(() => setDraft(undefined)).catch(fail); };
  // on one clock the others may want to see it to the end
  const slow = shared?.people.filter((p) => p.state !== 'assistant' && !p.ready && p.id !== me) ?? [], waits = before && (pressed || scene === 'wait') && slow.length ? `Waiting for ${names(slow)}` : undefined, toKick = before && live.may !== 'nothing' && !pressed && scene !== 'wait' ? <button className="bt" title="Space does the same" onClick={enough}>Skip to the kick-off</button> : null;
  return <div className="match">
    <div className="stage" data-before={scene} ref={box} onClick={(e) => { if ((e.target as HTMLElement).tagName === 'CANVAS') enough(); }}>
      {broken && <p className="nogl">This computer can’t draw the 3D ground. The match still plays, and everything on the right works.</p>}
      <div className="carrier" ref={name} />
      {live.may === 'all' && !watching && !before && !ends && !broken && now && now.phase !== 'half-time' && now.phase !== 'timeout' && !now.replay && <div className="legend"><button aria-pressed={lies} title="Key V. Marks your men on the grass and shows who is away from the place your plan gives him. Only you see it" onClick={() => lay(!lies)}>My plan <kbd>V</kbd></button>{drawn && <><span><i className="r" />your man</span><span><i className="r s" />he stays back</span><span title="Nobody near the ball has one: he plays it or goes for it"><i className="w" />the way to his place</span><span><i className="l" />your back line</span>{!!drawn.plan.ideas?.length && <span><i className="a" />the run you asked for</span>}</>}</div>}
      {graphic && !goal && graphic.kind !== 'elsewhere' ? <Small key={graphic.key} g={graphic} live={live} people={people} short={short} /> : now?.chance !== undefined && !goal ? <Chance key={now.chance} id={now.chance} now={now} live={live} people={people} log={app.log} /> : graphic?.other && <Small key={graphic.key} g={graphic} live={live} people={people} short={short} />}
      {closing.scene === 'photo' && <div className="flash8" />}
      {!card && <Scoreboard live={live} now={now} people={people} short={short} log={app.log} goal={goal} id={graphic?.key} />}
      {scene && <Before scene={scene} live={live} how={how} skip={waits ?? toKick} onSkip={enough} />}
      <div className="mode">{!now ? 'The teams are out' : scene ? <>{scene === 'wait' ? 'The teams are ready' : scene === 'shake' ? 'The captains' : scene === 'places' ? 'Kick-off in a moment' : 'The teams come out'}{waits ? <>. {waits}</> : toKick}</> : now.phase === 'timeout' ? `Timeout, ${now.left} s` : now.phase === 'half-time' ? alone && live.aside === undefined ? breakOf(now).title : `${breakOf(now).title}, ${now.left} s` : over ? <>Full time{ends && !card && <button className="bt" title="Space does the same" onClick={enough}>Skip to the result</button>}</> : now.paused ? 'Paused' : now.replay && !shared ? <>Replay: {named(now.replay.scorer)}, {now.replay.minute}’ <button className="bt" onClick={() => tell(call('live.resume'))}>Skip</button></> : now.cheer && !shared ? <>{cheers(now.cheer, named)} <button className="bt" onClick={() => tell(call('live.resume'))}>Skip</button></> : now.pens ? 'Penalties' : now.skips ? 'Fast forward' : now.moment ? 'Key moment' : 'Play'}</div>
      {now?.change && <div className="change"><b>{now.change.what}</b><span>{now.change.waiting ? 'The message is on its way out' : now.change.settled < 1 ? 'The team is adjusting' : 'Done'}</span><i><u style={{ width: `${Math.round((now.change.waiting ? 0.04 : now.change.settled) * 100)}%` }} /></i></div>}
      {small && <div className="again" ref={corner}><span>{again.angle ? 'Replay from behind him' : 'Replay from behind the net'}: {named(again.scorer)}, {again.minute}’</span><button aria-label="Close the replay" onClick={() => setClosed(key)}>×</button></div>}
      {shared && !ends && <Brothers shared={shared} me={me} watching={watching} live={live} />}
      {shared && !ends && <Pause now={now} shared={shared} me={me} live={live} people={people} short={short} onLook={live.may === 'all' && !watching ? look : undefined} />}
      {!shared && (now?.phase === 'half-time' || now?.phase === 'timeout') && <Break live={live} now={now} title={now.phase === 'half-time' ? breakOf(now).title : 'Timeout'} text={now.after === 'pens' ? takers(live) : now.phase === 'half-time' ? `Change what you like. ${breakOf(now).next} when you are ready.` : 'The clock is stopped while you talk to the team.'} numbers={now.phase === 'half-time'} people={people} short={short} onLook={live.may === 'all' && !watching ? look : undefined}><button className="go" onClick={() => tell(call('live.resume'))}>{now.phase === 'half-time' ? breakOf(now).go : 'Play on'}{(!alone || live.aside !== undefined) && <span className="num"> ({now.left})</span>}</button></Break>}
      <div className="line2" aria-live="polite">{latest ? <><b className="num">{latest.minute}’</b> {latest.text}{latest.move && <small className="how">{latest.move.how}{marks && latest.mine && <b className="mine" data-good={latest.mine.good || undefined}>{latest.mine.text}</b>}</small>}</> : `${clubOf(live.ground ?? live.home).ground}, ${when(live)}. ${live.weather ? `${SKY[live.weather.sky]}, ${live.weather.deg}°${live.weather.wind >= 10 ? ', windy' : ''}. ` : ''}${/* never more than two lines: the row above it has buttons */ live.pitch?.length ? live.pitch.join(' ') : `${live.attendance.toLocaleString('en-GB')} in the ground.`}`}</div>
    </div>
    {card && now && <FullTimeCard live={live} now={now} log={app.log} best={app.ending!.end.best} title={app.ending!.end.title} people={people} short={short} next={app.ending!.to.at === 'report' ? 'To the report' : 'Carry on'} left={closing.left} onNext={closing.on} />}
    <div className="controls">
      {alone && live.may !== 'nothing' && <button className="go" disabled={!now || now.phase !== 'play' || before} title={live.may === 'all' ? 'Key P. Stops the match for as long as you like. Change what you want, then go on' : 'Key P. Stops the match for as long as you like'} onClick={() => halt.current()}>{now?.paused ? 'Resume' : 'Pause'}</button>}
      {!alone && live.may === 'all' && <button className="go" disabled={!now || now.phase !== 'play' || !now.timeouts || !!now.pens} title={shared ? 'Key T. Stops all the matches for 20 seconds' : 'Key T. Stops the clock for 20 seconds'} onClick={() => tell(call('live.timeout'))}>Timeout ({now?.timeouts ?? 2} left)</button>}
      {live.may !== 'nothing' && <label>Speed<Pick label="Speed" value={now?.speed ?? 1} options={SPEEDS} onChange={(speed) => { speedSetting.set(speed); tell(call('live.speed', { speed })); }} /></label>}
      <label className="vol" title="Sound. The crowd, the whistle, the frame of the goal and the net. Kept on this computer.">Sound<input type="range" className="volume" aria-label="Sound volume" min={0} max={100} step={5} value={volume} onChange={(e) => { const v = Number(e.target.value); soundSetting.set(v); setVolume(v); }} /></label>
      <label className="vol" title="The two commentators. All the way to the left, nobody talks. Kept on this computer.">Commentary<input type="range" className="volume" aria-label="Commentary volume" min={0} max={100} step={5} value={voice} onChange={(e) => { const v = Number(e.target.value); commentarySetting.set(v); setVoice(v); }} /></label>
      <label>Camera<Pick label="Camera" value={view} options={CAMERAS} onChange={(v) => { cameraSetting.set(v); setView(v); }} /></label>
      {!asking && <label title="Picture. 3D: lifelike players, with a picture that is as fine as you want. Auto finds out what this computer can do. Low: softer, with fewer people in the stands. Drawn: simple players. It is kept on this computer.">Picture<select aria-label="Picture" value={players === 'drawn' ? 'drawn' : quality} onChange={(e) => { const v = e.target.value as Quality | 'drawn', p: Players = v === 'drawn' ? 'drawn' : '3d'; playersSetting.set(p); setPlayers(p); if (v !== 'drawn') { qualitySetting.set(v); setQuality(v); } }}><option value="auto">3D, auto</option><option value="high">3D, high</option><option value="medium">3D, medium</option><option value="low">3D, low</option><option value="drawn">Drawn</option></select></label>}
      {!asking && <label title="The match ball. Automatic: one for each division, and a yellow one in the snow. It is kept on this computer.">Ball<select aria-label="Ball" style={{ maxWidth: '12em' }} value={ball} onChange={(e) => { const v = e.target.value; ballSetting.set(v); setBall(v); if (stage.current) stage.current.ball = v; }}><option value="auto">Automatic</option>{BALLS.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}</select></label>}
      {!asking && <label title="Presentation, what you see before the kick-off and after the final whistle. Full: the teams come out, and celebrate at the end. Short: only the line-ups and the result. Off: straight to the kick-off, and on to the report. It is kept on this computer, once for playing alone and once for playing together.">Presentation<select aria-label="Presentation" value={how} onChange={(e) => { const v = e.target.value as Presentation; presentationSetting.set(v, isTogether()); setHow(v); }}><option value="full">Full</option><option value="short">Short</option><option value="off">Off</option></select></label>}
      {live.aside !== undefined && <button className="go end" onClick={() => void lookAt(live.aside!)}>Back to your match</button>}
      {live.may === 'nothing' || live.aside !== undefined ? null : asking ? <span className="row end">{shared && shared.people.filter((p) => p.state === 'here').length > 1 ? 'Everybody here has to agree.' : 'Play the rest at once?'}<button className="bt" onClick={() => { setAsking(false); tell(call('live.skip')); }}>Yes, to the end</button><button className="bt" onClick={() => setAsking(false)}>Keep watching</button></span> : <button className="bt end" disabled={!now || (over && !shared?.waiting)} onClick={() => setAsking(true)}>Skip to the end</button>}
      {!asking && shared && !ends && live.may === 'all' && <button className="bt" title="The assistant takes over your team until you come back" onClick={() => call('away', { on: true }).then(() => go({ at: 'club' })).catch(fail)}>I’m away</button>}
      {live.may !== 'all' && live.aside === undefined && !ends && <button className={live.may === 'nothing' ? 'bt end' : 'bt'} title={app.place?.lobby ? 'The match goes on without you' : 'The match is then played to the end at once'} onClick={() => void leaveMatch()}>Stop watching</button>}
    </div>
    <aside>
      {!watching && live.may === 'all' && now?.plans && own && !over && !now.pens && <Calls plans={now.plans} sheet={own} name={(i) => short(people.get(own.xi[i]!)?.name ?? '')} wait={before ? NOT_YET : draft ? 'Send or undo your new tactics first' : undefined} />}
      <Pick label="Panel" value={tab} options={([['team', 'Team'], ['men', 'Line-ups'], ['shape', 'Shape'], ['plan', 'Tactics'], ['pieces', 'Set pieces'], ['working', 'Plan'], ['stats', 'Stats'], ['scores', 'Scores']] as [Tab, string][]).filter(([k]) => (watching ? k === 'men' || k === 'stats' || k === 'scores' : k !== 'men'))} onChange={(t) => { setTab(t); setMove(undefined); }} />
      {watching && <p className="small soft">You are watching from the stands.{live.aside !== undefined ? ' Your own match waits for you.' : live.may === 'all' ? ' Your own match goes on with the team and tactics you left.' : ''}</p>}
      {now && <div className="pane" key={`${tab}/${tab === 'team' ? picked : ''}`}>
        {tab === 'team' && own && sheet && <TeamTab live={live} now={now} own={own} sheet={sheet} squad={squad} people={people} short={short} picked={picked} sub={manTab} onSub={pickTab} onPick={choose} onMove={setMove} onDraft={setDraft} />}
        {tab === 'shape' && own && sheet && <ShapeTab live={live} own={own} sheet={sheet} squad={squad} men={men} picked={picked} onPick={setPicked} onRole={(id) => { look(id); setHere('job'); }} onDraft={setDraft} />}
        {tab === 'plan' && sheet && <><label className="stylepick" title="Instructions settle in about six match minutes. The team is a little unsure until then.">Style<select value={sheet.style} onChange={(e) => { const style = e.target.value as PresetId; setDraft({ ...sheet, style, plan: { ...PRESETS[style].plan, high: sheet.plan.high, deep: sheet.plan.deep, watch: sheet.plan.watch } }); }}>{Object.entries(STYLE_NAME).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label><p className="small soft roomy">Instructions settle in about six match minutes. The team is a little unsure until then.</p>{now.plans?.call && <p className="small oncall"><b>{CALL_NAMES[now.plans.call]}</b> lies on top of what you see here. What you change yourself counts over it.</p>}<PlanPanel sheet={sheet} name={(i) => short(people.get((own ?? sheet).xi[i]!)?.name ?? '')} styleOf={(i) => people.get((own ?? sheet).xi[i]!)?.style} ideas={(squad.next ?? squad.now)?.ideas} them={them} onChange={(s) => setDraft(s)} /></>}
        {tab === 'pieces' && sheet && <PiecesPanel sheet={sheet} men={men} onChange={setDraft} shootout={now.after === 'pens'} />}
        {tab === 'men' && <>{([0, 1] as const).map((t) => <Eleven key={t} live={live} now={now} side={t} people={people} short={short} />)}</>}
        {tab === 'working' && !watching && (working ? <><h3 className="lh">Is it working?</h3><Working view={working} side={side}><label className="tick"><input type="checkbox" checked={marks} onChange={(e) => { marksSetting.set(e.target.checked); setMarks(e.target.checked); }} /> Say so under a chance when it came from my plan</label></Working></> : <p className="soft small">As soon as the clock starts, you see here how your plan does.</p>)}
        {tab === 'stats' && <StatsTab live={live} now={now} people={people} short={short} arrows={arrows} onArrows={(v) => { arrowsSetting.set(v); setArrows(v); }} />}
        {tab === 'scores' && <ScoresTab live={live} now={now} />}
      </div>}
      {!watching && move && <div className="send"><span>{move.text}</span><button className="bt" onClick={() => setMove(undefined)}>Cancel</button><button className="go" disabled={before} title={before ? NOT_YET : undefined} onClick={make}>{move.sub ? 'Make the change' : 'Swap them'}</button></div>}
      {!watching && draft && <div className="send"><span><b>New tactics</b>, not sent yet</span><button className="bt" onClick={() => setDraft(undefined)}>Undo</button><button className="go" disabled={before} title={before ? NOT_YET : undefined} onClick={send}>Send to the team</button></div>}
    </aside>
  </div>;
}
