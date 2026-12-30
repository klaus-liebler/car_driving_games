// Wanderer, Kühe, Schafe, Ziegen und Hunde aus Microsoft Rocketbox (MIT). Die Haltung jedes Wesens wird hier aus Bewegungen
// gemischt und als Zeile von 3x4-Matrizen je Knochen in eine Textur geschrieben, der Shader verformt damit das Netz.
import * as THREE from 'three';
import { A } from './dateien.js';
const ART = { wanderer: ['m1', 'm2', 'm3'], wanderin: ['w1', 'w2', 'w3'], kuh: ['kuh1', 'kuh2'], schaf: ['schaf1'], ziege: ['ziege1', 'ziege2'], hund: ['hund1', 'hund2'] };
const BREIT = 33 * 3, ZEILEN = 96, MAX = 48;
const HAUT = `
uniform highp sampler2D posen;attribute vec4 kni,knw,ort,art;
void stell(inout vec3 p,inout vec3 n){
  int z=int(art.y+.5);vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.);
  for(int i=0;i<4;i++){float w=knw[i];if(w<.004)continue;int x=int(kni[i]+.5)*3;a+=texelFetch(posen,ivec2(x,z),0)*w;b+=texelFetch(posen,ivec2(x+1,z),0)*w;c+=texelFetch(posen,ivec2(x+2,z),0)*w;}
  vec4 q=vec4(p,1.);p=vec3(dot(a,q),dot(b,q),dot(c,q));n=normalize(vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n)));
  float k=cos(art.w),s=sin(art.w);p.yz=vec2(p.y*k-p.z*s,p.y*s+p.z*k);n.yz=vec2(n.y*k-n.z*s,n.y*s+n.z*k);k=cos(art.x);s=sin(art.x);p.xz=vec2(p.x*k+p.z*s,p.z*k-p.x*s);n.xz=vec2(n.x*k+n.z*s,n.z*k-n.x*s);p=p*ort.w+ort.xyz;
}
`;
const roh = async t => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); };
const teil = u => { let o = 0; return n => u.slice(o, o += n).buffer; };
export class Figuren3D {
  static async bereit() {
    if (A.figurenN) return; const N = {};
    for (const [k, q] of Object.entries(A.figuren)) { const f = N[k] = { ...q, lod: [], bew: {}, vorn: new Set(q.vorn || []) }; for (const l of q.lod) { const n = l.nv, t = teil(await roh(l.d)), p = new Int16Array(t(n * 6)), pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pos[i] = p[i] / 8000; f.lod.push({ pos, uv: new Uint16Array(t(n * 4)), nor: new Int8Array(t(n * 3)), kni: new Uint8Array(t(n * 4)), knw: new Uint8Array(t(n * 4)), ix: new Uint16Array(t(l.ni * 2)) }); } for (const b in q.bew) { const r = new Int16Array((await roh(q.bew[b].d)).buffer), a = new Float32Array(r.length); for (let i = 0; i < r.length; i++) a[i] = r[i] / 8000; f.bew[b] = { ...q.bew[b], a, d: null }; } }
    A.figurenN = N; A.figuren = null;
  }
  constructor(luft, patch, lichtChunk) {
    this.g = new THREE.Group(); this.L = {}; this.posen = new Float32Array(BREIT * ZEILEN * 4); const t = this.tex = new THREE.DataTexture(this.posen, BREIT, ZEILEN, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; const u = { value: t }, tief = this.tief(u);
    for (const [k, q] of Object.entries(A.figurenN)) { const m = new THREE.MeshStandardMaterial({ map: A['fig_' + k], roughness: 0.86, alphaTest: q.art === 'mensch' ? 0.45 : 0, side: q.art === 'mensch' ? THREE.DoubleSide : THREE.FrontSide }); m.userData.key = 'figur' + q.art;
      luft(m, s => { s.uniforms.posen = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HAUT + 'varying float vS;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal,pW=position;stell(pW,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=pW;vS=art.z;'); s.fragmentShader = patch(s.fragmentShader, [['#include <common>', '#include <common>\nvarying float vS;'], ...lichtChunk('vS', '1.')]); });
      this.L[k] = q.lod.map((l, i) => { const g = new THREE.InstancedBufferGeometry(), a = (n, d, s, z) => g.setAttribute(n, new THREE.BufferAttribute(d, s, z)); a('position', l.pos, 3); a('normal', l.nor, 3, true); a('uv', l.uv, 2, true); a('kni', l.kni, 4); a('knw', l.knw, 4, true); g.setIndex(new THREE.BufferAttribute(l.ix, 1)); for (const n of ['ort', 'art']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); } g.instanceCount = 0; const n = new THREE.Mesh(g, m); n.frustumCulled = false; n.castShadow = !i; n.receiveShadow = true; n.customDepthMaterial = tief; this.g.add(n); return n; }); }
  }
  tief(u) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.uniforms.posen = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HAUT).replace('#include <begin_vertex>', 'vec3 nW=vec3(0.,1.,0.),transformed=position;stell(transformed,nW);'); }; m.customProgramCacheKey = () => 'figurT'; return m; }
  static art(w) { const l = ART[w.netz]; return l && l[(w.fig ?? w.f) % l.length]; }
  // Haltung mischen: Beine und Rumpf aus Gehen/Stehen, bei Tieren Hals und Kopf aus dem Senken zum Grasen, bei Menschen Winken obenauf
  haltung(q, w, zeile) {
    const P = this.posen, o0 = zeile * BREIT * 4, B = q.bew, bild = (b, t, reih) => { const x = reih ? Math.max(0, Math.min(b.n - 1.001, t * (b.n - 1))) : (t % 1 + 1) % 1 * b.n, i = Math.floor(x); return [b.a, i * q.kn * 12, (reih ? i + 1 : (i + 1) % b.n) * q.kn * 12, x - i]; }, zeit = w.zeit + w.nr * 1.7;
    const geh = bild(B.gehen, w.weg_ / (B.gehen.weg * w.s)), steh = bild(B.stehen, zeit / B.stehen.dauer), g = Math.min(1, w.gang), dr = B.winken ? bild(B.winken, (w.wach - 0.4) / B.winken.dauer, true) : bild(B.grasen, w.kopf + (w.kopf > 0.5 ? 0.02 * Math.sin(zeit * 5) : 0), true), wi = B.winken ? w.wink : 0;
    for (let k = 0; k < q.kn; k++) { const vorn = q.vorn.has(k), dreh = k === q.kopf[1] ? 1 : k === q.kopf[0] || vorn ? 0.5 : 0; for (let j = 0; j < 12; j++) { const e = k * 12 + j, m = b => b[0][b[1] + e] * (1 - b[3]) + b[0][b[2] + e] * b[3]; let v; if (vorn && w.kopf > 0.01) v = m(dr); else { v = g > 0.99 ? m(geh) : g < 0.01 ? m(steh) : m(geh) * g + m(steh) * (1 - g); if (wi > 0.01) v += (m(dr) - v) * wi; } P[o0 + e] = v; }
      if (dreh && Math.abs(w.blick) > 0.01) { const a = Math.max(-1.1, Math.min(1.1, w.blick)) * dreh * 0.8, c = Math.cos(a), s = Math.sin(a), [hx, , hz] = q.hals, i = o0 + k * 12; for (let j = 0; j < 4; j++) { const x = P[i + j] - (j === 3 ? hx : 0), z = P[i + 8 + j] - (j === 3 ? hz : 0); P[i + j] = x * c + z * s + (j === 3 ? hx : 0); P[i + 8 + j] = z * c - x * s + (j === 3 ? hz : 0); } } }
  }
  stelle(W, auge, stufe) {
    const nah = [15, 28, 50][stufe], weit = [150, 280, 420][stufe]; let z = 0; for (const l of Object.values(this.L)) for (const m of l) m.geometry.instanceCount = 0;
    for (const w of W) { const k = Figuren3D.art(w); if (!k) continue; const q = A.figurenN[k], d = Math.hypot(w.x - auge.x, w.z - auge.z, w.y - auge.y); if (d > weit * Math.min(1.3, 0.5 + q.hoch * 0.4) || z >= ZEILEN) continue; const g = this.L[k][d < nah * (0.6 + q.hoch * 0.35) ? 0 : 1].geometry, i = g.instanceCount; if (i >= MAX) continue; g.instanceCount++; this.haltung(q, w, z); g.attributes.ort.setXYZW(i, w.x, w.y, w.z, w.s); g.attributes.art.setXYZW(i, w.a, z++, w.li, w.neig); }
    if (z) this.tex.needsUpdate = true; for (const l of Object.values(this.L)) for (const m of l) { m.visible = m.geometry.instanceCount > 0; if (m.visible) m.geometry.attributes.ort.needsUpdate = m.geometry.attributes.art.needsUpdate = true; }
  }
}
