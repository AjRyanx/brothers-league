// The post and bar: a ball striking solid wood. Made here rather than recorded,
// because the free recordings tried rang like a bell or a pipe.
// Run from the repository root:  node packages/tools/post-sound.mjs [a|b] [out.wav]
// then  afconvert -f m4af -d aac -b 128000 post.wav packages/client/public/sound/post.m4a
import { writeFileSync } from 'node:fs';
const R = 44100, SECONDS = 0.35;
// Wood does not ring: it answers a blow with noise around a few broad pitches that are
// gone in a few hundredths of a second. band: [Hz, sharpness, loudness, seconds to fade].
const KINDS = {
  a: { drive: 2.0, thump: 0.5, bands: [[240, 4, 1, 0.045], [610, 5, 0.9, 0.028], [1350, 4, 0.55, 0.014], [2900, 2, 0.35, 0.006]] }, // a hard knock
  b: { drive: 2.4, thump: 0.8, bands: [[150, 4, 1, 0.06], [390, 5, 0.9, 0.038], [920, 4, 0.45, 0.018], [2100, 2, 0.25, 0.007]] },   // a deeper, bigger beam
};
const kind = KINDS[process.argv[2] ?? 'a'];
let seed = 7; const noise = () => ((seed = (seed * 48271) % 2147483647) / 2147483647) * 2 - 1;
const n = Math.round(R * SECONDS);
const blow = Array.from({ length: n }, (_, k) => noise() * Math.exp(-k / R / 0.0025));
const x = new Array(n).fill(0);
for (const [f, q, loud, tau] of kind.bands) {
  const w = 2 * Math.PI * f / R, alpha = Math.sin(w) / (2 * q);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const band = blow.map((v, k) => {
    const y = (alpha * v - alpha * x2 + 2 * Math.cos(w) * y1 - (1 - alpha) * y2) / (1 + alpha);
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    return y * Math.exp(-k / R / tau);
  });
  const top = Math.max(...band.map(Math.abs));
  band.forEach((v, k) => { x[k] += loud * v / top; });
}
let phase = 0;
for (let k = 0; k < n; k++) {
  const t = k / R;
  phase += 2 * Math.PI * (80 + 90 * Math.exp(-t / 0.015)) / R;
  x[k] = (x[k] + kind.thump * Math.sin(phase) * Math.exp(-t / 0.035)) * Math.min(1, t / 0.0003) * Math.min(1, (SECONDS - t) / 0.02);
}
const top = Math.max(...x.map(Math.abs));
const y = x.map((v) => (Math.tanh(kind.drive * v / top) / Math.tanh(kind.drive)) * 0.95);
const out = Buffer.alloc(44 + y.length * 2);
out.write('RIFF', 0); out.writeUInt32LE(36 + y.length * 2, 4); out.write('WAVEfmt ', 8); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22); out.writeUInt32LE(R, 24); out.writeUInt32LE(R * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34); out.write('data', 36); out.writeUInt32LE(y.length * 2, 40);
y.forEach((v, k) => out.writeInt16LE(Math.round(v * 32767), 44 + k * 2));
writeFileSync(process.argv[3] ?? 'post.wav', out);
