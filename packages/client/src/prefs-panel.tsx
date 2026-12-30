/** The preferences, beside the music: in the menu and on top of every page */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pick } from './bits.tsx';
import { playersSetting } from './match/men-files.ts';
import { type Quality, qualitySetting } from './match/quality.ts';
import { CAMERAS, cameraSetting, SPEEDS, speedSetting, usePlayers, wageUnitSetting, type WageUnit } from './prefs.ts';

export function Preferences({ corner, trigger, onMenu }: { corner?: boolean; trigger?: ReactNode; onMenu?: () => void }) {
  const [open, setOpen] = useState(false), [scale, setScale] = useState(() => Number(localStorage.getItem('bl.ui-scale') ?? 100)), players = usePlayers(), [quality, setQuality] = useState<Quality>(qualitySetting.get), [view, setView] = useState(cameraSetting.get), [speed, setSpeed] = useState(speedSetting.get), [wageUnit, setWageUnit] = useState<WageUnit>(wageUnitSetting.get), box = useRef<HTMLSpanElement>(null);
  const show = () => { setQuality(qualitySetting.get()); setView(cameraSetting.get()); setSpeed(speedSetting.get()); setWageUnit(wageUnitSetting.get()); setOpen(!open); };
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current!.contains(e.target as Node)) setOpen(false); };
    addEventListener('pointerdown', away); addEventListener('keydown', away);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', away); };
  }, [open]);
  return <span className={corner ? 'prefs corner' : 'prefs'} ref={box}>
    <button type="button" className={trigger ? 'gear league-menu-trigger' : 'gear'} aria-label={trigger ? 'Brothers League menu' : 'Preferences'} title={trigger ? 'Brothers League menu' : 'Preferences'} aria-expanded={open} onClick={show}>{trigger ?? <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5.5h14M3 10h14M3 14.5h14" /><circle cx="7" cy="5.5" r="2.1" /><circle cx="13" cy="10" r="2.1" /><circle cx="8.5" cy="14.5" r="2.1" /></svg>}</button>
    {open && <div className="card" role="dialog" aria-label="Preferences">
      <h3>Interface scale</h3>
      <label className="ui-scale"><input aria-label="Interface scale" type="range" min="80" max="100" step="5" value={scale} onChange={(e) => { const n = Number(e.target.value); setScale(n); localStorage.setItem('bl.ui-scale', String(n)); document.documentElement.style.setProperty('--ui-scale', String(n / 100)); }} /><b>{scale}%</b></label>
      <h3>Players and portraits</h3>
      <Pick label="Players and portraits" value={players} options={[['3d', '3D'], ['drawn', 'Drawn']]} onChange={(v) => playersSetting.set(v)} />
      <h3>Graphics</h3>
      <select aria-label="Graphics" value={quality} disabled={players === 'drawn'} onChange={(e) => { const v = e.target.value as Quality; qualitySetting.set(v); setQuality(v); }}><option value="auto">Auto</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select>
      <h3>Camera</h3>
      <Pick label="Camera" value={view} options={CAMERAS} onChange={(v) => { cameraSetting.set(v); setView(v); }} />
      <h3>Match speed</h3>
      <Pick label="Match speed" value={speed} options={SPEEDS} onChange={(v) => { speedSetting.set(v); setSpeed(v); }} />
      <h3>Player wages</h3>
      <Pick label="Wage display" value={wageUnit} options={[[ 'month', 'Monthly' ], [ 'week', 'Per week' ]]} onChange={(v) => { wageUnitSetting.set(v); setWageUnit(v); }} />
      <p className="small soft">Kept on this computer. When you play with your brothers, the speed is agreed in the match.</p>
      {onMenu && <><hr /><button className="prefs-action" onClick={() => { setOpen(false); onMenu(); }}>Quit to menu</button><button className="prefs-action quit" onClick={() => { const quit = (window as unknown as { desktop?: { quit?: () => void } }).desktop?.quit; if (quit) void quit(); else window.close(); }}>Quit game</button></>}
    </div>}
  </span>;
}
