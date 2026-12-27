// The digital collection. own is { cardId: { scans: [{ at, price }], unsure } }: one scan per copy,
// with the time and the price that day. unsure counts copies that were only a best guess.
export function add(own, id, price, unsure = false, at = Date.now()) {
  const c = own[id] ??= { scans: [], unsure: 0 };
  c.scans.push({ at, price }); if (unsure) c.unsure++;
}
export function remove(own, id, unsure = false) { // takes away the newest copy
  const c = own[id]; if (!c) return;
  c.scans.pop(); c.unsure = Math.max(0, Math.min(c.unsure - (unsure ? 1 : 0), c.scans.length));
  if (!c.scans.length) delete own[id];
}

export function toFile(own, byId, price) {
  return { format: 'card-sorter collection', version: 1, saved: new Date().toISOString(),
    cards: Object.entries(own).map(([id, { scans, unsure }]) => { const c = byId.get(+id); return { id: +id, name: c?.name, set: c?.set, number: c?.number, rarity: c?.rarity, type: c?.type, count: scans.length, unsure,
      priceNow: c ? price(c) : null, scans: scans.map((s) => ({ at: new Date(s.at).toISOString(), price: s.price })) }; }) };
}

export function fromFile(text) {
  let f; try { f = JSON.parse(text); } catch { throw new Error("That file isn't a saved collection."); }
  if (f?.format !== 'card-sorter collection' || !Array.isArray(f.cards)) throw new Error("That file isn't a saved collection.");
  const own = {}, whole = (v) => Number.isSafeInteger(v) && v >= 0;
  for (const c of f.cards) {
    const scans = Array.isArray(c?.scans) ? c.scans.map((s) => ({ at: Date.parse(s?.at), price: s?.price ?? null })) : [];
    if (!whole(c?.id) || !whole(c.unsure ?? 0) || !scans.length || scans.some((s) => !whole(s.at) || (s.price !== null && !(s.price >= 0 && Number.isFinite(s.price))))) throw new Error('Something in that file is damaged, so nothing was loaded.');
    own[c.id] = { scans, unsure: Math.min(c.unsure ?? 0, scans.length) };
  }
  return own;
}
