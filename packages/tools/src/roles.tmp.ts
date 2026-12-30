import { makeWorld, startSeason, openRound } from '@bl/engine';
import { createRng } from '@bl/shared';
const seed = 'season-check/1';
const s = startSeason(makeWorld(createRng(seed), seed), 1);
const r0 = openRound(s);
const out: Record<string, Record<string, number>> = {};
const inc = (k: string, v: string) => { const r = (out[k] ??= {}); r[v] = (r[v] ?? 0) + 1; };
for (const r of r0) for (const t of [0, 1] as const) {
  const id = t ? r.away : r.home, preset = s.bosses.get(id)!.system.preset, tac = r.tactics[t];
  const key = preset;
  for (let i = 0; i < 11; i++) {
    inc(`${key}|rolesOut`, String(tac.roles?.[i]));
    inc(`${key}|rolesIn`, String(tac.rolesIn?.[i]));
    inc(`${key}|dutyOut`, String(tac.duty?.[i]));
    inc(`${key}|dutyIn`, String(tac.dutyIn?.[i]));
  }
  inc(`${key}|n`, '1');
  for (const x of tac.ideas ?? []) inc(`${key}|idea`, x.id);
}
for (const [k, r] of Object.entries(out).sort()) {
  if (k.endsWith('|n')) continue;
  const [preset, kind] = k.split('|');
  const n = out[`${preset}|n`]!['1']!;
  if (kind === 'rolesOut' || kind === 'rolesIn') {
    const items = Object.entries(r).filter(([a]) => a !== 'undefined').sort((a, b) => b[1] - a[1]).map(([a, b]) => `${a} ${(b / n).toFixed(1)}`);
    console.log(`${preset.padEnd(14)} ${kind.padEnd(8)} n=${n}: ${items.join(', ')}`);
  } else if (kind.startsWith('duty')) {
    console.log(`${preset.padEnd(14)} ${kind.padEnd(8)}: ${Object.entries(r).map(([a, b]) => `${a}:${(b / n).toFixed(1)}`).join(' ')}`);
  } else if (kind === 'idea') {
    console.log(`${preset.padEnd(14)} ideas/team: ${Object.entries(r).map(([a, b]) => `${a} ${(b / n).toFixed(1)}`).join(', ')}`);
  }
}
