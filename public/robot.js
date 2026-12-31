// Runs the cardboard robot: which box is where, and what to do next. The board only does the moves (firmware/src/main.cpp).
export const SPOTS = [-90, -70, -50, -30, -10, 10, 30, 50, 70]; // degrees from the reading spot, box 1 is far left
const GARBAGE = 4; // the box over the hole
export const FRESH = { code: '', flip: false, wheel: false, gate: false, scan: false, hold: 900, roll: 500, nudge: {} };

export function angle({ flip, nudge }, spot) { // servo angle; spot is 0 to 8, or 'read'
  const a = 100 + (spot === 'read' ? 0 : SPOTS[spot]) + (nudge[spot] ?? 0);
  return Math.min(180, Math.max(0, flip ? 180 - a : a));
}
const ways = ({ wheel, gate }) => (wheel ? 1 : 0) + (gate ? 2 : 0); // servos that went in backward
// Which box each bin gets: Garbage over the hole, the rest left to right in list order.
export function boxes(bins) {
  const g = bins.findIndex((b) => /garbage/i.test(b.name)), free = SPOTS.map((_, i) => i).filter((i) => g < 0 || i !== GARBAGE);
  return bins.map((_, i) => (i === g ? GARBAGE : free.shift()));
}
// send(text) talks to the board. tell(text) talks to the person. last() is the box for cards nobody can read.
export function runner({ cfg, send, tell, last, now = () => Date.now() }) {
  let state = 'off', n = Math.floor(Math.random() * 1e6) * 1000, order = '', since = 0, tries = 0, misses = 0, falling = false;
  const go = (text) => { state = 'moving'; falling = false; tries = 0; order = text(++n); since = now(); send(order); };
  // Scan only: just open the gate. Once the card has fallen, the next feed shuts it again. The chute never turns.
  const drop = (box) => go((id) => cfg().scan ? `gate ${id} 1 ${ways(cfg())}` : `drop ${id} ${angle(cfg(), box)} ${angle(cfg(), 'read')} ${cfg().hold} ${ways(cfg())} ${cfg().roll}`);
  const feed = (id) => `feed ${id} ${angle(cfg(), 'read')} ${ways(cfg())} ${cfg().roll}`;
  const stop = (why) => { state = 'off'; send('stop'); tell(why); };
  return {
    get state() { return state; },
    start() { misses = 0; go(feed); tell(cfg().scan ? 'Scanning' : 'Sorting'); },
    stop: () => stop('Stopped'),
    point(spot) { state = 'off'; send(`turn ${++n} ${angle(cfg(), spot)}`); },
    gate(open) { state = 'off'; send(`gate ${++n} ${open ? 1 : 0} ${ways(cfg())}`); },
    one() { state = 'off'; send(feed(++n)); },
    // True when the board just finished, so a fresh card should be sitting under the camera.
    heard(text) { if (state !== 'moving' || falling || text !== `ok ${n}`) return false; if (order.startsWith('gate')) { falling = true; since = now(); return false; } state = 'reading'; since = now(); return true; },
    card(box) { if (state === 'reading') { misses = 0; drop(box); } },
    tick() {
      if (state === 'moving' && falling) { if (now() - since > cfg().hold) go(feed); }
      else if (state === 'moving' && now() - since > 7000) { // the same number again, so a card is never dropped twice
        if (++tries === 3) stop("The robot isn't answering. Check its power and Wi-Fi."); else { since = now(); send(order); }
      } else if (state === 'reading' && now() - since > 4000) { // nothing readable: clear the chute, or two cards pile up
        if (++misses === 3) stop('Stopped: three tries and no card I could read. Out of cards, or one is stuck.'); else drop(last());
      }
    },
  };
}
