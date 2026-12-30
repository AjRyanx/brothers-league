/** What a changed team would bring, asked from the game for many teams at once and remembered until something changes */
import { useEffect, useRef, useState } from 'react';
import type { TonightView } from '@bl/server/protocol';
import { call } from './net.ts';
import { fail } from './state.ts';
import type { Sheet } from './types.ts';

/** `since` says when the answers go stale: a new day, another club */
export function useTries(sheets: readonly Sheet[], since: string): (s: Sheet) => TonightView | undefined {
  const kept = useRef({ since, all: new Map<string, TonightView>() }), [, again] = useState(0);
  if (kept.current.since !== since) kept.current = { since, all: new Map() };
  const missing = [...new Map(sheets.map((s) => [JSON.stringify(s), s]))].filter(([k]) => !kept.current.all.has(k)).slice(0, 40), want = missing.map(([k]) => k).join();
  useEffect(() => {
    if (!missing.length) return;
    let on = true;
    const into = kept.current.all;
    call('team.tries', { sheets: missing.map(([, s]) => s) }).then((r) => { r.forEach((t, i) => into.set(missing[i]![0], t)); if (on) again((n) => n + 1); }).catch(fail);
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want, since]);
  return (s) => kept.current.all.get(JSON.stringify(s));
}
