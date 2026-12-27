import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIM, SETUPS, decide, describe, findCard, search } from '../public/core.js';
const C = (name, prices, more = {}) => ({ name, set: 'Base Set', number: '1', rarity: 'Common', type: 'Fire', prices, ...more });
const bin = (list, pass = 'first', score = 0.95) => decide(list, { top: list.map((_, card) => ({ card, score })) }, SETUPS[{ first: 0, good: 1, energy: 2 }[pass]]).bin;
test('first pass', () => {
  assert.equal(bin([C('a', { Normal: 0.99 })]), 'Garbage');
  assert.equal(bin([C('a', { Normal: 1 })]), '$1 to $5');
  assert.equal(bin([C('a', { Normal: 5 })]), 'Good stuff');
  assert.equal(bin([C('a', { Holofoil: 2 })]), 'Foil');
  assert.equal(bin([C('a', { Holofoil: 2 }, { rarity: 'Illustration Rare' })]), 'Full art');
  assert.equal(bin([C('a', { Normal: 0.1 }, { type: 'Supporter' })]), 'Trainer');
  assert.equal(bin([C('a', { Normal: 0.1 }, { type: 'Basic Energy' })]), 'Energy');
});
test('a card that could be valuable never goes in a cheap pile', () => {
  assert.equal(bin([C('a', { Normal: 0.5, 'Reverse Holofoil': 40 })]), 'Good stuff');
  assert.equal(bin([C('a', { Normal: 0.5 }), C('b', { Normal: 60 })]), 'Good stuff');
  assert.equal(bin([C('a', {})]), 'Good stuff');
  assert.equal(bin([C('a', { Normal: 0.1 })], 'first', 0.3), 'Good stuff');
});
test('good pile', () => {
  for (const [v, want] of [[5, '$5 to $10'], [10, '$10 to $20'], [20, '$20 to $50'], [50, '$50 to $100'], [100, '$100 and up'], [2, 'Under $5']]) assert.equal(bin([C('a', { Normal: v })], 'good'), want);
  assert.equal(bin([C('a', { Normal: 6, 'Reverse Holofoil': 30 })], 'good'), 'Check me');
});
test('no card, no answer; a card matches itself', () => {
  const px = new Uint8ClampedArray(720 * 960 * 4).fill(30);
  assert.equal(findCard(px, 720, 960), null);
  const card = Uint8ClampedArray.from({ length: 200 * 280 * 4 }, (_, i) => (i * 7919) % 251 ^ (i >> 9));
  const d = describe(card); assert.equal(d.length, DIM);
  assert.ok(search(d, d)[0].score > 0.95);
});
test('collection and energy setups', () => {
  assert.equal(bin([C('Surfing Pikachu', { Normal: 0.2 })]), 'My collection');
  assert.equal(bin([C('Charmander', { Normal: 0.2 })], 'energy'), 'Fire');
  assert.equal(bin([C('Metal Energy', { Normal: 0.2 }, { type: 'Basic Energy' })], 'energy'), 'Metal');
  assert.equal(bin([C('Potion', { Normal: 0.2 }, { type: 'Item' })], 'energy'), 'Other');
});
