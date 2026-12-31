// Race circuits: wide, winding roads drawn from a list of corners. Everything here is plain numbers, so every phone builds the same place.
// s is metres round the lap, o is metres to the left of the middle.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mod = (v, n) => ((v % n) + n) % n, sm = t => t * t * (3 - 2 * t), wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
export const DS = 2.5, EDGE = 2.6; // spacing of points along the road, width of the footpath before the barrier
export const GAIR = 17; // gravity in a race: a little floaty, so jumps hang

// Corners c: [x, z, radius]. Places along the road are written as corner number + fraction of the way to the next corner.
// y: heights [place, metres, 1 = the road ends here and drops at once]. deck: stretches held up by pillars.
const SPEC = [
  { name: 'Marine Drive', say: 'Sweeping sea-side bends and a jump over five buses', look: 'marine', w: 10.5, start: 10.45,
    c: [[-146, -214, 30], [-164, -72, 60], [-118, -8, 34], [-164, 56, 34], [-118, 122, 34], [-150, 196, 26], [-52, 204, 24], [-62, 128, 19], [2, 112, 20], [6, 196, 22], [100, 190, 26], [112, 100, 26], [52, 52, 26], [116, -18, 30], [56, -84, 26], [118, -140, 26], [66, -206, 26], [-20, -160, 30], [-84, -220, 28]],
    y: [], jumps: [{ u: 0.42, kind: 'mega', h: 3.6, L: 13, vy: 14.5, v: 23, over: 'buses' }, { u: 15.42, kind: 'dirt', o: -4.5, hw: 4, h: 2.2, L: 8, vy: 11, v: 18 }, { u: 13.42, kind: 'plank', o: 0, hw: 4.4, h: 2.6, L: 9, vy: 12, v: 19 }],
    boxes: [1.62, 3.5, 6.45, 8.5, 11.45, 14.45, 16.5], pads: [[0.24, 0], [2.3, 4], [4.25, -4], [7.5, 0], [9.3, 4], [12.25, -4], [17.5, 4]], jcb: [[2.5, 1], [9.62, -1], [16.75, 1]], roller: [[12.62, -3]], chappal: [[5.55, 3], [11.2, -3]], baraat: [[17.72, 1]], cows: [[3.68, 3], [14.66, -3]] },
  { name: 'Flyover Fiasco', say: 'Up the half-built flyover, then straight off the end', look: 'works', w: 10, start: 0.3,
    c: [[-128, 176, 30], [-134, 34, 30], [100, 46, 24], [104, -46, 24], [-96, -36, 40], [-156, -70, 26], [-140, -156, 26], [-72, -124, 24], [-26, -190, 24], [66, -176, 26], [58, -110, 22], [4, -92, 24], [-6, 92, 24], [58, 122, 24], [128, 84, 26], [140, 178, 28], [34, 200, 40]],
    y: [[0, 0], [1.08, 0], [1.44, 8.5], [3.66, 8.5, 1], [4, 0]], deck: [[1.13, 3.66]], jumps: [{ u: 3.66, kind: 'end', h: 1.2, L: 8, vy: 7.5, v: 23 }, { u: 11.4, kind: 'dirt', o: 4, hw: 4, h: 2.2, L: 8, vy: 10.5, v: 18 }, { u: 15.46, kind: 'mega', h: 3.4, L: 12, vy: 14, v: 23, over: 'jcbs' }],
    boxes: [0.62, 2.45, 5.5, 6.62, 8.35, 11.68, 14.4], pads: [[1.12, 0], [1.62, -4], [3.4, 0], [6.3, 4], [11.2, 4], [13.5, 4], [15.3, 0]], jcb: [[4.72, 1], [8.62, -1], [11.85, -1], [12.5, 1]], roller: [[0.82, 4], [10.5, 0]], chappal: [[2.62, -3], [7.5, 3], [14.62, -3]], baraat: [], cows: [[6.42, -3]] },
  { name: 'Ghat Ghumao', say: 'Eight hairpins up the hill and a huge leap back down', look: 'ghat', w: 9.5, start: 0.3,
    c: [[-96, 190, 26], [84, 190, 20], [84, 150, 20], [-56, 150, 20], [-56, 110, 20], [76, 110, 20], [76, 70, 20], [-46, 70, 20], [-46, 30, 20], [70, 24, 26], [104, -50, 28], [44, -104, 26], [-18, -70, 26], [-70, -138, 28], [-152, -112, 30], [-120, 0, 30], [-164, 58, 28], [-122, 116, 28], [-160, 186, 28]],
    y: [[0, 0], [0.6, 0], [2.5, 5], [4.5, 10], [6.5, 15], [8.5, 20], [10.5, 26], [13.4, 28], [14.37, 27, 1], [14.82, 15], [16, 11], [17.2, 4], [18.4, 0]], deck: [], jumps: [{ u: 14.37, kind: 'mega', h: 2, L: 9, vy: 9.5, v: 23, over: 'falls' }, { u: 16.44, kind: 'plank', o: 0, hw: 4.2, h: 2.4, L: 9, vy: 11.5, v: 19 }, { u: 9.4, kind: 'dirt', o: 3.5, hw: 3.8, h: 2, L: 8, vy: 10.5, v: 18 }],
    boxes: [0.62, 2.62, 4.5, 6.5, 8.55, 11.5, 13.45, 17.5], pads: [[0.45, 4], [2.35, -4], [4.72, 4], [6.32, -4], [10.5, 4], [14.24, 0], [15.6, 3]], jcb: [[4.3, 1], [8.32, -1], [17.72, 1]], roller: [[2.82, 0]], chappal: [[6.72, 3], [12.5, -3]], baraat: [], cows: [[0.8, -3], [11.72, 3], [15.35, -3]] },
  { name: 'Bazaar Local', say: 'Market lanes and a leap over the local train', look: 'bazaar', w: 9.2, start: 0.16, rail: 0,
    c: [[-166, 130, 24], [104, 142, 26], [110, 76, 22], [44, 66, 22], [50, 0, 22], [128, -12, 24], [138, -110, 26], [52, -122, 24], [44, -64, 20], [-56, -72, 22], [-62, -140, 24], [-156, -132, 26], [-146, -56, 24], [-78, -20, 22], [-92, 44, 22], [-166, 52, 24]],
    y: [], jumps: [{ u: 0.53, kind: 'mega', h: 3.8, L: 13, vy: 14.5, v: 23, over: 'train' }, { u: 5.44, kind: 'plank', o: 3, hw: 4, h: 2.4, L: 9, vy: 11.5, v: 19 }, { u: 11.5, kind: 'dirt', o: -3.5, hw: 3.8, h: 2.2, L: 8, vy: 11, v: 18 }],
    boxes: [0.3, 2.45, 4.4, 6.5, 8.72, 10.4, 12.4, 14.5], pads: [[0.43, 0], [1.5, 3], [3.5, -3], [5.22, 3], [8.3, 0], [13.6, 3]], jcb: [[4.65, -1], [6.75, 1], [12.66, -1]], roller: [[10.6, 3]], chappal: [[2.7, 3], [9.5, -3], [14.7, 3]], baraat: [[13.36, -1]], cows: [[7.5, 2]] },
];

function outline(C) { // straight lines joined by round corners
  const n = C.length, out = [];
  for (let i = 0; i < n; i++) {
    const P = C[i], A = C[(i + n - 1) % n], B = C[(i + 1) % n], la = Math.hypot(A[0] - P[0], A[1] - P[1]), lb = Math.hypot(B[0] - P[0], B[1] - P[1]), u = [(A[0] - P[0]) / la, (A[1] - P[1]) / la], v = [(B[0] - P[0]) / lb, (B[1] - P[1]) / lb], phi = Math.acos(clamp(u[0] * v[0] + u[1] * v[1], -1, 1)), t = P[2] / Math.tan(phi / 2);
    const m = [u[0] + v[0], u[1] + v[1]], ml = Math.hypot(...m) || 1, d = P[2] / Math.sin(phi / 2), c = [P[0] + m[0] / ml * d, P[1] + m[1] / ml * d], a0 = Math.atan2(P[1] + u[1] * t - c[1], P[0] + u[0] * t - c[0]), sw = wrapA(Math.atan2(P[1] + v[1] * t - c[1], P[0] + v[0] * t - c[0]) - a0), k = Math.max(3, Math.ceil(Math.abs(sw) * P[2] / 1.5));
    for (let q = 0; q <= k; q++) out.push([c[0] + Math.cos(a0 + sw * q / k) * P[2], c[1] + Math.sin(a0 + sw * q / k) * P[2]]); out.tan = (out.tan || []).concat([[i, t, la, lb]]);
  }
  return out;
}
let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

export function build(spec, n) {
  const raw = outline(spec.c), cum = [0]; for (let i = 0; i < raw.length; i++) { const a = raw[i], b = raw[(i + 1) % raw.length]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L0 = cum[raw.length], N = Math.round(L0 / DS), ds = L0 / N, spot = u => { const i = Math.floor(u), f = u - i, a = spec.c[i % spec.c.length], b = spec.c[(i + 1) % spec.c.length]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
  let k = 0; const even = []; for (let i = 0; i < N; i++) { const s = i * ds; while (cum[k + 1] < s) k++; const f = (s - cum[k]) / (cum[k + 1] - cum[k] || 1), a = raw[k], b = raw[(k + 1) % raw.length]; even.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
  // Begin the lap at the start line
  const st = spot(spec.start); let i0 = 0, bd = 1e9; even.forEach((p, i) => { const d = Math.hypot(p[0] - st[0], p[1] - st[1]); if (d < bd) { bd = d; i0 = i; } });
  const X = new Float64Array(N), Z = new Float64Array(N), Y = new Float64Array(N), W = new Float64Array(N).fill(spec.w), F = new Float64Array(N).fill(EDGE), A = new Float64Array(N), K = new Float64Array(N), deck = new Uint8Array(N); for (let i = 0; i < N; i++) [X[i], Z[i]] = even[(i + i0) % N];
  for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; A[i] = Math.atan2(X[b] - X[a], Z[b] - Z[a]); } for (let i = 0; i < N; i++) { let q = 0; for (let j = -2; j <= 2; j++) q += wrapA(A[(i + j + 1 + N) % N] - A[(i + j - 1 + N) % N]) / 2 / ds; K[i] = q / 5; } // K > 0 bends left
  const len = L0, t = { n, spec, name: spec.name, say: spec.say, look: spec.look, N, ds, len, X, Z, Y, W, F, A, K, deck, rail: spec.rail ?? null };
  // Where a place written as corner + fraction is, in metres. Order along the lap keeps crossings apart.
  const S = u => { const p = spot(u), leg = Math.floor(u); let best = 1e9, s = 0; for (let i = 0; i < N; i++) { const d = Math.hypot(X[i] - p[0], Z[i] - p[1]); if (d < best - 1e-6) { const a = spec.c[leg % spec.c.length], b = spec.c[(leg + 1) % spec.c.length], along = Math.sin(A[i]) * (b[0] - a[0]) + Math.cos(A[i]) * (b[1] - a[1]); if (along < 0) continue; best = d; s = i * ds; } } return s; };
  t.S = S;
  // Heights
  if (spec.y.length) { const Q = spec.y.map(([u, h, cut]) => ({ s: S(u), h, cut })).sort((a, b) => a.s - b.s), M = Q.length; for (let i = 0; i < N; i++) { const s = i * ds; let j = Q.findIndex(q => q.s > s); if (j < 0) j = 0; const b = Q[j], a = Q[(j + M - 1) % M], l = mod(b.s - a.s, len) || len, f = clamp(mod(s - a.s, len) / l, 0, 1); Y[i] = a.cut ? b.h : a.h + (b.h - a.h) * sm(f); }
    for (const [u, h, cut] of spec.y) if (cut) { const i = Math.round(S(u) / ds) % N, b = Q[(Q.findIndex(q => q.cut && Math.abs(q.s - S(u)) < 1) + 1) % M]; t.drop = { i, s: i * ds, h }; Y[i] = h; void b; } }
  for (const [a, b] of spec.deck || []) for (let i = Math.round(S(a) / ds), e = Math.round(S(b) / ds); i !== (e + 1) % N; i = (i + 1) % N) { deck[i] = 1; F[i] = 0.4; }
  t.at = (s, o = 0) => { const q = mod(s, len) / ds, i = Math.floor(q) % N, j = (i + 1) % N, f = q - Math.floor(q), yaw = A[i] + wrapA(A[j] - A[i]) * f, y = t.drop && i === t.drop.i ? Y[i] : Y[i] + (Y[j] - Y[i]) * f; return { x: X[i] + (X[j] - X[i]) * f + Math.cos(yaw) * o, y, z: Z[i] + (Z[j] - Z[i]) * f - Math.sin(yaw) * o, yaw, w: W[i], f: F[i], k: K[i], i }; };
  // Nearest spot on the road. s0 is roughly where it was, so roads that cross don't get mixed up; without it, y decides.
  t.where = (x, z, s0 = null, y = 0) => { let best = 1e18, bi = 0, bf = 0; const c = s0 === null ? 0 : Math.floor(mod(s0, len) / ds), R = s0 === null ? N : 14; for (let q = s0 === null ? 0 : -R; q < R; q++) { const i = (c + q + N) % N, j = (i + 1) % N, dx = X[j] - X[i], dz = Z[j] - Z[i], f = clamp(((x - X[i]) * dx + (z - Z[i]) * dz) / (dx * dx + dz * dz), 0, 1), ex = x - X[i] - dx * f, ez = z - Z[i] - dz * f; let d = ex * ex + ez * ez; if (s0 === null) d += (y - Y[i]) ** 2 * 3; if (d < best) { best = d; bi = i; bf = f; } }
    const j = (bi + 1) % N, yaw = A[bi] + wrapA(A[j] - A[bi]) * bf, px = X[bi] + (X[j] - X[bi]) * bf, pz = Z[bi] + (Z[j] - Z[bi]) * bf, lx = Math.cos(yaw), lz = -Math.sin(yaw), o = (x - px) * lx + (z - pz) * lz, y0 = t.drop && bi === t.drop.i ? Y[bi] : Y[bi] + (Y[j] - Y[bi]) * bf; return { s: (bi + bf) * ds, o, d: Math.hypot(x - px, z - pz), y: y0, yaw, lx, lz, w: W[bi], f: F[bi], i: bi }; };
  return furnish(t);
}
// ---------- Everything that stands on the road ----------
const prof = u => 0.35 * u + 0.65 * u * u; // ramps curl up towards the lip
export const KINDS = { car: [2.05, 0.95], taxi: [2.05, 0.95], rickshaw: [1.6, 0.85], bus: [4.6, 1.2], van: [2.4, 1], truck: [3.2, 1.15], scooter: [1, 0.4], doubledecker: [4.4, 1.25] };
const SWING = 2.68; // how far round the digger's arm goes, in radians
function furnish(t) {
  const { spec, S, len, at } = t, zones = [], zone = (s, o, rs, ro) => zones.push({ s, o, rs, ro }), free = (s, o, pad = 0) => !zones.some(z => Math.abs(mod(s - z.s + len / 2, len) - len / 2) < z.rs + pad && Math.abs(o - z.o) < z.ro + pad), put = (s, o, q = {}) => ({ s: mod(s, len), o, ...(p => ({ x: p.x, y: p.y, z: p.z, yaw: p.yaw }))(at(s, o)), ...q }); seed = 101 + t.n * 77; t.free = free; t.put = put;
  zone(0, 0, 26, 99);
  t.ramps = spec.jumps.map(j => { const s1 = t.drop && j.u === spec.y.find(q => q[2])[0] ? (t.drop.i + 1) * t.ds : S(j.u), hw = j.hw || at(s1 - 1).w + at(s1 - 1).f, r = { ...j, s1, s0: s1 - j.L, o: j.o || 0, hw, full: !j.hw }; zone(s1 + 14, r.o, 32, r.full ? 99 : r.hw + 2); return r; });
  t.boxRows = spec.boxes.map(u => { const s = S(u), w = at(s).w, k = w > 9.8 ? 5 : 4; zone(s, 0, 5, 99); return { s, o: Array.from({ length: k }, (_, i) => (i - (k - 1) / 2) * w * 0.4) }; });
  t.pads = spec.pads.map(([u, o]) => { const s = S(u); zone(s, o, 5, 3); return put(s, o); });
  // Diggers stand at the edge and swing their bucket over half the road
  t.jcbs = spec.jcb.map(([u, side], i) => { const s = S(u), w = at(s).w; zone(s, side * w * 0.6, 15, w * 0.75); const p = put(s, side * (w - 0.4)), q = at(s, side * (w - 1.4)); return { ...p, side, px: q.x, pz: q.z, fx: Math.sin(q.yaw), fz: Math.cos(q.yaw), cx: -side * Math.cos(q.yaw), cz: side * Math.sin(q.yaw), ph: i * 2.3 + t.n, w }; });
  t.rollers = spec.roller.map(([u, o], i) => { const s = S(u); zone(s, o, 20, 4); return { s, o, A: 13, ph: i * 5 }; });
  t.slaps = spec.chappal.map(([u, o], i) => { const s = S(u); zone(s, o, 7, 4); return put(s, o, { P: 5.4, ph: i * 1.9 + t.n * 0.7 }); });
  t.baraats = spec.baraat.map(([u, side]) => { const s = S(u), w = at(s).w; zone(s, side * w * 0.6, 12, w * 0.55); return put(s, side * w * 0.58, { side }); });
  t.cows = spec.cows.map(([u, o], i) => { const s = S(u); zone(s, o, 6, 3); return put(s, o, { turn: i * 2.1 + 0.6 }); });
  t.solids = []; const solid = (p, r, h, soft) => t.solids.push({ x: p.x, y: p.y, z: p.z, r, h, soft });
  for (const j of t.jcbs) for (const d of [-5, -2.2]) solid(at(j.s + d, j.side * (j.w + 0.5)), 1.6, 3); t.mounds = t.jcbs.map(j => ({ ...put(j.s - 6.6, j.side * (j.w - 4.6)), r: 1.9 })); for (const b of t.baraats) for (const [d, o, r] of [[-3.4, 0, 1.5], [0, 0.4, 1.7], [3.2, -0.3, 1.5]]) solid(at(b.s + d, b.o + o * b.side), r, 3, 'baraat');
  // Potholes, people, loose junk: scattered by a fixed roll of the dice, away from everything above
  t.holes = []; for (let i = 0, k = 0; i < 400 && k < Math.round(len / 78); i++) { const s = rnd() * len, w = at(s).w, o = (rnd() * 2 - 1) * (w - 2), r = 1.15 + rnd() * 0.75; if (!free(s, o, 2)) continue; zone(s, o, 9, r + 1); t.holes.push(put(s, o, { r, wet: rnd() < 0.4, seed: rnd() })); k++; }
  t.folk = []; for (let i = 0, k = 0; i < 600 && k < Math.round(len / 34); i++) { const s = rnd() * len, p = at(s), side = rnd() < 0.5 ? 1 : -1, q = rnd(), o = side * (q < 0.24 ? rnd() * p.w * 0.45 : p.w * (0.5 + rnd() * 0.46)); if (t.deck[p.i] || !free(s, o, 1) || t.folk.some(f => Math.abs(f.s - s) < 7 && Math.abs(f.o - o) < 5)) continue; const n = rnd() < 0.3 ? 2 : 1; for (let c = 0; c < n; c++) t.folk.push(put(s + c * 0.4, o + c * 1.1, { k: rnd(), side })); k++; }
  t.junk = []; for (let i = 0; i < Math.round(len / 13); i++) { const s = rnd() * len, p = at(s), side = rnd() < 0.5 ? 1 : -1; if (p.f < 1 || !free(s, side * p.w, 0)) continue; t.junk.push(put(s, side * (p.w + 0.9 + rnd() * 1.1), { k: rnd(), n: 1 + (rnd() * 3 | 0) })); }
  for (const j of t.jcbs) for (let i = 0; i < 7; i++) t.junk.push(put(j.s - 15 + i * 1.7, j.side * (j.w - 0.4 - i * 0.85), { k: 0.6, n: 1 })); // cones lead you round
  // Hazards an AI rider should steer round: [metres, offset, half-width]
  t.hazards = [...t.jcbs.map(j => ({ s: j.s, o: j.side * j.w * 0.55, r: j.w * 0.62 })), ...t.slaps.map(c => ({ s: c.s, o: c.o, r: 3 })), ...t.baraats.map(b => ({ s: b.s, o: b.o, r: 3.4 })), ...t.cows.map(c => ({ s: c.s, o: c.o, r: 2 })), ...t.holes.map(h => ({ s: h.s, o: h.o, r: h.r + 0.6, small: 1 })), ...t.rollers.map(r => ({ s: r.s, o: r.o, r: 2.6, roll: r }))].sort((a, b) => a.s - b.s);
  // Traffic goes your way in two lanes, a slow one on the left and a quicker one on the right. It swings round the road works and flies off the full-width ramps like everyone else
  const N = t.N, lane = k => Float64Array.from({ length: N }, (_, i) => { const s = i * t.ds; let o = t.W[i] * k; for (const h of t.hazards) if (!h.small && Math.abs(mod(s - h.s + len / 2, len) - len / 2) < 17 && Math.abs(o - h.o) < h.r + 1.6) { const a = h.o - h.r - 2.2, b = h.o + h.r + 2.2, lim = t.W[i] - 1.6; o = b < lim && Math.abs(b - o) < Math.abs(a - o) || a < -lim ? Math.min(b, lim) : a; } return o; });
  const Lf = lane(0.46), Rt = lane(-0.48); for (let i = 0; i < N; i++) if (Lf[i] - Rt[i] < 3) { const lim = t.W[i] - 1.5; if (Lf[i] + Rt[i] < 0) Rt[i] = Math.max(-lim, Lf[i] - 3); else Lf[i] = Math.min(lim, Rt[i] + 3); } // squeezed to one side together: keep apart
  const drive = O => { const path = []; for (let i = 0; i < N; i++) { let o = 0, n = 0; for (let j = -7; j <= 7; j++) { o += O[(i + j + N) % N]; n++; } o /= n; const s = i * t.ds, p = at(s, o); let y = p.y; for (const r of t.ramps) { const u = s - r.s0; if (Math.abs(o - r.o) > r.hw) continue; if (u >= 0 && u <= r.L) y = p.y + r.h * prof(u / r.L); else if (u > r.L && u < r.L + 34) { const f = (u - r.L) / 34, top = at(r.s1 - 0.5).y + r.h; y = top + (p.y - top) * f + 4 * 5.2 * f * (1 - f); } } path.push({ x: p.x, y, z: p.z }); }
    for (let i = 0; i < N; i++) { const a = path[i], b = path[(i + 1) % N], h = Math.hypot(b.x - a.x, b.z - a.z) || 1; a.yaw = Math.atan2(b.x - a.x, b.z - a.z); a.pitch = Math.atan2(b.y - a.y, h); } return path; };
  t.traffic = []; for (const [path, v, gap, Ks, sh] of [[t.path = drive(Lf), 10.5, 44, ['rickshaw', 'bus', 'rickshaw', 'truck', 'scooter', 'doubledecker', 'taxi'], 0], [drive(Rt), 15, 42, ['taxi', 'rickshaw', 'car', 'scooter', 'van', 'taxi', 'car', 'truck'], 0.5]]) { const n = Math.floor(len / gap);
    for (let q = 0; q < n; q++) { const kind = Ks[q % Ks.length], s0 = (q + sh + (q * 7 + t.n * 3) % 5 * 0.09) * len / n; if (mod(s0 + 45, len) < 103) continue; /* nobody drives through the start grid */ t.traffic.push({ tr: t.n, kind, tint: q % 6, path, len, ds: t.ds, v, s0, rk: q * 0.618 % 1, hx: KINDS[kind][0], hz: KINDS[kind][1], x: 1e4, y: 0, z: 1e4, yaw: 0, pitch: 0, fly: -99 }); } }

  // ---------- Riding on it ----------
  t.rampAt = (s, o) => { for (const r of t.ramps) { const u = s - r.s0; if (u >= 0 && u <= r.L && Math.abs(o - r.o) < r.hw) return r; } return null; };
  t.high = q => { const r = t.rampAt(q.s, q.o); return q.y + (r ? r.h * prof((q.s - r.s0) / r.L) : 0); };
  t.ground = (x, z, y = 0, p = null) => t.high(t.where(x, z, p, y));
  // Pushes a circle back onto the road. Returns the wall's direction, or null. a.q remembers where on the road it is.
  t.collide = (a, r = 0.65) => { const q = t.where(a.x, a.z, a.p ?? null, a.y), lim = q.w + q.f - r; let hit = null; const push = (nx, nz, d) => { a.x += nx * d; a.z += nz * d; q.o += (nx * q.lx + nz * q.lz) * d; hit = { x: nx, z: nz }; }; if (Math.abs(q.o) > lim) { const k = Math.sign(q.o); push(-q.lx * k, -q.lz * k, Math.abs(q.o) - lim); }
    for (const c of t.solids) { const dx = a.x - c.x, dz = a.z - c.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4 || a.y - c.y > c.h) continue; const d = Math.hypot(dx, dz) || 0.01; if (d < c.r + r) { push(dx / d, dz / d, c.r + r - d); hit.soft = c.soft; } }
    const m = t.rampAt(q.s, q.o); if (m && !m.full) { const h = m.h * prof((q.s - m.s0) / m.L), v = q.o - m.o, k = Math.sign(v) || 1; if (h > 0.9 && a.y < q.y + h - 0.8) push(q.lx * k, q.lz * k, m.hw - Math.abs(v) + 0.05); } a.q = q; return hit; };
  t.inside = (x, z, p = 0, s0 = null, y = 0) => { const q = t.where(x, z, s0, y); return Math.abs(q.o) > q.w + q.f - p || t.solids.some(c => (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + p) ** 2); };
  // The digger's bucket: digs ahead of the machine, swings across the road, tips the dirt out behind, swings back
  t.bucket = (j, T) => { const u = mod(T + j.ph, 6); let a, h, R = 7.4, tip = 0, hot = false; if (u < 1.9) { a = 0; h = 0.5 - Math.abs(Math.sin(u * 3.3)) * 1.3; R = 6.6; } else if (u < 3.1) { const k = sm((u - 1.9) / 1.2); a = k * SWING; h = 1.1 + Math.sin(k * Math.PI) * 0.5; hot = true; } else if (u < 3.9) { a = SWING; h = 1.4 + sm(Math.min(1, (u - 3.1) * 3)) * 1.4; tip = sm(Math.min(1, (u - 3.1) * 2.6)); } else if (u < 5.1) { const k = 1 - sm((u - 3.9) / 1.2); a = k * SWING; h = 1.3 + Math.sin(k * Math.PI) * 0.4; hot = true; } else { a = 0; h = 1.2 - (u - 5.1) * 0.8; } const c = Math.cos(a), n = Math.sin(a); return { a, h, R, tip, hot, dir: u < 3.5 ? 1 : -1, x: j.px + (j.fx * c + j.cx * n) * R, y: j.y + h, z: j.pz + (j.fz * c + j.cz * n) * R }; };
  t.rollerAt = (r, T) => { const u = mod(T * 3 + r.ph, r.A * 4), d = u < r.A * 2 ? u - r.A : r.A * 3 - u, p = at(r.s + d, r.o); return { ...p, s: r.s + d, yaw: p.yaw + Math.PI, roll: -d, back: u < r.A * 2 }; }; // faces the riders
  // Mummy's giant chappal: hovers, winds up, slams. h: height above the road
  t.slapAt = (c, T) => { const u = mod(T + c.ph, c.P); let h = 8.5 + Math.sin(T * 3) * 0.3, tilt = 0; if (u > 2.9 && u < 3.5) { const k = sm((u - 2.9) / 0.6); h += k * 2.4; tilt = -k * 0.5; } else if (u >= 3.5 && u < 3.68) { const k = (u - 3.5) / 0.18; h = 10.9 * (1 - k * k); tilt = -0.5 * (1 - k); } else if (u >= 3.68 && u < 4.1) h = 0; else if (u >= 4.1) h = 8.5 * sm((u - 4.1) / (c.P - 4.1)); return { h, tilt, u, hit: u > 3.6 && u < 4.12, warn: clamp((u - 2.2) / 1.3, 0, 1) * (u < 4.1 ? 1 : 0) }; };
  return t;
}
export const SPECS = SPEC; export { prof, mod, sm, wrapA, clamp };
export const tracks = SPEC.map(build);
