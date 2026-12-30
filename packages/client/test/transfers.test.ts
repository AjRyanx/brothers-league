/** The Transfers screen in a real browser: search every player, look at one, and your own contracts */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Crew, Game } from '@bl/server';
import type { DealForm } from '@bl/server/protocol';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { serve } from '../../server/src/http.ts';
import { WORLD_MARKET } from '@bl/engine';

/** everybody in the two divisions, at the Giants and without a club, and the men abroad */
const ALL = 980 + Object.values(WORLD_MARKET.men).reduce((a, n) => a + n, 0);

const browserPath = [process.env.BL_BROWSER, '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && existsSync(p));
test('a manager searches all players, sees what one costs, and reads his contracts', { skip: browserPath ? false : 'no Brave, Chrome or Edge found. Set BL_BROWSER to its path.', timeout: 240_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bl-transfers-')), pages = join(dir, 'dist'), errors: string[] = [], g = new Game(join(dir, 'saves'), new Crew(1));
  await build({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', build: { outDir: pages } });
  g.create('Look', 'sc', [{ name: 'Leo', g: 'm', face: 1, club: 10 }]); const all = await g.run('market', undefined, 1), books = await g.run('money', undefined, 1); await g.run('close', undefined, 1);
  const site = await serve(g, pages, 0, { log: (_: string, m: string) => { errors.push(m); } }), browser = await chromium.launch({ executablePath: browserPath!, headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(15_000); p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`http://localhost:${site.port}`); await p.getByRole('button', { name: /^Continue/ }).first().click(); await p.waitForSelector('nav[aria-label=Screens]');
    // the owner's message leads there
    await p.getByRole('button', { name: 'Looking back' }).first().click(); await p.locator('.drawer .msg', { hasText: 'Your budgets' }).click(); await p.waitForSelector('.market .pick');
    await p.getByRole('button', { name: 'All players', exact: true }).click();
    const found = () => p.locator('.found span').first().innerText(), filter = (i: number, v: string) => p.locator('.find select').nth(i && i + 2).selectOption(v), rows = p.locator('.market .pick'), fits = async (n: number) => { await p.waitForFunction((t) => document.querySelector('.found span')!.textContent === t, `${n} ${n === 1 ? 'player' : 'players'}`); };
    assert.equal(all.length, ALL); assert.equal(await found(), `${all.filter((q) => q.price <= 20e6).length} players`, 'at first only men he can pay'); assert.equal(await rows.count(), 60); assert.match(await p.locator('.purse').innerText(), /20m/);
    await filter(0, 'ST'); await filter(2, '23'); await filter(4, '10000000'); const want = all.filter((q) => (q.position === 'ST' || q.others.includes('ST')) && q.age <= 23 && q.price <= 10e6); await fits(want.length);
    await p.getByRole('button', { name: 'Verdict', exact: true }).click(); await p.waitForFunction(() => { const v = [...document.querySelectorAll('.market .pick .word')].map((w) => Number(w.getAttribute('data-v'))); return v.length > 1 && v.every((n, i) => !i || n >= v[i - 1]!); }); assert.ok((await p.locator('.market .pick .lvl').allInnerTexts()).every((t) => !/\d/.test(t)), 'bars, never a number');
    await rows.first().locator('.name').click(); await p.waitForSelector('.panel .cost'); assert.match(await p.locator('.panel .cost').innerText(), /His club asks[\s\S]*Wants a month[\s\S]*Contract until/); assert.doesNotMatch(await p.locator('.panel').innerText(), /Earns/);
    // the playstyle stands between the position and the division
    await p.getByRole('button', { name: 'Clear the search' }).click(); await p.locator('.find select').nth(1).selectOption('crosser'); await fits(all.filter((q) => q.style === 'crosser').length); assert.equal(await rows.first().locator('.tag', { hasText: 'Crosser' }).count(), 1);
    await p.getByRole('button', { name: 'Clear the search' }).click(); await fits(ALL); const name = all[500]!.name; await p.locator('.find input').fill(name.toUpperCase()); await fits(all.filter((q) => q.name === name).length);
    await p.getByRole('button', { name: 'My contracts' }).click(); await p.waitForFunction((n) => document.querySelectorAll('.market .pick').length === n, books.men.length); assert.equal(await p.locator('.market td .down').count(), books.men.filter((q) => q.last).length);
    await rows.first().locator('.name').click(); await p.waitForSelector('.panel .cost'); assert.match(await p.locator('.panel .cost').innerText(), /Earns a month/);
    // time stops for the scouts' names. One gets a bad offer, another what his club asks, and next morning both answers are there.
    const today = (d: string) => p.waitForFunction((t) => document.querySelector('header .today')!.textContent!.includes(t) && !document.querySelector<HTMLButtonElement>('header .ready')!.disabled, d), on = p.locator('header .ready'), gone = () => p.waitForSelector('.offer', { state: 'detached' });
    // somebody may ask about one of his men on the way
    while (!(await p.locator('header .today').innerText()).includes('6 Jul 2026')) { const was = await p.locator('header .today').innerText(); await on.click(); await p.waitForFunction((t) => (document.querySelector<HTMLElement>('header .today')!.innerText !== t || !!document.querySelector('.visit')) && !document.querySelector<HTMLButtonElement>('header .ready')!.disabled, was); } await p.locator('.asks', { hasText: 'Three names for you' }).waitFor(); await p.locator('nav[aria-label=Screens] button', { hasText: 'Transfers' }).click(); await p.getByRole('button', { name: /^My deals/ }).click(); await p.getByRole('button', { name: 'Open Recruitment' }).waitFor();
    const bid = async (k: number) => { await p.getByRole('button', { name: 'Recruitment', exact: true }).click(); await p.locator('.five button.name').nth(k).click(); await p.getByRole('button', { name: 'Make an offer' }).click(); };
    await bid(1); await p.waitForSelector('.offer form'); const fee = p.locator('.offer .line1 input').first(); await fee.fill('abc'); assert.equal(await p.getByRole('button', { name: 'Send the offer' }).isDisabled(), true); await fee.fill('900m'); assert.match(await p.locator('.offer [role=alert]').innerText(), /more than you have/); await fee.fill('1k'); await p.locator('.offer .line1 input').nth(1).fill('1k'); await p.getByRole('button', { name: 'Send the offer' }).click(); await gone();
    await bid(0); await p.waitForSelector('.offer form'); const him = (await p.locator('.offer h2').innerText()).replace('Offer for ', ''); await p.getByRole('button', { name: 'Send the offer' }).click(); await gone(); await p.getByRole('button', { name: /^My deals/ }).click(); await p.waitForFunction(() => document.querySelectorAll('.deals .pick').length === 2); assert.match(await on.innerText(), /tomorrow’s answers|waiting/); assert.match(await p.locator('.purse').innerText(), /offered/);
    // somebody else may have a question first
    for (let i = 0; i < 6 && !(await p.locator('header .today').innerText()).includes('7 Jul 2026'); i++) { await on.click(); await p.waitForTimeout(700); } await today('7 Jul 2026'); await p.locator('nav[aria-label=Screens] button', { hasText: 'Transfers' }).click(); await p.getByRole('button', { name: /^My deals/ }).click(); await p.locator('.deals:has(.pick)', { hasText: 'Joined' }).waitFor(); assert.match(await p.locator('.deals:has(.pick)').innerText(), /far too little/); await p.getByRole('button', { name: 'My contracts' }).click(); await p.locator('.market .pick', { hasText: him }).waitFor(); assert.equal(await rows.count(), 26);
    // a man without a club, from the search
    await p.getByRole('button', { name: 'All players', exact: true }).click(); await p.getByRole('button', { name: 'Clear the search' }).click(); await filter(1, '3'); await p.waitForFunction(() => { const n = parseInt(document.querySelector('.found span')!.textContent!); return n >= 25 && n < 45; }); await rows.first().locator('.name').click(); await p.waitForFunction(() => /Fee\s*None/.test(document.querySelector('.panel .cost')?.textContent?.replace('Fee', 'Fee ') ?? '')); await p.getByRole('button', { name: 'Make an offer' }).click(); await p.waitForSelector('.offer .judge'); await p.keyboard.press('Escape'); await gone();
    // a man from abroad has a price, and the list says where he plays
    await p.getByRole('button', { name: 'Clear the search' }).click(); await filter(1, '6'); await p.waitForFunction((all) => { const n = parseInt(document.querySelector('.found span')!.textContent!); return n >= all - 20 && n <= all; }, ALL - 980); await rows.first().locator('.away', { hasText: 'abroad' }).waitFor(); await rows.first().locator('.name').click(); await p.locator('.panel .cost', { hasText: 'His club asks' }).waitFor(); await p.locator('.panel', { hasText: 'Plays in' }).waitFor();
    await p.getByRole('button', { name: 'Make an offer' }).click(); await p.waitForSelector('.offer .judge'); assert.equal(await p.locator('.offer .line1 input').count(), 2, 'a fee and a wage'); assert.match(await p.locator('.offer').innerText(), /His club in [A-Zt]/); await p.keyboard.press('Escape'); await gone();
    // one of his own signs again, and another goes on the list
    await p.getByRole('button', { name: 'My contracts' }).click(); await rows.first().locator('.name').click(); await p.getByRole('button', { name: 'Contract and sale' }).click(); await p.waitForSelector('.keep form'); await p.getByRole('button', { name: 'Agree to what he asks' }).click(); await gone(); await p.locator('.toast', { hasText: 'stays until June' }).waitFor();
    await rows.filter({ hasNotText: him }).nth(8).locator('.name').click(); await p.getByRole('button', { name: 'Contract and sale' }).click(); await p.getByRole('button', { name: 'Put on the transfer list' }).click(); await p.getByRole('button', { name: 'Take off the list' }).waitFor(); await p.keyboard.press('Escape'); await gone(); await p.locator('.players .tag', { hasText: 'On the list' }).waitFor();
    // one more goes on the loan list, somebody is borrowed, and one of his own goes in exchange
    await rows.filter({ hasNotText: him }).nth(10).locator('.name').click(); await p.getByRole('button', { name: 'Contract and sale' }).click(); await p.getByRole('button', { name: 'Put on the loan list' }).click(); await p.getByRole('button', { name: 'Take off the loan list' }).waitFor(); await p.keyboard.press('Escape'); await gone();
    const forms: DealForm[] = []; for (const q of (await g.run('market', undefined, 1)).filter((x) => x.lends && x.club !== 10 && x.price > 1e6 && x.price < 6e6)) { const d = await g.run('deal', { player: q.id }, 1); if (d.comes && !d.closed && d.loan && !d.loan.closed && d.loan.terms[2]!.wage < d.wages && d.swap!.mine.some((m) => m.value) && (!forms.length || d.wants < d.wages - forms[0]!.loan!.terms[2]!.wage + d.swap!.mine.find((m) => m.value)!.frees!) && d.loan.terms[2]!.fee < d.money && all.filter((x) => x.name === d.name).length === 1) forms.push(d); if (forms.length === 2) break; }
    const [lent, swapped] = forms, look = async (name: string) => { await p.getByRole('button', { name: 'All players', exact: true }).click(); await p.getByRole('button', { name: 'Clear the search' }).click(); await filter(1, '4'); await p.locator('.find input').fill(name); await fits(1); await rows.first().locator('.name').click(); await p.getByRole('button', { name: 'Make an offer' }).click(); await p.waitForSelector('.offer .judge'); }, send = async () => { await p.getByRole('button', { name: 'Send the offer' }).click(); await gone(); };
    await look(lent!.name); await p.getByLabel('Borrow him').click(); await p.locator('.offer select').first().selectOption('0.5'); await send();
    await look(swapped!.name); await p.locator('.swap summary').click(); await p.getByLabel('You give').selectOption({ index: 1 }); await p.locator('.swap li').waitFor(); await send();
    await p.getByRole('button', { name: /^My deals/ }).click(); await p.locator('.deals', { hasText: 'Loan until 30 June' }).waitFor(); await p.locator('.deals', { hasText: 'in exchange' }).waitFor();
    assert.deepEqual(await p.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, [...document.querySelectorAll('.card')].filter((c) => c.scrollWidth > c.clientWidth + 1).length]), [true, 0]);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); rmSync(dir, { recursive: true, force: true }); }
});
