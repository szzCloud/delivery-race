// Buildings and shop boards, shared by the city and the race circuits.
import * as THREE from 'three';
import { Batch, box, cyl, sph, cone } from './gfx.js';
import { canvasTex, INKC } from './textures.js';
import { rnd } from './city.js';
const H = Math.PI / 2;
// Shop boards: one picture holds them all
const SIGNS = ['CUTTING CHAI', 'RAJU MOBILE REPAIR', 'UDHAAR BAND HAI', 'PAPPU JUICE', 'BOMBAY HAIRCUT', 'VADA PAV KING', 'MONU XEROX', 'KAL AANA STORES', 'DIL SE DOSA', 'TINKU TAILORS', 'NO PARKING (PLS PARK)', 'CHOTU GARAGE', 'PAANI PURI POINT', 'SHARMA COACHING', 'LUCKY LAUNDRY', 'DO NOT HONK. HONK.', 'BHAJI ON THE BEACH', 'AUNTY’S TIFFIN', 'GUPTA HARDWARE', 'RENT: ASK UNCLE', 'KEEMA PAV HOUSE', 'DISCO DENTIST', 'FRESH-ISH FISH', 'PANGA ROAD'];
const SC = ['#e0245e', '#0f9bd7', '#ffd21f', '#12a150', '#ff6a1f', '#6a3fd0', '#ffffff', '#1d2a5b'], SF = ['#fff', '#fff', '#28183c', '#fff', '#fff', '#ffe14d', '#e0245e', '#ffd21f'];
let signMat; export const signs = () => signMat ||= new THREE.MeshBasicMaterial({ map: canvasTex(1024, 1024, g => { SIGNS.forEach((t, i) => { const x = (i % 3) * 341, y = (i / 3 | 0) * 128, k = t === 'PANGA ROAD' ? 2 : i % 8; g.fillStyle = SC[k]; g.fillRect(x + 2, y + 2, 337, 124); g.lineWidth = 7; g.strokeStyle = INKC; g.strokeRect(x + 5, y + 5, 331, 118); g.lineWidth = 3; g.strokeStyle = SF[k]; g.strokeRect(x + 15, y + 15, 311, 98); g.fillStyle = SF[k]; let s = 58; do g.font = `${s}px Lilita, sans-serif`; while (g.measureText(t).width > 290 && (s -= 2)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + 170, y + 66); }); }), side: THREE.DoubleSide });
export class Boards { constructor() { this.p = []; this.u = []; this.i = []; this.o = null; } // o: where the boards' building stands, [x, y, z, turn]
  // flat signs with their own picture
  add(i, x, y, z, ry, w, h) { if (this.o) { const [X, Y, Z, R] = this.o, k = Math.cos(R), q = Math.sin(R); [x, y, z, ry] = [X + x * k + z * q, y + Y, Z - x * q + z * k, ry + R]; } const b = this.p.length / 3, c = Math.cos(ry), s = Math.sin(ry), u0 = (i % 3) * 341 / 1024, v1 = 1 - (i / 3 | 0) / 8; for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(x + a * w / 2 * c, y + d * h / 2, z - a * w / 2 * s); this.u.push(u0 + (a + 1) / 2 * 0.332, v1 - (1 - d) / 2 * 0.124); } this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); return new THREE.Mesh(g, signs()); } }

export const flat = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-H), PASTEL = ['#ffd9a0', '#ffb3b8', '#b8e6d4', '#bcdcff', '#fff0b8', '#e3c8ff', '#ffc9a3', '#c8f0a8'], BOLD = ['#ff9a5a', '#58c4b0', '#ffce4a', '#f27f93', '#7fb2f0', '#a9d86a', '#c295ee'];
export const pick = a => a[(rnd() * a.length) | 0];
// One building on its lot. sides lists which walls face a street: [centre x, centre z, turn, width]
export function building(B, S, style, cx, cz, w, d, sides) {
  const deep = { t: 'stone' }; let h, c, t;
  if (style === 'flats') { h = 21 + rnd() * 26; c = pick(PASTEL); t = 'flats'; } else if (style === 'chawl') { h = 9.6 + (rnd() * 2 | 0) * 4; c = pick(BOLD); t = 'chawl'; } else if (style === 'fort') { h = 13 + (rnd() * 2 | 0) * 5; c = pick(['#f3cf94', '#e8b98a', '#f0dcb8', '#d9c2a0']); t = 'gothic'; } else if (style === 'hotel') { h = 19; c = '#f2d3a8'; t = 'gothic'; }
  else if (style === 'house') { h = 6 + rnd() * 2; c = pick(PASTEL); t = 'plain'; } else { h = 13 + rnd() * 5; c = pick(PASTEL); t = 'flats'; }
  B.add(box(w, h, d), c, cx, h / 2, cz, { t });
  if (style === 'house') { B.add(new THREE.CylinderGeometry(0, 0.72, 1, 4, 1).rotateY(H / 2), pick(['#c4553f', '#a8483a', '#d9774a']), cx, h + 2, cz, { s: [w * 1.02, 4, d * 1.02], t: 'plain' }); }
  else { B.add(box(w + 0.7, 0.7, d + 0.7), style === 'chawl' ? '#a8583c' : style === 'fort' || style === 'hotel' ? '#a96a45' : '#fff6e4', cx, h + 0.2, cz, style === 'chawl' ? { t: 'tin' } : {}); if (style === 'deco') for (const y of [5.4, 9.4]) B.add(box(w + 0.5, 0.35, d + 0.5), pick(['#ffffff', '#ff8fa8', '#46b8c8']), cx, y, cz, { ink: false });
    if (style !== 'fort' && style !== 'hotel') { const tx = cx + (rnd() - 0.5) * w * 0.5, tz = cz + (rnd() - 0.5) * d * 0.5; B.add(cyl(1.1, 1.2, 1.9, 10), pick(['#28243a', '#2f8fe0', '#28243a']), tx, h + 1.5, tz); }
    if (style === 'fort' && rnd() < 0.5 || style === 'hotel') { B.add(cyl(2.2, 2.2, 5, 10), c, cx, h + 2.6, cz); style === 'hotel' ? B.add(sph(2.6, 14, 8), '#c4473d', cx, h + 5.2, cz, { s: [1, 1.1, 1] }) : B.add(cone(2.9, 4.5, 8), '#8f4a3c', cx, h + 7.3, cz); }
    if (style === 'flats' && rnd() < 0.4) { const s = sides[0]; if (s) { const y = h + 4; for (const k of [-1, 1]) B.add(cyl(0.12, 0.12, 5, 5), '#5a5470', s[0] + Math.cos(s[2]) * k * 3.4 - Math.sin(s[2]) * 1.5, h + 2.4, s[1] - Math.sin(s[2]) * k * 3.4 - Math.cos(s[2]) * 1.5); S.add((rnd() * 23) | 0, s[0] - Math.sin(s[2]) * 1.35, y, s[1] - Math.cos(s[2]) * 1.35, s[2], 10, 3.8); } } }
  for (const [x, z, r, len] of sides) { const nx = Math.sin(r), nz = Math.cos(r), ax = Math.cos(r), az = -Math.sin(r);
    if (style === 'house') { const n = Math.max(1, Math.round(len / 11)); for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * len / n; B.add(new THREE.PlaneGeometry(len / n - 0.4, h - 0.3), c, x + ax * u + nx * 0.06, h / 2, z + az * u + nz * 0.06, { r: [0, r, 0], t: 'house', uv: 'own', ink: false }); } continue; }
    if (style === 'hotel') { B.add(box(len * 0.9, 0.3, 1), '#c4473d', x + nx * 0.5, 4.9, z + nz * 0.5, { r: [0, r, 0] }); continue; }
    const n = Math.max(1, Math.floor(len / 5.8)), W = len / n; for (let k = 0; k < n; k++) { const u = (k - (n - 1) / 2) * W, X1 = x + ax * u, Z1 = z + az * u, q = rnd();
      B.add(new THREE.PlaneGeometry(W - 0.2, 4.5), pick(['#ffffff', '#ffdfe8', '#fff0c4', '#dff5e4', '#e4dcff']), X1 + nx * 0.06, 2.25, Z1 + nz * 0.06, { r: [0, r, 0], t: 'shop', uv: 'own', ink: false });
      if (q < 0.62) S.add((rnd() * 23) | 0, X1 + nx * 0.3, 5.1, Z1 + nz * 0.3, r, W - 0.7, 1.45); if (q > 0.5) B.add(box(W - 0.4, 0.14, 1.2), pick(BOLD), X1 + nx * 0.6, 3.75, Z1 + nz * 0.6, { r: [0.28, r, 0] }); } }
}
