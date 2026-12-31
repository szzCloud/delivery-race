// Shapes and materials: soft cartoon shading (see shade.js) and thin ink outlines. Batch merges many shapes into a few draws, which keeps phones quick.
import * as THREE from 'three';
import { tex, tileSize } from './textures.js';
import { water } from './shade.js';
// kind: what the surface is, for shade.js. GLOSS: painted metal, WALL: a building with windows, ROAD, LAND, SELF: gives off its own light
export const toonMat = (o, kind) => { const m = new THREE.MeshToonMaterial(o); if (kind) Object.assign(m.defines ||= {}, kind); return m; };
const KIND = { puddle: { PUDDLE: 1 }, gloss: { GLOSS: '1.0' }, road: { ROAD: 1 }, wetroad: { ROAD: 1 }, grass: { LAND: 1 }, sand: { LAND: 1 }, paving: { LAND: 1 }, flats: { WALL: '2.0', WMIN: '.16', LIT: '1.5', DARKS: '.42' }, chawl: { WALL: '4.0', WMIN: '.13', LIT: '1.4', DARKS: '.42' }, gothic: { WALL: '4.0', WMIN: '.07', LIT: '1.5', DARKS: '.42' }, house: { WALL: '3.0', WMIN: '.16', LIT: '1.5', DARKS: '.42' }, shop: { WALL: '1.0', WMIN: '.2', LIT: '.8', DARKS: '.12' } };
const mats = {};
export const texMat = k => mats[k] ||= k === 'water' ? water() : toonMat({ map: k === 'gloss' ? null : tex(k), vertexColors: true }, KIND[k]);
export const ink = { value: new THREE.Vector2(1, 1) }, inkW = { value: 1.7 };
export const inkMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), res: ink, w: inkW },
  vertexShader: `#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
uniform vec2 res; uniform float w;
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <defaultnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
#include <project_vertex>
float t=min(w*2./res.y*gl_Position.w,.055*projectionMatrix[1][1]);
gl_Position.xy-=normalize(transformedNormal).xy*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*t;
#include <fog_vertex>
}`,
  fragmentShader: `#include <common>
#include <fog_pars_fragment>
void main(){ gl_FragColor=vec4(.021,.009,.045,1.);
#include <fog_fragment>
#include <colorspace_fragment>
}`,
});
// A box with soft edges: the light rolls over them, which is most of what makes small things look well made
export function rbox(w, h, d, r = Math.min(0.13, Math.min(w, h, d) * 0.28)) {
  const p = [], n = [], u = [], ix = [], S = [w / 2, h / 2, d / 2], id = {}, v = (ax, s) => { const o = [0, 0, 0]; for (let k = 0; k < 3; k++) o[k] = s[k] * (S[k] - (k === ax ? 0 : r)); id[ax + ':' + s] = p.length / 3; p.push(...o); n.push(...[0, 1, 2].map(k => k === ax ? s[k] : 0)); u.push((ax === 0 ? -s[2] * s[0] : ax === 1 ? s[0] : s[0] * s[2]) * 0.5 + 0.5, (ax === 1 ? -s[2] * s[1] : s[1]) * 0.5 + 0.5); }, sg = [-1, 1];
  for (let ax = 0; ax < 3; ax++) for (const a of sg) for (const b of sg) for (const c of sg) v(ax, [a, b, c]);
  const tri = (a, b, c) => { const P = i => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], A = P(a), B = P(b), C = P(c), e = B.map((q, k) => q - A[k]), f = C.map((q, k) => q - A[k]), x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; x[0] * (A[0] + B[0] + C[0]) + x[1] * (A[1] + B[1] + C[1]) + x[2] * (A[2] + B[2] + C[2]) > 0 ? ix.push(a, b, c) : ix.push(a, c, b); }, quad = (a, b, c, e) => { tri(a, b, c); tri(b, e, c); }, at = (ax, o) => id[ax + ':' + o], mk = (i, a, j, b, k, c) => { const o = []; o[i] = a; o[j] = b; o[k] = c; return o; };
  for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, k = (i + 2) % 3; for (const a of sg) quad(at(i, mk(i, a, j, -1, k, -1)), at(i, mk(i, a, j, 1, k, -1)), at(i, mk(i, a, j, -1, k, 1)), at(i, mk(i, a, j, 1, k, 1))); for (const a of sg) for (const b of sg) quad(at(i, mk(i, a, j, b, k, -1)), at(j, mk(i, a, j, b, k, -1)), at(i, mk(i, a, j, b, k, 1)), at(j, mk(i, a, j, b, k, 1))); } for (const a of sg) for (const b of sg) for (const c of sg) tri(at(0, [a, b, c]), at(1, [a, b, c]), at(2, [a, b, c]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.type = 'BoxGeometry'; return g;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b), cone = (r, h, n = 12) => new THREE.ConeGeometry(r, h, n), ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);

// Corner normals averaged over touching faces, so outlines stay closed on hard edges.
export function smoothNormals(g) {
  if (g.type === 'BoxGeometry') { const p = g.attributes.position, o = new Float32Array(p.count * 3), k = 1.25 / Math.sqrt(3); for (let i = 0; i < p.count; i++) o.set([Math.sign(p.getX(i)) * k, Math.sign(p.getY(i)) * k, Math.sign(p.getZ(i)) * k], i * 3); return o; } // most shapes are boxes, so take the quick way
  const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = key(i); let e = m.get(k); if (!e) m.set(k, e = { v: [0, 0, 0], seen: new Set() }); const s = `${n.getX(i).toFixed(1)},${n.getY(i).toFixed(1)},${n.getZ(i).toFixed(1)}`; if (!e.seen.has(s)) { e.seen.add(s); e.v[0] += n.getX(i); e.v[1] += n.getY(i); e.v[2] += n.getZ(i); } }
  for (let i = 0; i < p.count; i++) { const v = m.get(key(i)).v, l = Math.hypot(...v) || 1; out.set([v[0] / l * 1.25, v[1] / l * 1.25, v[2] / l * 1.25], i * 3); }
  return out;
}
const v = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color();
class Sink { constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  geo(inkOnly) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); if (!inkOnly) { g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); } g.setIndex(this.i); return g; } }
export class Batch {
  constructor(k = 'plain') { this.k = k; this.by = new Map(); this.ink = new Sink(); this.m = new THREE.Matrix4(); this.stack = []; }
  // Everything added until pop() is placed relative to this spot.
  at(x, y, z, ry = 0, s = 1) { this.stack.push(this.m); this.m = this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  // o: {t: texture name, r: [rx,ry,rz], s: [sx,sy,sz], ink: false to skip the outline, uv: 'own' keeps the shape's own mapping}
  add(g, color, x = 0, y = 0, z = 0, o = {}) {
    const k = o.t || this.k, M = this.m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), new THREE.Vector3(...(o.s || [1, 1, 1]))));
    let S = this.by.get(k); if (!S) this.by.set(k, S = new Sink()); nm.getNormalMatrix(M); col.set(color);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, sc = o.s || [1, 1, 1], ts = tileSize(k), base = S.p.length / 3, put = (sink, sn) => {
      const b0 = sink.p.length / 3; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); sink.p.push(v.x, v.y, v.z); if (sn) { v.set(sn[i * 3], sn[i * 3 + 1], sn[i * 3 + 2]); const l = v.length(); v.applyMatrix3(nm).normalize().multiplyScalar(l); } else v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); sink.n.push(v.x, v.y, v.z); }
      if (g.index) for (let i = 0; i < g.index.count; i++) sink.i.push(b0 + g.index.getX(i)); else for (let i = 0; i < P.count; i++) sink.i.push(b0 + i); };
    put(S);
    for (let i = 0; i < P.count; i++) {
      if (o.uv === 'own') S.u.push(U.getX(i), U.getY(i)); else if (o.uv === 'world') S.u.push(S.p[(base + i) * 3] / ts, -S.p[(base + i) * 3 + 2] / ts);
      else { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)), az = Math.abs(N.getZ(i)), X = P.getX(i) * sc[0], Y = P.getY(i) * sc[1], Z = P.getZ(i) * sc[2]; ay > ax && ay > az ? S.u.push(X / ts, Z / ts) : ax > az ? S.u.push(Z / ts, Y / ts) : S.u.push(X / ts, Y / ts); }
      S.c.push(col.r, col.g, col.b);
    }
    if (o.ink !== false) put(this.ink, smoothNormals(g));
    return this;
  }
  build(shadow = true) {
    const G = new THREE.Group(); for (const [k, s] of this.by) { const m = new THREE.Mesh(s.geo(), texMat(k)); m.castShadow = shadow; m.receiveShadow = true; G.add(m); }
    if (this.ink.p.length) { const m = new THREE.Mesh(this.ink.geo(true), inkMat); m.userData.ink = true; G.add(m); } return G;
  }
}
export const free = g => g.traverse(o => { if (o.geometry) o.geometry.dispose(); });
export const cloneOf = g => { const c = new THREE.Group(); for (const m of g.children) { const n = new THREE.Mesh(m.geometry, m.material); n.castShadow = m.castShadow; n.receiveShadow = m.receiveShadow; c.add(n); } return c; };
