// Parcel Panga: game flow, controls and screens. The host's device decides who has the parcel; every device rides its own scooter.
import * as THREE from 'three';
import { hostRoom, joinRoom, cleanCode, VERSION, MAX } from './net.js';
import { PLACES, edges, X, Z, XW, ZW, RAIL, FLY, blocks, maidan, B0, ground, collide, inside, routeFor, onFly, route, lengthOf, boxes, train, railX, clamp, moveCars, tracks, useTrack, live, boxOn, cars } from './city.js';
import { makeFx, FLAME } from './fxs.js';
import * as S from './sim.js';
import { Rider, LOOKS, HATS, BRANDS, parcelMesh, thing } from './rider.js';
import * as W from './world.js';
import { ink } from './gfx.js';
import { Post } from './post.js';
import { wrapA } from './track.js';
import * as A from './audio.js';
import { defaults, loadReactions, nextReaction } from './reactions.js';
import { MEMES, CLIP_MAX, clips, loadClips, readClip, saveClip, dropClip } from './memes.js';
const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), now = () => performance.now() / 1000, r2 = n => Math.round(n * 100) / 100, r3 = n => Math.round(n * 1000) / 1000;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('panga.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('panga.' + k, JSON.stringify(v)); } catch {} } };
const isTouch = q.has('touch') || matchMedia('(pointer:coarse)').matches, pick = a => a[(Math.random() * a.length) | 0];
const solo0 = document.documentElement.classList.contains('solo');

const ORDERS = ['2 plate misal, extra teekha', '1 single chappal (left)', 'Birthday cake. Do NOT tilt.', '40 vada pav, for one person', 'Ex’s hoodie, urgent return', 'Homework, due today', '1 live fish named Kevin', 'Wedding ring, wedding is now', 'Biryani, no elaichi, please check', 'A very angry cat', '12 eggs. Good luck.', 'Passport, flight in 20 minutes', 'Aunty’s secret pickle', 'Ice cream, already melting', 'One (1) samosa', 'Remote for the final over'];
const HAPPY = ['Five stars!', 'Tip: 2 rupees', 'Customer says “late”', 'Only slightly crushed', 'Left with the watchman', 'Lift was broken. 11 floors.'];
const LINES = { pick: ['Mera parcel!', 'Chalo chalo!', 'Hato sab!'], punch: ['Oye!', 'Side de!', 'Le!'], wobble: ['Arre!', 'Kya kar raha hai!', 'Dekh ke!'], down: ['Arre baap re!', 'Meri scooty!', 'Uff!'], deliver: ['Paanch star dena!', 'Ho gaya!', 'Tip toh do!'], cow: ['Sorry, cow!'], train: ['TRAIN!'], boost: ['Hatt jaaa!'], vip: ['VIP hai!', 'Raasta do!'] };
const HOW = { jcb: 'got scooped by a JCB', roller: 'became a papad', mummy: 'got Mummy’s chappal', train: 'met the local train', cow: 'lost to a cow', bus: 'bounced off a bus', doubledecker: 'bounced off a double decker', rickshaw: 'hugged a rickshaw', taxi: 'hugged a taxi', car: 'parked in a car', van: 'hit a van', scooter: 'hit another scooter', truck: 'read HORN OK PLEASE too late' };
const BY = { shoe: 'sneakered', nariyal: 'coconutted', aloo: 'aloo’d', giant: 'stepped on', squash: 'ran over', punch: 'punched', jhadu: 'swept', chappal: 'chappal’d', rocket: 'rocketed', bomb: 'blew up', kela: 'banana’d', vip: 'drove over' };
const AI = ['Bablu', 'Pinky', 'Chhotu', 'Rosy', 'Munna', 'Guddu'];
const COL = LOOKS.map(l => l.shirt);

// ---------- Picture ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.NoToneMapping;
const post = new Post(renderer, isTouch), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.3, 600); let scale = 1, fovBase = 62;
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isTouch ? 1.75 : 2) * scale); renderer.setSize(w, h, false); cam.aspect = w / h; fovBase = w < h ? 78 : 62; cam.fov = fovBase; cam.updateProjectionMatrix(); renderer.getDrawingBufferSize(ink.value); }
addEventListener('resize', resize); resize();
// When a device can't keep up, each step here gives up a little of the picture, the least noticed first.
// A phone saving its battery shows 30 frames a second whatever is drawn. So if four steps change nothing, the picture gets them all back.
let steps = 0, base = 0; const full = post.samples, STEPS = [() => { post.blurOn = false; post.samples = Math.min(post.samples, 2); }, () => { scale = 0.84; resize(); }, () => W.setCrowd(30), () => { scale = 0.7; resize(); }, () => { W.setShadows(false); W.setCrowd(16); }, () => { post.samples = 0; scale = 0.6; resize(); }];
function pace(s) { if (steps === 4 && base > 0.031 && base < 0.036 && s > base * 0.97) { steps = 9; post.blurOn = true; post.samples = full; scale = 1; resize(); W.setCrowd(isTouch ? 60 : 84); return; } if (!steps) base = s; STEPS[steps++]?.(); }

// ---------- State ----------
const players = new Map(); let net = null, solo = false, me = 0, phase = 'menu', t0 = 0, mine = null, G = null, list = [], spark, guideLine, parcel, beam, dropBeam, customer, marker, menuRider, spawn = null, FX = null;
const set = Object.assign({ mode: 'race', n: 3, mood: 'day', ai: 4, track: 0, jam: 0.65 }, store.get('set', {})), bots = new Map(), taken = new Float64Array(boxes.length).fill(-99);
let look0 = store.get('look', (Math.random() * 6) | 0), hat0 = store.get('hat', (Math.random() * 6) | 0), brand0 = store.get('brand', (Math.random() * 6) | 0), autoGas = isTouch; document.body.classList.toggle("touch", isTouch);
const T = () => now() - t0, isBot = id => typeof id === 'string', host = () => !net || net.host, other = id => [...players.values()].filter(p => p.id !== id);
const nameOf = id => players.get(id)?.name || 'Someone';
const info = p => ({ id: p.id, name: p.name, look: p.look, hat: p.hat, brand: p.brand });
const roster = () => [...players.values()].map(info);
const clean = p => ({ id: p.id, name: String(p.name || 'Rider').slice(0, 14), look: clamp(p.look | 0, 0, 5), hat: clamp(p.hat | 0, 0, 5), brand: clamp(p.brand | 0, 0, 5) });
function setRoster(l) {
  const ids = new Set(l.map(p => p.id)); for (const [id, p] of players) if (!ids.has(id)) { p.fig?.dispose(); players.delete(id); bots.delete(id); }
  for (const raw of l) { const p = clean(raw); let o = players.get(p.id); if (o && (o.look !== p.look || o.name !== p.name)) { o.fig?.dispose(); players.delete(p.id); o = null; } if (!o) players.set(p.id, o = { ...p, s: S.makeActor(0, 0, 0), net: null, fig: null }); }
  if (phase === 'play') for (const p of players.values()) figure(p); drawLobby(); board();
}
function figure(p) { if (p.fig) return; p.fig = new Rider(p.name, p.look, p.hat, p.id === me, p.brand, scene); scene.add(p.fig.root); }
const freeLook = want => { const used = new Set([...players.values()].map(p => p.look)); for (let i = 0; i < 6; i++) if (!used.has((want + i) % 6)) return (want + i) % 6; return want; };

// ---------- Match (host decides) ----------
const lock = new Map();
function hostStart() {
  if (!host()) return; for (const id of [...players.keys()]) if (isBot(id)) players.delete(id); const n = Math.min(set.ai, MAX - players.size), base = roster(); for (let i = 0; i < n; i++) { const p = { id: 'b' + i, name: AI[i], look: freeLook(i), hat: (i * 2 + 1) % 6, brand: (i + 1 + brand0) % 6 }; players.set(p.id, { ...p, s: S.makeActor(0, 0, 0) }); base.push(p); }
  if (set.mode === 'race') { const order = [...players.keys()].sort(() => Math.random() - 0.5); G = { mode: 'race', track: set.track, jam: set.jam, n: set.n, mood: set.mood, st: 'race', by: null, x: 0, z: 0, sc: Object.fromEntries(order.map((k, i) => [k, { d: 0, h: 0, k: 0, f: 0, p: -6 - (i >> 1) * 4.6, fin: 0 }])) }; help.clear(); naka = 14; const m = { t: 'start', T: -3.4, order, players: base, g: G }; net?.all(m); return begin(m); }
  const p0 = pick(PLACES), E = edges.filter(e => !(e.h && e.a[0] === 3) && !(!e.h && e.a[0] === 2)).map(e => ({ x: (X[e.a[0]] + X[e.b[0]]) / 2, z: (Z[e.a[1]] + Z[e.b[1]]) / 2, h: e.h })).map(e => ({ ...e, r: route(e.x, e.z, p0.x, p0.z) })).map(e => ({ ...e, d: lengthOf(e.r) })).filter(e => e.d > 150 && e.d < 330), e = pick(E), to = e.r[Math.min(2, e.r.length - 1)];
  const sp = { x: e.x, z: e.z, yaw: e.h ? (to[0] > e.x ? H : -H) : (to[1] > e.z ? 0 : Math.PI) }, order = [...players.keys()].sort(() => Math.random() - 0.5);
  G = { mode: set.mode, n: set.n, mood: set.mood, num: 0, st: 'none', by: null, x: 0, z: 0, pick: PLACES.indexOf(p0), drop: 0, note: '', sc: Object.fromEntries([...players.keys()].map(k => [k, { d: 0, h: 0, k: 0, f: 0 }])), next: 0 }; lock.clear(); const m = { t: 'start', T: -3.4, sp, order, players: base, g: G }; net?.all(m); begin(m);
}
const H = Math.PI / 2;
// Comebacks. Riders behind the leader go a little faster and the leader a little slower; if the gap still gets big, the police stop the leader and a VIP convoy picks up whoever is last.
const help = new Map(); let naka = 14; const racers = () => [...players.values()].sort((a, b) => (finOf(a) || 1e9) - (finOf(b) || 1e9) || b.s.p - a.s.p), finOf = p => G?.sc[p.id]?.fin || 0;
function rubber(p) { const L = racers().filter(q => !finOf(q)); if (L.length < 2) return 1; if (L[0] === p) return 1 - clamp((p.s.p - L[1].s.p - 25) / 750, 0, 0.12); return 1 + clamp((L[0].s.p - p.s.p - 10) / 800, 0, 0.19); }
function howFarBack(p) { const L = racers(), r = L.indexOf(p); return r <= 0 ? 0 : Math.max(0.2, r / (L.length - 1) * 0.72, clamp((L[0].s.p - p.s.p) / 210, 0, 1)); }
function raceTick(dt) {
  const t = T(), len = live.track.len, L = racers(), on = L.filter(p => !finOf(p)); for (const p of players.values()) { const c = G.sc[p.id]; if (!c) continue; c.p = r2(p.s.p); if (!c.fin && p.s.p >= G.n * len) { c.fin = r2(t); const n = Object.values(G.sc).filter(q => q.fin).length; sync(); tell({ t: 'ev', k: 'fin', by: p.id, n }); if (n === 1) G.end = t + 30; } }
  if (on.length > 1 && !G.end) { naka -= dt; if (naka <= 0 && on[0].s.p - on[1].s.p > 95) { naka = 16; tell({ t: 'ev', k: 'naka', by: on[0].id }); } const l = on[on.length - 1], q = on[on.length - 2]; if (t > 12 && (q.s.p - l.s.p > 120 || on[0].s.p - l.s.p > 230) && t - (help.get(l.id) || 0) > 15 && l.s.mode !== S.DOWN) { help.set(l.id, t); tell({ t: 'ev', k: 'lift', by: l.id }); } }
  const people = [...players.values()].filter(p => !isBot(p.id)); if (people.every(finOf) && !G.soon) { G.soon = 1; G.end = Math.min(G.end || 1e9, t + 3.5); } if (t > (G.end || 1200)) return finishHost(); if ((syncT -= dt) < 0) { syncT = 0.25; sync(); }
}
function newParcel(first) {
  const ps = [...players.values()], cx = ps.reduce((a, p) => a + p.s.x, 0) / ps.length, cz = ps.reduce((a, p) => a + p.s.z, 0) / ps.length, d = (a, b) => lengthOf(route(a.x, a.z, b.x, b.z));
  let a = first ? PLACES[G.pick] : null; if (!a) { const C = PLACES.filter((p, i) => i !== G.drop && Math.hypot(p.x - cx, p.z - cz) > 110 && Math.hypot(p.x - cx, p.z - cz) < 330); a = pick(C.length ? C : PLACES); G.pick = PLACES.indexOf(a); }
  const D = PLACES.filter(p => p !== a && d(a, p) > 380 && d(a, p) < 820); G.drop = PLACES.indexOf(pick(D.length ? D : PLACES.filter(p => p !== a))); G.num++; G.st = 'road'; G.by = null; [G.x, G.z] = [a.x, a.z]; G.fresh = true; G.note = pick(ORDERS); sync(); tell({ t: 'ev', k: 'new' });
}
const sync = () => net?.all({ t: 'g', g: G });
const tell = m => { net?.all(m); apply(m); };
function dropParcel(id) { const p = players.get(id); G.st = 'road'; G.by = null; G.fresh = false; if (p) { const s = p.s; let x = s.x + Math.sin(s.dir ?? s.yaw) * 5, z = s.z + Math.cos(s.dir ?? s.yaw) * 5; if (onFly(s)) x = FLY.x + (s.x > FLY.x ? 6.5 : -6.5); if (inside(x, z, 0.8)) { x = s.x; z = s.z; if (onFly(s)) x = FLY.x + 6.5; } G.x = r2(x); G.z = r2(z); lock.set(id, T() + 2.6); } sync(); }
let syncT = 0;
function hostTick(dt) {
  if (phase !== 'play' || !G || !host()) return; const t = T(); if (t < 0) return; if (G.mode === 'race') return raceTick(dt); if (G.st === 'none' && t >= G.next) newParcel(G.num === 0);
  if (G.st === 'road') { let best = null, bd = 2.7; for (const p of players.values()) { if (p.s.mode === S.DOWN || (lock.get(p.id) || 0) > t) continue; const d = Math.hypot(p.s.x - G.x, p.s.z - G.z); if (d < bd && p.s.y < 2.2) { bd = d; best = p; } } if (best) { G.st = 'held'; G.by = best.id; sync(); tell({ t: 'ev', k: 'pick', by: best.id }); } }
  else if (G.st === 'held') { const p = players.get(G.by); if (!p) { G.st = 'road'; sync(); return; } G.sc[G.by].h += dt; G.x = p.s.x; G.z = p.s.z;
    if (G.mode === 'deliver') { const d = PLACES[G.drop]; if (p.s.mode !== S.DOWN && p.s.y < 3 && Math.hypot(p.s.x - d.x, p.s.z - d.z) < 6.5) { G.sc[G.by].d++; const last = G.num >= G.n; G.st = 'none'; const by = G.by; G.by = null; G.next = t + 3; sync(); tell({ t: 'ev', k: 'deliver', by, say: pick(HAPPY), last }); if (last) { G.next = 1e9; G.end = t + 2.6; } } } }
  if (G.end ? t > G.end : t > (G.mode === 'keep' ? G.n * 60 : 540)) finishHost(); if ((syncT -= dt) < 0) { syncT = 0.5; sync(); }
}
function finishHost() { const m = { t: 'end', g: G }; net?.all(m); finish(m.g); }
const rank = g => [...players.values()].map(p => ({ ...info(p), ...(g.sc[p.id] || { d: 0, h: 0, k: 0, f: 0, p: 0 }) })).sort((a, b) => g.mode === 'race' ? (a.fin || 1e9) - (b.fin || 1e9) || b.p - a.p : (g.mode === 'deliver' ? b.d - a.d : 0) || b.h - a.h || b.k - a.k), clockOf = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

function begin(m) {
  A.hush();
  said.clear();
  quiet = level = 0;
  clearTimeout(capT);
  $('cap').textContent = '';
  t0 = now() - m.T; G = m.g; spawn = m; clearThings(); taken.fill(-99); phase = 'play'; live.jam = clamp(+(G.jam ?? 0.65), 0, 1); useTrack(G.mode === 'race' ? clamp(G.track | 0, 0, tracks.length - 1) : null); wasRank = 9; W.dress(live.track); passed = 0; pilot = { k: 1, lane: 0, skill: 0 }; wrongT = 0; setRoster(m.players); W.setMood(G.mood); bots.clear(); if (menuRider) { menuRider.dispose(); menuRider = null; }
  m.order.forEach((id, i) => { const p = players.get(id); if (p) place(p, i, id); }); if (host()) for (const [id, p] of players) if (isBot(id)) bots.set(id, { k: 0.93 + Math.random() * 0.06, lane: (Math.random() - 0.5) * 2.4, skill: Math.random() });
  mine = players.get(me).s; camYaw = mine.yaw; ready = false; show(null); $('hud').hidden = $('menuBtn').hidden = $('snd').hidden = false; $('touch').hidden = !isTouch; $('note').textContent = ''; $('pw').hidden = true; keys.clear(); steerPad = 0; board(); lastCount = 9; if (!isTouch) document.activeElement?.blur();
}
let passed = 0, pilot = {}, wrongT = 0;
function place(p, i) { if (live.track) { const s = G.sc[p.id]?.p ?? 0, q = live.track.at(s, i % 2 ? -2.6 : 2.6); p.s = S.makeActor(q.x, q.z, q.yaw, q.y); p.s.p = s; p.net = null; return figure(p); } const { x, z, yaw } = spawn.sp, b = 3.6 * (i >> 1), l = i % 2 ? -2.3 : 2.3; p.s = S.makeActor(x - Math.sin(yaw) * b + Math.cos(yaw) * l, z - Math.cos(yaw) * b - Math.sin(yaw) * l, yaw); p.net = null; figure(p); }
function finish(g) {
  if (phase !== 'play') return;
  const L = rank(g), w = L[0];
  // A lap finisher already got a reaction at the line. Also cover timed-out riders and free roam.
  const result = w.id === me ? 'win' : L[L.length - 1]?.id === me ? 'last' : null;
  if (result && (g.mode !== 'race' || !g.sc[me]?.fin)) meme(result);
  G = g; phase = 'results'; clearThings(); A.play('holed'); $('winT').textContent = w.id === me ? 'You win!' : `${w.name} wins!`; $('winS').textContent = g.mode === 'race' ? `${live.track.name}, ${g.n} laps` : g.mode === 'deliver' ? 'Most parcels delivered. Ties go to whoever carried longer.' : 'Longest time with the parcel.';
  $('rows').replaceChildren(...L.map((p, i) => { const li = document.createElement('li'), c = document.createElement('i'), s = document.createElement('span'), b = document.createElement('b'); c.style.background = COL[p.look]; s.textContent = `${i + 1}. ${p.id === me ? 'You' : p.name}`; b.textContent = g.mode === 'race' ? (p.fin ? clockOf(p.fin) : `${Math.round((g.n * live.track.len - p.p) / 10) * 10} m short`) + `, ${p.k} KO${p.k === 1 ? '' : 's'}` : (g.mode === 'deliver' ? `${p.d} parcel${p.d === 1 ? '' : 's'}, ` : '') + `${Math.round(p.h)}s, ${p.k} KO${p.k === 1 ? '' : 's'}`; b.className = 'lil'; li.append(c, s, b); return li; }));
  $('hud').hidden = $('touch').hidden = $('menuBtn').hidden = $('snd').hidden = true; $('again').hidden = $('lob').hidden = !host(); $('wait2').hidden = host(); show('results'); A.engine(0, false);
}

// ---------- Messages ----------
const send = m => { m.by ??= me; if (net) net.host ? net.all(m) : net.send(0, m); apply(m); };
const isMine = id => id === me || (host() && isBot(id));
const KINDS = new Set(['use', 'hit', 'down', 'flat', 'punt', 'gone', 'box', 'honk']);
function apply(m) {
  const own = isMine(m.by);
  if (m.t === 'ev') event(m);
  else if (m.t === 'use') launch(m);
  else if (m.t === 'gone') { const i = list.findIndex(o => o.id === m.id); if (i >= 0) { const o = list[i], g = players.get(m.tg); burst(o); if (o.k === 'shoe' && g && o.hits.length < 2) { o.hits.push(m.who); o.tg = m.tg; o.t = 0; o.x = m.x; o.z = m.z; o.y = m.y + 1.6; o.p = m.p; o.yaw = Math.atan2(g.s.x - o.x, g.s.z - o.z); A.play('boing', far(o)); if (near(o)) FX.word('AGLA!', o.x, o.y + 3, o.z, 3.4, 3); if (m.tg === me) { big('Shoe incoming!'); buzz(120); } } else removeThing(i); } }
  else if (m.t === 'box') { if (boxes[m.i]) { taken[m.i] = T(); const b = boxes[m.i]; if (near(b)) spark.add(b.x, b.y + 1.1, b.z, 10, ['#ffd21f', '#5fd0ff', '#ff86bd'], 4, 4, 1.1, 0.5); } }
  else if (m.t === 'punt') { const c = cars[m.i]; if (c && T() - c.fly > 3) { c.fly = T(); A.play('honk', far(c)); A.play('slideUp', far(c)); if (near(c)) { FX.word(pick(['UD GAYA!', 'TATA!', 'BYE BYE!']), c.x, c.y + 5, c.z, 4); spark.add(c.x, c.y + 1, c.z, 16, ['#fff', '#ffd21f', '#ff6a1f'], 7, 6, 1.6, 0.6); } } }
  else if (m.t === 'flat') { const p = players.get(m.who); if (!p) return; const a = p.s, k = m.kby !== null && players.get(m.kby); A.play('squish', far(a)); if (m.why === 'mummy') A.play('boom', far(a)); FX.word(m.why === 'mummy' ? 'SATAAK!' : 'PAPAD!', a.x, a.y + 3.4, a.z, 4); FX.ring(a.x, a.y + 0.2, a.z, 6, '#ffd21f'); note(k ? `${nm(m.kby)} ${BY[m.why] || 'flattened'} ${nm(m.who, 1)}` : `${nm(m.who)} ${HOW[m.why] || 'got flattened'}`); if (m.who === me) meme('flat'); if (m.kby === me && m.who !== me) { A.play('box'); buzz(60); meme('ko'); } if (host() && phase === 'play' && G && k && m.kby !== m.who && G.sc[m.kby]) G.sc[m.kby].k++; }
  else if (m.t === 'honk') { const p = players.get(m.by); if (p) A.play('beep2', far(p.s)); }
  else if (m.t === 'hit') { const v = players.get(m.to), a = players.get(m.by); if (!v) return; A.play('pow', far(v.s)); if (m.by === me) meme('punch'); else if (m.to === me) meme('punched'); FX.word(pick(['DHISH!', 'POW!', 'THAPPAD!']), v.s.x, v.s.y + 3, v.s.z, 2.8, undefined, 0.6); spark.add(v.s.x, v.s.y + 1.7, v.s.z, 8, ['#fff', '#ffd21f'], 4, 3, 1, 0.35); if (Math.random() < 0.5) a?.fig?.talk(pick(LINES.punch)); if (isMine(m.to)) S.punched(v.s, m.by, m.strong, m.side, (n, d) => fx(v, n, d)); }
  else if (m.t === 'down') { const p = players.get(m.who); if (!p) return; if (m.who === me) meme(MEMES[m.why] && !m.kby && m.why !== 'punch' ? m.why : m.why in HOW ? 'traffic' : 'down', undefined, pick(LINES.down)); else p.fig?.talk(pick(LINES[m.why] || LINES.down)); A.play('thud', far(p.s)); if (Math.random() < 0.5) A.play('crash', far(p.s)); FX.word(pick(['DHISHOOM!', 'DHADAAM!', 'PATAAK!', 'THUD!']), p.s.x, p.s.y + 3.6, p.s.z, m.who === me ? 3.4 : 4.6); FX.ring(p.s.x, p.s.y + 0.4, p.s.z, 5, '#ffffff'); if (m.why === 'train') A.play('horn', far(p.s)); spark.add(p.s.x, p.s.y + 1, p.s.z, 14, ['#fff', '#cfc6e8'], 4, 3, 1.4, 0.6);
    const k = m.kby !== null && players.get(m.kby); note(k ? `${nm(m.kby)} ${BY[m.why] || 'knocked off'} ${nm(m.who, 1)}` : `${nm(m.who)} ${HOW[m.why] || 'fell off'}`); if (m.kby === me && m.who !== me) { A.play('box'); buzz(60); meme(m.why === 'shoe' ? 'shoehit' : 'ko'); }
    if (host() && phase === 'play' && G) { if (G.sc[m.who]) G.sc[m.who].f++; if (k && m.kby !== m.who && G.sc[m.kby]) G.sc[m.kby].k++; if (G.by === m.who && G.st === 'held') { dropParcel(m.who); tell({ t: 'ev', k: 'drop', by: m.who }); } } }
}
const nm = (id, low) => id === me ? (low ? 'you' : 'You') : nameOf(id), far = s => mine ? Math.hypot(s.x - mine.x, s.z - mine.z) : 60, near = b => mine && Math.hypot(b.x - mine.x, b.z - mine.z) < 90;
function event(m) {
  const p = players.get(m.by), own = isMine(m.by);
  if (m.k === 'fin') { if (m.by === me) { big(m.n === 1 ? 'You win!' : `You finished ${nth(m.n)}`, 3); meme(m.n === 1 ? 'win' : m.n === players.size ? 'last' : 'trick', undefined, pick(LINES.deliver)); if (m.n > 1 && m.n < players.size) A.play('holed'); } else { note(`${nm(m.by)} finished ${nth(m.n)}` + (m.n === 1 ? '. 30 seconds left!' : '')); A.play('bell'); } if (p) spark.add(p.s.x, 3, p.s.z, 60, ['#ff2f7d', '#ffd21f', '#2fc6f0', '#35d07f', '#fff'], 7, 9, 1.3, 1.6); return; }
  if (m.k === 'naka') { if (!p) return; A.play('whistle', far(p.s)); A.play('siren', far(p.s)); note(`Police stopped ${nm(m.by, 1)} for going too fast`); p.fig?.talk('Sir, galti ho gayi!'); if (own && p.s.vip <= 0 && !saved(p)) p.s.slow = 2; if (m.by === me) { big('Police naka!'); meme('police'); } return; }
  if (m.k === 'lift') { if (own) { p.s.vip = 4.5; p.s.mode = S.RIDE; } if (m.by === me) { big('VIP convoy! Hold on'); meme('late', undefined, 'VIP hai!'); } else note(`A VIP convoy picked up ${nm(m.by)}`); if (p) A.play('siren', far(p.s)); return; }
  if (m.k === 'new') { big(G?.num >= G?.n && G.mode === 'deliver' ? 'Last parcel!' : 'New parcel!'); A.play('bell'); }
  if (m.k === 'pick') { p?.fig?.talk(pick(LINES.pick)); A.play('coin'); if (m.by === me) { big(G.mode === 'deliver' ? 'You have it. Go!' : 'You have it. Run!'); meme('pick', undefined, pick(LINES.pick)); buzz(80); } else note(`${nm(m.by)} grabbed the parcel`); }
  if (m.k === 'drop') { if (m.by === me) big('You dropped it!'); else big('Parcel is loose!'); A.play('nope'); }
  if (m.k === 'deliver') { p?.fig?.talk(pick(LINES.deliver)); A.play('holed'); big(m.by === me ? 'Delivered!' : `${nm(m.by)} delivered it`); note(m.say); if (m.by === me) meme('deliver', undefined, pick(LINES.deliver)); if (p) spark.add(p.s.x, 2.5, p.s.z, 60, ['#ff2f7d', '#ffd21f', '#2fc6f0', '#35d07f', '#fff'], 7, 9, 1.3, 1.6); }
}
function fromClient(id, m) {
  if (m.t === 'join') {
    if (players.has(id)) return; if (m.v !== VERSION) return net.send(id, { t: 'no', why: 'Your copy of the game is a different version from the host’s. Get the same file or link they’re using.' });
    if (players.size >= MAX) { const b = [...players.keys()].find(isBot); if (!b) return net.send(id, { t: 'no', why: 'That room is full. It holds 6 riders.' }); if (G?.by === b) dropParcel(b); setRoster(roster().filter(p => p.id !== b)); }
    const p = clean({ ...m, id }); p.look = freeLook(p.look); if (G) G.sc[id] = { d: 0, h: 0, k: 0, f: 0, fin: 0, p: live.track && phase === 'play' ? Math.min(...[...players.values()].map(q => q.s.p)) - 6 : 0 }; setRoster([...roster(), p]); if (phase === 'play') place(players.get(id), players.size - 1);
    net.send(id, { t: 'welcome', id, players: roster(), set, start: phase === 'play' ? { T: T(), sp: spawn.sp, order: [...players.keys()], players: roster(), g: G } : null }); net.all({ t: 'roster', players: roster() }); note(`${p.name} joined`); return;
  }
  const p = players.get(id); if (!p) return;
  if (m.t === 's') { if (recv(p, m.s)) net.all({ t: 's', id, s: m.s }, id); } else if (KINDS.has(m.t)) { m.by = id; if (m.t === 'down' || m.t === 'flat') m.who = id; net.all(m, id); apply(m); }
}
function fromHost(m) {
  if (m.t === 'no') { const w = m.why; leave(); fail(w); } else if (m.t === 'welcome') { me = m.id; Object.assign(set, m.set); setRoster(m.players); busy(); if (m.start) begin(m.start); else { phase = 'lobby'; show('lobby'); drawLobby(); stage(); } }
  else if (m.t === 'roster') setRoster(m.players); else if (m.t === 'set') { Object.assign(set, m.set); drawLobby(); stage(); } else if (m.t === 'start') begin(m); else if (m.t === 'g') { if (phase === 'play') { G = m.g; if (live.track) for (const p of players.values()) { const c = G.sc[p.id]; if (c && Math.abs(c.p - p.s.p) > (p.id === me ? 400 : 60)) p.s.p = c.p; } board(); } } else if (m.t === 'end') finish(m.g); else if (m.t === 'lobby') { phase = 'lobby'; hideRide(); show('lobby'); drawLobby(); stage(); }
  else if (m.t === 's') { const p = players.get(m.id); if (p && m.id !== me) recv(p, m.s); } else if (m.t === 'k') { if (phase === 'play') { const o = now() - m.T; if (o < t0 || t0 - o < -0.4) t0 = o; } } else if (m.t === 'ev' || KINDS.has(m.t)) { if (phase === 'play') apply(m); }
}
const pack = a => [r2(a.x), r2(a.y), r2(a.z), r3(a.yaw), r3(a.dir), r2(a.v), r2(a.steer), a.mode, (a.boost > 0) | S.frozen(a) << 1 | (a.safe > 0) << 2 | (a.wob > 0) << 3 | a.drifting << 4 | a.air << 5 | (a.jhadu > 0) << 6 | (a.vip > 0) << 7 | (a.flat > 0) << 8 | (a.tiny > 0) << 9 | (a.giant > 0) << 10 | (a.dance > 0) << 11 | (a.slow > 0) << 12 | (a.rich > 0) << 13 | (a.haunt > 0) << 14, a.punchN, a.side, a.bk, a.orbit, a.trick, a.trickN];
function recv(p, s) { if (!Array.isArray(s) || s.length !== 15 || !s.every(Number.isFinite)) return false; const f = s[8], o = p.s; const first = !p.net; p.net = { x: s[0], y: s[1], z: s[2], yaw: s[3], dir: s[4], v: s[5], at: now() }; Object.assign(o, { dir: s[4], v: s[5], steer: s[6], mode: s[7], boost: f & 1, ice: f >> 1 & 1, safe: f >> 2 & 1, wob: f >> 3 & 1, drifting: !!(f >> 4 & 1), air: !!(f >> 5 & 1), jhadu: f >> 6 & 1, vip: f >> 7 & 1, flat: f >> 8 & 1, tiny: f >> 9 & 1, giant: f >> 10 & 1, dance: f >> 11 & 1, slow: f >> 12 & 1, rich: f >> 13 & 1, haunt: f >> 14 & 1, punchN: s[9], side: s[10], bk: clamp(s[11] | 0, 0, 6), orbit: clamp(s[12] | 0, 0, 3), trick: clamp(s[13] | 0, 0, 6), trickN: s[14] }); if (first || Math.hypot(o.x - s[0], o.z - s[2]) > 12) Object.assign(o, { x: s[0], y: s[1], z: s[2], yaw: s[3] }); return true; }
function drift(p, dt) { const n = p.net, o = p.s; if (!n) return; if (o.drifting) { o.dd ||= Math.sign(o.steer); o.drift = (o.drift || 0) + dt; } else o.drift = o.dd = 0; const age = Math.min(0.3, now() - n.at + 0.05), k = 1 - Math.exp(-13 * dt), vx = Math.sin(n.dir) * n.v, vz = Math.cos(n.dir) * n.v; o.x += vx * dt; o.z += vz * dt; o.x += (n.x + vx * age - o.x) * k; o.z += (n.z + vz * age - o.z) * k; o.y += (n.y - o.y) * k; o.yaw += Math.atan2(Math.sin(n.yaw - o.yaw), Math.cos(n.yaw - o.yaw)) * k; }

// ---------- Powers ----------
let uid = 0;
function usePower(p) {
  const a = p.s, k = a.held; if (!k || a.mode === S.DOWN || a.flat > 0 || a.roll > 0 || S.frozen(a) || T() < 0) return; let use = k; if (k === 'paisa') a.rich = 14; const fwd = [Math.sin(a.yaw), Math.cos(a.yaw)]; let tg = null; const foes = other(p.id);
  if (k === 'bhutni') { const d = goalPoint(); tg = (live.track ? racers().filter(q => q !== p && !finOf(q)) : foes.sort((u, v) => (v.id === G?.by) - (u.id === G?.by) || far2(u.s, d) - far2(v.s, d))).slice(0, 2).map(q => q.id); if (!tg.length) return; } 
  if (k === 'chappal') tg = S.ahead(a, foes)?.id ?? null; if (k === 'shoe') tg = (S.ahead(a, foes, 60, 0.6) || nextFor(p.s, [p.id]))?.id ?? null; if (live.track && (k === 'rocket' || k === 'challan')) { tg = racers().find(q => q !== p && !finOf(q))?.id ?? null; if (tg === null) return; } else if (k === 'rocket' || k === 'challan') { tg = G?.by !== null && G?.by !== p.id && players.has(G?.by) ? G.by : null; if (tg === null) { const d = goalPoint(); const l = foes.sort((u, v) => Math.hypot(u.s.x - d.x, u.s.z - d.z) - Math.hypot(v.s.x - d.x, v.s.z - d.z))[0]; tg = l ? l.id : null; } if (tg === null) return; }
  if (k === 'nariyal3') { if (!a.orbit) { a.orbit = 3; meme('nariyal3', p); if (p.id !== me || !clips.nariyal3) A.play('boing', far(a)); if (p.id === me) { note('Coconuts are guarding you. Tap again to fire one'); power(); } return; } use = 'nariyal'; if (--a.orbit <= 0) { a.orbit = 0; a.held = null; } } else a.held = null;
  if (k === 'ghee') { a.giant = 7; a.tiny = a.flat = 0; } if (k === 'vada') { a.boost = 4; a.bk = S.BK.vada; p.fig?.talk(pick(LINES.boost)); } if (k === 'vip') { a.vip = 5; p.fig?.talk(pick(LINES.vip)); } if (k === 'jhadu') a.jhadu = 9; send({ t: 'use', by: p.id, k: use, id: `${me}.${uid++}`, x: r2(a.x + fwd[0]), y: r2(a.y), z: r2(a.z + fwd[1]), yaw: r3(a.yaw), tg, p: r2(a.p) }); if (p.id === me) power();
}
// Took a hit on the golden scooter instead of the rider
const saved = p => { if (!S.cover(p.s)) return false; fx(p, 'block', {}); return true; };
// Who a bouncing shoe goes for next
const nextFor = (s, not) => [...players.values()].filter(q => !not.includes(q.id) && q.s.mode !== S.DOWN && !(q.s.safe > 0) && far2(q.s, s) < 45 && Math.abs(q.s.y - s.y) < 6).sort((a, b) => far2(a.s, s) - far2(b.s, s))[0] || null, far2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function launch(m) {
  const p = players.get(m.by); if (!p || !S.POWERS[m.k]) return; const snd = (n, d) => { if (m.by !== me || !clips[m.k]) A.play(n, d); }, d = far(p.s), sx = Math.sin(m.yaw), cz = Math.cos(m.yaw), add = (o, kind) => { o.mesh = thing(kind); o.mesh.position.set(o.x, o.y, o.z); scene.add(o.mesh); list.push(o); };
  if (m.k !== 'shoe') meme(m.k, p);
  const flash = (w, c) => { FX.word(w, p.s.x, p.s.y + 3.8, p.s.z, 4, c); FX.ring(p.s.x, p.s.y + 0.3, p.s.z, 7, '#ffd21f'); };
  if (m.k === 'nariyal') { const v = 46; add({ id: m.id, k: m.k, by: m.by, x: m.x + sx, y: m.y + 0.2, z: m.z + cz, p: m.p ?? 0, vx: sx * v, vz: cz * v, vy: 0, n: 0, acc: 0, t: 0 }, 'nariyal'); snd('boing', d); }
  if (m.k === 'aloo' && live.track) { const q = live.track.where(m.x, m.z, m.p, m.y); add({ id: m.id, k: m.k, by: m.by, x: m.x, y: m.y, z: m.z, p: (m.p ?? 0) + 5, o: q.o, t: 0, o0: q.o }, 'aloo'); flash('GIGA ALOO!', 0); snd('horn', d); if (m.by !== me && mine.p > m.p && mine.p - m.p < 250) { big('Giga aloo behind you!'); buzz(200); } else note(`${nm(m.by)} rolled a giga aloo`); }
  if (m.k === 'dj') { add({ id: m.id, k: m.k, by: m.by, x: m.x, y: m.y, z: m.z, t: 0 }, 'dj'); flash('DJ WALE BABU!', 5); snd('dj', d); note(`${nm(m.by)} dropped the beat`); for (const o of players.values()) if (o.id !== m.by && isMine(o.id) && Math.hypot(o.s.x - p.s.x, o.s.z - p.s.z) < 32 && o.s.mode !== S.DOWN && o.s.vip <= 0 && o.s.giant <= 0 && !saved(o)) { o.s.dance = 2.6; if (o.id === me) { big('Dance!'); meme('naacho'); } } }
  if (m.k === 'nazar') { flash('NAZAR LAGI!', 2); snd('shrink', live.track ? 0 : d); note(`${nm(m.by)} shrank everyone ahead`); for (const o of players.values()) if (o.id !== m.by && isMine(o.id) && o.s.p > p.s.p && o.s.vip <= 0 && !finOf(o) && !saved(o)) { o.s.tiny = 5.5; o.s.giant = 0; if (o.id === me) { big('You’re tiny!'); meme('tiny'); } } }
  if (m.k === 'paisa') { flash('PAISAAAN!', 0); spark.add(p.s.x, p.s.y + 2, p.s.z, 46, NOTES, 7, 9, 1.7, 1.5); FX.ring(p.s.x, p.s.y + 1, p.s.z, 5, '#ffd21f', 0.6, H, p.s.yaw); note(m.by === me ? 'Golden scooter! It takes one hit for you' : `${nm(m.by)} went golden`); }
  if (m.k === 'shoe') { add({ id: m.id, k: m.k, by: m.by, tg: m.tg, x: m.x, y: m.y + 1.6, z: m.z, yaw: m.yaw, t: 0, p: m.p ?? 0, hits: [] }, 'shoe'); list[list.length - 1].mesh.scale.setScalar(2.1); snd('whoosh', d); flash('80 HAZAAR!', 1); if (m.by !== me) p.fig?.talk(MEMES.shoe[3][0]); if (m.tg === me) { big('Shoe incoming!'); buzz(120); } else note(`${nm(m.by)} threw the 80K shoes`); }
  if (m.k === 'bhutni' && Array.isArray(m.tg)) { snd('slideDown', d); note(`${nm(m.by)} sent the Bhutni after ${m.tg.map(i => nm(i, 1)).join(' and ')}`); for (const id of m.tg) { const o = players.get(id); if (!o) continue; FX.word('BHUTNIII!', o.s.x, o.s.y + 4, o.s.z, 4.4, 5, 1.1, o.s); FX.ring(o.s.x, o.s.y + 0.5, o.s.z, 6, '#b9ffd0', 0.6); if (isMine(id) && o.s.vip <= 0 && o.s.giant <= 0 && o.s.mode !== S.DOWN && !saved(o)) { o.s.haunt = S.HAUNT; if (id === me) { big('Bhutni!'); buzz(150); } } } }
  if (m.k === 'ghee') { flash('DESI GHEE!', 0); snd('grow', d); note(m.by === me ? 'You’re huge! Run people over' : `${nm(m.by)} is huge. Run!`); }
  if (m.k === 'vada') { flash('MIRCHI!', 3); snd('zoom', d); if (m.by !== me) note(`${nm(m.by)} ate a vada pav`); }
  if (m.k === 'chappal') { add({ id: m.id, k: m.k, by: m.by, tg: m.tg, x: m.x, y: m.y + 1.6, z: m.z, yaw: m.yaw, t: 0, p: m.p ?? 0 }, 'chappal'); list[list.length - 1].mesh.scale.setScalar(2.3); if (m.tg === me) note('Chappal incoming!'); }
  if (m.k === 'rocket') { add({ id: m.id, k: m.k, by: m.by, tg: m.tg, x: m.x, y: m.y + 2, z: m.z, yaw: m.yaw, t: 0, lock: null }, 'rocket'); if (m.tg === me) { big('Rocket! Dodge!'); snd('whee'); buzz(200); } else note(`${nm(m.by)} fired a rocket at ${nm(m.tg, 1)}`); }
  if (m.k === 'bomb') add({ id: m.id, k: m.k, by: m.by, x: m.x - sx * 3, y: ground(m.x - sx * 3, m.z - cz * 3, m.y, live.track ? m.p : null), z: m.z - cz * 3, t: 0 }, 'bomb');
  if (m.k === 'kela') for (let i = 0; i < 3; i++) { const b = 3 + i * 2.6, l = (i - 1) * 1.5, x = m.x - sx * b + cz * l, z = m.z - cz * b - sx * l; add({ id: m.id + '.' + i, k: m.k, by: m.by, x, y: ground(x, z, m.y, live.track ? m.p : null), z, t: 0 }, 'kela'); list[list.length - 1].mesh.scale.setScalar(1.7); }
  if (m.k === 'gulaal') { snd('splat', d); spark.add(p.s.x, p.s.y + 2, p.s.z, 50, ['#ff2f8f', '#ffd21f', '#28c76f', '#8a4be8', '#1fa8ff'], 8, 6, 1.8, 1.1); note(`${nm(m.by)} threw gulaal. Holi hai!`); for (const o of players.values()) if (o.id !== m.by && isMine(o.id) && Math.hypot(o.s.x - p.s.x, o.s.z - p.s.z) < 90 && !saved(o)) o.s.colour = 4.5; }
  if (m.k === 'challan') { const v = players.get(m.tg); if (!v) return; snd('siren', far(v.s)); snd('whistle', far(v.s)); note(`Police gave ${nm(m.tg, 1)} a challan`); v.fig?.talk('Sir, galti ho gayi!'); if (isMine(m.tg)) { if (!saved(v)) { v.s.slow = 3.2; if (m.tg === me) { big('Challan! Slow down'); meme('police'); } } } }
  if (m.k === 'vip') { snd('siren', d); note(`${nm(m.by)} joined a VIP convoy`); }
  if (m.k === 'jhadu') { note(`${nm(m.by)} got the jhadu out`); snd('whoosh', d); }
}
const removeThing = i => { list[i].mesh.removeFromParent(); list.splice(i, 1); }, clearThings = () => { for (const o of list) o.mesh.removeFromParent(); list = []; };
const burst = o => spark.add(o.x, o.y + 0.5, o.z, o.k === 'kela' ? 6 : 10, o.k === 'kela' ? '#ffe14d' : ['#fff', '#ffd21f'], 4, 3, 1, 0.4);
function boom(o, r) { A.play('boom', far(o)); FX.word('BOOM!', o.x, o.y + 4, o.z, 6, 0); FX.ring(o.x, o.y + 0.4, o.z, r * 2, '#ffd21f', 0.5); FX.ring(o.x, o.y + 1, o.z, r * 1.4, '#ff2f7d', 0.6); spark.add(o.x, o.y + 1, o.z, 60, ['#ff6a1f', '#ffd21f', '#fff', '#ff2f7d', '#5a5470'], 11, 9, 2.2, 0.9, 9); if (far(o) < 25) shake = 0.5; for (const p of players.values()) if (isMine(p.id) && Math.hypot(p.s.x - o.x, p.s.z - o.z) < r && Math.abs(p.s.y - o.y) < 3) { const d = Math.hypot(p.s.x - o.x, p.s.z - o.z) || 1; S.knock(p.s, o.k, o.by, (n, d) => fx(p, n, d), (p.s.x - o.x) / d * 9, (p.s.z - o.z) / d * 9); } }
function things(dt) {
  for (let i = list.length - 1; i >= 0; i--) { const o = list[i]; if (!o) continue; o.t += dt; const g = players.get(o.tg)?.s; let hitR = 0;
    if (o.k === 'nariyal') { o.acc += dt; while (o.acc >= 1 / 60) { o.acc -= 1 / 60; coconut(o); } o.mesh.rotation.set(o.t * 13, Math.atan2(o.vx, o.vz), 0); o.mesh.rotation.order = 'YXZ'; hitR = o.t > 0.35 || o.n ? 1.75 : 0; if (o.t > 9 || o.n > 11) { burst(o); FX.word('PHOOT!', o.x, o.y + 2, o.z, 2.6); removeThing(i); continue; } }
    if (o.k === 'aloo') { const L = live.track; if (!L || o.t > 8) { burst(o); removeThing(i); continue; } o.p += 34 * dt; const w = L.at(o.p); o.o = o.o0 * Math.exp(-o.t * 0.5) + Math.sin(o.t * 1.5) * w.w * 0.55 * Math.min(1, o.t); const c = L.at(o.p, o.o), gy = L.high({ s: ((o.p % L.len) + L.len) % L.len, o: o.o, y: c.y }) + 2.5; o.vy = (o.vy || 0) - 30 * dt; o.y += o.vy * dt; if (o.y < gy) { o.y = gy; o.vy = 7; A.play('thud', far(o)); if (far(o) < 30) shake = Math.max(shake, 0.12); spark.add(c.x, gy - 2.3, c.z, 5, ['#c8955a', '#8fce5a'], 5, 3, 1.4, 0.5); } o.x = c.x; o.z = c.z; o.mesh.rotation.order = 'YXZ'; o.mesh.rotation.set(o.t * 13, c.yaw, 0); for (const p of players.values()) if (isMine(p.id) && p.id !== o.by && Math.hypot(p.s.x - o.x, p.s.z - o.z) < 3.4 && Math.abs(p.s.y + 2 - o.y) < 4) S.flatten(p.s, 'aloo', o.by, (n, d) => fx(p, n, d), 3); for (const [n, c] of cars.entries()) if (!c.up && Math.hypot(c.x - o.x, c.z - o.z) < 4.5 && isMine(o.by)) send({ t: 'punt', by: o.by, i: n }); }
    if (o.k === 'dj') { const b = players.get(o.by)?.s; if (!b || o.t > 2.7) { removeThing(i); continue; } o.x = b.x; o.z = b.z; o.y = b.y + 3.1; o.mesh.rotation.y = b.yaw; o.mesh.scale.set(0.62 + Math.sin(o.t * 20) * 0.09, 0.62 - Math.sin(o.t * 20) * 0.09, 0.62); if (Math.floor(o.t / 0.32) !== Math.floor((o.t - dt) / 0.32)) FX.ring(b.x, b.y + 0.5, b.z, 26, pick(['#ff2f7d', '#2fc6f0', '#ffd21f', '#8a4be8']), 0.6); }
    if ((o.k === 'chappal' || o.k === 'shoe') && live.track) { const L = live.track, q = L.where(o.x, o.z, o.p, o.y); o.p += wrapS(q.s - o.p, L.len); const aim = g && Math.hypot(g.x - o.x, g.z - o.z) < (o.hits?.length ? 60 : 16) ? g : L.at(o.p + 11, clamp(q.o, -q.w + 2, q.w - 2)), e = wrapA(Math.atan2(aim.x - o.x, aim.z - o.z) - o.yaw); o.yaw += clamp(e, -5 * dt, 5 * dt); o.x += Math.sin(o.yaw) * 45 * dt; o.z += Math.cos(o.yaw) * 45 * dt; o.y += ((aim === g ? g.y : q.y) + 1.4 - o.y) * dt * 8; o.mesh.rotation.set(o.t * 19, o.yaw, 0); hitR = 2; if (Math.random() < dt * 30) spark.add(o.x, o.y, o.z, 1, o.k === 'shoe' ? '#ff3f56' : '#2f8cff', 1, 0, 1, 0.4); if (o.t > 4) { burst(o); removeThing(i); continue; } }
    else if (o.k === 'chappal' || o.k === 'shoe') { if (g) { const d = Math.atan2(g.x - o.x, g.z - o.z) - o.yaw; o.yaw += clamp(Math.atan2(Math.sin(d), Math.cos(d)), -2.8 * dt, 2.8 * dt); } o.x += Math.sin(o.yaw) * 40 * dt; o.z += Math.cos(o.yaw) * 40 * dt; if (g) o.y += (g.y + 1.4 - o.y) * dt * 5; o.mesh.rotation.set(o.t * 19, o.yaw, 0); hitR = 1.6; if (o.t > 1.5 || inside(o.x, o.z)) { burst(o); removeThing(i); continue; } }
    if (o.k === 'rocket') { if (Math.random() < dt * 50) spark.add(o.x, o.y, o.z, 2, ['#ffd21f', '#ff6a1f', '#fff'], 1, 0, 1.3, 0.5); if (!o.lock) { if (!g || o.t > 14) { removeThing(i); continue; } const dx = g.x - o.x, dz = g.z - o.z, d = Math.hypot(dx, dz); o.yaw = Math.atan2(dx, dz); const v = Math.min(44, 14 + o.t * 30); o.x += dx / d * Math.min(d, v * dt); o.z += dz / d * Math.min(d, v * dt); o.y += (g.y + Math.min(16, 3 + o.t * 14) - o.y) * dt * 4; o.mesh.rotation.set(0, o.yaw, 0); if (d < 13 && o.t > 0.6) { o.lock = { x: g.x + Math.sin(g.dir) * g.v * 0.6, y: g.floor ?? g.y, z: g.z + Math.cos(g.dir) * g.v * 0.6, sx: o.x, sy: o.y, sz: o.z, t: 0 }; } } else { const l = o.lock; l.t += dt / 0.62; const k = Math.min(1, l.t); o.x = l.sx + (l.x - l.sx) * k; o.z = l.sz + (l.z - l.sz) * k; o.y = l.sy + (l.y - l.sy) * k * k; o.mesh.rotation.set(0.9, o.yaw, 0); o.mesh.rotation.order = 'YXZ'; if (l.t >= 1) { boom(o, 4.2); removeThing(i); continue; } } }
    if (o.k === 'bomb') { o.mesh.scale.setScalar(1 + Math.sin(o.t * 22) * 0.12 + o.t * 0.2); if (Math.random() < dt * 40) spark.add(o.x + 0.2, o.y + 1.4, o.z, 1, '#ffd21f', 1, 2, 0.6, 0.3); if (o.t > 1.25) { boom(o, 5.6); removeThing(i); continue; } }
    if (o.k === 'kela') { hitR = o.t > 0.5 ? 1.15 : 0; if (o.t > 30) { removeThing(i); continue; } }
    o.mesh.position.set(o.x, o.y, o.z);
    const foot = o.k === 'chappal' || o.k === 'shoe'; if (hitR) for (const p of players.values()) if (isMine(p.id) && !o.hits?.includes(p.id) && (p.id !== o.by || o.k === 'kela' && o.t > 2 || o.k === 'nariyal' && o.n && o.t > 0.8) && p.s.mode !== S.DOWN && p.s.safe <= 0 && Math.hypot(p.s.x - o.x, p.s.z - o.z) < hitR && Math.abs(p.s.y + (foot ? 1.4 : 0) - o.y) < 2) { S.knock(p.s, o.k, o.by, (n, d) => fx(p, n, d), foot ? Math.sin(o.yaw) * 6 : (o.vx || 0) * 0.15, foot ? Math.cos(o.yaw) * 6 : (o.vz || 0) * 0.15, o.k === 'nariyal' ? 13 : undefined); send(o.k === 'shoe' ? { t: 'gone', id: o.id, who: p.id, tg: o.hits.length < 2 ? nextFor(p.s, [o.by, p.id, ...o.hits])?.id ?? null : null, x: r2(p.s.x), y: r2(p.s.y), z: r2(p.s.z), p: r2(p.s.p) } : { t: 'gone', id: o.id }); break; } }
}
const wrapS = (d, L) => d - Math.round(d / L) * L, HIT = { x: 0, y: 0, z: 0, p: 0, q: null };
// A coconut flies straight, hops along the ground and bounces off walls. Every phone works it out in the same small steps.
function coconut(o) {
  const L = live.track, h = 1 / 60; o.x += o.vx * h; o.z += o.vz * h; Object.assign(HIT, { x: o.x, y: o.y, z: o.z, p: o.p, q: null }); const n = collide(HIT, 0.6);
  if (n) { o.x = HIT.x; o.z = HIT.z; const d = o.vx * n.x + o.vz * n.z; if (d < 0) { o.vx -= 2 * d * n.x; o.vz -= 2 * d * n.z; o.n++; o.vy = 7; A.play('boing', far(o)); if (near(o)) { FX.ring(o.x, o.y + 0.6, o.z, 2.6, '#ffffff', 0.35, H, Math.atan2(n.x, n.z)); FX.word(pick(['BOING!', 'TOING!', 'TAPAK!']), o.x, o.y + 2.2, o.z, 2.3, undefined, 0.5); spark.add(o.x, o.y + 0.6, o.z, 5, ['#fff', '#8a5528'], 4, 3, 0.9, 0.35); } } }
  if (L) o.p += wrapS(HIT.q.s - o.p, L.len); const g = L ? L.high(HIT.q) : ground(o.x, o.z, o.y + 1); o.vy -= 34 * h; o.y += o.vy * h; if (o.y < g) { o.y = g; o.vy = 5.5; }
}
// Things that happen to a rider this device is in charge of
const JUMPS = ['UDDAAAN!', 'WHEEEE!', 'OYE HOYE!', 'HAWA HAWAI!', 'JAI HO!'], CONF = ['#ff2f7d', '#ffd21f', '#2fc6f0', '#35d07f', '#ff7a1a', '#ffffff'];
function fx(p, n, d) {
  const a = p.s, m = p.id === me, f = far(a), see = f < 90, w = (t, c, k = 3.4, h = 3.6) => f < (m ? 1 : 50) && FX.word(t, a.x, a.y + h, a.z, m ? k : k * 0.8, c, 0.85, a), dust = (c, k = 8) => see && spark.add(a.x, a.y + 0.2, a.z, k, c, 5, 3, 1.5, 0.5);
  if (n === 'down') { send({ t: 'down', by: p.id, who: p.id, why: d.why, kby: d.by ?? null }); if (m) { shake = 0.6; buzz(150); } }
  else if (n === 'flat') { send({ t: 'flat', by: p.id, who: p.id, why: d.why, kby: d.by ?? null }); if (m) { shake = 0.6; buzz(200); } }
  else if (n === 'punt') send({ t: 'punt', by: p.id, i: d.i });
  else if (n === 'block') { w('BACH GAYA!', 4); if (see) { spark.add(a.x, a.y + 1.6, a.z, 60, NOTES, 9, 9, 1.8, 1.4); FX.ring(a.x, a.y + 1, a.z, 6, '#ffd21f', 0.5); } if (m) { meme('block'); note(a.orbit ? 'A coconut took the hit!' : 'Your armour took the hit!'); power(); } else A.play('boing', f); }
  else if (n === 'freeze') { w('FREEZE!', 2, 4); A.play('shrink', f); if (see) spark.add(a.x, a.y + 1.5, a.z, 26, ['#c9f5ff', '#ffffff', '#8fdcff'], 5, 5, 1.4, 0.9); if (m) { buzz(120); meme('frozen'); } }
  else if (n === 'thaw') { A.play('pop', f); w('CHHOOT GAYA!', 4, 3); if (see) spark.add(a.x, a.y + 1.2, a.z, 30, ['#c9f5ff', '#ffffff', '#8fdcff'], 8, 6, 1.6, 0.8); }
  else if (n === 'poor') { w('PAISA KHATAM!', 0, 3); if (m) meme('poor'); } else if (n === 'wobble') { if (m) { shake = 0.25; buzz(60); note(`${nm(d.by)} hit you. One more and you’re off!`); } p.fig?.talk(pick(LINES.wobble)); }
  else if (n === 'jump') { if (d.big) { A.play('slideUp', f); A.play('cheer', f); w(pick(JUMPS), undefined, 5, 4.5); if (see) { FX.ring(a.x, a.y, a.z, 9, '#ffd21f', 0.6); FX.ring(a.x, a.y, a.z, 6, '#ff2f7d', 0.5); for (const k of [-1, 1]) spark.add(a.x + Math.cos(a.dir) * 7 * k, a.y + 2, a.z - Math.sin(a.dir) * 7 * k, 34, CONF, 9, 15, 1.6, 1.7, 13); } if (m) { shake = 0.2; buzz(60); hint('Tap Punch for tricks!'); meme('jump'); } } else if (d.kind) { A.play('slideUp', f); w('WHEEE!', undefined, 3.4); dust(CONF, 14); } else A.play('jump', f); }
  else if (n === 'trick') { A.play('trick', f); w(S.TRICKS[d.k], d.n + 1, 3.6, 4.4); if (see) { FX.ring(a.x, a.y + 1.2, a.z, 4.5, CONF[d.n], 0.4, H, a.yaw); spark.add(a.x, a.y + 1.5, a.z, 10, CONF, 5, 4, 1.2, 0.6); } if (m) buzz(30); }
  else if (n === 'land') { if (d.hard || d.big) { A.play('thud', f); A.play('bounce', f); if (see) { FX.ring(a.x, a.y + 0.15, a.z, d.big ? 8 : 5, '#ffffff', 0.45); spark.add(a.x, a.y, a.z, 22, ['#efe6ff', '#cfc6e8', '#ffffff'], 9, 3, 2.1, 0.6); } if (d.big && !d.tricks) w('DHAPP!', undefined, 3); if (m) { shake = d.big ? 0.4 : 0.2; buzz(50); } } if (d.tricks) { if (m && d.tricks > 1) meme('trick'); A.play('zoom', f); w(['', 'MAST!', 'JHAKAAS!', 'EKDUM JHAKAAS!'][d.tricks], 1, 4.4); if (see) spark.add(a.x, a.y + 1, a.z, 30, CONF, 8, 7, 1.6, 0.9); } }
  else if (n === 'hole') { A.play(d.wet ? 'splash' : 'thud', f); A.play('boing', f); w(d.wet ? 'CHHAPAAK!' : 'KHADDA!', d.wet ? 2 : 3, 3); if (see) spark.add(a.x, a.y + 0.2, a.z, 24, d.wet ? ['#4aa8d8', '#c9f0ff', '#fff'] : ['#565069', '#a9a4bd', '#ffd21f'], 5, 9, 1.6, 0.8, 15); if (m) { shake = 0.35; buzz(80); meme('hole'); } }
  else if (n === 'wall') { A.play('knock', f); if (d.hard) { A.play('boing', f); w('THUDD!', undefined, 2.8); } dust('#ffd21f'); if (m) { shake = d.hard ? 0.3 : 0.12; if (d.hard) meme('wall'); } }
  else if (n === 'scrape') { A.play('knock', f); A.play('honk', f); if (m) meme('traffic'); w('PEEP PEEP!', undefined, 2.4); } else if (n === 'moo') { A.play('moo', f); if (m) meme('cow'); w('MOOOO!', 3, 3); } else if (n === 'baraat') { A.play('dj', f); w('NAACHO!', 1, 4.4); if (m) { big('Dance with the baraat!'); meme('naacho'); } if (see) spark.add(a.x, a.y + 2, a.z, 30, CONF, 6, 8, 1.4, 1.1); }
  else if (n === 'pop') { A.play('pop', f); w('POP!', 1, 3); dust('#fff'); } else if (n === 'grow') { A.play('grow', f); }
  else if (n === 'mini') { A.play('zoom', f); w(['', 'ZOOM!', 'ZOOOM!', 'ZABARDAST!'][d.l], [0, 2, 0, 1][d.l], 2.4 + d.l * 0.7); if (see) { FX.ring(a.x, a.y + 0.9, a.z, 3 + d.l, ['', '#3fc8ff', '#ff9a1f', '#ff3fb4'][d.l], 0.4, H, a.yaw); spark.add(a.x, a.y + 0.4, a.z, 8 + d.l * 8, ['', '#3fc8ff', '#ff9a1f', '#ff3fb4'][d.l], 7, 4, 1.6, 0.6); } if (m) { shake = 0.15; buzz(40); if (d.l === 3) meme('boost'); } }
  else if (n === 'pad' || n === 'tow') { A.play('zoom', f); if (n === 'pad') { w('TURBO!', 3, 3.2); if (see) { FX.ring(a.x, a.y + 1, a.z, 5, '#ff2f7d', 0.4, H, a.yaw); FX.ring(a.x, a.y + 1, a.z, 3.4, '#ffe14d', 0.5, H, a.yaw); } if (m) { shake = 0.15; meme('boost'); } } if (m && n === 'tow') note('Slipstream!'); }
  else if (n === 'tier') { if (m) { A.play('box'); buzz(25); } if (see) spark.add(a.x, a.y + 0.3, a.z, 12, ['', '#3fc8ff', '#ff9a1f', '#ff3fb4'][d.l], 5, 5, 1.4, 0.5); } else if (n === 'drift') A.play('skid', f);
}
let hinted = store.get('tricks', 0); const hint = s => { if (hinted < 6) { hinted++; store.set('tricks', hinted); note(isTouch ? s : 'Press Space in the air for tricks'); } };
function punch(p) { const a = p.s; if (live.track && a.air && S.trick(a, (n, d) => fx(p, n, d))) return; if (a.cool > 0 || a.mode === S.DOWN || S.frozen(a) || T() < 0) return; const r = S.reach(a, other(p.id), a.jhadu > 0); a.punchN = (a.punchN + 1) % 1000; a.side = r ? r.side : p.id === me && Math.abs(a.steer) > 0.15 ? -Math.sign(a.steer) : -a.side; a.cool = r ? 0.5 : 0.65; A.play('punch', far(a)); if (r) { if (p.id === me) { shake = 0.12; buzz(35); } send({ t: 'hit', by: p.id, to: r.o.id, strong: a.jhadu > 0, side: r.side }); } }

// ---------- Controls ----------
const keys = new Set(); let steerPad = 0, brakePad = false, shake = 0, camYaw = 0, camBack = 7.6, camY = 0, rollT = 0, ready = false, lastCount = 9, stuckT = 0;
addEventListener('keydown', e => { if (/INPUT/.test(e.target.tagName) || phase !== 'play') return; const k = e.code; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(k)) e.preventDefault(); if (e.repeat) return; keys.add(k); if (k === 'Space') punch(players.get(me)); if (k.startsWith('Shift') && mine?.air && live.track) S.trick(mine, (n, d) => fx(players.get(me), n, d)); if (k === 'KeyE' || k === 'KeyQ' || k === 'Enter') usePower(players.get(me)); if (k === 'KeyH') send({ t: 'honk' }); if (k === 'KeyG') { autoGas = !autoGas; note(autoGas ? 'Auto speed on' : 'Auto speed off'); } A.unlock(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); steerPad = 0; brakePad = false; });
{ let id = null, x0 = 0; const pad = $('pad'), knob = $('bar').querySelector('i'), mv = e => { if (e.pointerId !== id) return; const d = e.clientX - x0; if (d > 62) x0 = e.clientX - 62; if (d < -62) x0 = e.clientX + 62; steerPad = clamp((e.clientX - x0) / 48, -1, 1); knob.style.transform = `translateX(${steerPad * 52}px)`; }, up = e => { if (e.pointerId === id) { id = null; steerPad = 0; knob.style.transform = ''; } };
  pad.addEventListener('pointerdown', e => { A.unlock(); if (id !== null) return; id = e.pointerId; const b = $('bar').getBoundingClientRect(), on = e.clientX < b.right + 10 && e.clientY > b.top - 20; x0 = on ? b.left + b.width / 2 : e.clientX; try { pad.setPointerCapture(id); } catch {} mv(e); }); pad.addEventListener('pointermove', mv); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, up);
  const tap = (el, f, g) => { el.addEventListener('pointerdown', e => { e.preventDefault(); A.unlock(); try { el.setPointerCapture(e.pointerId); } catch {} f(); }); if (g) for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, g); }; tap($('tPunch'), () => punch(players.get(me))); tap($('tPow'), () => usePower(players.get(me))); tap($('tDrift'), () => { brakePad = true; if (mine?.air && live.track) S.trick(mine, (n, d) => fx(players.get(me), n, d)); }, () => (brakePad = false)); document.addEventListener('contextmenu', e => { if (phase === 'play') e.preventDefault(); }); }
let driven = null; const input = () => { if (driven) return { steer: driven.steer, gas: driven.gas, brake: driven.brake }; const l = keys.has('KeyA') || keys.has('ArrowLeft'), r = keys.has('KeyD') || keys.has('ArrowRight'); return { steer: (r ? 1 : 0) - (l ? 1 : 0) || steerPad, gas: autoGas || keys.has('KeyW') || keys.has('ArrowUp') || keys.has('ShiftLeft') || keys.has('ShiftRight'), brake: brakePad || keys.has('KeyS') || keys.has('ArrowDown') || keys.has('ShiftLeft') || keys.has('ShiftRight') }; };
const buzz = ms => { try { navigator.vibrate?.(ms); } catch {} };
let voices = []; try { const f = () => (voices = speechSynthesis.getVoices().filter(v => /^(hi|en)[-_]IN/i.test(v.lang))); f(); speechSynthesis.onvoiceschanged = f; } catch {}
const NOTES = ['#5fd08a', '#2f9e5c', '#ffd21f', '#c9f5d6'];
function speak(t) { if (A.isMuted() || !voices.length) return; try { const u = new SpeechSynthesisUtterance(t); u.voice = voices.find(v => /^hi/i.test(v.lang)) || voices[0]; u.lang = u.voice.lang; u.rate = 1.25; u.pitch = 1.3; u.volume = 0.8; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} }
let capT; function caption(text, duration = 0) { const c = $('cap'); c.textContent = text; c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); clearTimeout(capT); capT = setTimeout(() => (c.textContent = ''), Math.max(2300, duration * 1000)); }
// Each rider hears their own events. Keep nearby riders' speech bubbles and effects.
const said = new Map();
let quiet = 0, level = 0;
let packOn = store.get('reactions', true);
let packVolume = store.get('reactionVolume', 0.85);
function meme(k, p = players.get(me), voice = '') {
  const M = MEMES[k];
  if (!M || !p || phase !== 'play') return;
  const own = p.id === me, [, priority, sound, lines] = M;
  const custom = clips[k], n = now();
  const rank = k === 'win' || k === 'last' ? 5 : k === 'ko' || k === 'shoehit' ? 3 : priority;
  if (sound && (!own || !custom)) A.play(sound, own ? 0 : far(p.s));
  if (!own) {
    if (far(p.s) < 45) p.fig?.talk(pick(lines));
    return;
  }
  // Leave space after each joke. Results always beat incidental effects.
  const repeat = rank >= 3 ? 2 : rank < 2 ? 8 : 4;
  if (n - (said.get(k) ?? -99) < repeat || (n < quiet && rank <= level)) return;
  const builtIn = !custom && packOn && nextReaction(k);
  const current = custom || builtIn;
  said.set(k, n);
  level = rank;
  quiet = n + (current ? Math.max(1.65, current.buf.duration + 0.65) : rank > 1 ? 2.1 : 1.6);
  caption(builtIn ? builtIn.name : pick(lines), current?.buf.duration);
  if (current) A.clip(current.buf, custom ? custom.vol : packVolume);
  else if (voice) { A.hush(); speak(voice); }
}


// ---------- Every frame ----------
const goalPoint = () => !G || G.st === 'none' ? PLACES[G?.pick || 0] : G.st === 'road' ? { x: G.x, z: G.z } : G.by === me && G.mode === 'deliver' ? PLACES[G.drop] : players.get(G.by)?.s || G;
function rescue(p) { if (live.track) { const a = p.s, q = live.track.at(a.p); Object.assign(a, { x: q.x, z: q.z, yaw: q.yaw, dir: q.yaw, y: q.y, q: null, ramp: null, v: 4, vy: 0, air: false, safe: 1.5 }); return; } const a = p.s, g = goalPoint(), r = routeFor({ x: a.okX, y: 0, z: a.okZ, yaw: a.yaw }, g.x, g.z), b = r[1] || r[0], c = r[2] || b; const bx = inside(b[0], b[1], 0.7) ? a.okX : b[0], bz = inside(b[0], b[1], 0.7) ? a.okZ : b[1]; Object.assign(a, { x: bx, z: bz, y: 0, v: 0, vy: 0, air: false, safe: 1.5 }); if (c !== b) a.yaw = a.dir = Math.atan2(c[0] - bx, c[1] - bz); }
function botGoal(id) { if (G.st === 'none') return PLACES[G.pick]; if (G.st === 'road') return G; if (G.by === id) { if (G.mode === 'deliver') return PLACES[G.drop]; const b = bots.get(id); if (!b.run || Math.hypot(b.run.x - players.get(id).s.x, b.run.z - players.get(id).s.z) < 12) b.run = pick(PLACES); return b.run; } const s = players.get(G.by)?.s; return s ? { x: s.x, z: s.z, foe: s } : G; }
function step(dt) {
  const t = T(); moveCars(t); if (phase !== 'play') return; for (const p of players.values()) { p.s.carry = G.st === 'held' && G.by === p.id; if (live.track) track(p); if (!isMine(p.id)) drift(p, dt); }
  if (t >= 0) { const wet = W.wet(); const run = (p, inp) => { const a = p.s; if (live.track) { inp.k = (inp.ai && !inp.pilot ? bots.get(p.id)?.k || 1 : 1) * rubber(p); if (a.vip > 0 || finOf(p)) { const b = p.pilot ||= { k: 1, lane: 0, skill: 0 }; const g = S.think(b, a, { race: live.track }, [], dt, t); g.k = inp.k * (finOf(p) ? 0.75 : 1); g.brake = false; b.rescue = false; inp = g; }
        for (const o of players.values()) if (o !== p && o.s.vip && a.vip <= 0 && Math.hypot(o.s.x - a.x, o.s.z - a.z) < 1.9 && Math.abs(o.s.y - a.y) < 2) S.knock(a, 'vip', o.id, (n, d) => fx(p, n, d), Math.sin(o.s.yaw + 0.8) * 9, Math.cos(o.s.yaw + 0.8) * 9);
        for (const o of players.values()) if (o !== p && o.s.mode !== S.DOWN && Math.abs(o.s.y - a.y) < 2.5) { const d = Math.hypot(o.s.x - a.x, o.s.z - a.z); if (o.s.giant > 0 && !(a.giant > 0) && d < 2.9) S.flatten(a, 'giant', o.id, (n, d) => fx(p, n, d)); else if (a.tiny > 0 && !(o.s.tiny > 0) && d < 1.9) S.flatten(a, 'squash', o.id, (n, d) => fx(p, n, d), 2); }
        const f = a.v > 14 && a.boost <= 0 && S.ahead(a, other(p.id), 13, 0.965); a.tow = f && f.s.v > 12 ? a.tow + dt : Math.min(a.tow, 0) + (a.tow < 0 ? dt : 0); if (a.tow > 0.9) { a.tow = -1.5; a.boost = 0.9; a.bk = 0; fx(p, 'tow'); } }
      S.step(a, inp, dt, t, wet, (n, d) => fx(p, n, d)); for (const o of players.values()) if (o !== p) S.shove(a, o.s);
      if (!a.held && a.mode === S.RIDE && a.vip <= 0) for (const b of boxes) if (boxOn(b) && Math.abs(b.x - a.x) < 1.7 && Math.abs(b.z - a.z) < 1.7 && Math.abs(b.y - a.y) < 2.4 && t - taken[b.i] > (live.track ? 4 : 7)) { a.held = live.track ? S.racePower(howFarBack(p)) : S.pickPower(a.carry); a.roll = 0.9; send({ t: 'box', by: p.id, i: b.i }); if (p.id === me) { A.play('box'); rollT = 0; power(); } break; } if (a.held === 'paisa' && a.roll <= 0) usePower(p); if (a.giant > 0) p.huge = true; else if (p.huge) { p.huge = false; if (p.id === me) meme('gheeout'); } const n = W.smash(a); if (n) A.play('knock', far(a)); };
    const p = players.get(me), inp = input(); run(p, inp); if (inp.gas && !inp.brake && Math.abs(mine.v) < 1.2 && mine.mode === S.RIDE) { if ((stuckT += dt) > 2.2) { stuckT = 0; rescue(p); } } else stuckT = 0;
    for (const [id, b] of bots) { const o = players.get(id); if (!o) continue; const i = S.think(b, o.s, live.track ? { race: live.track } : botGoal(id), other(id), dt, t); if (i.trick) S.trick(o.s, (n, d) => fx(o, n, d)); if (i.punch) punch(o); if (i.use) usePower(o); if (b.rescue) { b.rescue = false; rescue(o); } run(o, i); }
    things(dt); }
  hostTick(dt);
}
// How far round the circuit someone has ridden, in metres since the start line
function track(p) { const t = live.track, a = p.s, w = t.where(a.x, a.z, a.p, a.y); let d = w.s - ((a.p % t.len) + t.len) % t.len; d -= Math.round(d / t.len) * t.len; if (w.d < 40) a.p += d; if (isMine(p.id)) { p.lost = w.d > 20 && a.mode === S.RIDE ? (p.lost || 0) + 1 : 0; if (p.lost > 120) { p.lost = 0; rescue(p); if (p.id === me) big('Back on the circuit'); } }
  const lap = Math.floor(a.p / t.len); if (p.id === me && lap > passed) { passed = lap; if (lap < G.n) { big(lap === G.n - 1 ? 'Last lap!' : `Parcel ${lap} delivered`); A.play('coin'); A.play('bell'); note(pick(HAPPY)); } spark.add(a.x, a.y + 3, a.z, 24, ['#ff2f7d', '#e0a050', '#ffd21f'], 5, 6, 1.2, 1); } }
const nth = n => n + (['th', 'st', 'nd', 'rd'][n] || 'th');
const v3 = new THREE.Vector3(), look = new THREE.Vector3(), pos = new THREE.Vector3(); let guideT = 0, hudT = 0, path = null;
function render(dt) {
  const t = T(); spark.update(dt); FX.update(dt, cam.position); if (phase === 'play' && mine) {
    for (const p of players.values()) { p.fig?.update(p.s, dt, t + 100); if (p.fig && p.id !== me) { p.fig.tag.visible = cam.position.distanceToSquared(p.fig.root.position) > 90; if (p.fig.say) p.fig.say.visible = p.fig.tag.visible; } const s = p.s; if (s.mode !== S.DOWN && s.drifting) { const l = S.tier(s.drift); if (Math.random() < dt * (34 + l * 26)) spark.add(s.x - Math.sin(s.yaw) * 0.9, s.y + 0.15, s.z - Math.cos(s.yaw) * 0.9, 1 + l, ['#ffffff', '#3fc8ff', '#ff9a1f', '#ff3fb4'][l], 2.5 + l * 1.5, 2 + l * 1.6, 1.1 + l * 0.3, 0.45, 6); } if (s.rich > 0 && s.v > 4 && Math.random() < dt * 22) spark.add(s.x - Math.sin(s.yaw) * 1.3, s.y + 1.5, s.z - Math.cos(s.yaw) * 1.3, 1, NOTES, 2.5, 4, 0.8, 1.2, 5); if (s.boost > 0 && Math.random() < dt * 40) spark.add(s.x - Math.sin(s.yaw) * 1.6, s.y + 0.5, s.z - Math.cos(s.yaw) * 1.6, 1, FLAME[s.bk] || FLAME[0], 2, 2.5, 1.7, 0.45); if (s.giant > 0 && s.v > 6 && !s.air && Math.random() < dt * 9) { FX.ring(s.x, s.y + 0.1, s.z, 4, '#ffd21f', 0.35); if (far(s) < 25) shake = Math.max(shake, 0.12); } }
    // Chase camera
    const a = mine, lag = 1 - Math.exp(-(a.mode === S.DOWN ? 1 : 5.5) * dt); camYaw += Math.atan2(Math.sin(a.yaw - camYaw), Math.cos(a.yaw - camYaw)) * (ready ? lag : 1); const high = live.track && a.air ? clamp((a.y - a.floor) / 7, 0, 1) : 0, want = 7.4 + (a.boost > 0 ? 1.6 : 0) + high * 1.6 + (a.giant > 0 ? 4 : 0) - (a.tiny > 0 ? 1.8 : 0); let d = want; if (a.y < 3 && !live.track) for (let k = 1; k <= want; k += 0.6) if (inside(a.x - Math.sin(camYaw) * k, a.z - Math.cos(camYaw) * k, 1.35) && k > 1.5) { d = Math.max(2.6, k - 0.6); break; } camBack += (d - camBack) * (1 - Math.exp(-(d < camBack ? 14 : 3) * dt));
    camY += (a.y - camY) * (ready ? 1 - Math.exp(-(a.air ? 9 : 16) * dt) : 1); const y = 2.6 + (a.giant > 0 ? 1.6 : 0) - high * 1.7 + camBack * 0.2 + (7.4 - Math.min(7.4, camBack)) * 0.5; v3.set(a.x - Math.sin(camYaw) * camBack, camY + y, a.z - Math.cos(camYaw) * camBack); if (live.track) { const q = live.track.where(v3.x, v3.z, a.p, a.y); if (!a.air) v3.y = Math.max(v3.y, Math.min(q.y, a.y + 3) + 2.2); } pos.lerp(v3, ready ? 1 : 1); pos.x = v3.x; pos.z = v3.z; look.set(a.x + Math.sin(camYaw) * 6, camY + 1.75 + high * 0.6, a.z + Math.cos(camYaw) * 6); cam.position.copy(pos); shake = Math.max(0, shake - dt); if (shake > 0) { cam.position.x += (Math.random() - 0.5) * shake * 1.6; cam.position.y += (Math.random() - 0.5) * shake * 1.6; } cam.lookAt(look); ready = true;
    const f = fovBase + clamp((a.v - 12) * 0.5, 0, 5) + (a.boost > 0 ? a.bk === 3 || a.bk === 6 ? 17 : 12 : 0) + high * 4; if (Math.abs(f - cam.fov) > 0.05) { cam.fov += (f - cam.fov) * (1 - Math.exp(-5 * dt)); cam.updateProjectionMatrix(); }
    if ((guideT -= dt) <= 0) { guideT = 0.3; const g = goalPoint(); if (live.track) path = null; else path = G.st === 'held' && G.by === me && G.mode === 'keep' ? null : routeFor(a, g.x, g.z); guideLine.set(path, goalCol(), (x, z) => ground(x, z, live.track ? 9 : a.y)); drawMini(); } guideLine.tick(t); marks(t);
    if ((hudT -= dt) <= 0) { hudT = 0.12; hud(t); } $('splat').style.opacity = Math.min(1, a.colour) * 0.93; $('lines').style.opacity = a.boost > 0 ? 1 : 0; A.engine(a.mode === S.DOWN ? 0 : a.v, true); A.beat(t > 0, a.carry); if (a.roll > 0) { rollT = 1; if (Math.floor(t * 14) !== Math.floor((t - dt) * 14)) { power(); A.play('tick'); } } else if (rollT) { rollT = 0; A.play('coin'); power(1); if (a.held === 'shoe') meme('shoe'); } $('tPunch').textContent = live.track && a.air && a.mode !== S.DOWN && a.y - a.floor > 0.8 ? 'Trick!' : 'Punch'; for (const c of W.slams()) if (c.slam && !c.was && Math.hypot(c.x - a.x, c.z - a.z) < 70) { A.play('boom', far(c)); FX.ring(c.x, c.y + 0.2, c.z, 9, '#ffffff', 0.5); FX.word('SATAAK!', c.x, c.y + 5, c.z, 4.5); if (far(c) < 30) shake = 0.4; c.was = true; } else if (!c.slam) c.was = false;
    const RX = railX() ?? 1e4, tr = train(t); if (tr.on && Math.abs(a.x - RX) < 60 && Math.abs(tr.z - a.z) < 120 && Math.floor(t * 0.7) !== Math.floor((t - dt) * 0.7)) A.play('bell', Math.abs(a.x - RX) * 0.6); if (tr.on && Math.abs(a.x - RX) < 70 && Math.abs(tr.z - a.z) < 70 && (tr.z - a.z) * tr.d < 0 && Math.floor(t / 4) !== lastHorn) { lastHorn = Math.floor(t / 4); A.play('horn', Math.abs(a.x - RX)); }
    if (t < 0) { const c = Math.ceil(-t); if (c !== lastCount && c < 4) { lastCount = c; big(String(c), 0.8); A.play('beep'); } } else if (lastCount) { lastCount = 0; big('Go!', 0.8); A.play('go'); meme('go'); } if (live.track && t > 0 && (hornT -= dt) <= 0) { hornT = 0.3; const c = cars.find(c => !c.up && Math.hypot(c.x - a.x, c.z - a.z) < 8 && Math.abs(c.y - a.y) < 3); if (c) { hornT = 2.2 + Math.random() * 3; A.play(c.kind === 'bus' || c.kind === 'truck' || c.kind === 'doubledecker' ? 'honk' : 'beep2', far(c)); } }
  } else menuView(dt);
  W.updateWorld(cam, phase === 'play' && mine ? mine : view, t, dt, i => !boxOn(boxes[i]) || t - taken[i] < (live.track ? 4 : 7) && phase === 'play', phase === 'play' ? [...players.values()].map(p => p.s) : [], p => { const d = far(p); if (d < 60) { A.play('slideUp', d + 8); if (d < 34) FX.word(pick(['AAAA!', 'BHAAGO!', 'ARRE!', 'MUMMY!']), p.x, p.y + 3.4, p.z, 2.6); } }); post.blur += ((phase === 'play' && mine?.boost > 0 ? 1 : 0) - post.blur) * (1 - Math.exp(-7 * dt)); post.render(scene, cam);
}
let lastHorn = 0, hornT = 0; const MX = -252, MZ = 150, view = { x: MX, y: 0, z: MZ };
function menuView(dt) {
  for (const o of [parcel, beam, dropBeam, customer, marker, guideLine.mesh]) o.visible = false; if (live.track) { if (menuRider) menuRider.root.visible = false; const L = live.track, s = now() * 11, a = L.at(s), b = L.at(s + 24), k = Math.min(1, dt * 1.5 || 1); if (view.t !== L) Object.assign(view, { t: L, x: a.x, y: a.y, z: a.z, bx: b.x, by: b.y, bz: b.z }); view.x += (a.x - view.x) * k; view.y += (a.y - view.y) * k; view.z += (a.z - view.z) * k; view.bx += (b.x - view.bx) * k; view.by += (b.y - view.by) * k; view.bz += (b.z - view.bz) * k; cam.fov = 62; cam.updateProjectionMatrix(); cam.position.set(view.x, view.y + 7.5, view.z); cam.lookAt(view.bx, view.by + 2, view.bz); return; } Object.assign(view, { t: null, x: MX, y: 0, z: MZ }); if (menuRider) menuRider.root.visible = true; if (!menuRider) { menuRider = new Rider('', look0, hat0, true, brand0); scene.add(menuRider.root); } const s = MS; s.x = MX; s.z = MZ; s.yaw = 0.35 + Math.sin(now() * 0.5) * 0.12; menuRider.update(s, dt, now()); const w = innerWidth, h = innerHeight; cam.fov = 42; cam.updateProjectionMatrix(); const card = w < h ? 0 : $('menu').firstElementChild.getBoundingClientRect().right / w, D = w < h ? 11 : 7.6, o = card * Math.tan(cam.fov * Math.PI / 360) * w / h * D; cam.position.set(MX - o, 2.3, MZ + D); cam.lookAt(MX - o, w < h ? -0.4 : 1.75, MZ); // the rider stands in the space beside the card
}
const MS = S.makeActor(MX, MZ, 0); MS.safe = 0;
const goalCol = () => live.track ? '#ffd02e' : G.st === 'held' ? (G.by === me ? '#35e07f' : '#ff4438') : '#ffd02e';
function marks(t) {
  if (live.track) { for (const o of [parcel, beam, dropBeam, customer]) o.visible = false; const l = racers()[0]; marker.visible = l && l.id !== me; if (marker.visible) { marker.position.set(l.s.x, l.s.y + 6.6 + Math.sin(t * 6) * 0.3, l.s.z); marker.scale.setScalar(clamp(far(l.s) / 22, 1, 4)); marker.rotation.y = t * 2; } marker.material.color.set('#ffd02e'); return; } marker.material.color.set('#ff4438');
  const road = G.st === 'road', g = goalPoint(); parcel.visible = road; if (road) { parcel.position.set(G.x, ground(G.x, G.z) + 1.2 + Math.sin(t * 3) * 0.15, G.z); parcel.rotation.y = t * 1.6; } beam.visible = road; if (road) beam.position.set(G.x, 0, G.z);
  const dr = G.mode === 'deliver' && G.st === 'held', d = PLACES[G.drop]; dropBeam.visible = customer.visible = dr; if (dr) { dropBeam.position.set(d.x, 0, d.z); dropBeam.material.opacity = 0.3 + Math.sin(t * 5) * 0.08; customer.position.set(d.x, Math.abs(Math.sin(t * 6)) * 0.35, d.z); customer.rotation.y = Math.atan2(mine.x - d.x, mine.z - d.z) - H; }
  const h = G.st === 'held' && G.by !== me && players.get(G.by)?.s; marker.visible = !!h; if (h) { marker.position.set(h.x, h.y + 6 + Math.sin(t * 6) * 0.3, h.z); const k = clamp(far(h) / 22, 1, 5); marker.scale.setScalar(k); marker.rotation.y = t * 2; }
}

// ---------- Words on screen ----------
let bigT, dist = 0, wasRank = 9; function big(s, l = 1.5) { $('mid').textContent = s; clearTimeout(bigT); bigT = setTimeout(() => ($('mid').textContent = ''), l * 1000); }
function note(s) { const d = document.createElement('div'); d.textContent = s; $('note').append(d); while ($('note').children.length > 2) $('note').firstChild.remove(); setTimeout(() => d.remove(), 3200); }
function hud(t) {
  $('pos').hidden = !live.track; if (live.track) { const L = racers(), r = L.findIndex(p => p.id === me), tr = live.track, lap = clamp(Math.floor(mine.p / tr.len) + 1, 1, G.n), up = L[r - 1], dn = L[r + 1], w = nth(r + 1); if (r < wasRank && wasRank < 9 && t > 5 && !finOf(L[r])) meme('pass'); wasRank = r; const gap = (a, b) => Math.max(1, Math.round(a.s.p - b.s.p)); $('pos').firstElementChild.textContent = w.slice(0, -2); $('pos').lastElementChild.textContent = w.slice(-2); $('goal').style.setProperty('--g', '#ffd02e');
    const fin = finOf(players.get(me)), x = fin ? `Finished in ${clockOf(fin)}` : `Lap ${lap} of ${G.n}`, y = fin ? 'Waiting for the others' : up && !finOf(up) ? `${up.name} is ${gap(up, L[r])} m ahead` : dn ? `${dn.name} is ${gap(L[r], dn)} m behind` : tr.name; $('goal').firstElementChild.textContent = x; $('goal').lastElementChild.textContent = y; $('speed').firstElementChild.textContent = Math.round(Math.abs(mine.v) * 3.1); $('clock').textContent = G.end && !fin ? `Ends in ${Math.max(0, Math.ceil(G.end - t))}` : clockOf(Math.max(0, fin || t));
    const q = tr.at(mine.p), back = Math.cos(mine.yaw - q.yaw) < -0.35 && mine.mode === S.RIDE && t > 1; wrongT = back ? wrongT + 1 : 0; if (wrongT > 8) { big('Wrong way!', 0.6); } board(); return; }
  const g = goalPoint(), b = $('goal').firstElementChild, s = $('goal').lastElementChild; dist = path ? lengthOf(path) : Math.hypot(g.x - mine.x, g.z - mine.z); const m = ` · ${Math.round(dist / 5) * 5} m`; $('goal').style.setProperty('--g', goalCol());
  const [x, y] = G.st === 'none' ? ['Next parcel coming up', 'Grab a power on the way'] : G.st === 'road' ? [(G.fresh ? `Pick up: ${PLACES[G.pick].name}` : 'Parcel is on the road!') + m, `Inside: ${G.note}`] : G.by === me ? (G.mode === 'deliver' ? [`Deliver: ${PLACES[G.drop].name}` + m, 'Everyone’s after you. Don’t fall.'] : ['Keep the parcel!', 'Everyone’s after you. Don’t fall.']) : [`Stop ${nameOf(G.by)}!` + m, G.mode === 'deliver' ? `Heading for ${PLACES[G.drop].name}` : 'Two punches knock a rider off']; if (b.textContent !== x) b.textContent = x; if (s.textContent !== y) s.textContent = y;
  $('speed').firstElementChild.textContent = Math.round(Math.abs(mine.v) * 3.1); const left = Math.max(0, G.mode === 'keep' ? G.n * 60 - Math.max(0, t) : t); $('clock').textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` + (G.mode === 'deliver' ? `  Parcel ${Math.max(1, G.num)}/${G.n}` : ''); if (host()) board();
}
let boardS = ''; function board() { if (!G || phase !== 'play') return; const L = live.track ? racers().map(p => ({ ...info(p), ...G.sc[p.id] })) : rank(G), s = JSON.stringify([L.map(p => [p.id, p.d, Math.floor(p.h), p.fin]), G.by]); if (s === boardS) return; boardS = s; $('board').replaceChildren(...L.map((p, z) => { const li = document.createElement('li'), i = document.createElement('i'), n = document.createElement('span'), b = document.createElement('b'); i.style.background = COL[p.look]; n.textContent = p.id === me ? 'You' : p.name; b.textContent = live.track ? z + 1 : G.mode === 'deliver' ? p.d : Math.floor(p.h) + 's'; if (live.track ? p.id === me : G.by === p.id) li.className = 'has'; li.append(i, n, b); return li; })); }
const ICON = { shoe: '👟', paisa: '💸', vada: '🌶️', nariyal: '🥥', nariyal3: '🥥', chappal: '🩴', rocket: '🚀', bomb: '💣', kela: '🍌', gulaal: '🎨', challan: '👮', jhadu: '🧹', vip: '🚨', bhutni: '👻', aloo: '🥔', dj: '🔊', nazar: '🧿', ghee: '🍯' }, IK = Object.keys(ICON);
function power(tell) { const spin = mine?.roll > 0, k = spin ? pick(IK) : mine?.held, P = k && S.POWERS[k], n = k === 'nariyal3' ? mine?.orbit || 3 : 1, el = $('tPow'); el.firstElementChild.textContent = P ? ICON[k] : ''; el.lastElementChild.textContent = P ? spin ? '' : n > 1 ? `${n} nariyals` : P.name : 'Power'; el.className = P ? spin ? 'spin' : '' : 'none'; $('pw').hidden = !P || isTouch; if (P && !isTouch) { $('pw').firstElementChild.textContent = `${ICON[k]} ${spin ? '…' : P.name}`; $('pw').lastElementChild.textContent = spin ? '' : `${P.say}. Press E.`; } if (P && tell && isTouch) note(`${P.name}: ${P.say.toLowerCase()}`); }
// Small map
const mini = $('mini'), MW = 224, MK = MW / (B0.x1 - B0.x0), MH = Math.round((B0.z1 - B0.z0) * MK); mini.width = MW; mini.height = MH; const mapPic = document.createElement('canvas'); mapPic.width = MW; mapPic.height = MH; const mx = x => (x - B0.x0) * MK, mz = z => (z - B0.z0) * MK;
{ const g = mapPic.getContext('2d'); g.fillStyle = '#6d6884'; g.fillRect(0, 0, MW, MH); for (const b of blocks) { g.fillStyle = b.style === 'maidan' ? '#7fd64f' : { deco: '#ffd9a0', house: '#c8f0a8', fort: '#f0c98a', chawl: '#ffb39a', flats: '#bcd6ff', hotel: '#ffc0cf' }[b.style]; for (const p of b.parts.length ? b.parts : [b]) g.fillRect(mx(p.x0), mz(p.z0), (p.x1 - p.x0) * MK, (p.z1 - p.z0) * MK); } g.fillStyle = '#3d3752'; g.fillRect(mx(RAIL) - 1.5, 0, 3, MH); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(mx(FLY.x - FLY.w), mz(FLY.z0), FLY.w * 2 * MK, (FLY.z1 - FLY.z0) * MK); g.fillStyle = '#2fa8d8'; g.fillRect(0, 0, 3, MH); }
const tmap = {}; // the circuits have a map of their own, scaled to fit
function trackMap(t) { return tmap[t.n] ||= (() => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < t.N; i++) { x0 = Math.min(x0, t.X[i]); x1 = Math.max(x1, t.X[i]); z0 = Math.min(z0, t.Z[i]); z1 = Math.max(z1, t.Z[i]); } const S = 230, k = (S - 36) / Math.max(x1 - x0, z1 - z0), c = document.createElement('canvas'); c.width = c.height = S; const mx = x => S / 2 + (x - (x0 + x1) / 2) * k, mz = z => S / 2 + (z - (z0 + z1) / 2) * k, g = c.getContext('2d'); g.lineJoin = 'round'; for (const [w, col] of [[19, 'rgba(12,6,38,.55)'], [11, '#ffffff']]) { g.beginPath(); for (let i = 0; i <= t.N; i++) g.lineTo(mx(t.X[i % t.N]), mz(t.Z[i % t.N])); g.lineWidth = w; g.strokeStyle = col; g.stroke(); } const dot = (s, col, r) => { const q = t.at(s); g.beginPath(); g.arc(mx(q.x), mz(q.z), r, 0, 7); g.fillStyle = col; g.fill(); }; for (const r of t.ramps) dot(r.s1, '#ff7a1a', 6); for (const j of t.jcbs) dot(j.s, '#ffc21a', 5); dot(0, '#e8262e', 8); return { c, mx, mz, S }; })(); }
function drawMini() { const g = mini.getContext('2d'); if (live.track) { const m = trackMap(live.track); if (mini.height !== m.S || mini.width !== m.S) { mini.width = mini.height = m.S; mini.className = 'race'; } g.clearRect(0, 0, m.S, m.S); g.drawImage(m.c, 0, 0); for (const p of [...players.values()].sort((a, b) => (a.id === me) - (b.id === me))) { g.beginPath(); g.arc(m.mx(p.s.x), m.mz(p.s.z), p.id === me ? 12 : 9, 0, 7); g.fillStyle = COL[p.look]; g.fill(); g.lineWidth = p.id === me ? 6 : 4; g.strokeStyle = p.id === me ? '#fff' : '#1d1630'; g.stroke(); } return; } if (mini.height !== MH || mini.width !== MW) { mini.width = MW; mini.height = MH; mini.className = ''; } g.drawImage(mapPic, 0, 0); const dot = (x, z, r, c, w = '#1d1630') => { g.beginPath(); g.arc(mx(x), mz(z), r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 2.5; g.strokeStyle = w; g.stroke(); }; if (path) { g.beginPath(); for (const [x, z] of path) g.lineTo(mx(x), mz(z)); g.lineWidth = 6; g.strokeStyle = '#1d1630'; g.lineJoin = 'round'; g.stroke(); g.lineWidth = 3.4; g.strokeStyle = goalCol(); g.stroke(); }
  for (const p of players.values()) if (p.id !== me) dot(p.s.x, p.s.z, 5, COL[p.look]); if (G.mode === 'deliver' && G.st === 'held') dot(PLACES[G.drop].x, PLACES[G.drop].z, 7, '#35e07f'); if (G.st === 'road') dot(G.x, G.z, 7, '#ffd02e'); if (G.st === 'held' && G.by !== me) dot(G.x, G.z, 7, '#ff4438');
  g.save(); g.translate(mx(mine.x), mz(mine.z)); g.rotate(Math.PI - mine.yaw); g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#1d1630'; g.stroke(); g.restore(); }

// ---------- Screens ----------
const show = id => { for (const n of ['menu', 'lobby', 'results', 'sounds']) $(n).hidden = n !== id; }, fail = m => { $('err').textContent = m; $('err').hidden = false; busy(); show('menu'); };
const busy = b => { for (const i of ['create', 'join', 'solo']) $(i).disabled = !!b; $('create').textContent = b === 'create' ? 'Opening…' : 'Create a room'; $('join').textContent = b === 'join' ? 'Joining…' : 'Join room'; };
const chips = (id, L, cur, fn, off) => $(id).replaceChildren(...L.map(([v, n]) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', v === cur); b.disabled = !!off; b.onclick = () => fn(v); return b; }));
function drawMenu() {
  const re = () => { store.set('look', look0); store.set('hat', hat0); store.set('brand', brand0); menuRider?.dispose(); menuRider = null; drawMenu(); };
  chips('brands', BRANDS.map((b, i) => [i, b.name]), brand0, v => { brand0 = v; re(); }); chips('hats', HATS.map((h, i) => [i, h]), hat0, v => { hat0 = v; re(); });
  $('looks').replaceChildren(...LOOKS.map((l, i) => { const b = document.createElement('button'); b.style.background = `linear-gradient(135deg,${l.shirt} 52%,${l.shorts} 52%)`; b.setAttribute('aria-label', l.name); b.setAttribute('aria-pressed', i === look0); b.onclick = () => { look0 = i; re(); }; return b; }));
}
function drawLobby() {
  const h = host(), ch = o => { Object.assign(set, o); store.set('set', set); net?.all({ t: 'set', set }); drawLobby(); stage(); }; $('lobbyT').textContent = solo ? 'Play against AI' : h ? 'Your room is open' : 'You’re in the room'; $('plate').hidden = $('copy').hidden = solo; $('plate').textContent = net?.code || ''; $('start').hidden = !h; $('wait').hidden = h;
  chips('sMode', [['race', 'Lap race'], ['deliver', 'One parcel'], ['keep', 'Keep it']], set.mode, v => ch({ mode: v, n: 3 }), !h); $('trBox').hidden = set.mode !== 'race'; chips('sTrack', tracks.map(t => [t.n, t.name]), set.track, v => ch({ track: v }), !h); $('modeT').textContent = set.mode === 'race' ? 'First to finish every lap wins. ' + tracks[set.track].say + '.' : set.mode === 'deliver' ? 'Take each parcel to its customer. Most deliveries wins.' : 'No customer. Hold the parcel longer than anyone else.'; $('lenT').textContent = set.mode === 'race' ? 'Laps' : set.mode === 'deliver' ? 'Parcels' : 'Minutes';
  chips('sJam', [[0, 'None'], [0.65, 'Normal'], [1, 'Full jam']], set.jam, v => ch({ jam: v }), !h); chips('sLen', (set.mode === 'race' ? [1, 2, 3, 5] : set.mode === 'deliver' ? [1, 3, 5] : [3, 5, 7]).map(n => [n, String(n)]), set.n, v => ch({ n: v }), !h); chips('sMood', Object.entries(W.MOODS).map(([k, m]) => [k, m.name]), set.mood, v => ch({ mood: v }), !h); chips('sAi', [0, 1, 2, 3, 4, 5].map(n => [n, n ? String(n) : 'None']), set.ai, v => ch({ ai: v }), !h);
  $('roster').replaceChildren(...[...players.values()].filter(p => !isBot(p.id)).map(p => { const li = document.createElement('li'), i = document.createElement('i'), s = document.createElement('span'); i.style.background = COL[p.look]; s.textContent = p.name + (p.id === me ? ' (you)' : '') + ' · ' + BRANDS[p.brand].name; li.append(i, s); return li; }));
  const K = isTouch ? [['Left thumb', 'Slide to steer. You speed up by yourself.'], ['Punch', 'Hits the nearest rider. Two hits knock them off.'], ['Drift', 'Hold while turning. Sparks go blue, orange, pink: let go for a turbo.'], ['In the air', 'Tap Punch for tricks. Land them for a turbo.'], ['? boxes', 'Give you a power']] : [['W S A D', 'Ride and steer, or arrow keys'], ['Space', 'Punch. Two hits knock a rider off.'], ['Shift', 'Hold while turning to drift. Sparks go blue, orange, pink: let go for a turbo'], ['In the air', 'Space does tricks. Land them for a turbo.'], ['E', 'Use the power from a ? box'], ['H / G', 'Horn / auto speed']];
  $('how').replaceChildren(...K.flatMap(([a, b]) => { const x = document.createElement('b'), y = document.createElement('span'); x.textContent = a; y.textContent = b; return [x, y]; }));
}
// ---------- Clips panel: a slot for every power and every funny moment ----------
let from = 'menu', edit = null, scrollBeforeEdit = 0;
const openSounds = () => {
  A.unlock();
  from = phase === 'lobby' ? 'lobby' : 'menu';
  $('sndErr').textContent = '';
  scrollBeforeEdit = 0;
  closeEdit();
  show('sounds');
  $('sounds').scrollTop = 0;
};
const secs = n => n.toFixed(1) + ' s';
function drawMix() {
  $('packToggle').setAttribute('aria-pressed', packOn);
  $('packToggle').textContent = packOn ? 'Memes on' : 'Memes off';
  $('packVol').value = Math.round(packVolume * 100);
  $('packLevel').textContent = $('packVol').value + '%';
}
$('packToggle').onclick = () => {
  A.hush();
  packOn = !packOn;
  store.set('reactions', packOn);
  drawMix();
};
$('packVol').oninput = () => {
  packVolume = Number($('packVol').value) / 100;
  store.set('reactionVolume', packVolume);
  drawMix();
};
function tab(powers) {
  A.hush();
  $('sndList').hidden = !powers;
  $('sndList2').hidden = powers;
  $('powersTab').setAttribute('aria-pressed', powers);
  $('momentsTab').setAttribute('aria-pressed', !powers);
  $('sounds').scrollTop = 0;
}
$('powersTab').onclick = () => tab(true);
$('momentsTab').onclick = () => tab(false);
function chooseFile(k) {
  A.hush();
  const i = $('clipIn');
  i.value = '';
  i.onchange = async () => {
    const file = i.files[0];
    if (!file) return;
    $('sndErr').textContent = '';
    try {
      const buf = await readClip(file);
      if (!$('sounds').hidden) openEdit(k, file.name, buf);
    } catch (e) { $('sndErr').textContent = e.message; $('sounds').scrollTop = 0; }
  };
  i.click();
}
function preview(buf, volume, start = 0, length = 5) {
  A.unlock();
  A.clip(buf, volume, start, length, true);
}
function drawSounds() {
  drawMix();
  const row = ([k, M]) => {
    const li = document.createElement('li'), t = document.createElement('span');
    const a = document.createElement('b'), s = document.createElement('small');
    const custom = clips[k], list = custom ? [custom] : defaults[k] || [];
    const button = (name, action) => {
      const b = document.createElement('button');
      b.textContent = name;
      b.className = 'alt';
      b.setAttribute('aria-label', name + ': ' + M[0]);
      b.onclick = action;
      li.append(b);
    };
    li.dataset.cue = k;
    a.textContent = (ICON[k] ? ICON[k] + ' ' : '') + M[0];
    let i = 0;
    const describe = c => {
      s.textContent = (custom ? 'Yours · ' : list.length > 1 ? (i + 1) + '/' + list.length + ' · ' : '') + c.name + ' · ' + secs(c.buf.duration);
    };
    t.append(a, s);
    li.append(t);
    if (list.length) {
      describe(list[0]);
      button('Play', () => {
        const c = list[i];
        describe(c);
        preview(c.buf, custom ? c.vol : packVolume);
        i = (i + 1) % list.length;
      });
    } else s.textContent = M[3][0];
    if (custom) button('Adjust', () => openEdit(k, custom.name, custom.buf, custom));
    else button(list.length ? 'Replace' : 'Add clip', () => chooseFile(k));
    return li;
  };
  const all = Object.entries(MEMES);
  const first = ['go', 'ko', 'down', 'police', 'pass', 'win', 'last'];
  const position = k => first.includes(k) ? first.indexOf(k) : first.length;
  $('sndList').replaceChildren(...all.filter(([k]) => S.POWERS[k]).map(row));
  $('sndList2').replaceChildren(...all.filter(([k]) => !S.POWERS[k])
    .sort(([a], [b]) => position(a) - position(b)).map(row));
  const n = Object.values(defaults).flat().length;
  $('sndSum').textContent = n ? n + ' built-in clips. Tap Play again to hear alternate lines. Your clips take priority.' : 'Your own clips take priority on this device.';
}
function closeEdit() { edit = null; A.hush(); $('edit').hidden = true; $('sndMain').hidden = false; drawSounds(); $('sounds').scrollTop = scrollBeforeEdit; }
function openEdit(k, name, buf, old = null) {
  A.hush(); scrollBeforeEdit = $('sounds').scrollTop;
  const d = buf.duration, l = Math.min(CLIP_MAX.secs, d); edit = { k, name, buf, old, at: 0, len: l, vol: old?.vol ?? 1 }; $('sndMain').hidden = true; $('edit').hidden = false; $('edT').textContent = MEMES[k][0]; $('edN').textContent = name; $('edErr').textContent = ''; $('edDrop').hidden = !old;
  for (const [id, min, max, v] of [['edAt', 0, Math.max(0, d - 0.3), 0], ['edLen', Math.min(0.3, l), l, l], ['edVol', 0.1, 1.5, edit.vol]]) Object.assign($(id), { min, max, step: 0.05, value: v }); drawEdit(); $('sounds').scrollTop = 0;
}
function drawEdit() { const e = edit, d = e.buf.duration; e.at = +$('edAt').value; e.len = Math.min(+$('edLen').value, d - e.at, CLIP_MAX.secs); e.vol = +$('edVol').value; $('edAtT').textContent = `Start at ${secs(e.at)} of ${secs(d)}`; $('edLenT').textContent = `Length ${secs(e.len)}`; $('edVolT').textContent = `Volume ${Math.round(e.vol * 100)}%`; }
for (const i of ['edAt', 'edLen', 'edVol']) $(i).oninput = drawEdit; $('edPlay').onclick = () => preview(edit.buf, edit.vol, edit.at, edit.len); $('edNo').onclick = closeEdit; $('edDrop').onclick = async () => { await dropClip(edit.k); closeEdit(); };
$('edSave').onclick = async () => { const e = edit, b = $('edSave'); A.hush(); b.disabled = $('edPlay').disabled = $('edNo').disabled = $('edDrop').disabled = true; b.textContent = 'Shrinking…'; const w = await saveClip(e).catch(() => 'That didn’t save. Try again.'); b.disabled = $('edPlay').disabled = $('edNo').disabled = $('edDrop').disabled = false; b.textContent = 'Save clip'; if (w && (!clips[e.k] || clips[e.k] === e.old)) { $('edErr').textContent = w; return; } closeEdit(); $('sndErr').textContent = w; };
$('sndBtn').onclick = $('sndBtn2').onclick = openSounds; $('sndBack').onclick = () => { A.hush(); show(from); };
const myName = () => { const n = $('name').value.trim().slice(0, 14) || 'Rider'; store.set('name', $('name').value.trim()); return n; }, self = id => ({ id, name: myName(), look: look0, hat: hat0, brand: brand0 });
const goFull = () => { if (!isTouch || q.has('test')) return; try { document.documentElement.requestFullscreen?.()?.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch {} }, awake = async () => { try { await navigator.wakeLock?.request('screen'); } catch {} };
function hideRide() { A.hush(); $('hud').hidden = $('touch').hidden = true; $('menuBtn').hidden = $('snd').hidden = phase !== 'play'; for (const p of players.values()) { p.fig?.dispose(); p.fig = null; } clearThings(); A.engine(0, false); }
function leave() { const n = net; net = null; phase = 'menu'; hideRide(); players.clear(); bots.clear(); mine = null; G = null; useTrack(null); W.dress(null); solo = false; n?.close(); busy(); $('err').hidden = true; show('menu'); }
// The lobby shows the chosen circuit going by. That also gets it built before the race starts.
let stageT = 0; function stage() { clearTimeout(stageT); stageT = setTimeout(() => { if (phase !== 'lobby') return; const n = set.mode === 'race' ? clamp(set.track | 0, 0, tracks.length - 1) : null; live.jam = set.jam ?? 0.65; useTrack(n); W.dress(live.track); W.setMood(set.mood); }, 60); }
function openLobby() { phase = 'lobby'; hideRide(); show('lobby'); for (const id of [...players.keys()]) if (isBot(id)) players.delete(id); drawLobby(); stage(); }
$('solo').onclick = () => { A.unlock(); goFull(); awake(); solo = true; me = 0; players.clear(); if (!set.ai) set.ai = 3; setRoster([self(0)]); openLobby(); };
$('create').onclick = () => { A.unlock(); $('err').hidden = true; busy('create'); goFull(); awake(); hostRoom({ onOpen(n) { net = n; me = 0; solo = false; players.clear(); setRoster([self(0)]); busy(); openLobby(); }, onError: fail, onMessage: fromClient, onLeave(id) { const p = players.get(id); if (!p) return; if (G?.by === id && phase === 'play') dropParcel(id); note(`${p.name} left`); setRoster(roster().filter(x => x.id !== id)); net?.all({ t: 'roster', players: roster() }); } }); };
$('join').onclick = () => { A.unlock(); $('err').hidden = true; const code = cleanCode($('code').value); if (code.length !== 5) return fail('Room codes have 5 letters or numbers. Ask your host for theirs.'); busy('join'); goFull(); awake(); const s = self(0); net = joinRoom(code, { onOpen() { net.send(0, { t: 'join', v: VERSION, ...s }); }, onError(m) { net = null; fail(m); }, onMessage: fromHost, onLost(m) { leave(); fail(m); } }); };
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('join').click(); }); $('start').onclick = $('again').onclick = hostStart; $('leave').onclick = $('leave2').onclick = leave; $('lob').onclick = () => { net?.all({ t: 'lobby' }); openLobby(); }; $('snd').onclick = () => { $('snd').textContent = A.toggleMute() ? 'Muted' : 'Sound'; };
let sure = 0; $('menuBtn').onclick = () => { if (now() - sure < 2.5) { $('menuBtn').textContent = 'Leave'; leave(); } else { sure = now(); $('menuBtn').textContent = 'Sure?'; setTimeout(() => ($('menuBtn').textContent = 'Leave'), 2500); } };
$('copy').onclick = async () => { const web = /^https?:/.test(location.protocol), text = web ? `Join my Parcel Panga room: ${location.href.split('#')[0]}#${net.code}` : `Join my Parcel Panga room. Open the game and enter the code ${net.code}`; let ok = true; try { await navigator.clipboard.writeText(text); } catch { ok = false; const r = document.createRange(); r.selectNodeContents($('plate')); getSelection().removeAllRanges(); getSelection().addRange(r); } $('copy').textContent = ok ? 'Copied' : 'Press and hold the code to copy it'; setTimeout(() => ($('copy').textContent = 'Copy invite'), 2200); };

setInterval(() => { if (!net || phase !== 'play' || !mine) return; if (net.host) { for (const p of players.values()) if (isMine(p.id)) net.all({ t: 's', id: p.id, s: pack(p.s) }); } else net.send(0, { t: 's', s: pack(mine) }); }, 50);
setInterval(() => { if (net) net.host ? net.all({ t: 'k', T: T() }) : net.send(0, { t: 'k' }); }, 1000);

(async () => {
  Promise.allSettled([loadClips(), loadReactions()]).then(() => {
    if (!$('sounds').hidden && !edit) drawSounds();
  });
  try { await document.fonts.load('40px Lilita'); } catch {} W.initWorld(scene, renderer, post, isTouch); spark = W.sparks(scene); FX = makeFx(scene); guideLine = W.guide(scene); parcel = parcelMesh(); parcel.scale.setScalar(1.6); scene.add(parcel);
  const bm = (c, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 60, 20, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, fog: false })); scene.add(m); return m; }; beam = bm('#ffd02e', 1.4); dropBeam = bm('#35e07f', 5);
  marker = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.1, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ff4438', depthTest: false, fog: false })); marker.renderOrder = 5; scene.add(marker); const { model } = await import('./models.js'); customer = model('commuter1'); customer.scale.setScalar(1.35); scene.add(customer);
  $('name').value = store.get('name', ''); drawMenu(); if (location.hash.length > 4) { $('code').value = cleanCode(location.hash.slice(1)); } $('load').hidden = true; show('menu'); W.setMood(set.mood);
  let last = now(), slow = 0, fr = 0, late = 0; const frame = () => { requestAnimationFrame(frame); const n = now(), raw = n - last, dt = Math.min(0.1, raw); last = n; for (let left = dt; left > 0.0001; left -= 1 / 60) step(Math.min(left, 1 / 60)); render(dt);
    if (phase === 'play' && raw < 0.25) { slow += raw; if (raw > 0.024) late++; if (++fr === 90) { if (late > 54) pace(slow / 90); slow = late = fr = 0; } } };
  if (q.has('test')) window.__pp = { post, clips, defaults, meme, A, MEMES, pace, get steps() { return steps; }, get scale() { return scale; }, draw: () => post.render(scene, cam), drive(i) { driven = i; if (i.trick) S.trick(mine, (n, d) => fx(players.get(me), n, d)); if (i.punch) punch(players.get(me)); if (i.use) usePower(players.get(me)); i.trick = i.punch = i.use = false; }, step, render, players, bots, get G() { return G; }, get mine() { return mine; }, get phase() { return phase; }, get me() { return me; }, T, S, renderer, keys, punch, usePower, power, cam, set, scene, tracks, live, racers, rubber, W, useTrack, FX, launch, boxes, cars, get list() { return list; }, skip: s => (t0 -= s) }; if (!q.has('noloop')) frame();
})();
