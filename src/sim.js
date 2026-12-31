// How scooters ride, bump, fall and fight. Each device runs this for its own rider; the host also runs it for AI riders.
import { collide, ground, surface, bumps, holes, cows, cars, moveCars, train, TRAIN, RAIL, routeFor, clamp, inside, X, Z, XW, ZW, FLY, live } from './city.js';
export const RIDE = 0, DOWN = 3, DOWN_T = 1.9;
export const POWERS = {
  vada: { name: 'Vada pav', say: 'Turbo for 4 seconds' }, chappal: { name: 'Chappal', say: 'Throws at the rider ahead' }, rocket: { name: 'Diwali rocket', say: 'Flies at the leader' },
  bomb: { name: 'Sutli bomb', say: 'Drops behind you, then boom' }, kela: { name: 'Banana peels', say: 'Drops three behind you' }, gulaal: { name: 'Gulaal', say: 'Colours everyone’s screen but yours' },
  chhatri: { name: 'Chhatri', say: 'Umbrella blocks one hit' }, challan: { name: 'Challan', say: 'Police slow down the leader' }, jhadu: { name: 'Jhadu', say: 'Your next punches knock people off in one hit' }, vip: { name: 'VIP convoy', say: 'Drives you past everyone' },
};
// In races, back: 0 for the leader up to 1 for last place and far behind. The further back, the stronger the power.
export const racePower = back => roll(back < 0.15 ? { kela: 4, bomb: 3, chhatri: 4, vada: 1 } : back < 0.5 ? { vada: 3, chappal: 4, kela: 2, bomb: 1, jhadu: 3, gulaal: 2, chhatri: 1 } : back < 0.8 ? { vada: 4, chappal: 4, rocket: 2, jhadu: 3, gulaal: 2, challan: 2 } : { vada: 3, rocket: 4, challan: 3, vip: 5 });
const roll = w => { let t = 0; for (const k in w) t += w[k]; t *= Math.random(); for (const k in w) if ((t -= w[k]) <= 0) return k; return 'vada'; };
export const pickPower = carrying => { const w = carrying ? { vada: 2, bomb: 3, kela: 3, chhatri: 4, gulaal: 2, jhadu: 1 } : { vada: 4, chappal: 4, rocket: 2, bomb: 1, kela: 1, gulaal: 2, chhatri: 1, challan: 2, jhadu: 3 }; let t = 0; for (const k in w) t += w[k]; t *= Math.random(); for (const k in w) if ((t -= w[k]) <= 0) return k; return 'vada'; };
export const makeActor = (x, z, yaw) => ({ x, y: 0, z, yaw, vy: 0, v: 0, dir: yaw, steer: 0, mode: RIDE, downT: 0, safe: 2, held: null, boost: 0, shield: 0, slow: 0, wob: 0, hits: 0, hitT: 0, colour: 0, drift: 0, drifting: false, punchN: 0, side: 1, cool: 0, jhadu: 0, vip: 0, tow: 0, dd: 0, p: 0, air: false, carry: false, okX: x, okZ: z, okT: 0, bumpT: 0 });

export function knock(a, why, by, fx, dx = 0, dz = 0) {
  if (a.mode === DOWN || a.safe > 0) return false;
  if (a.vip > 0) return false; if (a.shield > 0) { a.shield = 0; a.safe = 0.8; fx('block', { why, by }); return false; }
  a.mode = DOWN; a.downT = live.track ? 1.35 : DOWN_T; a.drift = 0; a.drifting = false; a.v = Math.min(12, Math.hypot(a.v, dx, dz)); if (dx || dz) a.dir = Math.atan2(Math.sin(a.dir) * a.v + dx, Math.cos(a.dir) * a.v + dz); a.boost = a.hits = a.wob = a.slow = a.jhadu = 0; a.vy = 5; a.air = true; fx('down', { why, by }); return true;
}
export function punched(a, by, strong, side, fx) { // the first hit makes you wobble, the second knocks you off
  if (a.mode === DOWN || a.safe > 0 || a.vip > 0) return; if (a.shield > 0) return knock(a, 'punch', by, fx); a.hits++; a.hitT = 5; const l = side * 7, dx = Math.cos(a.yaw) * l, dz = -Math.sin(a.yaw) * l;
  if (strong || a.hits >= 2) knock(a, strong ? 'jhadu' : 'punch', by, fx, dx, dz); else { a.wob = 1; a.v *= 0.72; a.dir -= side * 0.15; fx('wobble', { by }); }
}
export const tier = d => d > 2 ? 3 : d > 1.2 ? 2 : d > 0.5 ? 1 : 0;
export function step(a, inp, dt, T, wet, fx) {
  for (const k of ['safe', 'boost', 'shield', 'slow', 'wob', 'colour', 'cool', 'jhadu', 'bumpT', 'vip']) a[k] = Math.max(0, a[k] - dt); if (a.hitT > 0 && (a.hitT -= dt) <= 0) a.hits = 0;
  if (a.mode === DOWN) { a.downT -= dt; a.v *= Math.exp(-1.7 * dt); if (a.downT <= 0) { a.mode = RIDE; a.v = 0; a.safe = live.track ? 2.4 : 2.2; a.yaw = a.dir = a.yaw; if (inside(a.x, a.z)) { a.x = a.okX; a.z = a.okZ; } fx('up'); } }
  else {
    const surf = a.air ? 'road' : surface(a.x, a.z), top = (a.boost > 0 ? 27.5 : a.carry ? 18.7 : 20) * (a.slow > 0 ? 0.38 : 1) * (surf === 'grass' && a.boost <= 0 ? 0.78 : surf === 'foot' && a.boost <= 0 ? 0.86 : 1) * (inp.k || 1);
    a.steer += (clamp(inp.steer, -1, 1) - a.steer) * (1 - Math.exp(-11 * dt)); let st = a.steer + (a.wob > 0 ? Math.sin(T * 17) * 0.55 * a.wob : 0) + (a.colour > 0 && inp.ai ? Math.sin(T * 5) * 0.4 : 0);
    // Drift: hold the button while turning. The longer the slide, the bigger the turbo when you let go: blue, orange, pink.
    if (inp.brake && !a.drifting && Math.abs(inp.steer) > 0.3 && a.v > 8.5 && !a.air) { a.drifting = true; a.dd = Math.sign(inp.steer); a.drift = 0; fx('drift'); }
    if (a.drifting && (!inp.brake || a.v < 6)) { const l = tier(a.drift); if (l && a.v >= 6) { a.boost = Math.max(a.boost, [0, 0.7, 1.25, 2][l]); fx('mini', { l }); } a.drifting = false; a.drift = 0; }
    const drift = a.drifting; if (drift) { const l = tier(a.drift); a.drift += dt * (0.75 + 0.45 * Math.max(0, st * a.dd)); if (tier(a.drift) > l) fx('tier', { l: l + 1 }); }
    const want = a.vip > 0 ? 32 : drift ? top * 0.93 : inp.brake ? (a.v > 0.6 ? 0 : -5) : inp.gas ? top : 0, rate = want > a.v ? (a.boost > 0 || a.vip > 0 ? 2.6 : 1.05) : inp.brake && !drift ? 2.4 : a.v > top ? 1.6 : 0.6;
    if (!a.air) a.v += (want - a.v) * (1 - Math.exp(-rate * dt)) + (want > a.v ? 1.5 * dt : 0); if (want > 0 && a.v > want && rate === 1.05) a.v = want;
    const turn = drift ? a.dd * clamp(1.32 + 0.85 * st * a.dd, 0.4, 2.25) * (a.air ? 0.5 : 1) : st * 1.85 * clamp(a.v / 7, -1, 1) * (1 - 0.2 * a.v / 27) * (a.air ? 0.35 : 1); a.yaw -= turn * dt;
    if (Math.abs(inp.steer) < 0.12 && a.v > 5 && surf !== 'grass' && !inp.ai) { const q = Math.PI / 2, d = a.yaw - Math.round(a.yaw / q) * q; if (Math.abs(d) < 0.42) a.yaw -= d * (1 - Math.exp(-2.6 * dt)); } // hands off: straighten up along the road
    const grip = drift ? 4.6 : wet ? 4.2 : 8.5; a.dir += Math.atan2(Math.sin(a.yaw - a.dir), Math.cos(a.yaw - a.dir)) * (1 - Math.exp(-(a.air ? 1 : grip) * dt));
  }
  const px = a.x, pz = a.z; a.x += Math.sin(a.dir) * a.v * dt; a.z += Math.cos(a.dir) * a.v * dt;
  const n = collide(a); if (n) {
    const s = Math.sign(a.v) || 1, dx = Math.sin(a.dir) * s, dz = Math.cos(a.dir) * s, into = -(dx * n.x + dz * n.z); if (into > 0) {
      if (into > 0.45 && Math.abs(a.v) > 9 && a.bumpT <= 0) { fx('wall'); a.bumpT = 0.5; } a.v *= 1 - Math.min(0.9, into * into * 7 * Math.min(dt, 0.05) + (into > 0.75 ? 0.12 : 0));
      if (a.mode !== DOWN && a.v > 0) { let tx = -n.z, tz = n.x; const fwd = Math.sin(a.yaw) * tx + Math.cos(a.yaw) * tz, lean = Math.abs(fwd) < 0.35 && Math.abs(a.steer) > 0.2 ? -a.steer * (Math.sin(a.yaw + 0.3) * tx + Math.cos(a.yaw + 0.3) * tz - fwd) : fwd; if (lean < 0) { tx = -tx; tz = -tz; } const w = Math.atan2(tx + n.x * 0.12, tz + n.z * 0.12), k = 1 - Math.exp(-5 * dt); a.yaw += Math.atan2(Math.sin(w - a.yaw), Math.cos(w - a.yaw)) * k; a.dir += Math.atan2(Math.sin(w - a.dir), Math.cos(w - a.dir)) * k; }
    } }
  // Up and down: ramps, the flyover, speed breakers
  const g = ground(a.x, a.z, a.y), was = ground(px, pz, a.y); if (a.air) { a.vy -= 20 * dt; a.y += a.vy * dt; if (a.y <= g) { const hard = a.vy < -9; a.y = g; a.vy = 0; a.air = false; fx('land', { hard }); } }
  else if (g < a.y - 0.35) { a.air = true; a.vy = clamp((was - ground(px - Math.sin(a.dir) * 0.5, pz - Math.cos(a.dir) * 0.5, a.y)) / 0.5 * a.v, 0, 7.5); a.y += a.vy * dt; if (a.vy > 3) fx('jump'); } else a.y = g;
  a.okT += dt; if (a.okT > 0.5 && !a.air && !inside(a.x, a.z, 0.3)) { a.okT = 0; a.okX = a.x; a.okZ = a.z; }
  if (a.mode === DOWN) return;
  if (!a.air && a.v > 6) {
    for (const h of holes) if ((a.x - h.x) ** 2 + (a.z - h.z) ** 2 < h.r * h.r && a.bumpT <= 0) { a.bumpT = 0.7; a.v *= 0.66; a.wob = Math.max(a.wob, 0.5); a.vy = 2.6; a.air = true; fx('hole'); }
    for (const b of bumps) if (a.bumpT <= 0 && (b.h ? Math.abs(a.x - b.x) < 0.7 && Math.abs(a.z - b.z) < b.w : Math.abs(a.z - b.z) < 0.7 && Math.abs(a.x - b.x) < b.w)) { a.bumpT = 0.5; if (a.v > 12) { a.vy = 4; a.air = true; a.v *= 0.9; fx('jump'); } }
  }
  const sx = Math.sin(a.dir) * a.v, sz = Math.cos(a.dir) * a.v;
  for (const c of cows) { const dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz); if (d < 1.7 && a.y < 1.6) { a.x = c.x + dx / d * 1.7; a.z = c.z + dz / d * 1.7; if (Math.abs(a.v) > 11) knock(a, 'cow', null, fx, dx / d * 5, dz / d * 5); a.v *= 0.4; fx('moo'); } }
  if (live.track && !a.air) for (const p of live.track.pads) if ((a.x - p.x) ** 2 + (a.z - p.z) ** 2 < 5 && Math.abs(a.y - p.y) < 1 && a.boost < 0.8) { a.boost = 1.1; fx('pad'); }
  if (a.vip <= 0) for (const c of cars) {
    const ex = a.x - c.x, ez = a.z - c.z; if (ex * ex + ez * ez > 40) continue; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), u = ex * s + ez * k, w = ex * k - ez * s, hu = c.hx + 0.7, hw = c.hz + 0.45; if (Math.abs(u) > hu || Math.abs(w) > hw || a.y > 1.7) continue;
    const pu = hu - Math.abs(u), pw = hw - Math.abs(w), end = pu < pw, q = Math.sign(end ? u : w) || 1, nx = end ? s * q : k * q, nz = end ? k * q : -s * q, m = end ? pu : pw; a.x += nx * m; a.z += nz * m;
    const rel = -((sx - s * c.v) * nx + (sz - k * c.v) * nz); if (rel > 13.5) knock(a, c.kind, null, fx, nx * 7 + s * c.v * 0.5, nz * 7 + k * c.v * 0.5); else if (rel > 0) { if (end && u < 0) a.v = Math.min(a.v, c.v * 0.9); else a.v *= 0.93; if (a.bumpT <= 0 && rel > 3) { a.bumpT = 0.6; fx('scrape', { kind: c.kind }); } } collide(a);
  }
  const t = train(T); if (t.on && Math.abs(a.x - RAIL) < 2.1 && Math.abs(a.z - t.z) < TRAIN.L / 2 + 0.7) { a.safe = a.vip = 0; const s = Math.sign(a.x - RAIL) || 1; a.x = RAIL + s * 2.6; if (knock(a, 'train', null, fx, s * 16, t.d * 8)) a.vy = 11; else a.v = 0; }
}
export function shove(a, o) { if (Math.abs(a.y - o.y) > 1.5 || o.mode === DOWN || a.mode === DOWN) return false; const dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz) || 0.01; if (d > 1.35) return false; const m = (1.35 - d) * 0.5; a.x += dx / d * m; a.z += dz / d * m; collide(a); return true; }
// Who would this punch reach? s: 1 is the rider's left, -1 the right.
export function reach(a, others, long) { let best = null, bd = long ? 4.2 : 3.1; for (const o of others) { if (o.s.mode === DOWN || Math.abs(o.s.y - a.y) > 1.5) continue; const dx = o.s.x - a.x, dz = o.s.z - a.z, d = Math.hypot(dx, dz), fwd = dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw), left = dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw); if (d < bd && Math.abs(fwd) < 2.7) { bd = d; best = { o, side: left >= 0 ? 1 : -1 }; } } return best; }
export const ahead = (a, others, far = 48, cos = 0.8) => { let best = null, bd = far; for (const o of others) { if (o.s.mode === DOWN) continue; const dx = o.s.x - a.x, dz = o.s.z - a.z, d = Math.hypot(dx, dz); if (d < bd && (dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)) / d > cos) { bd = d; best = o; } } return best; };

// AI riders. goal: {x, z, foe: the parcel rider's state or null}
export function think(b, a, goal, others, dt, T) {
  b.t = (b.t || 0) - dt; b.useT = a.held ? (b.useT ?? 1 + Math.random() * 3) - dt : null; const inp = b.inp ||= { ai: true, gas: true, steer: 0, brake: false, k: b.k }; inp.punch = inp.use = false; if (a.mode === DOWN) { b.path = null; b.stuck = 0; return inp; }
  const race = goal.race, gd = race ? 99 : Math.hypot(goal.x - a.x, goal.z - a.z), foe = goal.foe;
  if (!race && (b.t <= 0 || !b.path)) { b.t = foe ? 0.7 : 1.6; b.path = routeFor(a, goal.x, goal.z); b.i = 1; }
  let tx, tz; if (race) { const q = race.at(a.p + 6 + a.v * 0.42, b.lane * 1.5); tx = q.x; tz = q.z; } else if (gd < 24 && Math.abs((foe?.y || 0) - a.y) < 2 && clear(a, goal)) { tx = goal.x + (foe ? Math.sin(foe.yaw) * foe.v * 0.35 : 0); tz = goal.z + (foe ? Math.cos(foe.yaw) * foe.v * 0.35 : 0); }
  else { const p = b.path, L = 7 + a.v * 0.28; while (b.i < p.length - 1) { const q = p[b.i], o = p[b.i - 1], ux = q[0] - o[0], uz = q[1] - o[1], l = Math.hypot(ux, uz) || 1; if (Math.hypot(q[0] - a.x, q[1] - a.z) < 5 || ((a.x - q[0]) * ux + (a.z - q[1]) * uz) / l > -3) b.i++; else break; }
    let q = p[b.i], o = p[b.i - 1], ux = q[0] - o[0], uz = q[1] - o[1], l = Math.hypot(ux, uz) || 1, s = clamp(((a.x - o[0]) * ux + (a.z - o[1]) * uz) / l, 0, l) + L; if (s > l && b.i < p.length - 1) { const r = p[b.i + 1], m = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1, e = Math.min(1, (s - l) / m); tx = q[0] + (r[0] - q[0]) * e; tz = q[1] + (r[1] - q[1]) * e; } else { s = Math.min(s, l); tx = o[0] + ux / l * s; tz = o[1] + uz / l * s; }
    const lx = Math.cos(a.yaw), lz = -Math.sin(a.yaw); tx += lx * b.lane; tz += lz * b.lane; }
  // Steer round whatever is in front
  let dodge = 0, slow = false; const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw); const see = (x, z, r) => { const dx = x - a.x, dz = z - a.z, f = dx * fx + dz * fz, s = dx * fz - dz * fx; if (f > 0 && f < 15 && Math.abs(s) < r) { dodge += (s > 0 ? 1 : -1) * (1 - f / 17) * 1.1; if (f < 5) slow = true; } };
  for (const c of cars) if (Math.abs(c.x - a.x) < 18 && Math.abs(c.z - a.z) < 18) see(c.x - Math.sin(c.yaw) * (c.hx - 1), c.z - Math.cos(c.yaw) * (c.hx - 1), c.hz + 1.3); for (const c of cows) see(c.x, c.z, 2.3);
  if (Math.abs(a.x - RAIL) < 26 && Math.abs(a.x - RAIL) > 5 && (RAIL - a.x) * fx > 0) { const t = train(T), e = (a.z - t.z) * t.d; if (t.on && e > -TRAIN.L / 2 - 3 && e < 62 && Math.abs(a.x - RAIL) < 12) inp.wait = 0.2; } inp.wait = Math.max(0, (inp.wait || 0) - dt);
  const d = Math.atan2(tx - a.x, tz - a.z) - a.yaw, e = Math.atan2(Math.sin(d), Math.cos(d)); inp.steer = clamp(-e * 2.2 + dodge * (gd < 9 ? 0.3 : 1), -1, 1); inp.brake = race ? a.drifting ? Math.abs(e) > 0.12 && a.dd * -e > 0 : Math.abs(e) > 0.5 && a.v > 13 && b.skill > 0.3 : (Math.abs(e) > 0.75 && a.v > 13) || inp.wait > 0 && a.v > 1; inp.gas = inp.wait <= 0;
  if (Math.abs(a.v) < 2.5 && inp.wait <= 0) b.stuck = (b.stuck || 0) + dt; else b.stuck = Math.max(0, (b.stuck || 0) - dt); if (b.stuck > 1.6) { inp.brake = true; inp.steer = -inp.steer; if (b.stuck > 3) { b.stuck = 0; b.path = null; b.rescue = true; } }
  b.pT = (b.pT || 0) - dt; if (b.pT <= 0) { const r = reach(a, others, a.jhadu > 0); if (r && (r.o.s.carry || Math.random() < (race ? 0.5 : 0.25))) { inp.punch = true; b.pT = 0.9 + Math.random() * 1.1; } else b.pT = 0.2; }
  if (a.held && b.useT <= 0) { const back = others.some(o => { const dx = o.s.x - a.x, dz = o.s.z - a.z, d = Math.hypot(dx, dz); return d < 16 && (dx * fx + dz * fz) / d < -0.7; }), h = a.held; if (h === 'chappal' ? ahead(a, others, 40, 0.9) : h === 'bomb' || h === 'kela' ? back : h === 'jhadu' ? others.some(o => Math.hypot(o.s.x - a.x, o.s.z - a.z) < 14) : h === 'challan' || h === 'rocket' ? foe || race : true) { inp.use = true; b.useT = null; } else b.useT = b.useT < -9 ? (inp.use = true, null) : b.useT; }
  return inp;
}
const clear = (a, g) => { for (let t = 0.2; t < 1; t += 0.2) if (inside(a.x + (g.x - a.x) * t, a.z + (g.z - a.z) * t)) return false; return true; };
export { moveCars };
