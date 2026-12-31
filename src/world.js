// Draws the city, the weather, the traffic and everything that moves except the riders.
import * as THREE from 'three';
import { Batch, box, cyl, sph, cone, ico, free, texMat, toonMat, cloneOf } from './gfx.js';
import { canvasTex, picture, INKC } from './textures.js';
import { model, TREE, PROP } from './models.js';
import { building, Boards, flat, PASTEL, BOLD, pick } from './town.js';
import { buildRace } from './raceworld.js';
import { People } from './people.js';
import { X, Z, XW, ZW, FOOT, RAIL, RAILW, FLY, B0, blocks, maidan, edges, boxes, ramps, holes, bumps, cows, cars, moveCars, flyH, train, railX, gateShut, rnd, reseed, clamp, solids, boxOn, live } from './city.js';
const H = Math.PI / 2, VIEW = 225;
export const MOODS = {
  day: { name: 'Day', sky: ['#3db4f2', '#c9f0ff'], hemi: 2.0, sun: 1.75, sc: '#fff6e0', gc: '#ffffff' },
  evening: { name: 'Sunset', sky: ['#5b4bb0', '#ffb27a'], hemi: 1.55, sun: 1.7, sc: '#ffb070', gc: '#ffe0d0' },
  night: { name: 'Night', sky: ['#120d38', '#3a2f7a'], hemi: 1.15, sun: 0.7, sc: '#9fb4ff', gc: '#a9a0ff', dark: 1 },
  monsoon: { name: 'Monsoon', sky: ['#5f7590', '#a9bccb'], hemi: 1.6, sun: 0.8, sc: '#dfeaff', gc: '#e6f0ff', wet: 1 },
};
function lots(B, S, style, R) {
  const w = R.x1 - R.x0, d = R.z1 - R.z0, q = style === 'house' ? 13 : 19, n = Math.max(1, Math.round(w / q)), m = Math.max(1, Math.round(d / q)), a = w / n, b = d / m;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { if (i > 0 && i < n - 1 && j > 0 && j < m - 1) continue; const cx = R.x0 + (i + 0.5) * a, cz = R.z0 + (j + 0.5) * b, s = []; if (j === 0) s.push([cx, R.z0, Math.PI, a]); if (j === m - 1) s.push([cx, R.z1, 0, a]); if (i === 0) s.push([R.x0, cz, -H, b]); if (i === n - 1) s.push([R.x1, cz, H, b]); building(B, S, style, cx, cz, a, b, s); }
}
const chunks = []; let hemi, sun, sky, scene, city, gates = [], boxMesh, act = [], junk, cityJunk, trainG, rain, mood = MOODS.day, moodK = 'day', glows, race = null, crowd, look = null;
function chunk(x0, x1, z0, z1, B, S) { const g = B.build(true); if (S?.p.length) g.add(S.build()); for (const m of g.children) m.matrixAutoUpdate = false; city.add(g); chunks.push({ g, x0, x1, z0, z1 }); }

export function initWorld(sc) {
  scene = sc; reseed(31337); scene.fog = new THREE.Fog('#fff', 70, VIEW); hemi = new THREE.HemisphereLight('#fff', '#fff', 2); sun = new THREE.DirectionalLight('#fff', 1.7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 5, far: 110 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; scene.add(hemi, sun, sun.target);
  sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 14), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -1; scene.add(sky); city = new THREE.Group(); scene.add(city);
  // Ground: one sheet of road, footpaths laid on top
  { const b = new Batch(), w = B0.x1 - B0.x0, d = B0.z1 - B0.z0; b.add(flat(w, d), '#7d7a92', (B0.x0 + B0.x1) / 2, 0, (B0.z0 + B0.z1) / 2, { t: 'road', ink: false, uv: 'world' });
    const q = (w, d, x, z, c = '#f4f1ff', y = 0.03) => b.add(flat(w, d), c, x, y, z, { ink: false });
    for (const e of edges) { const [i, j] = e.a, len = e.h ? X[i + 1] - X[i] : Z[j + 1] - Z[j], x = X[i], z = Z[j], a0 = (e.h ? XW[i] : ZW[j]) + 6, a1 = len - (e.h ? XW[i + 1] : ZW[j + 1]) - 6; if (!e.h && i === 2 && j > 0 && j < 4) { } else for (let s = a0; s < a1; s += 7) e.h ? q(3, 0.24, x + s + 1.5, z) : q(0.24, 3, x, z + s + 1.5);
      for (const [s, l] of [[a0 - 3.4, 1], [a1 + 3.4, 1]]) if (!(i === 3 && e.h) || l) for (let u = -e.w + 0.9; u < e.w - 0.4; u += 1.5) if (e.h || i !== 2 || Math.abs(u) > FLY.w || j < 1 || j > 3) e.h ? q(2.6, 0.75, x + s, z + u) : q(0.75, 2.6, x + u, z + s); }
    for (const h of holes) { b.add(new THREE.CircleGeometry(h.r + 0.25, 9).rotateX(-H), '#a5a2b8', h.x, 0.035, h.z, { ink: false, s: [1, 1, 0.8] }); b.add(new THREE.CircleGeometry(h.r, 9).rotateX(-H), '#3a3350', h.x, 0.05, h.z, { ink: false, s: [1, 1, 0.8] }); }
    for (const h of bumps) b.add(box(h.h ? 1.1 : h.w * 2 - 0.6, 0.22, h.h ? h.w * 2 - 0.6 : 1.1), '#ffffff', h.x, 0.06, h.z, { t: 'kerb', ink: false });
    city.add(b.build(false)); }
  for (const b of blocks) {
    const B = new Batch(), S = new Boards(), f = FOOT, w = b.x1 - b.x0 + 2 * f, d = b.z1 - b.z0 + 2 * f, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, kerb = (w, d, x, z) => { const g = new THREE.PlaneGeometry(Math.max(w, d), 0.4).rotateX(-H); if (d > w) g.rotateY(H); B.add(new THREE.BoxGeometry(Math.max(w, d), 0.14, 0.4), '#ffffff', x, 0.05, z, { r: [0, d > w ? H : 0, 0], t: 'kerb', ink: false }); };
    const foot = b.style === 'maidan' ? [[w, d, cx, cz]] : b.i === 3 ? [[RAIL - RAILW - b.x0 + f, d, (b.x0 - f + RAIL - RAILW) / 2, cz], [b.x1 + f - RAIL - RAILW, d, (b.x1 + f + RAIL + RAILW) / 2, cz]] : [[w, d, cx, cz]];
    for (const [fw, fd, fx, fz] of foot) { B.add(flat(fw, fd), b.style === 'house' ? '#ffe3cc' : '#ffd9c2', fx, 0.04, fz, { t: 'paving', ink: false, uv: 'world' }); for (const s of [-1, 1]) { kerb(fw, 0.4, fx, fz + s * fd / 2); kerb(0.4, fd, fx + s * fw / 2, fz); } }
    if (b.style === 'maidan') {
      B.add(flat(b.x1 - b.x0, b.z1 - b.z0), '#7fd64f', cx, 0.06, cz, { t: 'grass', ink: false, uv: 'world' }); B.add(flat(4, 24), '#e3c48e', cx, 0.08, cz, { ink: false }); for (const s of [-1, 1]) { B.at(cx, 0, cz + s * 10); PROP.stumps(B); B.pop(); }
      for (let k = 0; k < 26; k++) { const u = (k % 13) / 12, side = k < 13 ? -1 : 1; if (Math.abs(u - 0.5) < 0.07) continue; B.at(cx + side * (w / 2 - 1.6), 0, b.z0 + u * (b.z1 - b.z0), k); (k % 3 ? TREE.round : TREE.palm)(B, { h: 6 }, k * 3); B.pop(); } for (const [x, z] of [[-14, -8], [16, 12], [-10, 26], [8, -30]]) { B.at(cx + x, 0, cz + z, x); PROP.umbrella(B, {}, k4(x)); B.pop(); }
    } else for (const p of b.parts) lots(B, S, b.style, p);
    if (b.gully) { const [x0, x1, z0, z1] = b.gully, al = x1 - x0 > z1 - z0, L = al ? x1 - x0 : z1 - z0; for (let u = 8; u < L - 6; u += 13) { const x = al ? x0 + u : cx, z = al ? cz : z0 + u; B.at(x, 5.6, z, al ? H : 0); B.add(cyl(0.03, 0.03, 6.8, 5), '#fff', 0, 0, 0, { r: [0, 0, H], ink: false }); for (let k = -2; k <= 2; k++) B.add(box(0.8, 1.1, 0.06), pick(BOLD), k * 1.15, -0.55, 0); B.pop(); } }
    if (b.i === 3) { const L = b.z1 - b.z0; B.add(flat(3.4, L + 2 * f), '#ffffff', RAIL, 0.05, cz, { t: 'rail', ink: false }); for (const s of [-1, 1]) B.add(box(0.16, 0.18, L + 2 * f), '#d6deea', RAIL + s * 0.85, 0.12, cz, { ink: false }); if (b.j === 2) { for (const s of [-1, 1]) B.add(box(2.6, 1, L - 12), '#d8d2e6', RAIL + s * 3.6, 0.5, cz); S.add(23, RAIL - 3.4, 3.2, b.z0 + 6, Math.PI, 3, 1.4); S.add(23, RAIL + 3.4, 3.2, b.z1 - 6, 0, 3, 1.4); } }
    // Lamps, trees and stalls stand against the walls, out of the way
    if (b.style !== 'maidan') for (const [L, fn] of [[d, u => [[b.x0 - 0.5, b.z0 + u, H], [b.x1 + 0.5, b.z0 + u, -H]]], [w, u => [[b.x0 + u, b.z0 - 0.5, 0], [b.x0 + u, b.z1 + 0.5, Math.PI]]]]) for (let u = 9; u < L - 2 * f - 4; u += 19) for (const [x, z, r] of fn(u)) { if (Math.abs(x - RAIL) < RAILW + 1) continue; if (b.gully && x > b.gully[0] - 2 && x < b.gully[1] + 2 && z > b.gully[2] - 2 && z < b.gully[3] + 2) continue; const q = rnd(); B.at(x, 0, z, r); if (q < 0.4) B.add(cyl(0.09, 0.13, 6, 7), '#3a4a6a', 0, 3, 0).add(box(0.1, 0.1, 2.2), '#3a4a6a', 0, 6, -0.9).add(sph(0.3, 8, 6), '#fff2b0', 0, 5.85, -1.9), glowAt.push([x + Math.sin(r) * -1.9, 5.7, z + Math.cos(r) * -1.9]); else if (q < 0.75) (b.i === 0 || rnd() < 0.3 ? TREE.palm : TREE.round)(B, { h: 5.5 }, (rnd() * 30) | 0); B.pop(); }
    chunk(b.x0 - f, b.x1 + f, b.z0 - f, b.z1 + f, B, S);
  }
  // Flyover
  { const b = new Batch(), n = 50, l = (FLY.z1 - FLY.z0) / n; for (let i = 0; i < n; i++) { const z = FLY.z0 + (i + 0.5) * l, h0 = flyH(z - l / 2), h1 = flyH(z + l / 2), h = (h0 + h1) / 2, a = -Math.atan2(h1 - h0, l), L = Math.hypot(l, h1 - h0) + 0.05, o = { r: [a, 0, 0], ink: false }; b.add(box(FLY.w * 2 + 0.6, 0.6, L), '#8f8ca6', FLY.x, h - 0.3, z, { ...o, t: 'road' }); if (h > 0.45) for (const s of [-1, 1]) { b.add(box(L, 0.8, 0.3), '#ffffff', FLY.x + s * (FLY.w + 0.35), h + 0.3, z, { r: [0, H, a], t: 'kerb', ink: false }); } b.add(box(0.22, 0.05, L * 0.5), '#f4f1ff', FLY.x, h + 0.02, z, o); if (h < 3.4 && h > 0.3) b.add(box(FLY.w * 2 + 0.5, h, l + 0.05), '#b8b2cc', FLY.x, h / 2 - 0.35, z, { t: 'stone', ink: false }); }
    for (const p of solids) if (p.pier) { b.add(box(1.6, FLY.h, 1.6), '#c4bfd6', FLY.x, FLY.h / 2 - 0.3, (p.z0 + p.z1) / 2); b.add(box(7.6, 0.9, 1.9), '#c4bfd6', FLY.x, FLY.h - 0.9, (p.z0 + p.z1) / 2); } chunk(FLY.x - 5, FLY.x + 5, FLY.z0, FLY.z1, b); }
  // Sea, promenade and the buildings beyond the map
  { const b = new Batch(); b.add(flat(500, 1100), '#2fa8d8', B0.x0 - 253, -0.6, 0, { t: 'water', ink: false, uv: 'world' }); b.add(box(1.2, 1, B0.z1 - B0.z0), '#fff3dc', B0.x0 - 0.6, 0.5, 0, { t: 'stone' }); city.add(b.build(false));
    for (let k = 0; k < 6; k++) { const z0 = B0.z0 + k * (B0.z1 - B0.z0) / 6, z1 = z0 + (B0.z1 - B0.z0) / 6, c = new Batch(); for (let z = z0 + 4; z < z1; z += 9) { c.add(ico(1.3, 0), '#b9b3c6', B0.x0 - 3 - rnd() * 1.5, -0.1, z, { r: [z, z, 0] }); c.add(ico(1.1, 0), '#a49db5', B0.x0 - 5, -0.3, z + 4, { r: [z, 0, z] }); } for (let z = z0 + 10; z < z1; z += 21) { c.at(B0.x0 + 0.7, 0, z, z); TREE.palm(c, { h: 7.5 }, 1); c.pop(); } chunk(B0.x0 - 8, B0.x0, z0, z1, c); }
    const far = (x0, x1, z0, z1, side) => { const c = new Batch(), s = new Boards(); lots2(c, s, x0, x1, z0, z1, side); chunk(x0, x1, z0, z1, c, s); }; for (let i = 0; i < 5; i++) { const w = (B0.x1 - B0.x0) / 5, x = B0.x0 + i * w; far(x, x + w, B0.z0 - 16, B0.z0, 0); far(x, x + w, B0.z1, B0.z1 + 16, Math.PI); } for (let i = 0; i < 6; i++) { const w = (B0.z1 - B0.z0) / 6, z = B0.z0 + i * w; far(B0.x1, B0.x1 + 16, z, z + w, -H); } }
  // Plank ramps and cows
  { for (const r of ramps) { const b = new Batch(), s = new THREE.Shape([new THREE.Vector2(-r.l, 0), new THREE.Vector2(r.l, 0), new THREE.Vector2(r.l, r.y)]), g = new THREE.ExtrudeGeometry(s, { depth: r.w * 2, bevelEnabled: false }).translate(0, 0, -r.w); b.at(r.x, 0, r.z, r.h ? (r.d > 0 ? 0 : Math.PI) : (r.d > 0 ? -H : H)); b.add(g, '#ff9a3a', 0, 0.02, 0, { t: 'wood' }); for (const k of [-1, 0.6]) b.add(new THREE.BoxGeometry(0.5, 0.05, r.w * 1.7), '#fff', k, (k + r.l) / (2 * r.l) * r.y + 0.05, 0, { r: [0, 0, Math.atan2(r.y, 2 * r.l)], ink: false }); chunk(r.x - 4, r.x + 4, r.z - 4, r.z + 4, b); }
    for (const c of cows) { const g = model('cow'); g.position.set(c.x, 0, c.z); g.rotation.y = c.yaw; city.add(g); chunks.push({ g, x0: c.x, x1: c.x, z0: c.z, z1: c.z, near: 130 }); } }
  // Level crossing gates
  for (const [j, z] of Z.entries()) for (const s of [-1, 1]) for (const e of [-1, 1]) { const p = new THREE.Group(), L = ZW[j] - 0.2, a = once('gate' + L, () => new Batch().add(box(L, 0.2, 0.2), '#ffffff', L / 2, 0, 0, { t: 'plain' }).add(box(L / 5, 0.22, 0.22), '#ff3d3d', L * 0.3, 0, 0, { ink: false }).add(box(L / 5, 0.22, 0.22), '#ff3d3d', L * 0.7, 0, 0, { ink: false }).build()), post = once('gpost', () => new Batch().add(box(0.5, 1.5, 0.5), '#ffd02e', 0, 0.75, 0).add(sph(0.22, 8, 6), '#ff3030', 0, 1.7, 0).build()); a.position.y = 1.15; p.add(a, post); p.position.set(RAIL + s * 4.4, 0, z + e * ZW[j]); p.rotation.y = e > 0 ? H : -H; city.add(p); gates.push({ a, z, k: 0 }); chunks.push({ g: p, x0: p.position.x, x1: p.position.x, z0: z, z1: z, near: 110 }); }
  trainG = new THREE.Group(); for (const s of [-1, 1]) { const t = model('train'); t.rotation.y = H; t.scale.setScalar(0.76); t.position.z = s * 8.6; trainG.add(t); } scene.add(trainG);
  for (const c of cars) { const g = model(c.kind, null, c.tint); g.rotation.order = 'YXZ'; scene.add(g); c.g = g; }
  // Power boxes
  { const t = canvasTex(128, 128, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.lineWidth = 10; g.strokeStyle = 'rgba(40,24,60,.95)'; g.strokeRect(5, 5, 118, 118); g.fillStyle = INKC; g.font = '96px Lilita, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 70); }); boxMesh = new THREE.InstancedMesh(box(1.15, 1.15, 1.15), new THREE.MeshBasicMaterial({ map: t }), boxes.length); boxMesh.frustumCulled = false; boxes.forEach((b, i) => boxMesh.setColorAt(i, new THREE.Color(['#ffd21f', '#5fd0ff', '#ff86bd'][i % 3]))); scene.add(boxMesh); }
  // Junk on the footpaths that goes flying
  { const L = []; for (const e of edges) for (let k = 0; k < 5; k++) { const s = rnd() < 0.5 ? 1 : -1, f = 0.14 + rnd() * 0.72, o = s * (e.w + 0.9 + rnd() * 1.6), x = e.h ? X[e.a[0]] + (X[e.b[0]] - X[e.a[0]]) * f : X[e.a[0]] + o, z = e.h ? Z[e.a[1]] + o : Z[e.a[1]] + (Z[e.b[1]] - Z[e.a[1]]) * f; if (e.h && Math.abs(x - RAIL) < 9) continue; L.push({ x, y: 0, z, k: rnd(), n: 1 + (rnd() * 3 | 0) }); } junk = cityJunk = new Junk(L); }
  crowd = new People(scene, matchMedia('(pointer:coarse)').matches ? 60 : 84);
  // Rain
  { const n = 700, p = new Float32Array(n * 6); for (let i = 0; i < n; i++) { const x = Math.random() * 50 - 25, y = Math.random() * 24, z = Math.random() * 50 - 25; p.set([x, y, z, x + 0.12, y + 0.9, z], i * 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#e4f3ff', transparent: true, opacity: 0.55, fog: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain); }
  { const c = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,226,140,.95)'); r.addColorStop(0.3, 'rgba(255,200,90,.4)'); r.addColorStop(1, 'rgba(255,190,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(glowAt.flat(), 3)); glows = new THREE.Points(g, new THREE.PointsMaterial({ map: c, size: 7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); glowCity = g; glows.frustumCulled = false; glows.visible = false; scene.add(glows); }
  dress(null);
}
const k4 = x => Math.abs(x | 0) % 4, glowAt = [], bank = {}, once = (k, fn) => cloneOf(bank[k] ||= fn());
function lots2(B, S, x0, x1, z0, z1, r) { const al = x1 - x0 > z1 - z0, L = al ? x1 - x0 : z1 - z0, n = Math.round(L / 20); for (let i = 0; i < n; i++) { const cx = al ? x0 + (i + 0.5) * L / n : (x0 + x1) / 2, cz = al ? (z0 + z1) / 2 : z0 + (i + 0.5) * L / n, w = al ? L / n : x1 - x0, d = al ? z1 - z0 : L / n; building(B, S, rnd() < 0.7 ? 'flats' : 'chawl', cx, cz, w, d, [r === 0 ? [cx, z1, 0, w] : r === Math.PI ? [cx, z0, Math.PI, w] : [x0, cz, -H, d]]); } }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), O = new THREE.Vector3(1, 1, 1), O2 = new THREE.Vector3(); let glowCity;
const JUNK = [[() => box(0.8, 0.8, 0.8), '#e2a458'], [() => cyl(0.38, 0.32, 0.95, 10), '#3f8fe0'], [() => cone(0.36, 0.95, 10), '#ff6a1f'], [() => sph(0.42, 10, 8), '#c96f3f']];
class Junk { // crates, bins, cones and pots. list: {x, y, z, k: 0..1 picks the kind, n: how many}
  constructor(list) { this.all = []; this.g = new THREE.Group(); const by = [[], [], [], []]; for (const o of list) for (let q = 0; q < o.n; q++) { const x = o.x + (q % 2) * 0.95, z = o.z + (q >> 1) * 0.95, p = { kind: (o.k * 4) | 0, x, y: o.y + 0.45, z, x0: x, y0: o.y + 0.45, z0: z, vx: 0, vy: 0, vz: 0, t: -1, r: 0 }; by[p.kind].push(p); this.all.push(p); }
    this.m = by.map((L, k) => { const m = new THREE.InstancedMesh(JUNK[k][0](), toonMat({ color: JUNK[k][1] }), Math.max(1, L.length)); m.count = L.length; m.castShadow = true; m.frustumCulled = false; this.g.add(m); L.forEach((p, i) => (p.i = i)); return m; }); this.reset(); scene.add(this.g); }
  put(p) { M.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.r, p.r * 0.7, 0)), O); this.m[p.kind].setMatrixAt(p.i, M); this.m[p.kind].instanceMatrix.needsUpdate = true; }
  home(p) { p.t = -1; p.x = p.x0; p.y = p.y0; p.z = p.z0; p.r = p.vx = p.vy = p.vz = 0; this.put(p); }
  reset() { for (const p of this.all) this.home(p); }
  update(dt) { for (const p of this.all) if (p.t >= 0) { p.t += dt; if (p.t > 12) { this.home(p); continue; } if (p.t > 3.2) continue; p.vy -= 18 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 11; if (p.y < p.y0 && p.vy < 0) { p.y = p.y0; p.vy *= -0.45; p.vx *= 0.7; p.vz *= 0.7; } this.put(p); } }
  free() { this.g.removeFromParent(); for (const m of this.m) { m.geometry.dispose(); m.material.dispose(); m.dispose(); } }
}

export function setMood(k) { moodK = k; mood = MOODS[k] || MOODS.day; const shade = mood.dark ? '#8d86d6' : mood.wet ? '#cfd9e8' : k === 'evening' ? '#ffe0cc' : '#ffffff'; crowd.tint.value.set(shade); race?.tint(shade); hemi.intensity = mood.hemi; hemi.color.set(mood.gc); hemi.groundColor.set(mood.dark ? '#5a4a9a' : '#ffe9d0'); sun.intensity = mood.sun; sun.color.set(mood.sc); scene.fog.color.set(mood.sky[1]); scene.fog.far = mood.wet ? 170 : VIEW; rain.visible = !!mood.wet; glows.visible = !!mood.dark; sky.material.map?.dispose();
  const t = canvasTex(1024, 512, (g, w, h) => { const G = g.createLinearGradient(0, 60, 0, 250); G.addColorStop(0, mood.sky[0]); G.addColorStop(1, mood.sky[1]); g.fillStyle = G; g.fillRect(0, 0, w, h); if (mood.dark) { for (let i = 0; i < 160; i++) { g.fillStyle = '#fff'; g.beginPath(); g.arc(Math.random() * w, Math.random() * 230, 0.6 + Math.random() * 1.3, 0, 7); g.fill(); } g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(300, 130, 26, 0, 7); g.fill(); } if (k === 'evening') { g.fillStyle = '#fff0a8'; g.beginPath(); g.arc(512, 236, 34, 0, 7); g.fill(); } });
  if (look) skyline(t.image.getContext('2d'), look, mood);
  if (!mood.dark) for (const c of [1, 2]) picture('cloud' + c, i => { const g = t.image.getContext('2d'); g.globalAlpha = mood.wet ? 0.5 : 0.95; for (let n = 0; n < 6; n++) { const w = 90 + n * 37 % 50; g.drawImage(i, (n * 2 + c) * 84 - 60, 110 + (n * 53 + c * 31) % 85, w, w * i.height / i.width); } t.needsUpdate = true; }); sky.material.map = t; sky.material.needsUpdate = true; return mood; }
// Far-off towers or hills, painted onto the sky
function skyline(g, look, m) {
  const layer = (c, fn) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 300); fn(); g.lineTo(1024, 300); g.fill(); }; if (look === 'ghat') { for (const [c, h, f, q] of [['rgba(70,110,160,.35)', 46, 3, 1], ['rgba(50,120,110,.4)', 30, 5, 4]]) layer(c, () => { for (let x = 0; x <= 1024; x += 8) { const a = x / 1024 * 6.2832; g.lineTo(x, 262 - h * (0.55 + 0.3 * Math.sin(a * f + q) + 0.15 * Math.sin(a * f * 3 + q * 2))); } }); return; }
  let s = 77; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (const [c, h, w] of [['rgba(80,90,170,.3)', 44, 26], ['rgba(70,60,130,.36)', 26, 20]]) { const tops = []; layer(c, () => { for (let x = 0; x < 1024;) { const W = w * (0.5 + r()), y = 262 - h * (0.3 + r() * r() * 1.3); g.lineTo(x, y); g.lineTo(x + W, y); tops.push([x, y, W]); x += W; } }); g.fillStyle = m.dark ? 'rgba(255,225,130,.75)' : 'rgba(255,255,255,.28)'; for (const [x, y, W] of tops) for (let u = x + 3; u < x + W - 3; u += 5) for (let v = y + 4; v < 258; v += 7) if (r() < 0.4) g.fillRect(u, v, 2, 3); } }
// Swaps the grid city for a race circuit, or back. The last circuit is kept, so racing it again is instant.
export function dress(t) {
  if (race && race.t !== t) { race.dispose(); race.junk.free(); race.lights.dispose(); race = null; }
  if (t && !race) { race = buildRace(t); scene.add(race.g); race.junk = new Junk(t.junk); race.lights = new THREE.BufferGeometry(); race.lights.setAttribute('position', new THREE.Float32BufferAttribute(race.glow.flat(), 3)); }
  look = t ? t.look : null; city.visible = !t; cityJunk.g.visible = !t; junk = t ? race.junk : cityJunk; junk.reset(); glows.geometry = t ? race.lights : glowCity; crowd.set(t ? race.people : []); act = boxes.map((_, i) => i).filter(i => boxOn(boxes[i])); boxMesh.count = act.length; act.forEach((b, i) => boxMesh.setColorAt(i, new THREE.Color(['#ffd21f', '#5fd0ff', '#ff86bd', '#7dff9a'][i % 4]))); boxMesh.instanceColor.needsUpdate = true; cullT = 0; setMood(moodK);
}
export const slams = () => race?.t.slaps || [];
export const wet = () => !!mood.wet;

export const setCrowd = n => { crowd.max = n; };
export function setShadows(on) { sun.castShadow = on; }
let cullT = 0;
// f: who the sun follows. gone(i): has box i been taken? say(p): someone on the road just leapt out of the way
export function updateWorld(camera, f, T, dt, gone, riders = [], say) {
  const cam = camera.position, y = f.y || 0; sun.position.set(f.x + 18, y + 44, f.z + 16); sun.target.position.set(f.x, y, f.z); sky.position.copy(cam); if (rain.visible) { rain.position.set(cam.x, ((-T * 26) % 12) - 6 + cam.y - 6, cam.z); }
  if (race) { race.update(T, dt, cam, scene.fog.far); const fx = -camera.matrixWorld.elements[8], fz = -camera.matrixWorld.elements[10]; crowd.update(dt, T, p => { const dx = p.x - cam.x, dz = p.z - cam.z, d = Math.hypot(dx, dz); return d * (dx * fx + dz * fz < -4 ? 2.4 : 1); }, riders, say); }
  else if ((cullT -= dt) <= 0) { cullT = 0.25; for (const c of chunks) { const dx = Math.max(c.x0 - cam.x, 0, cam.x - c.x1), dz = Math.max(c.z0 - cam.z, 0, cam.z - c.z1); c.g.visible = dx * dx + dz * dz < (c.near || scene.fog.far) ** 2; } }
  for (const c of cars) { const dx = c.x - cam.x, dz = c.z - cam.z, on = dx * dx + dz * dz < 160 * 160; c.g.visible = on; if (on) { c.g.position.set(c.x, c.y + Math.abs(Math.sin(T * 9 + c.id)) * (c.up ? 0 : 0.05), c.z); c.g.rotation.set(c.spin * 12.566, c.yaw - H + c.spin * 6.283, c.pitch + c.spin * 6.283); } }
  const t = train(T), rx = railX(); trainG.visible = t.on && rx !== null; trainG.position.set(rx || 0, 0, t.z);
  if (!race) for (const g of gates) { const to = gateShut(T, g.z) ? 0 : 1.25; g.k += (to - g.k) * (1 - Math.exp(-5 * dt)); g.a.rotation.z = g.k; }
  act.forEach((k, i) => { const b = boxes[k], s = gone(k) ? 0.0001 : race ? 1.3 : 1, q = Math.sin(T * 5 + i); M.compose(V.set(b.x, b.y + (race ? 1.45 : 1.1) + Math.abs(q) * 0.3, b.z), Q.setFromEuler(E.set(0.35, T * 1.6 + i, 0.2)), O2.set(s * (1 - q * 0.06), s * (1 + q * 0.1), s * (1 - q * 0.06))); boxMesh.setMatrixAt(i, M); }); boxMesh.instanceMatrix.needsUpdate = true;
  junk.update(dt);
}
export function smash(a) { let n = 0; if (Math.abs(a.v) < 4) return 0; for (const p of junk.all) if (p.t < 0 && Math.abs(p.x - a.x) < 1.2 && Math.abs(p.z - a.z) < 1.2 && Math.abs(a.y - p.y0) < 1.4) { p.t = 0; const s = Math.abs(a.v) * (0.8 + Math.random() * 0.6); p.vx = Math.sin(a.dir) * s + (Math.random() - 0.5) * 9; p.vz = Math.cos(a.dir) * s + (Math.random() - 0.5) * 9; p.vy = 9 + Math.random() * 7; n++; } return n; }

// Little flying dots for dust, confetti and explosions, all in one draw
export function sparks(scene) { const N = 460, m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.17, 0), new THREE.MeshBasicMaterial({ color: '#fff' }), N), L = Array.from({ length: N }, () => ({ t: 1, l: 1 })), C = new THREE.Color(); let i = 0; m.frustumCulled = false; for (let k = 0; k < N; k++) m.setColorAt(k, C.set('#fff')); scene.add(m);
  return { add(x, y, z, n, col, sp = 3, up = 3, size = 1, life = 0.6, g = 6) { for (let k = 0; k < n; k++) { const j = i++ % N, a = Math.random() * 6.28, s = sp * (0.4 + Math.random() * 0.8); Object.assign(L[j], { t: 0, l: life * (0.7 + Math.random() * 0.6), x, y, z, u: Math.cos(a) * s, v: up * (0.5 + Math.random()), w: Math.sin(a) * s, k: size * (0.6 + Math.random() * 0.8), g }); m.setColorAt(j, C.set(Array.isArray(col) ? col[(Math.random() * col.length) | 0] : col)); } m.instanceColor.needsUpdate = true; },
    update(dt) { L.forEach((p, n) => { if (p.t < p.l) { p.t += dt; p.v -= p.g * dt; p.x += p.u * dt; p.y = Math.max(0.05, p.y + p.v * dt); p.z += p.w * dt; } const s = p.t < p.l ? p.k * (1 - p.t / p.l) : 0; M.makeScale(s, s, s); if (s) M.setPosition(p.x, p.y, p.z); m.setMatrixAt(n, M); }); m.instanceMatrix.needsUpdate = true; } }; }

// The painted line on the road that shows the way
export function guide(scene) { const N = 260, g = new THREE.BufferGeometry(), p = new Float32Array(N * 6), u = new Float32Array(N * 4), ix = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(ix);
  const t = canvasTex(64, 128, c => { c.clearRect(0, 0, 64, 128); c.globalAlpha = 0.45; c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 128); c.globalAlpha = 1; c.beginPath(); for (const [x, y] of [[4, 84], [32, 40], [60, 84], [60, 110], [32, 68], [4, 110]]) c.lineTo(x, y); c.fill(); }); t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
  return { mesh: m, set(path, col, ground) { m.visible = !!path; if (!path) return; m.material.color.set(col); let n = 0, d = 0; const pts = []; for (let i = 1; i < path.length; i++) { const [ax, az] = path[i - 1], [bx, bz] = path[i], l = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.ceil(l / 4)); for (let s = i > 1 ? 1 : 0; s <= k; s++) pts.push([ax + (bx - ax) * s / k, az + (bz - az) * s / k]); }
      for (let i = 0; i < pts.length && n < N; i++) { const [x, z] = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * 0.85, nz = -(b[0] - a[0]) / l * 0.85, y = ground(x, z) + 0.09; if (i) d += Math.hypot(x - a[0], z - a[1]); p.set([x - nx, y, z - nz, x + nx, y, z + nz], n * 6); u.set([0, d / 3.4, 1, d / 3.4], n * 4); n++; } g.setDrawRange(0, (n - 1) * 6); g.attributes.position.needsUpdate = g.attributes.uv.needsUpdate = true; }, tick(T) { t.offset.y = -(T * 1.6 % 1); } }; }
export const dispose = free; export { clamp, texMat, maidan };
