// The menu music, composed for this game and synthesised here (big beat, electro rock). Seamless loop.
// node packages/tools/menu-music.mjs menu.wav && afconvert -f m4af -d aac -b 192000 menu.wav packages/client/public/sound/menu.m4a
import fs from 'node:fs';
const SR = 44100, BPM = 132, beat = 60 / BPM, BARS = 24;
const N = Math.round(BARS * 4 * beat * SR);
const bus = () => [new Float32Array(N), new Float32Array(N)];
const drums = bus(), music = bus(), send = new Float32Array(N);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
let seed = 11;
const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1;
const TAU = 2 * Math.PI;
function put(dst, at, len, fn, gain, pan = 0, verb = 0) {
  const s0 = Math.round(at * beat * SR), n = Math.round(len * SR);
  const l = gain * Math.cos((pan + 1) * Math.PI / 4), r = gain * Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < n; i++) {
    const v = fn(i / SR, len), j = (s0 + i) % N;
    dst[0][j] += v * l; dst[1][j] += v * r; send[j] += v * gain * verb;
  }
}
const env = (t, len, a, rel) => Math.min(1, t / a, Math.max(0, (len - t) / rel));
// band-limited saw
function saw(f, t) { let s = 0; const H = Math.min(30, Math.floor(9000 / f));
  for (let h = 1; h <= H; h++) s += Math.sin(TAU * f * h * t) / h; return s * 0.6; }
const lp = (cut) => { let a = 0, b = 0; return (x, c = cut) => {
  const k = 1 - Math.exp(-TAU * c / SR); a += k * (x - a); b += k * (a - b); return b; }; };
const hp = (cut) => { const f = lp(cut); return (x) => x - f(x); };

// distorted power chord: root, fifth, octave into clipping, then a speaker-like filter
function guitar(m, detune, muted) {
  const cab = lp(muted ? 1500 : 3800), low = hp(110), fs_ = [m, m + 7, m + 12].map((n) => hz(n) * detune);
  return (t, len) => {
    const x = fs_.reduce((s, f) => s + saw(f, t), 0);
    return low(cab(Math.tanh(x * 5))) * env(t, len, 0.004, 0.02) * (muted ? Math.exp(-t * 14) : 1);
  };
}
function acid(m, bright) { const f = hz(m), filt = lp(800); return (t, len) =>
  Math.tanh(filt(saw(f, t) + (Math.sin(TAU * f * t) > 0 ? 0.4 : -0.4), 180 + bright * Math.exp(-t * 16)) * 2.5)
  * env(t, len, 0.004, 0.02); }
function lead(m) { const f = hz(m), filt = lp(4500); return (t, len) =>
  filt(Math.tanh((saw(f * 0.995, t) + saw(f * 1.006, t)) * 2)) * env(t, len, 0.006, 0.04); }
function stab(m) { const filt = lp(3000); return (t, len) =>
  filt([0, 3, 7, 12].reduce((s, i) => s + saw(hz(m + i), t), 0) * 0.4) * env(t, len, 0.003, 0.04) * Math.exp(-t * 7); }

const kick = () => (t) => Math.tanh(2.2 * Math.sin(TAU * (50 * t + 110 * (1 - Math.exp(-t * 35)) / 35)) * Math.exp(-t * 9));
const snare = () => { const h = hp(1200); return (t) => Math.tanh(1.8 * (h(noise()) * Math.exp(-t * 17)
  + 0.7 * Math.sin(TAU * 190 * t) * Math.exp(-t * 28))); };
const hat = (decay) => { const h = hp(7000); return (t) => h(noise()) * Math.exp(-t * decay); };
const crash = () => { const h = hp(3500); return (t) => h(noise()) * Math.exp(-t * 2.2); };

const roots = [40, 43, 45, 48]; // E G A C, one bar each
const hook = [ // [sixteenth, note, sixteenths] over 4 bars
  [0,76,2],[3,76,2],[6,79,2],[8,76,2],[11,74,1],[12,71,3],
  [16,79,2],[19,79,2],[22,81,2],[24,79,2],[27,76,1],[28,74,3],
  [32,81,2],[35,81,2],[38,83,2],[40,81,2],[43,79,1],[44,76,3],
  [48,84,4],[54,83,2],[56,79,3],[60,76,1],[62,74,2]];
for (let bar = 0; bar < BARS; bar++) {
  const b = bar * 4, s = (i) => b + i / 4, root = roots[bar % 4];
  const sec = bar < 4 ? 'intro' : bar < 12 ? 'verse' : bar < 20 ? 'chorus' : 'break';
  const fill = bar % 4 === 3 && (bar === 3 || bar === 11 || bar === 19 || bar === 23);
  // breakbeat
  if (bar >= 2) {
    [0, 2, 7, 10].forEach((i) => put(drums, s(i), 0.35, kick(), 0.5));
    (fill ? [4, 7, 9, 12, 13, 14, 15] : [4, 12]).forEach((i) => put(drums, s(i), 0.3, snare(), 0.3, 0, 0.25));
    [9, 15].forEach((i) => put(drums, s(i), 0.12, snare(), 0.07));
    for (let i = 0; i < 16; i += sec === 'chorus' ? 1 : 2)
      put(drums, s(i), 0.1, hat(i === 14 ? 25 : 80), i % 4 === 2 ? 0.14 : 0.07, 0.3);
  }
  if ([4, 12, 16].includes(bar)) put(drums, b, 1.6, crash(), 0.16, -0.2, 0.3);
  // bass
  if (bar >= 2) [0, 2, 3, 6, 8, 10, 11, 14].forEach((i, k) =>
    put(music, s(i), beat * 0.42, acid(root - 12 + (k === 3 || k === 7 ? 12 : 0), sec === 'break' ? 500 + (bar - 20) * 900 : 1400), 0.22));
  // guitars, doubled left and right
  for (const [pan, det] of [[-0.8, 0.996], [0.8, 1.004]]) {
    if (sec === 'intro' || sec === 'verse') [0, 2, 3, 6, 8, 10, 11, 14].forEach((i) =>
      put(music, s(i), 0.16, guitar(root, det, true), bar < 2 ? 0.1 : 0.14, pan, 0.05));
    if (sec === 'chorus') [[0, 6], [6, 6], [12, 4]].forEach(([i, d]) =>
      put(music, s(i), d * beat / 4 - 0.02, guitar(root, det, false), 0.11, pan, 0.05));
  }
  if (sec === 'verse' && bar >= 8 || sec === 'break') [3, 6, 11, 14].forEach((i) =>
    put(music, s(i), 0.25, stab(root + 24), 0.07, i % 2 ? 0.4 : -0.4, 0.35));
  if (sec === 'chorus') hook.filter((h) => Math.floor(h[0] / 16) === bar % 4).forEach(([i, m, d]) =>
    put(music, b + (i % 16) / 4, d * beat / 4, lead(m), 0.1, 0, 0.3));
}
// short room echo plus pumping under the kick
for (const [c, ms] of [[0, 3], [1, 2]]) {
  const d = Math.round(ms * beat / 4 * SR), tail = new Float32Array(N);
  for (let p = 0; p < 2; p++) for (let i = 0; i < N; i++) tail[i] = send[(i - d + N) % N] + tail[(i - d + N) % N] * 0.35;
  for (let i = 0; i < N; i++) {
    const beatPos = (i / SR / beat) % 1, pump = i / SR / beat < 8 ? 1 : 1 - 0.3 * Math.exp(-beatPos * 7);
    music[c][i] = music[c][i] * pump + tail[i] * 0.22;
  }
}
const mix = [0, 1].map((c) => music[c].map((v, i) => Math.tanh((v + drums[c][i]) * 1.3)));
let peak = 0, sum = 0;
for (const ch of mix) for (const v of ch) peak = Math.max(peak, Math.abs(v));
const k = 0.89 / peak;
for (const ch of mix) for (const v of ch) sum += v * v;
const out = Buffer.alloc(44 + N * 4);
out.write('RIFF', 0); out.writeUInt32LE(36 + N * 4, 4); out.write('WAVEfmt ', 8);
out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22);
out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28); out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34);
out.write('data', 36); out.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) out.writeInt16LE(Math.round(mix[c][i] * k * 32767), 44 + i * 4 + c * 2);
fs.writeFileSync(process.argv[2], out);
console.log('seconds', (N / SR).toFixed(1), 'rms dB', (20 * Math.log10(Math.sqrt(sum / (2 * N)) * k)).toFixed(1));
