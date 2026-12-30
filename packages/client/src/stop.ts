/** At most three people wait at one stop. Only suggestions from his staff can wait for another day: offers and men who are out always come. */
export const STOP = 3;
let day = '', seen = new Set<string>();
/** `suggests`: until when a suggestion holds, for those that may wait. `key`: the stop, so that an answer does not bring the next one at once. */
export function atOneStop<T extends { id: string }>(all: readonly T[], suggests: ReadonlyMap<string, string>, key: string): T[] {
  if (day !== key) { day = key; seen = new Set(); }
  for (const a of all) if (!suggests.has(a.id)) seen.add(a.id);
  for (const a of all.filter((q) => suggests.has(q.id)).sort((x, y) => suggests.get(x.id)!.localeCompare(suggests.get(y.id)!))) if (seen.size < STOP) seen.add(a.id);
  return all.filter((a) => seen.has(a.id));
}
