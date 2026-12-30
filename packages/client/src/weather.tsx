/** A page to try out: the same attack in every kind of weather. It uses the goals of /celebrations.html. The game itself never opens it. */
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { ClubView } from '@bl/server/protocol';
import { FRAME } from '@bl/server/protocol';
import { Pick } from './bits.tsx';
import { type Goal, Show, SKIES, STANDS } from './showing.tsx';
import { type Players, playersSetting } from './match/men-files.ts';
import type { View } from './match/stage.ts';
import { set } from './state.ts';

function Page({ goals }: { goals: Goal[] }) {
  const q = new URLSearchParams(location.search), [sky, setSky] = useState(Number(q.get('sky') ?? 2)), [k, setK] = useState(Number(q.get('ground') ?? 0)), [time, setTime] = useState(q.get('time') ?? '15:00'), [view, setView] = useState<View>((q.get('view') as View | null) ?? 'tv'), [players, setPlayers] = useState<Players>(playersSetting.get);
  return <div className="match">
    <Show key={`${sky}/${k}/${time}`} g={goals[k]!} sky={sky} time={time} view={view} players={players} />
    <div className="controls">
      <label>Kick-off<Pick label="Kick-off" value={time} options={[['12:00', '12:00'], ['15:00', '15:00'], ['20:00', '20:00']]} onChange={setTime} /></label>
      <label>Camera<Pick label="Camera" value={view} options={[['tv', 'TV'], ['tactical', 'Tactical'], ['low', 'Pitchside']]} onChange={setView} /></label>
      <label>Players<Pick label="Players" value={players} options={[['3d', '3D'], ['drawn', 'Drawn']]} onChange={setPlayers} /></label>
      <button className="bt end" onClick={() => setK((k + 1) % goals.length)}>Another ground</button>
    </div>
    <aside><h2 style={{ margin: '4px 0 10px' }}>The same attack in every weather</h2>
      {SKIES.map(([name, what], i) => <button key={name} className="bt" aria-pressed={i === sky} style={{ display: 'block', width: '100%', textAlign: 'left', whiteSpace: 'normal', marginBottom: 8, ...(i === sky && { borderColor: 'var(--club)', boxShadow: '0 0 0 1px var(--club)' }) }} onClick={() => setSky(i)}>{name}<br /><span className="small soft" style={{ fontWeight: 400 }}>{what}</span></button>)}
    </aside>
  </div>;
}
const data = (await (await fetch('/celebrations.json')).json()) as { size: number; clubs: ClubView[]; goals: Goal[] };
set({ clubs: new Map(data.clubs.map((c, i) => [c.id, { ...c, stands: STANDS[i % STANDS.length]! }])) });
createRoot(document.getElementById('root')!).render(<StrictMode>{data.size === FRAME.size ? <Page goals={data.goals} /> : <p>These goals are from an older version. Run: npm run celebrations</p>}</StrictMode>);
