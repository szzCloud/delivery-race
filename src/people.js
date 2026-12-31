// The crowd: hundreds of cartoon people drawn in two calls. A small shader waves their arms, films on their phones, dances and dives.
import * as THREE from 'three';
import { inkW, ink, smoothNormals } from './gfx.js';
const H = Math.PI / 2, SKIN = ['#c98a5b', '#a8693f', '#dba274', '#8f5b38', '#e8b48a'], SHIRT = ['#ff4a3d', '#ffb400', '#00b4d8', '#ff5a9e', '#4fd15c', '#9a5bf0', '#ffffff', '#ff7a1a', '#2f9fe8', '#ffe14d', '#17a673', '#e6356f'], PANTS = ['#3f3a5c', '#6a3fd0', '#2f3a63', '#e6356f', '#ffffff', '#17a673', '#7a4a2a', '#ff8a2b'];
export const CHEER = 0, FILM = 1, WATCH = 2, DANCE = 3;
// part: 0 skin, 1 shirt, 2 trousers, 3 hair, 4 white, 5 dark, 6 phone. limb: 0 body, 1 left arm, 2 right arm, 3 left leg, 4 right leg
function person() {
  const P = [], N = [], S = [], A = [], I = [], add = (g, part, limb, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(sx, sy, sz)), nm = new THREE.Matrix3().getNormalMatrix(m), sn = smoothNormals(g), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), b = P.length / 3;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); v.set(sn[i * 3], sn[i * 3 + 1], sn[i * 3 + 2]).applyMatrix3(nm).normalize(); S.push(v.x, v.y, v.z); A.push(part, limb); } if (g.index) for (let i = 0; i < g.index.count; i++) I.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) I.push(b + i); };
  const c = (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n), s = (r, a = 8, b = 6) => new THREE.SphereGeometry(r, a, b);
  add(c(0.22, 0.27, 0.72, 8), 1, 0, 0, 1.12, 0); add(s(0.225), 1, 0, 0, 1.46, 0, 1, 0.5, 1); add(s(0.25, 9, 7), 0, 0, 0, 1.84, 0, 1, 1.15, 1); add(new THREE.SphereGeometry(0.27, 8, 4, 0, 7, 0, 1.5), 3, 0, 0, 1.92, -0.03, 1, 1.05, 1);
  for (const k of [-1, 1]) { add(s(0.085, 6, 5), 4, 0, k * 0.1, 1.88, 0.2); add(s(0.038, 5, 4), 5, 0, k * 0.085, 1.88, 0.275); const a = k > 0 ? 1 : 2, l = k > 0 ? 3 : 4; add(c(0.075, 0.06, 0.62, 5), 0, a, k * 0.29, 1.12, 0); add(s(0.09, 6, 5), 0, a, k * 0.29, 0.8, 0); add(c(0.1, 0.095, 0.26, 6), 1, a, k * 0.29, 1.34, 0); add(c(0.11, 0.08, 0.78, 6), 2, l, k * 0.12, 0.42, 0); add(new THREE.BoxGeometry(0.14, 0.1, 0.28), 5, l, k * 0.12, 0.05, 0.05); }
  add(s(0.09, 7, 5), 5, 0, 0, 1.7, 0.2, 1, 0.8, 0.5); add(new THREE.BoxGeometry(0.17, 0.3, 0.04), 6, 2, -0.29, 0.74, 0.02, 1, 1, 1, H);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('soft', new THREE.Float32BufferAttribute(S, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); return g;
}
const VERT = `#include <common>
#include <fog_pars_vertex>
attribute vec3 soft; attribute vec2 kind; attribute vec4 iA; attribute vec3 cSkin; attribute vec3 cShirt; attribute vec3 cPants;
uniform float time; uniform vec2 res; uniform float w; varying vec3 vC; uniform vec3 uSun,uKey,uFill,uRim;
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
void main(){
  vec3 p=position, n=normal, q=soft; float ph=iA.x*6.283, mood=iA.y, leap=iA.z, part=kind.x, limb=kind.y, t=time*(6.5+iA.x*2.)+ph;
  if(part>5.5 && abs(mood-1.)>.5) p=vec3(-.29,1.1,0.);
  if(limb>.5 && limb<2.5){ float k=limb<1.5?1.:-1.; vec3 o=vec3(k*.27,1.42,0.); float az=k*(.12), ax=0.;
    if(mood<.5) az=k*(2.55+sin(t*1.6+k)*.5); else if(mood<1.5) { ax=-1.45+sin(t*.3)*.08; az=-k*.35; } else if(mood<2.5) { ax=.5; az=-k*.18; } else { az=k*(1.7+sin(t*1.3+k*1.57)*.9); ax=-.5; }
    if(leap>.01){ az=mix(az,k*(1.9+sin(time*34.+k)*.9),leap); ax=mix(ax,sin(time*29.+k*2.)*.7,leap); }
    mat2 X=rot(ax), Z=rot(az); vec3 d=p-o; d.yz=X*d.yz; d.xy=Z*d.xy; p=o+d; n.yz=X*n.yz; n.xy=Z*n.xy; q.yz=X*q.yz; q.xy=Z*q.xy; }
  else if(limb>2.5){ float k=limb<3.5?1.:-1.; vec3 o=vec3(k*.12,.8,0.); float ax=0., az=0.; if(mood>2.5) ax=sin(t+k*1.57)*.55; if(leap>.01){ ax=mix(ax,sin(time*31.+k*1.57)*1.1,leap); az=k*.5*leap; } mat2 X=rot(ax), Z=rot(az); vec3 d=p-o; d.yz=X*d.yz; d.xy=Z*d.xy; p=o+d; n.yz=X*n.yz; q.yz=X*q.yz; }
  float hop = mood<.5 ? abs(sin(t*.8))*.34 : mood>2.5 ? abs(sin(t))*.26 : 0.; p.y+=hop*(1.-leap);
  if(mood>2.5){ mat2 Z=rot(sin(t)*.16*(1.-leap)); p.xy=Z*p.xy; }
  vC = part<.5 ? cSkin : part<1.5 ? cShirt : part<2.5 ? cPants : part<3.5 ? vec3(.05,.02,.035) : part<4.5 ? vec3(1.) : vec3(.03,.012,.05);
  mat3 im=mat3(instanceMatrix); vec4 mvPosition=viewMatrix*(instanceMatrix*vec4(p,1.)); gl_Position=projectionMatrix*mvPosition;
#ifdef INK
  vec3 nn=normalize(mat3(viewMatrix)*(im*q)); float tt=min(w*2./res.y*gl_Position.w,.05*projectionMatrix[1][1]); gl_Position.xy+=nn.xy*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*tt;
#else
  vec3 wn=normalize(im*n); vec3 ey=normalize(cameraPosition-(instanceMatrix*vec4(p,1.)).xyz); vC=vC*(uKey*smoothstep(-.04,.3,dot(wn,uSun))+uFill*(.75+.4*wn.y))+vC*uRim*pow(clamp(1.-dot(wn,ey),0.,1.),2.5)*.7;
#endif
#include <fog_vertex>
}`;
const FRAG = `#include <common>
#include <fog_pars_fragment>
varying vec3 vC; 
void main(){
#ifdef INK
 gl_FragColor=vec4(.021,.009,.045,1.);
#else
 gl_FragColor=vec4(vC,1.);
#endif
#include <fog_fragment>
#include <colorspace_fragment>
}`;
export class People {
  constructor(scene, max = 150) {
    const base = person(), g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of ['position', 'normal', 'soft', 'kind']) g.setAttribute(k, base.attributes[k]);
    this.at = {}; for (const [k, n] of [['iA', 4], ['cSkin', 3], ['cShirt', 3], ['cPants', 3]]) { const a = this.at[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    const U = () => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time: this.time, tint: this.tint, res: ink, w: inkW }); this.time = { value: 0 }; this.tint = { value: new THREE.Color('#fff') };
    this.mesh = [0, 1].map(i => { const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ fog: true, uniforms: U(), defines: i ? { INK: 1 } : {}, side: i ? THREE.BackSide : THREE.FrontSide, vertexShader: VERT, fragmentShader: FRAG }), max); m.frustumCulled = false; m.count = 0; scene.add(m); return m; }); this.mesh[1].instanceMatrix = this.mesh[0].instanceMatrix; this.max = max; this.list = []; this.shown = []; this.t = 0;
  }
  // list: {x, y, z, yaw, mood, k: 0..1 decides the looks, s: metres round the lap, road: true if they stand on the road and must jump clear}
  set(list) { this.list = list; for (const p of list) { p.leap = p.spin = 0; p.x = p.x0 ??= p.x; p.z = p.z0 ??= p.z; p.y = p.y0 ??= p.y; p.lt = -1; p.size ??= 0.92 + (p.k * 7 % 1) * 0.2; } this.shown = []; this.t = 0; for (const m of this.mesh) m.count = 0; }
  put(p, i) { M.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(E.set(p.pitch || 0, p.yaw, p.spin || 0)), O.setScalar(p.size)); this.mesh[0].setMatrixAt(i, M); this.at.iA.setXYZW(i, p.k, p.mood, p.leap, 1); }
  // near(p): how far away someone is, for choosing who to draw
  update(dt, time, near, riders, say) {
    this.time.value = time % 1000; if ((this.t -= dt) <= 0) { this.t = 0.3; this.shown = this.list.map(p => [near(p), p]).filter(e => e[0] < 120).sort((a, b) => a[0] - b[0]).slice(0, this.max).map(e => e[1]); this.shown.forEach((p, i) => { this.put(p, i); C.set(SKIN[(p.k * 97 | 0) % 5]); this.at.cSkin.setXYZ(i, C.r, C.g, C.b); C.set(p.shirt || SHIRT[(p.k * 331 | 0) % 12]); this.at.cShirt.setXYZ(i, C.r, C.g, C.b); C.set(PANTS[(p.k * 577 | 0) % 8]); this.at.cPants.setXYZ(i, C.r, C.g, C.b); }); this.mesh[0].count = this.shown.length; this.mesh[1].count = Math.min(20, this.shown.length); for (const k in this.at) this.at[k].needsUpdate = true; this.mesh[0].instanceMatrix.needsUpdate = true; }
    let moved = false; for (const [i, p] of this.shown.entries()) if (p.road) {
      if (p.lt < 0) { for (const r of riders) { const dx = p.x - r.x, dz = p.z - r.z, d = Math.hypot(dx, dz); if (d > 26 || Math.abs(r.y - p.y) > 2 || Math.abs(r.v) < 4) continue; const f = (dx * Math.sin(r.dir) + dz * Math.cos(r.dir)), l = dx * Math.cos(r.dir) - dz * Math.sin(r.dir); if (f > -1 && f / Math.abs(r.v) < 0.62 && Math.abs(l) < 3) { p.lt = 0; const way = p.out ?? (l > 0 ? 1 : -1), D = 3.2 + Math.random() * 1.6; p.lx = Math.cos(r.dir) * (l >= 0 ? 1 : -1) * D; p.lz = -Math.sin(r.dir) * (l >= 0 ? 1 : -1) * D; p.tw = way * (Math.random() < 0.5 ? 1 : -1); p.high = 2.4 + Math.random() * 1.8; say?.(p); break; } } }
      if (p.lt >= 0) { p.lt += dt; const u = p.lt / 0.85; moved = true; if (u < 1) { p.leap = Math.min(1, u * 6); p.x = p.x0 + p.lx * u; p.z = p.z0 + p.lz * u; p.y = p.y0 + 4 * p.high * u * (1 - u); p.spin = p.tw * u * 6.283; } else if (p.lt < 5.5) { p.leap = Math.max(0, 1 - (u - 1) * 4); p.spin = 0; p.y = p.y0; } else { const k = Math.min(1, (p.lt - 5.5) / 1.6); p.x = p.x0 + p.lx * (1 - k); p.z = p.z0 + p.lz * (1 - k); p.y = p.y0 + Math.abs(Math.sin(k * 16)) * 0.3; if (k >= 1) { p.lt = -1; p.y = p.y0; p.leap = 0; } } this.put(p, i); }
    } if (moved) { this.at.iA.needsUpdate = true; this.mesh[0].instanceMatrix.needsUpdate = true; }
  }
}
const M = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), O = new THREE.Vector3(), C = new THREE.Color();
