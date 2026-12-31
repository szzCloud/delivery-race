// The sky. Clouds, sun and stars are painted once per weather into a picture, which also gives wet roads, windows and scooters something to reflect.
// The skyline or hills are drawn fresh each frame so that they stay sharp.
import * as THREE from 'three';
import { U, COMMON } from './shade.js';
const tri = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };
export const pass = (fragmentShader, uniforms = {}, o = {}) => { const m = new THREE.Mesh(tri(), new THREE.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 v;\n' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...o })); m.frustumCulled = false; return m; };
export const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const P = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLit: { value: new THREE.Color() }, uDim: { value: new THREE.Color() }, uAmt: { value: 0.5 }, uDisc: { value: 1 }, uHills: { value: 0 }, uFar: { value: new THREE.Color() }, uGrow: { value: 1 } };
const bakeM = pass(COMMON.replace('uSky,', '') .replace(/vec3 skyAt[^\n]+\n/, '') + `uniform vec3 uTop,uMid,uLit,uDim; uniform float uAmt,uDisc;
float n2(vec2 p){ return texture2D(uNoise,p).r; }
float dens(vec2 p){ vec2 w=vec2(n2(p*.35+.3),texture2D(uNoise,p*.35+.7).g)-.5; float d=textureLod(uNoise,p*.3+w*.2,1.).r*.7+textureLod(uNoise,p*.75+w*.16,1.5).g*.22+textureLod(uNoise,p*1.5,2.).r*.08; float e=.64-uAmt*.24; return smoothstep(e,e+.13,d); }
void main(){ float az=(v.x-.5)*6.2831853, el=v.y*1.5707963; vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)); float y=d.y;
 vec3 c=mix(hazeAt(d),uMid,smoothstep(0.,.3,y)); c=mix(c,uTop,smoothstep(.16,.85,y)); float s=max(dot(d,uSun),0.); c+=uKey*(pow(s,5.)*.09+pow(s,40.)*.22);
 if(uNight>.5){ vec2 q=vec2(az*40.,y*70.); vec2 i=floor(q); float h=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5); vec2 o=vec2(fract(h*57.),fract(h*91.))*.6+.2; c+=vec3(.8,.9,1.)*step(.93,h)*(1.-smoothstep(0.,.16,length(fract(q)-o)))*(.6+2.*fract(h*331.))*smoothstep(.05,.3,y); }
 c+=uDisc*uKey*smoothstep(.9988,.9993,s)*(uNight>.5?6.:9.);
 if(y>.015){ vec2 p=d.xz/(y+.16)*.34; float k=dens(p); if(k>.001){ vec2 sd=normalize(uSun.xz-d.xz+.0001)*.035; float t=dens(p+sd)*.6+dens(p+sd*2.4)*.4; vec3 cc=mix(uLit,uDim,clamp(t*1.05+k*.12-.1,0.,1.)); cc+=uKey*pow(s,8.)*(1.-k)*.9; c=mix(c,mix(hazeAt(d),cc,smoothstep(.0,.22,y)*.75+.25),k*smoothstep(.015,.13,y)*.96); } }
 gl_FragColor=vec4(c,1.); }`, P);
export class Sky {
  constructor(renderer, small, hdr) { this.r = renderer; const W = small ? 1024 : 2048; this.rt = new THREE.WebGLRenderTarget(W, W / 4, { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping }); U.uSky.value = this.rt.texture;
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: P, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; uniform vec3 uFar; uniform float uHills,uGrow;
${COMMON}
float h1(float x){ return fract(sin(x*91.345)*47453.5); }
void main(){ vec3 q=normalize(d); vec3 c=skyAt(q,0.); float az=atan(q.z,q.x)*.15915494+.5; vec3 hz=hazeAt(q);
 for(int k=0;k<3;k++){ float f=float(k), top, on=1., lit=0.; if(uHills>.5){ float a=az*6.2831853; top=(.21-f*.05)*(.55+.3*sin(a*(2.+f)+f*2.)+.15*sin(a*(7.+f*3.)+f)+.05*sin(a*(23.+f*5.))); }
  else { float n=120.+f*46., x=az*n+f*7.3, i=floor(x), u=fract(x), h=h1(i+f*31.); top=(.05+.17*h*h*h1(i*1.7+3.)+.02)*(1.15-f*.22)*uGrow; top*=u<.06?.0:1.; if(h>.72&&abs(u-.5)<.05) top+=.022; float wy=q.y*230.; lit=step(.3,fract(u*6.))*step(.35,fract(wy))*step(.55,h1(floor(u*6.)+floor(wy)*7.1+i*3.3)); }
  float m=1.-smoothstep(top-.0012,top+.0012,q.y); vec3 col=mix(mix(hz,uFar,.3+.22*f),hz,(1.-smoothstep(-.01,.09,q.y))*.75); col=mix(col,vec3(1.,.66,.3)*(uNight*1.7+.0),lit*uNight*.8); col+=lit*(1.-uNight)*.05*uKey; c=mix(c,col,m); }
 gl_FragColor=vec4(mix(hz,c,smoothstep(-.03,.004,q.y)),1.);
 #include <colorspace_fragment>
}` })); this.mesh.renderOrder = -1; this.mesh.frustumCulled = false; }
  // m: the weather. Colours are plain hex
  paint(m, hills) { P.uTop.value.set(m.top); P.uMid.value.set(m.mid); P.uLit.value.set(m.lit).multiplyScalar(m.litK ?? 1.15); P.uDim.value.set(m.dim); P.uAmt.value = m.clouds; P.uDisc.value = m.wet ? 0 : 1; P.uFar.value.set(m.far); P.uHills.value = hills ? 1 : 0; const old = this.r.getRenderTarget(); this.r.setRenderTarget(this.rt); this.r.render(bakeM, flatCam); this.r.setRenderTarget(old); }
}
