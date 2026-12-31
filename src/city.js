// The city: a small Mumbai drawn as a grid of roads, for the free-roaming games. Races use the circuits in track.js instead.
// Everything here is plain numbers, so every phone builds the same place.
import { tracks, mod } from './track.js';
export const X = [-250, -150, -50, 50, 160, 260], Z = [-330, -220, -110, 0, 110, 220, 330];
export const XW = [10, 7.4, 10, 7.8, 8.2, 7.2], ZW = [7.2, 8.2, 7.2, 9.2, 7.2, 8.2, 7.2], FOOT = 3.5, RAIL = 105, RAILW = 5;
export const FLY = { x: -50, w: 4.4, z0: -204, z1: 96, ramp: 42, h: 6.4 };
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const reseed = n => { seed = n; }; export { rnd, clamp };
// Roads that aren't there: between nodes (i,j) and its neighbour. The hotel and the maidan each cover two blocks.
const gone = new Set(['h0,2', 'h2,4']);
export const hasH = (i, j) => i >= 0 && i < X.length - 1 && !gone.has(`h${i},${j}`), hasV = (i, j) => j >= 0 && j < Z.length - 1 && !gone.has(`v${i},${j}`);
const GULLY = { '1,0': 'x', '1,3': 'z', '0,4': 'x', '4,2': 'z', '2,1': 'x', '1,5': 'z', '4,4': 'x' }; // narrow lanes through the middle of a block
const STYLE = [['deco', 'deco', 'deco', 'deco', 'house', 'house'], ['fort', 'fort', 'deco', 'chawl', 'chawl', 'house'], ['fort', 'chawl', 'chawl', 'maidan', 'maidan', 'house'], ['flats', 'chawl', 'chawl', 'flats', 'flats', 'flats'], ['flats', 'flats', 'flats', 'flats', 'house', 'house']];
export const blocks = [], solids = [];
for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) {
  if ((i === 0 && j === 2) || (i === 2 && j === 4)) continue; const j1 = (i === 0 && j === 1) || (i === 2 && j === 3) ? j + 2 : j + 1;
  const b = { i, j, id: i * 6 + j, style: STYLE[i][j], x0: X[i] + XW[i] + FOOT, x1: X[i + 1] - XW[i + 1] - FOOT, z0: Z[j] + ZW[j] + FOOT, z1: Z[j1] - ZW[j1] - FOOT, parts: [] }, g = GULLY[i + ',' + j]; blocks.push(b); if (i === 0 && j === 1) b.style = 'hotel';
  if (b.style === 'maidan') continue; const R = (x0, x1, z0, z1) => b.parts.push({ x0, x1, z0, z1 }), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  if (i === 3) { R(b.x0, RAIL - RAILW, b.z0, b.z1); R(RAIL + RAILW, b.x1, b.z0, b.z1); solids.push({ x0: RAIL - RAILW, x1: RAIL + RAILW, z0: b.z0 + FOOT, z1: b.z1 - FOOT, rail: 1 }); }
  else if (g === 'x') { R(b.x0, b.x1, b.z0, cz - 3.4); R(b.x0, b.x1, cz + 3.4, b.z1); b.gully = [b.x0, b.x1, cz - 3.4, cz + 3.4]; }
  else if (g === 'z') { R(b.x0, cx - 3.4, b.z0, b.z1); R(cx + 3.4, b.x1, b.z0, b.z1); b.gully = [cx - 3.4, cx + 3.4, b.z0, b.z1]; }
  else R(b.x0, b.x1, b.z0, b.z1); solids.push(...b.parts);
}
// The city's outer edge
export const B0 = { x0: X[0] - XW[0] - FOOT, x1: X[5] + XW[5] + FOOT, z0: Z[0] - ZW[0] - FOOT, z1: Z[6] + ZW[6] + FOOT };
for (let z = FLY.z0 + 52; z < FLY.z1 - 40; z += 22) if (![-110, 0].some(q => Math.abs(z - q) < 11)) solids.push({ x0: FLY.x - 0.8, x1: FLY.x + 0.8, z0: z - 0.8, z1: z + 0.8, pier: 1 });
export const flyH = z => z <= FLY.z0 || z >= FLY.z1 ? 0 : FLY.h * smooth(Math.min(1, (z - FLY.z0) / FLY.ramp, (FLY.z1 - z) / FLY.ramp)); const smooth = t => t * t * (3 - 2 * t) * 0.5 + t * 0.5;
export const maidan = blocks.find(b => b.style === 'maidan');
const inR = (r, x, z, p = 0) => x > r.x0 - p && x < r.x1 + p && z > r.z0 - p && z < r.z1 + p;
export function surface(x, z, a) { if (live.track) return a?.q && Math.abs(a.q.o) > a.q.w ? 'foot' : 'road'; if (inR(maidan, x, z)) return 'grass'; for (let i = 0; i < 6; i++) if (Math.abs(x - X[i]) < XW[i]) return 'road'; for (let j = 0; j < 7; j++) if (Math.abs(z - Z[j]) < ZW[j] && !(j === 2 && x < X[1] && x > X[0]) && !(j === 4 && x > X[2] && x < X[3])) return 'road'; return 'foot'; }

// Things on the roads: boxes, ramps, potholes, speed breakers and cows, spread by a fixed roll of the dice.
export const edges = [], boxes = [], ramps = [], holes = [], bumps = [], cows = []; seed = 4242;
for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) { if (hasH(i, j)) edges.push({ a: [i, j], b: [i + 1, j], h: true, w: ZW[j] }); if (hasV(i, j)) edges.push({ a: [i, j], b: [i, j + 1], h: false, w: XW[i] }); }
let bn = 0;
for (const [n, e] of edges.entries()) {
  const at = (f, off) => e.h ? [X[e.a[0]] + (X[e.b[0]] - X[e.a[0]]) * f, Z[e.a[1]] + off] : [X[e.a[0]] + off, Z[e.a[1]] + (Z[e.b[1]] - Z[e.a[1]]) * f], fly = !e.h && e.a[0] === 2 && e.a[1] > 0 && e.a[1] < 4, rail = e.h && e.a[0] === 3;
  const row = (f, k, w) => { for (let q = 0; q < k; q++) { const [x, z] = at(f, (q - (k - 1) / 2) * w); boxes.push({ i: bn++, x, z, y: fly ? flyH(z) : 0 }); } };
  if (fly) { if (e.a[1] === 1 || e.a[1] === 2) row(0.62, 2, 3.2); continue; } if (rail) { if (n % 2) row(0.24, 3, 3.4); continue; }
  const r = rnd(); if (r < 0.62) row(0.5, 3, e.w * 0.52);
  else if (r < 0.86) { const d = rnd() < 0.5 ? 1 : -1, [x, z] = at(0.5, (rnd() < 0.5 ? 1 : -1) * e.w * 0.45); ramps.push({ x, z, h: e.h, d, w: 1.9, l: 3.4, y: 1.7 }); }
  if (rnd() < 0.5) { const [x, z] = at(0.22 + rnd() * 0.1, (rnd() - 0.5) * e.w * 1.2); holes.push({ x, z, r: 1.1 + rnd() * 0.6 }); } if (rnd() < 0.5) { const [x, z] = at(0.7 + rnd() * 0.1, (rnd() - 0.5) * e.w * 1.2); holes.push({ x, z, r: 1.1 + rnd() * 0.6 }); }
  if (rnd() < 0.28) { const [x, z] = at(0.33, 0); bumps.push({ x, z, h: e.h, w: e.w }); } if (rnd() < 0.2) { const [x, z] = at(0.63, (rnd() - 0.5) * e.w * 0.6); cows.push({ x, z, yaw: rnd() * 6.28 }); }
}
// Ramps on the race circuits face the way the race goes
{ const m = maidan, cx = (m.x0 + m.x1) / 2, cz = (m.z0 + m.z1) / 2; for (const s of [-1, 0, 1]) boxes.push({ i: bn++, x: cx + s * 6, z: cz + 28, y: 0 }); cows.push({ x: cx - 18, z: cz - 40, yaw: 1 }, { x: cx + 20, z: cz + 50, yaw: 4 }); }

const rampH = (r, x, z) => { const u = (r.h ? x - r.x : z - r.z) * r.d, v = r.h ? z - r.z : x - r.x; return Math.abs(v) < r.w && Math.abs(u) < r.l ? r.y * (u + r.l) / (2 * r.l) : 0; };
// Height of whatever is under someone who is currently at height y: road, plank ramp, or the flyover if they're up on it.
export function ground(x, z, y = 0, p = null) {
  if (live.track) return live.track.ground(x, z, y, p);
  if (Math.abs(x - FLY.x) < FLY.w + 0.6 && z > FLY.z0 && z < FLY.z1) { const h = flyH(z); if (y > h - 0.9) return h; }
  for (const r of ramps) if (Math.abs(x - r.x) < 4 && Math.abs(z - r.z) < 4) { const h = rampH(r, x, z); if (h && y > h - 0.8) return h; } return 0;
}
// Pushes a circle out of walls. Returns the wall's direction, or null.
export function collide(a, r = 0.65) {
  if (live.track) return live.track.collide(a, r); let hit = null; const push = (nx, nz, d) => { a.x += nx * d; a.z += nz * d; hit = { x: nx, z: nz }; };
  if (a.x < B0.x0 + r) push(1, 0, B0.x0 + r - a.x); if (a.x > B0.x1 - r) push(-1, 0, a.x - B0.x1 + r); if (a.z < B0.z0 + r) push(0, 1, B0.z0 + r - a.z); if (a.z > B0.z1 - r) push(0, -1, a.z - B0.z1 + r);
  const inFly = Math.abs(a.x - FLY.x) < FLY.w + r && a.z > FLY.z0 && a.z < FLY.z1;
  if (inFly) { const h = flyH(a.z), s = Math.sign(a.x - FLY.x) || 1, d = Math.abs(a.x - FLY.x);
    if (a.y > h - 0.9) { if (h > 0.5 && a.y < h + 1.2 && d > FLY.w - r) push(-s, 0, d - FLY.w + r); return hit; } if (h < 3.1) push(s, 0, FLY.w + r - d); }
  for (const b of solids) if (a.x > b.x0 - r && a.x < b.x1 + r && a.z > b.z0 - r && a.z < b.z1 + r) {
    const l = a.x - b.x0 + r, q = b.x1 + r - a.x, t = a.z - b.z0 + r, w = b.z1 + r - a.z, m = Math.min(l, q, t, w); m === l ? push(-1, 0, l) : m === q ? push(1, 0, q) : m === t ? push(0, -1, t) : push(0, 1, w);
  } for (const q of ramps) if (Math.abs(a.x - q.x) < 4.5 && Math.abs(a.z - q.z) < 4.5) { const h = rampH(q, a.x, a.z); if (h > 0.9 && a.y < h - 0.8) { const v = q.h ? a.z - q.z : a.x - q.x, w = Math.sign(v) || 1, d = q.w - Math.abs(v) + 0.05; q.h ? push(0, w, d) : push(w, 0, d); } }
  return hit;
}
export const inside = (x, z, p = 0, s0 = null, y = 0) => live.track ? live.track.inside(x, z, p, s0, y) : x < B0.x0 || x > B0.x1 || z < B0.z0 || z > B0.z1 || solids.some(b => !b.pier && inR(b, x, z, p));

// Places a parcel can come from or go to
const P = (name, i, j, h, side) => { const e = edges.find(q => q.a[0] === i && q.a[1] === j && q.h === h), off = side * (e.w + 0.6); return { name, x: h ? (X[i] + X[i + 1]) / 2 : X[i] + off, z: h ? Z[j] + off : (Z[j] + Z[j + 1]) / 2, face: h ? (side > 0 ? Math.PI : 0) : (side > 0 ? -Math.PI / 2 : Math.PI / 2) }; };
export const PLACES = [P('Marine Drive', 0, 1, false, -1), P('Sea View Hotel', 0, 2, false, 1), P('Fort Office', 1, 0, true, 1), P('Terminus', 2, 0, true, 1), P('Fish Market', 2, 2, true, -1), P('Shivaji Maidan', 3, 3, false, -1), P('Dadar Chawl', 1, 4, false, 1), P('Bandra Bungalow', 0, 5, true, 1), P('Joggers Lane', 0, 4, false, -1), P('Film Studio', 2, 5, true, 1), P('BKC Tower', 4, 2, false, 1), P('Startup Park', 4, 3, true, 1), P('Powai Heights', 5, 4, false, -1), P('Airport Road', 4, 6, true, -1), P('Kurla Junction', 4, 0, false, 1), P('Seven Hills', 5, 0, false, -1)];

// Route finding over the road grid
const key = (i, j) => i * 7 + j, nodes = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) nodes[key(i, j)] = { x: X[i], z: Z[j], n: [] };
for (const e of edges) { const a = key(...e.a), b = key(...e.b), d = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z); nodes[a].n.push([b, d]); nodes[b].n.push([a, d]); e.ka = a; e.kb = b; e.len = d; }
function nearEdge(x, z) { let best = null, bd = 1e9; for (const e of edges) { const a = nodes[e.ka], b = nodes[e.kb], px = clamp(x, a.x, b.x), pz = clamp(z, a.z, b.z), d = Math.hypot(x - px, z - pz) - e.w; if (d < bd) { bd = d; best = { e, x: px, z: pz }; } } return best; }
export function route(x, z, tx, tz, yaw = null) {
  const s = nearEdge(x, z), t = nearEdge(tx, tz); if (s.e === t.e || Math.hypot(x - tx, z - tz) < 16) return lane([[s.x, s.z], [t.x, t.z]], x, z, tx, tz);
  const D = new Float64Array(42).fill(1e9), from = new Int16Array(42).fill(-1), done = new Uint8Array(42), T = [t.e.ka, t.e.kb];
  for (const k of [s.e.ka, s.e.kb]) { const n = nodes[k], dx = n.x - s.x, dz = n.z - s.z, d = Math.hypot(dx, dz); D[k] = d + (yaw !== null && d > 6 && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d < -0.3 ? 30 : 0); }
  for (;;) { let u = -1; for (let k = 0; k < 42; k++) if (!done[k] && D[k] < 1e9 && (u < 0 || D[k] < D[u])) u = k; if (u < 0) break; done[u] = 1; for (const [v, d] of nodes[u].n) if (D[u] + d < D[v]) { D[v] = D[u] + d; from[v] = u; } }
  const end = k => D[k] + Math.hypot(nodes[k].x - t.x, nodes[k].z - t.z); let k = end(T[0]) < end(T[1]) ? T[0] : T[1]; const pts = [[t.x, t.z]]; for (; k >= 0; k = from[k]) pts.unshift([nodes[k].x, nodes[k].z]); pts.unshift([s.x, s.z]); return lane(pts, x, z, tx, tz);
}
const off = (horiz, c) => horiz ? ZW[Z.indexOf(c)] * 0.45 : c === FLY.x ? 7.2 : XW[X.indexOf(c)] * 0.45;
// Moves a centre line over to the left lane and rounds its corners.
function lane(p, x, z, tx, tz) {
  p = p.filter((q, i) => !i || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 0.5); if (p.length < 2) return [[x, z], [tx, tz]];
  const L = []; for (let i = 1; i < p.length; i++) { const dx = Math.sign(p[i][0] - p[i - 1][0]), dz = Math.sign(p[i][1] - p[i - 1][1]), h = !!dx, o = off(h, h ? p[i][1] : p[i][0]) || 3; const l = { h, dx, dz, c: h ? p[i][1] - dx * o : p[i][0] + dz * o }; const m = L[L.length - 1]; if (m && m.h === h) continue; L.push(l); }
  const out = [[x, z]], f = L[0], g = L[L.length - 1], a = f.h ? [x + f.dx * 7, f.c] : [f.c, z + f.dz * 7]; const c = []; for (let i = 1; i < L.length; i++) c.push(L[i].h ? [L[i - 1].c, L[i].c] : [L[i].c, L[i - 1].c]);
  const e = g.h ? [tx - g.dx * 5, g.c] : [g.c, tz - g.dz * 5], ahead = (u, v, l) => (v[0] - u[0]) * l.dx + (v[1] - u[1]) * l.dz > 2; if (ahead(a, c[0] || e, f)) out.push(a);
  c.forEach((q, i) => { const A = L[i], B = L[i + 1], r = 6; if (ahead(out[out.length - 1], [q[0] - A.dx * r, q[1] - A.dz * r], A)) out.push([q[0] - A.dx * r, q[1] - A.dz * r]); out.push([q[0] - A.dx * r * 0.27 + B.dx * r * 0.27, q[1] - A.dz * r * 0.27 + B.dz * r * 0.27], [q[0] + B.dx * r, q[1] + B.dz * r]); });
  if (ahead(out[out.length - 1], e, g)) out.push(e); out.push([tx, tz]); return out;
}
// The same for a rider, who may be up on the flyover and has to come down first
export const onFly = a => a.y > 0.8 && Math.abs(a.x - FLY.x) < FLY.w + 0.6 && a.z > FLY.z0 && a.z < FLY.z1;
export function routeFor(a, tx, tz) { if (!onFly(a)) return route(a.x, a.z, tx, tz, a.yaw); const d = Math.cos(a.yaw) > 0 ? 1 : -1, z = (d > 0 ? FLY.z1 : FLY.z0) + d * 3; return [[a.x, a.z], [FLY.x + d * 1.5, a.z + d * 6], ...route(FLY.x + d * 1.5, z, tx, tz, d > 0 ? 0 : Math.PI)].filter((q, i) => i < 2 || (q[1] - a.z) * d > 8 || i > 2); }
export const lengthOf = p => { let d = 0; for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return d; };

// Traffic goes round and round fixed loops, so where every car is depends only on the match clock.
const REG = [[0, 1, 0, 1], [0, 1, 1, 3], [0, 1, 3, 5], [0, 1, 5, 6], [1, 2, 0, 2], [1, 2, 2, 3], [1, 2, 3, 5], [1, 2, 5, 6], [2, 3, 0, 1], [2, 3, 1, 3], [2, 3, 3, 5], [2, 3, 5, 6], [4, 5, 0, 2], [4, 5, 2, 3], [4, 5, 3, 5], [4, 5, 5, 6]];
export const SIZE = { car: [2.05, 0.95], taxi: [2.05, 0.95], rickshaw: [1.6, 0.85], bus: [4.6, 1.2], van: [2.4, 1], scooter: [1, 0.4], doubledecker: [4.4, 1.25], handcart: [1.7, 0.7] };
export const cars = []; seed = 99;
for (const [n, [i0, i1, j0, j1]] of REG.entries()) {
  const o = (l, c) => off(l, c), x0 = X[i0] + o(false, X[i0]), x1 = X[i1] - o(false, X[i1]), z0 = Z[j0] + o(true, Z[j0]), z1 = Z[j1] - o(true, Z[j1]), C = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], pts = [], r = 6; // left lane is the inside of the loop
  for (let k = 0; k < 4; k++) { const c = C[k], p = C[(k + 3) % 4], q = C[(k + 1) % 4], u = [Math.sign(p[0] - c[0]), Math.sign(p[1] - c[1])], w = [Math.sign(q[0] - c[0]), Math.sign(q[1] - c[1])]; for (let t = 0; t <= 6; t++) { const s = t / 6, a = (1 - s) ** 2, b = s * s; pts.push([c[0] + (u[0] * a + w[0] * b) * r, c[1] + (u[1] * a + w[1] * b) * r]); } }
  pts.push(pts[0]); const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); const len = cum[cum.length - 1], N = Math.max(2, Math.round(len / 105)), v = 7 + (n * 37 % 5) * 0.8, K = ['rickshaw', 'taxi', 'car', 'bus', 'rickshaw', 'scooter', 'van', 'taxi', 'doubledecker', 'rickshaw', 'car', 'handcart'];
  for (let k = 0; k < N; k++) { let kind = K[(k * 5 + n * 3) % K.length]; if (kind === 'handcart') kind = 'rickshaw'; cars.push({ id: cars.length, kind, tint: (rnd() * 6) | 0, pts, cum, len, v, s0: (k + rnd() * 0.45) * len / N, hx: SIZE[kind][0], hz: SIZE[kind][1], x: 0, z: 0, yaw: 0, seg: 0 }); }
}
// The circuits add their own power boxes and traffic
for (const t of tracks) { for (const r of t.boxRows) for (const o of r.o) { const p = t.at(r.s, o); boxes.push({ i: bn++, x: p.x, y: p.y, z: p.z, tr: t.n }); } for (const c of t.traffic) cars.push({ id: cars.length, ...c }); }
export { tracks }; export const live = { track: null, jam: 0.65 }; // jam: how much of the traffic is out, 0 to 1
export function useTrack(n) { live.track = n === null ? null : tracks[n]; for (const c of cars) { c.x = c.z = 1e4; c.seg = 0; c.fly = -99; } }
export const boxOn = b => (b.tr ?? null) === (live.track ? live.track.n : null);
// Where every vehicle is depends only on the clock. One that a giant or a VIP hits goes spinning into the air and comes back down on its spot.
export const FLY_T = 2.6;
export function moveCars(T) {
  const tn = live.track ? live.track.n : undefined;
  for (const c of cars) {
    if (c.tr !== tn) continue; if (c.rk >= live.jam) { c.x = c.z = 1e4; c.up = false; continue; } c.y = c.pitch = 0;
    if (c.path) { const q = mod(c.s0 + c.v * T, c.len) / c.ds, i = Math.floor(q) % c.path.length, a = c.path[i], b = c.path[(i + 1) % c.path.length], f = q - Math.floor(q); c.x = a.x + (b.x - a.x) * f; c.y = a.y + (b.y - a.y) * f; c.z = a.z + (b.z - a.z) * f; c.yaw = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * f; c.pitch = a.pitch + (b.pitch - a.pitch) * f; }
    else { const s = mod(c.s0 + c.v * T, c.len); let k = c.seg; if (c.cum[k] > s) k = 0; while (c.cum[k + 1] < s) k++; c.seg = k; const a = c.pts[k], b = c.pts[k + 1], f = (s - c.cum[k]) / (c.cum[k + 1] - c.cum[k]); c.x = a[0] + (b[0] - a[0]) * f; c.z = a[1] + (b[1] - a[1]) * f; const y = Math.atan2(b[0] - a[0], b[1] - a[1]); c.yaw += Math.atan2(Math.sin(y - c.yaw), Math.cos(y - c.yaw)) * 0.2; }
    const u = (T - c.fly) / FLY_T; c.up = u >= 0 && u < 1; c.spin = c.up ? u : 0; if (c.up) c.y += 40 * u * (1 - u);
  }
}
// The local train. In the city it passes every 34 seconds; at the bazaar one is never far away.
export const TRAIN = { P: 34, v: 32, L: 34 };
export const railX = () => live.track ? live.track.rail : RAIL;
export function train(T) { if (live.track) { if (live.track.rail === null) return { z: 1e4, d: 1, on: false, v: 40 }; const n = Math.floor(T / 11), d = n % 2 ? -1 : 1; return { z: d * (-230 + 42 * (T - n * 11)), d, on: true, v: 42 }; } const n = Math.floor(T / TRAIN.P), d = n % 2 ? -1 : 1, z = d * (-470 + TRAIN.v * (T - n * TRAIN.P)); return { z, d, on: Math.abs(z) < 460, v: TRAIN.v }; }
export const gateShut = (T, z) => { const t = train(T), u = (z - t.z) * t.d; return t.on && u > -TRAIN.L - 4 && u < t.v * (live.track ? 1.7 : 3.2); };
