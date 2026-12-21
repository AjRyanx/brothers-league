/** Colour sums: how different two colours look, to everybody and to people who are colour blind. */
export type RGB = [number, number, number];
export const rgb = (hex: string): RGB => { const v = parseInt(hex.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
const hex = (c: RGB): string => '#' + c.map((q) => Math.max(0, Math.min(255, Math.round(q))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, t: number): string => { const x = rgb(a), y = rgb(b); return hex([0, 1, 2].map((i) => x[i]! + (y[i]! - x[i]!) * t) as RGB); };
const linear = (v: number) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
export const lightness = (c: string): number => { const [r, g, b] = rgb(c).map(linear) as RGB; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** 1 is no contrast, 21 is black on white. Text needs 4.5. */
export const contrast = (a: string, b: string): number => { const x = lightness(a), y = lightness(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
export const INK = '#1d2430';
/** white where it can be read, dark ink where it cannot */
export const textOn = (c: string): string => (contrast(c, '#ffffff') >= 4.5 || contrast(c, '#ffffff') >= contrast(c, INK) ? '#ffffff' : INK);
/** Viénot's simulation of the two common kinds of colour blindness */
export type Sight = 'full' | 'deutan' | 'protan';
function seen(c: string, how: Sight): RGB {
  const [r, g, b] = rgb(c).map(linear) as RGB;
  if (how === 'full') return [r, g, b];
  const rg = how === 'deutan' ? 0.29275 * r + 0.70725 * g : 0.11238 * r + 0.88762 * g, blue = how === 'deutan' ? -0.02234 * r + 0.02234 * g + b : 0.00401 * r - 0.00401 * g + b;
  return [rg, rg, Math.max(0, Math.min(1, blue))];
}
function lab([r, g, b]: RGB): RGB {
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export function distance(a: string, b: string, how: Sight = 'full'): number {
  const x = lab(seen(a, how)), y = lab(seen(b, how));
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}
/** The smallest difference anybody would see between two colours */
export const apart = (a: string, b: string): number => Math.min(...(['full', 'deutan', 'protan'] as const).map((s) => distance(a, b, s)));
