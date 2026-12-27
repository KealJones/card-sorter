// Asks tcgcsv.com, a free daily copy of TCGplayer's Pokémon prices, with a few retries.
const base = 'https://tcgcsv.com/tcgplayer/3';
export const get = async (path) => {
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
