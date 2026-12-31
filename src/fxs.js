// Cartoon effects: comic-book words, shock rings, rainbow trails, fireworks.
import * as THREE from 'three';
import { canvasTex, INKC } from './textures.js';
import { hot, patch } from './shade.js';
const PAIR = [['#ffd21f', '#e8262e'], ['#ff2f7d', '#ffffff'], ['#2fc6f0', '#ffe14d'], ['#ffffff', '#ff5a1f'], ['#35d07f', '#ffffff'], ['#8a4be8', '#ffe14d']], bank = {};
function wordTex(text, c) { return bank[text + c] ||= canvasTex(512, 256, g => {
  const [a, b] = PAIR[c]; g.translate(256, 128); g.beginPath(); for (let i = 0; i <= 28; i++) { const t = i / 28 * 6.2832, r = i % 2 ? 0.74 : 1 - (i * 37 % 5) * 0.035; g.lineTo(Math.cos(t) * 246 * r, Math.sin(t) * 120 * r); } g.closePath(); g.fillStyle = a; g.fill(); g.lineWidth = 11; g.strokeStyle = INKC; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#ffffff'; g.save(); g.scale(0.9, 0.88); g.stroke(); g.restore();
  let s = 104; do g.font = `${s}px Lilita, sans-serif`; while (g.measureText(text).width > 370 && (s -= 4)); g.rotate(-0.07); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 20; g.strokeStyle = INKC; g.strokeText(text, 0, 6); g.fillStyle = b; g.fillText(text, 0, 6); }); }
export function makeFx(scene) {
  const words = Array.from({ length: 12 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, depthWrite: false, fog: false, transparent: true })); s.visible = false; s.renderOrder = 8; scene.add(s); return { s, t: 9, l: 1 }; }); let wi = 0;
  const ringG = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), rings = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(ringG, hot(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending }), 1.5)); m.visible = false; m.renderOrder = 2; scene.add(m); return { m, t: 9, l: 1, r: 1 }; }); let ri = 0;
  return {
    word(text, x, y, z, size = 3.4, c = (Math.random() * 6) | 0, life = 0.9, on = null) { const w = words[wi++ % words.length]; w.s.material.map = wordTex(text, c); w.s.material.needsUpdate = true; w.s.position.set(x, y, z); w.t = 0; w.l = life; w.k = size; w.y = y; w.on = on; w.h = on ? y - on.y : 0; w.s.material.rotation = (Math.random() - 0.5) * 0.45; w.s.visible = true; },
    ring(x, y, z, r = 4, col = '#ffffff', life = 0.45, tilt = 0, yaw = 0) { const o = rings[ri++ % rings.length]; o.m.position.set(x, y, z); o.m.rotation.set(tilt, yaw, 0, 'YXZ'); o.m.material.color.set(col); o.r = r; o.l = life; o.t = 0; o.m.visible = true; },
    // cam keeps words from filling the screen as you ride past them. on: a rider the word stays with
    update(dt, cam) {
      for (const w of words) if (w.s.visible) { w.t += dt; const u = w.t / w.l; if (u >= 1) { w.s.visible = false; continue; } const p = Math.min(1, w.t / 0.13), k = w.k * (p < 1 ? p * (2.3 - 1.3 * p) * 1.12 : 1 + Math.max(0, 0.12 - (w.t - 0.13) * 0.8)) * (u > 0.8 ? 1 - (u - 0.8) * 3 : 1); if (w.on) w.s.position.set(w.on.x, w.on.y + w.h + u * 0.8, w.on.z); else w.s.position.y = w.y + u * 1.6; const d = cam.distanceTo(w.s.position), q = Math.min(1, d / 13); w.s.scale.set(k * q * 2, k * q, 1); w.s.material.opacity = Math.min(1, Math.max(0, (d - 3.5) / 3)) * (u > 0.8 ? (1 - u) * 5 : 1); }
      for (const o of rings) if (o.m.visible) { o.t += dt; const u = o.t / o.l; if (u >= 1) { o.m.visible = false; continue; } const k = o.r * (0.15 + 0.85 * (1 - (1 - u) ** 2)); o.m.scale.set(k, k, k); o.m.material.opacity = (1 - u) ** 1.5 * 0.8 * Math.min(1, Math.max(0.12, Math.abs(cam.distanceTo(o.m.position) - k * 0.93) / 6)); }
    },
  };
}
// A ribbon that streams out behind a rider. kinds of boost have their own colours
export const FLAME = [['#ffb02e', '#ff6a1f', '#ffffff'], ['#3fc8ff', '#2f7dff', '#ffffff'], ['#ff9a1f', '#ff4a1f', '#ffe14d'], ['#ff3fb4', '#b03fff', '#ffffff'], ['#ffe14d', '#ff2f7d', '#ffffff'], ['#35e07f', '#2fc6f0', '#ffe14d'], ['#ff3a1f', '#ffd21f', '#ffffff']];
// Soft at the edges, white-hot in the middle
const trail = m => patch(m, 'trail', s => { s.vertexShader = 'attribute float side; varying float vSd;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSd=side;'); s.fragmentShader = 'varying float vSd;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'float e=clamp(1.-vSd*vSd,0.,1.); outgoingLight=outgoingLight*2.2+vec3(1.4)*pow(e,8.)*diffuseColor.a; diffuseColor.a*=e*e;\n#include <opaque_fragment>'); });
export class Ribbon {
  constructor(scene, w = 0.5) { const n = this.n = 26, g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 6); this.c = new Float32Array(n * 8); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('side', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => i % 2 ? 1 : -1), 1)); const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(ix); this.m = new THREE.Mesh(g, trail(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }))); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 2; scene.add(this.m); this.pts = []; this.w = w; this.heat = 0; this.t = 0; }
  update(dt, on, x, y, z, lx, lz, cols) {
    this.heat += ((on ? 1 : 0) - this.heat) * (1 - Math.exp(-(on ? 14 : 5) * dt)); if (this.heat < 0.03) { this.m.visible = false; this.pts.length = 0; return; } this.t += dt; if (!this.pts.length || this.t > 0.022) { this.t = 0; this.pts.unshift([x, y, z, lx, lz]); if (this.pts.length > this.n) this.pts.pop(); } this.pts[0] = [x, y, z, lx, lz]; const N = this.pts.length;
    for (let i = 0; i < this.n; i++) { const q = this.pts[Math.min(i, N - 1)], u = i / (this.n - 1), w = this.w * (1 - u * 0.75) * this.heat; this.p.set([q[0] + q[3] * w, q[1] + Math.sin(u * 9 - performance.now() * 0.02) * 0.08, q[2] + q[4] * w, q[0] - q[3] * w, q[1], q[2] - q[4] * w], i * 6); C.set(cols[Math.min(cols.length - 1, (u * cols.length) | 0)]); const a = (1 - u) ** 1.6 * 0.8 * this.heat; this.c.set([C.r, C.g, C.b, a, C.r, C.g, C.b, a], i * 8); }
    this.m.visible = N > 1; this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
  }
  dispose() { this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); }
}
const C = new THREE.Color();
