import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decide } from '../public/core.js';
import { compare, narrow, twins } from '../public/twins.js';
// A made-up card: the same speckle everywhere, plus a mark at the bottom left that depends on which one it is.
function card(mark, w = 500, h = 700) {
  const px = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = (x * 500) / w | 0, Y = (y * 700) / h | 0, inside = X >= 60 && X < 130 && Y >= 648 && Y < 672;
    const v = inside ? ((X * (mark + 2) + Y * (5 - mark)) % 23 < 9 ? 30 : 220) : ((X >> 2) * 7919 ^ (Y >> 2) * 104729) % 17 < 5 ? 90 : 210;
    px.fill(v, (y * w + x) * 4, (y * w + x) * 4 + 3);
  }
  return { px, w, h };
}
test('the version is told apart by the print at the bottom', () => {
  const a = card(0), b = card(1), corners = ({ w, h }) => [[4, 3], [w + 4, 3], [w + 4, h + 3], [4, h + 3]]; // a little off, like a real photo
  for (const [i, mine] of [a, b].entries()) { const fit = compare({ ...mine, quad: corners(mine) }, [a, b]); assert.ok(fit[i] > fit[1 - i] + 0.1, fit.join()); }
  assert.deepEqual(compare({ ...a, quad: corners(a) }, [a, a]), [0, 0]); // nothing to tell them apart by
});
test('only what fits stays, and a ruled out version stops being a worry', () => {
  const C = (name, Normal, number = '59/78') => ({ name, set: 'GO', number, rarity: 'Common', type: 'Colorless', prices: { Normal } });
  const cards = [C('Bidoof', 0.2), C('Bidoof (Peelable Ditto)', 21), C('Numel', 0.2, '13/78')], hit = { top: [{ card: 1, score: 0.95 }, { card: 0, score: 0.94 }, { card: 2, score: 0.4 }] };
  assert.deepEqual(twins(cards, hit.top), [1, 0]);
  const bin = (h) => decide(cards, h, { bins: [{ name: 'Garbage', max: 1 }, { name: 'Good stuff', min: 5 }, { name: 'Check me' }] }).bin;
  assert.equal(bin(narrow(hit, [1, 0], [0.8, 0.3])), 'Good stuff');
  assert.equal(bin(narrow(hit, [1, 0], [0.3, 0.8])), 'Garbage');
  assert.equal(bin(narrow(hit, [1, 0], [0.7, 0.75])), 'Check me');
  assert.equal(narrow(hit, [1, 0], [0.05, 0]), hit);
});
