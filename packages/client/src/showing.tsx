/** The same attack again and again, for the try-out pages (/weather.html and /picture.html). It uses the goals of /celebrations.html. */
import { useEffect, useRef } from 'react';
import type { ClubView, LiveNow, LiveStart, MatchWeather } from '@bl/server/protocol';
import { FRAME } from '@bl/server/protocol';
import type { Players } from './match/men-files.ts';
import { playback } from './match/playback.ts';
import { Stage, type View } from './match/stage.ts';
import { clubOf } from './state.ts';

export interface Goal { key: string; live: LiveStart; now: LiveNow; more: number; end: number; frames: string }
const dry = { wet: 0, mud: 0, lying: 0 };
export const SKIES: readonly [string, string, string, MatchWeather][] = [
  ['Sunny', 'A dry pitch', '2026-10-10', { sky: 'sun', deg: 16, wind: 3, ...dry }], ['Cloudy', 'No shadows', '2026-10-10', { sky: 'cloud', deg: 12, wind: 4, ...dry }],
  ['Rain', 'Shiny grass, spray from the ball, umbrellas', '2026-10-10', { sky: 'rain', deg: 9, wind: 6, wet: 0.75, mud: 0, lying: 0 }], ['Storm', 'Rain at a slant, flags and nets in the wind', '2026-11-14', { sky: 'storm', deg: 8, wind: 19, wet: 1, mud: 0.2, lying: 0 }],
  ['Snow', 'An orange ball and swept lines', '2027-01-16', { sky: 'snow', deg: -2, wind: 4, wet: 0.3, mud: 0.1, lying: 1 }], ['The day after snow', 'The pitch is cleared, the roofs are not', '2027-01-16', { sky: 'sun', deg: -1, wind: 2, wet: 0.1, mud: 0, lying: 0.85 }],
  ['Fog', 'The far end fades away', '2026-11-14', { sky: 'fog', deg: 5, wind: 1, wet: 0.3, mud: 0, lying: 0 }], ['Mud', 'After a wet week', '2026-11-14', { sky: 'cloud', deg: 9, wind: 4, wet: 0.35, mud: 1, lying: 0 }],
  ['Cold and clear', 'Breath in the air', '2026-12-19', { sky: 'sun', deg: 0, wind: 2, ...dry }],
];
/** grounds of every size, which these clubs do not have yet */
export const STANDS: ClubView['stands'][] = [[2, 1, 2, 2], [1, 1, 1, 1], [4, 4, 4, 4], [3, 3, 2, 3]];
const PACE = 6.8;
export function Show({ g, sky, time, view, players, onStage }: { g: Goal; sky: number; time: string; view: View; players: Players; onStage?: (s: Stage) => void }) {
  const box = useRef<HTMLDivElement>(null), stage = useRef<Stage>(null);
  useEffect(() => {
    const [, , date, weather] = SKIES[sky]!, raw = Uint8Array.from(atob(g.frames), (c) => c.charCodeAt(0)), size = FRAME.size * 2, count = raw.length / size - g.more, s = new Stage(box.current!, { ...g.live, date, time, weather }, clubOf(g.live.home), clubOf(g.live.away).short);
    stage.current = s; onStage?.(s); s.players = players; s.view = view; playback.start();
    const clock = Number(time.slice(0, 2)) * 60 + Number(time.slice(3)); let head = 4, sent = 0, last = performance.now();
    s.now({ ...g.now, clock });
    // the attack again and again
    const timer = setInterval(() => {
      const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now; head += dt * PACE;
      if (head >= count - 1) { head = 4; sent = 0; playback.start(); }
      const to = Math.min(count - 1, Math.ceil(head)), n = to - sent + 1, h = new Float64Array(FRAME.header), out = new Uint8Array(FRAME.header * 8 + n * size);
      h.set([sent, head, 1, now, -1, 0, 0, 0, -1, 0, 0, 0]); out.set(new Uint8Array(h.buffer)); out.set(raw.subarray(sent * size, (to + 1) * size), FRAME.header * 8);
      playback.push(out.buffer); sent = to + 1;
    }, 50);
    return () => { clearInterval(timer); s.end(); stage.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (stage.current) stage.current.players = players; }, [players]);
  useEffect(() => { if (stage.current) stage.current.view = view; }, [view]);
  return <div className="stage" ref={box} />;
}
