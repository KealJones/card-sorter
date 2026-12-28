// Spot the difference. Plenty of cards share a picture, so this holds the photo up against the official picture of each one
// it could be, and only looks where those differ: the number, the set badge or symbol, a stamp down there.
import { plain } from './core.js';
const base = (c) => plain(c.name).replace(/ [-(].*/, '');
export const MOST = 8; // more look-alikes than this aren't compared
export const pictureOf = (c) => `https://tcgplayer-cdn.tcgplayer.com/product/${c.id}_in_1000x1000.jpg`;
// Cards that could be this one, going by the picture: same name, nearly as good a match.
export const twins = (cards, top) => top.filter((t) => t.score >= top[0].score - 0.08 && base(cards[t.card]) === base(cards[top[0].card])).map((t) => t.card);

const W = 500, H = 700; // the card, at 200 dots an inch
// Bottom left (new cards' number), bottom right (old cards' number), and under the picture (old cards' symbol): x, y, width, height.
const PLACES = [[20, 634, 190, 50], [300, 630, 185, 55], [360, 362, 125, 60]], PAD = 24, FREE = 2;
// One place, cut out upright, gray, with the background evened out. quad is the card's corners in the picture.
function cut(px, w, h, quad, [x0, y0, pw, ph], pad) {
  const cw = pw + 2 * pad, ch = ph + 2 * pad, g = new Float32Array(cw * ch);
  const step = Math.max(1, Math.round(Math.hypot(quad[1][0] - quad[0][0], quad[1][1] - quad[0][1]) / W)); // big pictures get averaged down
  for (let y = 0, o = 0; y < ch; y++) for (let x = 0; x < cw; x++, o++) {
    let sum = 0;
    for (let v = 0; v < step; v++) for (let u = 0; u < step; u++) {
      const s = (x0 - pad + x + (u + 0.5) / step) / W, t = (y0 - pad + y + (v + 0.5) / step) / H, at = (k) => (quad[0][k] * (1 - s) + quad[1][k] * s) * (1 - t) + (quad[3][k] * (1 - s) + quad[2][k] * s) * t;
      const X = Math.max(0, Math.min(w - 1.001, at(0) - 0.5)), Y = Math.max(0, Math.min(h - 1.001, at(1) - 0.5)), i = X | 0, j = Y | 0, a = X - i, b = Y - j;
      const p = (m, n) => { const q = (n * w + m) * 4; return 0.3 * px[q] + 0.59 * px[q + 1] + 0.11 * px[q + 2]; };
      sum += (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b;
    }
    g[o] = sum / step / step;
  }
  const soft = blur(g, cw, ch, 1), wide = blur(g, cw, ch, 9), d = soft.map((v, i) => v - wide[i]), size = blur(d.map((v) => v * v), cw, ch, 14);
  return { w: cw, h: ch, v: d.map((v, i) => v / (Math.sqrt(size[i]) + 3)) };
}
function blur(g, w, h, r) {
  const S = w + 1, sum = new Float64Array(S * (h + 1)), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += g[y * w + x]; sum[(y + 1) * S + x + 1] = sum[y * S + x + 1] + row; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const l = Math.max(0, x - r), e = Math.min(w, x + r + 1), u = Math.max(0, y - r), d = Math.min(h, y + r + 1);
    out[y * w + x] = (sum[d * S + e] - sum[u * S + e] - sum[d * S + l] + sum[u * S + l]) / ((e - l) * (d - u));
  }
  return out;
}
// How alike two cutouts are, -1 to 1, with a moved by dx, dy. weight says which dots matter.
function alike(a, b, dx, dy, weight) {
  const ox = (a.w - b.w) / 2 + dx, oy = (a.h - b.h) / 2 + dy; let sw = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const i = y * b.w + x, k = weight ? weight[i] : 1, p = a.v[(y + oy) * a.w + x + ox], q = b.v[i]; sw += k; sa += k * p; sb += k * q; aa += k * p * p; bb += k * q * q; ab += k * p * q; }
  return (ab - sa * sb / sw) / Math.sqrt(Math.max(1e-9, (aa - sa * sa / sw) * (bb - sb * sb / sw)));
}
function line(a, b, reach) { // best move of a onto b
  let best = { s: -2, x: 0, y: 0 };
  for (let y = -reach; y <= reach; y += 2) for (let x = -reach; x <= reach; x += 2) { const s = alike(a, b, x, y); if (s > best.s) best = { s, x, y }; }
  const { x: X, y: Y } = best;
  for (let y = Y - 1; y <= Y + 1; y++) for (let x = X - 1; x <= X + 1; x++) if (Math.abs(x) <= reach && Math.abs(y) <= reach) { const s = alike(a, b, x, y); if (s > best.s) best = { s, x, y }; }
  return best;
}
const whole = (p) => [[0, 0], [p.w, 0], [p.w, p.h], [0, p.h]];
// photo: { px, w, h, quad }. pictures: the official ones, { px, w, h }. Gives back how well each one fits where they differ, -1 to 1.
export function compare(photo, pictures) {
  const total = pictures.map(() => 0); let weights = 0;
  for (const place of PLACES) {
    const mine = cut(photo.px, photo.w, photo.h, photo.quad, place, PAD);
    const first = cut(pictures[0].px, pictures[0].w, pictures[0].h, whole(pictures[0]), place, 0);
    // Put every official picture in the first one's position, so what's left really is different print.
    const theirs = pictures.map((p, i) => { if (!i) return first; const big = cut(p.px, p.w, p.h, whole(p), place, 8), m = line(big, first, 8), v = new Float32Array(first.v.length); for (let y = 0; y < first.h; y++) for (let x = 0; x < first.w; x++) v[y * first.w + x] = big.v[(y + 8 + m.y) * big.w + x + 8 + m.x]; return { w: first.w, h: first.h, v }; });
    const spread = blur(first.v.map((_, i) => { const m = theirs.reduce((a, t) => a + t.v[i], 0) / theirs.length; return theirs.reduce((a, t) => a + (t.v[i] - m) ** 2, 0) / theirs.length; }), first.w, first.h, 3);
    const weight = spread.map((v) => Math.max(0, v - 0.15)), amount = weight.reduce((a, b) => a + b, 0); if (amount < 40) continue; // the same here on all of them
    const lined = theirs.map((t) => line(mine, t, PAD)), best = lined.reduce((a, b) => (b.s > a.s ? b : a)); // print is where it is, whichever card it turns out to be
    const fit = theirs.map((t) => { let s = -1; for (let y = -FREE; y <= FREE; y++) for (let x = -FREE; x <= FREE; x++) if (Math.abs(best.x + x) <= PAD && Math.abs(best.y + y) <= PAD) s = Math.max(s, alike(mine, t, best.x + x, best.y + y, weight)); return s; });
    const trust = amount * Math.max(0, Math.max(...fit)) ** 2; weights += trust; fit.forEach((s, i) => { total[i] += s * trust; });
  }
  return total.map((t) => (weights ? t / weights : 0));
}
// The same match, kept to the versions that fit best. More than one can stay, when nothing down there tells them apart.
// Tested on real photos: a lead of 0.1 picks the right version about 14 times in 15.
export function narrow(hit, ids, fit) {
  const best = Math.max(...fit), score = hit.top[0].score, keep = ids.filter((_, i) => fit[i] > best - 0.1).sort((a, b) => fit[ids.indexOf(b)] - fit[ids.indexOf(a)]);
  if (best < 0.15) return hit; // too blurry to say
  return { ...hit, ruledOut: ids.filter((i) => !keep.includes(i)), top: [...keep.map((card) => ({ card, score })), ...hit.top.filter((t) => !ids.includes(t.card))] };
}
