// How scooters ride, jump, bump, fall and fight. Each device runs this for its own rider; the host also runs it for AI riders.
import { collide, ground, surface, bumps, holes, cows, cars, moveCars, train, railX, TRAIN, routeFor, clamp, inside, live } from './city.js';
import { mod, wrapA, GAIR } from './track.js';
export const RIDE = 0, DOWN = 3, DOWN_T = 1.9;
export const POWERS = {
  vada: { name: 'Mirchi vada pav', say: 'Fire turbo. Cars fly out of your way' }, nariyal: { name: 'Nariyal', say: 'A coconut that bounces off every wall' }, nariyal3: { name: '3 nariyals', say: 'Three coconuts guard you. Tap to fire each one' },
  shoe: { name: '80K shoes', say: 'Hits one rider, then bounces to the next two' }, paisa: { name: 'Paisaaan!', say: 'Golden scooter. Faster, and it takes one hit for you' },
  chappal: { name: 'Chappal', say: 'Chases the rider ahead' }, rocket: { name: 'Diwali rocket', say: 'Flies at the leader' }, bomb: { name: 'Sutli bomb', say: 'Drops behind you, then boom' }, kela: { name: 'Banana peels', say: 'Drops three behind you' },
  gulaal: { name: 'Gulaal', say: 'Colours everyone’s screen but yours' }, challan: { name: 'Challan', say: 'Police slow down the leader' }, jhadu: { name: 'Jhadu', say: 'Your next punches knock people off in one hit' },
  vip: { name: 'VIP convoy', say: 'Drives you past everyone' }, aloo: { name: 'Giga aloo', say: 'Rolls down the road and flattens everyone ahead' }, bhutni: { name: 'Bengali Bhutni', say: 'Circles the top two riders and freezes them' }, dj: { name: 'DJ speaker', say: 'Everyone near you has to dance' }, nazar: { name: 'Nazar', say: 'Shrinks everyone ahead of you' }, ghee: { name: 'Desi ghee', say: 'You grow huge. Run people over' },
};
const roll = w => { let t = 0; for (const k in w) t += w[k]; t *= Math.random(); for (const k in w) if ((t -= w[k]) <= 0) return k; return 'vada'; };
// In races, back: 0 for the leader up to 1 for last place and far behind. The further back, the stronger the power.
export const racePower = back => roll(back < 0.15 ? { kela: 4, bomb: 3, paisa: 3, nariyal: 5, dj: 1 } : back < 0.5 ? { nariyal: 3, nariyal3: 3, shoe: 5, paisa: 3, chappal: 2, vada: 2, jhadu: 2, gulaal: 1, dj: 2, kela: 1, aloo: 1, bhutni: 2 } : back < 0.8 ? { vada: 3, shoe: 5, paisa: 3, chappal: 2, nariyal3: 3, bhutni: 4, aloo: 3, ghee: 2, dj: 2, rocket: 2, challan: 1, nazar: 1 } : { shoe: 3, paisa: 2, bhutni: 3, aloo: 3, ghee: 3, nazar: 2, rocket: 2, vip: 4, vada: 2 });
export const pickPower = carrying => roll(carrying ? { vada: 2, bomb: 3, kela: 3, paisa: 3, gulaal: 2, jhadu: 1, nariyal: 2, dj: 2, ghee: 1 } : { vada: 4, bhutni: 2, shoe: 4, paisa: 2, chappal: 3, nariyal: 3, nariyal3: 2, rocket: 2, bomb: 1, kela: 1, gulaal: 2, chhatri: 1, challan: 2, jhadu: 3, dj: 1, ghee: 2 });
// What a boost came from decides the colour of the flames
export const BK = { drift1: 1, drift2: 2, drift3: 3, pad: 4, trick: 5, vada: 6 };
export const TRICKS = ['', 'Hero pose!', 'Bhangra!', 'Yoga!', 'Full flip!', 'Barrel roll!', 'Bina haath ke!'];
export const makeActor = (x, z, yaw, y = 0) => ({ x, y, z, yaw, vy: 0, v: 0, dir: yaw, steer: 0, mode: RIDE, downT: 0, safe: 2, held: null, boost: 0, bk: 0, rich: 0, haunt: 0, slow: 0, wob: 0, hits: 0, hitT: 0, colour: 0, drift: 0, drifting: false, punchN: 0, side: 1, cool: 0, jhadu: 0, vip: 0, tow: 0, dd: 0, p: 0, air: false, airT: 0, trick: 0, trickT: 0, tricks: 0, trickN: 0, flat: 0, tiny: 0, giant: 0, dance: 0, orbit: 0, roll: 0, floor: y, carry: false, okX: x, okZ: z, okT: 0, bumpT: 0, q: null, ramp: null });
// A golden scooter takes one hit and is gone
export const cover = a => a.rich > 0 && !(a.rich = 0);
// The Bhutni circles a rider first, then freezes them where they are
export const HAUNT = 2.4, FREEZE = 1.5, frozen = a => a.haunt > 0 && a.haunt <= FREEZE && !a.air;
const tough = a => a.vip > 0 || a.giant > 0, guard = (a, why, by, fx) => { if (cover(a)); else if (a.orbit > 0) { if (!--a.orbit && a.held === 'nariyal3') a.held = null; } else return false; a.safe = 0.8; fx('block', { why, by }); return true; };

export function knock(a, why, by, fx, dx = 0, dz = 0, vy = live.track ? 9.5 : 6) {
  if (a.mode === DOWN || a.safe > 0 || tough(a) || guard(a, why, by, fx)) return false;
  a.mode = DOWN; a.downT = live.track ? 0.5 : DOWN_T; a.drift = 0; a.drifting = false; a.v = Math.min(live.track ? 15 : 12, Math.hypot(a.v, dx, dz)); if (dx || dz) a.dir = Math.atan2(Math.sin(a.dir) * a.v + dx, Math.cos(a.dir) * a.v + dz);
  a.boost = a.hits = a.wob = a.slow = a.jhadu = a.flat = a.dance = a.tricks = a.trickT = 0; a.vy = vy; a.air = true; a.airT = 0; a.ramp = null; fx('down', { why, by }); return true;
}
// Pressed flat like a papad: still riding, but slow and silly
export function flatten(a, why, by, fx, t = 2.8) { if (a.mode === DOWN || a.safe > 0 || a.flat > 1 || tough(a) || guard(a, why, by, fx)) return false; a.flat = t; a.boost = a.drift = 0; a.drifting = false; a.v *= 0.45; a.vy = Math.min(0, a.vy); fx('flat', { why, by }); return true; }
export function punched(a, by, strong, side, fx) { // the first hit makes you wobble, the second knocks you off
  if (a.mode === DOWN || a.safe > 0 || tough(a)) return; if (a.rich > 0) return knock(a, 'punch', by, fx); a.hits++; a.hitT = 5; const l = side * 7, dx = Math.cos(a.yaw) * l, dz = -Math.sin(a.yaw) * l;
  if (strong || a.hits >= 2 || a.tiny > 0) knock(a, strong ? 'jhadu' : 'punch', by, fx, dx, dz); else { a.wob = 1; a.v *= 0.72; a.dir -= side * 0.15; fx('wobble', { by }); }
}
export function trick(a, fx) { if (!a.air || a.mode === DOWN || a.trickT > 0 || a.tricks > 2 || a.airT < 0.08 || a.y - a.floor < 0.8) return false; a.trick = 1 + (Math.random() * 6 | 0); a.trickT = 0.46; a.tricks++; a.trickN = (a.trickN + 1) % 1000; fx('trick', { k: a.trick, n: a.tricks }); return true; }
export const tier = d => d > 2 ? 3 : d > 1.2 ? 2 : d > 0.5 ? 1 : 0;
const push = (a, t, k) => { a.boost = Math.max(a.boost, t); a.bk = k; };
const TIMERS = ['safe', 'boost', 'slow', 'wob', 'colour', 'cool', 'jhadu', 'bumpT', 'vip', 'trickT', 'dance', 'roll', 'giant'];

export function step(a, inp, dt, T, wet, fx) {
  const tr = live.track; for (const k of TIMERS) a[k] = Math.max(0, a[k] - dt); if (a.hitT > 0 && (a.hitT -= dt) <= 0) a.hits = 0; if (a.tiny > 0 && (a.tiny -= dt) <= 0) { a.tiny = 0; fx('grow'); }
  if (a.haunt > 0) { if (a.haunt > FREEZE) a.iced = false; a.haunt = a.air && a.mode !== DOWN ? Math.max(FREEZE, a.haunt - dt) : a.haunt - dt; if (a.mode === DOWN) a.haunt = 0; else if (a.haunt <= 0) { a.haunt = 0; a.iced = false; a.safe = Math.max(a.safe, 0.6); fx('thaw'); } else if (frozen(a)) { if (!a.iced) { a.iced = true; fx('freeze'); } a.v = a.boost = a.drift = 0; a.drifting = false; a.steer = 0; a.dir = a.yaw; a.safe = 0.3; return; } }
  if (a.rich > 0 && (a.rich -= dt) <= 0) { a.rich = 0; fx('poor'); }
  if (a.flat > 0 && (a.flat -= dt) <= 0) { a.flat = 0; a.vy = 6.5; a.air = true; a.airT = 0; a.y += 0.05; fx('pop'); } if (tr && !a.q) a.q = tr.where(a.x, a.z, a.p);
  if (a.mode === DOWN) { if (!a.air || !tr) { a.downT -= dt; a.v *= Math.exp(-(tr ? 3.2 : 1.7) * dt); } if (a.downT <= 0) { a.mode = RIDE; a.v = 0; a.safe = 2.3; if (tr) a.yaw = a.dir = a.q.yaw; else a.dir = a.yaw; if (!tr && inside(a.x, a.z)) { a.x = a.okX; a.z = a.okZ; } fx('up'); } }
  else {
    const surf = a.air ? 'road' : surface(a.x, a.z, a); let top = a.boost > 0 ? (tr ? a.bk === BK.vada ? 34 : 31.5 : 28.5) : tr ? 22 : a.carry ? 18.7 : 20; if (a.giant > 0) top = Math.max(top, tr ? 26 : 24);
    top *= (a.slow > 0 ? 0.38 : 1) * (a.dance > 0 ? 0.5 : 1) * (a.flat > 0 ? 0.7 : 1) * (a.tiny > 0 ? 0.84 : 1) * (a.rich > 0 && a.boost <= 0 ? 1.07 : 1) * (a.boost > 0 || a.giant > 0 ? 1 : surf === 'grass' ? 0.78 : surf === 'foot' ? 0.86 : 1) * (inp.k || 1);
    a.steer += (clamp(inp.steer, -1, 1) - a.steer) * (1 - Math.exp(-11 * dt)); const st = a.steer + (a.wob > 0 ? Math.sin(T * 17) * 0.55 * a.wob : 0) + (a.dance > 0 ? Math.sin(T * 7) * 0.75 : 0) + (a.colour > 0 && inp.ai ? Math.sin(T * 5) * 0.4 : 0);
    // Drift: hold the button while turning. The longer the slide, the bigger the turbo when you let go: blue, orange, pink.
    if (inp.brake && !a.drifting && Math.abs(inp.steer) > 0.3 && a.v > 8.5 && !a.air && a.flat <= 0) { a.drifting = true; a.dd = Math.sign(inp.steer); a.drift = 0; fx('drift'); }
    if (a.drifting && (!inp.brake || a.v < 6)) { const l = tier(a.drift); if (l && a.v >= 6) { push(a, [0, 0.75, 1.35, 2.1][l], l); fx('mini', { l }); } a.drifting = false; a.drift = 0; }
    const drift = a.drifting; if (drift) { const l = tier(a.drift); a.drift += dt * (0.75 + 0.45 * Math.max(0, st * a.dd)); if (tier(a.drift) > l) fx('tier', { l: l + 1 }); }
    const want = a.vip > 0 ? (tr ? 36 : 32) : drift ? top * 0.94 : inp.brake ? (a.v > 0.6 ? 0 : -5) : inp.gas ? top : 0, rate = want > a.v ? (a.boost > 0 || a.vip > 0 ? 3.4 : 1.15) : inp.brake && !drift ? 2.4 : a.v > top ? 1.6 : 0.6;
    if (!a.air) a.v += (want - a.v) * (1 - Math.exp(-rate * dt)) + (want > a.v ? 1.5 * dt : 0); if (want > 0 && a.v > want && rate === 1.15) a.v = want;
    const turn = drift ? a.dd * clamp(1.32 + 0.85 * st * a.dd, 0.4, 2.25) * (a.air ? 0.5 : 1) : st * 1.9 * clamp(a.v / 7, -1, 1) * (1 - 0.2 * a.v / 27) * (a.air ? 0.35 : 1); a.yaw -= turn * dt;
    if (Math.abs(inp.steer) < 0.12 && a.v > 5 && !inp.ai) { if (tr) { const d = wrapA(a.q.yaw - a.yaw); if (Math.abs(d) < 0.7) a.yaw += d * (1 - Math.exp(-2.4 * dt)); } else if (surf !== 'grass') { const q = Math.PI / 2, d = a.yaw - Math.round(a.yaw / q) * q; if (Math.abs(d) < 0.42) a.yaw -= d * (1 - Math.exp(-2.6 * dt)); } } // hands off: straighten up along the road
    const grip = drift ? 4.6 : wet ? 4.2 : 8.5; a.dir += wrapA(a.yaw - a.dir) * (1 - Math.exp(-(a.air ? 1 : grip) * dt));
  }
  if (tr && a.air) { const k = 1 - Math.exp(-2.6 * dt); a.dir += wrapA(a.q.yaw - a.dir) * k; if (a.mode !== DOWN) a.yaw += wrapA(a.q.yaw - a.yaw) * k; } // long jumps bend with the road
  const px = a.x, pz = a.z; a.x += Math.sin(a.dir) * a.v * dt; a.z += Math.cos(a.dir) * a.v * dt;
  const n = collide(a); if (n) {
    const s = Math.sign(a.v) || 1, dx = Math.sin(a.dir) * s, dz = Math.cos(a.dir) * s, into = -(dx * n.x + dz * n.z); if (n.soft && a.mode !== DOWN && a.dance <= 0 && a.safe <= 0) { a.dance = 1.9; a.v *= 0.5; fx('baraat'); }
    if (into > 0) {
      if (into > 0.42 && Math.abs(a.v) > 9 && a.bumpT <= 0) { fx('wall', { hard: into * a.v > 12 }); a.bumpT = 0.5; if (tr && into * a.v > 12 && !a.air) { a.vy = 3.6; a.air = true; a.airT = 0; } } a.v *= 1 - Math.min(0.9, into * into * 7 * Math.min(dt, 0.05) + (into > 0.75 ? 0.12 : 0));
      if (a.mode !== DOWN && a.v > 0) { let tx = -n.z, tz = n.x; const fwd = Math.sin(a.yaw) * tx + Math.cos(a.yaw) * tz, lean = tr ? Math.sin(a.q.yaw) * tx + Math.cos(a.q.yaw) * tz : Math.abs(fwd) < 0.35 && Math.abs(a.steer) > 0.2 ? -a.steer * (Math.sin(a.yaw + 0.3) * tx + Math.cos(a.yaw + 0.3) * tz - fwd) : fwd; if (lean < 0) { tx = -tx; tz = -tz; } const w = Math.atan2(tx + n.x * 0.12, tz + n.z * 0.12), k = 1 - Math.exp(-(tr ? 6.5 : 5) * dt); a.yaw += wrapA(w - a.yaw) * k; a.dir += wrapA(w - a.dir) * k; }
    } }
  // Up and down: ramps, hills, the flyover, speed breakers
  const g = tr ? tr.high(a.q) : ground(a.x, a.z, a.y); a.floor = g;
  if (a.air) { a.airT += dt; a.vy -= (tr ? Math.abs(a.vy) < 4 && a.ramp ? 10.5 : GAIR : 20) * dt; a.y += a.vy * dt;
    if (a.y <= g) { const hard = a.vy < -9, big = a.airT > 0.75; a.y = g; a.vy = 0; a.air = false; if (a.mode !== DOWN && a.ramp) { if (a.tricks) push(a, [0, 0.8, 1.3, 1.9][a.tricks], BK.trick); else if (big) push(a, 0.4, BK.trick); } fx('land', { hard, big, tricks: a.tricks, t: a.airT }); a.tricks = 0; a.ramp = null; } }
  else if (g < a.y - 0.35) {
    a.air = true; a.airT = 0; a.tricks = 0; const r = a.ramp; if (r && a.v > 3) { a.vy = r.vy * clamp(0.62 + a.v / 58, 0.8, 1.14) * (a.mode === DOWN ? 0.8 : 1); a.v = Math.max(a.v, r.v); a.y += a.vy * dt; if (a.mode !== DOWN) fx('jump', { big: r.vy > 9 || r.kind === 'end' || r.kind === 'mega', kind: r.kind }); }
    else { a.ramp = null; const was = ground(px, pz, a.y, tr ? a.p : null); a.vy = clamp((was - ground(px - Math.sin(a.dir) * 0.5, pz - Math.cos(a.dir) * 0.5, a.y, tr ? a.p : null)) / 0.5 * a.v, 0, 7.5); a.y += a.vy * dt; if (a.vy > 3) fx('jump', {}); } }
  else { a.y = g; a.ramp = tr ? tr.rampAt(a.q.s, a.q.o) : null; }
  a.okT += dt; if (!tr && a.okT > 0.5 && !a.air && !inside(a.x, a.z, 0.3)) { a.okT = 0; a.okX = a.x; a.okZ = a.z; }
  if (a.mode === DOWN) return; if (tr) onTrack(a, tr, T, fx); else inCity(a, fx);
  hitCars(a, T, fx); const rx = railX(); if (rx !== null) { const t = train(T); if (t.on && Math.abs(a.x - rx) < 2.1 && a.y < 3.6 && Math.abs(a.z - t.z) < TRAIN.L / 2 + 0.7) { a.safe = a.vip = a.giant = a.rich = a.haunt = a.orbit = 0; const s = Math.sign(a.x - rx) || 1; a.x = rx + s * 2.6; if (!knock(a, 'train', null, fx, s * 16, t.d * 8, tr ? 14 : 11)) a.v = 0; } }
}
const MOUND = { s0: 0, L: 1, h: 0, vy: 0, v: 0, kind: 'dirt' }, hop = (a, vy) => { a.vy = vy; a.air = true; a.airT = 0; a.ramp = null; };
function inCity(a, fx) {
  if (!a.air && a.v > 6) {
    for (const h of holes) if ((a.x - h.x) ** 2 + (a.z - h.z) ** 2 < h.r * h.r && a.bumpT <= 0) { a.bumpT = 0.7; a.v *= 0.66; a.wob = Math.max(a.wob, 0.5); hop(a, 5); fx('hole', {}); }
    for (const b of bumps) if (a.bumpT <= 0 && (b.h ? Math.abs(a.x - b.x) < 0.7 && Math.abs(a.z - b.z) < b.w : Math.abs(a.z - b.z) < 0.7 && Math.abs(a.x - b.x) < b.w)) { a.bumpT = 0.5; if (a.v > 12) { hop(a, 5); a.v *= 0.9; fx('jump', {}); } }
  }
  for (const c of cows) cow(a, c, fx);
}
function cow(a, c, fx) { const dx = a.x - c.x, dz = a.z - c.z, d = Math.hypot(dx, dz) || 0.01; if (d < 1.7 && a.y - (c.y || 0) < 1.6) { a.x = c.x + dx / d * 1.7; a.z = c.z + dz / d * 1.7; if (Math.abs(a.v) > 11) knock(a, 'cow', null, fx, dx / d * 5, dz / d * 5); a.v *= 0.4; fx('moo'); } }
function onTrack(a, tr, T, fx) {
  const { s, o } = a.q, L = tr.len, along = x => { const d = mod(s - x, L); return d > L / 2 ? d - L : d; };
  if (!a.air && a.v > 6 && a.bumpT <= 0 && !tough(a)) for (const h of tr.holes) if (Math.abs(along(h.s)) < h.r && (a.x - h.x) ** 2 + (a.z - h.z) ** 2 < h.r * h.r) { a.bumpT = 0.8; a.v *= a.boost > 0 ? 0.85 : 0.64; a.wob = Math.max(a.wob, 0.6); hop(a, 7.5); fx('hole', { wet: h.wet }); }
  if (!a.air && a.v > 8 && a.bumpT <= 0) for (const m of tr.mounds) if ((a.x - m.x) ** 2 + (a.z - m.z) ** 2 < m.r * m.r) { a.bumpT = 0.6; hop(a, 10); a.ramp = MOUND; fx('jump', { kind: 'dirt' }); }
  for (const c of tr.cows) if (Math.abs(along(c.s)) < 3) cow(a, c, fx);
  if (!a.air) for (const p of tr.pads) if (Math.abs(along(p.s)) < 2.6 && Math.abs(o - p.o) < 2.4 && (a.boost < 0.9 || a.bk !== BK.pad)) { push(a, 1.25, BK.pad); fx('pad'); }
  for (const j of tr.jcbs) if (Math.abs(along(j.s)) < 11) { const b = tr.bucket(j, T); if (b.hot && a.y - j.y < 2.7) { const dx = b.x - j.px, dz = b.z - j.pz, l = clamp(((a.x - j.px) * dx + (a.z - j.pz) * dz) / (dx * dx + dz * dz), 0.35, 1), d = Math.hypot(a.x - j.px - dx * l, a.z - j.pz - dz * l); if (d < (l > 0.85 ? 2 : 1.1)) knock(a, 'jcb', null, fx, j.cx * 5 - j.fx * b.dir * 5, j.cz * 5 - j.fz * b.dir * 5, 15.5); } }
  for (const r of tr.rollers) if (Math.abs(along(r.s)) < r.A + 6) { const p = tr.rollerAt(r, T), dx = a.x - p.x, dz = a.z - p.z, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), u = dx * sn + dz * cs, w = dx * cs - dz * sn; if (a.y - p.y > 2.4 || Math.abs(w) > 2.1 || u < -3.4 || u > 3.5) continue; if (u > 0.4 && !tough(a)) { if (flatten(a, 'roller', null, fx)) return; if (a.flat > 0 || a.safe > 0) continue; } const e = w > 0 ? 1 : -1, m = 2.15 - Math.abs(w); a.x += cs * e * m; a.z -= sn * e * m; if (a.bumpT <= 0) { a.bumpT = 0.6; a.v *= 0.8; fx('scrape', { kind: 'roller' }); } collide(a); }
  for (const c of tr.slaps) if (Math.abs(along(c.s)) < 4.6 && Math.abs(o - c.o) < 2.9) { const k = tr.slapAt(c, T); if (k.hit && a.y - c.y < k.h + 1.5) flatten(a, 'mummy', null, fx, 3.2); }
}
function hitCars(a, T, fx) {
  if (tough(a) || a.boost > 0 && a.bk === BK.vada) { for (const [i, c] of cars.entries()) if (!c.up && (a.x - c.x) ** 2 + (a.z - c.z) ** 2 < 14 + c.hx * 2 && Math.abs(a.y - c.y) < 3) { c.fly = T; fx('punt', { i }); } return; }
  const sx = Math.sin(a.dir) * a.v, sz = Math.cos(a.dir) * a.v;
  for (const c of cars) {
    const ex = a.x - c.x, ez = a.z - c.z; if (c.up || ex * ex + ez * ez > 40) continue; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), u = ex * s + ez * k, w = ex * k - ez * s, hu = c.hx + 0.7, hw = c.hz + 0.45; if (Math.abs(u) > hu || Math.abs(w) > hw || a.y - c.y > 1.7 || c.y - a.y > 1.6) continue;
    const pu = hu - Math.abs(u), pw = hw - Math.abs(w), end = pu < pw, q = Math.sign(end ? u : w) || 1, nx = end ? s * q : k * q, nz = end ? k * q : -s * q, m = end ? pu : pw; a.x += nx * m; a.z += nz * m;
    const rel = -((sx - s * c.v) * nx + (sz - k * c.v) * nz); if (rel > 13.5) knock(a, c.kind, null, fx, nx * 7 + s * c.v * 0.5, nz * 7 + k * c.v * 0.5); else if (rel > 0) { if (end && u < 0) a.v = Math.min(a.v, c.v * 0.9); else a.v *= 0.93; if (a.bumpT <= 0 && rel > 3) { a.bumpT = 0.6; fx('scrape', { kind: c.kind }); } } collide(a);
  }
}
export function shove(a, o) { if (Math.abs(a.y - o.y) > 1.5 || o.mode === DOWN || a.mode === DOWN) return false; const R = 1.35 + (o.giant > 0 ? 0.9 : 0) + (a.giant > 0 ? 0.9 : 0), dx = a.x - o.x, dz = a.z - o.z, d = Math.hypot(dx, dz) || 0.01; if (d > R) return false; const m = (R - d) * 0.5; a.x += dx / d * m; a.z += dz / d * m; collide(a); return true; }
// Who would this punch reach? s: 1 is the rider's left, -1 the right.
export function reach(a, others, long) { let best = null, bd = (long ? 4.2 : 3.1) + (a.giant > 0 ? 2 : 0); for (const o of others) { if (o.s.mode === DOWN || Math.abs(o.s.y - a.y) > 1.5) continue; const dx = o.s.x - a.x, dz = o.s.z - a.z, d = Math.hypot(dx, dz), fwd = dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw), left = dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw); if (d < bd && Math.abs(fwd) < 2.7) { bd = d; best = { o, side: left >= 0 ? 1 : -1 }; } } return best; }
export const ahead = (a, others, far = 48, cos = 0.8) => { let best = null, bd = far; for (const o of others) { if (o.s.mode === DOWN) continue; const dx = o.s.x - a.x, dz = o.s.z - a.z, d = Math.hypot(dx, dz); if (d < bd && (dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)) / d > cos) { bd = d; best = o; } } return best; };

// ---------- AI riders ----------
// goal: {race: the circuit} or {x, z, foe: the parcel rider's state or null}
export function think(b, a, goal, others, dt, T) {
  b.t = (b.t || 0) - dt; b.useT = a.held ? (b.useT ?? 1 + Math.random() * 3) - dt : null; const inp = b.inp ||= { ai: true, gas: true, steer: 0, brake: false, k: b.k }; inp.punch = inp.use = inp.trick = false; if (a.haunt > 0) b.stuck = 0; if (a.mode === DOWN) { b.path = null; b.stuck = 0; return inp; }
  const race = goal.race, gd = race ? 99 : Math.hypot(goal.x - a.x, goal.z - a.z), foe = goal.foe, fx = Math.sin(a.yaw), fz = Math.cos(a.yaw); let tx, tz;
  if (race) { const q = race.at(a.p + 7 + a.v * 0.4, laneFor(b, a, race, dt, T)); tx = q.x; tz = q.z; if (a.air && a.airT > 0.2 && a.ramp && Math.random() < dt * 2.6) inp.trick = true; }
  else {
    if (b.t <= 0 || !b.path) { b.t = foe ? 0.7 : 1.6; b.path = routeFor(a, goal.x, goal.z); b.i = 1; }
    if (gd < 24 && Math.abs((foe?.y || 0) - a.y) < 2 && clear(a, goal)) { tx = goal.x + (foe ? Math.sin(foe.yaw) * foe.v * 0.35 : 0); tz = goal.z + (foe ? Math.cos(foe.yaw) * foe.v * 0.35 : 0); }
    else { const p = b.path, L = 7 + a.v * 0.28; while (b.i < p.length - 1) { const q = p[b.i], o = p[b.i - 1], ux = q[0] - o[0], uz = q[1] - o[1], l = Math.hypot(ux, uz) || 1; if (Math.hypot(q[0] - a.x, q[1] - a.z) < 5 || ((a.x - q[0]) * ux + (a.z - q[1]) * uz) / l > -3) b.i++; else break; }
      let q = p[b.i], o = p[b.i - 1], ux = q[0] - o[0], uz = q[1] - o[1], l = Math.hypot(ux, uz) || 1, s = clamp(((a.x - o[0]) * ux + (a.z - o[1]) * uz) / l, 0, l) + L; if (s > l && b.i < p.length - 1) { const r = p[b.i + 1], m = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1, e = Math.min(1, (s - l) / m); tx = q[0] + (r[0] - q[0]) * e; tz = q[1] + (r[1] - q[1]) * e; } else { s = Math.min(s, l); tx = o[0] + ux / l * s; tz = o[1] + uz / l * s; }
      const lx = Math.cos(a.yaw), lz = -Math.sin(a.yaw); tx += lx * b.lane; tz += lz * b.lane; }
  }
  // Steer round whatever is in front
  let dodge = 0; const see = (x, z, r) => { const dx = x - a.x, dz = z - a.z, f = dx * fx + dz * fz, s = dx * fz - dz * fx; if (f > 0 && f < 16 && Math.abs(s) < r) dodge += (s > 0 ? 1 : -1) * (1 - f / 18) * 1.1; };
  if (!a.air) { for (const c of cars) if (!c.up && Math.abs(c.x - a.x) < 18 && Math.abs(c.z - a.z) < 18 && Math.abs(c.y - a.y) < 3) see(c.x - Math.sin(c.yaw) * (c.hx - 1), c.z - Math.cos(c.yaw) * (c.hx - 1), c.hz + 1.3); if (!race) for (const c of cows) see(c.x, c.z, 2.3); }
  const rx = railX(); if (rx !== null && !a.air && Math.abs(a.x - rx) < 26 && Math.abs(a.x - rx) > 5 && (rx - a.x) * fx > 0 && !(race && race.ramps[0].s1 - a.q?.s > -2 && race.ramps[0].s1 - a.q?.s < 60)) { const t = train(T), e = (a.z - t.z) * t.d; if (t.on && e > -TRAIN.L / 2 - 3 && e < t.v * 1.7 && Math.abs(a.x - rx) < 13) inp.wait = 0.2; } inp.wait = Math.max(0, (inp.wait || 0) - dt);
  const e = wrapA(Math.atan2(tx - a.x, tz - a.z) - a.yaw); inp.steer = clamp(-e * 2.3 + dodge * (gd < 9 ? 0.3 : 1), -1, 1); inp.brake = inp.wait > 0 && a.v > 1 || (race ? a.drifting ? Math.abs(e) > 0.1 && a.dd * -e > 0 : Math.abs(e) > 0.4 && a.v > 14 && b.skill > 0.3 : Math.abs(e) > 0.75 && a.v > 13); inp.gas = inp.wait <= 0;
  if (Math.abs(a.v) < 2.5 && inp.wait <= 0) b.stuck = (b.stuck || 0) + dt; else b.stuck = Math.max(0, (b.stuck || 0) - dt); if (b.stuck > 1.6) { inp.brake = true; inp.steer = -inp.steer; if (b.stuck > 3) { b.stuck = 0; b.path = null; b.rescue = true; } }
  b.pT = (b.pT || 0) - dt; if (b.pT <= 0) { const r = reach(a, others, a.jhadu > 0); if (r && (r.o.s.carry || Math.random() < (race ? 0.5 : 0.25))) { inp.punch = true; b.pT = 0.9 + Math.random() * 1.1; } else b.pT = 0.2; }
  if (a.held && b.useT <= 0) { const near = (r, back) => others.some(o => { const dx = o.s.x - a.x, dz = o.s.z - a.z, d = Math.hypot(dx, dz); return d < r && (!back || (dx * fx + dz * fz) / d < -0.7); }), h = a.held; if (h === 'chappal' || h === 'shoe' ? race || ahead(a, others, 40, 0.9) : h === 'nariyal' || h === 'nariyal3' ? ahead(a, others, 34, 0.94) : h === 'bomb' || h === 'kela' ? near(16, true) : h === 'jhadu' || h === 'dj' ? near(15) : h === 'challan' || h === 'rocket' ? foe || race : true) { inp.use = true; b.useT = h === 'nariyal3' ? 0.7 : null; } else b.useT = b.useT < -9 ? (inp.use = true, null) : b.useT; }
  return inp;
}
// Which part of the road to be on: towards boxes, turbos and ramps, away from trouble. Not every AI rider spots every hazard.
function laneFor(b, a, t, dt, T) {
  const q = a.q || t.where(a.x, a.z, a.p), lim = q.w - 1.7, gap = s => mod(s - q.s, t.len), luck = i => { const v = Math.sin((i + 1) * 12.9 + (b.seed ||= 1 + Math.random() * 90) + Math.floor(a.p / t.len) * 7.7) * 43758.5; return v - Math.floor(v); };
  b.laneT = (b.laneT || 0) - dt; if (b.laneT <= 0) { b.laneT = 1.4 + Math.random() * 2; b.want = (Math.random() * 2 - 1) * q.w * 0.55; } let want = b.want;
  if (!a.held) for (const r of t.boxRows) { const d = gap(r.s); if (d > 6 && d < 46) want = r.o[(luck(r.s) * r.o.length) | 0]; }
  for (const [i, p] of t.pads.entries()) { const d = gap(p.s); if (d > 5 && d < 40 && luck(i + 60) < 0.45 + b.skill * 0.5) want = p.o; }
  for (const [i, r] of t.ramps.entries()) { const d = gap(r.s1); if (!r.full && d < 58 && luck(i + 30) < 0.75) want = r.o; }
  for (const [i, h] of t.hazards.entries()) { let hs = h.s, ho = h.o; if (h.roll) hs = t.rollerAt(h.roll, T).s; const d = gap(hs); if (d < 2 || d > (h.small ? 26 : 46) || luck(i) > (h.small ? 0.55 : 0.8) + b.skill * 0.18) continue; const R = h.r + 1.2; if (Math.abs(want - ho) < R) { const l = ho + R, r = ho - R; want = r < -lim || l < lim && Math.abs(l - q.o) < Math.abs(r - q.o) ? l : r; } }
  b.cur = (b.cur ?? q.o) + clamp(clamp(want, -lim, lim) - (b.cur ?? q.o), -9 * dt, 9 * dt); return b.cur;
}
const clear = (a, g) => { for (let t = 0.2; t < 1; t += 0.2) if (inside(a.x + (g.x - a.x) * t, a.z + (g.z - a.z) * t)) return false; return true; };
export { moveCars };
