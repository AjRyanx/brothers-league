import { SRGBColorSpace, type Texture, TextureLoader } from 'three';
import { BALLS } from './ball-list.ts';

export { BALLS };

/** Which ball this computer shows: `auto`, or one of the list. It is kept here and not in the save. */
export const ballSetting = {
  get: (): string => { try { const v = localStorage.getItem('bl.ball'); return BALLS.some(([s]) => s === v) ? v! : 'auto'; } catch { return 'auto'; } },
  set: (v: string): void => { try { localStorage.setItem('bl.ball', v); } catch { /* it then lasts until the page is closed */ } },
};

/** Left alone, the ball goes by the division (3: a night in the Continental Cup), and a yellow one comes out in the snow */
export const ballFor = (choice: string, division: 1 | 2 | 3, snow: boolean): string =>
  choice !== 'auto' ? choice : snow ? 'adidas-torfabrik-pro-winter-bundesliga-26-27' : division === 3 ? 'adidas-uefa-champions-league-pro-26-27' : division === 1 ? 'puma-stellar-nitro-ultimate-epl-26-27' : 'puma-stellar-nitro-ultimate-efl-26-27';

/** the ball of the match that was put on last: the line-up pictures hold the same one */
export const matchBall = { slug: ballFor('auto', 1, false) };

export async function ballSkin(slug: string): Promise<Texture> {
  const t = await new TextureLoader().loadAsync(`/balls/${slug}.jpg`);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}
