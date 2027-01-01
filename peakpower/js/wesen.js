// Steinböcke, Gämsen und Murmeltiere zeichnen (alles andere: figuren.js): fertige Netze aus assets/wesen.json, Bewegung über Gelenke im Shader
import * as THREE from 'three';
import { A } from './dateien.js';
const GELENK = `
uniform vec4 gl[12];attribute vec4 gel,ort,art,mehr;
void dreh(inout vec3 p,inout vec3 n,float id,float w){
  if(w<.003)return;vec4 g=gl[int(id+.5)];float k=g.z,a=0.,b=0.,ph=art.y+g.w;
  if(k<1.5)a=.42*art.z*sin(ph);else if(k<2.5)a=.85*art.z*max(0.,-cos(ph));else if(k<3.5){a=art.w*g.w;b=mehr.y*.8;}else if(k<4.5){a=art.w*g.w;b=mehr.y*.3;}
  else if(k<5.5)a=.42*art.z*sin(ph);else if(k<6.5)a=-.12*art.z;else if(k<7.5)a=.42*art.z*sin(ph)-mehr.z*(2.35+.22*sin(art.y*3.));else if(k<8.5)a=.12*sin(art.y*.7+mehr.x*9.);else if(k<9.5)b=mehr.y;else if(k<10.5){b=(.1+.1*art.z)*sin(art.y*.9+mehr.x*9.+g.w);a=.03*sin(art.y*.6+g.w);}else a=mehr.z*g.w;
  a*=w/255.;b*=w/255.;float c=cos(a),s=sin(a);p.yz-=g.xy;p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);c=cos(b);s=sin(b);p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s);n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);p.yz+=g.xy;
}
void stell(inout vec3 p,inout vec3 n){dreh(p,n,gel.z,gel.w);dreh(p,n,gel.x,gel.y);float c=cos(mehr.w),s=sin(mehr.w);p.y+=abs(sin(art.y))*.012*art.z;p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);c=cos(art.x);s=sin(art.x);p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s);n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);p=p*ort.w+ort.xyz;}
`;
const roh = async t => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); };
const FELL = { steinbock: 0.8, gams: 0.8, murmel: 0.9, maennchen: 0.9, trike: -1, stego: -1, brachio: -0.8, para: -0.8, raptor: -0.7, rex: -1 }, MAX = 40;
export class Wesen3D {
  // netze einmal auspacken; werkzeug: luft, patch, lichtChunk aus welt.js
  static async bereit() { if (A.wesenN) return; A.wesenN = await this.auspacken(A.wesen); A.wesen = null; }
  // Dinosaurier kommen erst mit der Vulkanregion dazu
  async dazu(J) { const N = await Wesen3D.auspacken(J), L = new THREE.TextureLoader(), B = {}, hol = async (n, srgb) => { const t = await L.loadAsync(n); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    await Promise.all(Object.entries(J).filter(([, q]) => q.bild).map(async ([k, q]) => { const [m, n] = await Promise.all([hol(`assets/${A.klein ? 'klein/' : ''}dino_${k}.webp`, true), q.bild > 1 && !A.klein ? hol(`assets/dino_${k}_n.webp`) : null]); B[k] = { m, n }; })); Object.assign(A.wesenN, N); this.bau(N, B); }
  static async auspacken(J) { const N = {}; for (const [k, q] of Object.entries(J)) { N[k] = { g: q.g, hoch: q.hoch, nf: q.nf, lod: [] }; for (const l of q.lod) { const u = await roh(l.d), n = l.nv; let o = 0; const nimm = z => u.slice(o, o += z); const p = new Int16Array(nimm(n * 6).buffer), pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pos[i] = p[i] / 4000; const nor = new Int8Array(nimm(n * 3).buffer), far = []; for (let f = 0; f < q.nf; f++) far.push(nimm(n * 4)); const gel = nimm(n * 4), ix = new Uint16Array(nimm(l.ni * 2).buffer), uv = q.bild ? new Uint16Array(nimm(n * 4).buffer) : null; N[k].lod.push({ pos, nor, far, gel, ix, uv }); } } return N; }
  constructor(luft, patch, lichtChunk) {
    this.g = new THREE.Group(); this.L = {}; this.luft = [luft, patch, lichtChunk]; this.bau(A.wesenN);
  }
  bau(N, B = {}) {
    for (const [k, q] of Object.entries(N)) { const gl = { value: Array.from({ length: 12 }, (_, i) => new THREE.Vector4(...(q.g[i] || [0, 0, 0, 0]))) }, m = this.mat(k, gl, B[k]), t = this.tief(gl); this.L[k] = Array.from({ length: q.nf }, (_, f) => q.lod.map((l, i) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(l.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(l.nor, 3, true)); g.setAttribute('far', new THREE.BufferAttribute(l.far[f], 4, true)); g.setAttribute('gel', new THREE.BufferAttribute(l.gel, 4)); if (l.uv) g.setAttribute('uv', new THREE.BufferAttribute(l.uv, 2, true)); g.setIndex(new THREE.BufferAttribute(l.ix, 1)); for (const a of ['ort', 'art', 'mehr', 'ton']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(a, b); } g.instanceCount = 0; const n = new THREE.Mesh(g, m); n.frustumCulled = false; n.castShadow = !i; n.receiveShadow = true; n.customDepthMaterial = t; this.g.add(n); return n; })); }
  }
  mat(k, gl, bild) {
    const [luft, patch, lichtChunk] = this.luft, m = new THREE.MeshStandardMaterial({ roughness: bild ? 0.8 : 0.88, ...(bild ? { map: bild.m, normalMap: bild.n } : {}) }); m.userData.key = bild ? 'wesenB' + (bild.n ? 1 : 0) : 'wesen'; const fell = { value: FELL[k] };
    return luft(m, s => { s.uniforms.gl = gl; s.uniforms.fell = fell;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GELENK + 'attribute vec4 far,ton;varying vec3 vO,vC;varying float vS;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal,pW=position;stell(pW,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=pW;vO=position;vC=pow(far.rgb,vec3(2.2))*mix(vec3(1.),ton.rgb,far.a);vS=ton.a;');
      s.fragmentShader = patch(s.fragmentShader, [['#include <common>', `#include <common>\nvarying vec3 vO,vC;varying float vS;uniform float fell;float hh(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 a=vec4(0.,1.,57.,58.)+dot(i,vec3(1.,57.,113.));vec4 u=fract(sin(a)*43758.5),v=fract(sin(a+113.)*43758.5);vec4 w=mix(u,v,f.z);vec2 q=mix(w.xy,w.zw,f.y);return mix(q.x,q.y,f.x);}`],
bild ? ['#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vC;'] :
        ['#include <map_fragment>', 'float nz=(hh(vO*vec3(95.,38.,38.))+hh(vO*vec3(210.,80.,80.))-1.)*fell*smoothstep(34.,9.,length(vWelt-cameraPosition));diffuseColor.rgb=vC*(1.+nz*.55);if(fell<0.){float e=length(vWelt-cameraPosition);vec3 q=vO+.02*hh(vO*19.);float s=hh(q*vec3(62.,62.,62.)),f=abs(hh(q*vec3(17.,30.,17.))-.5);diffuseColor.rgb=vC*(1.-.42*smoothstep(.07,.0,f)*smoothstep(90.,30.,e))*(1.+.5*(smoothstep(.25,.6,s)-.6)*smoothstep(50.,14.,e));}'],
        ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*sunC*vS*max(fell,0.)*.35*pow(1.-abs(dot(normalize(cameraPosition-vWelt),inverseTransformDirection(normal,viewMatrix))),3.)*(.3+max(dot(normalize(vWelt-cameraPosition),sunD),0.));'], ...lichtChunk('vS', '1.')]); });
  }
  tief(gl) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { s.uniforms.gl = gl; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GELENK).replace('#include <begin_vertex>', 'vec3 nW=vec3(0.,1.,0.),transformed=position;stell(transformed,nW);'); }; m.customProgramCacheKey = () => 'wesenT'; return m; }
  // Liste: {netz, f, x, y, z, s, a, ph, gang, kopf, blick, wink, neig, ton: [r,g,b], li}
  stelle(W, auge, stufe) {
    const nah = [16, 30, 55][stufe], weit = [150, 280, 420][stufe]; for (const F of Object.values(this.L)) for (const l of F) for (const m of l) m.geometry.instanceCount = 0;
    for (const w of W) { if (!A.wesenN[w.netz]) continue; const d = Math.hypot(w.x - auge.x, w.z - auge.z, w.y - auge.y), k = A.wesenN[w.netz].hoch * (w.T?.dino ? w.s : 1); if (d > weit * Math.min(w.T?.dino ? 2.6 : 1.3, 0.5 + k * 0.4)) continue; const m = this.L[w.netz][w.f % this.L[w.netz].length][d < nah * (0.6 + k * 0.35) ? 0 : 1], g = m.geometry, i = g.instanceCount; if (i >= MAX) continue; g.instanceCount++; const a = g.attributes; a.ort.setXYZW(i, w.x, w.y, w.z, w.s); a.art.setXYZW(i, w.a, w.ph, w.gang, w.kopf); a.mehr.setXYZW(i, w.nr * 0.37 % 1, w.blick, w.wink, w.neig); a.ton.setXYZW(i, ...w.ton, w.li); }
    for (const F of Object.values(this.L)) for (const l of F) for (const m of l) { m.visible = m.geometry.instanceCount > 0; if (m.visible) for (const n of ['ort', 'art', 'mehr', 'ton']) m.geometry.attributes[n].needsUpdate = true; }
  }
}
