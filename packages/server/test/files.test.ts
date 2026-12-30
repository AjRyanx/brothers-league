/** The files of the screens on their way to a brother's computer */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { serve } from '../src/http.ts';
import { Crew, Game } from '../src/index.ts';

const dir = mkdtempSync(join(tmpdir(), 'bl-files-')), pages = join(dir, 'pages'), crew = new Crew(1); mkdirSync(join(pages, 'men'), { recursive: true });
const big = Buffer.from(Array.from({ length: 200000 }, (_, i) => (i >> 6) & 255)), file = join(pages, 'men', 'men.bin'); writeFileSync(join(pages, 'index.html'), '<p>x</p>'); writeFileSync(file, big); writeFileSync(join(pages, 'men', 'a.webp'), big);
const site = await serve(new Game(join(dir, 'saves'), crew), pages, 0, { log: () => {} }, () => []), at = `http://127.0.0.1:${site.port}`;
after(async () => { await site.close(); await crew.close(); rmSync(dir, { recursive: true, force: true }); });

test('big files are packed on the way and arrive whole', async () => {
  const r = await fetch(`${at}/men/men.bin`); assert.equal(r.headers.get('content-encoding'), 'gzip'); assert.ok(Number(r.headers.get('content-length')) < big.length / 5); assert.ok(Buffer.from(await r.arrayBuffer()).equals(big));
  const plain = await fetch(`${at}/men/men.bin`, { headers: { 'accept-encoding': 'identity' } }); assert.equal(plain.headers.get('content-encoding'), null); assert.ok(Buffer.from(await plain.arrayBuffer()).equals(big));
  const picture = await fetch(`${at}/men/a.webp`); assert.equal(picture.headers.get('content-encoding'), null); await picture.arrayBuffer();
});
test('what a brother already has is not sent again, until it changes', async () => {
  const first = await fetch(`${at}/men/men.bin`), tag = first.headers.get('etag')!; await first.arrayBuffer(); const again = () => fetch(`${at}/men/men.bin`, { headers: { 'if-none-match': tag } });
  const same = await again(); assert.equal(same.status, 304); assert.equal((await same.arrayBuffer()).byteLength, 0);
  // the screens are built again, with the same file in them
  utimesSync(file, new Date(), new Date(Date.now() + 5000)); assert.equal((await again()).status, 304);
  writeFileSync(file, Buffer.concat([big, Buffer.from('new')])); const other = await again(); assert.equal(other.status, 200); assert.equal((await other.arrayBuffer()).byteLength, big.length + 3);
});
test('nothing outside the screens is sent', async () => { writeFileSync(join(dir, 'secret.db'), 'secret'); for (const p of ['/..%2fsecret.db', '/men/..%2f..%2fsecret.db', '/men/none.bin']) assert.equal((await fetch(at + p)).status, 404, p); });
