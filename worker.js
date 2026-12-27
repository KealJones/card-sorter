// Serves public/ and passes price requests to tcgcsv.com, which a web page isn't allowed to call directly.
export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (!/^\/api\/(groups|\d{1,7}\/prices)$/.test(pathname)) return new Response('Not found', { status: 404 });
    const r = await fetch(`https://tcgcsv.com/tcgplayer/3/${pathname.slice(5)}`, { headers: { 'User-Agent': 'card-sorter/0.1' }, cf: { cacheTtl: 3600, cacheEverything: true } });
    return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json' } });
  },
};
