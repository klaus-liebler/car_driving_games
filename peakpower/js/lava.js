// Vulkane zeichnen: fließende Lava, Rauchsäulen, Funken, Feuerschein und Brücken aus Steinplatten
import * as THREE from 'three';
import { rand } from './berg.js';
import { Flugsaurier } from './flug.js';
import { KEGEL } from './vulkan.js';
import { wellenTextur } from './wasser.js';
// Zellmuster wie aufgebrochene Kruste: x Abstand zur nächsten Fuge, y Zufall der Scholle
export const FUGEN = `vec2 hz2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
vec2 fugen(vec2 p){vec2 n=floor(p),f=fract(p),mg,mr;float md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j)),r=g+.12+.76*hz2(n+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(float(i),float(j)),r=g+.12+.76*hz2(n+g)-f;if(dot(mr-r,mr-r)>.0001)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return vec2(md,hz2(n+mg).x);}
vec3 glutfarbe(float t){return vec3(1.,.13,.012)*smoothstep(.08,.5,t)*1.9+vec3(1.9,.62,.07)*smoothstep(.4,.85,t)*1.8+vec3(2.6,1.9,.6)*smoothstep(.8,1.2,t)*1.3;}`;
let TEX = null; const tex = () => TEX ||= wellenTextur();

export function lavaMaterial(luft, patch, lichtChunk) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }); m.userData.key = 'lava';
  return luft(m, s => { s.uniforms.tW = { value: tex() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wd;attribute vec3 li;varying vec4 vW;varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=wd;vL=li;{vec3 zu=cameraPosition-transformed;float e=length(zu);transformed+=zu/e*max(0.,e-60.)*.014;}');
    s.fragmentShader = patch(s.fragmentShader, [['#include <common>', `#include <common>\nvarying vec4 vW;varying vec3 vL;uniform sampler2D tW;float lT;vec2 lN;\n${FUGEN}`], ['#include <map_fragment>', `
      float ent=length(vViewPosition),see=step(vW.w,-.5),st=max(vW.w,0.),ti=vW.z;
      // Der ganze Strom zieht gleichmäßig bachab, Seen drehen sich träge
      vec2 q=vW.xy-vec2(mix(.75,.05,see)*zeit,0.);vec4 a=texture2D(tW,q*vec2(.045,.08)),b=texture2D(tW,q*vec2(.16,.21)+.37),g=texture2D(tW,vW.xy*.013+zeit*.002);
      vec4 a2=texture2D(tW,q*vec2(.045,.08)+.43);vec2 v=q*vec2(.3,.42)+(vec2(a.z,a2.z)-.5)*2.2;vec2 f=fugen(v);float fe=fwidth(v.x)+fwidth(v.y);
      float tief=smoothstep(.1,1.9,ti),breit=mix(.035,.15,clamp(a.w*.7+tief*.25+st*.9-.35,0.,1.));
      float riss=smoothstep(breit+fe*.7,breit*.25,f.x)*mix(1.,.55,clamp(fe*1.4,0.,1.)),heiss=smoothstep(.66,.95,a2.z*.5+g.z*.5+st*.45+tief*.06-see*.04);
      float puls=.85+.15*sin(zeit*.9+f.y*17.);lT=max(riss*(.58+.3*tief)*puls,heiss*(.62+.35*a.z));lT=max(lT,smoothstep(.35,.0,ti)*.34*b.w);lT=mix(lT,.16+.3*a.z+.45*heiss,smoothstep(.5,1.6,fe));
      lN=(b.xy-.5)*1.1+(a.xy-.5)*.6;diffuseColor.rgb=mix(vec3(.036,.031,.029),vec3(.014),b.w)*(.7+.9*f.y);`],
    ['#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(vec3(lN.x,1.,lN.y)),0.)).xyz);'], ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glutfarbe(lT)+vec3(.05,.007,.001);'], ...lichtChunk('vL.x', 'vL.y')]); });
}

// Brücke aus langen Basaltplatten: Oberkante genau auf Fahrhöhe, darunter Kragsteine und Säulen. Gezeichnet mit dem Geländematerial
export function steinbruecke(q, b, gm) {
  const r = rand(Math.round(q.x * 7 + q.z * 13) + 90000), P = [], N = [], I = [], li = [], c = q.tx, s = q.tz, welt = (u, y, v) => [q.x + u * c - v * s, q.y + y, q.z + u * s + v * c];
  const platte = (uM, vM, hu, hv, y1, y0, n, eck = 0.18) => { // unregelmäßiges Vieleck, oben eben, Kanten leicht gebrochen
    const K = []; for (let k = 0; k < n; k++) { const w = (k + 0.5 * r()) / n * 6.2832, cw = Math.cos(w), sw = Math.sin(w), f = 1 / Math.max(Math.abs(cw), Math.abs(sw)) ** 0.86 * (1 - eck * r()); K.push([uM + cw * hu * f, vM + sw * hv * f]); }
    const ring = [[0.93, y1], [1, y1 - 0.09 - 0.05 * r()], [0.99, (y1 + y0) / 2], [0.86, y0]], flach = (A, B, C) => { const o = P.length / 3, e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...m) || 1; for (const p of [A, B, C]) { P.push(...p); N.push(m[0] / l, m[1] / l, m[2] / l); } I.push(o, o + 1, o + 2); };
    const pt = (k, j) => { const [f, y] = ring[j], e = K[(k + n) % n]; return welt(uM + (e[0] - uM) * f, y, vM + (e[1] - vM) * f); }, M = welt(uM, y1, vM); for (let k = 0; k < n; k++) { flach(M, pt(k + 1, 0), pt(k, 0)); for (let j = 0; j < 3; j++) { flach(pt(k, j), pt(k + 1, j), pt(k, j + 1)); flach(pt(k + 1, j), pt(k + 1, j + 1), pt(k, j + 1)); } } };
  const L = 2 * q.hl + 1.6, n = Math.max(4, Math.round(L / 3.4)); let v = -L / 2; for (let i = 0; i < n; i++) { const l = L / n * (0.86 + 0.28 * r()), e = i === n - 1 ? L / 2 - v : l; platte((r() - 0.5) * 0.3, v + e / 2, q.hw + 0.35 + r() * 0.35, e / 2 + 0.16, 0.035 - 0.012 * (i % 3), -0.42 - r() * 0.2, 11); v += e; if (v > L / 2 - 1) break; }
  // Kragsteine: nach unten hin immer kürzer, so entsteht der Bogen
  for (const t of [-1, 1]) for (let k = 0; k < 4; k++) platte((r() - 0.5) * 0.5, t * (q.hl + 1 - (3 - k) * 0.15 - (k === 0 ? 2.6 : 2.4 - k * 0.75)), q.hw * (0.9 - k * 0.04), 3.1 - k * 0.55, -0.34 - k * 0.5, -0.98 - k * 0.55, 10);
  // Basaltsäulen als Widerlager
  for (const t of [-1, 1]) for (let k = 0; k < 9; k++) platte((k % 5 - 2) * q.hw * 0.46 + (r() - 0.5) * 0.3, t * (q.w + 0.8 + Math.floor(k / 5) * 0.8 + r() * 0.3), 0.42, 0.42, -0.5 - r() * 0.6, -5, 6, 0.05);
  // Trittsteine und Brocken an den Enden
  const g = new THREE.BufferGeometry(), m = P.length / 3, wa = new Uint8Array(m * 4), wb = new Uint8Array(m * 4), l = new Uint8Array(m * 4); for (let i = 0; i < m; i++) { wa[i * 4 + 3] = 255; const x = P[i * 3], z = P[i * 3 + 2]; l[i * 4] = b.bilin(x, z, b.sonne) * 255; l[i * 4 + 2] = P[i * 3 + 1] < q.y - 0.5 ? 120 : 235; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('wa', new THREE.BufferAttribute(wa, 4, true)); g.setAttribute('wb', new THREE.BufferAttribute(wb, 4, true)); g.setAttribute('li', new THREE.BufferAttribute(l, 4, true)); g.setIndex(I); const o = new THREE.Mesh(g, gm); o.castShadow = o.receiveShadow = true; return o;
}

const TON = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
export class Vulkanwelt {
  // U: gemeinsame Werte für Licht und Luft aus welt.js
  constructor(b, U, luft) {
    this.b = b; this.g = new THREE.Group(); const r = rand(515), zeit = U.zeit, quad = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3);
    // Rauch: je Quelle eine Kette weicher Ballen, die aufsteigen, sich aufblähen und mit dem Wind ziehen
    const O = [], V = [], W = [], quelle = (x, y, z, gr, hoch, n, dunkel, glut, dauer) => { for (let i = 0; i < n; i++) { O.push(x + (r() - 0.5) * gr, y, z + (r() - 0.5) * gr); V.push(gr, (i + r() * 0.6) / n, hoch, dauer); W.push(r(), dunkel, glut, r() * 6.28); } };
    for (const v of b.vulkane) if (v.aktiv) quelle(v.x, v.boden + 12, v.z, v.R * 0.62, 380, 34, 0.75, 1, 46); for (const s of b.seen) if (s.lava && !s.krater) quelle(s.x, s.y + 1, s.z, s.r * 0.35, 46, 9, 0.25, 0.5, 17);
    if (!b.schau) [0, 2, 3].forEach((i, k) => { const [x, z, h, R] = KEGEL[i]; quelle(x, h * 0.9, z, R * 0.13, 1300 + k * 300, 20, 0.85, 0.25, 170); });
    // Fumarolen an den Flanken
    for (const v of b.vulkane) for (let i = 0; i < (v.aktiv ? 5 : v.n === 'Schläfer' ? 3 : 0); i++) { const w = r() * 6.28, d = v.R * (0.5 + r() * 2.2), x = v.x + Math.sin(w) * d, z = v.z + Math.cos(w) * d; quelle(x, b.hoehe(x, z), z, 2.2 + r() * 2, 22 + r() * 16, 7, 0, 0, 9); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', quad); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, a, n] of [['ort', O, 3], ['v0', V, 4], ['v1', W, 4]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), n)); g.instanceCount = O.length / 3;
    const u = this.u = { zeit, tW: { value: tex() }, sunD: U.sunD, sunC: U.sunC, luft: U.luft, dichte: U.dichte, px: { value: 700 } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `attribute vec3 ort;attribute vec4 v0,v1;uniform float zeit;varying vec2 vU;varying vec4 vA;varying float vE;varying vec3 vR,vO;
      void main(){float t=fract(zeit/v0.w+v0.y),s=v0.x*(.55+3.1*pow(t,.75)),d=v1.w+t*(v1.x-.5)*3.,hw=v0.z*(1.-pow(1.-t,1.7));vec3 o=ort+vec3(hw*.55*t+sin(zeit*.1+v1.w)*s*.1,hw,-hw*.34*t);vec4 m=viewMatrix*vec4(o,1.);float c=cos(d),q=sin(d);vec2 p=position.xy;vU=p;vec2 e=mat2(c,q,-q,c)*p;vO=vec3(e,0.);m.xy+=e*s;gl_Position=projectionMatrix*m;vE=-m.z;
      vR=(viewMatrix*vec4(0.,1.,0.,0.)).xyz;vA=vec4(v1.y,v1.z*smoothstep(.16,.0,t),smoothstep(0.,.07,t)*pow(1.-t,1.15)*smoothstep(s*.3,s*1.3,-m.z),v1.x*9.);}`, fragmentShader: `uniform sampler2D tW;uniform vec3 sunD,sunC,luft;uniform float zeit,dichte;varying vec2 vU;varying vec4 vA;varying float vE;varying vec3 vR,vO;
      void main(){float r=length(vU);if(r>1.)discard;vec2 p=vU*.16+vA.w;float n=texture2D(tW,p+zeit*.0012).b*.55+texture2D(tW,p*2.3-zeit*.002).b*.3+texture2D(tW,p*5.1).a*.15;float a=smoothstep(1.,.25,r+(.5-n)*.95)*vA.z;if(a<.004)discard;
      vec3 N=normalize(vec3(vO.xy*(1.-.3*n),sqrt(max(0.,1.-r*r))*.8));vec3 L=normalize((viewMatrix*vec4(sunD,0.)).xyz);float l=.5+.5*dot(N,L),ob=.5+.5*dot(N,vR);vec3 c=mix(vec3(.62,.6,.58),vec3(.14,.125,.12),vA.x)*(sunC*.42*l*(.55+.7*n)+luft*(.35+.45*ob));c+=vec3(2.6,.6,.08)*vA.y*(.25+.75*(1.-ob))*n;
      float f=1.-exp(-vE*dichte*.8);c=mix(c,luft*1.05,f);gl_FragColor=vec4(c,a*mix(.5,.82,vA.x));${TON}` })); m.frustumCulled = false; m.renderOrder = 7; this.g.add(m);
    // Glühende Brocken aus den Kratern und Funken über den Strömen: Flugbahnen rechnet die Grafikkarte
    const p = [], f = [], l = [], punkt = (x, y, z, vx, vy, vz, gr, T) => { p.push(x, y, z); f.push(vx, vy, vz, gr); l.push(T, r()); };
    for (const v of b.vulkane) if (v.aktiv) for (let i = 0; i < 230; i++) { const a = r() * 6.28, h = 1 + r() * r() * 9, vy = 15 + r() * 19; punkt(v.x + (r() - 0.5) * 16, v.boden + 9, v.z + (r() - 0.5) * 16, Math.cos(a) * h, vy, Math.sin(a) * h, 0.22 + 0.7 * r() ** 3, vy / 4.9 + 0.6 + r() * 2); }
    for (const c of b.baeche) if (c.lava) for (let i = 4; i < c.n; i += 3) { const o = i * 5, e = (r() - 0.5) * 2 * c.P[o + 3] * 0.8, vy = 1.6 + r() * 3.2; punkt(c.P[o] + e * 0.7, c.P[o + 2], c.P[o + 1] + e * 0.7, (r() - 0.5) * 1.6, vy, (r() - 0.5) * 1.6, 0.03 + 0.05 * r(), vy / 4.9 + 0.3 + r() * 3); }
    for (const s of b.seen) if (s.lava) for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * s.r * 0.8, vy = 2 + r() * 4.5; punkt(s.x + Math.cos(a) * d, s.y, s.z + Math.sin(a) * d, (r() - 0.5) * 2, vy, (r() - 0.5) * 2, 0.04 + 0.09 * r(), vy / 4.9 + 0.2 + r() * 2.5); }
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); h.setAttribute('v0', new THREE.Float32BufferAttribute(f, 4)); h.setAttribute('le', new THREE.Float32BufferAttribute(l, 2));
    const w = new THREE.Points(h, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec4 v0;attribute vec2 le;uniform float zeit,px;varying vec2 v;void main(){float t=fract(zeit/le.x+le.y)*le.x;vec3 p=position+v0.xyz*t+vec3(.5*t*t,-4.9*t*t,0.);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float s=v0.w*px/-m.z;gl_PointSize=clamp(s*1.6,1.5,60.);float e=t*4.9/max(v0.y,.1);v=vec2(1.-smoothstep(.95,1.12,e),clamp(s*.8,.0,1.)*mix(1.,.35,clamp(e,0.,1.)));}', fragmentShader: 'varying vec2 v;void main(){float d=length(gl_PointCoord-.5)*2.,a=v.x*v.y;if(a<.01||d>1.)discard;gl_FragColor=vec4(mix(vec3(3.,.5,.04),vec3(5.,2.4,.6),smoothstep(.6,.0,d))*(1.-d*d),a);' + TON })); w.frustumCulled = false; w.renderOrder = 8; this.g.add(w);
    this.flug = b.schau ? null : new Flugsaurier(b, luft); if (this.flug) this.g.add(this.flug.m);
    this.licht = new THREE.PointLight(0xff5a14, 0, 46, 1.6); this.g.add(this.licht);
  }
  // Feuerschein: eine Lichtquelle an der Lava, die dem Auto am nächsten ist
  bild(ziel, px, stufe) {
    this.u.px.value = px; this.flug?.bild(this.u.zeit.value); const b = this.b, L = this.licht; L.visible = stufe > 0; if (!this.n || Math.hypot(this.n[0] - ziel.x, this.n[1] - ziel.z) > 1.5) { this.n = [ziel.x, ziel.z]; let m = 42, o = null; for (const c of b.baeche) if (c.lava) for (let i = 0; i < c.n; i += 3) { const d = Math.hypot(c.P[i * 5] - ziel.x, c.P[i * 5 + 1] - ziel.z); if (d < m) { m = d; o = [c.P[i * 5], c.P[i * 5 + 2], c.P[i * 5 + 1]]; } } for (const s of b.seen) if (s.lava) { const d = Math.hypot(s.x - ziel.x, s.z - ziel.z), e = d - s.r * 0.7; if (e < m) { m = e; const k = Math.min(1, s.r * 0.7 / (d || 1)); o = [s.x + (ziel.x - s.x) * k, s.y, s.z + (ziel.z - s.z) * k]; } } this.o = o; this.m = m; }
    const k = this.o ? 1 - Math.max(0, this.m - 8) / 34 : 0; if (this.o) L.position.set(this.o[0], this.o[1] + 2.6, this.o[2]); L.intensity = 42 * k * k * (0.88 + 0.12 * Math.sin(this.u.zeit.value * 5.3) * Math.sin(this.u.zeit.value * 2.1));
  }
}
