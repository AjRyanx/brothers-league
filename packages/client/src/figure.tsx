/** A whole person on a screen, in 3D. Whoever chose drawn players, or has a computer that cannot show 3D, sees the drawn one. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { awardSvg, fullBody, type Kit, type Look } from '@bl/art';
import { usePlayers } from './prefs.ts';
import { nextAct } from './match/poses.ts';
import { type Framing, portrait } from './match/portrait.ts';
import type { Side } from './match/prematch.ts';

/** how often each side has come on the screen: each time it begins with its next movement */
const seen = { home: 0, away: 0 };

export function Figure({ who, height, clothes, number, keeper, captain, award, lives, warms, frame }: { who: { id: number; look: Look; age: number; g?: 'm' | 'f' }; /** of the drawn one */ height: number; clothes: Kit | { tie: readonly [string, string] }; number?: number; keeper?: boolean; /** with the captain's band */ captain?: boolean; /** he holds the award for the player of the match, or the champions' cup */ award?: boolean | 'cup'; /** he stands in another way every time he is seen */ lives?: 'manager' | 'player'; /** he warms up as before a match, with the movements of this side */ warms?: Side; frame: Framing }) {
  const act = useMemo(() => (lives ? nextAct(lives) : undefined), [lives, who.id]), moves = useMemo(() => (warms ? { side: warms, from: seen[warms]++ % 6 } : undefined), [warms, who.id]), canvas = useRef<HTMLCanvasElement>(null), players = usePlayers(), [state, set] = useState<'wait' | 'ready' | 'failed'>('wait'), drawn = players === 'drawn' || state === 'failed', key = JSON.stringify([who.id, who.look, who.age, who.g, clothes, number, keeper, captain, award, act, moves, frame]);
  useEffect(() => {
    if (drawn) return;
    set('wait');
    return portrait({ id: who.id, look: who.look, age: who.age, g: who.g, number, keeper, ...(captain && { captain }), ...(award && { award }), ...(act && { act }), ...(moves && { moves }), clothes }, frame, canvas.current!, () => set('ready'), () => set('failed'));
  }, [key, drawn]);
  const html = useMemo(() => (!drawn ? '' : award ? awardSvg({ id: who.id, look: who.look, age: who.age, g: who.g, number, ...(captain && { captain }), ...(!('tie' in clothes) && { clothes }), ...(keeper && !('tie' in clothes) && { gloves: clothes.second }) }, award === 'cup') : fullBody({ id: who.id, look: who.look, age: who.age, g: who.g, number, ...('tie' in clothes ? { clothes: 'suit', colours: clothes.tie, mood: 'smile' } : { clothes }) }, height)), [key, drawn, height]);
  return drawn ? <span className="art" dangerouslySetInnerHTML={{ __html: html }} /> : <canvas className="man" ref={canvas} data-ready={state === 'ready'} />;
}
