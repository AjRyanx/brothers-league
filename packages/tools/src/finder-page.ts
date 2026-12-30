/** Packs the finder into one HTML file: screen, match engine and search. It opens with a double click, needs no internet and nothing installed. */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const at = (f: string) => fileURLToPath(new URL(`../finder/${f}`, import.meta.url));
async function bundle(entry: string): Promise<string> {
  const out = await build({ configFile: false, logLevel: 'warn', build: { write: false, minify: true, target: 'es2023', lib: { entry: at(entry), formats: ['iife'], name: 'finder' } } });
  const first = (Array.isArray(out) ? out[0] : out) as { output: { type: string; code?: string }[] };
  return first.output.find((x) => x.type === 'chunk')!.code!;
}
/** The game's own fonts, inside the file so it looks the same offline. */
function fonts(): string {
  const font = (family: string, file: string, range?: string) => {
    const data = readFileSync(fileURLToPath(new URL(`../../client/public/fonts/${file}`, import.meta.url))).toString('base64');
    return `@font-face{font-family:${family};src:url(data:font/woff2;base64,${data}) format("woff2");font-weight:300 800;font-display:swap${range ? `;unicode-range:${range}` : ''}}`;
  };
  const ext = 'U+0100-02BA,U+1E00-1E9F,U+1EF2-1EFF';
  return [
    font('"Bricolage Grotesque"', 'BricolageGrotesque-latin-1.woff2'),
    font('"Bricolage Grotesque"', 'BricolageGrotesque-latin-ext-0.woff2', ext),
    font('Figtree', 'Figtree-latin-3.woff2'),
    font('Figtree', 'Figtree-latin-ext-2.woff2', ext),
  ].join('\n');
}
export async function pack(to: string): Promise<string> {
  const [page, worker] = await Promise.all([bundle('page.ts'), bundle('worker.ts')]), safe = (s: string) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  const day = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const html = readFileSync(at('page.html'), 'utf8').replace('%DAY%', () => day).replace('%FONTS%', () => fonts()).replace('%WORKER%', () => safe(worker)).replace('%PAGE%', () => safe(page));
  writeFileSync(to, html);
  return `${to} (${Math.round(html.length / 1024)} KB)`;
}
