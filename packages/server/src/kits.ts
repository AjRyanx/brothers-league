/** Badge and kits: a brother draws his own club's, and every summer every club brings out new kits. What his own wore before stays in the museum. */
import { badged, type Badge, cleanBadge, cleanKit, type Kits, readable, same, seasonKits } from '@bl/art';
import type { State } from './store.ts';

/** Seasons the museum holds */
const HELD = 20;
/** A new season's kits for everybody. A brother who asked to keep his own wears them again. */
export function newKits(s: State): void {
  const year = s.world.year;
  for (const c of s.world.clubs) {
    const last = s.kits.get(c.id)!;
    if (s.seats.some((h) => h.club === c.id)) {
      const past = (s.settings.museum ??= {});
      past[c.id] = [{ year: year - 1, kits: last }, ...(past[c.id] ?? [])].slice(0, HELD);
      if (s.settings.sameKits?.includes(c.id)) continue;
    }
    s.kits.set(c.id, seasonKits(`${s.world.seed}/${c.name}`, year, last));
  }
}
/** What he drew, checked. A sentence where something is wrong with it. */
export function redress(s: State, club: number, kits: Kits, badge: Badge, keep: boolean): string | undefined {
  const b = cleanBadge(badge), [home, away, third, keeper] = [cleanKit(kits?.home), cleanKit(kits?.away), cleanKit(kits?.third), cleanKit(kits?.keeper)];
  if (!home || !away || !third || !keeper) return 'That is not a kit';
  if (!b) return 'That is not a badge';
  if (!readable(b)) return 'The two colours of the badge are too alike: the symbol cannot be seen';
  const twin = [...s.badges].find(([id, q]) => id !== club && same(q, b));
  if (twin) return `${s.world.clubs.find((c) => c.id === twin[0])!.name} already have that shape, symbol and colour`;
  const founded = s.badges.get(club)!.founded;
  s.badges.set(club, { ...b, ...(founded !== undefined && { founded }) });
  s.kits.set(club, { home, away, third, keeper });
  s.settings.sameKits = [...(s.settings.sameKits ?? []).filter((id) => id !== club), ...(keep ? [club] : [])];
  return undefined;
}
export const wardrobe = (s: State, club: number) => ({ year: s.world.year, keep: !!s.settings.sameKits?.includes(club), past: s.settings.museum?.[club] ?? [] });
export { badged };
