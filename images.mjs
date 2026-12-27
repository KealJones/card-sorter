// Downloads one small picture per card into cache/img/. Rerun to pick up new cards; existing pictures are kept.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
mkdirSync('cache/img', { recursive: true });
const todo = JSON.parse(readFileSync('cache/cards.json')).filter((c) => !existsSync(`cache/img/${c.id}.jpg`));
let failed = 0;
await Promise.all(Array.from({ length: 16 }, async () => {
  for (let c; (c = todo.pop()); ) {
    try {
      const r = await fetch(`https://tcgplayer-cdn.tcgplayer.com/product/${c.id}_200w.jpg`, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(r.status);
      writeFileSync(`cache/img/${c.id}.jpg`, Buffer.from(await r.arrayBuffer()));
    } catch { failed++; }
  }
}));
console.log('done,', failed, 'failed');
