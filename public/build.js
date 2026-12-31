// The build guide: every step as a little 3D animation. Shapes come from the CAD model (build.json, in millimeters, z up).
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = (id) => document.getElementById(id), V = (...a) => new T.Vector3(...a), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const RED = '#d9291c', BROWN = '#7a4a21', ORANGE = '#f08a1d', RUBBER = '#2f8f73', clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const things = {}; // name -> { g: what moves, fold(0 flat to 1 folded), grow(0 to 1) }

// ---- scene
let R; try { R = new T.WebGLRenderer({ antialias: true }); } catch { $('title').textContent = "This browser can't show 3D"; throw new Error('no WebGL'); }
R.setClearColor('#f4efe6'); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setPixelRatio(Math.min(devicePixelRatio, 2)); $('view').prepend(R.domElement);
const S = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 5, 9000); cam.up.set(0, 0, 1);
S.add(new T.HemisphereLight(0xffffff, 0xd8c8b0, 2.1)); const sun = new T.DirectionalLight(0xfff2dd, 1.9); sun.position.set(350, -700, 1000); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 1.5;
Object.assign(sun.shadow.camera, { left: -520, right: 520, top: 520, bottom: -520, near: 100, far: 2600 }); S.add(sun);
const floor = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.ShadowMaterial({ opacity: 0.18 })); floor.position.z = -0.6; floor.receiveShadow = true; S.add(floor);
const spin = new OrbitControls(cam, R.domElement); spin.enableDamping = true; spin.maxDistance = 4000; let touched = false, dirty = true; spin.addEventListener('start', () => { touched = true; }); spin.addEventListener('change', () => { dirty = true; });

// ---- parts
const turner = new T.Group(); turner.name = 'turner'; S.add(turner); // everything the turning servo carries
const CARRIED = /^(turn_horn|swivel|chute|leg|stick_|gate_(servo|arm|tape))/;
function put(name, g) { g.name = name; g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); (CARRIED.test(name) ? turner : S).add(g); return (things[name] = { g }); }
const paint = (color) => new T.MeshStandardMaterial({ color, roughness: 0.8, side: T.DoubleSide });
const box = (g, x, y, z, w, d, h, color) => { const m = new T.Mesh(new T.BoxGeometry(w, d, h), paint(color)); m.position.set(x, y, z); g.add(m); return m; };
const X1 = V(1, 0, 0), IN = 25.4, D = 0.5547, E = 0.83205;
// Folding: [a point on the unfolded middle panel, which way the sides stick out from it, half its width]. The sides swing about its two long edges.
const FOLDS = {
  tower: [[0, 8.75, 0], [0, -1, 0], 1.375], deck: [[0, 0, 7.33], [0, 0, -1], 1.625], swivel: [[0, 0, 8.0648], [0, 0, 1], 1.625],
  chute: [[0, 1.2342, 10.3059], [0, -D, E], 1.375], phone_rail: [[0, -11.0895, 13.2267], [0, 0.242536, -0.970143], 1.625], arm: [[-0.375, 0, 0.5], [0, 0, -1], 0.75], leg: [[0, -6.5, 0], [0, 1, 0], 1.625],
};
function foldU(geo, [p0, n, half]) {
  const rest = geo.attributes.position.array.slice(), N = V(...n), P = V(...p0).multiplyScalar(IN), v = V(), h = half * IN;
  return (k) => {
    const a = (1 - k) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), out = geo.attributes.position;
    for (let i = 0; i < rest.length; i += 3) {
      v.fromArray(rest, i); const up = v.clone().sub(P).dot(N), side = Math.sign(v.x - P.x), u = Math.abs(v.x - P.x) - h;
      if (up > 2.1) { v.addScaledVector(N, (-u * s + up * c) - up); v.x = P.x + side * (h + u * c + up * s); }
      out.setXYZ(i / 3, v.x, v.y, v.z);
    }
    out.needsUpdate = true; geo.computeVertexNormals();
  };
}
// One box strip: five panels in a row. Each point remembers its panel, how far along the strip it is, and how far off the paper.
const BOX = [[3.25, 1.625, -14.1388, -1, 0], [4.25, -1.625, -14.1388, 0, 1], [3.25, -1.625, -9.8888, 1, 0], [4.42, 1.625, -9.8888, 0, -1], [0.94, 1.565, -14.3038, -1, 0]].map(([len, x, y, dx, dy]) => ({ len: len * IN, x: x * IN, y: y * IN, dx, dy }));
function foldBox(geo) {
  const rest = geo.attributes.position.array.slice(), at = [];
  for (let i = 0; i < rest.length; i += 3) {
    let best; BOX.forEach((p, j) => { const X = rest[i] - p.x, Y = rest[i + 1] - p.y, u = X * p.dx + Y * p.dy, w = -X * p.dy + Y * p.dx, off = Math.max(0, Math.abs(w) - 2.04) + Math.max(0, -u, u - p.len); if (!best || off < best[0] - 0.01) best = [off, j, u, w]; });
    at.push(best);
  }
  return (k) => {
    const o = geo.attributes.position, turn = (1 - k) * Math.PI / 2, fr = []; // flat, every panel points the same way as the first
    let x = BOX[0].x, y = BOX[0].y;
    BOX.forEach((p, j) => { const a = Math.atan2(p.dy, p.dx) + j * turn; if (k === 1) { x = p.x; y = p.y; } fr.push([x, y, Math.cos(a), Math.sin(a)]); x += p.len * Math.cos(a); y += p.len * Math.sin(a); });
    at.forEach(([, j, u, w], i) => { const [X, Y, c, s] = fr[j]; o.setXY(i, X + u * c - w * s, Y + u * s + w * c); });
    o.needsUpdate = true; geo.computeVertexNormals();
  };
}
// The tray has a single fold, across.
function foldTray(geo) {
  const rest = geo.attributes.position.array.slice(), P = V(0, 5.659, 9.8238).multiplyScalar(IN), up = V(0, 0.1644, 0.98639), v = V();
  return (k) => { const o = geo.attributes.position; for (let i = 0; i < rest.length; i += 3) { v.fromArray(rest, i).sub(P); if (v.dot(up) > 2.1) v.applyAxisAngle(X1, (k - 1) * Math.PI / 2); v.add(P); o.setXYZ(i / 3, v.x, v.y, v.z); } o.needsUpdate = true; geo.computeVertexNormals(); };
}
const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const raw = await fetch('./build.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(() => { $('title').textContent = "Couldn't load the 3D model. Check your internet and reload."; throw new Error('no model'); });
for (const [name, [shape, color, m]] of Object.entries(raw.bodies)) {
  const [p, t] = raw.shapes[shape], geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(Float32Array.from(new Int16Array(bytes(p)), (x) => x / 50), 3)); geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes(t)), 1)); geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, paint(color)), g = new T.Group(); mesh.applyMatrix4(new T.Matrix4().fromArray(m)); g.add(mesh);
  const line = new T.LineSegments(new T.EdgesGeometry(geo, 30), new T.LineBasicMaterial({ color: '#3a2a1a', transparent: true, opacity: 0.45 })); line.applyMatrix4(mesh.matrix); g.add(line);
  const it = put(name, g), f = FOLDS[name] ? foldU(geo, FOLDS[name]) : name === 'left_boxes[0]' ? foldBox(geo) : name === 'tray' ? foldTray(geo) : null;
  if (f) it.fold = (k) => { f(k); line.visible = k === 1; };
}
const tint = (n, c) => things[n].g.children[0].material.color.set(c); tint('bottle', '#8cc8e8'); things.bottle.g.children[0].material.transparent = true; things.bottle.g.children[0].material.opacity = 0.75;

// ---- the electronics, which the CAD doesn't have. Pins point away from the tower, USB end down, so 5 V and ground are bottom right.
const PX = 42.6, BY = 101.6, BZ = 165, PIN = ['VIN', 'GND', 'D13', 'D12', 'D14', 'D27', 'D26', 'D25'], pinAt = (n) => V(PX + 2, BY + 12.7, BZ + (PIN.indexOf(n) - 7) * 2.54);
{ const g = new T.Group(); box(g, PX - 0.8, BY, BZ, 1.6, 28.3, 51.5, '#1d1f24'); box(g, PX - 3.2, BY, BZ + 13, 3.2, 18, 25, '#b9bec5'); box(g, PX - 3.2, BY, BZ - 23, 3.2, 9, 7.5, '#d5d9de');
  for (const s of [-1, 1]) { box(g, PX + 1.25, BY + s * 12.7, BZ, 2.5, 2.5, 38.1, '#111'); for (let i = 0; i < 15; i++) box(g, PX + 5.5, BY + s * 12.7, BZ + (i - 7) * 2.54, 6, 0.64, 0.64, '#d9b64a'); }
  put('esp', g); }
const BB = 45.6, holeAt = (row, j) => V(BB, 33.8 + j * 2.54, row === 'gnd' ? 117.2 : 96.8);
{ const g = new T.Group(); box(g, BB - 4.3, 30, 107, 8.6, 35, 47, '#fbfaf7'); box(g, BB - 0.2, 38.9, 117.2, 0.8, 13.2, 2.5, '#dcc4a3'); box(g, BB - 0.2, 38.9, 96.8, 0.8, 13.2, 2.5, '#ffb9a8');
  const dots = new T.InstancedMesh(new T.BoxGeometry(0.4, 1, 1), new T.MeshBasicMaterial({ color: '#3c3a37' }), 170), m = new T.Matrix4(); let i = 0;
  for (let r = -8; r <= 8; r++) for (const s of [-1, 1]) for (let j = 0; j < 5; j++) dots.setMatrixAt(i++, m.makeTranslation(BB + 0.25, 30 + s * (3.8 + j * 2.54), 107 + r * 2.54)); g.add(dots); put('breadboard', g); }
function label(name, text, at, color = '#17181c') {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 256; c.height = 80; x.fillStyle = color; x.beginPath(); x.roundRect(2, 2, 252, 76, 20); x.fill(); x.fillStyle = '#fff'; x.font = '700 48px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 128, 43);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map, depthTest: false })); s.scale.set(19, 6, 1); s.position.copy(at); s.renderOrder = 9; const g = new T.Group(); g.add(s); put(name, g);
}
const beside = (n) => pinAt(n).add(V(8, 14, 0)); for (const [n, c] of [['VIN', RED], ['GND', BROWN], ['D27', '#a85400'], ['D26', '#a85400'], ['D25', '#a85400']]) label('l' + n, n, beside(n).add(V(0, 0, { D25: 7, D26: 3, D27: -1, GND: 1.7, VIN: -2.3 }[n] ?? 0)), c);
label('lgnd', 'Ground', V(50, 19, 117.2), BROWN); label('l5v', '5 volts', V(50, 19, 96.8), RED);

const curve = (pts, tension = 0.5) => new T.CatmullRomCurve3(pts, false, 'catmullrom', tension);
function wire(name, strands, r = 0.75) { // strands: [color, points], drawn on from the first point to the last
  const g = new T.Group(), tubes = strands.map(([color, pts]) => { const m = new T.Mesh(new T.TubeGeometry(curve(pts), 60, r, 7), paint(color)); g.add(m); return m; }), it = put(name, g);
  it.grow = (k) => tubes.forEach((m) => m.geometry.setDrawRange(0, Math.round(60 * k) * 42)); return { tubes, g };
}
const cap = (g, at, along, len, w = 2.5, d = 2.5) => { const m = box(g, 0, 0, 0, w, d, len, '#17181c'); m.position.copy(at).addScaledVector(along, len / 2); m.quaternion.setFromUnitVectors(V(0, 0, 1), along); return m; };
// Each servo: its own flat lead to a three-hole plug, then three jumpers from the plug.
const LEADS = {
  turn: { path: [V(0, 14, 172), V(0, 0, 158), V(14, -40, 146), V(50, -44, 138), V(62, -30, 130)], plug: V(62, -24, 126), dir: V(0, 0.83, -0.56), j: 0, pin: 'D25' },
  feed: { path: [V(29, 100, 284), V(38, 108, 286), V(62, 108, 280), V(68, 100, 250), V(66, 92, 232)], plug: V(66, 90, 227), dir: V(0, -0.2, -0.98), j: 2, pin: 'D26' },
  gate: { path: [V(14, -194, 98), V(1, -172, 119), V(1, -152, 121), V(14, -90, 164), V(26, -40, 196), V(56, -34, 194), V(66, -20, 176)], plug: V(66, -16, 172), dir: V(0, 0.4, -0.92), j: 1, pin: 'D27', turns: 5 },
};
const strand = (l, i, path) => path.map((p) => p.clone().add(new T.Vector3().crossVectors(l.dir, X1).multiplyScalar(i * 1.3)));
for (const [n, l] of Object.entries(LEADS)) {
  l.dir.normalize(); const lead = wire(n + '_lead', [BROWN, RED, ORANGE].map((c, i) => [c, strand(l, i - 1, [...l.path, l.plug])]), 0.65); if (n === 'gate') { things.gate_lead.tubes = lead.tubes; S.add(lead.g); }
  const g = new T.Group(); cap(g, l.plug, l.dir, 13, 2.6, 7.8).quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X1, new T.Vector3().crossVectors(l.dir, X1), l.dir)); lead.g.add(g);
  const out = (i) => l.plug.clone().addScaledVector(l.dir, 13).add(new T.Vector3().crossVectors(l.dir, X1).multiplyScalar((i - 1) * 2.54));
  [['brown', BROWN, 'gnd'], ['red', RED, '5v'], ['orange', ORANGE, null]].forEach(([k, c, row], i) => {
    const a = out(i), end = row ? holeAt(row, l.j) : pinAt(l.pin), b = end.clone().add(V(row ? 13 : 14.5, 0, 0));
    const pts = [a.clone().addScaledVector(l.dir, 12), a.clone().addScaledVector(l.dir, 20).add(V(8 + i * 2, 0, 0)), a.clone().lerp(b, 0.6).add(V(20 + i * 3, 0, -4)), b.clone().add(V(9, 0, 0)), b];
    const w = wire(`${n}_${k}`, [[c, pts]]); cap(w.g, a, l.dir, 12); cap(w.g, end, X1, row ? 13 : 14.5);
  });
}
for (const [n, pin, row, c] of [['power_red', 'VIN', '5v', RED], ['power_brown', 'GND', 'gnd', BROWN]]) {
  const a = pinAt(pin).add(V(14.5, 0, 0)), end = holeAt(row, 4), b = end.clone().add(V(13, 0, 0)), w = wire(n, [[c, [a, a.clone().add(V(10, -4, -2)), a.clone().lerp(b, 0.5).add(V(16, 0, -6)), b.clone().add(V(9, 3, 0)), b]]]); cap(w.g, pinAt(pin), X1, 14.5); cap(w.g, end, X1, 13);
}
{ const w = wire('usb', [['#33363d', [V(PX - 3.2, BY, 122), V(PX, BY + 1, 100), V(PX + 6, 108, 50), V(80, 116, 8), V(170, 130, 3), V(420, 170, 3)]]], 1.8); box(w.g, PX - 3.2, BY, 130, 6, 10.5, 18, '#22242a'); }
const band = (name, pts, r = 1.1) => { const g = new T.Group(); g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true, 'catmullrom', 0), 120, r, 6, true), paint(RUBBER))); return put(name, g); };
const tape = (name, strips) => { // each strip follows its points, with its width along one direction
  const g = new T.Group(); for (const [side, width, pts] of strips) for (let i = 1; i < pts.length; i++) { const a = V(...pts[i - 1]), d = V(...pts[i]).sub(a), m = box(g, 0, 0, 0, d.length() + 0.3, width, 0.4, '#efe6c4'), x = d.clone().normalize(); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, side, new T.Vector3().crossVectors(x, side))); }
  return put(name, g);
};
const Y1 = V(0, 1, 0), Z1 = V(0, 0, 1);
tape('tape_deck', [-1, 1].map((k) => [Y1, 19, [[43.7, 158], [43.7, 134.5], [37.3, 131], [37.3, 112]].map(([x, z]) => [k * x, -18, z])]));
tape('tape_tray', [[X1, 17, [[-9, 154.9, 305], [-9, 153.4, 292], [-9, 155, 280], [-9, 150.6, 268], [-9, 148.9, 258]]]]);
tape('tape_esp', [[Z1, 12, [[37.4, 72, 190.6], [37.4, 84, 190.6], [43, 87.3, 190.6], [43, 116, 190.6], [37.4, 119.4, 190.6], [37.4, 131, 190.6]]], [Z1, 11, [[37.4, 74, 140], [37.4, 84, 140], [43, 87.3, 140], [43, 94, 140]]], [Z1, 11, [[43, 109.5, 140], [43, 116, 140], [37.4, 119.4, 140], [37.4, 129, 140]]]]);
const across = (y0, z0, h, w, n, top) => { const p = (x, k) => V(x, y0, z0).addScaledVector(n, k); return [p(-w, -h), p(w, -h), p(w, top), p(-w, top)]; };
tape('chute_tape', [-1, 1].map((k) => [Y1, 24, [[37.2, 276], [37.2, 263], [43.6, 263], [43.6, 238]].map(([x, z]) => [k * x, 0, z])])); // chute sides to swivel walls, nothing across the top
band('band_phone', across(-170, 353.5, 60, 45, V(0, -0.2425, 0.9701), 13));
{ const g = new T.Group(), a = new T.Group(); a.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X1, V(0, E, D), V(0, -D, E))); a.position.set(0, 31.35 - 290 * E, 261.77 - 290 * D); // under the servo, and up to the chute on both sides
  for (const [x0, z0, x1, z1] of [[-14, -2.4, -3.5, -2.4], [-3.5, -2.4, -1.2, -14.6], [-1.2, -14.6, 28.6, -14.6], [28.6, -14.6, 31, -2.4], [31, -2.4, 36, -2.4]]) { const m = box(a, (x0 + x1) / 2, 0, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0), 15, 0.4, '#efe6c4'); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); }
  a.updateMatrix(); for (const m of [...a.children]) { m.applyMatrix4(a.matrix); g.add(m); } put('gate_tape', g); }
{ const g = new T.Group(), c = curve([V(0, 0, 0), V(0, 0, 24), V(3, 0, 27), V(6, 0, 24), V(6, 0, 4), V(3.5, 0, 1), V(1.5, 0, 4), V(1.5, 0, 20)]); g.add(new T.Mesh(new T.TubeGeometry(c, 60, 0.6, 6), paint('#8d949c'))); const it = put('clip', g); g.children[0].applyMatrix4(new T.Matrix4().makeTranslation(26, -364, 52)); g.children[0].applyMatrix4(new T.Matrix4().fromArray(raw.bodies['left_boxes[0]'][2])); it.g = g; }
{ const g = new T.Group(), lid = new T.Shape([[-520, -480], [520, -480], [520, 330], [-520, 330]].map((p) => new T.Vector2(...p))), a = -10 * Math.PI / 180, hole = [[-38, -353], [38, -353], [38, -252], [-38, -252]].map(([x, y]) => new T.Vector2(x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)));
  lid.holes.push(new T.Path(hole)); const m = new T.Mesh(new T.ExtrudeGeometry(lid, { depth: 4, bevelEnabled: false }), paint('#d8b88e')); m.position.z = -4.8; g.add(m); box(g, -518, -75, -130, 4, 810, 250, '#c9a679'); box(g, 518, -75, -130, 4, 810, 250, '#c9a679'); box(g, 0, -478, -130, 1036, 4, 250, '#c9a679'); box(g, 0, 328, -130, 1036, 4, 250, '#c9a679'); put('lid', g); }
// Cards for the last step
const UP = V(0, -D, E), DOWN = V(0, -E, -D), TRAY = V(0, 0.1644, 0.98639); const cards = [], flat = (n) => new T.Quaternion().setFromUnitVectors(V(0, 0, 1), n);
{ const g = new T.Group(); for (let i = 0; i < 24; i++) { const m = box(g, 0, 0, 0, 63, 88, 0.32, i % 2 ? '#f7d84a' : '#fff3b0'); m.quaternion.copy(flat(TRAY)); m.position.set(0, 98, 259.3).addScaledVector(TRAY, i * 0.33); } put('stack', g); }
for (const [i, c] of ['#e2574c', '#4f8fdc', '#59a85c', '#9b6bd0', '#e8962e'].entries()) { const g = new T.Group(); box(g, 0, 0, 0, 63, 88, 0.6, '#f7d84a'); box(g, 0, 14, 0.4, 53, 38, 0.3, c); box(g, 0, -23, 0.4, 53, 26, 0.3, '#fff8df'); put('card' + i, g); cards.push(g); }

// ---- the steps. in: [part or parts, where they come from in mm, or 'fold' or 'draw'], one after another
const all = (n, k) => Array.from({ length: k }, (_, i) => `${n}[${i}]`), WHEEL = ['feed_horn', 'cap', 'band'], TOP = ['turn_horn', 'swivel', 'swivel_skewer_front', 'swivel_skewer_back', 'chute', 'stick_left', 'stick_right', 'chute_tape', 'leg', 'gate_servo', 'gate_tape'], PINS = ['lVIN', 'lGND', 'lD27', 'lD26', 'lD25', 'lgnd', 'l5v'];
const WIRING = [[50, 72, 134], [1, -0.12, 0.12], 76], jumpers = (n) => ['orange', 'red', 'brown'].map((c) => [`${n}_${c}`, 'draw']);
const STEPS = [
  { t: 'Fold the tower and add its feet', p: ['Press the two fold lines with a butter knife, then fold it into a U.', 'Push both feet up into the slots at the bottom.'], in: [['tower', 'fold'], ['foot_front', [0, 0, -130]], ['foot_rear', [0, 0, -130]]], cam: [[0, 95, 200], [0.8, -1, 0.45], 270] },
  { t: 'Put the water bottle in', p: ['Push two skewers through the low holes. Trim skewers to about 3½ inches.', 'Stand a full half-liter bottle on them, against the back. It stops the phone from tipping everything over.'], ghost: ['tower'], in: [['bottle_skewer_front', [130, 0, 0]], ['bottle_skewer_rear', [130, 0, 0]], ['bottle', [0, 0, 260]]], cam: [[0, 140, 160], [1, -0.8, 0.4], 230] },
  { t: 'Hang the card tray', p: ['Fold it, then push two skewers through and lay the tray on them, long part low.', 'The third skewer goes behind its back.', 'Tape the thin strip to that skewer.'], ghost: ['tower'], in: [['tray', 'fold'], ['tray_skewer_front', [120, 0, 0]], ['tray_skewer_rear', [120, 0, 0]], ['tray', [0, -60, 90]], ['tray_skewer_back', [120, 0, 0]], ['tape_tray', [0, 60, 20]]], cam: [[0, 110, 285], [1, 0.9, 0.6], 105] },
  { t: 'Put the turning servo in its deck', p: ['Fold the deck. Drop a servo in the hole, wire down, shaft nearer the front.', 'Sit the deck on the low front of the tower, pushed back against the step.', 'Tape each side, from the leg of the deck down onto the tower.'], ghost: ['tower'], in: [['deck', 'fold'], ['turn_servo', [0, 0, 90]], [['deck', 'turn_servo'], [0, 0, 120]], ['tape_deck', [0, -40, 0]]], cam: [[0, 40, 180], [0.9, -1, 0.6], 150] },
  { t: 'Make the wheel', p: ["Screw a servo arm from the full-spin servo's bag to the flat top of a stiff cap or lid, dead center. It needs to be 1½ to 2 inches wide, and closer to 2 is better. A water bottle cap is too small, so the arm drags on the cards.", 'Stretch a wide rubber band around the cap like a tire. Double it if it slips.'], link: ['https://github.com/KealJones/card-sorter/tree/main/print', 'Have a 3D printer? Print the wheel and arm instead'], solo: WHEEL, in: [['cap', [0, 0, 0]], ['feed_horn', [55, 0, 0]], ['band', [-60, 0, 0]]], cam: [[-3, 82, 282], [1, -1, 0.5], 42] },
  { t: 'Build the feed arm', p: ['Fold both legs down. The snipped corners go at the bottom, by the servo, so the wheel gets to the last cards before the arm does.', "Tape the patch inside the leg with the hole, holes lined up. It keeps the thin cardboard there from crumbling. Wrap tape around the leg on both sides of the hole.", 'Use the full-spin servo, the 360 one. Push it in from the outside and tape it.', 'Push the wheel onto the servo.'], solo: ['arm', 'patch', 'feed_servo', ...WHEEL], in: [['arm', 'fold'], ['patch', [-60, 0, -40]], ['feed_servo', [80, 0, 0]], [WHEEL, [-70, 0, -50]]], cam: [[0, 130, 305], [1, -1, -0.15], 100] },
  { t: 'Hang the feed arm', p: ['Drop the arm between the tower walls. One skewer goes through the tower and both legs.', 'It should swing freely, so the wheel rests on the cards by its own weight.', 'Keep the stack of cards under 1¾ inches.'], ghost: ['tower'], in: [[['arm', 'patch', 'feed_servo', ...WHEEL], [0, 0, 150]], ['arm_skewer', [130, 0, 0]]], cam: [[0, 130, 300], [1, -0.8, 0.5], 125] },
  { t: 'Stiffen the chute and tape on the gate servo', p: ["Fold both sides of the chute up. The notch is the bottom end.", 'Tape a 9½ inch skewer along the outside of each side, just under the top edge, starting at the low end. Cardboard alone sags.', 'Lay a servo flat underneath, with its shaft right beside the notch.', 'Tape it. A rubber band here would cross in front of the camera.', "Leave its little arm off for now."], solo: ['chute', 'stick_left', 'stick_right', 'gate_servo', 'gate_tape'], in: [['chute', 'fold'], ['stick_left', [-50, 0, 20]], ['stick_right', [50, 0, 20]], ['gate_servo', [60, -30, -60]], ['gate_tape', [0, -20, -50]]], cam: [[0, -170, 115], [0.8, -1, -0.55], 95] },
  { t: 'Screw the turning arm under the swivel', p: ['Fold the swivel into a U.', 'Hold the long two-ended servo arm under the middle hole and put in two tiny screws.'], solo: ['swivel', 'turn_horn'], in: [['swivel', 'fold'], ['turn_horn', [0, 0, -60]]], cam: [[0, 0, 225], [0.8, -1, -0.35], 75] },
  { t: 'Put the chute on the swivel', p: ['Two skewers through the swivel, low one in front, about 4 inches long.', 'Lay the chute on them and slide it until the low end is about 3¼ inches above the table.', "Tape each side of the chute to the swivel's wall, on the outside. Nothing goes across the top, or cards hit it on the way down.", 'Just rest it on the turning servo. You aim it later.'], in: [[['turn_horn', 'swivel'], [0, 0, 110]], ['swivel_skewer_front', [130, 0, 0]], ['swivel_skewer_back', [130, 0, 0]], [['chute', 'stick_left', 'stick_right', 'gate_servo', 'gate_tape'], [0, -70, 130]], ['chute_tape', [0, 0, 60]]], cam: [[0, -40, 190], [1, -0.9, 0.45], 215] },
  { t: 'Tape a leg under the chute', p: ['Fold the leg into a U and put smooth packing tape along its bottom edge, so it slides.', "Stand it under the chute, about 6½ inches out from the servo. The gate servo's wire goes through the notch.", 'Slide it up or down the slope until the swivel sits flat, then tape both sides to the chute.', 'It holds the weight, so the servo only has to turn. Use the machine on a table or a flat box, not a floor with grout lines.'], ghost: ['chute'], in: [['leg', 'fold'], ['leg', [0, -60, -20]]], cam: [[0, -100, 130], [1, -0.7, 0.25], 200] },
  { t: 'Put the phone rail on top', p: ['Fold both long edges down and set it over the tower like a saddle.', 'The camera hole goes out front.', 'Two skewers go through the rail and the tower.'], in: [['phone_rail', 'fold'], ['phone_rail', [0, 0, 130]], ['phone_skewer_front', [130, 0, 0]], ['phone_skewer_rear', [130, 0, 0]]], cam: [[0, -30, 260], [1, -1, 0.5], 280] },
  { t: 'Put the program on the board', p: ['On a computer, open the setup page in Chrome or Edge:', 'Plug in just the board. Nothing should be wired to it yet.', 'Press Install, give it your Wi-Fi, and write down the 10-letter code it shows you.', 'Then unplug it.'], link: ['robot.html', 'kealjones.com/card-sorter/robot.html'], solo: ['esp', 'usb'], in: [['esp', [0, 0, 0]], ['usb', 'draw']], cam: [[42, 102, 150], [1, -0.5, 0.35], 60] },
  { t: 'Put the board on the tower', p: ['First find VIN, GND, D25, D26 and D27 on your board. The names may end up facing the cardboard.', 'Board: pins out, USB end down. Tape the top edge and the two bottom corners. Keep tape off the pins and the USB port.', 'Little breadboard: stick or tape it beside the board, toward the front.'], labels: PINS.slice(0, 5), in: [['esp', [90, 0, 0]], ['tape_esp', [40, 0, 0]], ['breadboard', [90, 0, 0]]], cam: WIRING },
  { t: 'Wire the power', p: ['Keep the board unplugged for all the wiring.', 'Red: VIN to a breadboard row. That row is now 5 volts.', 'Brown or black: GND to a different row.', 'The 5 holes in a short row are connected inside, so one row feeds all three servos.'], warn: 'Red goes on VIN, never 3V3.', labels: ['lVIN', 'lGND', 'lgnd', 'l5v'], in: [['power_red', 'draw'], ['power_brown', 'draw']], cam: WIRING },
  { t: 'Wire the turning servo', p: ['Its wire comes out the front of the tower and around to the side.', 'Orange: D25. Red: the 5 volt row. Brown: the ground row.'], labels: ['lD25', 'lgnd', 'l5v'], in: [['turn_lead', 'draw'], ...jumpers('turn')], cam: [[50, 45, 132], [1, -0.4, 0.15], 85] },
  { t: 'Wire the feed servo', p: ['Its wire goes out through the window in the tower.', 'Orange: D26. Red: the 5 volt row. Brown: the ground row.', 'Leave slack, since the arm drops as the stack gets shorter.'], labels: ['lD26', 'lgnd', 'l5v'], in: [['feed_lead', 'draw'], ...jumpers('feed')], cam: [[50, 75, 185], [1, -0.25, 0.15], 120] },
  { t: 'Wire the gate servo', p: ['Run its wire up under the chute, then down to the board. Tape it to the chute in a couple of spots.', 'Orange: D27. Red: the 5 volt row. Brown: the ground row.', 'Leave a loose loop by the swivel so the chute can turn all the way both ways. Too short? Plug another jumper onto the end.'], labels: ['lD27', 'lgnd', 'l5v'], in: [['gate_lead', 'draw'], ...jumpers('gate')], cam: [[40, -40, 145], [1, -0.5, 0.1], 170] },
  { t: 'Check it, then plug it in', p: ['Follow every wire: red only to red, brown only to brown.', 'Lift the chute off the turning servo so nothing gets yanked.', 'Plug into a phone charger, 2 amps or more.', 'In the card sorter app, tap Robot, type the code, press Connect.'], warn: 'If anything smells or gets hot, pull the plug right away.', labels: PINS, in: [[TOP, [0, 0, 0], [0, 0, 60]], ['usb', 'draw']], cam: [[45, 40, 140], [1, -0.5, 0.25], 170] },
  { t: 'Aim the arms', p: ['In the app, open Robot and go down to Turning chute. Pick any box, then Reading spot.', 'Push the chute on, pointing straight out the front.', "Press Close gate. Push the gate's arm on so it sticks up through the notch.", 'Press Feed one. The wheel should roll out about ¾ of a turn, then back a little. Tap Roll less or Roll more until it does.', 'Press Open gate. It should swing down. If not, tick "The gate swings the wrong way" and point the arm up again.'], in: [[TOP, [0, 0, 60]], ['gate_arm', [-50, 0, 0]]], after: 'gate', cam: [[0, -110, 160], [1, -1, 0.4], 185] },
  { t: 'Lay the phone on the rail', p: ['Screen up, back camera over the hole.', 'One rubber band around the phone and the rail.'], in: [['phone', [0, 0, 150]], ['band_phone', [0, 0, 60]]], cam: [[0, -120, 300], [0.9, -1, 0.75], 215] },
  { t: 'Fold the nine boxes', p: ['Fold each strip into a square tube. Clip the short flap to the front.', 'Push a bottom into eight of them and tape around the edge.', 'The garbage box gets no bottom.'], solo: ['left_boxes[0]', 'left_bottoms[0]', 'clip'], in: [['left_boxes[0]', 'fold'], ['clip', [-40, 0, 50]], ['left_bottoms[0]', [0, 0, 110]]], cam: [[-300, 0, 35], [-1, -0.9, 0.9], 130] },
  { t: 'Let the chute place the boxes', p: ['Under Turning chute, pick each box in turn. The chute points to where it goes.', 'Put the box there, centered, with its near wall just past the end of the chute.', 'If a servo is a bit off, that is fine. The box just goes where the chute really points.'], in: [...all('left_boxes', 4).map((b, i) => [i ? [b, `left_bottoms[${i}]`] : [b, 'left_bottoms[0]', 'clip'], [0, 0, 120], -90 + 20 * i]), ['garbage', [0, 0, 120], -10], ...all('right_boxes', 4).map((b, i) => [[b, `right_bottoms[${i}]`], [0, 0, 120], 10 + 20 * i])], cam: [[0, -80, 130], [0.45, -1, 0.95], 400] },
  { t: 'Cut the garbage hole', p: ['The first box left of straight ahead is Garbage, the one with no bottom.', 'Trace inside it, move it, and cut a hole 3 × 4 inches in the lid of the big box underneath.', 'Put it back. Garbage falls right through.'], in: [['lid', [0, 0, 0]], ['garbage', [0, 0, 150]]], cam: [[0, -170, 60], [0.2, -1, 1.2], 330] },
  { t: 'Watch it sort', ghost: ['phone_rail'], p: ['Put cards in the tray, no more than 1¾ inches deep. Open Scan in the app and press Start sorting.', 'Card slides down, stops on the gate, gets read. The chute turns, the gate drops, the card falls in its box.', 'Try 10 junk cards first.'], in: [['stack', [0, 0, 60]]], after: 'sort', cam: [[0, -80, 190], [0.75, -1, 0.75], 390] },
];

// ---- playing them
const PLUG = STEPS.findIndex((s) => s.t.includes('plug it in')), TIME = { fold: 1.5, draw: 1.1 }, long = (how) => TIME[how] ?? 1, gateAxis = V(-0.762, -217.33, 86.2153), gateMesh = things.gate_arm.g;
let now = 0, t = 0, end = 0, playing = false, from = null, to = null, last = 0;
const names = (n) => [n].flat(), added = (i) => STEPS.slice(0, i).flatMap((s) => s.in.flatMap(([n]) => names(n))), isWire = (n) => things[n].grow;
function setGate(open) { gateMesh.position.copy(gateAxis).sub(gateAxis.clone().applyAxisAngle(X1, open * 1.65)); gateMesh.quaternion.setFromAxisAngle(X1, open * 1.65); }
let bent = null; // the gate servo's lead bends as the chute turns
function setTurn(deg) {
  turner.rotation.z = deg * Math.PI / 180; if (bent === deg) return; bent = deg; const l = LEADS.gate, path = [...l.path, l.plug].map((p, i) => (i < l.turns ? p.clone().applyAxisAngle(V(0, 0, 1), turner.rotation.z) : p.clone()));
  things.gate_lead.tubes.forEach((m, i) => { const r = m.geometry.drawRange.count; m.geometry.dispose(); m.geometry = new T.TubeGeometry(curve(strand(l, i - 1, path)), 60, 0.65, 7); m.geometry.setDrawRange(0, r); });
}
const RUNS = [3, 4, 6, 4, 1], ONE = 4.6, SPOT = [-90, -70, -50, -30, -10, 10, 30, 50, 70]; // which box each demo card goes in
function sort(s) {
  const i = Math.floor(s / ONE), u = s - i * ONE, deg = SPOT[RUNS[i % 5]]; if (s < 0) return cards.forEach((c) => { c.visible = false; });
  const turn = ease((u - 1.7) / 0.7) * (1 - ease((u - 3.7) / 0.7)), open = ease((u - 2.5) / 0.2) * (1 - ease((u - 3.4) / 0.2)); setTurn(deg * turn); setGate(open);
  things.feed_horn.spin = things.cap.spin = things.band.spin = (ease(u / 0.7) - 0.3 * ease((u - 0.8) / 0.3)) * -4.7;
  cards.forEach((c, k) => {
    c.visible = k < i % 5 || k === i % 5; if (k !== i % 5) { if (k < i % 5) land(c, SPOT[RUNS[k]], 1, k); return; }
    const start = V(0, 98, 259.3).addScaledVector(TRAY, 8.2), lip = V(0, -13, 236).addScaledVector(UP, 0), stop = V(0, -217.33, 86.2).addScaledVector(DOWN, -45).addScaledVector(UP, 13.5);
    if (u < 2.55) { const a = ease(u / 0.8), b = clamp((u - 0.6) / 0.6) ** 2; c.position.copy(start).lerp(lip, a).lerp(stop, b); c.quaternion.copy(flat(TRAY)).slerp(flat(UP), ease((u - 0.3) / 0.5)); c.position.applyAxisAngle(V(0, 0, 1), turner.rotation.z); c.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), turner.rotation.z)); } else land(c, deg, clamp((u - 2.55) / 0.75), k, stop);
  });
}
function land(c, deg, k, n, stop = V()) {
  const z = new T.Quaternion().setFromAxisAngle(V(0, 0, 1), deg * Math.PI / 180), garbage = deg === -10, off = stop.clone().addScaledVector(DOWN, 70), bed = V(0, -302, garbage ? -235 : 5 + n);
  if (k < 0.45) c.position.copy(stop).lerp(off, (k / 0.45) ** 2); else c.position.copy(off).lerp(bed, ((k - 0.45) / 0.55) ** 1.5);
  c.quaternion.copy(flat(UP)).slerp(new T.Quaternion(), ease((k - 0.45) / 0.55)); if (k === 1) c.position.copy(bed); c.position.applyQuaternion(z); c.quaternion.premultiply(z);
}
const feedAxis = V(0.9576, 82.0405, 282.2759);
function pose() { // everything follows from the step and the time, so any moment can be redrawn
  const s = STEPS[now], before = new Set(added(now)), shown = s.solo ? new Set() : new Set(before), arriving = new Map(); let at = 0;
  setGate(0); let aim = 0;
  for (const [n, it] of Object.entries(things)) if (n !== 'gate_arm') { it.g.position.set(0, 0, 0); it.g.quaternion.identity(); }
  if (now <= PLUG) shown.delete('usb'); // unplugged for all the wiring
  for (const [who, how, extra] of s.in) {
    const k = ease((t - at) / long(how));
    for (const n of names(who)) {
      const first = !arriving.has(n), it = things[n]; arriving.set(n, true);
      if (t >= at || (s.solo && first && at === 0)) shown.add(n); else if (first) shown.delete(n);
      if (how === 'fold') it.fold(k); else if (how === 'draw') it.grow(k); else if (Array.isArray(extra)) it.g.position.set(...extra).multiplyScalar(k); else if (t >= at) { it.g.position.set(...how).multiplyScalar(1 - k); it.fold?.(1); }
    }
    if (typeof extra === 'number' && t >= at - 0.4) { const was = s.in[s.in.findIndex((x) => x[0] === who) - 1]?.[2] ?? 0; aim = was + (extra - was) * ease((t - at + 0.4) / 0.5); }
    at += long(how) + (typeof extra === 'number' ? 0 : 0.25);
  }
  setTurn(aim);
  if (things.stack) for (const n of WHEEL) things[n].spin = 0;
  cards.forEach((c) => { c.visible = false; }); if (s.after === 'sort') sort(t - at); if (s.after === 'gate') setGate(Math.sin(clamp((t - at) / 2) * Math.PI) ** 2);
  for (const [n, it] of Object.entries(things)) {
    if (!n.startsWith('card')) it.g.visible = shown.has(n) || !!s.labels?.includes(n); if (!arriving.has(n)) { it.fold && it.k !== 1 && it.fold(1); it.grow?.(1); } it.k = arriving.has(n) ? 0 : 1;
    for (const m of it.g.children) if (s.ghost?.includes(n) !== it.pale && m.material) { m.material.transparent = !!s.ghost?.includes(n) || m.isLine || n === 'bottle'; m.material.opacity = s.ghost?.includes(n) ? 0.28 : m.isLine ? 0.45 : n === 'bottle' ? 0.75 : 1; m.material.depthWrite = !s.ghost?.includes(n); } it.pale = s.ghost?.includes(n);
  }
  for (const n of WHEEL) { const g = things[n].g, a = things[n].spin ?? 0; if (a) { g.position.copy(feedAxis).sub(feedAxis.clone().applyAxisAngle(X1, a)); } g.quaternion.setFromAxisAngle(X1, a); }
  if (s.after === 'sort' && t > at) { const lift = 0.065; for (const n of ['arm', 'patch', 'feed_servo', ...WHEEL]) { const g = things[n].g, p = V(0, 196.85, 336.55), q = new T.Quaternion().setFromAxisAngle(X1, -lift); g.position.sub(p).applyQuaternion(q).add(p); g.quaternion.premultiply(q); } }
  floor.visible = !things.lid.g.visible;
}
const length = (s) => s.in.reduce((a, [, how, x]) => a + long(how) + (typeof x === 'number' ? 0 : 0.25), 0) + (s.after === 'sort' ? ONE * 5 : s.after ? 2 : 0);
function view([target, dir, size]) { // far enough that a ball of that size fits, on tall and wide screens
  const half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.min(1, cam.aspect)), at = V(...target); return { at, eye: at.clone().addScaledVector(V(...dir).normalize(), size / Math.sin(half)) };
}
function go(i, jump = false) {
  now = Math.min(STEPS.length - 1, Math.max(0, i)); const s = STEPS[now]; t = still ? 1e3 : 0; end = length(s); if (still) t = s.after === 'sort' ? end - ONE * 5 - 0.01 : end;
  $('title').textContent = `${now + 1}. ${s.t}`; $('text').replaceChildren(...[s.warn, ...s.p].filter(Boolean).map((x, k) => { const li = document.createElement('li'); li.textContent = x; if (s.warn && !k) li.className = 'warn'; return li; })); if (s.link) { const li = document.createElement('li'), a = document.createElement('a'); [a.href, a.textContent] = s.link; li.append(a); (s.solo?.includes('cap') ? $('text').append(li) : $('text').children[0].after(li)); } $('words').scrollTop = 0;
  $('bar').firstChild.style.width = `${(now + 1) / STEPS.length * 100}%`; $('jump').value = now; $('back').disabled = !now; $('next').textContent = now === STEPS.length - 1 ? 'Replay' : 'Next';
  history.replaceState(null, '', `#${now + 1}`); from = { at: spin.target.clone(), eye: cam.position.clone(), t: jump || still ? 1 : 0 }; to = view(s.cam); touched = false; dirty = true;
}
const setPlay = (on) => { playing = on; $('play').textContent = on ? 'Pause' : 'Play'; last = performance.now(); dirty = true; };
$('jump').append(...STEPS.map((s, i) => new Option(`${i + 1}. ${s.t}`, i)));
$('next').onclick = () => { go(now === STEPS.length - 1 ? now : now + 1); }; $('back').onclick = () => go(now - 1); $('jump').onchange = () => go(+$('jump').value); $('play').onclick = () => { if (!playing && t >= end) go(now === STEPS.length - 1 ? 0 : now + 1); setPlay(!playing); };
addEventListener('keydown', (e) => { if (e.target.tagName === 'SELECT') return; if (e.key === 'ArrowRight') go(now + 1); if (e.key === 'ArrowLeft') go(now - 1); });
addEventListener('hashchange', () => { const n = parseInt(location.hash.slice(1), 10); if (n && n - 1 !== now) go(n - 1); });
new ResizeObserver(() => { const { clientWidth: w, clientHeight: h } = $('view'); if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!touched && to) { to = view(STEPS[now].cam); from.t = 1; } dirty = true; }).observe($('view'));
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (ms - last) / 1000); last = ms; const busy = t < end || (from && from.t < 1.001 && !touched);
  if (from && !touched && from.t < 1.001) { from.t = Math.min(1.001, from.t + dt / 0.9); const k = ease(from.t); spin.target.lerpVectors(from.at, to.at, k); cam.position.lerpVectors(from.eye, to.eye, k); }
  if (!still && t < end) t = Math.min(end, t + dt); if (playing) { if (t >= end && (wait += dt) > 2.5) { wait = 0; if (now < STEPS.length - 1) go(now + 1); else setPlay(false); } if (t < end) wait = 0; }
  spin.update(); if (busy || dirty) { pose(); R.render(S, cam); dirty = false; }
}
let wait = 0; { const { clientWidth: w, clientHeight: h } = $('view'); cam.aspect = w / h; cam.updateProjectionMatrix(); }
go((parseInt(location.hash.slice(1), 10) || 1) - 1, true); cam.position.copy(to.eye); spin.target.copy(to.at); requestAnimationFrame(frame);
window.show = (i, at) => { go(i, true); t = at ?? end; from.t = 1; cam.position.copy(to.eye); spin.target.copy(to.at); pose(); R.render(S, cam); }; // for looking at one moment, as tests do
