/** What a brother likes, kept on his own computer. What he picks during a match is remembered too. */
import { useSyncExternalStore } from 'react';
import { type Players, playersSetting } from './match/men-files.ts';
import type { View } from './match/stage.ts';

const kept = <T extends string | number>(key: string, all: readonly T[]) => ({
  get: (): T => { try { const v = localStorage.getItem(key); return all.find((x) => String(x) === v) ?? all[0]!; } catch { return all[0]!; } },
  set: (v: T): void => { try { localStorage.setItem(key, String(v)); } catch { /* it then lasts until the page is closed */ } },
});
export const speedSetting = kept<1 | 2 | 4>('bl.speed', [1, 2, 4]);
export const cameraSetting = kept<View>('bl.camera', ['auto', 'tv', 'tactical', 'low']);
export const SPEEDS = [[1, '1×', 'A half lasts five minutes'], [2, '2×', 'A half lasts two and a half minutes'], [4, '4×']] as const;
export const CAMERAS = [['auto', 'Auto'], ['tv', 'TV'], ['tactical', 'Tactical'], ['low', 'Pitchside']] as const;
export type WageUnit = 'month' | 'week';
const wageListeners = new Set<() => void>();
export const wageUnitSetting = {
  get: (): WageUnit => { try { return localStorage.getItem('bl.wage-unit') === 'week' ? 'week' : 'month'; } catch { return 'month'; } },
  set: (v: WageUnit): void => { try { localStorage.setItem('bl.wage-unit', v); } catch { /* it then lasts until the page is closed */ } wageListeners.forEach((f) => f()); },
  watch: (f: () => void): (() => void) => { wageListeners.add(f); return () => { wageListeners.delete(f); }; },
};
export const useWageUnit = (): WageUnit => useSyncExternalStore(wageUnitSetting.watch, wageUnitSetting.get, () => 'month');
/** Wage values in the save and server remain monthly; only the manager's display changes. */
export const shownWage = (monthly: number, unit: WageUnit): number => unit === 'week' ? Math.round(monthly * 12 / 52) : monthly;
export const storedWage = (shown: number, unit: WageUnit): number => unit === 'week' ? Math.round(shown * 52 / 12) : shown;
export const wagePeriod = (unit: WageUnit): string => unit === 'week' ? 'a week' : 'a month';
/** 3D or drawn, and the screen follows when it changes */
export const usePlayers = (): Players => useSyncExternalStore(playersSetting.watch, playersSetting.get, () => 'drawn');
