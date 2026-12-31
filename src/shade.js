// The light: one set of values shared by every material (sun, haze, sky picture, time), and what each surface does with it.
// It changes three.js's own toon shader, so everything made with toonMat gets soft shading, rim light, cloud shadows, shine and haze.
import * as THREE from 'three';
export const U = {
  uSky: { value: null }, uNoise: { value: noise() }, uCamW: { value: new THREE.Matrix3() }, uSun: { value: new THREE.Vector3(0.5, 0.7, 0.3).normalize() }, uKey: { value: new THREE.Color() }, uFill: { value: new THREE.Color() },
  uHazeA: { value: new THREE.Color() }, uHazeB: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uT: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uCloud: { value: 0.4 }, uShore: { value: -189 },
};
// Four soft noises in one small picture that repeats: r and g are clouds, b is grain, a is fine clouds
function noise() {
  const S = 256, d = new Uint8Array(S * S * 4); let s = 1234567; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const layer = (n, o) => { const out = new Float32Array(S * S); let amp = 1, sum = 0; for (let k = 0; k < o; k++, n *= 2, amp *= 0.5) { sum += amp; const g = Float32Array.from({ length: n * n }, r), c = n / S; for (let y = 0; y < S; y++) { const v = y * c, j = v | 0, f = v - j, fy = f * f * (3 - 2 * f), a = j * n, b = (j + 1) % n * n; for (let x = 0; x < S; x++) { const u = x * c, i = u | 0, e = u - i, fx = e * e * (3 - 2 * e), q = (i + 1) % n; out[y * S + x] += amp * ((g[a + i] * (1 - fx) + g[a + q] * fx) * (1 - fy) + (g[b + i] * (1 - fx) + g[b + q] * fx) * fy); } } } return out.map(v => v / sum); };
  const A = layer(4, 5), B = layer(5 + 3, 4), D = layer(32, 3); for (let i = 0; i < S * S; i++) { d[i * 4] = A[i] * 255; d[i * 4 + 1] = B[i] * 255; d[i * 4 + 2] = r() * 255; d[i * 4 + 3] = D[i] * 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const share = s => { Object.assign(s.uniforms, U); return s; };
THREE.Material.prototype.onBeforeCompile = function (s) { share(s); };
// Changes one material's shader. key names the change, so three.js doesn't mix up two different ones
export const patch = (m, key, fn) => { m.onBeforeCompile = s => { share(s); fn(s); }; m.customProgramCacheKey = () => key; return m; };
// Makes an unlit material shine k times brighter than white, so that it glows
export const hot = (m, k) => patch(m, 'hot' + k, s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight *= ${k.toFixed(2)};\n#include <opaque_fragment>`); });

export const COMMON = `uniform sampler2D uSky,uNoise; uniform vec3 uSun,uKey,uFill,uHazeA,uHazeB,uRim; uniform float uT,uNight,uWet,uCloud;
vec3 hazeAt(vec3 d){ float s=max(dot(normalize(vec3(d.x,.0001,d.z)),normalize(vec3(uSun.x,0.,uSun.z))),0.); return mix(uHazeA,uHazeB,s*s*s); }
vec3 skyAt(vec3 d,float lod){ vec3 c=textureLod(uSky,vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,0.,1.))*.63661977),lod).rgb; return d.y<0.?mix(c,c*vec3(.38,.36,.42),1.-smoothstep(-.25,0.,d.y)):c; }
`;
const K = THREE.ShaderChunk;
K.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogV; uniform mat3 uCamW;\n#endif\n';
K.fog_vertex = '#ifdef USE_FOG\nvFogV=uCamW*mvPosition.xyz;\n#endif\n';
K.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor; uniform float fogNear,fogFar; varying vec3 vFogV;\n' + COMMON + '#endif\n';
K.fog_fragment = `#ifdef USE_FOG
{ float fd=length(vFogV); float ff=smoothstep(fogNear,fogFar,fd); ff=max(ff*ff,.5*smoothstep(fogNear*.4,fogFar,fd)*exp(-max(cameraPosition.y+vFogV.y,0.)*.05)); gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeAt(vFogV),ff); }
#endif
`;
// Light falls off softly, with a warm edge where it turns to shadow
K.gradientmap_pars_fragment = `vec3 getGradientIrradiance(vec3 normal, vec3 L){ float n=dot(normal,L); float a=smoothstep(-.04,.2,n); return vec3(a*(.8+.2*smoothstep(.2,.95,n)))+vec3(.3,.07,.03)*a*(1.-a)*2.; }`;
const L = THREE.ShaderLib.toon; L.fragmentShader = L.fragmentShader
  .replace('#include <map_fragment>', `vec3 texel=vec3(1.);
#ifdef USE_MAP
 vec4 sampledDiffuseColor=texture2D(map,vMapUv); texel=sampledDiffuseColor.rgb;
 diffuseColor*=sampledDiffuseColor;
#endif`)
  .replace('#include <normal_fragment_begin>', `vec3 wP=cameraPosition+vFogV, eye=-normalize(vFogV); float dist=length(vFogV);
#if defined(ROAD) || defined(LAND)
 vec4 nA=texture2D(uNoise,wP.xz*.013), nB=texture2D(uNoise,wP.xz*.11), nC=texture2D(uNoise,wP.xz*.9);
#endif
#ifdef ROAD
 diffuseColor.rgb*=mix(.72,1.18,nA.r)*mix(.86,1.12,nB.a)*mix(1.,mix(.8,1.2,nC.b),exp(-dist*.045)); float damp=max(uWet,uNight*.3), pud=smoothstep(.56,.66,nA.g*.65+nB.r*.35)*uWet; diffuseColor.rgb*=1.-.38*damp;
#endif
#ifdef LAND
 diffuseColor.rgb*=mix(vec3(.74,.84,.86),vec3(1.2,1.1,.86),smoothstep(.3,.7,nA.r))*mix(.8,1.18,nB.a)*mix(1.,mix(.84,1.16,nC.b),exp(-dist*.05));
#endif
#include <normal_fragment_begin>`)
  .replace('vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;', `
vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz); float shine=clamp(dot(reflectedLight.directDiffuse,vec3(1.))/(dot(diffuseColor.rgb*uKey,vec3(1.))+.002),0.,1.);
float cl=1.-uCloud*smoothstep(.46,.62,texture2D(uNoise,wP.xz*.0031+uT*vec2(.0021,.0012)).r); reflectedLight.directDiffuse*=cl; shine*=cl;
vec3 outgoingLight=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse+totalEmissiveRadiance; float fr=clamp(1.-dot(wN,eye),0.,1.); vec3 hv=normalize(uSun+eye); float nh=max(dot(wN,hv),0.);
#ifdef WALL
 outgoingLight*=mix(.5,1.,smoothstep(-1.,6.5,wP.y))*mix(.94,1.06,texture2D(uNoise,wP.xz*.02+wP.y*.017).a);
 float win=smoothstep(WMIN,WMIN*2.1,texel.b-texel.r); if(win>.01){ vec3 rd=reflect(-eye,wN); vec3 gl=skyAt(vec3(rd.x,abs(rd.y)+.06,rd.z),2.5)*(.3+.6*fr*fr)+uKey*pow(nh,90.)*3.*shine;
  float id=fract(sin(dot(floor(vMapUv*WALL)+floor(vColor.rg*37.+.37),vec2(12.99,78.23)))*43758.5); vec3 lamp=mix(vec3(1.,.52,.16),id>.8?vec3(.35,.8,1.):vec3(1.,.78,.42),fract(id*7.))*(id>DARKS?1.:.05)*mix(.7,1.9,fract(id*13.));
  outgoingLight=mix(outgoingLight,mix(diffuseColor.rgb*.22+gl*.75,lamp*LIT,uNight),win); }
#elif defined(ROAD)
 float sh=pow(nh,26.)*.32*shine; outgoingLight+=uKey*sh*(1.-damp*.5);
 if(damp>.01){ vec3 wn2=normalize(wN+vec3(nC.a-.5,0.,nC.r-.5)*mix(.16,.02,pud)); float f5=pow(clamp(1.-dot(wn2,eye),0.,1.),4.); vec3 rd=reflect(-eye,wn2); outgoingLight+=skyAt(rd,mix(4.5,1.5,pud))*damp*(mix(.07,.3,pud)+mix(.45,.75,pud)*f5)+uKey*pow(max(dot(wn2,hv),0.),160.)*3.*damp; }
#elif defined(GLOSS)
 vec3 rd=reflect(-eye,wN); outgoingLight+=skyAt(rd,3.)*(.05+.62*pow(fr,4.))*GLOSS+uKey*(pow(nh,110.)*1.5+pow(nh,18.)*.14)*shine*GLOSS+uRim*pow(fr,3.)*.35*(1.-max(wN.y,0.)*.6);
#else
 outgoingLight+=diffuseColor.rgb*uRim*pow(fr,2.5)*(1.-abs(wN.y))*1.2;
#endif
#ifdef PUDDLE
 { vec4 q1=texture2D(uNoise,wP.xz*.16+uT*vec2(.03,.02)), q2=texture2D(uNoise,wP.xz*.31-uT*vec2(.025,.04)); vec3 wn2=normalize(vec3((q1.r+q2.g-1.)*.25,1.,(q1.g+q2.a-1.)*.25)); outgoingLight=outgoingLight*.4+skyAt(reflect(-eye,wn2),1.)*(.25+.7*pow(clamp(1.-dot(wn2,eye),0.,1.),3.))+uKey*pow(max(dot(wn2,hv),0.),240.)*5.*shine; }
#endif
#ifdef SELF
 outgoingLight+=diffuseColor.rgb*SELF;
#endif
outgoingLight=min(max(outgoingLight,vec3(0.)),vec3(40.));`);

// The sea: rolling ripples, the sky in it, and surf by the wall
export const water = () => new THREE.ShaderMaterial({ fog: true, uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog), vertexShader: `#include <common>
#include <fog_pars_vertex>
void main(){ vec4 mvPosition=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`, fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform float uShore;
void main(){ vec3 wP=cameraPosition+vFogV, eye=-normalize(vFogV); float dist=length(vFogV); vec2 p=wP.xz;
 vec4 a=texture2D(uNoise,p*.021+uT*vec2(.011,.006)), b=texture2D(uNoise,p*.055-uT*vec2(.009,.014)), c=texture2D(uNoise,p*.17+uT*vec2(.03,-.02)); vec2 g=(a.rg-.5)*1.1+(b.gr-.5)*.9+(c.ar-.5)*.5; vec3 N=normalize(vec3(g.x*.55,1.,g.y*.55));
 float d=uShore-p.x, sh=exp(-max(d,0.)*.028), f=.03+.8*pow(clamp(1.-dot(N,eye),0.,1.),4.); vec3 light=uFill*.9+uKey*.6; vec3 col=mix(vec3(.008,.13,.32),vec3(.02,.52,.56),sh*.9+(a.r-.5)*.5)*light; vec3 R=reflect(-eye,N); R.y=abs(R.y); col=mix(col,skyAt(R,2.),f);
 float hl=pow(max(dot(N,normalize(uSun+eye)),0.),300.); col+=uKey*hl*(4.+6.*step(.8,c.b));
 float foam=smoothstep(.55,.95,sin(d*.42+uT*.9+a.g*9.)*.5+.5)*(1.-smoothstep(2.,26.,d))*smoothstep(.36,.6,c.a+b.a*.3)+smoothstep(.7,.76,a.r*.5+c.a*.55)*.5; col=mix(col,light*.95,clamp(foam,0.,.9));
 gl_FragColor=vec4(col,1.);
#include <fog_fragment>
#include <colorspace_fragment>
}` });
