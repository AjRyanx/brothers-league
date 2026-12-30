/** The picture behind the main menu: a club's dressing room, its badge, its shirts and its manager */
import { useMemo } from 'react';
import { type Badge, badgeSvg, contrast, type Kit, kitSvg, type Look, mix } from '@bl/art';
import { Figure } from '../figure.tsx';

/** the picture ends where the window does, above his knees */
const BOSS = { top: 1.98, bottom: 0.72, turn: -0.2 };
export interface Scene { badge: Badge; kit: Kit; colours: [string, string]; look: Look; g: 'm' | 'f'; shirts: { name: string; number: number }[] }
const NUMBERS = [8, 11, 10, 7, 9, 6], W = 172, X = 560, TOP = 452;
/** Only letters, numbers and simple marks can reach the drawing */
const plain = (s: string) => s.replace(/[<>&"]/g, '');
/** An existing drawing placed inside the room */
const place = (svg: string, x: number, y: number, w: number, h: number, box?: string) => svg.replace(/^<svg([^>]*)>/, (_, a: string) => `<svg${(box ? a.replace(/viewBox="[^"]*"/, `viewBox="${box}"`) : a).replace(/ (width|height)="[^"]*"/g, '')} x="${x}" y="${y}" width="${w}" height="${h}">`);
export function DressingRoom({ scene: { badge, kit, colours, look, g, shirts } }: { scene: Scene }) {
  const room = useMemo(() => {
    const own = contrast(colours[0], '#ffffff') > 1.35 ? colours[0] : colours[1], wall = mix(own, '#10141c', 0.52), low = mix(own, '#10141c', 0.68), wood = mix('#8a6a4a', own, 0.12), dark = mix(wood, '#10141c', 0.45), floor = mix(own, '#10141c', 0.8);
    let s = `<rect width="1600" height="900" fill="${wall}"/>`;
    s += place(badgeSvg(badge, 100, ''), 742, -70, 400, 472) + `<rect y="424" width="1600" height="304" fill="${low}"/>`;
    s += `<rect width="1600" height="900" fill="url(#room-lamp)"/>`;
    // the pegs: a compartment for each man
    s += `<rect x="0" y="424" width="1600" height="16" fill="${wood}"/><rect x="0" y="440" width="1600" height="6" fill="#0004"/>`;
    for (let i = -3; i < 7; i++) {
      const x = X + i * W, man = shirts[(i + 6) % 6], n = man?.number ?? NUMBERS[(i + 6) % 6]!, name = plain((man?.name.split(' ').slice(1).join(' ') || '').toUpperCase());
      s += `<rect x="${x - 6}" y="440" width="12" height="290" fill="${dark}"/><rect x="${x + 6}" y="440" width="10" height="290" fill="#0003"/><path d="M${x + W / 2} 446v10q0 6 5 7" fill="none" stroke="#d8dce2" stroke-width="3"/>`;
      s += place(kitSvg(kit, 100, ''), x + 17, TOP + 8, 144, 137, '4 0 92 96');
      const mid = x + 17 + 72, patch = ['plain', 'sleeves'].includes(kit.pattern) ? 'none' : kit.number === kit.second ? kit.shirt : kit.second;
      if (patch !== 'none') s += `<rect x="${mid - 25}" y="${TOP + 36}" width="50" height="74" rx="4" fill="${patch}"/>`;
      if (name) s += `<text x="${mid}" y="${TOP + 47}" text-anchor="middle" font-size="${Math.min(11, 66 / name.length)}" font-weight="700" fill="${kit.number}">${name}</text>`;
      s += `<text x="${mid}" y="${TOP + 98}" text-anchor="middle" font-family="Bricolage Grotesque" font-size="50" font-weight="800" fill="${kit.number}">${n}</text>`;
    }
    // bench and floor
    s += `<rect y="690" width="1600" height="26" fill="${wood}"/><rect y="716" width="1600" height="12" fill="${dark}"/><rect y="728" width="1600" height="60" fill="${mix(floor, '#000000', 0.35)}"/><path d="M0 772H1600V900H0Z" fill="${floor}"/>`;
    for (let i = -8; i < 26; i++) s += `<path d="M${i * 100} 772L${800 + (i * 100 - 800) * 1.7} 900" stroke="#ffffff" stroke-opacity=".05" stroke-width="2"/>`;
    return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><defs><radialGradient id="room-lamp" cx=".68" cy=".1" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#05070c" stop-opacity=".4"/></radialGradient></defs>${s}</svg>`;
  }, [badge, kit, colours, shirts]);
  return <div className="room" aria-hidden="true"><div className="walls" dangerouslySetInnerHTML={{ __html: room }} /><div className="boss"><Figure who={{ id: 1, look, g, age: 40 }} height={900} clothes={{ tie: colours }} frame={BOSS} lives="manager" /></div></div>;
}
