/** M2's automatic check: a real browser plays a whole season, the game is closed and opened again, and nothing is lost. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Game } from '@bl/server';
import { chromium, type Page } from 'playwright-core';
import { build } from 'vite';
import { serve, type Site } from '../../server/src/http.ts';

const apps = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'], browserPath = apps.find((p) => p && existsSync(p));
const errors: string[] = [], text = (p: Page, q: string) => p.locator(q).first().innerText();
/** Continue until it is matchday. The days go by on the screen first. */
async function matchday(p: Page): Promise<void> { const on = p.getByRole('button', { name: 'Continue' }); if (await on.count()) { await on.click(); await p.getByRole('button', { name: /^(Skip|Quick result)$/ }).first().waitFor({ timeout: 60_000 }); const skip = p.getByRole('button', { name: 'Skip' }); if (await skip.count()) await skip.click().catch(() => undefined); await p.getByRole('button', { name: 'Quick result' }).waitFor({ timeout: 60_000 }).catch(async (e: Error) => { throw new Error(`${e.message}\nheader: ${await p.locator('header').innerText()}\ntoast: ${await p.locator('.toast').allInnerTexts()}`); }); } }
async function quick(p: Page, from: number, to: number): Promise<void> {
  // a cup tie can come between two matchdays, and the final after the last: it is played as well
  const cup = async () => (await p.locator('header .sub').innerText()).includes('Open Cup');
  for (let r = from; r <= to; r += (await cup()) ? 0 : 1) { await matchday(p); await p.getByRole('button', { name: 'Quick result' }).click(); await p.waitForFunction((n) => !document.querySelector('.toast') && (n === 29 && !document.querySelector('header .sub')!.textContent!.includes('Open Cup') ? document.querySelector('header .sub')!.textContent!.includes('Season over') : [...document.querySelectorAll('header button')].some((b) => b.textContent!.startsWith('Continue'))) && !!document.querySelector('.report'), r); }
}
const nav = async (p: Page, name: string, ready: string) => { await p.locator('nav').getByRole('button', { name, exact: true }).click(); await p.waitForSelector(ready); };
const table = async (p: Page) => { await nav(p, 'Season', '.season'); await p.getByRole('button', { name: 'Table', exact: true }).click(); await p.waitForSelector('.standings tbody tr'); return text(p, '.standings'); };
const squad = async (p: Page) => { await nav(p, 'Squad', '.players tbody tr.pick'); return text(p, '.players'); };

test('a browser plays a full season and the save comes back exactly', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 900_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-season-')), pages = join(dir, 'dist'), log = { log: (_: string, m: string, d?: Record<string, unknown>) => { errors.push(`server: ${m} ${JSON.stringify(d)}`); } };
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  let site: Site = await serve(new Game(join(dir, 'saves')), pages, 0, log);
  const browser = await chromium.launch({ executablePath: browserPath!, headless: true }), port = site.port;
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    p.setDefaultTimeout(20_000);
    p.on('pageerror', (e) => errors.push(`page: ${e.message}`));
    await p.goto(`http://localhost:${port}`);
    await p.getByRole('button', { name: 'Online' }).click();
    await p.getByText('The host’s screen shows an address and a code').waitFor();
    await p.getByRole('button', { name: 'New game' }).click();
    await p.getByPlaceholder('Manager').fill('Test');
    await p.locator('.pickclub button').nth(2).click();
    await p.locator('button.go.big').click();
    await p.waitForSelector('.hero .man1');
    // straight to the matches: the transfer window has tests of its own
    await site.room.game.run('scouts', { stops: false }, 1);
    // nobody is in his last year, or other clubs would talk to him from January on, and the days would stop for it
    { const game = site.room.game; for (const m of (await game.run('money', undefined, 1)).men.filter((q) => q.last)) { const k = await game.run('keep', { player: m.id }, 1); assert.ok((await game.run('renew', { player: m.id, wage: k.wantsWithout, ends: k.options[1]!, clause: false }, 1)).signed); } }

    // pick another shape, change an instruction, keep it as a tactic
    await nav(p, 'Team', '.man');
    // eleven men that can be clicked but not seen: that happened once
    await p.waitForFunction(() => { const all = [...document.querySelectorAll('.pitch .man')]; return all.length === 11 && all.every((m) => Number(getComputedStyle(m).opacity) === 1); });
    const strikers = (n: number) => p.waitForFunction((k) => [...document.querySelectorAll('.man .lv i')].filter((x) => x.textContent === 'ST').length === k, n), phase = (name: string) => p.getByRole('button', { name, exact: true }).click({ position: { x: 20, y: 30 } });
    const choose = (name: string, f: string) => p.locator('.phases').getByLabel(name, { exact: true }).selectOption(f), backs = (n: number) => p.waitForFunction((k) => [...document.querySelectorAll('.man .lv i')].filter((x) => x.textContent === 'CB').length === k, n);
    // clicks only select. A drag swaps two men, on the board and with the bench.
    const team = () => p.locator('.man .nm').allInnerTexts(), first = await team(), man = (i: number) => p.locator('.man').nth(i), bench = p.locator('.side .sheet1 tr.group ~ tr'), chosen = () => p.locator('.selected b').first().innerText();
    await man(2).click(); const one = await chosen(); await man(7).click();
    assert.notEqual(await chosen(), one); assert.deepEqual(await team(), first);
    await p.keyboard.press('Escape'); await bench.nth(2).click(); await man(4).click(); assert.deepEqual(await team(), first); await p.keyboard.press('Escape');
    await man(2).dragTo(man(3)); await p.waitForFunction((n) => document.querySelectorAll('.man .nm')[2]!.textContent !== n, first[2]!.replace(/\s+C$/, 'C'));
    const swapped = await team(); assert.equal(swapped[2]!.replace(/\s*C$/, ''), first[3]!.replace(/\s*C$/, '')); assert.equal(swapped[3]!.replace(/\s*C$/, ''), first[2]!.replace(/\s*C$/, ''));
    // the list moves once when the answer to the first swap arrives, so wait until it stands still
    for (let at = -1, calm = 0; calm < 4; ) { const y = (await bench.nth(2).boundingBox())!.y; calm = y === at ? calm + 1 : 0; at = y; await p.waitForTimeout(80); }
    await bench.nth(2).dragTo(man(3)); await p.waitForFunction((n) => document.querySelectorAll('.man .nm')[3]!.textContent !== n, swapped[3]!.replace(/\s+C$/, 'C'));
    // one from the bench is chosen: the pitch shows what he would bring. Then somebody for the man in goal, from the list.
    await bench.nth(1).click(); await p.locator('.pitch .lv', { hasText: /same|▲|▼/ }).first().waitFor(); await p.keyboard.press('Escape');
    const goal = (await team())[0]!; await man(0).click(); await p.getByRole('button', { name: 'Replace or move him' }).click(); await p.locator('.selected .men button').first().click(); await p.waitForFunction((n) => document.querySelector('.man .nm')!.textContent !== n, goal);
    await p.getByRole('button', { name: 'Undo', exact: true }).click(); await p.waitForFunction((n) => document.querySelector('.man .nm')!.textContent === n, goal);
    // three formations: the base, with the ball, and without it. Changing one leaves the others alone.
    await choose('Base', '3-5-2'); await choose('With the ball', '4-4-2'); await choose('Without the ball', '4-4-2');
    await phase('Base'); await backs(3); await strikers(2);
    await phase('Without the ball'); await backs(2);
    // one striker drops into midfield without the ball, and stays up front with it
    await p.locator('.man:has(.lv i:text-is("ST"))').first().click();
    await p.locator('.spot[aria-label*="behind the strikers, lane 3"]').click();
    await strikers(1);
    assert.equal(await p.locator('.pitch .moves path[marker-end]').count(), 1);
    await phase('With the ball'); await strikers(2); await backs(2);
    await phase('Base'); await strikers(2); await backs(3);
    assert.equal(await p.locator('.pitch .moves path[marker-end]').count(), 0);
    await p.getByRole('button', { name: 'Instructions' }).click();
    await p.locator('.pages').getByRole('button', { name: 'Moving up' }).click();
    await p.getByRole('group', { name: 'Tempo' }).getByRole('button', { name: 'Fast' }).click();
    await p.getByRole('button', { name: 'Use this team', exact: true }).click();
    await p.getByText('Your team is saved').waitFor(); await p.getByText('Your team is set').waitFor();
    await p.getByRole('button', { name: /^Plan A/ }).click();
    await p.getByPlaceholder('Name this one').fill('Two up front');
    await p.locator('.popin').getByRole('button', { name: 'Keep', exact: true }).click();
    await p.getByText('Kept as “Two up front”.').waitFor();

    // the first match is watched: change of plan, substitution, timeout, half-time, end
    // the days: a calendar with this month, and the first match on its day
    await nav(p, 'Season', '.season'); await p.getByRole('button', { name: 'Calendar', exact: true }).click(); await p.waitForSelector('.month .day'); assert.equal(await p.locator('.month .day.now').count(), 1); await p.getByRole('button', { name: 'Month after' }).click(); await p.waitForFunction(() => document.querySelectorAll('.month .day.game').length >= 3);
    const before = await text(p, 'header .today'); await matchday(p); assert.notEqual(await text(p, 'header .today'), before);
    // people with a question come before the match
    for (let i = 0; i < 40 && !(await p.locator('.stage').count()); i++) { await p.evaluate(() => document.querySelector<HTMLButtonElement>('header .ready:not([disabled])')?.click()); await p.waitForTimeout(500); }
    await p.waitForSelector('.stage canvas');
    await p.waitForSelector('.men.live button');
    // the teams come out, the cards of both, and Space goes to the kick-off
    await p.locator('.where7').waitFor(); assert.match(await text(p, '.where7'), /Division 1, matchday 1/); assert.equal(await p.locator('.controls .go').isDisabled(), true);
    await p.locator('.lineup7[data-part=defenders] .line7 img.him7').nth(2).waitFor(); assert.equal(await p.locator('.side7').innerText(), 'Defenders');
    await p.locator('.stage[data-before=home] .xi7 li').nth(10).waitFor(); assert.equal(await p.locator('.xi7 li').count(), 11); assert.equal(await p.locator('.xi7 em').count(), 1); assert.equal(await p.locator('.xi7 img.him7').count(), 11); assert.equal(await p.locator('.subs7 li').count(), 7);
    await p.keyboard.press('Space'); await p.locator('.stage:not([data-before])').waitFor(); assert.equal(await p.getByLabel('Presentation').inputValue(), 'full');
    await p.getByRole('button', { name: '4×' }).click();
    await p.locator('aside').getByRole('button', { name: 'Tactics' }).click();
    // the world is a new one each time, and his club may be an attacking one already
    { const how = p.getByRole('group', { name: 'Mentality' }), most = how.getByRole('button', { name: 'Attacking' }); await ((await most.getAttribute('aria-pressed')) === 'true' ? how.getByRole('button', { name: 'Positive' }) : most).click(); }
    await p.getByRole('button', { name: 'Send to the team' }).click();
    await p.waitForSelector('.change');
    await p.locator('.controls .go').click();
    await p.waitForSelector('.pause h2:text("Timeout")');
    await p.locator('.pause .go').click();
    await p.locator('aside').getByRole('button', { name: 'Team', exact: true }).click();
    // the bench says what each man is, shows and has left
    const bench7 = p.locator('.men.live').nth(1).locator('button'); for (const row of await bench7.allInnerTexts()) assert.match(row, /^[A-Z]{2,3}\s[\s\S]*\d+/, row); assert.equal(await bench7.locator('.lvl').count(), await bench7.count());
    const on = await p.locator('.men.live').first().locator('button').nth(10).locator('.nm').innerText();
    await p.locator('.men.live').first().locator('button').nth(10).click();
    // his role comes first, replacing him is beside it
    const role = p.getByLabel('Role with the ball'); await role.waitFor(); const had = await role.inputValue(), other = (await role.locator('option').evaluateAll((l) => l.map((o) => (o as HTMLOptionElement).value))).find((v) => v !== had)!;
    await role.selectOption(other); await p.getByRole('button', { name: 'Send to the team' }).click(); await p.locator('.send').waitFor({ state: 'detached' }); await p.waitForFunction((v) => document.querySelector<HTMLSelectElement>('select[aria-label="Role with the ball"]')?.value === v, other);
    await p.getByRole('button', { name: 'Replace', exact: true }).click();
    await p.locator('.could .rt, .could .lvl').first().waitFor(); await p.locator('.could').first().click(); await p.getByRole('button', { name: 'Make the change' }).click(); await p.locator('.men.live').first().waitFor();
    await p.waitForFunction((name) => document.querySelectorAll('.men.live')[0]!.querySelectorAll('.nm')[10]!.textContent !== name, on);
    // a page that is loaded again in the middle of a match finds its way back
    await p.reload();
    await p.locator('.menu .cont').click();
    await p.waitForSelector('.stage canvas');
    await p.waitForSelector('.pause h2:text("Half-time")', { timeout: 100_000 });
    await p.locator('.pause .go').click();
    await p.getByRole('button', { name: 'Skip to the end' }).click();
    await p.getByRole('button', { name: 'Yes, to the end' }).click();
    await p.waitForSelector('.card8', { timeout: 60_000 }); await p.locator('.card8 .go').click(); await p.waitForSelector('.report');
    assert.match(await text(p, '.report .stack'), /Your changes[\s\S]*Timeout/);
    // the weekend may still have later kick-offs: it counts as played once they are in
    await p.waitForFunction(() => /atchday [12] of 29/.test(document.querySelector('header .sub')!.textContent!));

    await p.locator('header').getByRole('button', { name: 'Menu' }).click();
    await p.getByRole('button', { name: 'Load game' }).click();
    await p.locator('.saves button').click();
    await p.waitForSelector('.hero .man1');
    await quick(p, 2, 17);
    const half = [await table(p), await squad(p)];
    // stop the whole program and start it again
    await site.close();
    site = await serve(new Game(join(dir, 'saves')), pages, port, log);
    await p.goto(`http://localhost:${port}`);
    await p.locator('.menu .cont').click();
    await p.waitForSelector('.hero .man1');
    assert.deepEqual([await table(p), await squad(p)], half);
    await nav(p, 'Team', '.pitch .man'); await p.getByRole('button', { name: /^Plan A/ }).click();
    assert.match(await text(p, '.saved'), /Two up front/);
    await quick(p, 18, 29);
    await nav(p, 'Home', '.hero.over');
    assert.match(await text(p, '.hero.over'), /are the champions[\s\S]*You\s+\d+(st|nd|rd|th)[\s\S]*Prize money, 1 June[\s\S]*Best of the rest/);
    const end = [await table(p), await squad(p)];
    await p.reload();
    await p.locator('.menu .cont').click();
    await p.waitForSelector('.hero.over');
    assert.deepEqual([await table(p), await squad(p)], end);
    // the title group shows its matches since the cut, the lower group the whole season
    const played = await table(p).then(() => p.locator('.standings tbody tr:not(.group) td:nth-child(6)').allInnerTexts());
    assert.deepEqual(played, [...Array.from({ length: 8 }, () => '14'), ...Array.from({ length: 8 }, () => '29')]); assert.deepEqual(await p.locator('.standings tr.group').allInnerTexts(), ['Title group', 'Lower group']);
    // part of the summer from the calendar, then the rest. The new season is there, and stays after the game was closed.
    const sub = () => text(p, 'header .sub'), place = await text(p, '.standings tr.me td');
    await p.getByRole('button', { name: 'Calendar', exact: true }).click(); while (!(await p.locator('.season h3', { hasText: 'June 2027' }).count())) await p.getByRole('button', { name: 'Month after' }).click(); await p.getByRole('button', { name: 'Choose 10 June' }).click(); await p.getByRole('button', { name: 'Simulate to 10 June' }).click();
    // news of a man who may leave stops the days: then on from there
    const idle = () => p.waitForFunction(() => [...document.querySelectorAll('header button')].some((b) => b.textContent!.startsWith('Continue'))); await idle();
    for (let i = 0; i < 20 && !/10 Jun 2027/.test(await sub()); i++) { await site.room.game.run('continue', { to: '2027-06-10' }, 1); await p.reload(); await p.locator('.menu .cont').click(); await p.waitForSelector('.hero.over'); await idle(); }
    await p.waitForFunction(() => /10 Jun 2027/.test(document.querySelector('header .sub')!.textContent!) && !document.querySelector('header button[title^="Show all"]')); assert.match(await sub(), /Season over/);
    for (let i = 0; i < 20 && !/1 Jul 2027/.test(await sub()); i++) { await p.getByRole('button', { name: /^Continue/ }).click(); await p.waitForFunction(() => !document.querySelector('header .busy') && !document.querySelector('header button[title^="Show all"]')); await idle(); } await nav(p, 'Home', '.summer');
    assert.match(await text(p, '.summer'), new RegExp(`2027/28 is about to begin[\\s\\S]*You finished ${place}`)); assert.match(await sub(), /1 Jul 2027[\s\S]*Season 2027\/28, matchday 1 of 29/);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, 'summer.png'), fullPage: true });
    await site.close(); site = await serve(new Game(join(dir, 'saves')), pages, port, log); await p.goto(`http://localhost:${port}`); await p.locator('.menu .cont').click(); await p.waitForSelector('.summer');
    await p.getByRole('button', { name: 'Go to your club' }).click(); await p.waitForSelector('.hero .man1');
    if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, 'home.png') });
    await nav(p, 'Season', '.season'); await p.getByRole('button', { name: 'Past seasons' }).click(); await p.waitForSelector('.past'); assert.match(await text(p, '.past'), /2026\/27/); assert.equal(await p.locator('.standings tbody tr:not(.group)').count(), 16);
    if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, 'past.png') });
    await nav(p, 'Squad', '.players tbody tr.pick'); await p.locator('.players tbody tr.pick').first().click(); await p.locator('.panel').getByRole('button', { name: 'Seasons' }).click(); await p.waitForSelector('.career'); assert.match(await text(p, '.career'), /2026\/27/);
    if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, 'squad.png') });
    await matchday(p); await p.getByRole('button', { name: 'Quick result' }).click(); await p.waitForSelector('.report'); assert.match(await sub(), /Season 2027\/28, matchday [12] of 29/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
