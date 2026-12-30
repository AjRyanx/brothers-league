/** For the tests: a league of Dan and Sam whose first matches are as asked. The fixtures depend on who takes part (two alone always begin against each other), so it tries clubs until it fits. */
import type { Game } from '../src/index.ts';
import type { FixtureView } from '../src/protocol.ts';

export async function pair(game: Game, fits: (dan: FixtureView, sam: FixtureView) => boolean, club = 10, /** a third, who is not here tonight */ leo?: number): Promise<string> {
  for (let other = 1; other <= 16; other++) {
    if (other === club || other === leo) continue;
    game.create(`Two ${other}`, 'seven', [{ name: 'Dan', g: 'm', face: 1, club }, { name: 'Sam', g: 'm', face: 2, club: other }, ...(leo === undefined ? [] : [{ name: 'Leo', g: 'm' as const, face: 3, club: leo }])], true);
    const [a, b] = [(await game.run('home', undefined, 1)).next!, (await game.run('home', undefined, 2)).next!], file = (await game.run('saves', undefined)).find((s) => s.online && s.open)!.file;
    await game.run('close', undefined);
    if (fits(a, b)) return file;
  }
  throw new Error('No two clubs fit');
}
