/** What a quick call would change, in words, before he clicks it */
import { CALLS, called, type CallId, finishingOf, type Held, settingsOf, whoDoes } from '@bl/engine';
import { type NameOf, warningsOf } from './ideas.ts';
import type { Sheet } from './types.ts';
import { FAR, PLAN } from './words.ts';

/** what it is for, and its price */
export const CALL_TEXT: Record<CallId, string> = {
  forward: 'Everybody whose role allows it goes one step further. You are open at the back.', calm: 'You keep the ball and wait. Fewer chances for both sides.', win: 'You hunt the ball in their half with a high line. Your men tire quickly.', wide: 'You use the wings. The middle is emptier.', out: 'You keep the ball and take no risks. You will hardly make a chance.',
};
export interface CallPreview { /** what changes: its name, how it is, how it would be */ rows: [string, string, string][]; /** what works against his plan while it is on */ clashes: string[] }
export function previewOf(x: Sheet, call: CallId, name: NameOf, off: readonly Held[] = []): CallPreview {
  const y = called(x, call, off), value = (s: Sheet, key: string): unknown => (finishingOf(s.plan) as unknown as Record<string, unknown>)[key] ?? (settingsOf(s) as unknown as Record<string, unknown>)[key], word = (key: string, v: unknown) => PLAN.find((p) => p.key === key)?.options.find((o) => o[0] === v)?.[1] ?? '';
  const rows = Object.keys(CALLS[call]).flatMap((key): [string, string, string][] => { const a = value(x, key), b = value(y, key); return a === b ? [] : [[PLAN.find((p) => p.key === key)!.name, word(key, a), word(key, b)]]; });
  const was = whoDoes(settingsOf(x)), now = whoDoes(settingsOf(y)), out = new Map(y.asks), had = new Map(x.asks);
  for (let i = 1; i < 11; i++) {
    // mentality and width move men by themselves; only what the call asks of a man is told here
    if ((y.far?.[i] ?? null) !== (x.far?.[i] ?? null) && was[i]!.far !== now[i]!.far) rows.push([name(i), FAR[was[i]!.far]![0], FAR[now[i]!.far]![0]]);
    if (out.get(i)?.includes('wide') && !had.get(i)?.includes('wide')) rows.push([name(i), 'as he likes', 'stays wide']);
  }
  const old = new Set(warningsOf(x, name).map((w) => w.text));
  return { rows, clashes: warningsOf(y, name).map((w) => w.text).filter((t) => !old.has(t)) };
}
