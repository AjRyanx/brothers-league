/** A page to try out: how fast this computer draws a match, on each level. A brother opens it on his own computer at the address of the game, with /picture.html behind it. It waits for the 3D players first. The game itself never opens it. */
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { ClubView } from '@bl/server/protocol';
import { FRAME } from '@bl/server/protocol';
import { menFiles } from './match/men-files.ts';
import { type Level, qualitySetting } from './match/quality.ts';
import type { Stage, View } from './match/stage.ts';
import { type Goal, Show, STANDS } from './showing.tsx';
import { set } from './state.ts';

interface Row { level: Level; rate: number; late: number }
const LEVELS: readonly Level[] = ['high', 'medium', 'low'], VIEWS: readonly View[] = ['tv', 'low'], /** milliseconds to settle, and to count in each view */ SETTLE = 2500, COUNT = 5000;
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** how long each picture took, in milliseconds */
const count = (ms: number): Promise<number[]> => new Promise((ok) => { const all: number[] = []; let first = 0, last = 0; const step = (t: number) => { if (last) all.push(t - last); else first = t; last = t; if (t - first < ms) requestAnimationFrame(step); else ok(all); }; requestAnimationFrame(step); });
const card = (): string => { try { const g = document.createElement('canvas').getContext('webgl2')!, x = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch { return 'unknown'; } };
function Page({ goals }: { goals: Goal[] }) {
  const stage = useRef<Stage>(null), [view, setView] = useState<View>('tv'), [rows, setRows] = useState<Row[]>([]), [now, setNow] = useState<Level | 'done' | 'hidden' | 'loading' | 'failed'>('loading'), [used, setUsed] = useState(false);
  useEffect(() => {
    let off = false; const hides = () => { if (document.hidden) setNow('hidden'); off ||= document.hidden; }; document.addEventListener('visibilitychange', hides);
    void (async () => {
      // the test only counts with the real players, and their files can take a while over Wi-Fi
      try { await menFiles(); } catch { if (!off) setNow('failed'); return; }
      if (off) return; await wait(4000);
      for (const level of LEVELS) {
        if (off) return; setNow(level); stage.current!.quality = level; const all: number[] = [];
        for (const v of VIEWS) { setView(v); await wait(SETTLE); if (off) return; all.push(...(await count(COUNT))); }
        const sum = all.reduce((a, b) => a + b, 0); setRows((r) => [...r, { level, rate: (all.length * 1000) / sum, late: all.filter((x) => x > 20.5).length / all.length }]);
      }
      if (!off) setNow('done');
    })();
    return () => { off = true; document.removeEventListener('visibilitychange', hides); };
  }, []);
  const best = rows.find((r) => r.late < 0.1 && r.rate > 57) ?? rows.at(-1);
  return <div className="match">
    <Show g={goals[0]!} sky={2} time="20:00" view={view} players="3d" onStage={(s) => { (stage as { current: Stage | null }).current = s; s.quality = 'high'; }} />
    <aside><h2 style={{ margin: '4px 0 10px' }}>Picture test</h2>
      <p>{now === 'done' ? 'Finished.' : now === 'loading' ? 'Loading the 3D players. The first time this can take a minute or two. The test begins by itself.' : now === 'failed' ? 'The 3D players could not be loaded, so nothing was measured. Reload the page to try again.' : now === 'hidden' ? 'Stopped, because the page was out of sight. Reload it and leave it open.' : `Testing ${now}. It takes about a minute. Leave this page open, and the mouse alone.`}</p>
      <table><thead><tr><th>Picture</th><th>Pictures a second</th><th>Late</th></tr></thead><tbody>{rows.map((r) => <tr key={r.level}><td>{r.level[0]!.toUpperCase() + r.level.slice(1)}</td><td className="num">{Math.round(r.rate)}</td><td className="num">{Math.round(r.late * 100)}%</td></tr>)}</tbody></table>
      {now === 'done' && best && <p><b>{best.level[0]!.toUpperCase() + best.level.slice(1)}</b> suits this computer. <button className="bt" onClick={() => { qualitySetting.set(best.level); setUsed(true); }}>{used ? 'It is set' : 'Use it'}</button></p>}
      <p className="small soft">{card()}<br />{Math.round(innerWidth * devicePixelRatio)} × {Math.round(innerHeight * devicePixelRatio)} points. A photo of this page is all that is needed.</p>
    </aside>
  </div>;
}
const data = (await (await fetch('/celebrations.json')).json()) as { size: number; clubs: ClubView[]; goals: Goal[] };
set({ clubs: new Map(data.clubs.map((c) => [c.id, { ...c, stands: STANDS[2]! }])) });
createRoot(document.getElementById('root')!).render(data.size === FRAME.size ? <Page goals={data.goals} /> : <p>These goals are from an older version. Run: npm run celebrations</p>);
