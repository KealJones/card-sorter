import test from 'node:test';
import assert from 'node:assert/strict';
import { FRESH, SPOTS, angle, boxes, runner } from '../public/robot.js';
import { SETUPS } from '../public/core.js';
const setup = () => {
  let t = 0; const sent = [], told = [], r = runner({ cfg: () => FRESH, send: (s) => sent.push(s), tell: (s) => told.push(s), last: () => 8, now: () => t });
  return { r, sent, told, wait: (ms) => { t += ms; r.tick(); }, ok: () => r.heard(`ok ${sent.at(-1).split(' ')[1]}`) };
};
test('every box is somewhere the servo can point, and no two bins share one', () => {
  for (const flip of [false, true]) { const a = SPOTS.map((_, i) => angle({ ...FRESH, flip }, i)); assert.ok(a.every((x) => x >= 5 && x <= 175)); assert.equal(new Set(a).size, 9); }
  assert.equal(angle({ ...FRESH, nudge: { 0: -99 } }, 0), 0);
  for (const s of SETUPS) { const b = boxes(s.bins); assert.equal(new Set(b).size, s.bins.length); assert.ok(b.every((x) => x >= 0 && x < 9)); }
  assert.equal(boxes(SETUPS[0].bins)[SETUPS[0].bins.findIndex((b) => b.name === 'Garbage')], 4);
});
test('feeds, reads, drops, and only counts the answer to the latest order', () => {
  const { r, sent, ok } = setup(); r.start(); assert.match(sent[0], /^feed \d+ 100 0 500$/);
  r.card(4); assert.equal(sent.length, 1); assert.equal(r.heard('ok 1'), false); assert.ok(ok());
  r.card(4); assert.match(sent[1], /^drop \d+ 90 100 900 0 500$/); assert.equal(ok(), true); assert.equal(r.state, 'reading');
});
test('a lost message is sent again with the same number, then it gives up', () => {
  const { r, sent, told, wait } = setup(); r.start(); wait(7001); assert.equal(sent[1], sent[0]); wait(7001); wait(7001); assert.equal(sent.at(-1), 'stop'); assert.match(told.at(-1), /answering/); assert.equal(r.state, 'off');
});
test('unreadable cards go to the last box, and three in a row stops it', () => {
  const { r, sent, told, wait, ok } = setup(); r.start(); ok(); wait(6001); assert.match(sent[1], /^drop \d+ 170 /); ok(); wait(6001); ok(); wait(6001);
  assert.equal(sent.at(-1), 'stop'); assert.match(told.at(-1), /no card/);
  r.start(); ok(); wait(6001); ok(); r.card(0); ok(); wait(6001); ok(); wait(6001); assert.equal(r.state, 'moving'); // a good read starts the count over
});
test('servos that went in backward are told so, and trying the gate or wheel by hand stops the sorting', () => {
  const sent = [], r = runner({ cfg: () => ({ ...FRESH, wheel: true, gate: true }), send: (s) => sent.push(s), tell() {}, last: () => 8 });
  r.start(); r.gate(true); r.gate(false); r.one(); assert.equal(r.state, 'off');
  assert.deepEqual(sent.map((s) => s.replace(/ \d+/, '')), ['feed 100 3 500', 'gate 1 3', 'gate 0 3', 'feed 100 3 500']);
});
test('scan only opens the gate, waits for the card to fall, then feeds the next one, and never turns', () => {
  let t = 0; const sent = [], r = runner({ cfg: () => ({ ...FRESH, scan: true }), send: (s) => sent.push(s), tell() {}, last: () => 8, now: () => t });
  const ok = () => r.heard(`ok ${sent.at(-1).split(' ')[1]}`), wait = (ms) => { t += ms; r.tick(); };
  r.start(); ok(); r.card(0); assert.equal(ok(), false); assert.equal(ok(), false); wait(500); assert.equal(sent.length, 2); wait(401);
  assert.equal(ok(), true); wait(6001); // this one can't be read, so it drops too
  assert.deepEqual(sent.map((s) => s.replace(/ \d+/, '')), ['feed 100 0 500', 'gate 1 0', 'feed 100 0 500', 'gate 1 0']);
  ok(); r.stop(); wait(5000); assert.equal(sent.at(-1), 'stop');
});
