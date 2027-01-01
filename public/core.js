// Everything that decides which card this is and which bin it goes in.
// The index builder, the tests and the page all import this one file.
import from, { POKEMON } from './evolutions.js';

export const CARD_W = 200, CARD_H = 280;
const LW = 20, LH = 12, CW = 10, CH = 6; // brightness grid, color grid
export const DIM = LW * LH + 2 * CW * CH;

// Average brightness and color of each grid cell, made independent of exposure and tint.
// Only the picture window is used: on a reverse holo the rest of the card is foil, and its glare hides everything.
export function describe(px, w = CARD_W, h = CARD_H) {
  const x0 = w * 0.09, y0 = h * 0.11, iw = w * 0.82, ih = h * 0.35;
  const grid = (gw, gh, chans) => {
    const sum = chans.map(() => new Float32Array(gw * gh)), n = new Float32Array(gw * gh);
    for (let y = Math.ceil(y0); y < y0 + ih; y++) for (let x = Math.ceil(x0); x < x0 + iw; x++) {
      const c = Math.min(gh - 1, ((y - y0) / ih * gh) | 0) * gw + Math.min(gw - 1, ((x - x0) / iw * gw) | 0);
      const i = (y * w + x) * 4, r = px[i], g = px[i + 1], b = px[i + 2];
      n[c]++;
      for (let k = 0; k < chans.length; k++) sum[k][c] += chans[k](r, g, b);
    }
    return sum.map((s) => s.map((v, i) => v / n[i]));
  };
  const unit = (v, weight) => {
    const mean = v.reduce((a, b) => a + b) / v.length;
    const len = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0)) || 1;
    return v.map((q) => ((q - mean) / len) * weight);
  };
  const [luma] = grid(LW, LH, [(r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b]);
  const [u, v] = grid(CW, CH, [(r, g, b) => r - g, (r, g, b) => b - (r + g) / 2]);
  const out = new Int8Array(DIM), scale = (127 * Math.sqrt(DIM)) / 4;
  let o = 0;
  for (const part of [unit(luma, 0.8), unit(u, 0.424), unit(v, 0.424)])
    for (const q of part) out[o++] = Math.max(-127, Math.min(127, Math.round(q * scale)));
  return out;
}

// Best k cards for one description. score is 1 for a perfect match, about 0 for an unrelated card.
export function search(index, d, k = 12) {
  const top = [], unit = ((127 * Math.sqrt(DIM)) / 4) ** 2;
  for (let c = 0, o = 0; o < index.length; c++) {
    let s = 0;
    for (let i = 0; i < DIM; i++) s += index[o++] * d[i];
    if (top.length < k || s > top[top.length - 1].score) {
      let at = top.length;
      while (at && top[at - 1].score < s) at--;
      top.splice(at, 0, { card: c, score: s });
      if (top.length > k) top.pop();
    }
  }
  for (const t of top) t.score /= unit;
  return top;
}
// How much the brightness varies across the picture window.
const contrast = (f) => { let n = 0, a = 0, b = 0; for (let y = 16; y < 64; y += 2) for (let x = 10; x < 90; x += 2) { const i = (y * CARD_W / 2 + x) * 4, l = 0.3 * f[i] + 0.59 * f[i + 1] + 0.11 * f[i + 2]; n++; a += l; b += l * l; } return Math.sqrt(Math.max(0, b / n - (a / n) ** 2)); };
const dot = (index, c, d) => { let s = 0; for (let i = 0, o = c * DIM; i < DIM; i++) s += index[o++] * d[i]; return s / ((127 * Math.sqrt(DIM)) / 4) ** 2; };

// Finds one card by color, on a plain background. Quick. Returns 4 corners (long side down) or null.
export function findCard(px, w, h) {
  const step = Math.max(1, Math.round(w / 180)), sw = (w / step) | 0, sh = (h / step) | 0;
  const at = (x, y) => (y * step * w + x * step) * 4;
  const edge = [[], [], []];
  for (let x = 0; x < sw; x++) for (const y of [0, 1, sh - 2, sh - 1]) for (let k = 0; k < 3; k++) edge[k].push(px[at(x, y) + k]);
  for (let y = 0; y < sh; y++) for (const x of [0, 1, sw - 2, sw - 1]) for (let k = 0; k < 3; k++) edge[k].push(px[at(x, y) + k]);
  const bg = edge.map((e) => e.sort((a, b) => a - b)[e.length >> 1]);
  const mask = new Uint8Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const i = at(x, y);
    mask[y * sw + x] = Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) > 75 ? 1 : 0;
  }
  let best = [];
  for (let s = 0; s < mask.length; s++) if (mask[s] === 1) {
    const blob = [s]; mask[s] = 2;
    for (let i = 0; i < blob.length; i++) {
      const p = blob[i], x = p % sw;
      for (const q of [x && p - 1, x < sw - 1 && p + 1, p - sw, p + sw]) if (q !== false && mask[q] === 1) { mask[q] = 2; blob.push(q); }
    }
    if (blob.length > best.length) best = blob;
  }
  if (best.length < mask.length * 0.06) return null;
  const pts = best.map((p) => [p % sw, (p / sw) | 0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => { const o = []; for (const p of list) {
    while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (p[1] - o.at(-2)[1]) <= (o.at(-1)[1] - o.at(-2)[1]) * (p[0] - o.at(-2)[0])) o.pop();
    o.push(p); } return o.slice(0, -1); };
  const hull = [...half(pts), ...half(pts.toReversed())];
  let box = null;
  for (let i = 0; i < hull.length; i++) { // smallest rectangle around the hull
    const [a, b] = [hull[i], hull[(i + 1) % hull.length]], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), s = Math.sin(t);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of hull) { const p = x * c + y * s, q = y * c - x * s; x0 = Math.min(x0, p); x1 = Math.max(x1, p); y0 = Math.min(y0, q); y1 = Math.max(y1, q); }
    if (!box || (x1 - x0) * (y1 - y0) < box.area) box = { area: (x1 - x0) * (y1 - y0), c, s, x0, x1, y0, y1 };
  }
  const { c, s, x0, x1, y0, y1, area } = box, ratio = Math.max(x1 - x0, y1 - y0) / Math.min(x1 - x0, y1 - y0);
  if (ratio < 1.22 || ratio > 1.6 || best.length < area * 0.8) return null; // not card shaped, or two cards
  let q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([p, r]) => [(p * c - r * s + 0.5) * step, (p * s + r * c + 0.5) * step]);
  if (x1 - x0 > y1 - y0) q = [q[1], q[2], q[3], q[0]];
  return q;
}

// Finds cards on any background by their four straight edges. Slower. Returns the likeliest sets of 4 corners, best first.
export function findEdges(px, w, h, max = 10) {
  const step = w / 180, sw = 180, sh = Math.round(h / step), n = sw * sh, small = [0, 1, 2].map(() => new Float32Array(n));
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { // averaging hides carpet and wood grain
    const x0 = (x * step) | 0, x1 = Math.max(x0 + 1, ((x + 1) * step) | 0), y0 = (y * step) | 0, y1 = Math.min(h, Math.max(y0 + 1, ((y + 1) * step) | 0));
    let r = 0, g = 0, b = 0;
    for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const i = (v * w + u) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; }
    const k = (y1 - y0) * (x1 - x0), i = y * sw + x; small[0][i] = r / k; small[1][i] = g / k; small[2][i] = b / k;
  }
  const gx = new Float32Array(n), gy = new Float32Array(n), mag = new Float32Array(n);
  for (let y = 1; y < sh - 1; y++) for (let x = 1; x < sw - 1; x++) for (const c of small) { // the strongest color channel wins
    const i = y * sw + x, tl = c[i - sw - 1], t = c[i - sw], tr = c[i - sw + 1], l = c[i - 1], r = c[i + 1], bl = c[i + sw - 1], b = c[i + sw], br = c[i + sw + 1];
    const u = tr + 2 * r + br - tl - 2 * l - bl, v = bl + 2 * b + br - tl - 2 * t - tr, m = Math.hypot(u, v);
    if (m > mag[i]) { mag[i] = m; gx[i] = u; gy[i] = v; }
  }
  const strong = Math.min(120, Float32Array.from(mag).sort()[(n * 0.8) | 0]) || 1, A = 90, half = Math.ceil(Math.hypot(sw, sh)), votes = new Float32Array(A * 2 * half);
  const cos = [], sin = []; for (let t = 0; t < A; t++) { cos.push(Math.cos((t * Math.PI) / A)); sin.push(Math.sin((t * Math.PI) / A)); }
  for (let y = 1; y < sh - 1; y++) for (let x = 1; x < sw - 1; x++) {
    const i = y * sw + x; if (mag[i] < strong) continue;
    const t0 = Math.round((Math.atan2(gy[i], gx[i]) / Math.PI) * A);
    for (let d = -4; d <= 4; d++) { const t = (t0 + d + 2 * A) % A; votes[t * 2 * half + Math.round(x * cos[t] + y * sin[t]) + half] += Math.min(3, mag[i] / strong); }
  }
  const lines = [];
  for (let k = 0; k < 28; k++) {
    let at = 0; for (let i = 1; i < votes.length; i++) if (votes[i] > votes[at]) at = i;
    if (votes[at] < 25) break;
    const t = (at / (2 * half)) | 0, r = (at % (2 * half)) - half; lines.push({ t, r });
    for (let d = -5; d <= 5; d++) { const wrap = t + d < 0 || t + d >= A, u = (t + d + A) % A, q = wrap ? -r : r; for (let e = -2; e <= 2; e++) { const j = q + e + half; if (j >= 0 && j < 2 * half) votes[u * 2 * half + j] = 0; } }
  }
  const apart = (a, b) => { const d = Math.abs(a.t - b.t); return Math.min(d, A - d) * (180 / A); };
  const cross = (a, b) => { const d = cos[a.t] * sin[b.t] - sin[a.t] * cos[b.t]; return [(a.r * sin[b.t] - b.r * sin[a.t]) / d, (b.r * cos[a.t] - a.r * cos[b.t]) / d]; };
  // How much of the side p to q has an edge running along it, within a pixel.
  const held = (p, q) => {
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len; let got = 0;
    for (let k = 0; k < 40; k++) { const f = 0.05 + (0.9 * k) / 39, x = p[0] + dx * f, y = p[1] + dy * f; let hit = 0;
      for (let o = -1; o <= 1; o++) { const u = Math.round(x + nx * o), v = Math.round(y + ny * o); if (u < 1 || v < 1 || u >= sw - 1 || v >= sh - 1) continue; const i = v * sw + u; if (mag[i] >= strong * 0.6 && Math.abs(gx[i] * nx + gy[i] * ny) > 0.85 * mag[i]) hit = 1; }
      got += hit; }
    return got / 40;
  };
  const pairs = [], found = [];
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) if (apart(lines[i], lines[j]) <= 10) pairs.push([lines[i], lines[j]]);
  for (let i = 0; i < pairs.length; i++) for (let j = i + 1; j < pairs.length; j++) {
    const [a, b] = pairs[i], [c, d] = pairs[j]; if (apart(a, c) < 78 || apart(b, d) < 78) continue;
    let q = [cross(a, c), cross(b, c), cross(b, d), cross(a, d)];
    if (q.some(([x, y]) => x < -4 || y < -4 || x > sw + 4 || y > sh + 4)) continue;
    const L = q.map((p, k) => Math.hypot(q[(k + 1) % 4][0] - p[0], q[(k + 1) % 4][1] - p[1])), s1 = (L[0] + L[2]) / 2, s2 = (L[1] + L[3]) / 2, ratio = Math.max(s1, s2) / Math.min(s1, s2);
    if (Math.min(s1, s2) < 40 || ratio < 1.22 || ratio > 1.6 || Math.min(L[0], L[2]) < 0.8 * Math.max(L[0], L[2]) || Math.min(L[1], L[3]) < 0.8 * Math.max(L[1], L[3])) continue;
    const side = q.map((p, k) => held(p, q[(k + 1) % 4])), low = Math.min(...side); if (low < 0.35) continue;
    if ((q[1][0] - q[0][0]) * (q[2][1] - q[1][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[1][0]) < 0) q.reverse(); // clockwise
    if (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) > Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])) q = [q[1], q[2], q[3], q[0]];
    if ((q[0][1] + q[1][1]) > (q[2][1] + q[3][1])) q = [q[2], q[3], q[0], q[1]];
    found.push({ q, s: side.reduce((x, y) => x + y) + low + Math.sqrt(s1 * s2) / 100 - 2 * Math.abs(ratio - 1.4) });
  }
  found.sort((x, y) => y.s - x.s);
  const out = [];
  for (const { q } of found) { if (out.length === max) break; if (!out.some((o) => o.every((p, k) => Math.hypot(p[0] - q[k][0], p[1] - q[k][1]) < 3.5))) out.push(q); }
  return out.map((q) => q.map((p) => p.map((v) => (v + 0.5) * step)));
}

// Cuts the four-cornered card out of a photo and straightens it. grow > 0 takes in more of the surroundings.
export function flatten(px, w, h, q, { grow = 0, flip = false, size = 1 } = {}) {
  const mid = [0, 1].map((k) => (q[0][k] + q[1][k] + q[2][k] + q[3][k]) / 4);
  let [a, b, c, d] = q.map((p) => p.map((v, k) => mid[k] + (v - mid[k]) * (1 + grow)));
  if (flip) [a, b, c, d] = [c, d, a, b];
  const fw = CARD_W * size, fh = CARD_H * size, out = new Uint8ClampedArray(fw * fh * 4);
  const [ax, ay] = a, [bx, by] = b, [cx, cy] = c, [dx, dy] = d; // plain numbers: this runs hundreds of times a look
  for (let y = 0, o = 0; y < fh; y++) {
    const t = (y + 0.5) / fh, lx = ax * (1 - t) + dx * t, ly = ay * (1 - t) + dy * t, rx = bx * (1 - t) + cx * t, ry = by * (1 - t) + cy * t;
    for (let x = 0; x < fw; x++, o += 4) {
      const s = (x + 0.5) / fw, i = (Math.max(0, Math.min(h - 1, (ly * (1 - s) + ry * s) | 0)) * w + Math.max(0, Math.min(w - 1, (lx * (1 - s) + rx * s) | 0))) * 4;
      out[o] = px[i]; out[o + 1] = px[i + 1]; out[o + 2] = px[i + 2]; out[o + 3] = 255;
    }
  }
  return out;
}

// One photo in, ranked cards out. Returns null when no single card is in view.
export function identify(index, cards, px, w, h) {
  let best = null;
  const attempt = (quad, opts) => {
    const top = search(index, describe(flatten(px, w, h, quad, opts)));
    if (!best || top[0].score > best.top[0].score) best = { top, quad, opts };
  };
  const plainly = findCard(px, w, h);
  if (plainly) { attempt(plainly, {}); attempt(plainly, { flip: true }); }
  if (!best || !sure(cards, best.top)) for (const q of findEdges(px, w, h)) {
    attempt(q, {}); attempt(q, { flip: true });
    if (best.top[0].score > SURE && sure(cards, best.top)) break;
  }
  if (!best) return null;
  const { quad, opts: { flip } } = best;
  for (const grow of [-0.03, 0.03]) attempt(quad, { flip, grow });
  // Straight lines are everywhere, so four edges only count as a card when they look like one.
  return sure(cards, best.top) || plainly ? best : null;
}

// The same search, quicker: a rough look at every card, then a close one at the best few hundred.
let rough = null;
const shrink = (d, o, out, at) => { // brightness in 2 by 2 blocks, then color in 2 by 2 blocks
  for (const [from, w, h] of [[0, LW, LH], [LW * LH, CW, CH], [LW * LH + CW * CH, CW, CH]])
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const i = o + from + y * w + x; out[at++] = d[i] + d[i + 1] + d[i + w] + d[i + w + 1]; }
};
function quick(index, d, k = 12) {
  const n = index.length / DIM, R = DIM / 4, q = new Int16Array(R), s = new Float32Array(n);
  if (rough?.index !== index) { rough = { index, v: new Int16Array(n * R) }; for (let c = 0; c < n; c++) shrink(index, c * DIM, rough.v, c * R); }
  shrink(d, 0, q, 0);
  for (let c = 0, o = 0; c < n; c++) { let t = 0; for (let i = 0; i < R; i++) t += rough.v[o++] * q[i]; s[c] = t; }
  let sum = 0, sq = 0; for (const v of s) { sum += v; sq += v * v; }
  const mean = sum / n, bar = mean + 2.3 * Math.sqrt(sq / n - mean * mean), top = []; // the top 1 in 100 or so
  for (let c = 0; c < n; c++) if (s[c] >= bar || n < 400) top.push({ card: c, score: dot(index, c, d) });
  return top.sort((a, b) => b.score - a.score).slice(0, k);
}

// Every card on the chute, for when a few slide down together. quad is any one card seen there: they all share its track, size and tilt.
// It looks all the way along that track. A card's picture has to be showing, so one hidden underneath can't be read.
export function along(index, cards, px, w, h, quad, first = null) {
  const [a, b, c, d] = quad, X = [b[0] - a[0], b[1] - a[1]], Y = [(d[0] - a[0] + c[0] - b[0]) / 2, (d[1] - a[1] + c[1] - b[1]) / 2];
  const spot = (u, v) => { const x = (a[0] + X[0] * u + Y[0] * v) | 0, y = (a[1] + X[1] * u + Y[1] * v) | 0; return x < 0 || y < 0 || x >= w || y >= h ? -1 : (y * w + x) * 4; };
  const found = first ? [{ ...first, v: 0 }] : [];
  const fits = (v) => spot(0.5, v + 0.03) >= 0 && spot(0.5, v + 0.97) >= 0;
  for (let v = -4; v <= 4; v += 0.05) {
    if (!fits(v) || found.some((f) => Math.abs(f.v - v) < 0.1)) continue;
    const look = ([side, long, tilt, size, flip]) => { // small moves of the same card
      const at = (x, y) => [0, 1].map((k) => a[k] + X[k] * (0.5 + side + x * size) + Y[k] * (v + long + 0.5 + y * size) + tilt * (k ? 1 : -1) * (Y[1 - k] * y + X[1 - k] * x));
      const q = [at(-0.5, -0.5), at(0.5, -0.5), at(0.5, 0.5), at(-0.5, 0.5)];
      const f = flatten(px, w, h, q, { flip, size: 0.5 }); return { quad: q, opts: { flip }, f, d: describe(f, CARD_W / 2, CARD_H / 2) };
    };
    for (const flip of [false, true]) {
      let m = [0, 0, 0, 1, flip], best = look(m); if (contrast(best.f) < 8) continue; // bare cardboard
      let top = quick(index, best.d); if (top[0].score < 0.4) continue;
      const score = (t) => Math.max(...top.slice(0, 6).map(({ card }) => dot(index, card, t.d)));
      let high = score(best);
      for (const [k, by] of [[1, 0.025], [0, 0.04], [1, 0.02], [2, 0.03], [3, 0.04], [1, 0.02], [0, 0.02], [3, 0.03], [2, 0.015], [1, 0.01]]) for (const q of [-by, by]) { const n = [...m]; n[k] += q; const t = look(n), g = score(t); if (g > high) { high = g; best = t; m = n; } }
      top = quick(index, best.d);
      if (clear(cards, top)) found.push({ top, quad: best.quad, opts: best.opts, v: v + m[1] });
    }
  }
  const mid = (f) => f.v + (f.opts.flip ? 0.715 : 0.285), over = (f, o) => mid(f) > o.v && mid(f) < o.v + 1, out = [];
  for (const f of found.sort((x, y) => (y.v === 0) - (x.v === 0) || y.top[0].score - x.top[0].score)) if (!out.some((o) => (f.top[0].score < 0.74 && over(f, o)) || Math.abs(o.v - f.v) < (o.top[0].card === f.top[0].card ? 0.5 : 0.12))) out.push(f);
  return out;
}

// Real photos (test/real.mjs) set these. Foils and sleeves score low, but the right card still leads the next different card by a lot.
const SURE = 0.78, FAIR = 0.64;
// For a card found by guessing where it is: bare cardboard and card text look a bit like lots of cards, a real one only like itself.
const clear = (cards, top) => { const other = top.find((t) => base(cards[t.card]) !== base(cards[top[0].card])) ?? top.at(-1); return top[0].score >= 0.55 && top[0].score - (other?.score ?? 0) >= 0.22; };
const base = (c) => plain(c.name).replace(/ [-(].*/, '');
export function sure(cards, top) {
  const other = top.find((t) => base(cards[t.card]) !== base(cards[top[0].card])) ?? (top.length > 1 ? top.at(-1) : null), lead = top[0].score - (other?.score ?? 0);
  return top[0].score >= SURE ? lead >= 0.02 : top[0].score >= FAIR && lead >= 0.1;
}
// Watches a live camera. Give it every look (from identify); it gives back a look when that card should be counted.
// Two looks have to agree. A card counts again only after the view has been empty for a moment.
export function watcher(cards) {
  let counted = null, last = null, same = 0, empty = 0, blurry = 0;
  return (hit) => {
    if (!hit) { if (++empty >= 4) { counted = null; last = null; } blurry = 0; return null; }
    empty = 0;
    if (!sure(cards, hit.top)) { // a card is there but can't be read: give it a while, then let the last bin have it
      if (++blurry < 12 || counted) return null;
      counted = hit.top; return hit;
    }
    blurry = 0;
    const id = hit.top[0].card; same = id === last ? same + 1 : 1; last = id;
    const near = (top) => top.filter((t) => t.score >= top[0].score - LOOKALIKE).map((t) => t.card);
    if (same < 2 || (counted && near(counted).some((c) => near(hit.top).includes(c)))) return null;
    counted = hit.top; return hit;
  };
}
const LOOKALIKE = 0.04; // cards this close to the best are treated as possibly the same art

// A setup is a list of up to 9 bins, checked top to bottom: a card goes in the first one it fits.
// A bin's filled-in fields must all fit. One with none filled in takes nothing. The last bin takes the rest.
// strict: a card that could belong in two bins goes in the last one.
export const MAX_BINS = 9;
export const SETUPS = [
  { name: 'First pass', strict: false, bins: [
    { name: 'My collection', names: 'Rotom, Psyduck, Mimikyu, Morpeko, Pikachu, Maushold, Poke Ball Pattern, Master Ball Pattern, (Poke Ball)' },
    { name: 'Full art', kind: 'Full art', max: 5 }, { name: 'Foil', kind: 'Foil', max: 5 },
    { name: 'Energy', kind: 'Energy', max: 5 }, { name: 'Trainer', kind: 'Trainer', max: 5 },
    { name: '$1 to $5', min: 1, max: 5 }, { name: 'Garbage', max: 1 }, { name: 'Good stuff', min: 5 }, { name: 'Check me' }] },
  { name: 'Good pile', strict: true, bins: [
    { name: 'Future bets' }, { name: '$100 and up', min: 100 }, { name: '$50 to $100', min: 50, max: 100 }, { name: '$20 to $50', min: 20, max: 50 },
    { name: '$10 to $20', min: 10, max: 20 }, { name: '$5 to $10', min: 5, max: 10 }, { name: 'Under $5', max: 5 }, { name: 'Check me' }] },
  { name: 'By energy', strict: false, bins: [
    ...['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal'].map((t) => ({ name: t, types: t })), { name: 'Other' }] },
];
// Capitals, accents and curly quotes never matter.
export const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('’', "'").trim();
const words = (s) => (s ?? '').split(',').map(plain).filter(Boolean);
// "Pikachu+" is Pikachu and what it evolves into, "Pikachu-" is it and what it evolves from, "Pikachu+-" is the whole line.
const known = new Map();
export function expand(names) {
  names ??= '';
  if (!known.has(names)) known.set(names, [...new Set(words(names).flatMap((w) => {
    const [, name, sign] = /^(.*?)\s*([+-]*)$/.exec(w.replace('±', '+-')), out = [name];
    if (sign.includes('-')) for (let n = from[name]; n; n = from[n]) out.unshift(n);
    if (sign.includes('+')) for (const line = [name]; line.length;) {
      const n = line.shift(); if (n !== name) out.push(n);
      line.push(...Object.keys(from).filter((k) => from[k] === n));
    }
    return out;
  }))]);
  return known.get(names);
}
// Everyone in a Pokémon's evolution family, earliest first. Just itself if it doesn't evolve.
export function family(name) {
  let root = plain(name);
  while (from[root]) root = from[root];
  const all = [root];
  for (const n of all) all.push(...Object.keys(from).filter((k) => from[k] === n));
  return all;
}
const proper = new Map(POKEMON.map((n) => [plain(n), n]));
export const evolvesFrom = (name) => proper.get(from[plain(name)]) ?? '';
export const properName = (name) => proper.get(plain(name)) ?? name.replace(/(^|[\s(-])\p{L}/gu, (m) => m.toUpperCase());
// Pokémon whose name starts with, then contains, what was typed.
export function suggest(typed, max = 6) {
  const t = plain(typed.replace(/[\s+±-]+$/, '')); if (!t) return [];
  const hits = [...proper.keys(), 'poke ball pattern', 'master ball pattern', 'energy symbol pattern'].filter((n) => n.includes(t));
  return hits.sort((a, b) => !a.startsWith(t) - !b.startsWith(t) || a.length - b.length).slice(0, max);
}
// Set names with what was typed somewhere in them, in the card list's order: newest first.
export const setsLike = (cards, typed) => { const t = plain(typed); return t ? [...new Set(cards.map((c) => c.set))].filter((s) => plain(s).includes(t)) : []; };
const letter = (ch) => /\p{L}/u.test(ch ?? '');
// Whole words only, so Mew doesn't catch Mewtwo.
function hasName(text, name) {
  for (let i = text.indexOf(name); i >= 0; i = text.indexOf(name, i + 1))
    if (!(letter(name[0]) && letter(text[i - 1])) && !(letter(name.at(-1)) && letter(text[i + name.length]))) return true;
  return false;
}
export function fits(bin, c, value) {
  const names = expand(bin.names), types = words(bin.types), priced = bin.min != null || bin.max != null;
  if (!names.length && !types.length && !bin.kind && !bin.sets?.length && !priced) return false;
  return (!bin.sets?.length || bin.sets.includes(c.set)) && (!names.length || names.some((n) => hasName(plain(c.name), n)))
    && (!types.length || types.some((t) => c.type.toLowerCase().split(' ').includes(t) || c.name.toLowerCase().includes(`${t} energy`)))
    && (!bin.kind || kinds(c).includes(bin.kind))
    && (!priced || (value != null && value >= (bin.min ?? 0) && value < (bin.max ?? Infinity)));
}

// Lists saved before there was a Check me bin: Good stuff was holding both.
export function modern(setup) {
  const end = setup.bins.at(-1);
  if (end.name === 'Good stuff' && end.min == null && !setup.guess && setup.bins.length < MAX_BINS) { end.min = 5; setup.bins.push({ name: 'Check me' }); }
  return setup;
}

// Every kind a card counts as: a foil trainer is both, and the order of the bins decides.
// "Foil" means it's only sold as a holo. A photo can't show whether a card that comes both ways is the shiny one.
export function kinds(c) {
  const modern = /^(SV|ME)\d*:/.test(c.set), printings = Object.keys(c.prices), out = [];
  if (/full art|alternate|secret/i.test(c.name) || /Illustration|Secret|Hyper|Rainbow|Shiny Ultra|Black White Rare/.test(c.rarity) || (modern && c.rarity === 'Ultra Rare')) out.push('Full art');
  if (/Energy/.test(c.type)) out.push('Energy');
  else if (/Trainer|Supporter|Item|Stadium|Tool|Technical Machine/.test(c.type)) out.push('Trainer');
  if (printings.length && printings.every((p) => /Holofoil/.test(p))) out.push('Foil');
  return out;
}

// The plainest printing is the likely one: a photo can't tell a reverse holo or a first edition apart.
export function price(c) {
  const p = c.prices;
  return p.Normal ?? p.Holofoil ?? p.Unlimited ?? p['Unlimited Holofoil'] ?? Object.values(p)[0] ?? null;
}

const isEmpty = (b) => !words(b.names).length && !words(b.types).length && !b.kind && !b.sets?.length && b.min == null && b.max == null;
// What's wrong with where bin i sits, if anything: nothing can reach it because of its rule or a bin above it.
export function blocked(bins, i) {
  const b = bins[i];
  if (i === bins.length - 1) return '';
  if (isEmpty(b)) return 'Empty for now. Tap to say what goes in it.';
  if (b.min != null && b.max != null && b.min >= b.max) return 'Gets nothing: its lowest price is above its highest.';
  const all = (mine, theirs, same) => !mine.length || (theirs.length > 0 && theirs.every((t) => mine.some((m) => same(t, m))));
  const above = bins.slice(0, i).find((a) => !isEmpty(a) && all(expand(a.names), expand(b.names), hasName) && all(words(a.types), words(b.types), (t, m) => t === m)
    && (!a.kind || a.kind === b.kind) && all(a.sets ?? [], b.sets ?? [], (t, m) => t === m)
    && ((a.min == null && a.max == null) || ((b.min != null || b.max != null) && (a.min ?? 0) <= (b.min ?? 0) && (a.max ?? Infinity) >= (b.max ?? Infinity))));
  return above ? `Gets nothing: ${above.name} is higher up and takes all of these first. Drag this one above it.` : '';
}

// Stamped, store-only and special foil versions share the regular card's picture and number, and a photo can't tell them apart.
// The regular one is by far the likeliest, so that's the one it gets called. The others stay in the running as a maybe.
const SPECIAL = /Prize Pack|Exclusives|Miscellaneous|Promo|Battle Academy|Trick or Trade|League|Championship|Jumbo/;
const oddness = (c) => (SPECIAL.test(c.set) ? 2 : 0) + (/[([]/.test(c.name.replace(/\(\d+\)/, '')) ? 1 : 0), digits = (c) => String(c.number).replace(/^0+(?=\d)/, '');
export function regular(cards, card, ruledOut = []) {
  if (!oddness(card) || !(String(card.number).includes('/') || /Energy/.test(card.name))) return card; // a number like 12 is used by too many sets
  const same = cards.filter((c) => digits(c) === digits(card) && base(c) === base(card) && oddness(c) < oddness(card) && !(c.set === card.set && ruledOut.includes(cards.indexOf(c))));
  return same.sort((a, b) => oddness(a) - oddness(b) || (b.set === card.set) - (a.set === card.set))[0] ?? card;
}

// Doubt: a card that might be a valuable version goes in the last bin, for a person to look at. With guess on, there's no bin
// for that: it goes where its likeliest version goes, and the reason still comes back so the list can warn about it.
export function decide(cards, result, { bins, strict, guess }) {
  const [top] = result.top, seen = cards[top.card], card = result.top.length > 1 ? regular(cards, seen, result.ruledOut) : seen, last = bins.at(-1).name; // one on its own was picked by a person
  const maybe = [...new Set([card, ...result.top.filter((t) => t.score >= top.score - LOOKALIKE).map((t) => cards[t.card])])];
  // Poké Ball and other pattern versions share the plain card's set, number and often its picture.
  if (card.number) maybe.push(...cards.filter((c) => c.number === card.number && c.set === card.set && !maybe.includes(c) && !result.ruledOut?.includes(cards.indexOf(c))));
  if (!sure(cards, result.top)) return { bin: last, why: "Can't tell which card this is", card: null, value: null, score: top.score, maybe };
  // A bin that asks for cards by name also gets a card that might be one of them, for a person to look at.
  // Same for sets, unless the likely set has a bin of its own.
  const home = bins.slice(0, -1).find((b) => fits(b, card, price(card)));
  const hunted = bins.slice(0, -1).find((b) => b === home || ((words(b.names).length || (b.sets?.length && !home?.sets?.length)) && maybe.some((c) => fits(b, c, price(c)))));
  if (hunted && !fits(hunted, card, price(card))) return { bin: hunted.name, why: `Might be ${maybe.find((c) => fits(hunted, c, price(c))).name}. Check it.`, card, value: price(card), score: top.score, maybe };
  if (hunted?.sets?.length) { const other = maybe.find((c) => c.set !== card.set); return { bin: hunted.name, why: other ? `Might be from ${other.set}. Check it.` : '', card, value: price(card), score: top.score, maybe }; }
  const place = (c, v) => (bins.slice(0, -1).find((b) => fits(b, c, v)) ?? bins.at(-1)).name;
  const value = price(card), likely = place(card, value);
  const could = new Set(maybe.flatMap((c) => { const p = Object.values(c.prices).filter((v) => v != null); return (p.length ? p : [null]).map((v) => place(c, v)); }));
  const prized = bins.filter((b) => b.min != null && b.max == null).map((b) => b.name);
  const doubt = likely !== last && (could.has(last) || prized.some((n) => n !== likely && could.has(n)) || (strict && could.size > 1));
  const why = doubt ? `Looks like ${likely}, but another version of it might not be` : value == null && likely === last ? 'No price for it' : '';
  return { bin: doubt && !guess ? last : likely, why, card, value, score: top.score, maybe };
}
