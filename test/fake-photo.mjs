// Makes a pretend phone photo of a card: turned, tinted, blurred, with a glare streak, on a dark background.
import sharp from 'sharp';
export async function fakePhoto(file, rnd) {
  const W = 720, H = 960, r = (a, b) => a + rnd() * (b - a), n = (a, b) => Math.round(r(a, b));
  const cw = n(330, 430), ch = Math.round(cw * 1.4);
  const glare = Buffer.from(`<svg width="${cw}" height="${ch}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="${r(0.3, 1)}">
    <stop offset="${r(0, 0.3)}" stop-color="#fff" stop-opacity="0"/><stop offset="${r(0.35, 0.6)}" stop-color="#fff" stop-opacity="${r(0.1, 0.55)}"/>
    <stop offset="${r(0.65, 1)}" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
  const lit = await sharp(file).resize(cw, ch, { fit: 'fill' }).composite([{ input: glare }]).png().toBuffer();
  const card = await sharp(lit).linear([r(0.65, 1.1), r(0.65, 1.1), r(0.6, 1.05)], [n(-10, 15), n(-10, 15), n(-10, 15)])
    .ensureAlpha().rotate(r(-14, 14) + (rnd() < 0.5 ? 180 : 0), { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const m = await sharp(card).metadata();
  const jpg = await sharp({ create: { width: W, height: H, channels: 3, background: { r: 32, g: 34, b: 40 } } })
    .composite([{ input: card, left: n(5, W - m.width - 5), top: n(5, H - m.height - 5) }]).jpeg({ quality: 70 }).toBuffer();
  const { data } = await sharp(jpg).blur(r(0.4, 2)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { px: data, w: W, h: H };
}
export function random(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
