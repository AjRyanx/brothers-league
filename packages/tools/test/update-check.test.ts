/** Update checks must find the game zip on GitHub without touching api.github.com's per-IP rate limit. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkLatestRelease, newer, notesFromHtml } from '../desktop/update-check.mjs';

const redirect = (url: string, tag: string) => new Response(null, { status: 302, headers: { location: `${url}/releases/tag/${tag}` } });
const noContent = (status: number, body = '') => new Response(status === 200 || status === 302 ? null : body, { status });

/** A tiny fake fetch router that also records every URL called, so tests prove api.github.com is never used. */
function fakeGitHub(routes: { tag?: string; zipStatus?: number; pageStatus?: number; pageHtml?: string; latestStatus?: number; location?: string }) {
  const calls: Array<{ url: string; method: string }> = [];
  const repo = 'https://github.com/AjRyanx/brothers-league';
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input), method = init?.method ?? 'GET';
    calls.push({ url, method });
    if (url === `${repo}/releases/latest`) {
      if (routes.latestStatus && routes.latestStatus !== 302) return noContent(routes.latestStatus);
      if (routes.location !== undefined) return new Response(null, { status: 302, headers: { location: routes.location } });
      return redirect(repo, routes.tag ?? 'v0.2.0');
    }
    if (routes.zipStatus !== undefined && url.endsWith('.zip')) return new Response(null, { status: routes.zipStatus });
    if (routes.pageHtml !== undefined && url.includes('/releases/tag/')) return new Response(routes.pageHtml, { status: routes.pageStatus ?? 200 });
    throw new Error(`Unexpected request: ${method} ${url}`);
  }) as typeof fetch;
  return { calls, fetchImpl };
}

test('newer compares numeric parts, not strings', () => {
  assert.equal(newer('0.1.1', '0.1.0'), true);
  assert.equal(newer('0.10.0', '0.9.9'), true);
  assert.equal(newer('v0.1.0', '0.1'), false);
  assert.equal(newer('0.1.0', '0.1.1'), false);
});

test('notesFromHtml reads the first markdown body with nested divs and entities intact', () => {
  const html = `<div class="markdown-body my-3">
    <h2>What’s new</h2><ul><li>Fixed &amp; improved <b>tactics</b></li><li>Second item</li></ul>
    <div class="highlight"><pre><code>const a = 1 &lt; 2;</code></pre></div>
  </div><div class="markdown-body">footer notes</div>`;
  assert.equal(notesFromHtml(html), 'What’s new\n- Fixed & improved tactics\n- Second item\nconst a = 1 < 2;');
  assert.equal(notesFromHtml('<html>no notes</html>'), '');
});

test('offers a newer published release with its notes using only github.com URLs', async () => {
  const gh = fakeGitHub({ tag: 'v0.2.0', zipStatus: 200, pageHtml: '<div class="markdown-body"><ul><li>New scouting</li></ul></div>' });
  const found = await checkLatestRelease({ repository: 'AjRyanx/brothers-league', installed: '0.1.1', fetchImpl: gh.fetchImpl });
  assert.equal(found.hasUpdate, true);
  assert.equal(found.version, '0.2.0');
  assert.equal(found.assetUrl, 'https://github.com/AjRyanx/brothers-league/releases/download/v0.2.0/Brothers-League-game-v0.2.0.zip');
  assert.equal(found.notes, '- New scouting');
  assert.ok(gh.calls.every((c) => c.url.startsWith('https://github.com/AjRyanx/brothers-league/') && !c.url.includes('api.github.com')));
  assert.deepEqual(gh.calls.map((c) => c.method), ['GET', 'HEAD', 'GET']);
});

test('up to date: reports the installed match without touching the zip or release page', async () => {
  const gh = fakeGitHub({ tag: 'v0.1.1' });
  const found = await checkLatestRelease({ repository: 'AjRyanx/brothers-league', installed: '0.1.1', fetchImpl: gh.fetchImpl });
  assert.equal(found.hasUpdate, false);
  assert.equal(found.ready, true);
  assert.equal(gh.calls.length, 1);
});

test('a release published before its zip finishes uploading is "not ready", never offered as ready and not a 403 crash', async () => {
  const gh = fakeGitHub({ tag: 'v0.2.0', zipStatus: 404 });
  const found = await checkLatestRelease({ repository: 'AjRyanx/brothers-league', installed: '0.1.1', fetchImpl: gh.fetchImpl });
  assert.equal(found.hasUpdate, false);
  assert.equal(found.ready, false);
  assert.equal(found.version, '0.2.0');
  assert.ok(gh.calls.every((c) => !c.url.includes('api.github.com')));
});

test('missing release notes still offer the update with a fallback line', async () => {
  const gh = fakeGitHub({ tag: 'v0.2.0', zipStatus: 200, pageStatus: 404, pageHtml: 'not found' });
  const found = await checkLatestRelease({ repository: 'AjRyanx/brothers-league', installed: '0.1.1', fetchImpl: gh.fetchImpl });
  assert.equal(found.hasUpdate, true);
  assert.equal(found.notes, 'Bug fixes and improvements.');
});

test('handles relative redirects and ok responses with res.url, and rejects bad repository names', async () => {
  const gh = fakeGitHub({ location: '/AjRyanx/brothers-league/releases/tag/v0.2.0', zipStatus: 200 });
  const found = await checkLatestRelease({ repository: 'AjRyanx/brothers-league', installed: '0.1.1', fetchImpl: gh.fetchImpl });
  assert.equal(found.tag, 'v0.2.0');
  await assert.rejects(() => checkLatestRelease({ repository: 'bad-repo', installed: '0.1.0', fetchImpl: gh.fetchImpl }), /not configured/);
  const none = fakeGitHub({ latestStatus: 404 });
  await assert.rejects(() => checkLatestRelease({ repository: 'AjRyanx/brothers-league', installed: '0.1.0', fetchImpl: none.fetchImpl }), /status 404/);
});
