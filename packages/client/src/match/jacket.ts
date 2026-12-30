/**
 * The jacket the players wear from the tunnel to the handshakes. It is the zipped top of the managers' tracksuit (boss.json),
 * on the same bodies, in the colours of the club.
 */
import { bossFiles, type Files, menFiles } from './men-files.ts';

/** what he has on over his shirt, and what is then not seen */
export const COAT = ['top', 'collar'], UNDER_COAT = new Set(['shirt', 'under', 'tape']);

/** The men of a match, with a jacket to put on. Without the managers' files they walk out in their shirts. */
export async function matchFiles(): Promise<Files> {
  const men = await menFiles();
  try {
    const boss = await bossFiles(), { top, collar } = boss.parts;
    if (!top || !collar) return men;
    // there is only the fine one of each, so that serves at every distance
    const always = (p: Files['parts'][string]): Files['parts'][string] => ({ levels: [p.levels[0], p.levels[0], p.levels[0]] });
    // and the girls who walk out with them have long hair from the same files
    const hair = ['ponytail01', 'bob01', 'long01'].filter((n) => boss.parts[n]);
    return { ...men, parts: { ...men.parts, top: always(top), collar: always(collar), ...Object.fromEntries(hair.map((n) => [n, always(boss.parts[n]!)])) }, axes: boss.axes, pictures: { ...men.pictures, topShade: boss.pictures.topShade!, topFolds: boss.pictures.topFolds!, ...Object.fromEntries(hair.map((n) => [n, boss.pictures[n]!])) } };
  } catch (e) { console.warn('the jackets could not be loaded', e); return men; }
}
