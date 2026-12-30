/**
 * A player who has never seen the game. It goes by what is on screen and nothing else, in a window you can watch,
 * and writes down what breaks. A league and a server of its own: your saves and your running game are not touched.
 *
 *   npm run bot                 twenty minutes
 *   npm run bot -- minutes=60   longer
 *   npm run bot -- hide=1       without a window
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, type Locator, type Page } from 'playwright-core';
import { Game } from '../../server/src/game.ts';
import { serve } from '../../server/src/http.ts';

const arg = (name: string, or: number) => Number(process.argv.find((a) => a.startsWith(`${name}=`))?.split('=')[1] ?? or);
const MINUTES = arg('minutes', 20), HIDE = !!arg('hide', 0), PORT = arg('port', 4471);
const root = resolve(import.meta.dirname, '../../..'), work = mkdtempSync(join(tmpdir(), 'bl-bot-')), out = join(root, 'bot-report', new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-'));
mkdirSync(out, { recursive: true });
console.log('Building a copy of the game for the bot…');
execFileSync('npx', ['vite', 'build', 'packages/client', '--logLevel', 'error', '--outDir', join(work, 'dist'), '--emptyOutDir'], { cwd: root, stdio: 'inherit' });
const game = new Game(join(work, 'saves'));
game.past = true;
const site = await serve(game, join(work, 'dist'), PORT, { log: () => {} }, () => []);

const browserPath = ['/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => existsSync(p));
const browser = await chromium.launch({ ...(browserPath && { executablePath: browserPath }), headless: HIDE, args: ['--mute-audio', '--window-size=1366,880'] });
const page: Page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
page.setDefaultTimeout(4000);

interface Problem { kind: string; what: string; where: string; after: string; shot?: string; times: number }
const found = new Map<string, Problem>(), trail: string[] = [];
let doing = 'starting';
const started = Date.now(), over = () => Date.now() - started > MINUTES * 60_000;
const today = async () => (await page.locator('header .today').first().innerText({ timeout: 300 }).catch(() => '')).trim();
const screen = async () => (await page.locator('nav[aria-label=Screens] [aria-current], nav[aria-label=Screens] button.on').first().innerText({ timeout: 300 }).catch(() => '')) || 'a screen without the menu bar';

function write(): void {
  const list = [...found.values()], mins = Math.round((Date.now() - started) / 60_000);
  writeFileSync(join(out, 'report.md'), [`# What the bot found`, ``, `Played ${mins} minutes, ${trail.length} actions. ${list.length ? `${list.length} different problems.` : 'No problems seen.'}`, ``,
    ...list.sort((a, b) => b.times - a.times).map((p, i) => [`## ${i + 1}. ${p.kind}: ${p.what}`, ``, `- Screen: ${p.where}`, `- After: ${p.after}`, `- Seen ${p.times} time(s)`, p.shot ? `\n![](${p.shot})` : '', ''].join('\n')),
    `## Last 60 actions`, ``, ...trail.slice(-60).map((t) => `- ${t}`)].join('\n'));
}
async function problem(kind: string, what: string): Promise<void> {
  what = what.replace(/\s+/g, ' ').slice(0, 220);
  const key = `${kind}|${what.replace(/\d+/g, '#')}`, old = found.get(key);
  if (old) { old.times++; return; }
  const p: Problem = { kind, what, where: await screen(), after: doing, times: 1 };
  found.set(key, p);
  const shot = `${found.size}.png`;
  await page.screenshot({ path: join(out, shot) }).then(() => { p.shot = shot; }).catch(() => {});
  console.log(`  ⚠ ${kind}: ${what}`);
  write();
}
page.on('pageerror', (e) => void problem('Crash', e.message));
page.on('console', (m) => { if (m.type() === 'error') void problem('Error in the console', m.text()); });
page.on('response', (r) => { if (r.status() >= 400) void problem('Request failed', `${r.status()} ${new URL(r.url()).pathname}`); });
page.on('dialog', (d) => void d.accept().catch(() => {}));

/** What it is doing, written on the screen for whoever watches */
async function say(text: string): Promise<void> {
  doing = text; trail.push(text);
  await page.evaluate((t) => {
    let el = document.getElementById('bot-says');
    if (!el) { el = document.createElement('div'); el.id = 'bot-says'; el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;background:#111;color:#fff;font:600 13px system-ui;padding:6px 10px;border-radius:8px;pointer-events:none;max-width:520px;opacity:.92'; document.body.append(el); }
    el.textContent = `Bot: ${t}`;
  }, text).catch(() => {});
}
/** What anybody would notice by looking */
async function look(): Promise<void> {
  const seen = await page.evaluate(() => {
    const bot = document.getElementById('bot-says'), text = document.body.innerText.replace(bot?.innerText ?? '', ''), d = document.documentElement;
    const bad = /(^|[^\p{L}])(NaN|undefined|Infinity|\[object Object\]|null)([^\p{L}]|$)/u.exec(text);
    return { bad: bad ? text.slice(Math.max(0, bad.index - 60), bad.index + 60) : '', empty: text.trim().length < 15, down: d.scrollHeight - innerHeight, across: d.scrollWidth - innerWidth, toast: document.querySelector<HTMLElement>('.toast[role=alert] span')?.innerText ?? '' };
  }).catch(() => undefined);
  if (!seen) return;
  if (seen.toast) { await problem('The game said something is wrong', seen.toast); await page.locator('.toast[role=alert] button').click().catch(() => {}); }
  if (seen.bad) await problem('Broken text', seen.bad);
  if (seen.empty) { await page.waitForTimeout(2500); if ((await page.locator('body').innerText()).trim().length < 40) await problem('Empty screen', 'nothing to read'); }
  if (seen.down > 2) await problem('The page scrolls', `${seen.down} pixels too tall on ${await screen()}`);
  if (seen.across > 2) await problem('The page scrolls sideways', `${seen.across} pixels too wide on ${await screen()}`);
}
/** Shows where it is about to click, clicks, and looks */
async function press(target: Locator, text: string): Promise<boolean> {
  if (!await target.isVisible().catch(() => false) || !await target.isEnabled().catch(() => false)) return false;
  await say(text);
  await target.evaluate((el: HTMLElement) => { el.style.outline = '3px solid #e0107a'; setTimeout(() => { el.style.outline = ''; }, 700); }).catch(() => {});
  if (!HIDE) await page.waitForTimeout(350);
  const t = Date.now();
  try { await target.click(); } catch {
    // an open panel or list is meant to lie on top: shut it and try once more, as anybody would
    await closeAll(); await page.mouse.click(5, 300).catch(() => {});
    try { await target.click(); } catch (e) {
      const why = (e as Error).message;
      if (/intercepts pointer events/.test(why)) await problem('A button cannot be clicked', `${text}: ${/<[^>]+>/.exec(why.split('intercepts')[0]!.split('- ').pop() ?? '')?.[0] ?? 'something'} lies on it`);
      return false;
    }
  }
  await page.waitForTimeout(HIDE ? 150 : 450);
  if (Date.now() - t > 6000) await problem('Slow', `${text} took ${Math.round((Date.now() - t) / 1000)} seconds`);
  await look();
  return true;
}
const button = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
const nav = (name: string) => page.locator('nav[aria-label=Screens] button', { hasText: name }).first();
async function closeAll(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    const shut = page.locator('.shut:visible, button[aria-label=Close]:visible').last();
    if (await shut.isVisible().catch(() => false)) await shut.click().catch(() => {}); else await page.keyboard.press('Escape');
    if (!await page.locator('dialog[open], .drawer:visible, .modal:visible').count()) return;
  }
}

/** Things it leaves alone: they end the game, write files or open the file picker */
const NEVER = /^(menu|quit|leave|leave the league|main menu|new game|delete|save to a file|download|export|load|choose a file|host|join|copy|end the league)\b|file|download|\bquit\b/i;
const tried = new Map<string, number>();
/** Presses everything on this screen it has not pressed yet */
async function poke(name: string, most: number): Promise<void> {
  for (let n = 0; n < most && !over(); n++) {
    if (!await page.locator('nav[aria-label=Screens]').count()) return;
    if (!(await screen()).includes(name)) { await closeAll(); if (!await press(nav(name), `back to ${name}`)) return; }
    const all = await page.locator('main button:visible, main a:visible, main summary:visible, main select:visible, .drawer button:visible, .card button:visible').evaluateAll((els) => els.map((el, i) => {
      const e = el as HTMLElement, label = (e.tagName === 'SELECT' ? e.closest('label')?.innerText.split('\n')[0] : e.getAttribute('aria-label') || e.innerText || e.title) ?? '';
      // lists hold hundreds of the same thing: one of each kind of row is enough
      const kind = e.closest('tbody, ul, ol') ? `row ${e.closest('table, ul, ol')!.className} ${e.className}` : label;
      const st = getComputedStyle(e);
      return { i, unseen: st.opacity === '0' || st.pointerEvents === 'none', select: e.tagName === 'SELECT', label: label.trim().replace(/\s+/g, ' ').slice(0, 50), kind: kind.trim().slice(0, 60) };
    }));
    const next = all.find((c) => !c.unseen && !NEVER.test(c.label) && (tried.get(`${name}/${c.kind}`) ?? 0) < (c.kind.startsWith('row ') ? 2 : 1));
    if (!next) return;
    tried.set(`${name}/${next.kind}`, (tried.get(`${name}/${next.kind}`) ?? 0) + 1);
    const target = page.locator('main button:visible, main a:visible, main summary:visible, main select:visible, .drawer button:visible, .card button:visible').nth(next.i);
    if (next.select) {
      const values = await target.locator('option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value)).catch(() => []);
      const was = await target.inputValue().catch(() => values[0]!);
      if (values.length > 1) { await say(`${name}: changing “${next.label || 'a list'}”`); await target.selectOption(values[values.length - 1]!).catch(() => {}); await page.waitForTimeout(400); await look(); await target.selectOption(was!).catch(() => {}); }
    } else await press(target, `${name}: pressing “${next.label || next.kind}”`);
  }
}

/** Presses Continue and deals with whatever stands in the way, until the date has moved on */
async function onwards(): Promise<boolean> {
  await closeAll();
  if (await page.locator('nav[aria-label=Screens]').count()) await press(nav('Home'), 'going home');
  const before = await today();
  for (let i = 0; i < 40 && !over(); i++) {
    const inGame = await page.locator('nav[aria-label=Screens]').count(), now = await today();
    if (inGame && now && now !== before) return true;
    if (await page.locator('header button.busy').count()) { await page.waitForTimeout(1000); continue; }
    const forward = [button(/^Yes, to the end/), button(/^Skip/), button(/^(To the end|Show the result|Full time|Done|Carry on|Continue|Play|Kick off|Start the match|Back to the match|Ready|To the match|Next)/), page.locator('button.go:visible').first(), page.locator('button.ready:visible').first()];
    let pressed = false;
    for (const f of forward) { if (await press(f, `going on${now ? ` from ${now.split('.')[0]}` : ''}`)) { pressed = true; break; } }
    if (!pressed) { await closeAll(); await page.waitForTimeout(1200); }
    else await page.waitForTimeout(HIDE ? 400 : 1200);
  }
  if (!over()) { await problem('Stuck', `could not get on from ${before || 'here'}`); await page.reload(); await page.waitForTimeout(2000); await press(button(/^Continue/), 'opening the league again'); }
  return false;
}

/** What a newcomer would try first: find a man and bid for him */
async function sign(): Promise<void> {
  if (!await press(nav('Transfers'), 'looking for a new player')) return;
  await press(button('Recruitment'), 'opening recruitment');
  await press(button('Your brief'), 'reading the scout’s briefs');
  await page.locator('.brief-tabs').waitFor({ timeout: 20_000 }).catch(() => {});
  const tabs = page.locator('.brief-tabs button'), asked = (await tabs.allInnerTexts()).map((t) => t.split('\n').pop()!.trim());
  if (new Set(asked).size < asked.length) await problem('Two briefs ask for the same', asked.join(' | '));
  const first = page.locator('.five button.name').first();
  let n = 0; while (n < asked.length && !await first.isVisible().catch(() => false)) await press(tabs.nth(n++), 'trying the next brief');
  if (!await first.isVisible().catch(() => false)) { await problem('Nobody to sign', 'none of the three briefs shows a player'); return; }
  await press(page.locator('.five tbody button:has-text("Watch him")').first(), 'asking the scout to watch one');
  await press(first, 'opening the first man');
  if (await press(button('Make an offer'), 'making an offer')) {
    await page.waitForTimeout(800);
    await press(button('Send the offer'), 'sending the offer');
    await closeAll();
  }
}

try {
  await page.goto(`http://localhost:${site.port}`);
  await button('New game').waitFor({ timeout: 60_000 });
  await press(button('New game'), 'starting a new game');
  await say('writing a name'); await page.getByRole('textbox', { name: 'Your name' }).fill('Bot');
  await page.getByRole('button', { name: /^Take over/ }).click({ timeout: 60_000 });
  await page.locator('nav[aria-label=Screens]').waitFor({ timeout: 120_000 });
  const screens = ['Home', 'Team', 'Squad', 'Transfers', 'Season', 'Staff'];
  for (let round = 1; !over(); round++) {
    console.log(`Round ${round}: ${await today()}`);
    for (const s of screens) { if (over()) break; await closeAll(); if (await press(nav(s), `looking at ${s}`)) await poke(s, round === 1 ? 25 : 12); write(); }
    if (!over()) await sign();
    for (let i = 0; i < 3 && !over(); i++) await onwards();
    write();
  }
} catch (e) {
  await problem('The bot could not go on', (e as Error).message);
}
write();
console.log(`\n${found.size} different problems. The report: ${join(out, 'report.md')}`);
await browser.close();
await site.close();
process.exit(0);
