// How well does the page's own code do on pretend photos? node test/measure.mjs [cards]
import { readFileSync } from 'node:fs';
import { SETUPS, decide, identify, price } from '../public/core.js';
import { fakePhoto, random } from './fake-photo.mjs';
const cards = JSON.parse(readFileSync('public/cards.json')), index = new Int8Array(readFileSync('public/index.bin'));
const N = +process.argv[2] || 300, rnd = random(7);
const t = { none: 0, exact: 0, sameName: 0, wrong: 0, unsure: 0, cheapMiss: 0, pricey: 0 }, right = [], stranger = []; let ms = 0;
for (let i = 0; i < N; i++) {
  const c = (rnd() * cards.length) | 0, f = await fakePhoto(`cache/img/${cards[c].id}.jpg`, rnd);
  const t0 = performance.now(), hit = identify(index, cards, f.px, f.w, f.h); ms += performance.now() - t0;
  if (!hit) { t.none++; continue; }
  const got = cards[hit.top[0].card], d = decide(cards, hit, SETUPS[0]);
  const base = (n) => n.replace(/ [-(].*/, '');
  if (hit.top[0].card === c) t.exact++; else if (base(got.name) === base(cards[c].name)) t.sameName++; else { t.wrong++; }
  if (d.why) t.unsure++;
  if (price(cards[c]) >= 5) { t.pricey++; if (!['Good stuff', 'My collection'].includes(d.bin)) { t.cheapMiss++; console.log('MISS', cards[c].name, cards[c].set, price(cards[c]), '->', got.name, got.set, d.bin, d.score.toFixed(2)); } }
  if (hit.top[0].card === c) right.push(hit.top[0].score);
  // Pretend this card isn't in the list: how good does the best wrong card look?
  const other = hit.top.find((q) => base(cards[q.card].name) !== base(cards[c].name)); if (other) stranger.push(other.score);
}
const pct = (a, p) => a.sort((x, y) => x - y)[Math.floor(a.length * p)]?.toFixed(2);
console.log(N, 'photos', t, `${(ms / N).toFixed(0)} ms each`);
console.log('score when right: 1%', pct(right, 0.01), '5%', pct(right, 0.05), '50%', pct(right, 0.5), '| best different card: 50%', pct(stranger, 0.5), '95%', pct(stranger, 0.95), '99%', pct(stranger, 0.99));
