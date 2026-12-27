// Downloads the card list and prices (tcgcsv.com, a daily TCGplayer mirror) into cache/.
import { mkdirSync, writeFileSync } from 'node:fs';
const base = 'https://tcgcsv.com/tcgplayer/3';
const get = async (path) => {
  for (let tries = 0; ; tries++) {
    try {
      const r = await fetch(`${base}/${path}`, { headers: { 'User-Agent': 'card-sorter/0.1' } });
      if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
      return (await r.json()).results;
    } catch (e) {
      if (tries === 3) throw e;
      await new Promise((ok) => setTimeout(ok, 1000 * 2 ** tries));
    }
  }
};
const cards = [];
for (const { groupId, name: set } of await get('groups')) {
  const [products, prices] = await Promise.all([get(`${groupId}/products`), get(`${groupId}/prices`)]);
  const byId = Map.groupBy(prices, (p) => p.productId);
  for (const p of products) {
    const x = Object.fromEntries(p.extendedData.map((d) => [d.name, d.value]));
    if (!x.Rarity || x.Rarity === 'Code Card' || !p.imageCount) continue; // sealed boxes, code cards, no picture
    cards.push({ id: p.productId, name: p.name, set, number: x.Number ?? '', rarity: x.Rarity, type: x['Card Type'] ?? '',
      prices: Object.fromEntries((byId.get(p.productId) ?? []).map((q) => [q.subTypeName, q.marketPrice ?? q.midPrice])) });
  }
}
if (cards.length < 10000) throw new Error(`only ${cards.length} cards, refusing to replace the list`);
mkdirSync('cache', { recursive: true });
writeFileSync('cache/cards.json', JSON.stringify(cards));
console.log(cards.length, 'cards');
