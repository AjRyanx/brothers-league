import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three';

/** White, or orange for the snow, with twelve dark patches */
export function leather(w: number, orange = false): CanvasTexture {
  const h = w / 2, c = document.createElement('canvas'), x = c.getContext('2d')!, g = (1 + Math.sqrt(5)) / 2, spots: Vector3[] = [];
  c.width = w; c.height = h;
  for (const a of [-1, 1]) for (const b of [-g, g]) spots.push(new Vector3(0, a, b).normalize(), new Vector3(a, b, 0).normalize(), new Vector3(b, 0, a).normalize());
  const im = x.createImageData(w, h), d = new Vector3();
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const f = ((i + 0.5) / w) * Math.PI * 2, t = ((j + 0.5) / h) * Math.PI;
    d.set(-Math.cos(f) * Math.sin(t), Math.cos(t), Math.sin(f) * Math.sin(t));
    im.data.set(spots.some((s) => s.dot(d) > 0.93) ? [38, 44, 54, 255] : orange ? [255, 106, 19, 255] : [255, 255, 255, 255], (j * w + i) * 4);
  }
  x.putImageData(im, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  if (w > 128) t.anisotropy = 4;
  return t;
}
