import assert from 'node:assert/strict';
import { test } from 'node:test';
import { add, fromFile, remove, toFile } from '../public/collection.js';
test('copies come and go, and a saved file keeps the price at each scan', () => {
  const own = {}, day = Date.parse('2026-12-26T00:00:00Z');
  add(own, 4, 1.5, false, day); add(own, 4, 2, true, day + 1000); add(own, 9, null, false, day); remove(own, 9);
  assert.deepEqual(own, { 4: { scans: [{ at: day, price: 1.5 }, { at: day + 1000, price: 2 }], unsure: 1 } });
  const file = toFile(own, new Map([[4, { name: 'Eevee' }]]), () => 7);
  assert.deepEqual([file.cards[0].name, file.cards[0].count, file.cards[0].priceNow, file.cards[0].scans[0].price], ['Eevee', 2, 7, 1.5]);
  assert.deepEqual(fromFile(JSON.stringify(file)), own);
  remove(own, 4, true); assert.deepEqual(own[4], { scans: [{ at: day, price: 1.5 }], unsure: 0 });
});
test('a wrong or damaged file is refused', () => {
  for (const bad of ['nope', '{}', '[]', '{"format":"card-sorter collection","cards":[{"id":4,"scans":[{"at":"x"}]}]}']) assert.throws(() => fromFile(bad));
});
