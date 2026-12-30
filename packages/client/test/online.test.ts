/** Playing together, as three brothers would: three browsers, one league. `BL_SHOTS` keeps pictures of every step in a folder. */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Crew, Game } from '@bl/server';
import { chromium, type Page } from 'playwright-core';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';

const apps = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe'], browserPath = apps.find((p) => p && existsSync(p));

const skip = browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.';
test('three browsers: host, join by code and PIN, pick clubs, play three matchdays, leave and come back', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 120_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-online-')), pages = join(dir, 'dist'), errors: string[] = [];
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  const site = await serve(Object.assign(new Game(join(dir, 'saves'), new Crew(3)), { summer: false }), pages, 0, { log: (_, m, d) => { errors.push(`server: ${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  site.room.dressing = false;
  const screen = async (width = 1280, height = 720) => { const c = await browser.newContext({ viewport: { width, height } }), p = await c.newPage(); p.setDefaultTimeout(15_000); p.on('pageerror', (e) => errors.push(`page: ${e.message}`)); return p; };
  const shot = async (p: Page, name: string) => { if (process.env.BL_SHOTS) { await p.waitForTimeout(350); await p.screenshot({ path: join(process.env.BL_SHOTS, `${name}.png`) }); } };
  const button = (p: Page, name: string | RegExp) => p.getByRole('button', { name }), bar = (p: Page) => p.locator('header .sub').innerText();
  site.room.game.walk = 0;
  // what comes after the final whistle, each on his own screen
  const seen = async (p: Page) => { for (let i = 0; i < 300 && !(await p.locator('.final').count()); i++) { await p.getByRole('button', { name: 'Skip to the result' }).or(p.locator('.card8 .go')).first().click({ timeout: 200 }).catch(() => undefined); await p.waitForTimeout(50); } await p.waitForSelector('.final'); };
  try {
    const dan = await screen(), sam = await screen(), leo = await screen(1440, 900);
    // the same world every time: in another one two of them might meet on the first day, and then timeouts are not possible yet
    await dan.addInitScript(() => { let n = 12; Math.random = () => { n = (n * 48271) % 2147483647; return n / 2147483647; }; });
    await dan.goto(`http://localhost:${site.port}`); await button(dan, 'Online').click(); await shot(dan, '1-online');
    await button(dan, /New league/).click(); await dan.getByPlaceholder('Manager').fill('Dan'); await dan.getByPlaceholder('0000').fill('1111'); await shot(dan, '2-new');
    // a lobby opened by mistake can be given up
    await button(dan, 'Open the lobby').click(); await button(dan, 'Stop hosting…').click(); await button(dan, 'Stop hosting').click();
    await button(dan, /New league/).click(); await dan.getByPlaceholder('Manager').fill('Dan'); await dan.getByPlaceholder('0000').fill('1111'); await button(dan, 'Open the lobby').click(); await dan.locator('.door .code').waitFor();
    const code = await dan.locator('.door .code').innerText(), address = await dan.locator('.door b').first().innerText();
    assert.equal(await button(dan, 'Start the league').isDisabled(), true); assert.equal(await button(dan, 'New game').isDisabled(), true);

    await sam.goto(address); await sam.getByPlaceholder('ABCDE').fill('AAAAA'); await button(sam, 'Come in').click(); await sam.getByRole('alert').waitFor(); await shot(sam, '3-code');
    await sam.getByPlaceholder('ABCDE').fill(code.toLowerCase()); await button(sam, 'Come in').click(); await button(sam, /new here/).or(sam.getByPlaceholder('Manager')).first().waitFor();
    await sam.getByPlaceholder('Manager').fill('Sam'); await sam.getByPlaceholder('0000').fill('2222'); await sam.locator('.pickclub button').nth(3).click(); await shot(sam, '4-join'); await button(sam, /^Join with/).click();
    await dan.locator('.people li', { hasText: 'Sam' }).waitFor();
    // Leo has a bigger screen
    await leo.goto(address); await leo.getByPlaceholder('ABCDE').fill(code); await button(leo, 'Come in').click(); await button(leo, /new here/).click();
    await leo.getByPlaceholder('Manager').fill('Leo'); await leo.getByPlaceholder('0000').fill('3333'); await shot(leo, '5-third'); await button(leo, /^Join with/).click(); await leo.locator('.people').waitFor(); await shot(leo, '6-third-lobby');
    await dan.locator('.people li').nth(2).waitFor(); await shot(dan, '7-lobby');

    await button(dan, 'Start the league').click();
    for (const [p, name] of [[dan, 'Dan'], [sam, 'Sam'], [leo, 'Leo']] as const) {
      if (p === dan) await button(dan, 'Go to your club').click();
      await p.waitForSelector('header .sub'); assert.ok((await bar(p)).startsWith(`${name}.`));
    }
    // nobody can start alone: the matchday waits for whoever is present
    assert.equal(await button(sam, /Play|Start now|One more/).count(), 0, 'only the host has the controls'); assert.equal(await button(dan, /Play match|Quick result/).count(), 0); await shot(sam, '8-club');
    const ready = (p: Page) => p.getByRole('button', { name: 'Ready', exact: true }).click(), state = (p: Page, name: string, is: string) => p.locator('.muster li', { hasText: name }).getByText(is, { exact: true }).waitFor(),
      // everybody who is there has to agree to the end
      end = async (asker: Page, others: Page[]) => { await button(asker, 'Skip to the end').click(); await button(asker, 'Yes, to the end').click(); for (const p of others) await p.locator('.vote').getByRole('button', { name: 'Yes' }).click(); }, at = async (n: number) => { for (const p of [dan, sam, leo]) { await p.waitForSelector('.final'); await p.waitForFunction((m) => document.querySelector('header .sub')?.textContent?.includes(`matchday ${m} of`), n); } },
      // the weekend in kick-off order: whoever plays sees his match, the others stay where they are. `first` is done in the first match.
      weekend = async (here: Page[], n: number, first?: (p: Page, others: Page[]) => Promise<void>) => {
        const done = new Set<Page>();
        while (done.size < here.length) {
          const now = async () => { const list: Page[] = []; for (const p of here) if (!done.has(p) && (await p.locator('.match .brothers').count()) && !(await p.locator('.final').count())) list.push(p); return list; };
          if (!(await now()).length) { await dan.waitForTimeout(150); continue; }
          // two who meet share a match, and their screens do not open in the same instant
          await dan.waitForTimeout(600); const playing = await now(); if (!playing.length) continue;
          for (const p of here) if (!playing.includes(p) && !done.has(p)) assert.equal(await p.locator('.match').count(), 0, 'a brother who is not playing stays where he is');
          if (first) { await first(playing[0]!, playing.slice(1)); first = undefined; }
          await end(playing[0]!, playing.slice(1)); for (const p of playing) { await seen(p); done.add(p); }
        }
        await at(n);
      };
    await ready(sam); await state(dan, 'Sam', 'Ready'); await dan.locator('.clock').waitFor(); assert.match(await dan.locator('.clock').innerText(), /^[23]:\d\d$/);
    await button(dan, 'One more minute').click(); await sam.getByText('Dan added a minute').waitFor(); await shot(dan, '12-ready-host'); await shot(sam, '13-ready-guest'); await shot(leo, '14-ready-third');
    await ready(leo); assert.equal(await dan.locator('.final').count(), 0);
    // before that, a mark in the calendar: a match between two other clubs at a time when he does not play himself
    await leo.locator('nav').getByRole('button', { name: 'Season' }).click(); await button(leo, 'Calendar').click(); await leo.locator('.month .day:not(.past) button', { hasText: /match/ }).first().click();
    await leo.locator('.daymatches li').first().waitFor(); await leo.locator('.daymatches li button.bt:enabled').first().click(); await button(leo, 'Watching').waitFor(); await leo.locator('.month .watchm').waitFor(); await shot(leo, '40-marked'); await button(leo, 'Watching').click(); await leo.locator('.month .watchm').waitFor({ state: 'detached' });
    await ready(dan);
    // the weekend: each plays at his own kick-off. In his match he can call a timeout, and a page that is loaded again finds its match.
    await weekend([dan, sam, leo], 2, async (p, others) => { await p.waitForTimeout(1500); await shot(p, '20-live');
      // whoever does not play sees what is on, goes to the stands, and back to his own work
      const idle = [dan, sam, leo].find((q) => q !== p && !others.includes(q))!; await idle.locator('.playing li').first().waitFor(); await shot(idle, '41-bar'); await idle.locator('.playing').getByRole('button', { name: 'Watch' }).first().click(); await idle.waitForSelector('.match .stage canvas'); await idle.getByText('You are watching from the stands').waitFor(); assert.equal(await button(idle, /^Timeout|Skip to the end|^4×/).count(), 0); await idle.waitForTimeout(800); await shot(idle, '42-stands');
      await button(idle, 'Stop watching').click(); await idle.locator('.playing').waitFor(); assert.equal(await idle.locator('.match').count(), 0);
      await button(p, /^Timeout/).click(); for (const o of others) await o.getByText('has a timeout').waitFor(); await p.locator('.pause').waitFor(); await button(p, /Play on/).click(); await p.locator('.pause').waitFor({ state: 'detached' }); if (p !== dan) { await p.reload(); await p.waitForSelector('.match .stage canvas'); } });
    await shot(sam, '15-report');
    // Ready means with the team on the screen: the change is saved first
    await button(sam, 'Team').click(); const form = sam.getByLabel('Base', { exact: true }).and(sam.locator('select')); await form.waitFor(); await form.selectOption((await form.inputValue()) === '4-4-2' ? '4-3-3' : '4-4-2'); await button(sam, 'Use this team and get ready').waitFor(); await shot(sam, '16-team'); await ready(sam); await state(dan, 'Sam', 'Ready'); await button(sam, 'Use this team and get ready').waitFor({ state: 'detached' });
    // Leo goes away: he is not waited for, and comes back later
    await button(leo, 'I’m away').click(); await state(dan, 'Leo', 'Away'); await shot(dan, '17-away'); await ready(dan); await weekend([dan, sam], 3); assert.equal(await leo.locator('.match').count(), 0, 'his screen stays where it is'); await leo.waitForFunction(() => document.querySelector('header .sub')?.textContent?.includes('matchday 3 of')); await button(leo, 'I’m back').click(); await state(dan, 'Leo', 'Choosing');
    // a closed page is waited for, and the host may start without him
    await leo.goto('about:blank'); await state(dan, 'Leo', 'Reconnecting'); await shot(dan, '18-lost'); await leo.goto(address); await state(dan, 'Leo', 'Choosing'); await leo.waitForSelector('header .sub');
    await dan.getByLabel('Time to get ready').selectOption('0'); await button(dan, 'Start now').click(); await weekend([dan, sam, leo], 4, async (p) => { await button(p, 'I’m away').click(); await button(p, 'Back to the match').click(); await p.waitForSelector('.match .stage canvas'); });
    await button(sam, 'Lobby').click(); await sam.locator('.people').waitFor(); await shot(sam, '9-lobby-later');
    // the same browser is known again. Another one asks for the PIN.
    await sam.reload(); await sam.waitForSelector('header .sub'); assert.ok((await bar(sam)).startsWith('Sam.'));
    const other = await screen(); await other.goto(address); await other.getByPlaceholder('ABCDE').fill(code); await button(other, 'Come in').click(); await button(other, /Sam/).click(); await other.getByPlaceholder('0000').fill('2222'); await button(other, 'Sign in').click(); await other.waitForSelector('header .sub'); assert.ok((await bar(other)).startsWith('Sam.'));
    // the host stops, and opens the league again another evening
    await button(dan, 'Lobby').click(); await button(dan, 'Stop hosting…').click(); await shot(dan, '10-stop'); await button(dan, 'Stop hosting').click(); for (const p of [dan, sam, leo]) await p.getByText('That was the evening').waitFor(); await shot(leo, '37-evening'); await button(sam, 'Close').click(); await sam.getByText('is not answering').waitFor(); await button(dan, 'Close').click(); await button(dan, 'Online').click(); await button(dan, /Dan, Sam, Leo/).waitFor(); await shot(dan, '11-again');
    assert.equal(await button(dan, 'Continue').count(), 0, 'leagues to play together stay out of the single-player list');
    await button(dan, /Dan, Sam, Leo/).click(); await dan.locator('.door .code').waitFor(); await button(dan, 'Go to your club').click(); assert.ok((await bar(dan)).includes('matchday 4 of'));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
test('brother against brother: one match on two screens, each in charge of his own team', { skip, timeout: 180_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-duel-')), pages = join(dir, 'dist'), errors: string[] = [];
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  const site = await serve(Object.assign(new Game(join(dir, 'saves'), new Crew(3)), { summer: false }), pages, 0, { log: (_, m, d) => { errors.push(`server: ${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  site.room.dressing = false;
  const screen = async () => { const p = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); p.setDefaultTimeout(15_000); p.on('pageerror', (e) => errors.push(`page: ${e.message}`)); return p; }, button = (p: Page, name: string | RegExp) => p.getByRole('button', { name });
  const shot = async (p: Page, name: string) => { if (process.env.BL_SHOTS) { await p.waitForTimeout(350); await p.screenshot({ path: join(process.env.BL_SHOTS, `${name}.png`) }); } };
  try {
    const dan = await screen(), sam = await screen(); for (const p of [dan, sam]) await p.addInitScript(() => localStorage.setItem('bl-presentation-together', 'full')); await dan.goto(`http://localhost:${site.port}`); await button(dan, 'Online').waitFor();
    // in this world the clubs 10, 12 and 7 are on offer, and 10 and 12 meet on the first day, after 7 has played
    const link = [...site.room.links][0]!, { lobby } = await site.room.run(link, 'host.new', { title: 'Duel', seed: 'seven 5', name: 'Dan', g: 'm', face: 1, pin: '1111', club: 10 }); await site.room.run(link, 'host.keep', { name: 'Sam', club: 6 }); await site.room.run(link, 'host.keep', { name: 'Leo', club: 11 }); await site.room.run(link, 'host.start', undefined);
    await dan.reload(); await button(dan, 'Go to your club').click();
    await sam.goto(lobby!.addresses![0]!); await sam.getByPlaceholder('ABCDE').fill(lobby!.code!); await button(sam, 'Come in').click(); await button(sam, /Sam/).click(); await sam.getByPlaceholder('0000').fill('2222'); await button(sam, /Sign in|PIN/).first().click(); await sam.waitForSelector('.muster');
    for (const p of [sam, dan]) await p.getByRole('button', { name: 'Ready', exact: true }).click();
    for (const p of [dan, sam]) { await p.waitForSelector('.match .brothers', { timeout: 60_000 }); await p.getByText('plays against you').waitFor(); } // the walk-out ends when both have seen enough
    const skip = 'Skip to the kick-off', team = button(dan, 'Make the change'); await button(dan, skip).click(); await dan.getByText('Waiting for Sam').first().waitFor(); assert.equal(await team.count(), 0); assert.ok(await dan.locator('.stage[data-before]').count()); await button(sam, skip).click(); for (const p of [dan, sam]) await p.locator('.stage:not([data-before])').waitFor();
    assert.equal(await dan.locator('.score').first().innerText(), await sam.locator('.score').first().innerText());
    // both change their team at the same time. Each hears only of his own change.
    for (const [p, form] of [[dan, '3-5-2'], [sam, '4-3-3']] as const) { await button(p, 'Shape').click(); await p.locator('aside select').first().selectOption(form); await button(p, 'Send to the team').click(); await p.locator('.change', { hasText: 'Shape' }).waitFor(); }
    await shot(dan, '25-duel-home'); await shot(sam, '26-duel-away'); assert.equal((await sam.locator('.change').innerText()).includes('3-5-2'), false);
    await button(sam, /^Timeout/).click(); await dan.getByText('Sam has a timeout').waitFor(); assert.match(await button(dan, /^Timeout/).innerText(), /2 left/); await button(sam, /Play on/).click();
    // Dan looks at another match from the stands, if there is one at this hour, and comes back to his own
    await button(dan, 'Scores').click(); const watch = dan.locator('.round').getByRole('button', { name: 'Watch' }); await dan.locator('.round').first().waitFor();
    if (await watch.count()) { await watch.first().click(); await dan.getByText('Your own match goes on').waitFor(); await dan.waitForTimeout(600); await shot(dan, '27-stands'); await button(dan, 'Back to your match').click(); await dan.getByText('plays against you').waitFor(); }
    await button(dan, 'Skip to the end').click(); await button(dan, 'Yes, to the end').click(); await sam.locator('.vote').getByRole('button', { name: 'Yes' }).click(); 
    // each sees the ending on his own screen and leaves it when he likes
    for (const p of [dan, sam]) { await button(p, 'Skip to the result').or(p.locator('.card8')).first().waitFor(); } await button(dan, 'Skip to the result').click(); await dan.locator('.card8 .go').click(); await dan.waitForSelector('.final'); assert.equal(await sam.locator('.final').count(), 0, 'his own ending goes on'); await sam.locator('.card8').waitFor(); await shot(sam, '28-full-time'); await sam.locator('.card8 .go').click(); await sam.waitForSelector('.final');
    assert.equal(await dan.locator('.final').innerText(), await sam.locator('.final').innerText()); assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
test('the teams come out on three screens: all of it by itself, Short if he likes, a page loaded again, somebody in the stands, and nobody waits for who went away', { skip, timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-out-')), pages = join(dir, 'dist'), errors: string[] = [];
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  const site = await serve(Object.assign(new Game(join(dir, 'saves'), new Crew(3)), { summer: false }), pages, 0, { log: (_, m, d) => { errors.push(`server: ${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  site.room.dressing = false;
  const screen = async () => { const p = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); p.setDefaultTimeout(20_000); p.on('pageerror', (e) => errors.push(`page: ${e.message}`)); return p; }, button = (p: Page, name: string | RegExp) => p.getByRole('button', { name });
  const shot = async (p: Page, name: string) => { if (process.env.BL_SHOTS) await p.screenshot({ path: join(process.env.BL_SHOTS, `${name}.png`) }); };
  try {
    // slow enough for a busy computer: the walk-out lasts four times as long, and is ended by the brothers
    site.room.game.walk = 156;
    const dan = await screen(), sam = await screen(), leo = await screen(); await leo.addInitScript(() => localStorage.setItem('bl-presentation-together', 'full')); await dan.goto(`http://localhost:${site.port}`); await button(dan, 'Online').waitFor();
    const link = [...site.room.links][0]!, { lobby } = await site.room.run(link, 'host.new', { title: 'Out', seed: 'seven 5', name: 'Dan', g: 'm', face: 1, pin: '1111', club: 10 }); await site.room.run(link, 'host.keep', { name: 'Sam', club: 6 }); await site.room.run(link, 'host.keep', { name: 'Leo', club: 11 }); await site.room.run(link, 'host.start', undefined);
    await dan.reload(); await button(dan, 'Go to your club').click();
    for (const [p, name] of [[sam, 'Sam'], [leo, 'Leo']] as const) { await p.goto(lobby!.addresses![0]!); await p.getByPlaceholder('ABCDE').fill(lobby!.code!); await button(p, 'Come in').click(); await button(p, new RegExp(name)).click(); await p.getByPlaceholder('0000').fill('2222'); await button(p, /Sign in|PIN/).first().click(); await p.waitForSelector('.muster'); }
    for (const p of [sam, leo, dan]) await p.getByRole('button', { name: 'Ready', exact: true }).click();
    // in this world Leo's match comes first. The others are at their work, and see that it has not begun.
    await leo.waitForSelector('.stage[data-before]', { timeout: 60_000 }); await dan.locator('.playing').getByText('Not started').first().waitFor(); assert.equal(await dan.locator('.match').count(), 0); await shot(dan, '59-bar');
    await button(leo, 'Skip to the kick-off').first().click(); await leo.locator('.stage:not([data-before])').waitFor(); await button(leo, 'Skip to the end').click(); await button(leo, 'Yes, to the end').click();
    for (const p of [dan, sam]) await p.waitForSelector('.stage[data-before]', { timeout: 60_000 });
    // together it is all of it until he chooses, and what he chose for himself alone is something else
    assert.equal(await sam.getByLabel('Presentation').inputValue(), 'full'); await dan.getByLabel('Presentation').selectOption('short');
    assert.deepEqual(await dan.evaluate(() => [localStorage.getItem('bl-presentation'), localStorage.getItem('bl-presentation-together')]), [null, 'short']);
    // Dan has seen his line-ups and waits. Sam sees the whole of it.
    await dan.getByText('Waiting for Sam').first().waitFor(); await shot(dan, '60-waits'); await shot(sam, '61-full');
    // Leo has seen the end of his own match, and goes to the stands
    for (let i = 0; i < 200 && !(await leo.locator('.final').count()); i++) { await button(leo, 'Skip to the result').or(leo.locator('.card8 .go')).first().click({ timeout: 200 }).catch(() => undefined); await leo.waitForTimeout(100); }
    await leo.locator('.playing').getByText('Not started').first().waitFor(); await shot(leo, '62-bar'); await leo.locator('.playing').getByRole('button', { name: 'Watch' }).first().click(); await leo.locator('.stage[data-before]').waitFor(); assert.equal(await button(leo, 'Skip to the kick-off').count(), 0); await shot(leo, '63-stands');
    // Sam's page is loaded again: he comes back at the same moment, not at the beginning
    await sam.reload(); await sam.waitForSelector('.stage[data-before=home], .stage[data-before=away], .stage[data-before=shake], .stage[data-before=places]'); await dan.getByText('Waiting for Sam').first().waitFor(); assert.ok(await dan.locator('.stage[data-before]').count(), 'and the match has not begun without him'); await shot(sam, '64-back');
    // he goes away instead: nobody waits for him
    await button(sam, 'I’m away').evaluate((b: HTMLElement) => b.click()); await dan.locator('.stage:not([data-before])').waitFor(); await leo.locator('.stage:not([data-before])').waitFor(); await shot(dan, '65-play');
    assert.equal(await dan.locator('.score').first().innerText(), await leo.locator('.score').first().innerText()); assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
