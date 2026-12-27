// Turns cache/ into the two files the page loads: public/cards.json and public/index.bin.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { CARD_H, CARD_W, DIM, describe } from './public/core.js';
const cards = JSON.parse(readFileSync('cache/cards.json')).filter((c) => existsSync(`cache/img/${c.id}.jpg`));
const rows = new Array(cards.length);
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let i; (i = next++) < cards.length; ) {
    try {
      rows[i] = describe(await sharp(`cache/img/${cards[i].id}.jpg`).resize(CARD_W, CARD_H, { fit: 'fill' }).ensureAlpha().raw().toBuffer());
    } catch { /* unreadable picture: leave the card out */ }
  }
}));
const good = cards.filter((_, i) => rows[i]);
const index = new Int8Array(good.length * DIM);
rows.filter(Boolean).forEach((r, i) => index.set(r, i * DIM));
writeFileSync('public/index.bin', index);
writeFileSync('public/cards.json', `[\n${good.map((c) => JSON.stringify(c)).join(',\n')}\n]\n`);
console.log(good.length, 'cards indexed,', cards.length - good.length, 'unreadable');
