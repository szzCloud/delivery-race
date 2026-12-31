// The finish: glow around bright things, film-like contrast and colour, speed blur and a soft vignette.
import * as THREE from 'three';
import { pass, flatCam } from './sky.js';
import { U } from './shade.js';
const V2 = () => ({ value: new THREE.Vector2() }), T = () => ({ value: null }), N = v => ({ value: v });
export class Post {
  constructor(renderer, touch) {
    this.r = renderer; const E = renderer.extensions, gl = renderer.getContext(); const want = touch ? 2 : 4, kinds = [];
    if (E.has('EXT_color_buffer_float')) kinds.push([{ type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat }, gl.R11F_G11F_B10F]); // half the memory traffic, which phones feel
    kinds.push([{ type: THREE.HalfFloatType }, gl.RGBA16F]); this.ok = false;
    // Phones differ in what they can draw into, so try each kind on a tiny picture first. If none works, the game draws straight to the screen
    const works = (kind, samples) => { const t = new THREE.WebGLRenderTarget(8, 8, { ...kind, samples }); while (gl.getError()); renderer.setRenderTarget(t); renderer.clear(); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && !gl.getError(); renderer.setRenderTarget(null); t.dispose(); return ok; };
    for (const [kind, f] of kinds) { const n = Math.min(want, gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES)?.[0] || 0); if (!works(kind, 0)) continue; this.kind = kind; this.samples = n && works(kind, n) ? n : 0; this.ok = true; break; }
    this.on = this.ok; if (!this.ok) return;
    this.n = touch ? 5 : 6; this.blur = 0; this.blurOn = true; this.w = this.h = 0;
    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ return texture2D(t,v+o*px).rgb; }
      void main(){ vec3 c=s(vec2(0))*.25+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;
      if(!(dot(c,vec3(1.))<1e5)) c=vec3(0.); if(first>.5){ c=min(c,vec3(12.)); float b=max(c.r,max(c.g,c.b)); float k=clamp(b-.72,0.,.56); k=k*k/1.13; c*=max(k,b-1.)/max(b,.0001); } gl_FragColor=vec4(c,1.); }`, { t: T(), px: V2(), first: N(0) });
    this.up = pass(`uniform sampler2D t; uniform vec2 px; uniform float k; vec3 s(vec2 o){ return texture2D(t,v+o*px).rgb; }
      void main(){ gl_FragColor=vec4((s(vec2(0))*4.+(s(vec2(-1,0))+s(vec2(1,0))+s(vec2(0,-1))+s(vec2(0,1)))*2.+s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))/16.*k,1.); }`, { t: T(), px: V2(), k: N(1) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.g = { t: T(), b: T(), uNoise: U.uNoise, glow: N(0.6), expo: N(1), con: N(1.1), sat: N(1.12), lo: { value: new THREE.Color() }, hi: { value: new THREE.Color() }, vig: N(0.35), blur: N(0), asp: N(1) };
    this.end = pass(`uniform sampler2D t,b,uNoise; uniform float glow,expo,con,sat,vig,blur,asp; uniform vec3 lo,hi;
      vec3 film(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 c=v-vec2(.5,.47); float r=length(c*vec2(min(asp,1.6),1.)); vec3 col; vec4 nz=texture2D(uNoise,gl_FragCoord.xy/256.);
      if(blur>.004){ vec3 a=vec3(0.); float k=blur*smoothstep(.24,.95,r)*.08; for(int i=0;i<8;i++){ float f=(float(i)+nz.b)/8.*k; vec2 q=v-c*f; vec3 s=texture2D(t,q).rgb; a+=s; } col=a/8.; vec2 ca=c*k*.07; col.r=mix(col.r,texture2D(t,v+ca).r,.5); col.b=mix(col.b,texture2D(t,v-ca).b,.5); } else col=texture2D(t,v).rgb;
      col+=texture2D(b,v).rgb*glow; col*=expo*(1.-vig*smoothstep(.35,1.05,r));
      float l=dot(col,vec3(.2126,.7152,.0722)); col*=mix(lo,hi,smoothstep(.02,.7,l)); float mx=max(col.r,max(col.g,col.b)), mn=min(col.r,min(col.g,col.b)); col=max(mix(vec3(l),col,sat+(1.-sat)*.5*smoothstep(.5,1.,(mx-mn)/(mx+.001))),0.);
      col=pow(col/.18,vec3(con))*.18; vec3 A=film(col*.82); float p=max(col.r,max(col.g,col.b)), q=film(vec3(p*.82)).r; vec3 B=col/max(p,.0001)*q; col=mix(B,A,.62);
      col=mix(col*12.92,1.055*pow(max(col,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,col)); gl_FragColor=vec4(col+(nz.b-.5)/170.,1.); }`, this.g);
  }
  size() { const s = this.r.getDrawingBufferSize(new THREE.Vector2()), w = s.x, h = s.y; if (w === this.w && h === this.h && this.main?.samples === this.samples) return; this.free(); this.w = w; this.h = h; this.main = new THREE.WebGLRenderTarget(w, h, { ...this.kind, samples: this.samples }); this.B = []; let a = w, b = h; for (let i = 0; i < this.n; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.B.push(new THREE.WebGLRenderTarget(a, b, { ...this.kind, depthBuffer: false })); } this.g.asp.value = w / h; }
  free() { this.main?.dispose(); this.B?.forEach(t => t.dispose()); }
  look(m) { if (!this.ok) return; const g = this.g; g.glow.value = m.glow; g.expo.value = m.expo; g.con.value = m.con; g.sat.value = m.sat; g.lo.value.set(...m.lo); g.hi.value.set(...m.hi); g.vig.value = m.vig; }
  render(scene, cam) {
    const r = this.r; if (!this.on) return r.render(scene, cam); this.size(); r.info.autoReset = false; r.info.reset(); r.setRenderTarget(this.main); r.render(scene, cam); const old = r.autoClear; r.autoClear = false; const d = this.down.material.uniforms, u = this.up.material.uniforms, B = this.B; let src = this.main;
    for (let i = 0; i < B.length; i++) { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i ? 0 : 1; r.setRenderTarget(B[i]); r.render(this.down, flatCam); src = B[i]; }
    for (let i = B.length - 1; i > 0; i--) { u.t.value = B[i].texture; u.px.value.set(1 / B[i].width, 1 / B[i].height); u.k.value = 0.86; r.setRenderTarget(B[i - 1]); r.render(this.up, flatCam); }
    this.g.t.value = this.main.texture; this.g.b.value = B[0].texture; this.g.blur.value = this.blurOn ? this.blur : 0; r.setRenderTarget(null); r.render(this.end, flatCam); r.autoClear = old;
  }
}
