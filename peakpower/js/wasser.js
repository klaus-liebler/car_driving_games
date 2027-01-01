// Wasser: ein Netz genau auf den Geländedreiecken, darum entsteht die Uferlinie dort, wo der Boden wirklich auftaucht.
// Dazu Strömung, Stromschnellen, Kehrwasser hinter Felsen und lose Kiesel im Bachbett.
import * as THREE from 'three';
import { C, rand } from './berg.js';

// Kachelbare Textur: R, G Wellenneigung, B grobe Wolken, A feine Schaumflocken
export function wellenTextur() {
  const S = 256, r = rand(9), feld = (n0, okt, wolke) => {
    const h = new Float32Array(S * S); let amp = 1; for (let k = 0, n = n0; k < okt; k++, n *= 2, amp *= 0.55) { const g = Array.from({ length: n * n }, () => { const a = r() * 6.2832; return [Math.cos(a) * 1.5, Math.sin(a) * 1.5]; }), f = (i, j, x, y) => { const v = g[(j % n) * n + i % n]; return v[0] * x + v[1] * y; };
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = x / S * n, b = y / S * n, i = a | 0, j = b | 0, u = a - i, v = b - j, s = u * u * u * (u * (u * 6 - 15) + 10), t = v * v * v * (v * (v * 6 - 15) + 10), o = f(i, j, u, v) * (1 - s) + f(i + 1, j, u - 1, v) * s, p = f(i, j + 1, u, v - 1) * (1 - s) + f(i + 1, j + 1, u - 1, v - 1) * s, w = o * (1 - t) + p * t; h[y * S + x] += amp * (wolke ? Math.abs(w) * 1.7 - 0.45 : w); } } return h; };
  const h = feld(5, 5, false), g = feld(4, 5, false), s = feld(12, 4, true), gleich = f => { const o = Array.from(f.keys()).sort((a, b) => f[a] - f[b]), q = new Uint8Array(S * S); o.forEach((i, k) => { q[i] = 255 * k / o.length; }); return q; }, G = gleich(g), F = gleich(s), d = new Uint8Array(S * S * 4), k = v => Math.max(0, Math.min(255, 128 + v * 640));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = y * S + x; d[o * 4] = k(h[y * S + (x + S - 1) % S] - h[y * S + (x + 1) % S]); d[o * 4 + 1] = k(h[((y + S - 1) % S) * S + x] - h[((y + 1) % S) * S + x]); d[o * 4 + 2] = G[o]; d[o * 4 + 3] = F[o]; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// wd: Weg bachab, Abstand zur Mitte, Tiefe, Gefälle (unter 0: stehendes Wasser). li: Sonne, Umgebungslicht, Kehrwasser
export function wasserMaterial(luft, patch, lichtChunk) {
  const wm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, depthWrite: false }), tex = wellenTextur(); wm.envMapIntensity = 0.62;
  return luft(wm, s => {
    s.uniforms.tW = { value: tex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wd;attribute vec3 li;varying vec4 vW;varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=wd;vL=li;{vec3 zu=cameraPosition-transformed;float e=length(zu);transformed+=zu/e*max(0.,e-70.)*.012;}'); // weit weg ist das Gelände gröber, dort ein wenig nach vorn holen
    s.fragmentShader = patch(s.fragmentShader, [['#include <common>', '#include <common>\nvarying vec4 vW;varying vec3 vL;uniform sampler2D tW;float wSch,wA,wRand;'], ['#include <map_fragment>', `
      float ti=vW.z,st=max(vW.w,0.),ruhig=clamp(-vW.w,0.,1.),ent=length(vViewPosition);vec2 q=vW.xy;
      // Strömung: zwei Bilder, die kurz mitwandern und ineinander übergehen; so verzerrt sich nichts, egal wie verschieden schnell das Wasser ist
      float v=mix((.55+2.3*st)*mix(.3,1.,smoothstep(.02,.35,ti)),.12,ruhig),p0=zeit*.6,f0=fract(p0),f1=fract(p0+.5),g=abs(f0*2.-1.);
      vec2 o0=vec2(v*1.67*(.5-f0),floor(p0)*1.37),o1=vec2(v*1.67*(.5-f1),floor(p0+.5)*2.61+3.3);
      vec4 a=mix(texture2D(tW,(q+o0)*vec2(.11,.24)),texture2D(tW,(q+o1)*vec2(.11,.24)),g),c=mix(texture2D(tW,(q+o0)*vec2(.37,.62)),texture2D(tW,(q+o1)*vec2(.37,.62)),g),b=texture2D(tW,q*vec2(.19,.13)+.4);
      float wild=clamp(st*1.5+vL.z*.85+(b.z-.6)*.5*(1.-ruhig)*smoothstep(.02,.2,st)*smoothstep(.5,.1,ti),0.,1.);
      vec2 wn=((a.xy-.5)*.9+(c.xy-.5)*.8)*(.13+wild*.75)+(b.xy-.5)*st*1.1;wn*=1./(1.+ent*.018);
      float n=a.z*.5+c.w*.5,th=mix(1.02,.3,pow(wild,.85));wSch=smoothstep(th,th+.3,n)*smoothstep(0.,.07,ti)*(.45+.55*c.z);
      // Schaumfäden, die mit der Strömung ziehen
      vec4 fa=mix(texture2D(tW,(q+o0)*vec2(.07,.31)+c.xy*.1),texture2D(tW,(q+o1)*vec2(.07,.31)+c.xy*.1),g);wSch+=smoothstep(.8,1.,fa.z)*smoothstep(.5,1.,c.w)*.3*smoothstep(.02,.12,st)*(1.-ruhig)*smoothstep(.05,.2,ti);
      wSch+=smoothstep(.07,.015,ti)*smoothstep(.62,.85,c.w)*.3*(1.-ruhig);wSch=clamp(wSch,0.,1.);
      // Klares Wasser: flach sieht man den Kies, erst mit der Tiefe wird es grün und dunkel; in Schnellen trübt Luft das Wasser
      wA=1.-exp(-max(ti,0.)*mix(1.25,.8,ruhig));vec3 wf=mix(vec3(.075,.085,.055),vec3(.022,.052,.038),smoothstep(.15,1.5,ti));wf+=vec3(.10,.14,.13)*wild;wA=min(.97,wA+wild*.22);
      wf=mix(wf,vec3(.74,.79,.8),wSch);wA=max(wA,wSch*.93);wRand=smoothstep(0.,.055,ti+(c.w-.5)*.075);diffuseColor.rgb=wf;`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.07,.3,smoothstep(12.,140.,ent)),.85,wSch);'], ['#include <normal_fragment_maps>', 'vec3 WN=normalize(vec3(wn.x,1.,wn.y));normal=normalize((viewMatrix*vec4(WN,0.)).xyz);'], ...lichtChunk('vL.x', 'mix(.55,1.,vL.y)'),
    ['#include <opaque_fragment>', 'float fr=.02+.98*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),5.);float aG=wA+min(fr,.55)*(1.-wA);outgoingLight=(totalDiffuse*wA+totalSpecular*(1.-.8*wSch))/max(aG,.04);diffuseColor.a=aG*wRand;\n#include <opaque_fragment>']]);
  });
}

// lava: statt des Wassers nur Lavaströme und Lavaseen
export function wasserNetze(b, mat, lava = false) {
  const nx = b.nx, nz = b.nz, V = new Map(), felder = new Map(), L = [], FB = 48;
  const ecke = (i, j) => { const o = j * nx + i; let e = V.get(o); if (e !== undefined) return e; const x = i * C - b.hx, z = j * C + b.z0, q = b.fliessen(x, z); e = q ? { ...q, x, z, o, ti: q.y - b.H[o], keil: 0 } : null; V.set(o, e); return e; };
  for (const o of b.wasserZellen()) { const i = o % nx, j = (o - i) / nx; if (i >= nx - 1 || j >= nz - 1) continue; const e = [ecke(i, j), ecke(i + 1, j), ecke(i, j + 1), ecke(i + 1, j + 1)]; for (const t of [[0, 2, 1], [3, 1, 2]]) { const d = t.map(k => e[k]); if (d.some(q => !q || !!q.b.lava !== lava) || Math.max(d[0].ti, d[1].ti, d[2].ti) <= -0.03) continue; L.push(d); const k = Math.floor(i / FB) * 4096 + Math.floor(j / FB); felder.has(k) ? felder.get(k).push(d) : felder.set(k, [d]); } }
  // Kehrwasser: hinter Felsen, die aus dem Wasser ragen, läuft eine Schaumfahne bachab
  for (const s of b.steine) { if (s.R < 0.35) continue; const q = b.fliessen(s.x, s.z); if (!q || q.b.lava || q.st < 0 || q.y < b.hoehe(s.x, s.z) || s.y + s.H < q.y + 0.04) continue; const i0 = Math.round((s.x + b.hx) / C), j0 = Math.round((s.z - b.z0) / C), n = Math.ceil(s.R * 5 / C); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const e = V.get((j0 + j) * nx + i0 + i); if (!e || e.b !== q.b) continue; const ds = e.s - q.s, dd = (e.d - q.d) / (s.R * 0.8 + 0.25), k = ds > 0 ? Math.exp(-ds / (s.R * 2.4 + 0.6)) : Math.exp(-((ds / (s.R + 0.5)) ** 2)); e.keil = Math.min(1, e.keil + k * Math.exp(-dd * dd) * Math.min(0.75, s.R * 0.7) * (0.35 + Math.min(0.65, q.st * 5))); } }
  // Wo ein Wasserfall einschlägt, ist der Gumpen weiß und läuft bachab aus
  if (b.taeler) for (const t of b.taeler) if (t.oben) for (const e of V.values()) { if (!e || e.b !== t.b) continue; const a = b.hx - t.s * e.x; if (a > 60) continue; const v = a - 25, k = v < 3 ? 1.5 : 1.5 * Math.exp(-(v - 3) / 8); e.keil = Math.min(1, e.keil + k * Math.exp(-((e.d / (t.w * 1.3)) ** 2))); }
  if (b.region) for (const e of V.values()) if (e && e.b.P && !lava && e.s < 9) e.keil = Math.min(1, e.keil + 0.9 * Math.exp(-e.s / 3));
  const aus = []; for (const D of felder.values()) {
    const p = [], w = [], l = [], I = [], nr = new Map(), setz = (e, s, d) => { p.push(e.x, e.y, e.z); w.push(s, d, e.ti, e.st); l.push(b.sonneBei(e.x, e.z), b.ao[e.o] ?? 1, e.keil); return p.length / 3 - 1; };
    for (const t of D) { const a = t[0], glatt = t.every(e => e.b === a.b && Math.abs(e.s - a.s) < 5); for (const e of t) { if (glatt) { let k = nr.get(e.o); if (k === undefined) nr.set(e.o, k = setz(e, e.s, e.d)); I.push(k); } else { const dx = e.x - a.x, dz = e.z - a.z; I.push(setz(e, a.s + dx * a.tx + dz * a.tz, a.d - dx * a.tz + dz * a.tx)); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('wd', new THREE.Float32BufferAttribute(w, 4)); g.setAttribute('li', new THREE.Float32BufferAttribute(l, 3)); g.setIndex(I); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 3; aus.push(m);
  } return aus;
}

// Lose Kiesel und kleine Steine, nur rund um die Kamera
export class Kiesel {
  constructor(b, mat) {
    this.b = b; this.z = new Map(); this.N = 2600; const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position, U = g.attributes.uv, r = b.N; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + 0.28 * r.n(x * 1.3 + 4, z * 1.3 + y * 1.7); P.setXYZ(i, x * k * 1.25, y * k * 0.62, z * k); U.setXY(i, x * 0.21 + 0.4, z * 0.21 + y * 0.12 + 0.4); }
    g.computeVertexNormals(); { const N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const x = P.getX(i) / 1.56, y = P.getY(i) / 0.38, z = P.getZ(i), l = Math.hypot(x, y, z); N.setXYZ(i, (N.getX(i) + x / l) / 2, (N.getY(i) + y / l) / 2, (N.getZ(i) + z / l) / 2); } }
    g.setAttribute('inf', new THREE.InstancedBufferAttribute(new Float32Array(this.N * 3), 3)); this.m = new THREE.InstancedMesh(g, mat, this.N); this.m.setColorAt(0, new THREE.Color()); this.m.count = 0; this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.castShadow = false;
  }
  zelle(i, j) {
    const k = i * 4096 + j; let L = this.z.get(k); if (L) return L; L = []; const b = this.b, r = rand(i * 3571 + j * 1297 + 5), Q = 6; if (b.fliessen((i + 0.5) * Q, (j + 0.5) * Q, 9)) for (let n = 0; n < 130; n++) { const x = (i + r()) * Q, z = (j + r()) * Q, a = r(), s = r(), f = r(), q = b.fliessen(x, z); if (Math.abs(x) > b.hx - 2 || z < b.z0 + 2 || z > b.Z1 - 2 || !q || q.b.lava) continue; const h = b.hoehe(x, z), d = q.y - h; if (d < -0.42 || d > 0.42 || b.N.n(x / 3.3, z / 3.3) < a * 0.8 - 0.35 || b.brueckeBei(x, z, 0.3)) continue; const R = 0.05 + 0.17 * s ** 3; L.push([x, h - R * 0.12, z, R, a * 40, (1.7 + 1.5 * f) * (d > -0.05 ? 0.6 : 1), f, b.sonneBei(x, z), b.bilin(x, z, b.ao)]); }
    if (this.z.size > 500) this.z.clear(); this.z.set(k, L); return L;
  }
  stelle(x, z, stufe) {
    const M = this.M ||= new THREE.Matrix4(), q = this.q ||= new THREE.Quaternion(), e = this.e ||= new THREE.Euler(), v = this.v ||= new THREE.Vector3(), s = this.s ||= new THREE.Vector3(), c = this.c ||= new THREE.Color(), R = [4, 6, 8][stufe], i0 = Math.floor(x / 6), j0 = Math.floor(z / 6), inf = this.m.geometry.attributes.inf; let n = 0;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const w = i * i + j * j; if (w > R * R) continue; for (const k of this.zelle(i0 + i, j0 + j)) { if (n >= this.N || (w > 12 && k[3] < 0.075) || (!stufe && k[3] < 0.065)) continue; M.compose(v.set(k[0], k[1], k[2]), q.setFromEuler(e.set(Math.sin(k[4]) * 0.25, k[4], Math.cos(k[4] * 1.7) * 0.25)), s.setScalar(k[3])); this.m.setMatrixAt(n, M); this.m.setColorAt(n, c.setRGB(k[5] * (1.05 + 0.15 * k[6]), k[5], k[5] * (1.05 - 0.2 * k[6]))); inf.setXYZ(n++, k[7], k[8], 0); } }
    this.m.count = n; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = inf.needsUpdate = true;
  }
}
