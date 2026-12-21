/** The end of an evening in real browsers: recap, handing the league to a brother's computer as a file, and catching up. */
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

const browserPath = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
test('recap, hand over, open the file on another computer, and catch up', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 90_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-evening-')), pages = join(dir, 'dist'), errors: string[] = [], crew = new Crew(3);
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  const computer = async (name: string) => { const site = await serve(new Game(join(dir, name), crew), pages, 0, { log: (_, m, d) => { errors.push(`server: ${m} ${JSON.stringify(d)}`); } }, () => ['127.0.0.1']); site.room.live = false; return site; };
  const a = await computer('dan'), b = await computer('sam'), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  const screen = async (size = { width: 1280, height: 800 }) => { const p = await (await browser.newContext({ viewport: size, acceptDownloads: true })).newPage(); p.setDefaultTimeout(15_000); p.on('pageerror', (e) => errors.push(`page: ${e.message}`)); return p; }, button = (p: Page, name: string | RegExp) => p.getByRole('button', { name });
  const shot = async (p: Page, name: string) => { if (process.env.BL_SHOTS) { await p.waitForTimeout(350); await p.screenshot({ path: join(process.env.BL_SHOTS, `${name}.png`), fullPage: true }); } };
  try {
    const dan = await screen(), sam = await screen(); await dan.goto(`http://localhost:${a.port}`); await button(dan, 'Online').waitFor();
    const link = [...a.room.links][0]!, run = a.room.run.bind(a.room, link) as (c: string, x?: unknown) => Promise<never>, { lobby } = (await a.room.run(link, 'host.new', { title: 'Duel', seed: 'seven', name: 'Dan', g: 'm', face: 1, pin: '1111', club: 10 }));
    await run('host.keep', { name: 'Sam', club: 9 }); await run('host.keep', { name: 'Leo', club: 15 }); await run('host.start'); for (let i = 0; i < 3; i++) await run('host.go');
    // Sam has never been there: he first sees what he missed
    await sam.goto(lobby!.addresses![0]!); await sam.getByPlaceholder('ABCDE').fill(lobby!.code!); await button(sam, 'Come in').click(); await button(sam, /Sam/).click(); await sam.getByPlaceholder('0000').fill('2222'); await button(sam, 'Sign in').click();
    await sam.getByText('While you were away').waitFor(); assert.equal(await sam.locator('.went').first().locator('li').count(), 3); await shot(sam, '30-catchup'); await button(sam, 'Go to your club').click(); await sam.getByText('Matchday 4', { exact: true }).waitFor(); assert.equal(await sam.getByText('While you were away').count(), 0);
    // Dan hands the league to Sam. Both see the evening.
    await dan.reload(); assert.equal(await dan.getByText('Reconnecting').count(), 0); await button(dan, 'Hand over…').click(); await button(dan, 'Sam').click(); await shot(dan, '31-hand'); await button(dan, 'Hand it to Sam').click();
    for (const p of [dan, sam]) { await p.getByText('That was the evening').waitFor(); await p.getByText('Sam hosts from now on').waitFor(); } await sam.getByText('Your PIN stays the same').waitFor(); await shot(sam, '32-recap-phone');
    const [got] = await Promise.all([dan.waitForEvent('download'), dan.getByRole('link', { name: 'Save the file for Sam' }).click()]), file = join(dir, got.suggestedFilename()); await got.saveAs(file); assert.match(file, /-for-sam\.league$/); await shot(dan, '33-recap');
    // his own copy is only to look at
    await button(dan, 'Close').click(); await button(dan, 'Online').click(); await button(dan, 'Take it back…').click(); await shot(dan, '34-handed'); await button(dan, 'Look').click(); await dan.getByText('Sam hosts this league now').waitFor(); assert.equal(await button(dan, /Play match|Quick result/).count(), 0); await shot(dan, '35-look');
    // Sam's computer
    const his = await screen(); await his.goto(`http://localhost:${b.port}`); await button(his, 'Online').click(); await his.locator('input[type=file]').setInputFiles({ name: 'x.league', mimeType: 'application/octet-stream', buffer: Buffer.from('not a league at all') }); await his.getByText('That is not a league file').waitFor();
    await his.locator('input[type=file]').setInputFiles(file); await button(his, /Duel/).click(); await button(his, 'Go to your club').waitFor(); await his.getByText('Sam (you)').waitFor(); await shot(his, '36-new-host'); await button(his, 'Go to your club').click(); await his.getByText('Matchday 4', { exact: true }).waitFor();
    // Dan joins Sam from a browser. One that has played on a newer copy refuses this one.
    const l2 = [...b.room.links].find((l) => l.local)!, place = await b.room.run(l2, 'hello', {}), guest = await screen(); await guest.goto(place.lobby!.addresses![0]!); const enter = async () => { await guest.getByPlaceholder('ABCDE').fill(place.lobby!.code!); await button(guest, 'Come in').click(); }; await enter(); await button(guest, /Dan/).waitFor();
    await guest.evaluate(([id, n]) => { localStorage.setItem('brothers-league-copies', JSON.stringify({ [id as string]: n })); }, [place.lobby!.league!.id, 9] as const); await guest.reload(); await enter(); await guest.getByText('This copy is too old').waitFor();
    await guest.evaluate(() => { localStorage.clear(); }); await guest.reload(); await enter(); await button(guest, /Dan/).click(); await guest.getByPlaceholder('0000').fill('1111'); await button(guest, 'Sign in').click(); await guest.getByText('Matchday 4', { exact: true }).waitFor(); assert.match(await guest.locator('header').innerText(), /Dan/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await a.close(); await b.close(); rmSync(dir, { recursive: true, force: true }); }
});
