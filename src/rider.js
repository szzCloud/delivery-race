import * as THREE from 'three';
import { toonMat, inkMat, smoothNormals, Batch, cloneOf, box as flatBox, rbox as box, cyl, sph, cone, ico } from './gfx.js';
import { canvasTex, picture, INKC } from './textures.js';
import { FLAME, Ribbon } from './fxs.js';
import { hot, U } from './shade.js';
// Tall, slim cartoon golfers. Each outfit has its own pattern and face.
export const LOOKS = [
  { name: 'Mango', shirt: '#ffb400', b: '#ff6a2b', shorts: '#e6356f', socks: '#ffffff', skin: '#c98a5b', pat: 'stripe', face: 'tache' },
  { name: 'Peacock', shirt: '#00b4d8', b: '#0b6fae', shorts: '#6a3fd0', socks: '#ffe14d', skin: '#a8693f', pat: 'zig', face: 'specs' },
  { name: 'Gulaal', shirt: '#ff5a9e', b: '#ffe27a', shorts: '#17a673', socks: '#ffd23f', skin: '#dba274', pat: 'flower', face: 'lash' },
  { name: 'Parrot', shirt: '#4fd15c', b: '#1d8f4e', shorts: '#ff7a1a', socks: '#ffffff', skin: '#8f5b38', pat: 'leaf', face: 'beard' },
  { name: 'Jamun', shirt: '#9a5bf0', b: '#ffffff', shorts: '#ffc928', socks: '#ff6fae', skin: '#c98a5b', pat: 'dot', face: 'fringe' },
  { name: 'Chilli', shirt: '#ff4a3d', b: '#8e1f2f', shorts: '#2f9fe8', socks: '#ffffff', skin: '#e8b48a', pat: 'check', face: 'brows' },
];
export const HATS = ['Visor', 'Turban', 'Party hat', 'Bucket hat', 'Propeller', 'Mohawk'];

// One picture per outfit, split into tiles: shirt, shorts, socks, skin / shoe, white, glove, metal.
const T = 128, TILE = { shirt: [0, 0], shorts: [1, 0], socks: [2, 0], skin: [3, 0], shoe: [0, 1], white: [1, 1], glove: [2, 1], metal: [3, 1] };
function outfit(l) {
  const t = canvasTex(T * 8, T * 4, g => {
    g.scale(2, 2);
    const tile = (k, c, fn) => { const [i, j] = TILE[k]; g.save(); g.beginPath(); g.rect(i * T, j * T, T, T); g.clip(); g.translate(i * T, j * T); g.fillStyle = c; g.fillRect(0, 0, T, T); fn?.(); g.restore(); }, ink = w => { g.strokeStyle = INKC; g.lineWidth = w; };
    tile('shirt', l.shirt, () => {
      g.fillStyle = g.strokeStyle = l.b; g.lineWidth = 9; const grid = (n, fn) => { for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { g.save(); g.translate((i + (j % 2) / 2) * T / n, j * T / n); fn(i, j); g.restore(); } };
      if (l.pat === 'stripe') for (let i = 0; i < 4; i++) g.fillRect(0, 14 + i * 32, T, 13);
      if (l.pat === 'zig') for (let r = 0; r < 4; r++) { g.beginPath(); for (let x = 0; x <= 8; x++) g.lineTo(x * 16, r * 34 + (x % 2 ? 6 : 24)); g.stroke(); }
      if (l.pat === 'flower') grid(3, () => { g.fillStyle = l.b; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(Math.cos(k * 1.257) * 8, Math.sin(k * 1.257) * 8, 6.5, 0, 7); g.fill(); } g.fillStyle = '#ff7a1a'; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); });
      if (l.pat === 'leaf') grid(3, (i, j) => { g.rotate(i + j); g.beginPath(); g.moveTo(-17, 0); g.quadraticCurveTo(0, -13, 17, 0); g.quadraticCurveTo(0, 13, -17, 0); g.fill(); });
      if (l.pat === 'dot') grid(4, () => { g.beginPath(); g.arc(0, 0, 7, 0, 7); g.fill(); });
      if (l.pat === 'check') { g.globalAlpha = 0.5; for (let i = 0; i < 4; i++) { g.fillRect(i * 32, 0, 14, T); g.fillRect(0, i * 32, T, 14); } g.globalAlpha = 1; }
      ink(3); g.beginPath(); g.moveTo(0, T - 5); g.lineTo(T, T - 5); g.stroke(); // hem
    });
    tile('shorts', l.shorts, () => { ink(3); for (const x of [20, 84]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 6, T); g.stroke(); } g.beginPath(); g.moveTo(0, T - 12); g.lineTo(T, T - 12); g.stroke(); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(44, 0, 12, T); });
    tile('socks', l.socks, () => { g.fillStyle = l.shorts; g.fillRect(0, 10, T, 12); g.fillRect(0, 32, T, 12); ink(2); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(10 + i * 40, 80); g.quadraticCurveTo(22 + i * 40, 90, 34 + i * 40, 80); g.stroke(); } });
    tile('skin', l.skin); tile('white', '#ffffff'); tile('glove', '#ff2b3d', () => { g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(40, 36, 20, 11, -0.4, 0, 7); g.fill(); }); tile('shoe', '#ffffff', () => { g.fillStyle = l.b; g.fillRect(0, 0, T, 60); ink(4); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(20 + i * 24, 16); g.lineTo(34 + i * 24, 44); g.stroke(); } }); tile('metal', '#dfe6ee');
  });
  const cloth = (k, name, mode) => picture(name, i => { const g = t.image.getContext('2d'), [x, y] = TILE[k]; g.globalCompositeOperation = mode; g.drawImage(i, x * T, y * T, T, T); g.globalCompositeOperation = 'source-over'; if (k === 'shirt') { g.fillStyle = INKC; g.fillRect(x * T, T - 6, T, 3); } t.needsUpdate = true; });
  cloth('shirt', 'fabric' + (LOOKS.indexOf(l) + 1), 'source-over'); cloth('shorts', 'denim', 'multiply'); return t;
}
// Four expressions side by side: happy, focused, dizzy, angry.
function faces(l) {
  return canvasTex(1024, 256, g => { for (let k = 0; k < 4; k++) { g.save(); g.beginPath(); g.rect(k * 256, 0, 256, 256); g.clip(); g.translate(k * 256, 0); face(g, l, k); g.restore(); } });
}
function face(g, l, k) {
  const ink = w => { g.strokeStyle = INKC; g.lineWidth = w; }, ln = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); }, hair = '#2b1c22';
  if (l.face === 'beard') { g.fillStyle = hair; g.beginPath(); g.moveTo(8, 120); g.quadraticCurveTo(30, 150, 60, 158); g.lineTo(196, 158); g.quadraticCurveTo(226, 150, 248, 120); g.lineTo(248, 256); g.lineTo(8, 256); g.fill(); }
  if (l.face === 'fringe') { g.fillStyle = hair; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 60); for (let i = 0; i < 6; i++) g.lineTo(235 - i * 42, i % 2 ? 58 : 24); g.lineTo(0, 62); g.fill(); }
  // Big round eyes that touch in the middle
  for (const s of [-1, 1]) {
    const x = 128 + s * 41, y = 92; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, 41, 43, 0, 0, 7); g.fill(); ink(7); g.stroke();
    if (k === 2) { ink(8); ln(x - 17, y - 17, x + 17, y + 17); ln(x + 17, y - 17, x - 17, y + 17); }
    else { g.fillStyle = INKC; g.beginPath(); g.arc(x - s * (k === 1 ? 10 : 8), y + (k === 1 ? 14 : 2), 9.5, 0, 7); g.fill(); }
    if (k === 1 || k === 3) { g.fillStyle = l.skin; g.beginPath(); g.ellipse(x, y, 38, 40, 0, Math.PI + (s < 0 ? 0.25 : -0.25), Math.PI * 2 + (s < 0 ? 0.25 : -0.25)); g.closePath(); g.fill(); ink(7); ln(x - 40, y + (s < 0 ? -14 : 10), x + 40, y + (s < 0 ? 10 : -14)); }
    if (l.face === 'lash') { ink(7); for (const a of [0.35, 0.75, 1.15]) { const q = s > 0 ? -a : Math.PI + a; ln(x + Math.cos(q) * 41, y + Math.sin(q) * 43, x + Math.cos(q) * 57, y + Math.sin(q) * 60); } }
    if (l.face === 'specs') { ink(9); g.strokeStyle = '#e0332f'; g.beginPath(); g.ellipse(x, y, 47, 49, 0, 0, 7); g.stroke(); }
    if (l.face === 'brows' || l.face === 'tache') { ink(15); g.strokeStyle = hair; const t = k === 3 || k === 1 ? 12 : k === 2 ? -12 : -4; ln(x - 30, y - 62 - s * -t * -1, x + 30, y - 62 + s * -t); }
  }
  // Mouth
  ink(8); g.fillStyle = '#7c1f35';
  if (k === 0) { g.beginPath(); g.moveTo(72, 182); g.quadraticCurveTo(128, 200, 186, 176); g.quadraticCurveTo(178, 236, 128, 236); g.quadraticCurveTo(84, 234, 72, 182); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(80, 188); g.quadraticCurveTo(128, 203, 180, 184); g.lineTo(176, 198); g.quadraticCurveTo(128, 214, 86, 202); g.fill(); g.fillStyle = '#ff7f96'; g.beginPath(); g.ellipse(130, 226, 24, 8, 0, 0, 7); g.fill(); }
  if (k === 1) { ln(88, 200, 168, 194); g.fillStyle = '#ff7f96'; g.beginPath(); g.arc(150, 203, 14, -0.1, Math.PI); g.fill(); g.stroke(); }
  if (k === 2) { g.beginPath(); g.ellipse(128, 206, 30, 30, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ff7f96'; g.beginPath(); g.ellipse(128, 224, 18, 9, 0, 0, 7); g.fill(); }
  if (k === 3) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(76, 182, 104, 38, 12); g.fill(); g.stroke(); ink(5); ln(78, 201, 178, 201); for (const x of [102, 128, 154]) ln(x, 184, x, 218); }
  if (l.face === 'tache') { g.fillStyle = hair; g.beginPath(); g.moveTo(128, 158); g.quadraticCurveTo(170, 144, 212, 176); g.quadraticCurveTo(168, 188, 128, 172); g.quadraticCurveTo(88, 188, 44, 176); g.quadraticCurveTo(86, 144, 128, 158); g.fill(); }
}

export function label(text, bg, fg = '#17131f') {
  const t = canvasTex(384, 80, g => { g.font = '44px Lilita, sans-serif'; const w = Math.min(366, g.measureText(text).width + 40); g.fillStyle = bg; g.beginPath(); g.roundRect(192 - w / 2, 8, w, 62, 31); g.fill(); g.lineWidth = 5; g.strokeStyle = INKC; g.stroke(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 192, 41, 340); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false })); s.scale.set(2.6, 0.54, 1); return s;
}

const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10), H = Math.PI / 2, v = new THREE.Vector3(), nm = new THREE.Matrix3();

const COL = ['#ff8a1f', '#00a9cf', '#ff4f92', '#35b84a', '#8a4be8', '#f0392d'];
const bank = {}, once = (k, fn) => cloneOf(bank[k] ||= fn());
// A scooter facing +z
const scooterMesh = i => once('s' + i, () => { const b = new Batch('gloss'), c = COL[i % 6], d = '#2c2438', m = '#dfe4ee';
  for (const z of [-0.72, 0.86]) { b.add(cyl(0.36, 0.36, 0.2, 16), d, 0, 0.36, z, { r: [0, 0, H] }); b.add(cyl(0.17, 0.17, 0.24, 10), m, 0, 0.36, z, { r: [0, 0, H], ink: false }); }
  b.add(sph(0.5, 14, 10), c, 0, 0.66, -0.62, { s: [0.62, 0.62, 1.15] }); b.add(box(0.44, 0.1, 0.9), c, 0, 0.36, 0.12); b.add(cap(0.17, 0.62), '#3a2a3f', 0, 0.95, -0.5, { r: [H, 0, 0], s: [1.15, 1, 0.55] });
  b.add(box(0.56, 0.95, 0.1), c, 0, 0.82, 0.56, { r: [-0.22, 0, 0] }); b.add(sph(0.36, 12, 8), c, 0, 0.66, 0.86, { s: [0.45, 0.5, 1] }); b.add(cyl(0.06, 0.06, 0.8, 8), m, 0, 1.05, 0.62, { r: [-0.22, 0, 0] });
  b.add(sph(0.2, 12, 9), c, 0, 1.38, 0.56, { s: [1.3, 0.9, 0.9] }); b.add(sph(0.13, 12, 8), '#fff7bf', 0, 1.38, 0.71); b.add(cyl(0.035, 0.035, 0.96, 8), d, 0, 1.44, 0.48, { r: [0, 0, H] }); for (const s of [-1, 1]) { b.add(cyl(0.055, 0.055, 0.2, 8), d, s * 0.42, 1.44, 0.48, { r: [0, 0, H] }); b.add(cyl(0.015, 0.015, 0.3, 5), m, s * 0.3, 1.58, 0.5, { r: [0, 0, s * -0.4], ink: false }); b.add(cyl(0.1, 0.1, 0.03, 10), m, s * 0.37, 1.74, 0.5, { r: [H, 0, 0] }); }
  b.add(box(0.3, 0.1, 0.06), '#ff3030', 0, 0.78, -1.18); b.add(box(0.36, 0.2, 0.03), '#ffffff', 0, 0.56, -1.17); b.add(cyl(0.07, 0.09, 0.6, 8), m, -0.25, 0.4, -0.95, { r: [H - 0.15, 0, 0] }); return b.build(); });
export const BRANDS = [{ name: 'Abhi Aaya', c: '#ff6a1f', f: '#fff' }, { name: 'Bhookh Lagi', c: '#e0245e', f: '#ffe14d' }, { name: 'Kal Pakka', c: '#ffd21f', f: '#28183c' }, { name: 'Garam Garam', c: '#12a150', f: '#fff' }, { name: 'Bas 2 Minute', c: '#6a3fd0', f: '#ffe14d' }, { name: 'Rasta Bhool Gaya', c: '#0f9bd7', f: '#fff' }];
function bagMesh(i, look) { const B = BRANDS[i] || BRANDS[0], G = new THREE.Group(), g = once('bag' + (i || 0), () => new Batch('gloss').add(box(0.74, 0.8, 0.46), B.c).add(box(0.78, 0.1, 0.5), B.f, 0, 0.36, 0).build()); G.add(g);
  const m = bank['bl' + i] ||= new THREE.MeshBasicMaterial({ map: canvasTex(256, 220, c => { c.fillStyle = B.c; c.fillRect(0, 0, 256, 220); c.fillStyle = B.f; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = B.name.split(' '); w.forEach((t, k) => { let s = 84; do c.font = `${s}px Lilita, sans-serif`; while (c.measureText(t).width > 236 && (s -= 4)); c.fillText(t, 128, 110 + (k - (w.length - 1) / 2) * 70); }); }) });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.6), m); q.position.set(0, -0.03, -0.236); q.rotation.y = Math.PI; G.add(q); return G; }
export const parcelMesh = () => once('parcel', () => { const b = new Batch(); b.add(box(1, 0.8, 0.9), '#e0a050', 0, 0, 0); b.add(box(1.03, 0.83, 0.2), '#ff2f7d', 0, 0, 0, { ink: false }); b.add(box(0.2, 0.83, 0.93), '#ff2f7d', 0, 0, 0, { ink: false }); for (const s of [-1, 1]) b.add(new THREE.TorusGeometry(0.17, 0.06, 6, 12), '#ff2f7d', s * 0.17, 0.52, 0, { r: [0, 0.3 * s, 0] }); return b.build(); });
const broomMesh = () => once('broom', () => new Batch().add(cyl(0.05, 0.05, 1.1, 7), '#ff4f7a', 0, -0.5, 0).add(cone(0.3, 0.9, 9), '#e8c35a', 0, -1.3, 0).add(cyl(0.1, 0.12, 0.2, 9), '#2f9fe8', 0, -0.95, 0).build());
const brollyMesh = () => once('brolly', () => { const b = new Batch(); b.add(cyl(0.03, 0.03, 1.9, 6), '#dfe4ee', 0, 0.75, 0); for (let k = 0; k < 8; k++) b.add(new THREE.ConeGeometry(1.25, 0.6, 2, 1, true, k * Math.PI / 4, Math.PI / 4), k % 2 ? '#ffffff' : '#ff4f7a', 0, 1.6, 0); return b.build(); });
export class Rider {
  constructor(name, lookI, hatI, isMe, brand, scene = null) {
    const look = this.look = LOOKS[lookI] || LOOKS[0], bones = [], bone = (p, x = 0, y = 0, z = 0) => { const b = new THREE.Bone(); b.position.set(x, y, z); b.userData.i = bones.length; bones.push(b); p?.add(b); return b; };
    this.root = new THREE.Group(); const fit = this.fit = new THREE.Group(); this.root.add(fit); const L = this; L.tilt = bone(null); fit.add(L.tilt); // fit is what gets squashed, stretched and flipped
    const b = L.body = bone(L.tilt, 0, 1.32, 0); L.head = bone(b, 0, 1.02, 0);
    const limb = (x, y, len) => { const s = bone(b, x, y, 0); s.userData.e = bone(s, 0, -len - 0.03, 0); return s; }, foot = l => { l.userData.f = bone(l.userData.e, 0, -0.56, 0); };
    L.la = limb(-0.28, 0.76, 0.4); L.ra = limb(0.28, 0.76, 0.4); L.ll = limb(-0.12, -0.04, 0.52); L.rl = limb(0.12, -0.04, 0.52); foot(L.ll); foot(L.rl);
    L.glove = bone(L.ra.userData.e, 0, -0.6, 0); L.glove2 = bone(L.la.userData.e, 0, -0.6, 0); L.prop = bone(L.head, 0, 0.86, 0);
    this.root.updateMatrixWorld(true);
    // All parts go into one skinned shape, so each golfer costs only a few draws.
    const P = [], N = [], S = [], U = [], W = [], I = [], part = (bn, g, k, x = 0, y = 0, z = 0, o = {}) => {
      const m = bn.matrixWorld.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), new THREE.Vector3(...(o.s || [1, 1, 1])))), sn = smoothNormals(g), p = g.attributes, base = P.length / 3, [ti, tj] = TILE[k]; nm.getNormalMatrix(m);
      for (let i = 0; i < p.position.count; i++) { v.fromBufferAttribute(p.position, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(p.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); v.set(sn[i * 3], sn[i * 3 + 1], sn[i * 3 + 2]).applyMatrix3(nm).normalize(); S.push(v.x, v.y, v.z); U.push((ti + 0.04 + p.uv.getX(i) * 0.92) / 4, 1 - (tj + 0.96 - p.uv.getY(i) * 0.92) / 2); W.push(bn.userData.i, 0, 0, 0); }
      if (g.index) for (let i = 0; i < g.index.count; i++) I.push(base + g.index.getX(i)); else for (let i = 0; i < p.position.count; i++) I.push(base + i);
    };
    part(b, new THREE.CylinderGeometry(0.2, 0.235, 0.86, 16, 3), 'shirt', 0, 0.42, 0, { s: [1, 1, 0.78] }); part(b, sph(0.235, 14, 6), 'shirt', 0, 0.82, 0, { s: [1.05, 0.4, 0.72] }); part(b, cap(0.2, 0.06), 'shorts', 0, 0.01, 0, { s: [1.08, 1, 0.86] }); part(b, cyl(0.075, 0.085, 0.26, 10), 'skin', 0, 0.93, 0); part(b, new THREE.TorusGeometry(0.13, 0.045, 6, 14), 'white', 0, 0.87, 0.01, { r: [H, 0, 0] });
    part(L.head, cap(0.26, 0.16), 'skin', 0, 0.27, 0); part(L.head, sph(0.07, 10, 8), 'skin', 0, 0.16, 0.3, { s: [0.9, 1.1, 1] }); for (const s of [-1, 1]) part(L.head, sph(0.07, 8, 6), 'skin', s * 0.27, 0.25, 0, { s: [0.6, 1.2, 0.9] });
    for (const a of [L.la, L.ra]) { const e = a.userData.e; part(a, cyl(0.1, 0.13, 0.36, 10), 'shirt', 0, -0.12, 0); part(a, cap(0.062, 0.36), 'skin', 0, -0.22, 0); part(e, cap(0.058, 0.36), 'skin', 0, -0.2, 0); part(e, sph(0.105, 10, 8), 'white', 0, -0.46, 0); }
    for (const a of [L.ll, L.rl]) { const e = a.userData.e; part(a, cyl(0.12, 0.15, 0.4, 10), 'shorts', 0, -0.14, 0); part(a, cap(0.07, 0.44), 'skin', 0, -0.28, 0); part(e, cap(0.068, 0.1), 'skin', 0, -0.06, 0); part(e, cap(0.08, 0.32), 'socks', 0, -0.32, 0); part(a.userData.f, cap(0.105, 0.2), 'shoe', 0, -0.06, 0.1, { r: [H, 0, 0] }); }
    part(L.glove, sph(0.3, 16, 12), 'glove'); part(L.glove, sph(0.12, 8, 6), 'glove', -0.24, 0.06, 0.1); part(L.glove, cyl(0.17, 0.19, 0.16, 12), 'white', 0, 0.3, 0);
    part(L.glove2, sph(0.3, 16, 12), 'glove'); part(L.glove2, sph(0.12, 8, 6), 'glove', 0.24, 0.06, 0.1); part(L.glove2, cyl(0.17, 0.19, 0.16, 12), 'white', 0, 0.3, 0);
    const h = (...a) => part(L.head, ...a);
    if (hatI === 0) { h(new THREE.CylinderGeometry(0.29, 0.29, 0.13, 18, 1, true), 'shorts', 0, 0.5, 0); h(new THREE.CylinderGeometry(0.31, 0.31, 0.05, 18, 1, false, -H, Math.PI), 'shorts', 0, 0.46, 0.17); }
    if (hatI === 1) { for (let k = 0; k < 3; k++) h(new THREE.TorusGeometry(0.235 - k * 0.05, 0.105, 8, 18), k % 2 ? 'socks' : 'shorts', 0, 0.52 + k * 0.1, 0, { r: [H + (k % 2 ? 0.16 : -0.16), 0, 0] }); h(sph(0.07, 10, 8), 'socks', 0, 0.6, 0.33); }
    if (hatI === 2) { h(cone(0.24, 0.62, 16), 'shirt', 0, 0.8, 0); h(sph(0.1, 10, 8), 'white', 0, 1.13, 0); }
    if (hatI === 3) { h(cyl(0.22, 0.29, 0.26, 18), 'shorts', 0, 0.62, 0); h(cyl(0.29, 0.46, 0.12, 18), 'socks', 0, 0.48, 0); }
    if (hatI === 4) { h(new THREE.SphereGeometry(0.3, 16, 8, 0, 7, 0, H), 'shorts', 0, 0.45, 0); h(cyl(0.025, 0.025, 0.16, 6), 'metal', 0, 0.8, 0); part(L.prop, flatBox(0.66, 0.04, 0.12), 'glove'); }
    if (hatI === 5) for (let k = 0; k < 6; k++) h(cone(0.1, 0.44, 7), k % 2 ? 'shorts' : 'glove', 0, 0.7 - Math.abs(k - 2) * 0.03, 0.2 - k * 0.1, { r: [0.35 - k * 0.2, 0, 0] });
    const geo = n => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(W, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W.map((_, i) => i % 4 ? 0 : 1), 4)); g.setIndex(I); return g; };
    const sk = new THREE.Skeleton(bones); this.mats = [toonMat({ map: outfit(look) }), new THREE.MeshBasicMaterial({ map: faces(look), transparent: true })];
    for (const [g, m, sh] of [[geo(N), this.mats[0], true], [geo(S), inkMat, false]]) { const s = new THREE.SkinnedMesh(g, m); s.frustumCulled = false; s.castShadow = s.receiveShadow = sh; fit.add(s); s.bind(sk, new THREE.Matrix4()); }
    const fm = this.mats[1].map; fm.repeat.x = 0.25; this.face = new THREE.Mesh(new THREE.CylinderGeometry(0.268, 0.268, 0.44, 16, 1, true, -1, 2), this.mats[1]); this.face.position.y = 0.28; L.head.add(this.face);
    const sb = new Batch(); for (let i = 0; i < 4; i++) sb.add(new THREE.OctahedronGeometry(0.13), ['#ffe14d', '#ff6fae', '#6ff0ff', '#ffffff'][i], Math.cos(i * H) * 0.55, 0, Math.sin(i * H) * 0.55); this.stars = sb.build(false); fit.add(this.stars);
    this.bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), once2('bubble', () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n,e; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec3 n,e; void main(){ float f=pow(clamp(1.-abs(dot(normalize(n),normalize(e))),0.,1.),2.6); gl_FragColor=vec4(mix(vec3(.2,.9,1.3),vec3(1.2,.5,1.2),n.y*.5+.5)*f*1.3,1.); }' }))); this.bubble.scale.set(0.85, 1.6, 0.85); this.bubble.position.y = 1.4; fit.add(this.bubble);
    this.tag = label(isMe ? 'You' : name, isMe ? '#ffffff' : look.shirt); this.tag.position.y = 3.6; this.root.add(this.tag); this.isMe = isMe;
    this.bubble.scale.set(1.5, 1.7, 1.7); this.bubble.position.y = 1.35;
    // Everything the rider sits on or carries
    const SC = this.scooter = new THREE.Group(); SC.add(scooterMesh(lookI)); fit.add(SC); const bag = bagMesh(brand, look); bag.position.set(0, 0.36, -0.46); b.add(bag);
    // A soft dark patch under the wheels, the light from the lamp, and the tail light
    this.under = new THREE.Mesh(padG, once2('under', () => new THREE.MeshBasicMaterial({ map: soft('0,0,0', 0.62), color: '#0a0620', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }))); this.under.scale.set(1.5, 1, 3.3); this.root.add(this.under);
    this.beamL = new THREE.Mesh(padG, once2('beam', () => new THREE.MeshBasicMaterial({ map: cone2(), color: '#ffe2a8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }))); this.beamL.scale.set(7, 1, 15); this.beamL.position.z = 8.4; this.root.add(this.beamL);
    this.lamps = new THREE.Group(); for (const [c, r, y, z, k] of [['#ff2020', 0.09, 0.78, -1.21, 'tail'], ['#fff0c0', 0.11, 1.38, 0.75, 'head']]) { const m = new THREE.Mesh(once2('lampG', () => new THREE.SphereGeometry(1, 10, 8)), once2(k, () => hot(new THREE.MeshBasicMaterial({ color: c }), 5))); m.position.set(0, y, z); m.scale.set(r * (k === 'tail' ? 1.7 : 1), r * 0.7, r * 0.6); this.lamps.add(m); } SC.add(this.lamps);
    this.box = parcelMesh(); this.box.position.set(0, 1.3, -1.15); this.box.scale.setScalar(0.95); SC.add(this.box); this.beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 9), hot(new THREE.MeshBasicMaterial({ color: '#ff3030' }), 4)); this.beacon.position.set(0, 1.5, 0.75); SC.add(this.beacon);
    this.broom = broomMesh(); this.broom.position.set(0, -0.5, 0); L.ra.userData.e.add(this.broom); this.broom2 = this.broom.clone(); L.la.userData.e.add(this.broom2);
    this.brolly = brollyMesh(); this.brolly.position.set(0.1, 0.9, -0.1); b.add(this.brolly);
    this.flames = [[0.34, 2.6], [0.2, 1.7]].map(([r, l]) => { const g = new THREE.Group(); for (const k of [-1, 1]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, l, 8).translate(0, l / 2, 0).rotateX(-H), g.mat ||= hot(new THREE.MeshBasicMaterial({ fog: false }), 3.2)); m.position.set(k * 0.26, 0.5, -1.1); g.add(m); } SC.add(g); return g; });
    // Eyes that pop out in terror and a tongue that flaps in the wind
    this.eyes = [-1, 1].map(k => { const g = once('eye', () => new Batch().add(sph(0.1, 12, 9), '#ffffff').add(sph(0.04, 8, 6), INKC, 0, 0, 0.085, { ink: false }).build(false)); g.position.set(k * 0.088, 0.35, 0.235); L.head.add(g); return g; });
    this.tongue = once('tongue', () => new Batch().add(new THREE.CapsuleGeometry(0.075, 0.5, 4, 8).translate(0, -0.3, 0), '#ff6f91', 0, 0, 0, { s: [1.2, 1, 0.45] }).build(false)); this.tongue.position.set(0, 0.13, 0.27); L.head.add(this.tongue);
    this.nuts = Array.from({ length: 3 }, () => { const m = thing('nariyal'); m.scale.setScalar(0.9); this.root.add(m); return m; });
    this.rib = scene ? [-1, 1].map(() => new Ribbon(scene, 0.46)) : []; this.sq = 1; this.sqv = 0; this.big = 1; this.flatK = 0; this.whirl = 0; this.tk = 9; this.tn = null; this.wasAir = false;
    this.say = null; this.sayT = 0; this.punchT = 9; this.slide = this.lean = this.tum = this.glv = this.pitch = 0; this.pn = null; this.arm = 1;
  }
  talk(text) { this.hush(); const t = this.say = label(text, '#fffaf0'); t.scale.multiplyScalar(1.25); t.position.y = 4.3; this.root.add(t); this.sayT = 1.9; }
  hush() { if (this.say) { this.say.removeFromParent(); this.say.material.map.dispose(); this.say.material.dispose(); this.say = null; } }
  // s: the rider's state. Works out where every joint should be and eases towards it.
  update(s, dt, time) {
    const L = this, r = this.root, fit = this.fit, ease = q => 1 - Math.exp(-q * dt); r.position.set(s.x, s.y, s.z); r.rotation.y = s.yaw; if (this.say) { this.say.position.y = 3.2 + 1.1 * this.big; if ((this.sayT -= dt) <= 0) this.hush(); }
    if (this.pn !== null && this.pn !== s.punchN) { this.punchT = 0; this.sd = s.side; } this.pn = s.punchN; this.punchT += dt; const down = s.mode === 3, p = this.punchT / 0.34, hit = p < 1 && !down, broom = s.jhadu > 0;
    this.lean += ((down ? 0 : -s.steer * Math.min(1, Math.abs(s.v) / 12) * (s.drifting ? 0.5 : 0.4)) - this.lean) * ease(10); const wob = s.wob > 0 ? Math.sin(time * 24) * 0.25 * Math.min(1, s.wob * 2) : 0, bob = Math.sin(time * 21) * 0.012 * Math.min(1, s.v / 8);
    this.pitch += ((s.air ? -0.22 : 0) + (s.boost > 0 ? -0.1 : 0) - this.pitch) * ease(8);
    this.scooter.rotation.set(this.pitch, this.slide += ((s.drifting ? -(s.dd || Math.sign(s.steer)) * 0.5 : 0) - this.slide) * ease(9), -this.lean + wob); L.tilt.rotation.set(this.pitch, this.scooter.rotation.y, -this.lean * 1.15 + wob);
    const P = {}, set = (n, x, e = 0, z = 0) => { P[n] = [x, 0, z]; P[n + 'e'] = [e, 0, 0]; }; let by = 1.08 + bob, bz = -0.42, G1 = 0.0001, G2 = 0.0001, st = 1, rate = 22;
    P.body = [0.16 + (s.boost > 0 ? 0.25 : 0), 0, -this.lean * 0.3]; P.head = [-0.1 - (s.boost > 0 ? 0.2 : 0), -s.steer * 0.4, this.lean * 0.6]; set('la', -1.02, -0.32, -0.12); set('ra', -1.02, -0.32, 0.12); set('ll', -1.22, 1.32, -0.2); set('rl', -1.22, 1.32, 0.2);
    if (hit) { const z = Math.sin(Math.min(1, p * 1.1 + 0.08) * Math.PI), q = this.sd; rate = 60; P.body = [0.1, -q * 0.35, -q * 0.34 * z]; P.head = [0, q * 0.7, 0]; if (q > 0) set('ra', -0.35, -0.05, 1.5); else set('la', -0.35, -0.05, -1.5); st = 1 + z * 1.15; if (!broom) q > 0 ? G1 = 0.7 + z : G2 = 0.7 + z; }
    else if (s.dance > 0 && !down) { const q = time * 11; rate = 40; by += 0.22 + Math.abs(Math.sin(q)) * 0.25; set('la', -2.7 + Math.sin(q) * 0.5, -0.5, -0.5 - Math.sin(q) * 0.4); set('ra', -2.7 - Math.sin(q) * 0.5, -0.5, 0.5 - Math.sin(q) * 0.4); P.body = [0, Math.sin(q * 0.5) * 0.7, Math.sin(q) * 0.3]; P.head = [Math.sin(q) * 0.3, 0, -Math.sin(q) * 0.5]; }
    if (this.tn !== null && this.tn !== s.trickN) this.tk = 0; this.tn = s.trickN; this.tk += dt; const tu = Math.min(1, this.tk / 0.5), tk = tu < 1 && !down ? s.trick : 0, te = tu * tu * (3 - 2 * tu), arc = Math.sin(tu * Math.PI);
    if (tk === 1) { rate = 40; by += 0.5 * arc; P.body = [1.35, 0, 0]; P.head = [-1.1, 0, 0]; set('la', -3, 0, -0.15); set('ra', -3, 0, 0.15); set('ll', 0.25, 0.1, -0.12); set('rl', 0.25, 0.1, 0.12); }
    if (tk === 2) { rate = 40; by += 0.65 * arc; const q = Math.sin(tu * 19); P.body = [0, 0, q * 0.25]; set('la', -2.8, -0.4, -0.7 - q * 0.3); set('ra', -2.8, -0.4, 0.7 - q * 0.3); set('ll', -0.9 * (q > 0), 1.2 * (q > 0), -0.3); set('rl', -0.9 * (q < 0), 1.2 * (q < 0), 0.3); }
    if (tk === 3) { rate = 40; by += 0.8 * arc; P.body = [0, 0, 0]; set('la', -2.9, -0.5, 0.35); set('ra', -2.9, -0.5, -0.35); set('ll', -1.5, 1.9, -0.9); set('rl', -1.5, 1.9, 0.9); }
    if (tk > 3) { rate = 40; set('la', -0.2, 0, -1.7); set('ra', -0.2, 0, 1.7); if (tk === 6) { by += 0.3 * arc; set('ll', -1.4, 0, -1); set('rl', -1.4, 0, 1); } }
    if (s.shield > 0 && !down && !hit) set('la', -1.5, -1.3, 0.2);
    this.tum = down ? Math.min(1, this.tum + dt * 3.2) : Math.max(0, this.tum - dt * 5); const t = this.tum;
    if (down) { rate = 30; ['la', 'ra', 'll', 'rl'].forEach((n, i) => set(n, Math.sin(time * 17 + i * 2) * 1.1, i > 1 ? 0.6 : -0.5, (i % 2 ? 1 : -1) * 0.8)); P.body = [0, 0, 0]; P.head = [0, 0, 0]; }
    if (t > 0) { const e = t * t * (3 - 2 * t); L.tilt.rotation.set(-e * 7.85, e * 0.5, 0); L.tilt.position.set(e * 0.9, Math.sin(e * Math.PI) * 1.7 + e * 0.28, e * 0.4); this.scooter.rotation.set(0, e * 2.4, -e * 1.42); this.scooter.position.set(-e * 0.7, e * 0.25, e * 1.3); by += (1.32 - by) * e; bz *= 1 - e; } else { L.tilt.position.set(0, 0, 0); this.scooter.position.set(0, 0, 0); }
    const g = dt > 0 ? ease(rate) : 1, to = (b, v) => { if (v) { b.rotation.x += (v[0] - b.rotation.x) * g; b.rotation.y += (v[1] - b.rotation.y) * g; b.rotation.z += (v[2] - b.rotation.z) * g; } };
    for (const n of ['la', 'ra', 'll', 'rl']) { to(L[n], P[n]); to(L[n].userData.e, P[n + 'e']); if (L[n].userData.f) to(L[n].userData.f, [-0.1, 0, 0]); } to(L.body, P.body); to(L.head, P.head); L.body.position.y += (by - L.body.position.y) * g; L.body.position.z += (bz - L.body.position.z) * g;
    L.head.scale.setScalar(1.2); this.arm += (st - this.arm) * ease(50); L.ra.scale.y = this.sd > 0 ? this.arm : 1; L.la.scale.y = this.sd > 0 ? 1 : this.arm; L.glove.scale.setScalar(G1); L.glove2.scale.setScalar(G2); L.glove.scale.y = G1 / this.arm; L.glove2.scale.y = G2 / this.arm;
    this.mats[1].map.offset.x = (down ? 2 : hit || s.wob > 0 ? 3 : s.boost > 0 || s.drifting ? 1 : 0) / 4; this.box.visible = !!s.carry && !down; this.box.rotation.z = Math.sin(time * 5) * 0.06; this.beacon.visible = s.vip > 0; this.beacon.material.color.set(Math.sin(time * 26) > 0 ? '#ff3030' : '#3b74ff');
    this.broom.visible = broom && (!hit || this.sd > 0); this.broom2.visible = broom && (hit && this.sd < 0); this.brolly.visible = s.shield > 0 && !down;
    const F = FLAME[s.bk] || FLAME[0]; this.flames.forEach((g, i) => { g.visible = s.boost > 0 && !down; g.mat.color.set(F[i ? 2 : (time * 22 | 0) % 2]); g.children.forEach(m => m.scale.set(0.9 + Math.random() * 0.4, 0.9 + Math.random() * 0.4, 0.6 + Math.random() * 0.8)); });
    // Squash, stretch, flips and sizes
    if (this.wasAir !== !!s.air) { this.sqv = s.air ? 5.5 : -8; this.wasAir = !!s.air; } this.sqv += ((1 - this.sq) * 210 - this.sqv * 11) * Math.min(dt, 0.03); this.sq = Math.max(0.45, Math.min(1.6, this.sq + this.sqv * Math.min(dt, 0.03)));
    this.big += ((s.giant > 0 ? 2.5 : s.tiny > 0 ? 0.48 : 1) - this.big) * ease(7); this.flatK += ((s.flat > 0 ? 1 : 0) - this.flatK) * ease(s.flat > 0 ? 26 : 12); const fk = this.flatK, z = this.big, wide = (1 / Math.sqrt(this.sq)) * (1 + fk * 0.65); fit.scale.set(z * wide, z * this.sq * (1 - fk * 0.93), z * wide);
    if (down && s.air) this.whirl += dt * 13; else this.whirl += (Math.round(this.whirl / 6.2832) * 6.2832 - this.whirl) * ease(10); fit.rotation.set(-this.whirl + (tk === 4 ? -te * 6.2832 : 0) + (s.boost > 0 && !s.air && !down ? -0.12 : 0), tk === 6 ? te * 6.2832 : s.dance > 0 ? Math.sin(time * 9) * 0.5 : 0, tk === 5 ? te * 6.2832 : 0); PV.set(0, 1.2 * z * (tk || down ? 1 : 0), 0); fit.position.copy(PV).sub(PV.clone().applyEuler(fit.rotation));
    const fear = down ? 1 : hit ? 0 : s.air && s.v > 10 ? 0.6 : s.wob > 0 || s.slow > 0 || s.flat > 0 ? 0.8 : 0; this.pop = (this.pop || 0) + (fear - (this.pop || 0)) * ease(14); this.eyes.forEach((g, i) => { g.visible = this.pop > 0.05; const q = this.pop, w = 1 + q * 0.35 + Math.sin(time * 31 + i * 2) * 0.1 * q; g.scale.set(w, w, 0.4 + q * 2.6); }); const lick = (s.boost > 0 || down || s.air) && !hit; this.tongue.visible = lick; this.tongue.rotation.set(-1.0 - Math.sin(time * 23) * 0.35, Math.sin(time * 17) * 0.7, 0); this.tongue.scale.set(1, s.boost > 0 ? 1.7 : 1.1, 1);
    { const h = Math.max(0, s.y - (s.floor ?? s.y)), q = Math.max(0, 1 - h / 9); this.under.position.y = this.beamL.position.y = 0.07 - h; const w = 1.5 * z * (1 + h * 0.12); this.under.scale.set(w, 1, w * 2.2); this.under.visible = q > 0.05 && h < 9; this.beamL.visible = U.uNight.value > 0.5 && !down && h < 1.5; this.lamps.visible = !(s.flat > 0); }
    this.nuts.forEach((m, i) => { m.visible = i < (s.orbit || 0); const a = time * 4.4 + i * 2.094; m.position.set(Math.cos(a) * 1.9, 0.9 + Math.sin(time * 8 + i) * 0.15, Math.sin(a) * 1.9); m.rotation.y = -a * 2; });
    const tr = s.drifting ? s.drift > 2 ? 3 : s.drift > 1.2 ? 2 : s.drift > 0.5 ? 1 : 0 : 0; this.rib.forEach((R, i) => { const k = i ? 1 : -1, cx = Math.cos(s.yaw), sx = Math.sin(s.yaw); R.update(dt, (s.boost > 0 || tr > 0) && !down, s.x + cx * k * 0.42 * z - sx * 1.0, s.y + 0.55, s.z - sx * k * 0.42 * z - cx * 1.0, cx, -sx, FLAME[s.boost > 0 ? s.bk || 0 : tr] || FLAME[0]); });
    L.stars.visible = down; L.stars.position.y = 1.5; L.stars.rotation.y = time * 6; L.bubble.visible = !down && s.safe > 0.05 && Math.sin(time * 14) > -0.2; L.prop.rotation.y = time * (3 + s.v * 1.5); this.tag.visible = !this.isMe; this.tag.position.y = 0.9 + 2.7 * this.big;
  }
  dispose() { this.hush(); for (const R of this.rib) R.dispose(); for (const g of this.flames) { g.mat.dispose(); g.children.forEach(m => m.geometry.dispose()); } this.root.removeFromParent(); this.root.traverse(o => { if (o.isSkinnedMesh) { o.geometry.dispose(); o.skeleton.dispose(); } }); for (const m of [...this.mats, this.tag.material]) { m.map.dispose(); m.dispose(); } }
}

const shared = {}, once2 = (k, fn) => shared[k] ||= fn(), padG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
export const soft = (c, a) => canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, `rgba(${c},${a})`); r.addColorStop(0.45, `rgba(${c},${a * 0.6})`); r.addColorStop(1, `rgba(${c},0)`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const cone2 = () => canvasTex(128, 128, g => { const d = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const u = y / 127, w = 0.12 + 0.36 * u, s = Math.abs(x / 127 - 0.5) / w, a = Math.max(0, 1 - s * s) * Math.min(1, u * 5) * (1 - u) ** 1.4 * 0.75; d.data.set([255, 255, 255, a * 255], (y * 128 + x) * 4); } g.putImageData(d, 0, 0); });
const PV = new THREE.Vector3(), things = {};
export function thing(kind) { return cloneOf(things[kind] ||= (() => { const b = new Batch('gloss');
  if (kind === 'chappal') { b.add(cap(0.2, 0.42), '#2f8cff', 0, 0, 0, { s: [1.6, 1.6, 0.5] }); b.add(cap(0.17, 0.42), '#ffffff', 0, 0, 0.08, { s: [1.6, 1.6, 0.3], ink: false }); for (const k of [-1, 1]) b.add(cyl(0.05, 0.05, 0.5, 6), '#2f8cff', k * 0.12, 0.12, 0.2, { r: [0, 0, k * 0.5] }); }
  if (kind === 'rocket') { b.add(cyl(0.3, 0.3, 1.5, 12), '#ff2f7d', 0, 0, 0, { r: [H, 0, 0] }); b.add(cone(0.4, 0.8, 12), '#ffd21f', 0, 0, 1.1, { r: [H, 0, 0] }); b.add(cyl(0.05, 0.05, 2.6, 6), '#c99a5b', 0.3, 0, -1.2, { r: [H, 0, 0] }); b.add(cyl(0.31, 0.31, 0.3, 12), '#ffd21f', 0, 0, 0, { r: [H, 0, 0], ink: false }); }
  if (kind === 'bomb') { b.add(ico(0.5, 1), '#2f8a3f', 0, 0.45, 0); b.add(new THREE.TorusGeometry(0.5, 0.06, 6, 16), '#e8d9a0', 0, 0.45, 0, { ink: false }); b.add(new THREE.TorusGeometry(0.5, 0.06, 6, 16), '#e8d9a0', 0, 0.45, 0, { r: [0, H, 0], ink: false }); b.add(cyl(0.04, 0.04, 0.5, 5), '#c33', 0.1, 1.1, 0, { r: [0, 0, -0.3] }); }
  if (kind === 'kela') for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * H).add(cap(0.1, 0.45), '#ffe14d', 0.3, 0.16, 0, { r: [0, 0, 1.2], s: [0.6, 1, 1.2] }).pop(); if (kind === 'kela') b.add(cyl(0.07, 0.12, 0.35, 7), '#c9a41f', 0, 0.42, 0);
  if (kind === 'nariyal') { b.add(sph(0.62, 14, 11), '#8a5528', 0, 0.62, 0, { s: [1, 1.08, 1] }); for (let i = 0; i < 9; i++) b.add(cone(0.07, 0.3, 5), '#c08a4a', Math.cos(i * 0.7) * 0.5, 1.12, Math.sin(i * 0.7) * 0.5, { r: [Math.sin(i * 0.7) * 0.8, 0, -Math.cos(i * 0.7) * 0.8], ink: false }); for (const k of [-1, 1]) { b.add(sph(0.2, 10, 8), '#ffffff', k * 0.22, 0.78, 0.5); b.add(sph(0.09, 8, 6), INKC, k * 0.18, 0.76, 0.68, { ink: false }); b.add(box(0.34, 0.09, 0.1), INKC, k * 0.24, 1.02, 0.56, { r: [0, 0, k * 0.45], ink: false }); } b.add(box(0.4, 0.13, 0.08), '#ffffff', 0, 0.42, 0.58); }
  if (kind === 'ladoo') { b.add(ico(2.6, 2), '#ff9d1f', 0, 0, 0); for (let i = 0; i < 46; i++) { const y = 1 - (i + 0.5) / 23, q = Math.sqrt(1 - y * y), a = i * 2.4; b.add(ico(0.4, 0), i % 5 ? '#ffb93f' : i % 2 ? '#7fc04a' : '#e8262e', Math.cos(a) * q * 2.5, y * 2.5, Math.sin(a) * q * 2.5, { ink: false }); } }
  if (kind === 'dj') { b.add(box(2.2, 3, 1.4), '#28183c', 0, 1.5, 0); for (const [y, q] of [[0.95, 0.8], [2.3, 0.5]]) { b.add(cyl(q, q, 0.2, 18), '#ff2f7d', 0, y, 0.7, { r: [H, 0, 0] }); b.add(cyl(q * 0.6, q * 0.6, 0.24, 16), '#ffd21f', 0, y, 0.72, { r: [H, 0, 0], ink: false }); b.add(sph(q * 0.3, 10, 7), INKC, 0, y, 0.84, { ink: false }); b.add(cyl(q, q, 0.2, 18), '#2fc6f0', 0, y, -0.7, { r: [H, 0, 0] }); } for (const k of [-1, 1]) b.add(sph(0.28, 10, 8), k > 0 ? '#35e07f' : '#ffd21f', k * 0.8, 3.2, 0); }
  return b.build(); })()); }
