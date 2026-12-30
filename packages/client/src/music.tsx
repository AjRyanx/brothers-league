/** The music of the menus: the songs in the music folder, shuffled. It is silent while a match is on the screen, and it has its own volume, apart from the sound of the ground. */
import { useEffect, useState } from 'react';

const KEY = 'bl.music';
interface Setting { volume: number; off: boolean }
const read = (): Setting => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Setting>, v = Number(s.volume ?? 50);
    return { volume: v >= 0 && v <= 100 ? v : 50, off: s.off === true };
  } catch { return { volume: 50, off: false }; }
};

let setting = read(), match = false, player: HTMLAudioElement | undefined, fade: ReturnType<typeof setInterval> | undefined;
const wanted = () => !match && !setting.off && setting.volume > 0 && !document.hidden;

/** the songs still to come, and all of them */
let list: string[] = [], all: string[] | undefined, asking = false, failed = 0, title = '';
const listeners = new Set<(t: string) => void>();
const say = (t: string) => { title = t; for (const l of listeners) l(t); };
const shuffled = (l: readonly string[]) => { const s = [...l]; for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [s[i], s[j]] = [s[j]!, s[i]!]; } return s; };
/** a file's name without its ending and without what a download site added */
const nameOf = (f: string) => f.replace(/\.[^.]+$/, '').replace(/_spotdown\.org( \(\d+\))?$/i, '').replace(/_/g, ' ').trim();

/** The next song. With none in the music folder it is the game's own track, round and round. */
function next(): void {
  if (!player || !all) return;
  if (!list.length) list = shuffled(all);
  const file = list.pop();
  player.loop = !file; player.src = file ? `/music/${encodeURIComponent(file)}` : '/sound/menu.m4a';
  say(file ? nameOf(file) : '');
  if (wanted()) void player.play().catch(() => undefined);
}

/** Moves the volume to `to` in a few small steps, so that nothing starts or stops with a bang */
function slide(to: number, then?: () => void): void {
  clearInterval(fade);
  fade = setInterval(() => {
    const p = player!, d = to - p.volume;
    if (Math.abs(d) > 0.02) { p.volume += Math.sign(d) * 0.02; return; }
    p.volume = to; clearInterval(fade); then?.();
  }, 15);
}

/** Brings what is heard to what is wanted. A browser lets a page be heard only after a click or a key. */
function tune(): void {
  if (!wanted()) { if (player && !player.paused) slide(0, () => player!.pause()); return; }
  if (!player) {
    player = new Audio(); player.volume = 0;
    player.addEventListener('ended', next);
    // a song that cannot be played is passed over. After a few in a row it is left at that.
    player.addEventListener('error', () => { if (++failed < 5) next(); });
    player.addEventListener('playing', () => { failed = 0; });
  }
  if (!all) {
    if (asking) return;
    asking = true;
    void fetch('/music').then((r) => r.json() as Promise<string[]>).catch(() => []).then((l) => { all = Array.isArray(l) ? l : []; next(); tune(); });
    return;
  }
  // by the time it has started it may no longer be wanted
  void player.play().then(() => { if (wanted()) slide((setting.volume / 100) ** 1.6 * 0.7); else tune(); }).catch(() => undefined);
}
addEventListener('pointerdown', tune); addEventListener('keydown', tune); document.addEventListener('visibilitychange', tune);

const change = (s: Setting) => { setting = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* only for now then */ } tune(); };

/** Called with true while a match is on the screen */
export function useQuiet(on: boolean): void { useEffect(() => { match = on; tune(); }, [on]); }

/** On and off, and how loud */
export function Music({ corner }: { corner?: boolean }) {
  const [song, setSong] = useState(title);
  useEffect(() => { listeners.add(setSong); setSong(title); return () => { listeners.delete(setSong); }; }, []);
  const [s, setS] = useState(setting), put = (n: Setting) => { change(n); setS(n); }, silent = s.off || !s.volume;
  return <span className={corner ? 'music corner' : 'music'}>
    <button type="button" aria-label={silent ? 'Turn the music on' : 'Turn the music off'} title={silent ? 'Music is off' : song || 'Music is on'} aria-pressed={!silent} onClick={() => put({ volume: s.volume || 50, off: !silent })}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 15V4.5l9-1.7v10.4" /><circle cx="5.3" cy="15" r="2.2" /><circle cx="14.3" cy="13.2" r="2.2" />{silent && <path d="M2.5 2.5l15 15" />}</svg>
    </button>
    {!silent && song && <button type="button" aria-label="Next song" title="Next song" onClick={() => { next(); tune(); }}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 4.5 12 10l-7.5 5.5zM15.5 4.5v11" /></svg></button>}
    <input type="range" aria-label="Music volume" title="Music volume" min={0} max={100} step={5} value={s.off ? 0 : s.volume} onChange={(e) => put({ volume: Number(e.target.value), off: false })} />
    {corner && !silent && song && <small>{song}</small>}
  </span>;
}
