/** Team statistics worked out from the event record alone. */
import type { MatchRecord, TeamStats } from '../match/types.ts';

export function statsFrom(rec: readonly MatchRecord[]): [TeamStats, TeamStats] {
  const blank = (): TeamStats => ({ sh: 0, on: 0, xg: 0, pas: 0, ok: 0, pos: 0, cor: 0, foul: 0, yel: 0, red: 0, off: 0, tack: 0 });
  const st: [TeamStats, TeamStats] = [blank(), blank()];
  for (const e of rec) {
    const s = st[e.team];
    if (e.action === 'pass' || e.action === 'cross') {
      s.pas++;
      if (e.outcome === 'complete') s.ok++;
      if (e.outcome === 'offside') s.off++;
    } else if (e.action === 'shot') {
      s.sh++; s.xg += e.q!;
      if (e.outcome === 'goal' || e.outcome === 'save') s.on++;
    } else if (e.action === 'tackle') s.tack++;
    else if (e.action === 'foul') s.foul++;
    else if (e.action === 'card') { if (e.outcome !== 'red') s.yel++; if (e.outcome !== 'yellow') s.red++; }
    else if (e.action === 'restart' && e.outcome === 'corner') s.cor++;
    else if (e.action === 'spell') s.pos += e.secs!;
  }
  return st;
}
