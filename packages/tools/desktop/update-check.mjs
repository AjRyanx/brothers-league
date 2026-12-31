// Update check for the desktop shell. Kept free of Electron imports so tests can run it directly.
// Uses github.com redirects and pages, never api.github.com: unauthenticated API calls share a
// 60 requests/hour limit across every computer on the same home-network IP, and return 403 once it runs out.

export const newer = (a, b) => {
  const x = String(a).replace(/^v/, '').split('.').map(Number), y = String(b).replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; }
  return false;
};

const HEADERS = { 'user-agent': 'Brothers-League-Updater' };

const tagFromUrl = (url) => {
  const m = /\/releases\/tag\/([^/?#]+)/.exec(String(url ?? ''));
  if (!m) return undefined;
  try { return decodeURIComponent(m[1]); } catch { return m[1]; }
};

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…' };
const decodeEntities = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, key) => {
  if (key[0] === '#') {
    const n = key[1] === 'x' || key[1] === 'X' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return Number.isFinite(n) ? String.fromCodePoint(n) : all;
  }
  return ENTITIES[key.toLowerCase()] ?? all;
});

/** The first markdown-body block on a release page, as plain text lines (div-balanced, so code blocks survive). */
export function notesFromHtml(html) {
  const open = /<div\b[^>]*\bclass="[^"]*\bmarkdown-body\b[^"]*"[^>]*>/i.exec(html);
  if (!open) return '';
  const start = open.index + open[0].length;
  const tagRe = /<\/?div\b[^>]*>/gi;
  tagRe.lastIndex = start;
  let depth = 1, end = -1, t;
  while ((t = tagRe.exec(html))) {
    if (t[0].startsWith('</')) depth--; else if (!t[0].endsWith('/>')) depth++;
    if (depth === 0) { end = t.index; break; }
  }
  if (end < 0) return '';
  const text = html.slice(start, end)
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/(p|li|ul|ol|h[1-6]|pre|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return decodeEntities(text).split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
}

/**
 * Find the latest published release and its game update zip, offering it only when that zip has finished
 * uploading and is newer than `installed`. Release notes are best-effort: if they cannot be read the update
 * is still offered with a short fallback line.
 */
export async function checkLatestRelease({ repository, installed, fetchImpl = fetch, timeoutMs = 12_000 }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(String(repository ?? ''))) throw new Error('Update repository is not configured.');
  const base = `https://github.com/${repository}`;
  const res = await fetchImpl(`${base}/releases/latest`, { redirect: 'manual', headers: HEADERS, signal: AbortSignal.timeout(timeoutMs) });
  const tag = res.status >= 300 && res.status < 400 ? tagFromUrl(res.headers.get('location')) : res.ok ? tagFromUrl(res.url) : undefined;
  if (!tag) throw new Error(`Could not find the latest release on GitHub (status ${res.status}).`);

  const version = tag.replace(/^v/, '');
  const assetUrl = `${base}/releases/download/${encodeURIComponent(tag)}/Brothers-League-game-v${encodeURIComponent(version)}.zip`;
  if (!newer(version, installed)) return { version, tag, assetUrl, hasUpdate: false, ready: true, notes: '' };

  const head = await fetchImpl(assetUrl, { method: 'HEAD', headers: HEADERS, signal: AbortSignal.timeout(timeoutMs) });
  try { await head.body?.cancel(); } catch { /* an empty HEAD body has nothing to cancel */ }
  if (!head.ok) return { version, tag, assetUrl, hasUpdate: false, ready: false, notes: '' };

  let notes = '';
  try {
    const page = await fetchImpl(`${base}/releases/tag/${encodeURIComponent(tag)}`, { headers: HEADERS, signal: AbortSignal.timeout(8_000) });
    if (page.ok) notes = notesFromHtml(await page.text()).slice(0, 1400);
  } catch { /* notes are optional; the update prompt must still appear */ }

  return { version, tag, assetUrl, hasUpdate: true, ready: true, notes: notes || 'Bug fixes and improvements.' };
}
