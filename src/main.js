// Parcel Panga: game flow, controls and screens. The host's device decides who has the parcel; every device rides its own scooter.
import * as THREE from 'three';
import { hostRoom, joinRoom, cleanCode, VERSION, MAX } from './net.js';
import { PLACES, edges, X, Z, XW, ZW, RAIL, FLY, blocks, maidan, B0, ground, inside, routeFor, onFly, route, lengthOf, boxes, train, clamp, moveCars, tracks, useTrack, live, boxOn } from './city.js';
import * as S from './sim.js';
import { Rider, LOOKS, HATS, BRANDS, parcelMesh, thing } from './rider.js';
import * as W from './world.js';
import { ink } from './gfx.js';
import * as A from './audio.js';
const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), now = () => performance.now() / 1000, r2 = n => Math.round(n * 100) / 100, r3 = n => Math.round(n * 1000) / 1000;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('panga.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('panga.' + k, JSON.stringify(v)); } catch {} } };
const isTouch = q.has('touch') || matchMedia('(pointer:coarse)').matches, pick = a => a[(Math.random() * a.length) | 0];
const solo0 = document.documentElement.classList.contains('solo');

const ORDERS = ['2 plate misal, extra teekha', '1 single chappal (left)', 'Birthday cake. Do NOT tilt.', '40 vada pav, for one person', 'Ex’s hoodie, urgent return', 'Homework, due today', '1 live fish named Kevin', 'Wedding ring, wedding is now', 'Biryani, no elaichi, please check', 'A very angry cat', '12 eggs. Good luck.', 'Passport, flight in 20 minutes', 'Aunty’s secret pickle', 'Ice cream, already melting', 'One (1) samosa', 'Remote for the final over'];
const HAPPY = ['Five stars!', 'Tip: 2 rupees', 'Customer says “late”', 'Only slightly crushed', 'Left with the watchman', 'Lift was broken. 11 floors.'];
const LINES = { pick: ['Mera parcel!', 'Chalo chalo!', 'Hato sab!'], punch: ['Oye!', 'Side de!', 'Le!'], wobble: ['Arre!', 'Kya kar raha hai!', 'Dekh ke!'], down: ['Arre baap re!', 'Meri scooty!', 'Uff!'], deliver: ['Paanch star dena!', 'Ho gaya!', 'Tip toh do!'], cow: ['Sorry, cow!'], train: ['TRAIN!'], boost: ['Hatt jaaa!'], vip: ['VIP hai!', 'Raasta do!'] };
const HOW = { train: 'met the local train', cow: 'lost to a cow', bus: 'bounced off a bus', doubledecker: 'bounced off a double decker', rickshaw: 'hugged a rickshaw', taxi: 'hugged a taxi', car: 'parked in a car', van: 'hit a van', scooter: 'hit another scooter' };
const BY = { punch: 'punched', jhadu: 'swept', chappal: 'chappal’d', rocket: 'rocketed', bomb: 'blew up', kela: 'banana’d', vip: 'drove over' };
const AI = ['Bablu', 'Pinky', 'Chhotu', 'Rosy', 'Munna', 'Guddu'];
const COL = LOOKS.map(l => l.shirt);

// ---------- Picture ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.3, 600); let scale = 1, fovBase = 62;
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isTouch ? 1.75 : 2) * scale); renderer.setSize(w, h, false); cam.aspect = w / h; fovBase = w < h ? 78 : 62; cam.fov = fovBase; cam.updateProjectionMatrix(); renderer.getDrawingBufferSize(ink.value); }
addEventListener('resize', resize); resize();

// ---------- State ----------
const players = new Map(); let net = null, solo = false, me = 0, phase = 'menu', t0 = 0, mine = null, G = null, list = [], spark, guideLine, parcel, beam, dropBeam, customer, marker, menuRider, spawn = null, lastRide = 0;
const set = Object.assign({ mode: 'race', n: 3, mood: 'day', ai: 4, track: 0 }, store.get('set', {})), bots = new Map(), taken = new Float64Array(boxes.length).fill(-99);
let look0 = store.get('look', (Math.random() * 6) | 0), hat0 = store.get('hat', (Math.random() * 6) | 0), brand0 = store.get('brand', (Math.random() * 6) | 0), autoGas = isTouch;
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
function figure(p) { if (p.fig) return; p.fig = new Rider(p.name, p.look, p.hat, p.id === me, p.brand); scene.add(p.fig.root); }
const freeLook = want => { const used = new Set([...players.values()].map(p => p.look)); for (let i = 0; i < 6; i++) if (!used.has((want + i) % 6)) return (want + i) % 6; return want; };

// ---------- Match (host decides) ----------
const lock = new Map();
function hostStart() {
  if (!host()) return; for (const id of [...players.keys()]) if (isBot(id)) players.delete(id); const n = Math.min(set.ai, MAX - players.size), base = roster(); for (let i = 0; i < n; i++) { const p = { id: 'b' + i, name: AI[i], look: freeLook(i), hat: (i * 2 + 1) % 6, brand: (i + 1 + brand0) % 6 }; players.set(p.id, { ...p, s: S.makeActor(0, 0, 0) }); base.push(p); }
  if (set.mode === 'race') { const order = [...players.keys()].sort(() => Math.random() - 0.5); G = { mode: 'race', track: set.track, n: set.n, mood: set.mood, st: 'race', by: null, x: 0, z: 0, sc: Object.fromEntries(order.map((k, i) => [k, { d: 0, h: 0, k: 0, f: 0, p: -6 - (i >> 1) * 4.6, fin: 0 }])) }; help.clear(); naka = 14; const m = { t: 'start', T: -3.4, order, players: base, g: G }; net?.all(m); return begin(m); }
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
  t0 = now() - m.T; G = m.g; spawn = m; clearThings(); taken.fill(-99); phase = 'play'; useTrack(G.mode === 'race' ? clamp(G.track | 0, 0, tracks.length - 1) : null); W.dress(live.track); passed = 0; pilot = { k: 1, lane: 0, skill: 0 }; wrongT = 0; setRoster(m.players); W.setMood(G.mood); bots.clear(); if (menuRider) { menuRider.dispose(); menuRider = null; }
  m.order.forEach((id, i) => { const p = players.get(id); if (p) place(p, i, id); }); if (host()) for (const [id, p] of players) if (isBot(id)) bots.set(id, { k: 0.93 + Math.random() * 0.06, lane: (Math.random() - 0.5) * 2.4, skill: Math.random() });
  mine = players.get(me).s; camYaw = mine.yaw; ready = false; show(null); $('hud').hidden = $('menuBtn').hidden = $('snd').hidden = false; $('touch').hidden = !isTouch; $('note').textContent = ''; $('pw').hidden = true; keys.clear(); steerPad = 0; board(); lastCount = 9; if (!isTouch) document.activeElement?.blur();
}
let passed = 0, pilot = {}, wrongT = 0;
function place(p, i) { if (live.track) { const s = G.sc[p.id]?.p ?? 0, q = live.track.at(s, i % 2 ? -2.6 : 2.6); p.s = S.makeActor(q.x, q.z, q.yaw); p.s.p = s; p.net = null; return figure(p); } const { x, z, yaw } = spawn.sp, b = 3.6 * (i >> 1), l = i % 2 ? -2.3 : 2.3; p.s = S.makeActor(x - Math.sin(yaw) * b + Math.cos(yaw) * l, z - Math.cos(yaw) * b - Math.sin(yaw) * l, yaw); p.net = null; figure(p); }
function finish(g) {
  if (phase !== 'play') return; G = g; phase = 'results'; clearThings(); const L = rank(g), w = L[0]; A.play('holed'); $('winT').textContent = w.id === me ? 'You win!' : `${w.name} wins!`; $('winS').textContent = g.mode === 'race' ? `${live.track.name}, ${g.n} laps` : g.mode === 'deliver' ? 'Most parcels delivered. Ties go to whoever carried longer.' : 'Longest time with the parcel.';
  $('rows').replaceChildren(...L.map((p, i) => { const li = document.createElement('li'), c = document.createElement('i'), s = document.createElement('span'), b = document.createElement('b'); c.style.background = COL[p.look]; s.textContent = `${i + 1}. ${p.id === me ? 'You' : p.name}`; b.textContent = g.mode === 'race' ? (p.fin ? clockOf(p.fin) : `${Math.round((g.n * live.track.len - p.p) / 10) * 10} m short`) + `, ${p.k} KO${p.k === 1 ? '' : 's'}` : (g.mode === 'deliver' ? `${p.d} parcel${p.d === 1 ? '' : 's'}, ` : '') + `${Math.round(p.h)}s, ${p.k} KO${p.k === 1 ? '' : 's'}`; b.className = 'lil'; li.append(c, s, b); return li; }));
  $('hud').hidden = $('touch').hidden = $('menuBtn').hidden = $('snd').hidden = true; $('again').hidden = $('lob').hidden = !host(); $('wait2').hidden = host(); show('results'); A.engine(0, false);
}

// ---------- Messages ----------
const send = m => { m.by ??= me; if (net) net.host ? net.all(m) : net.send(0, m); apply(m); };
const isMine = id => id === me || (host() && isBot(id));
const KINDS = new Set(['use', 'hit', 'down', 'gone', 'box', 'honk']);
function apply(m) {
  const own = isMine(m.by);
  if (m.t === 'ev') event(m);
  else if (m.t === 'use') launch(m);
  else if (m.t === 'gone') { const i = list.findIndex(o => o.id === m.id); if (i >= 0) { burst(list[i]); removeThing(i); } }
  else if (m.t === 'box') { if (boxes[m.i]) { taken[m.i] = T(); const b = boxes[m.i]; if (near(b)) spark.add(b.x, b.y + 1.1, b.z, 10, ['#ffd21f', '#5fd0ff', '#ff86bd'], 4, 4, 1.1, 0.5); } }
  else if (m.t === 'honk') { const p = players.get(m.by); if (p) A.play('beep2', far(p.s)); }
  else if (m.t === 'hit') { const v = players.get(m.to), a = players.get(m.by); if (!v) return; A.play('pow', far(v.s)); spark.add(v.s.x, v.s.y + 1.7, v.s.z, 8, ['#fff', '#ffd21f'], 4, 3, 1, 0.35); if (Math.random() < 0.5) a?.fig?.talk(pick(LINES.punch)); if (isMine(m.to)) S.punched(v.s, m.by, m.strong, m.side, (n, d) => fx(v, n, d)); }
  else if (m.t === 'down') { const p = players.get(m.who); if (!p) return; p.fig?.talk(pick(LINES[m.why] || LINES.down)); if (m.who === me) speak(pick(LINES.down)); A.play('thud', far(p.s)); if (m.why === 'train') A.play('horn', far(p.s)); spark.add(p.s.x, p.s.y + 1, p.s.z, 14, ['#fff', '#cfc6e8'], 4, 3, 1.4, 0.6);
    const k = m.kby !== null && players.get(m.kby); note(k ? `${nm(m.kby)} ${BY[m.why] || 'knocked off'} ${nm(m.who, 1)}` : `${nm(m.who)} ${HOW[m.why] || 'fell off'}`); if (m.kby === me && m.who !== me) { A.play('box'); buzz(60); }
    if (host() && phase === 'play' && G) { if (G.sc[m.who]) G.sc[m.who].f++; if (k && m.kby !== m.who && G.sc[m.kby]) G.sc[m.kby].k++; if (G.by === m.who && G.st === 'held') { dropParcel(m.who); tell({ t: 'ev', k: 'drop', by: m.who }); } } }
}
const nm = (id, low) => id === me ? (low ? 'you' : 'You') : nameOf(id), far = s => mine ? Math.hypot(s.x - mine.x, s.z - mine.z) : 60, near = b => mine && Math.hypot(b.x - mine.x, b.z - mine.z) < 90;
function event(m) {
  const p = players.get(m.by), own = isMine(m.by);
  if (m.k === 'fin') { if (m.by === me) { big(m.n === 1 ? 'You win!' : `You finished ${nth(m.n)}`, 3); A.play('holed'); speak(pick(LINES.deliver)); } else { note(`${nm(m.by)} finished ${nth(m.n)}` + (m.n === 1 ? '. 30 seconds left!' : '')); A.play('bell'); } if (p) spark.add(p.s.x, 3, p.s.z, 60, ['#ff2f7d', '#ffd21f', '#2fc6f0', '#35d07f', '#fff'], 7, 9, 1.3, 1.6); return; }
  if (m.k === 'naka') { if (!p) return; A.play('whistle', far(p.s)); A.play('siren', far(p.s)); note(`Police stopped ${nm(m.by, 1)} for going too fast`); p.fig?.talk('Sir, galti ho gayi!'); if (own && p.s.vip <= 0) { if (p.s.shield > 0) p.s.shield = 0; else p.s.slow = 2; } if (m.by === me) big('Police naka!'); return; }
  if (m.k === 'lift') { if (own) { p.s.vip = 4.5; p.s.mode = S.RIDE; } if (m.by === me) { big('VIP convoy! Hold on'); speak('VIP hai!'); } else note(`A VIP convoy picked up ${nm(m.by)}`); if (p) A.play('siren', far(p.s)); return; }
  if (m.k === 'new') { big(G?.num >= G?.n && G.mode === 'deliver' ? 'Last parcel!' : 'New parcel!'); A.play('bell'); }
  if (m.k === 'pick') { p?.fig?.talk(pick(LINES.pick)); A.play('coin'); if (m.by === me) { big(G.mode === 'deliver' ? 'You have it. Go!' : 'You have it. Run!'); speak(pick(LINES.pick)); buzz(80); } else note(`${nm(m.by)} grabbed the parcel`); }
  if (m.k === 'drop') { if (m.by === me) big('You dropped it!'); else big('Parcel is loose!'); A.play('nope'); }
  if (m.k === 'deliver') { p?.fig?.talk(pick(LINES.deliver)); A.play('holed'); big(m.by === me ? 'Delivered!' : `${nm(m.by)} delivered it`); note(m.say); if (m.by === me) speak(pick(LINES.deliver)); if (p) spark.add(p.s.x, 2.5, p.s.z, 60, ['#ff2f7d', '#ffd21f', '#2fc6f0', '#35d07f', '#fff'], 7, 9, 1.3, 1.6); }
}
function fromClient(id, m) {
  if (m.t === 'join') {
    if (players.has(id)) return; if (m.v !== VERSION) return net.send(id, { t: 'no', why: 'Your copy of the game is a different version from the host’s. Get the same file or link they’re using.' });
    if (players.size >= MAX) { const b = [...players.keys()].find(isBot); if (!b) return net.send(id, { t: 'no', why: 'That room is full. It holds 6 riders.' }); if (G?.by === b) dropParcel(b); setRoster(roster().filter(p => p.id !== b)); }
    const p = clean({ ...m, id }); p.look = freeLook(p.look); if (G) G.sc[id] = { d: 0, h: 0, k: 0, f: 0, fin: 0, p: live.track && phase === 'play' ? Math.min(...[...players.values()].map(q => q.s.p)) - 6 : 0 }; setRoster([...roster(), p]); if (phase === 'play') place(players.get(id), players.size - 1);
    net.send(id, { t: 'welcome', id, players: roster(), set, start: phase === 'play' ? { T: T(), sp: spawn.sp, order: [...players.keys()], players: roster(), g: G } : null }); net.all({ t: 'roster', players: roster() }); note(`${p.name} joined`); return;
  }
  const p = players.get(id); if (!p) return;
  if (m.t === 's') { if (recv(p, m.s)) net.all({ t: 's', id, s: m.s }, id); } else if (KINDS.has(m.t)) { m.by = id; if (m.t === 'down') m.who = id; net.all(m, id); apply(m); }
}
function fromHost(m) {
  if (m.t === 'no') { const w = m.why; leave(); fail(w); } else if (m.t === 'welcome') { me = m.id; Object.assign(set, m.set); setRoster(m.players); busy(); if (m.start) begin(m.start); else { phase = 'lobby'; show('lobby'); drawLobby(); } }
  else if (m.t === 'roster') setRoster(m.players); else if (m.t === 'set') { Object.assign(set, m.set); drawLobby(); W.setMood(set.mood); } else if (m.t === 'start') begin(m); else if (m.t === 'g') { if (phase === 'play') { G = m.g; if (live.track) for (const p of players.values()) { const c = G.sc[p.id]; if (c && Math.abs(c.p - p.s.p) > (p.id === me ? 400 : 60)) p.s.p = c.p; } board(); } } else if (m.t === 'end') finish(m.g); else if (m.t === 'lobby') { phase = 'lobby'; useTrack(null); W.dress(null); hideRide(); show('lobby'); drawLobby(); }
  else if (m.t === 's') { const p = players.get(m.id); if (p && m.id !== me) recv(p, m.s); } else if (m.t === 'k') { if (phase === 'play') { const o = now() - m.T; if (o < t0 || t0 - o < -0.4) t0 = o; } } else if (m.t === 'ev' || KINDS.has(m.t)) { if (phase === 'play') apply(m); }
}
const pack = a => [r2(a.x), r2(a.y), r2(a.z), r3(a.yaw), r3(a.dir), r2(a.v), r2(a.steer), a.mode, (a.boost > 0) | (a.shield > 0) << 1 | (a.safe > 0) << 2 | (a.wob > 0) << 3 | a.drifting << 4 | a.air << 5 | (a.jhadu > 0) << 6 | (a.vip > 0) << 7, a.punchN, a.side];
function recv(p, s) { if (!Array.isArray(s) || s.length !== 11 || !s.every(Number.isFinite)) return false; const f = s[8], o = p.s; const first = !p.net; p.net = { x: s[0], y: s[1], z: s[2], yaw: s[3], dir: s[4], v: s[5], at: now() }; Object.assign(o, { dir: s[4], v: s[5], steer: s[6], mode: s[7], boost: f & 1, shield: f >> 1 & 1, safe: f >> 2 & 1, wob: f >> 3 & 1, drifting: !!(f >> 4 & 1), air: !!(f >> 5 & 1), jhadu: f >> 6 & 1, vip: f >> 7 & 1, punchN: s[9], side: s[10] }); if (first || Math.hypot(o.x - s[0], o.z - s[2]) > 12) Object.assign(o, { x: s[0], y: s[1], z: s[2], yaw: s[3] }); return true; }
function drift(p, dt) { const n = p.net, o = p.s; if (!n) return; if (o.drifting) { o.dd ||= Math.sign(o.steer); o.drift = (o.drift || 0) + dt; } else o.drift = o.dd = 0; const age = Math.min(0.3, now() - n.at + 0.05), k = 1 - Math.exp(-13 * dt), vx = Math.sin(n.dir) * n.v, vz = Math.cos(n.dir) * n.v; o.x += vx * dt; o.z += vz * dt; o.x += (n.x + vx * age - o.x) * k; o.z += (n.z + vz * age - o.z) * k; o.y += (n.y - o.y) * k; o.yaw += Math.atan2(Math.sin(n.yaw - o.yaw), Math.cos(n.yaw - o.yaw)) * k; }

// ---------- Powers ----------
let uid = 0;
function usePower(p) {
  const a = p.s, k = a.held; if (!k || a.mode === S.DOWN || T() < 0) return; const fwd = [Math.sin(a.yaw), Math.cos(a.yaw)]; let tg = null; const foes = other(p.id);
  if (k === 'chappal') tg = S.ahead(a, foes)?.id ?? null; if (live.track && (k === 'rocket' || k === 'challan')) { tg = racers().find(q => q !== p && !finOf(q))?.id ?? null; if (tg === null) return; } else if (k === 'rocket' || k === 'challan') { tg = G?.by !== null && G?.by !== p.id && players.has(G?.by) ? G.by : null; if (tg === null) { const d = goalPoint(); const l = foes.sort((u, v) => Math.hypot(u.s.x - d.x, u.s.z - d.z) - Math.hypot(v.s.x - d.x, v.s.z - d.z))[0]; tg = l ? l.id : null; } if (tg === null) return; }
  a.held = null; if (k === 'vada') { a.boost = 4; p.fig?.talk(pick(LINES.boost)); } if (k === 'vip') { a.vip = 5; p.fig?.talk(pick(LINES.vip)); } if (k === 'chhatri') a.shield = 14; if (k === 'jhadu') a.jhadu = 9; send({ t: 'use', by: p.id, k, id: `${me}.${uid++}`, x: r2(a.x + fwd[0]), y: r2(a.y), z: r2(a.z + fwd[1]), yaw: r3(a.yaw), tg }); if (p.id === me) power();
}
function launch(m) {
  const p = players.get(m.by); if (!p || !S.POWERS[m.k]) return; const d = far(p.s), sx = Math.sin(m.yaw), cz = Math.cos(m.yaw), add = (o, kind) => { o.mesh = thing(kind); o.mesh.position.set(o.x, o.y, o.z); scene.add(o.mesh); list.push(o); };
  if (m.k === 'vada') { A.play('zoom', d); if (m.by !== me) note(`${nm(m.by)} ate a vada pav`); }
  if (m.k === 'chappal') { add({ id: m.id, k: m.k, by: m.by, tg: m.tg, x: m.x, y: m.y + 1.6, z: m.z, yaw: m.yaw, t: 0 }, 'chappal'); A.play('whoosh', d); if (m.tg === me) note('Chappal incoming!'); }
  if (m.k === 'rocket') { add({ id: m.id, k: m.k, by: m.by, tg: m.tg, x: m.x, y: m.y + 2, z: m.z, yaw: m.yaw, t: 0, lock: null }, 'rocket'); A.play('whee', d); if (m.tg === me) { big('Rocket! Dodge!'); A.play('whee'); buzz(200); } else note(`${nm(m.by)} fired a rocket at ${nm(m.tg, 1)}`); }
  if (m.k === 'bomb') add({ id: m.id, k: m.k, by: m.by, x: m.x - sx * 3, y: ground(m.x, m.z, m.y), z: m.z - cz * 3, t: 0 }, 'bomb');
  if (m.k === 'kela') for (let i = 0; i < 3; i++) { const b = 3 + i * 2.6, l = (i - 1) * 1.5, x = m.x - sx * b + cz * l, z = m.z - cz * b - sx * l; add({ id: m.id + '.' + i, k: m.k, by: m.by, x, y: ground(x, z, m.y), z, t: 0 }, 'kela'); }
  if (m.k === 'gulaal') { A.play('splat', d); spark.add(p.s.x, p.s.y + 2, p.s.z, 50, ['#ff2f8f', '#ffd21f', '#28c76f', '#8a4be8', '#1fa8ff'], 8, 6, 1.8, 1.1); note(`${nm(m.by)} threw gulaal. Holi hai!`); for (const o of players.values()) if (o.id !== m.by && isMine(o.id) && Math.hypot(o.s.x - p.s.x, o.s.z - p.s.z) < 90) { if (o.s.shield > 0) o.s.shield = 0; else o.s.colour = 4.5; } }
  if (m.k === 'challan') { const v = players.get(m.tg); if (!v) return; A.play('siren', far(v.s)); A.play('whistle', far(v.s)); note(`Police gave ${nm(m.tg, 1)} a challan`); v.fig?.talk('Sir, galti ho gayi!'); if (isMine(m.tg)) { if (v.s.shield > 0) v.s.shield = 0; else v.s.slow = 3.2; if (m.tg === me) big('Challan! Slow down'); } }
  if (m.k === 'vip') { A.play('siren', d); note(`${nm(m.by)} joined a VIP convoy`); }
  if (m.k === 'jhadu') { note(`${nm(m.by)} got the jhadu out`); A.play('whoosh', d); }
}
const removeThing = i => { list[i].mesh.removeFromParent(); list.splice(i, 1); }, clearThings = () => { for (const o of list) o.mesh.removeFromParent(); list = []; };
const burst = o => spark.add(o.x, o.y + 0.5, o.z, o.k === 'kela' ? 6 : 10, o.k === 'kela' ? '#ffe14d' : ['#fff', '#ffd21f'], 4, 3, 1, 0.4);
function boom(o, r) { A.play('boom', far(o)); spark.add(o.x, o.y + 1, o.z, 60, ['#ff6a1f', '#ffd21f', '#fff', '#ff2f7d', '#5a5470'], 11, 9, 2.2, 0.9, 9); if (far(o) < 25) shake = 0.5; for (const p of players.values()) if (isMine(p.id) && Math.hypot(p.s.x - o.x, p.s.z - o.z) < r && Math.abs(p.s.y - o.y) < 3) { const d = Math.hypot(p.s.x - o.x, p.s.z - o.z) || 1; S.knock(p.s, o.k, o.by, (n, d) => fx(p, n, d), (p.s.x - o.x) / d * 9, (p.s.z - o.z) / d * 9); } }
function things(dt) {
  for (let i = list.length - 1; i >= 0; i--) { const o = list[i]; if (!o) continue; o.t += dt; const g = players.get(o.tg)?.s; let hitR = 0;
    if (o.k === 'chappal') { if (g) { const d = Math.atan2(g.x - o.x, g.z - o.z) - o.yaw; o.yaw += clamp(Math.atan2(Math.sin(d), Math.cos(d)), -2.8 * dt, 2.8 * dt); } o.x += Math.sin(o.yaw) * 40 * dt; o.z += Math.cos(o.yaw) * 40 * dt; if (g) o.y += (g.y + 1.4 - o.y) * dt * 5; o.mesh.rotation.set(o.t * 19, o.yaw, 0); hitR = 1.6; if (o.t > 1.5 || inside(o.x, o.z)) { burst(o); removeThing(i); continue; } }
    if (o.k === 'rocket') { if (Math.random() < dt * 50) spark.add(o.x, o.y, o.z, 2, ['#ffd21f', '#ff6a1f', '#fff'], 1, 0, 1.3, 0.5); if (!o.lock) { if (!g || o.t > 14) { removeThing(i); continue; } const dx = g.x - o.x, dz = g.z - o.z, d = Math.hypot(dx, dz); o.yaw = Math.atan2(dx, dz); const v = Math.min(44, 14 + o.t * 30); o.x += dx / d * Math.min(d, v * dt); o.z += dz / d * Math.min(d, v * dt); o.y += (Math.min(16, 3 + o.t * 14) - o.y) * dt * 4; o.mesh.rotation.set(0, o.yaw, 0); if (d < 13 && o.t > 0.6) { o.lock = { x: g.x + Math.sin(g.dir) * g.v * 0.6, y: ground(g.x, g.z, g.y), z: g.z + Math.cos(g.dir) * g.v * 0.6, sx: o.x, sy: o.y, sz: o.z, t: 0 }; } } else { const l = o.lock; l.t += dt / 0.62; const k = Math.min(1, l.t); o.x = l.sx + (l.x - l.sx) * k; o.z = l.sz + (l.z - l.sz) * k; o.y = l.sy + (l.y - l.sy) * k * k; o.mesh.rotation.set(0.9, o.yaw, 0); o.mesh.rotation.order = 'YXZ'; if (l.t >= 1) { boom(o, 4.2); removeThing(i); continue; } } }
    if (o.k === 'bomb') { o.mesh.scale.setScalar(1 + Math.sin(o.t * 22) * 0.12 + o.t * 0.2); if (Math.random() < dt * 40) spark.add(o.x + 0.2, o.y + 1.4, o.z, 1, '#ffd21f', 1, 2, 0.6, 0.3); if (o.t > 1.25) { boom(o, 5.6); removeThing(i); continue; } }
    if (o.k === 'kela') { hitR = o.t > 0.5 ? 1.15 : 0; if (o.t > 30) { removeThing(i); continue; } }
    o.mesh.position.set(o.x, o.y, o.z);
    if (hitR) for (const p of players.values()) if (isMine(p.id) && (p.id !== o.by || o.k === 'kela' && o.t > 2) && p.s.mode !== S.DOWN && p.s.safe <= 0 && Math.hypot(p.s.x - o.x, p.s.z - o.z) < hitR && Math.abs(p.s.y + (o.k === 'kela' ? 0 : 1.4) - o.y) < 1.6) { S.knock(p.s, o.k, o.by, (n, d) => fx(p, n, d), o.k === 'chappal' ? Math.sin(o.yaw) * 6 : 0, o.k === 'chappal' ? Math.cos(o.yaw) * 6 : 0); send({ t: 'gone', id: o.id }); break; } }
}
// Things that happen to a rider this device is in charge of
function fx(p, n, d) {
  const a = p.s, m = p.id === me, f = far(a);
  if (n === 'down') { send({ t: 'down', by: p.id, who: p.id, why: d.why, kby: d.by ?? null }); if (m) { shake = 0.45; buzz(150); } }
  else if (n === 'block') { A.play('knock', f); if (m) note('Your umbrella blocked it!'); } else if (n === 'wobble') { if (m) { shake = 0.25; buzz(60); note(`${nm(d.by)} hit you. One more and you’re off!`); } p.fig?.talk(pick(LINES.wobble)); }
  else if (n === 'land') { if (d.hard || a.v > 14) { A.play('bounce', f); spark.add(a.x, a.y, a.z, 6, '#efe6ff', 3, 1.5, 0.9, 0.4); if (m && d.hard) shake = 0.15; } } else if (n === 'jump') A.play('jump', f); else if (n === 'hole') { A.play('bump', f); A.play('thud', f); if (m) shake = 0.2; } else if (n === 'wall') { A.play('knock', f); spark.add(a.x, a.y + 0.7, a.z, 6, '#ffd21f', 3, 2, 0.7, 0.3); if (m) shake = 0.12; }
  else if (n === 'scrape') { A.play('honk', f); A.play('knock', f); } else if (n === 'moo') A.play('moo', f); else if (n === 'mini' || n === 'pad' || n === 'tow') { A.play('zoom', f); if (m && n === 'tow') note('Slipstream!'); } else if (n === 'tier') { if (m) { A.play('box'); buzz(25); } } else if (n === 'drift') A.play('skid', f);
}
function punch(p) { const a = p.s; if (a.cool > 0 || a.mode === S.DOWN || T() < 0) return; const r = S.reach(a, other(p.id), a.jhadu > 0); a.punchN = (a.punchN + 1) % 1000; a.side = r ? r.side : p.id === me && Math.abs(a.steer) > 0.15 ? -Math.sign(a.steer) : -a.side; a.cool = r ? 0.5 : 0.65; A.play('punch', far(a)); if (r) { if (p.id === me) { shake = 0.12; buzz(35); } send({ t: 'hit', by: p.id, to: r.o.id, strong: a.jhadu > 0, side: r.side }); } }

// ---------- Controls ----------
const keys = new Set(); let steerPad = 0, brakePad = false, shake = 0, camYaw = 0, camBack = 7.6, ready = false, lastCount = 9, stuckT = 0;
addEventListener('keydown', e => { if (/INPUT/.test(e.target.tagName) || phase !== 'play') return; const k = e.code; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(k)) e.preventDefault(); if (e.repeat) return; keys.add(k); if (k === 'Space') punch(players.get(me)); if (k === 'KeyE' || k === 'KeyQ' || k === 'Enter') usePower(players.get(me)); if (k === 'KeyH') send({ t: 'honk' }); if (k === 'KeyG') { autoGas = !autoGas; note(autoGas ? 'Auto speed on' : 'Auto speed off'); } A.unlock(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); steerPad = 0; brakePad = false; });
{ let id = null, x0 = 0; const pad = $('pad'), knob = $('bar').querySelector('i'), mv = e => { if (e.pointerId !== id) return; const d = e.clientX - x0; if (d > 62) x0 = e.clientX - 62; if (d < -62) x0 = e.clientX + 62; steerPad = clamp((e.clientX - x0) / 48, -1, 1); knob.style.transform = `translateX(${steerPad * 52}px)`; }, up = e => { if (e.pointerId === id) { id = null; steerPad = 0; knob.style.transform = ''; } };
  pad.addEventListener('pointerdown', e => { A.unlock(); if (id !== null) return; id = e.pointerId; const b = $('bar').getBoundingClientRect(), on = e.clientX < b.right + 10 && e.clientY > b.top - 20; x0 = on ? b.left + b.width / 2 : e.clientX; try { pad.setPointerCapture(id); } catch {} mv(e); }); pad.addEventListener('pointermove', mv); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, up);
  const tap = (el, f, g) => { el.addEventListener('pointerdown', e => { e.preventDefault(); A.unlock(); try { el.setPointerCapture(e.pointerId); } catch {} f(); }); if (g) for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, g); }; tap($('tPunch'), () => punch(players.get(me))); tap($('tPow'), () => usePower(players.get(me))); tap($('tDrift'), () => (brakePad = true), () => (brakePad = false)); document.addEventListener('contextmenu', e => { if (phase === 'play') e.preventDefault(); }); }
let driven = null; const input = () => { if (driven) return { steer: driven.steer, gas: driven.gas, brake: driven.brake }; const l = keys.has('KeyA') || keys.has('ArrowLeft'), r = keys.has('KeyD') || keys.has('ArrowRight'); return { steer: (r ? 1 : 0) - (l ? 1 : 0) || steerPad, gas: autoGas || keys.has('KeyW') || keys.has('ArrowUp') || keys.has('ShiftLeft') || keys.has('ShiftRight'), brake: brakePad || keys.has('KeyS') || keys.has('ArrowDown') || keys.has('ShiftLeft') || keys.has('ShiftRight') }; };
const buzz = ms => { try { navigator.vibrate?.(ms); } catch {} };
let voices = []; try { const f = () => (voices = speechSynthesis.getVoices().filter(v => /^(hi|en)[-_]IN/i.test(v.lang))); f(); speechSynthesis.onvoiceschanged = f; } catch {}
function speak(t) { if (A.isMuted() || !voices.length) return; try { const u = new SpeechSynthesisUtterance(t); u.voice = voices.find(v => /^hi/i.test(v.lang)) || voices[0]; u.lang = u.voice.lang; u.rate = 1.25; u.pitch = 1.3; u.volume = 0.8; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} }

// ---------- Every frame ----------
const goalPoint = () => !G || G.st === 'none' ? PLACES[G?.pick || 0] : G.st === 'road' ? { x: G.x, z: G.z } : G.by === me && G.mode === 'deliver' ? PLACES[G.drop] : players.get(G.by)?.s || G;
function rescue(p) { if (live.track) { const a = p.s, q = live.track.at(a.p); Object.assign(a, { x: q.x, z: q.z, yaw: q.yaw, dir: q.yaw, y: ground(q.x, q.z, 9), v: 4, vy: 0, air: false, safe: 1.5 }); return; } const a = p.s, g = goalPoint(), r = routeFor({ x: a.okX, y: 0, z: a.okZ, yaw: a.yaw }, g.x, g.z), b = r[1] || r[0], c = r[2] || b; const bx = inside(b[0], b[1], 0.7) ? a.okX : b[0], bz = inside(b[0], b[1], 0.7) ? a.okZ : b[1]; Object.assign(a, { x: bx, z: bz, y: 0, v: 0, vy: 0, air: false, safe: 1.5 }); if (c !== b) a.yaw = a.dir = Math.atan2(c[0] - bx, c[1] - bz); }
function botGoal(id) { if (G.st === 'none') return PLACES[G.pick]; if (G.st === 'road') return G; if (G.by === id) { if (G.mode === 'deliver') return PLACES[G.drop]; const b = bots.get(id); if (!b.run || Math.hypot(b.run.x - players.get(id).s.x, b.run.z - players.get(id).s.z) < 12) b.run = pick(PLACES); return b.run; } const s = players.get(G.by)?.s; return s ? { x: s.x, z: s.z, foe: s } : G; }
function step(dt) {
  const t = T(); moveCars(t); if (phase !== 'play') return; for (const p of players.values()) { p.s.carry = G.st === 'held' && G.by === p.id; if (live.track) track(p); if (!isMine(p.id)) drift(p, dt); }
  if (t >= 0) { const wet = W.wet(); const run = (p, inp) => { const a = p.s; if (live.track) { inp.k = (inp.ai && !inp.pilot ? bots.get(p.id)?.k || 1 : 1) * rubber(p); if (a.vip > 0 || finOf(p)) { const b = p.pilot ||= { k: 1, lane: 0, skill: 0 }; const g = S.think(b, a, { race: live.track }, [], dt, t); g.k = inp.k * (finOf(p) ? 0.75 : 1); g.brake = false; b.rescue = false; inp = g; }
        for (const o of players.values()) if (o !== p && o.s.vip && a.vip <= 0 && Math.hypot(o.s.x - a.x, o.s.z - a.z) < 1.9) S.knock(a, 'vip', o.id, (n, d) => fx(p, n, d), Math.sin(o.s.yaw + 0.8) * 9, Math.cos(o.s.yaw + 0.8) * 9);
        const f = a.v > 14 && a.boost <= 0 && S.ahead(a, other(p.id), 13, 0.965); a.tow = f && f.s.v > 12 ? a.tow + dt : Math.min(a.tow, 0) + (a.tow < 0 ? dt : 0); if (a.tow > 0.9) { a.tow = -1.5; a.boost = 0.9; fx(p, 'tow'); } }
      S.step(a, inp, dt, t, wet, (n, d) => fx(p, n, d)); for (const o of players.values()) if (o !== p) S.shove(a, o.s);
      if (!a.held && a.mode === S.RIDE && a.vip <= 0) for (const b of boxes) if (boxOn(b) && Math.abs(b.x - a.x) < 1.5 && Math.abs(b.z - a.z) < 1.5 && Math.abs(b.y - a.y) < 1.8 && t - taken[b.i] > (live.track ? 4 : 7)) { a.held = live.track ? S.racePower(howFarBack(p)) : S.pickPower(a.carry); send({ t: 'box', by: p.id, i: b.i }); if (p.id === me) { A.play('box'); power(); } break; } const n = W.smash(a); if (n) A.play('knock', far(a)); };
    const p = players.get(me), inp = input(); run(p, inp); if (inp.gas && !inp.brake && Math.abs(mine.v) < 1.2 && mine.mode === S.RIDE) { if ((stuckT += dt) > 2.2) { stuckT = 0; rescue(p); } } else stuckT = 0;
    for (const [id, b] of bots) { const o = players.get(id); if (!o) continue; const i = S.think(b, o.s, live.track ? { race: live.track } : botGoal(id), other(id), dt, t); if (i.punch) punch(o); if (i.use) usePower(o); if (b.rescue) { b.rescue = false; rescue(o); } run(o, i); }
    things(dt); }
  hostTick(dt);
}
// How far round the circuit someone has ridden, in metres since the start line
function track(p) { const t = live.track, a = p.s, w = t.where(a.x, a.z, a.p), was = a.p; let d = w.s - ((a.p % t.len) + t.len) % t.len; d -= Math.round(d / t.len) * t.len; if (w.d < 40) a.p += d; if (isMine(p.id)) { p.lost = w.d > 20 && a.mode === S.RIDE ? (p.lost || 0) + 1 : 0; if (p.lost > 120) { p.lost = 0; rescue(p); if (p.id === me) big('Back on the circuit'); } } a.stack = clamp(G.n - Math.max(0, Math.floor(a.p / t.len)), 0, 5);
  const lap = Math.floor(a.p / t.len); if (p.id === me && lap > passed) { passed = lap; if (lap < G.n) { big(lap === G.n - 1 ? 'Last lap!' : `Parcel ${lap} delivered`); A.play('coin'); A.play('bell'); note(pick(HAPPY)); } spark.add(a.x, a.y + 3, a.z, 24, ['#ff2f7d', '#e0a050', '#ffd21f'], 5, 6, 1.2, 1); } }
const nth = n => n + (['th', 'st', 'nd', 'rd'][n] || 'th');
const v3 = new THREE.Vector3(), look = new THREE.Vector3(), pos = new THREE.Vector3(); let guideT = 0, hudT = 0, path = null;
function render(dt) {
  const t = T(); spark.update(dt); if (phase === 'play' && mine) {
    for (const p of players.values()) { p.fig?.update(p.s, dt, t + 100); if (p.fig && p.id !== me) p.fig.tag.visible = cam.position.distanceToSquared(p.fig.root.position) > 90; const s = p.s; if (s.mode !== S.DOWN && s.drifting) { const l = S.tier(s.drift); if (Math.random() < dt * (30 + l * 25)) spark.add(s.x - Math.sin(s.yaw) * 0.9, s.y + 0.15, s.z - Math.cos(s.yaw) * 0.9, 1 + (l > 0), ['#ffffff', '#3fc8ff', '#ff9a1f', '#ff3fb4'][l], 2 + l, 1.5 + l, 1 + l * 0.2, 0.4, 5); } if (s.boost > 0 && Math.random() < dt * 40) spark.add(s.x - Math.sin(s.yaw) * 1.6, s.y + 0.5, s.z - Math.cos(s.yaw) * 1.6, 1, ['#ffb02e', '#ff6a1f'], 1, 1, 1.2, 0.35); }
    // Chase camera
    const a = mine, lag = 1 - Math.exp(-(a.mode === S.DOWN ? 1 : 5.5) * dt); camYaw += Math.atan2(Math.sin(a.yaw - camYaw), Math.cos(a.yaw - camYaw)) * (ready ? lag : 1); const want = 7.4 + (a.boost > 0 ? 1.4 : 0); let d = want; if (a.y < 3) for (let k = 1; k <= want; k += 0.6) if (inside(a.x - Math.sin(camYaw) * k, a.z - Math.cos(camYaw) * k, 1.35) && k > 1.5) { d = Math.max(2.6, k - 0.6); break; } camBack += (d - camBack) * (1 - Math.exp(-(d < camBack ? 14 : 3) * dt));
    const y = 2.6 + camBack * 0.2 + (7.4 - Math.min(7.4, camBack)) * 0.5; v3.set(a.x - Math.sin(camYaw) * camBack, a.y + y, a.z - Math.cos(camYaw) * camBack); pos.lerp(v3, ready ? 1 : 1); pos.x = v3.x; pos.z = v3.z; look.set(a.x + Math.sin(camYaw) * 6, a.y + 1.75, a.z + Math.cos(camYaw) * 6); cam.position.copy(pos); shake = Math.max(0, shake - dt); if (shake > 0) { cam.position.x += (Math.random() - 0.5) * shake; cam.position.y += (Math.random() - 0.5) * shake; } cam.lookAt(look); ready = true;
    const f = fovBase + clamp((a.v - 12) * 0.5, 0, 5) + (a.boost > 0 ? 10 : 0); if (Math.abs(f - cam.fov) > 0.05) { cam.fov += (f - cam.fov) * (1 - Math.exp(-5 * dt)); cam.updateProjectionMatrix(); }
    if ((guideT -= dt) <= 0) { guideT = 0.3; const g = goalPoint(); if (live.track) { path = []; for (let u = 5; u < 120; u += 6) { const q = live.track.at(a.p + u); path.push([q.x, q.z]); } } else path = G.st === 'held' && G.by === me && G.mode === 'keep' ? null : routeFor(a, g.x, g.z); guideLine.set(path, goalCol(), (x, z) => ground(x, z, live.track ? 9 : a.y)); drawMini(); } guideLine.tick(t); marks(t);
    if ((hudT -= dt) <= 0) { hudT = 0.12; hud(t); } $('splat').style.opacity = Math.min(1, a.colour) * 0.93; $('lines').style.opacity = a.boost > 0 ? 1 : 0; A.engine(a.mode === S.DOWN ? 0 : a.v, true); A.beat(t > 0, a.carry); const tr = train(t); if (tr.on && Math.abs(a.x - RAIL) < 60 && Math.abs(tr.z - a.z) < 120 && Math.floor(t * 0.7) !== Math.floor((t - dt) * 0.7)) A.play('bell', Math.abs(a.x - RAIL) * 0.6); if (tr.on && Math.abs(a.x - RAIL) < 70 && Math.abs(tr.z - a.z) < 70 && (tr.z - a.z) * tr.d < 0 && Math.floor(t / 4) !== lastHorn) { lastHorn = Math.floor(t / 4); A.play('horn', Math.abs(a.x - RAIL)); }
    if (t < 0) { const c = Math.ceil(-t); if (c !== lastCount && c < 4) { lastCount = c; big(String(c), 0.8); A.play('beep'); } } else if (lastCount) { lastCount = 0; big('Go!', 0.8); A.play('go'); }
  } else menuView(dt);
  W.updateWorld(cam.position, phase === 'play' && mine ? mine : { x: MX, z: MZ }, t, dt, i => !boxOn(boxes[i]) || t - taken[i] < (live.track ? 4 : 7) && phase === 'play'); renderer.render(scene, cam);
}
let lastHorn = 0; const MX = -252, MZ = 150;
function menuView(dt) {
  for (const o of [parcel, beam, dropBeam, customer, marker, guideLine.mesh]) o.visible = false; if (!menuRider) { menuRider = new Rider('', look0, hat0, true, brand0); scene.add(menuRider.root); } const s = MS; s.x = MX; s.z = MZ; s.yaw = 0.35 + Math.sin(now() * 0.5) * 0.12; s.carry = true; menuRider.update(s, dt, now()); const w = innerWidth, h = innerHeight, wide = w > 700; cam.fov = 42; cam.updateProjectionMatrix(); cam.position.set(MX - 0.4, 2.5, MZ + 8.6); const o = wide ? (w > h * 1.9 || h < 560 ? 0 : 2.1) : 0; cam.lookAt(MX + o - 0.2, 2, MZ); cam.translateX(o ? 0 : 0);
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
let bigT, dist = 0; function big(s, l = 1.5) { $('mid').textContent = s; clearTimeout(bigT); bigT = setTimeout(() => ($('mid').textContent = ''), l * 1000); }
function note(s) { const d = document.createElement('div'); d.textContent = s; $('note').append(d); while ($('note').children.length > 2) $('note').firstChild.remove(); setTimeout(() => d.remove(), 3200); }
function hud(t) {
  $('pos').hidden = !live.track; if (live.track) { const L = racers(), r = L.findIndex(p => p.id === me), tr = live.track, lap = clamp(Math.floor(mine.p / tr.len) + 1, 1, G.n), up = L[r - 1], dn = L[r + 1], w = nth(r + 1), gap = (a, b) => Math.max(1, Math.round(a.s.p - b.s.p)); $('pos').firstElementChild.textContent = w.slice(0, -2); $('pos').lastElementChild.textContent = w.slice(-2); $('goal').style.setProperty('--g', '#ffd02e');
    const fin = finOf(players.get(me)), x = fin ? `Finished in ${clockOf(fin)}` : `Lap ${lap} of ${G.n}`, y = fin ? 'Waiting for the others' : up && !finOf(up) ? `${up.name} is ${gap(up, L[r])} m ahead` : dn ? `${dn.name} is ${gap(L[r], dn)} m behind` : tr.name; $('goal').firstElementChild.textContent = x; $('goal').lastElementChild.textContent = y; $('speed').firstElementChild.textContent = Math.round(Math.abs(mine.v) * 3.1); $('clock').textContent = G.end && !fin ? `Ends in ${Math.max(0, Math.ceil(G.end - t))}` : clockOf(Math.max(0, fin || t));
    const q = tr.at(mine.p), back = Math.cos(mine.yaw - q.yaw) < -0.35 && mine.mode === S.RIDE && t > 1; wrongT = back ? wrongT + 1 : 0; if (wrongT > 8) { big('Wrong way!', 0.6); } board(); return; }
  const g = goalPoint(), b = $('goal').firstElementChild, s = $('goal').lastElementChild; dist = path ? lengthOf(path) : Math.hypot(g.x - mine.x, g.z - mine.z); const m = ` · ${Math.round(dist / 5) * 5} m`; $('goal').style.setProperty('--g', goalCol());
  const [x, y] = G.st === 'none' ? ['Next parcel coming up', 'Grab a power on the way'] : G.st === 'road' ? [(G.fresh ? `Pick up: ${PLACES[G.pick].name}` : 'Parcel is on the road!') + m, `Inside: ${G.note}`] : G.by === me ? (G.mode === 'deliver' ? [`Deliver: ${PLACES[G.drop].name}` + m, 'Everyone’s after you. Don’t fall.'] : ['Keep the parcel!', 'Everyone’s after you. Don’t fall.']) : [`Stop ${nameOf(G.by)}!` + m, G.mode === 'deliver' ? `Heading for ${PLACES[G.drop].name}` : 'Two punches knock a rider off']; if (b.textContent !== x) b.textContent = x; if (s.textContent !== y) s.textContent = y;
  $('speed').firstElementChild.textContent = Math.round(Math.abs(mine.v) * 3.1); const left = Math.max(0, G.mode === 'keep' ? G.n * 60 - Math.max(0, t) : t); $('clock').textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}` + (G.mode === 'deliver' ? `  Parcel ${Math.max(1, G.num)}/${G.n}` : ''); if (host()) board();
}
let boardS = ''; function board() { if (!G || phase !== 'play') return; const L = live.track ? racers().map(p => ({ ...info(p), ...G.sc[p.id] })) : rank(G), s = JSON.stringify([L.map(p => [p.id, p.d, Math.floor(p.h), p.fin]), G.by]); if (s === boardS) return; boardS = s; $('board').replaceChildren(...L.map((p, z) => { const li = document.createElement('li'), i = document.createElement('i'), n = document.createElement('span'), b = document.createElement('b'); i.style.background = COL[p.look]; n.textContent = p.id === me ? 'You' : p.name; b.textContent = live.track ? z + 1 : G.mode === 'deliver' ? p.d : Math.floor(p.h) + 's'; if (live.track ? p.id === me : G.by === p.id) li.className = 'has'; li.append(i, n, b); return li; })); }
function power() { const k = mine?.held, P = k && S.POWERS[k]; $('tPow').textContent = P ? P.name : 'Power'; $('tPow').className = P ? '' : 'none'; $('pw').hidden = !P || isTouch; if (P) { $('pw').firstElementChild.textContent = P.name; $('pw').lastElementChild.textContent = `${P.say}. Press E.`; if (isTouch) note(`${P.name}: ${P.say.toLowerCase()}`); } }
// Small map
const mini = $('mini'), MW = 224, MK = MW / (B0.x1 - B0.x0), MH = Math.round((B0.z1 - B0.z0) * MK); mini.width = MW; mini.height = MH; const mapPic = document.createElement('canvas'); mapPic.width = MW; mapPic.height = MH; const mx = x => (x - B0.x0) * MK, mz = z => (z - B0.z0) * MK;
{ const g = mapPic.getContext('2d'); g.fillStyle = '#6d6884'; g.fillRect(0, 0, MW, MH); for (const b of blocks) { g.fillStyle = b.style === 'maidan' ? '#7fd64f' : { deco: '#ffd9a0', house: '#c8f0a8', fort: '#f0c98a', chawl: '#ffb39a', flats: '#bcd6ff', hotel: '#ffc0cf' }[b.style]; for (const p of b.parts.length ? b.parts : [b]) g.fillRect(mx(p.x0), mz(p.z0), (p.x1 - p.x0) * MK, (p.z1 - p.z0) * MK); } g.fillStyle = '#3d3752'; g.fillRect(mx(RAIL) - 1.5, 0, 3, MH); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(mx(FLY.x - FLY.w), mz(FLY.z0), FLY.w * 2 * MK, (FLY.z1 - FLY.z0) * MK); g.fillStyle = '#2fa8d8'; g.fillRect(0, 0, 3, MH); }
function drawMini() { const g = mini.getContext('2d'); g.drawImage(mapPic, 0, 0); const dot = (x, z, r, c, w = '#1d1630') => { g.beginPath(); g.arc(mx(x), mz(z), r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 2.5; g.strokeStyle = w; g.stroke(); }; if (live.track) { g.beginPath(); for (const [x, z] of live.track.pts) g.lineTo(mx(x), mz(z)); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 11; g.strokeStyle = '#1d1630'; g.stroke(); g.lineWidth = 7; g.strokeStyle = '#ffd02e'; g.stroke(); const q = live.track.at(0); dot(q.x, q.z, 4, '#e8262e', '#fff'); } else if (path) { g.beginPath(); for (const [x, z] of path) g.lineTo(mx(x), mz(z)); g.lineWidth = 6; g.strokeStyle = '#1d1630'; g.lineJoin = 'round'; g.stroke(); g.lineWidth = 3.4; g.strokeStyle = goalCol(); g.stroke(); }
  for (const p of players.values()) if (p.id !== me) dot(p.s.x, p.s.z, 5, COL[p.look]); if (G.mode === 'deliver' && G.st === 'held') dot(PLACES[G.drop].x, PLACES[G.drop].z, 7, '#35e07f'); if (G.st === 'road') dot(G.x, G.z, 7, '#ffd02e'); if (G.st === 'held' && G.by !== me) dot(G.x, G.z, 7, '#ff4438');
  g.save(); g.translate(mx(mine.x), mz(mine.z)); g.rotate(Math.PI - mine.yaw); g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#1d1630'; g.stroke(); g.restore(); }

// ---------- Screens ----------
const show = id => { for (const n of ['menu', 'lobby', 'results']) $(n).hidden = n !== id; }, fail = m => { $('err').textContent = m; $('err').hidden = false; busy(); show('menu'); };
const busy = b => { for (const i of ['create', 'join', 'solo']) $(i).disabled = !!b; $('create').textContent = b === 'create' ? 'Opening…' : 'Create a room'; $('join').textContent = b === 'join' ? 'Joining…' : 'Join room'; };
const chips = (id, L, cur, fn, off) => $(id).replaceChildren(...L.map(([v, n]) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', v === cur); b.disabled = !!off; b.onclick = () => fn(v); return b; }));
function drawMenu() {
  const re = () => { store.set('look', look0); store.set('hat', hat0); store.set('brand', brand0); menuRider?.dispose(); menuRider = null; drawMenu(); };
  chips('brands', BRANDS.map((b, i) => [i, b.name]), brand0, v => { brand0 = v; re(); }); chips('hats', HATS.map((h, i) => [i, h]), hat0, v => { hat0 = v; re(); });
  $('looks').replaceChildren(...LOOKS.map((l, i) => { const b = document.createElement('button'); b.style.background = `linear-gradient(135deg,${l.shirt} 52%,${l.shorts} 52%)`; b.setAttribute('aria-label', l.name); b.setAttribute('aria-pressed', i === look0); b.onclick = () => { look0 = i; re(); }; return b; }));
}
function drawLobby() {
  const h = host(), ch = o => { Object.assign(set, o); store.set('set', set); W.setMood(set.mood); net?.all({ t: 'set', set }); drawLobby(); }; $('lobbyT').textContent = solo ? 'Play against AI' : h ? 'Your room is open' : 'You’re in the room'; $('plate').hidden = $('copy').hidden = solo; $('plate').textContent = net?.code || ''; $('start').hidden = !h; $('wait').hidden = h;
  chips('sMode', [['race', 'Lap race'], ['deliver', 'One parcel'], ['keep', 'Keep it']], set.mode, v => ch({ mode: v, n: 3 }), !h); $('trBox').hidden = set.mode !== 'race'; chips('sTrack', tracks.map(t => [t.n, t.name]), set.track, v => ch({ track: v }), !h); $('modeT').textContent = set.mode === 'race' ? 'First to finish every lap wins. ' + tracks[set.track].say + '.' : set.mode === 'deliver' ? 'Take each parcel to its customer. Most deliveries wins.' : 'No customer. Hold the parcel longer than anyone else.'; $('lenT').textContent = set.mode === 'race' ? 'Laps' : set.mode === 'deliver' ? 'Parcels' : 'Minutes';
  chips('sLen', (set.mode === 'race' ? [1, 2, 3, 5] : set.mode === 'deliver' ? [1, 3, 5] : [3, 5, 7]).map(n => [n, String(n)]), set.n, v => ch({ n: v }), !h); chips('sMood', Object.entries(W.MOODS).map(([k, m]) => [k, m.name]), set.mood, v => ch({ mood: v }), !h); chips('sAi', [0, 1, 2, 3, 4, 5].map(n => [n, n ? String(n) : 'None']), set.ai, v => ch({ ai: v }), !h);
  $('roster').replaceChildren(...[...players.values()].filter(p => !isBot(p.id)).map(p => { const li = document.createElement('li'), i = document.createElement('i'), s = document.createElement('span'); i.style.background = COL[p.look]; s.textContent = p.name + (p.id === me ? ' (you)' : '') + ' · ' + BRANDS[p.brand].name; li.append(i, s); return li; }));
  const K = isTouch ? [['Left thumb', 'Slide to steer. You speed up by yourself.'], ['Punch', 'Hits the nearest rider. Two hits knock them off.'], ['Drift', 'Hold while turning. Sparks go blue, orange, pink: let go for a turbo.'], ['? boxes', 'Give you a power']] : [['W S A D', 'Ride and steer, or arrow keys'], ['Space', 'Punch. Two hits knock a rider off.'], ['Shift', 'Hold while turning to drift. Sparks go blue, orange, pink: let go for a turbo'], ['E', 'Use the power from a ? box'], ['H / G', 'Horn / auto speed']];
  $('how').replaceChildren(...K.flatMap(([a, b]) => { const x = document.createElement('b'), y = document.createElement('span'); x.textContent = a; y.textContent = b; return [x, y]; }));
}
const myName = () => { const n = $('name').value.trim().slice(0, 14) || 'Rider'; store.set('name', $('name').value.trim()); return n; }, self = id => ({ id, name: myName(), look: look0, hat: hat0, brand: brand0 });
const goFull = () => { if (!isTouch || q.has('test')) return; try { document.documentElement.requestFullscreen?.()?.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch {} }, awake = async () => { try { await navigator.wakeLock?.request('screen'); } catch {} };
function hideRide() { $('hud').hidden = $('touch').hidden = true; $('menuBtn').hidden = $('snd').hidden = phase !== 'play'; for (const p of players.values()) { p.fig?.dispose(); p.fig = null; } clearThings(); A.engine(0, false); try { speechSynthesis.cancel(); } catch {} }
function leave() { const n = net; net = null; phase = 'menu'; hideRide(); players.clear(); bots.clear(); mine = null; G = null; useTrack(null); W.dress(null); solo = false; n?.close(); busy(); $('err').hidden = true; show('menu'); }
function openLobby() { useTrack(null); W.dress(null); phase = 'lobby'; hideRide(); show('lobby'); for (const id of [...players.keys()]) if (isBot(id)) players.delete(id); drawLobby(); W.setMood(set.mood); }
$('solo').onclick = () => { A.unlock(); goFull(); awake(); solo = true; me = 0; players.clear(); if (!set.ai) set.ai = 3; setRoster([self(0)]); openLobby(); };
$('create').onclick = () => { A.unlock(); $('err').hidden = true; busy('create'); goFull(); awake(); hostRoom({ onOpen(n) { net = n; me = 0; solo = false; players.clear(); setRoster([self(0)]); busy(); openLobby(); }, onError: fail, onMessage: fromClient, onLeave(id) { const p = players.get(id); if (!p) return; if (G?.by === id && phase === 'play') dropParcel(id); note(`${p.name} left`); setRoster(roster().filter(x => x.id !== id)); net?.all({ t: 'roster', players: roster() }); } }); };
$('join').onclick = () => { A.unlock(); $('err').hidden = true; const code = cleanCode($('code').value); if (code.length !== 5) return fail('Room codes have 5 letters or numbers. Ask your host for theirs.'); busy('join'); goFull(); awake(); const s = self(0); net = joinRoom(code, { onOpen() { net.send(0, { t: 'join', v: VERSION, ...s }); }, onError(m) { net = null; fail(m); }, onMessage: fromHost, onLost(m) { leave(); fail(m); } }); };
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('join').click(); }); $('start').onclick = $('again').onclick = hostStart; $('leave').onclick = $('leave2').onclick = leave; $('lob').onclick = () => { net?.all({ t: 'lobby' }); openLobby(); }; $('snd').onclick = () => { $('snd').textContent = A.toggleMute() ? 'Muted' : 'Sound'; };
let sure = 0; $('menuBtn').onclick = () => { if (now() - sure < 2.5) { $('menuBtn').textContent = 'Leave'; leave(); } else { sure = now(); $('menuBtn').textContent = 'Sure?'; setTimeout(() => ($('menuBtn').textContent = 'Leave'), 2500); } };
$('copy').onclick = async () => { const web = /^https?:/.test(location.protocol), text = web ? `Join my Parcel Panga room: ${location.href.split('#')[0]}#${net.code}` : `Join my Parcel Panga room. Open the game and enter the code ${net.code}`; let ok = true; try { await navigator.clipboard.writeText(text); } catch { ok = false; const r = document.createRange(); r.selectNodeContents($('plate')); getSelection().removeAllRanges(); getSelection().addRange(r); } $('copy').textContent = ok ? 'Copied' : 'Press and hold the code to copy it'; setTimeout(() => ($('copy').textContent = 'Copy invite'), 2200); };

setInterval(() => { if (!net || phase !== 'play' || !mine) return; if (net.host) { for (const p of players.values()) if (isMine(p.id)) net.all({ t: 's', id: p.id, s: pack(p.s) }); } else net.send(0, { t: 's', s: pack(mine) }); }, 50);
setInterval(() => { if (net) net.host ? net.all({ t: 'k', T: T() }) : net.send(0, { t: 'k' }); }, 1000);

(async () => {
  try { await document.fonts.load('40px Lilita'); } catch {} W.initWorld(scene); spark = W.sparks(scene); guideLine = W.guide(scene); parcel = parcelMesh(); parcel.scale.setScalar(1.6); scene.add(parcel);
  const bm = (c, r) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 60, 20, 1, true).translate(0, 30, 0), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, fog: false })); scene.add(m); return m; }; beam = bm('#ffd02e', 1.4); dropBeam = bm('#35e07f', 5);
  marker = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.1, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ff4438', depthTest: false, fog: false })); marker.renderOrder = 5; scene.add(marker); const { model } = await import('./models.js'); customer = model('commuter1'); customer.scale.setScalar(1.35); scene.add(customer);
  $('name').value = store.get('name', ''); drawMenu(); if (location.hash.length > 4) { $('code').value = cleanCode(location.hash.slice(1)); } $('load').hidden = true; show('menu'); W.setMood(set.mood);
  let last = now(), slow = 0, fr = 0, shadows = true; const frame = () => { requestAnimationFrame(frame); const n = now(), raw = n - last, dt = Math.min(0.1, raw); last = n; for (let left = dt; left > 0.0001; left -= 1 / 60) step(Math.min(left, 1 / 60)); render(dt);
    if (phase === 'play' && raw < 0.25) { slow += raw; if (++fr === 90) { if (slow / 90 > 0.03) { if (shadows && isTouch) W.setShadows(shadows = false); else if (scale > 0.6) { scale = Math.max(0.6, scale * 0.82); resize(); } } slow = fr = 0; } } };
  if (q.has('test')) window.__pp = { drive(i) { driven = i; if (i.punch) punch(players.get(me)); if (i.use) usePower(players.get(me)); }, step, render, players, bots, get G() { return G; }, get mine() { return mine; }, get phase() { return phase; }, get me() { return me; }, T, S, renderer, keys, punch, usePower, power, cam, set, scene, tracks, live, racers, rubber, get list() { return list; }, skip: s => (t0 -= s) }; if (!q.has('noloop')) frame();
})();
