// Wasserfälle: das Wasser löst sich an der Kante, fällt im Bogen, prallt auf den Absatz und stürzt weiter in den Gumpen.
// Jede Strähne ist eine gerechnete Flugbahn. Das Bild wandert mit der Fallzeit, darum zieht sich das Wasser nach unten von selbst in die Länge.
import * as THREE from 'three';
import { C, rand } from './berg.js';
import { WEIT, quer, tab } from './taeler.js';

// Feine Gelände- und Wassernetze für die Täler außerhalb der Karte
export function talNetze(b, wm) {
  const aus = []; for (const t of b.taeler) {
    const xe = t.s * b.hx, A = []; for (let a = 0; a < WEIT - 30; a += a < 60 ? 2.5 : 6) A.push(a); const D = []; for (let d = -62; d <= 62; d += Math.abs(d) < 18 ? 2 : 4) D.push(d);
    const p = [], I = [], m = D.length; A.forEach((a, i) => D.forEach((d, j) => { const x = xe + t.s * a, g = (t.b.zc(x + 1) - t.b.zc(x - 1)) / 2, z = t.b.zc(x) + d * Math.sqrt(1 + g * g), rd = j === 0 || j === m - 1 || i === A.length - 1; p.push(x, b.fern(x, z) - (rd ? 9 : i ? 0 : 0.03), z); if (i && j) { const o = i * m + j, q = [o - m - 1, o - 1, o - m, o - 1, o, o - m]; if (t.s < 0) q.reverse(); I.push(...q.reverse()); } }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); aus.push({ land: g });
    // Wasser: draußen im Tal und, oberhalb des Falls, bis zur Kante
    const P = [], W = [], L = [], J = [], n = 7, B = []; if (t.oben) for (let a = -(t.fall.kante = kante(b, t)); a < 0; a += 1.5) B.push(a); B.push(...A); let s = 0, vx, vz;
    B.forEach((a, i) => { const x = xe + t.s * a, zc = t.b.zc(x); if (i) s += Math.hypot(x - vx, zc - vz); vx = x; vz = zc; const y = tab(t.Y, Math.max(0, a)) + (t.oben ? Math.min(0, a) * 0.015 : 0), st = Math.min(1, Math.abs(tab(t.Y, Math.max(0, a) + 3) - tab(t.Y, Math.max(0, a))) / 3 * 2 + 0.05); for (let j = 0; j < n; j++) { const e = j / (n - 1) * 2 - 1, d = e * (t.w + 0.8); P.push(x, y, zc + d); W.push(t.oben ? -s : s, d, Math.max(0.02, 0.6 * (1 - e * e)), st); L.push(1, 0.9, 0.2); if (i && j) { const o = i * n + j, q = [o - n - 1, o - 1, o - n, o - 1, o, o - n]; J.push(...(t.s > 0 ? q.reverse() : q)); } } });
    const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); w.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); w.setAttribute('wd', new THREE.Float32BufferAttribute(W, 4)); w.setAttribute('li', new THREE.Float32BufferAttribute(L, 3)); w.setIndex(J); const q = new THREE.Mesh(w, wm); q.renderOrder = 3; aus.push({ wasser: q });
  } return aus;
}
// Abstand der Überlaufkante vom Kartenrand: dort bricht das Bett steil ab
function kante(b, t) { const f = t.fall; for (let a = 2; a < 30; a += 0.25) { const x = t.s * (b.hx - a); if (b.hoehe(x, t.b.zc(x)) < tab(t.Y, 0) - 1.1) return a - 0.4; } return 10; }

// Strähnentextur: R grobe Zöpfe, G feine Fäden, B Lücken. Kachelbar
function straehnen() {
  const X = 256, Y = 256, r = rand(21), d = new Uint8Array(X * Y * 4), feld = (nx, ny) => { const g = Float32Array.from({ length: nx * ny }, () => r()); return (x, y) => { const a = x / X * nx, b = y / Y * ny, i = a | 0, j = b | 0, u = a - i, v = b - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), q = (p, k) => g[(k % ny) * nx + p % nx]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; }; };
  const a = feld(14, 4), b = feld(34, 9), c = feld(80, 14), e = feld(128, 40), l = feld(7, 5), m = feld(20, 16); for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const o = (y * X + x) * 4; d[o] = 255 * (a(x, y) * 0.55 + b(x, y) * 0.45); d[o + 1] = 255 * (c(x, y) * 0.6 + e(x, y) * 0.4); d[o + 2] = 255 * (l(x, y) * 0.6 + m(x, y) * 0.4); d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, X, Y); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
let TEX = null;

export class Wasserfaelle {
  constructor(b, luft, patch, lichtChunk) {
    this.b = b; this.g = new THREE.Group(); TEX ||= straehnen();
    // fa: quer (m), Fallzeit (s), Schicht, Aufprall; fl: Sonne, Rand
    this.m ||= luft(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, transparent: true, depthWrite: false, side: THREE.DoubleSide }), s => {
      s.uniforms.tS = { value: TEX };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 fa;attribute vec3 fl;varying vec4 vF;varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=fa;vL=fl;');
      s.fragmentShader = patch(s.fragmentShader, [['#include <common>', '#include <common>\nvarying vec4 vF;varying vec3 vL;uniform sampler2D tS;float fD;'], ['#include <map_fragment>', `
        float T=vF.y-zeit,q=vF.x+vF.z*3.7;vec4 a=texture2D(tS,vec2(q*.085+sin(T*1.3+vF.z)*.012,T*.42)),b=texture2D(tS,vec2(q*.21+.3,T*.95+.2)),c=texture2D(tS,vec2(q*.06+.6,T*.2));
        float dicht=a.r*.55+b.g*.35+c.b*.35,auf=clamp(vF.w,0.,1.),alt=smoothstep(.0,.35,vF.y);
        // Oben noch glasig, im Fallen reißt das Wasser in weiße Fäden auf
        float sch=smoothstep(mix(.52,.42,auf),mix(.86,.68,auf),dicht);fD=mix(.62,smoothstep(mix(.3,.2,auf)+vF.z*.2,.68+vF.z*.12,dicht),alt)*vL.y;fD*=vF.z>.5?.6:.94;
        diffuseColor.rgb=mix(mix(vec3(.10,.15,.145),vec3(.42,.49,.5),alt),vec3(.86,.9,.91),max(sch,auf*.55)*mix(.35,1.,alt));diffuseColor.a=clamp(fD,0.,1.);`],
      ['#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4((b.g-.5)*.9,(a.r-.5)*.5,(a.r-.5)*.9,0.)).xyz);'], ...lichtChunk('vL.x', 'vL.z')]);
    });
    // Tropfen: fliegen beim Aufprall hoch und fallen zurück. Rechnet allein die Grafikkarte
    this.t = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { zeit: { value: 0 }, sonne: { value: new THREE.Vector3(1, 1, 1) }, gr: { value: 1 } },
      vertexShader: 'attribute vec4 v0;attribute vec2 le;uniform float zeit,gr;varying float vA;void main(){float t=fract(zeit/le.x+le.y)*le.x;vec3 p=position+v0.xyz*t+vec3(0.,-4.9*t*t,0.);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(v0.w*gr/-m.z,1.,26.);vA=smoothstep(0.,.08,t)*(1.-smoothstep(le.x*.7,le.x,t))*clamp(v0.w*gr/-m.z,.15,1.);}',
      fragmentShader: 'uniform vec3 sonne;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(sonne,vA*(1.-smoothstep(.35,1.,d))*.75);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    // Sprühnebel: wenige, sehr zarte Schleier dicht am Fuß
    this.n = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { zeit: this.t.uniforms.zeit, sonne: this.t.uniforms.sonne, tS: { value: TEX } },
      vertexShader: 'attribute vec3 ort;attribute vec4 v0;uniform float zeit;varying vec2 vU;varying float vA,vK;void main(){float t=fract(zeit/v0.w+v0.z),s=v0.x*(.55+t*.9);vec3 o=ort+vec3(v0.y*t*1.5,t*v0.x*.55,v0.y*t);vec4 m=modelViewMatrix*vec4(o,1.);m.xy+=position.xy*s;gl_Position=projectionMatrix*m;vU=position.xy;vK=v0.z*7.;vA=sin(t*3.14159)*smoothstep(2.,9.,-m.z);}',
      fragmentShader: 'uniform sampler2D tS;uniform vec3 sonne;uniform float zeit;varying vec2 vU;varying float vA,vK;void main(){float r=length(vU),n=texture2D(tS,vU*.09+vK).b*.6+texture2D(tS,vU.yx*.2+vK*1.7+zeit*.01).b*.4;gl_FragColor=vec4(sonne*.95,vA*.2*smoothstep(1.,.15,r)*smoothstep(.25,.75,n));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const P = { p: [], n: [], fa: [], fl: [], I: [] }, tr = { p: [], v: [], l: [] }, ne = { o: [], v: [] }, r = rand(77); for (const t of b.taeler) if (t.oben) this.fall(t, P, tr, ne, r);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3)); g.setAttribute('fa', new THREE.Float32BufferAttribute(P.fa, 4)); g.setAttribute('fl', new THREE.Float32BufferAttribute(P.fl, 3)); g.setIndex(P.I); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.m); m.renderOrder = 4; m.receiveShadow = false; this.g.add(m);
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(tr.p, 3)); q.setAttribute('v0', new THREE.Float32BufferAttribute(tr.v, 4)); q.setAttribute('le', new THREE.Float32BufferAttribute(tr.l, 2)); const o = new THREE.Points(q, this.t); o.frustumCulled = false; o.renderOrder = 6; this.g.add(o);
    const h = new THREE.InstancedBufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); h.setIndex([0, 1, 2, 0, 2, 3]); h.setAttribute('ort', new THREE.InstancedBufferAttribute(new Float32Array(ne.o), 3)); h.setAttribute('v0', new THREE.InstancedBufferAttribute(new Float32Array(ne.v), 4)); h.instanceCount = ne.o.length / 3; const w = new THREE.Mesh(h, this.n); w.frustumCulled = false; w.renderOrder = 7; this.g.add(w);
  }
  // Eine Strähne vom Rand der Kante bis zum Gumpen: Punkte mit Fallzeit und Aufprall
  bahn(t, d0, vor, r) {
    const b = this.b, s = t.s, x0 = s * (b.hx - t.fall.kante), wl = b.wasser(t.b, s * (b.hx - 26)); let x = x0, z = t.b.zc(x0) + d0, y = tab(t.Y, 0) - 0.12, vx = -s * vor, vy = 0, T = 0, auf = 0, lz = -9; const L = [{ x, y, z, T: 0, auf: 0 }], dt = 0.02;
    for (let i = 0; i < 700; i++) { vy -= 9.81 * dt; x += vx * dt; y += vy * dt; z = t.b.zc(x) + d0 * (1 + Math.min(0.45, T * 0.16)) + 0.35 * b.N.n(T * 1.6, d0 * 0.7 + 9) * Math.min(1, T * 2); T += dt; auf *= 0.955; const h = b.hoehe(x, z) + 0.16; if (y < h) { const e = 0.6, gx = (b.hoehe(x + e, z) - b.hoehe(x - e, z)) / (2 * e), gz = (b.hoehe(x, z + e) - b.hoehe(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz), nx = -gx / l, ny = 1 / l, vn = vx * nx + vy * ny; if (vn < 0) { if (vn < -3 && T - lz > 0.25) { auf = Math.min(1, -vn / 9); L.push({ x, y: h, z, T, auf, prall: -vn }); lz = T; } vx -= vn * nx * 1.05; vy -= vn * ny * 1.05; } y = h; vx *= 0.985; vy *= 0.985; if (vx * -s < 1.5) vx = -s * 1.5; }
      if (y <= wl + 0.04) { L.push({ x, y: wl + 0.02, z, T, auf: 1 }); break; } if (i % 4 === 3) L.push({ x, y, z, T, auf }); } return L;
  }
  fall(t, P, tr, ne, r) {
    const b = this.b, w = t.w * 0.92, M = 46; for (const sch of [0, 1]) {
      const S = [], n = sch ? 9 : 13; for (let i = 0; i < n; i++) { const e = i / (n - 1) * 2 - 1; S.push({ e, L: this.bahn(t, e * w * (sch ? 0.82 : 1), 2.1 + (sch ? 0.7 : 0) - 0.8 * e * e + 0.25 * b.N.n(e * 5, sch * 9 + t.fall.k)) }); }
      const o0 = P.p.length / 3; S.forEach(({ e, L }, i) => { const Te = L[L.length - 1].T; for (let k = 0; k < M; k++) { const T = Te * k / (M - 1); let j = 1; while (j < L.length - 1 && L[j].T < T) j++; const A = L[j - 1], B = L[j], u = Math.min(1, Math.max(0, (T - A.T) / (B.T - A.T || 1))), f = q => A[q] + (B[q] - A[q]) * u, x = f('x'), z = f('z'); P.p.push(x, f('y'), z); P.fa.push(e * w, T, sch, f('auf')); P.fl.push(b.sonneBei(x, z), 1 - Math.max(0, Math.abs(e) - 0.55) / 0.45, 0.95); if (i && k) { const q = o0 + i * M + k; P.I.push(q - M - 1, q - 1, q - M, q - 1, q, q - M); } }
        // Tropfen und Nebel an den Aufprallstellen
        if (!sch) for (const q of L) { const unten = q === L[L.length - 1], v = unten ? 6 : q.prall || 0; if (v < 3) continue; for (let k = 0; k < (unten ? 34 : 14); k++) { const a = r() * 6.283, h = (0.5 + r() * 1.5) * (unten ? 1 : 0.8), hoch = (1.2 + r() * 3.4) * Math.min(1.2, v / 6); tr.p.push(q.x + (r() - 0.5) * 0.9, q.y + 0.05, q.z + (r() - 0.5) * 0.9); tr.v.push(Math.cos(a) * h - t.s * 0.9, hoch, Math.sin(a) * h, 0.025 + 0.05 * r() ** 2); tr.l.push(hoch / 4.9 + 0.05, r()); } if (i % (unten ? 2 : 4) === 0) for (let k = 0; k < (unten ? 3 : 1); k++) { ne.o.push(q.x - t.s * r() * 1.5, q.y + 0.5, q.z + (r() - 0.5) * 2); ne.v.push((unten ? 3.8 : 1.7) * (0.7 + r() * 0.6), -t.s * (0.4 + r()), r(), 3.5 + r() * 3); } } }); }
  }
  bild(zeit, sonnenlicht, px) { this.t.uniforms.zeit.value = zeit; this.t.uniforms.sonne.value.copy(sonnenlicht); this.t.uniforms.gr.value = px; }
}
