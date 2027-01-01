import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIM, SETUPS, along, blocked, decide, describe, expand, family, fits, findCard, modern, properName, regular, search, setsLike, suggest, watcher } from '../public/core.js';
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
  assert.equal(bin([C('a', { Normal: 0.5, 'Reverse Holofoil': 40 })]), 'Check me');
  assert.equal(bin([C('a', { Normal: 0.5 }), C('b', { Normal: 60 })]), 'Check me');
  assert.equal(bin([C('a', {})]), 'Check me');
  assert.equal(bin([C('a', { Normal: 0.1 })], 'first', 0.3), 'Check me');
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
test('the first match wins, and a bin nothing can reach says so', () => {
  const bins = [{ name: 'Fifty', min: 50 }, { name: 'Five', min: 5 }, { name: 'Pikachu', names: 'Pikachu' }, { name: 'Rest' }];
  const put = (list) => decide([C('Pikachu', { Normal: 60 })], { top: [{ card: 0, score: 1 }] }, { bins: list }).bin;
  assert.equal(put(bins), 'Fifty');
  assert.equal(put([bins[2], bins[0], bins[1], bins[3]]), 'Pikachu');
  assert.equal(blocked(bins, 1), '');
  assert.match(blocked([bins[1], bins[0], bins[3]], 1), /Five is higher up/);
  assert.match(blocked([{ name: 'New' }, bins[3]], 0), /Empty/);
  for (const s of SETUPS) s.bins.forEach((b, i) => assert.ok(b.name === 'Future bets' || !blocked(s.bins, i), b.name));
});
test('a foil trainer goes to whichever bin is higher', () => {
  const card = C('Shiny Potion', { Holofoil: 1 }, { type: 'Item' }), foil = { name: 'Foil', kind: 'Foil' }, trainer = { name: 'Trainer', kind: 'Trainer' };
  const put = (...bins) => decide([card], { top: [{ card: 0, score: 1 }] }, { bins: [...bins, { name: 'Rest' }] }).bin;
  assert.equal(put(foil, trainer), 'Foil');
  assert.equal(put(trainer, foil), 'Trainer');
});
test('a card that also comes with a Poke Ball pattern goes to the bin looking for them', () => {
  const list = [C('Eevee', { Normal: 0.1 }, { number: '5' }), C('Eevee (Poke Ball Pattern)', { Holofoil: 2 }, { number: '5' }), C('Oddish', { Normal: 0.1 }, { number: '6' })];
  const put = (card) => decide(list, { top: [{ card, score: 1 }] }, SETUPS[0]);
  assert.equal(put(0).bin, 'My collection'); assert.match(put(0).why, /Poke Ball Pattern/);
  assert.equal(put(2).bin, 'Garbage');
});
test('plus and minus follow evolutions', () => {
  assert.deepEqual(expand('Pikachu'), ['pikachu']);
  assert.deepEqual(expand('Pikachu+'), ['pikachu', 'raichu']);
  assert.deepEqual(expand('Pikachu-'), ['pichu', 'pikachu']);
  assert.deepEqual(expand('Charmeleon +-'), ['charmander', 'charmeleon', 'charizard']);
  assert.deepEqual(expand('Wartortle±'), ['squirtle', 'wartortle', 'blastoise']);
  for (const same of ['wartortle-+', 'WARTORTLE +-', 'wArToRtLe±']) assert.deepEqual(expand(same), ['squirtle', 'wartortle', 'blastoise']);
  assert.ok(['Squirtle', 'Blastoise VMAX', 'Mega Blastoise ex', 'Blastoise V'].every((n) => fits({ names: 'Wartortle+-' }, C(n, {}), 1)));
  assert.equal(expand('Eevee+').length, 9);
  assert.deepEqual(expand('Tandemaus+, Rotom'), ['tandemaus', 'maushold', 'rotom']);
  assert.deepEqual(expand('Porygon-Z, Ho-Oh, Nobody+'), ['porygon-z', 'ho-oh', 'nobody']);
});
test('names match whole words', () => {
  const has = (names, card) => fits({ names }, C(card, {}), 1);
  assert.ok(has('Mew', 'Mew ex')); assert.ok(!has('Mew', 'Mewtwo'));
  assert.ok(has('Pikachu+', "Lt. Surge's Raichu")); assert.ok(has('(Poke Ball)', 'Eevee (Poke Ball)'));
});
test('the picker finds Pokémon and their families', () => {
  assert.equal(suggest('wart')[0], 'wartortle'); assert.equal(suggest('mew')[0], 'mew'); assert.equal(suggest('flabe')[0], 'flabebe');
  assert.deepEqual(family('Blastoise'), ['squirtle', 'wartortle', 'blastoise']); assert.deepEqual(family('Rotom'), ['rotom']);
  assert.equal(properName('ho-oh'), 'Ho-Oh'); assert.equal(properName('mr. mime'), 'Mr. Mime');
  assert.ok(fits({ names: 'poke ball pattern' }, C('Eevee (Poké Ball Pattern)', {}), 1));
});
test('the live camera counts a card once, however shaky, and again after it leaves', () => {
  const list = [C('Eevee', {}), C('Oddish', {}), C('Eevee', {})], see = (...t) => ({ top: t.map(([card, score]) => ({ card, score })) });
  const eevee = see([0, 0.9], [2, 0.89], [1, 0.3]), reprint = see([2, 0.9], [0, 0.89], [1, 0.3]), oddish = see([1, 0.9], [0, 0.3]), blur = see([1, 0.4], [0, 0.39]);
  const run = (looks) => { const w = watcher(list); return looks.map(w).filter(Boolean).map((h) => h.top[0].card); };
  const times = (n, x) => Array(n).fill(x);
  assert.deepEqual(run([eevee]), []);                                                         // one look isn't enough
  assert.deepEqual(run([eevee, eevee, null, eevee, blur, eevee, reprint, reprint]), [0]);      // wobble, blur and same-art reprints
  assert.deepEqual(run([eevee, eevee, oddish, oddish, oddish]), [0, 1]);                       // swapped without a gap
  assert.deepEqual(run([eevee, eevee, ...times(4, null), eevee, eevee]), [0, 0]);              // a second copy
  assert.deepEqual(run([...times(20, blur), ...times(4, null), eevee, eevee]), [1, 0]);        // unreadable: counted once, then moves on
});
test('a bin can ask for whole sets', () => {
  const list = [C('Ponyta', { Normal: 0.2 }), C('Ponyta', { Normal: 9 }, { set: 'Base Set 2' }), C('Scyther', { Normal: 0.2 }, { set: 'Jungle' })];
  const put = (bins, ...cards) => decide(list, { top: [...cards.map((card) => ({ card, score: 1 })), { card: cards.includes(2) ? 0 : 2, score: 0.3 }] }, { bins: [...bins, { name: 'Rest' }] });
  const base = { name: 'Base', sets: ['Base Set'] }, two = { name: 'Two', sets: ['Base Set 2'] }, cheap = { name: 'Cheap', max: 1 };
  assert.equal(put([base, cheap], 0).bin, 'Base'); assert.equal(put([base, cheap], 2).bin, 'Cheap');
  assert.equal(put([{ ...base, max: 0.1 }, cheap], 0).bin, 'Cheap');
  // The same picture in two sets: the likely one wins, and it says to check.
  assert.equal(put([two, base], 0, 1).bin, 'Base'); assert.match(put([two, base], 0, 1).why, /Base Set 2/);
  assert.equal(put([two, cheap], 0, 1).bin, 'Two');
  assert.match(blocked([base, { name: 'Again', sets: ['Base Set'] }, { name: 'Rest' }], 1), /Base is higher up/); assert.equal(blocked([base, two, { name: 'Rest' }], 1), '');
  assert.deepEqual(setsLike(list, 'base'), ['Base Set', 'Base Set 2']); assert.deepEqual(setsLike(list, ' '), []);
});
test('without a Check me bin, a maybe goes with its best guess and still says why', () => {
  const bins = SETUPS[0].bins.slice(0, -1), d = decide([C('a', { Normal: 0.5, 'Reverse Holofoil': 40 })], { top: [{ card: 0, score: 1 }] }, { bins, guess: true });
  assert.equal(d.bin, 'Garbage'); assert.ok(d.why);
});
test('a saved First pass gets the Check me bin once', () => {
  const old = { name: 'First pass', bins: [{ name: 'Garbage', max: 1 }, { name: 'Good stuff' }] };
  const names = () => modern(old).bins.map((b) => b.name).join();
  assert.equal(names(), 'Garbage,Good stuff,Check me'); assert.equal(names(), 'Garbage,Good stuff,Check me'); assert.equal(old.bins[1].min, 5);
  const removed = { guess: true, bins: [{ name: 'Good stuff' }] }; assert.equal(modern(removed).bins.length, 1);
});

test('two overlapping cards in the chute both get read, whichever way up', () => {
  const rnd = (() => { let a = 5; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
  const arts = Array.from({ length: 40 }, () => { const c = Array.from({ length: 80 }, () => [rnd() * 255, rnd() * 255, rnd() * 255]); return (x, y) => (y > 100 && y < 130 ? [230, 230, 230] : c[((y / 28) | 0) * 8 + ((x / 25) | 0)]); });
  const index = new Int8Array(arts.length * DIM), list = arts.map((_, i) => ({ name: `Card${i}`, set: 'X', number: `${i}`, prices: {} }));
  arts.forEach((f, i) => { const px = new Uint8ClampedArray(200 * 280 * 4); for (let y = 0; y < 280; y++) for (let x = 0; x < 200; x++) px.set([...f(x, y), 255], (y * 200 + x) * 4); index.set(describe(px), i * DIM); });
  const px = new Uint8ClampedArray(720 * 960 * 4).fill(180), put = (i, top, flip) => { for (let y = 0; y < 280; y++) for (let x = 0; x < 200; x++) px.set([...(flip ? arts[i](199 - x, 279 - y) : arts[i](x, y)), 255], ((top + y) * 720 + 260 + x) * 4); };
  put(7, 300, true); put(3, 150, false); // 7 lies under 3, with its picture at the low end
  const quad = [[260, 150], [460, 150], [460, 430], [260, 430]];
  assert.deepEqual(along(index, list, px, 720, 960, quad).map((h) => h.top[0].card).sort(), [3, 7]);
});
test('a special version that looks the same is called the regular card, with a warning if it could be worth a lot', () => {
  const C = (name, set, v, number = '050/088') => ({ name, set, number, rarity: 'Rare', type: 'Darkness', prices: { Holofoil: v } });
  const cards = [C('Gengar', 'ME03: Perfect Order', 0.41), C('Gengar (Cosmos Holo) (Gamestop Exclusive)', 'Miscellaneous Cards & Products', 62), C('Numel', 'X', 1, '13/78')];
  const top = [{ card: 1, score: 0.9 }, { card: 0, score: 0.89 }, { card: 2, score: 0.3 }], d = decide(cards, { top }, SETUPS[0]);
  assert.equal(d.card, cards[0]); assert.ok(d.why);
  assert.equal(decide(cards, { top: [top[0]] }, SETUPS[0]).card, cards[1]); // a person picked it
  assert.equal(regular(cards, cards[0]), cards[0]);
});
