// Writes today's prices to public/prices.json, which the page's "Update prices" button reads. GitHub runs this once a day.
import { readFileSync, writeFileSync } from 'node:fs';
import { get } from './tcgcsv.mjs';
const mine = new Set(JSON.parse(readFileSync('public/cards.json')).map((c) => c.id)), prices = {};
for (const { groupId } of await get('groups')) for (const p of await get(`${groupId}/prices`))
  if (mine.has(p.productId)) (prices[p.productId] ??= {})[p.subTypeName] = p.marketPrice ?? p.midPrice;
const n = Object.keys(prices).length;
if (n < mine.size * 0.9) throw new Error(`only ${n} prices for ${mine.size} cards, not using them`);
writeFileSync('public/prices.json', JSON.stringify({ date: Date.now(), prices }));
console.log(n, 'cards priced');
