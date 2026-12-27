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

// Who evolves from whom, for names like "Pikachu+". From PokeAPI's open data.
const table = async (f) => { const r = await fetch(`https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/${f}.csv`); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`);
  const [head, ...rows] = (await r.text()).trim().split('\n').map((l) => l.trim().split(',')); return rows.map((v) => Object.fromEntries(head.map((h, i) => [h, v[i]]))); };
const english = new Map((await table('pokemon_species_names')).filter((n) => n.local_language_id === '9').map((n) => [n.pokemon_species_id, n.name.replace(/[♀♂]/, '').trim()]));
const key = (n) => n.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('’', "'");
const from = Object.fromEntries((await table('pokemon_species')).filter((s) => s.evolves_from_species_id).map((s) => [key(english.get(s.id)), key(english.get(s.evolves_from_species_id))]));
if (Object.keys(from).length < 400) throw new Error('evolution list looks too short, not replacing it');
writeFileSync('public/evolutions.js', `// Made by fetch.mjs. Each Pokémon and the one it evolves from, then every Pokémon's name.\nexport default ${JSON.stringify(from, null, 1)};\nexport const POKEMON = ${JSON.stringify([...new Set(english.values())].sort())};\n`);
