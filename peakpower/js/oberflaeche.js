// Echte Oberflächen für Fahrzeuge: weiche Eckenschatten, Staub in Fugen und unten, ungleichmäßiger Glanz, feines Korn.
// Die Eckenschatten kommen aus einem Raster um das ganze Fahrzeug (3D-Textur): je Zelle, wie viel Himmel sie sieht (a) und aus welcher Richtung (rgb).
import * as THREE from 'three';
import { A } from './dateien.js';
import { rand } from './berg.js';
const V3 = THREE.Vector3, merk = new Map(), OHNE = /led|linse|rueck|schirm|glas|schild|^luchsd|dname/;
let korn = null;
function kornfeld() { if (korn) return korn; const n = 32, r = rand(41), d = new Uint8Array(n ** 3 * 4); for (let i = 0; i < d.length; i++) d[i] = r() * 256; korn = new THREE.Data3DTexture(d, n, n, n); korn.wrapS = korn.wrapT = korn.wrapR = THREE.RepeatWrapping; korn.minFilter = korn.magFilter = THREE.LinearFilter; korn.unpackAlignment = 1; korn.needsUpdate = true; return korn; }

function raster(g) {
  const h = A.klein ? 0.065 : 0.045, b = new THREE.Box3(), inv = g.matrixWorld.clone().invert(), P = [new V3(), new V3(), new V3()], T = [], e1 = new V3(), e2 = new V3(), m = new THREE.Matrix4();
  g.traverse(o => { if (!o.isMesh || /glas|^luchsd/.test(o.material.userData.key || '')) return; const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, w = new Float32Array(p.count * 3); m.multiplyMatrices(inv, o.matrixWorld); const v = P[0]; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); w[i * 3] = v.x; w[i * 3 + 1] = v.y; w[i * 3 + 2] = v.z; b.expandByPoint(v); } T.push([w, ix ? ix.array : null, n]); });
  const boden = b.min.y; b.expandByScalar(h * 4); const X = Math.ceil((b.max.x - b.min.x) / h), Y = Math.ceil((b.max.y - b.min.y) / h), Z = Math.ceil((b.max.z - b.min.z) / h), voll = new Uint8Array(X * Y * Z), id = (x, y, z) => x + X * (y + Y * z), { x: bx, y: by, z: bz } = b.min;
  for (const [w, ix, n] of T) for (let i = 0; i < n; i += 3) { const a = (ix ? ix[i] : i) * 3, c = (ix ? ix[i + 1] : i + 1) * 3, d = (ix ? ix[i + 2] : i + 2) * 3; P[0].set(w[a], w[a + 1], w[a + 2]); e1.set(w[c], w[c + 1], w[c + 2]).sub(P[0]); e2.set(w[d], w[d + 1], w[d + 2]).sub(P[0]); const k = Math.max(1, Math.ceil(Math.max(e1.length(), e2.length(), P[1].copy(e1).sub(e2).length()) / (h * 0.7))); for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) { const s = u / k, t = v / k; voll[id((P[0].x + e1.x * s + e2.x * t - bx) / h | 0, (P[0].y + e1.y * s + e2.y * t - by) / h | 0, (P[0].z + e1.z * s + e2.z * t - bz) / h | 0)] = 1; } }
  const R = [], weg = A.klein ? [1, 2, 3.5, 6, 10] : [1, 2, 3, 4.5, 6.5, 9.5, 14]; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) { const l = Math.hypot(x, y, z); if (l) R.push([x / l, y / l, z / l]); }
  const S = R.map(r => weg.map(w => [Math.round(r[0] * w), Math.round(r[1] * w), Math.round(r[2] * w)])), nR = R.length, W = weg.map(w => Math.min(1, w * h / 0.75) ** 0.8), D = new Uint8Array(X * Y * Z * 4).fill(255), nah = new Uint8Array(X * Y * Z); for (let i = 0; i < nah.length * 4; i += 4) D[i] = D[i + 1] = D[i + 2] = 128;
  for (let z = 2; z < Z - 2; z++) for (let y = 2; y < Y - 2; y++) for (let x = 2; x < X - 2; x++) if (voll[id(x, y, z)]) for (let c = -2; c < 3; c++) for (let a = -2; a < 3; a++) for (let q = -2; q < 3; q++) nah[id(x + q, y + a, z + c)] = 1;
  const by0 = (boden - by) / h; for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const i = id(x, y, z); if (!nah[i] || voll[i]) continue; let s = 0, sx = 0, sy = 0, sz = 0; for (let r = 0; r < nR; r++) { let v = 1; const Q = S[r]; for (let k = 0; k < Q.length; k++) { const p = x + Q[k][0], q = y + Q[k][1], t = z + Q[k][2]; if (q < by0) { v = 0.45; break; } if (p < 0 || t < 0 || p >= X || q >= Y || t >= Z) break; if (voll[id(p, q, t)]) { v = k ? W[k - 1] : 0; break; } } s += v; sx += v * R[r][0]; sy += v * R[r][1]; sz += v * R[r][2]; } const j = i * 4; D[j] = 128 + sx / nR * 254; D[j + 1] = 128 + sy / nR * 254; D[j + 2] = 128 + sz / nR * 254; D[j + 3] = s / nR * 255; }
  // Belegte Zellen bekommen den Mittelwert der freien Nachbarn, damit beim Überblenden keine schwarzen Ränder entstehen
  for (let z = 1; z < Z - 1; z++) for (let y = 1; y < Y - 1; y++) for (let x = 1; x < X - 1; x++) { const i = id(x, y, z); if (!voll[i]) continue; let n = 0, a = 0, c = 0, d = 0, e = 0; for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) for (let t = -1; t < 2; t++) { const j = id(x + q, y + r, z + t); if (voll[j]) continue; n++; a += D[j * 4]; c += D[j * 4 + 1]; d += D[j * 4 + 2]; e += D[j * 4 + 3]; } const j = i * 4; if (n) { D[j] = a / n; D[j + 1] = c / n; D[j + 2] = d / n; D[j + 3] = e / n; } else D[j + 3] = 40; }
  const t = new THREE.Data3DTexture(D, X, Y, Z); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return { t, o: b.min.clone(), g: new V3(X * h, Y * h, Z * h), h, boden };
}

// g: fertiges Fahrzeug mit userData.stelle, staub: 0 sauber bis 1 schmutzig, R: Radhalbmesser (für die Rillen der Reifen)
export function echt(g, spec, staub = 0.5) {
  const ruhe = spec.hub * 0.58, lage = spec.xs.flatMap(z => [0, 1].map(() => ({ len: z < 0 && spec.starr ? (spec.hub - spec.starr) * 0.58 : ruhe, w: 0, dreh: 0 }))), key = spec.id + (A.klein ? 'k' : '');
  if (!merk.has(key)) { g.userData.stelle([0, 0, 0], [0, 1, 0], [0, 0, 1], lage); g.updateMatrixWorld(true); const t = performance.now(); merk.set(key, raster(g)); g.userData.rasterzeit = performance.now() - t; } const r = merk.get(key), inv = { value: new THREE.Matrix4() }, U = { uEck: { value: r.t }, uEo: { value: r.o }, uEg: { value: r.g }, uKorn: { value: kornfeld() }, uFz: inv, uBod: { value: r.boden } }, stelle = g.userData.stelle;
  g.userData.stelle = (...a) => { stelle(...a); g.updateMatrix(); inv.value.copy(g.matrix).invert(); };
  const fertig = new Set(); g.traverse(o => { const m = o.material; if (!m || fertig.has(m)) return; fertig.add(m); const k = m.userData.key || ''; if (!m.isMeshStandardMaterial || OHNE.test(k)) return; const alt = m.onBeforeCompile, gummi = /reifen/.test(k), innen = /innen|mulde/.test(k), pk = m.customProgramCacheKey?.() ?? ''; const st = { value: staub * (gummi ? 1.25 : innen ? 0.5 : /lack|weiss/.test(k) ? (spec.starr ? 1 : 0.7) : /rand|orange/.test(k) ? 0.5 : 1) }, ab = { value: /dunkel|karbon|rohr|stahl|guss|felge|tief/.test(k) ? 1 : 0 }, rr = { value: gummi ? 1 : 0 }, fk = { value: gummi ? 0.16 : /lack|weiss|rand/.test(k) ? 0 : 0.09 };
    m.onBeforeCompile = (s, re) => { alt.call(m, s, re); Object.assign(s.uniforms, U, { uStaub: st, uGummi: rr, uFein: fk, uAbr: ab });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uFz;varying vec3 vFz;varying vec3 vFn;varying vec3 vOb;').replace('#include <project_vertex>', '#include <project_vertex>\n{mat4 q=uFz*modelMatrix;vFz=(q*vec4(transformed,1.)).xyz;vFn=mat3(q)*objectNormal;vOb=position;}');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform highp sampler3D uEck;uniform highp sampler3D uKorn;uniform vec3 uEo;uniform vec3 uEg;uniform float uStaub;uniform float uGummi;uniform float uFein;uniform float uAbr;uniform float uBod;varying vec3 vFz;varying vec3 vFn;varying vec3 vOb;float eEck;float eSt;float eN;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{vec3 n=normalize(vFn);if(!gl_FrontFacing)n=-n;vec4 e=texture(uEck,(vFz+n*${(r.h * 1.35).toFixed(4)}-uEo)/uEg);eEck=clamp(e.a+2.*dot((e.rgb-.502)*.5,n)*1.,0.,1.);eEck=mix(.06,1.,smoothstep(0.,.92,eEck));
float a=texture(uKorn,vOb*.115).r,b=texture(uKorn,vOb*.36+.3).g,c=texture(uKorn,vOb*1.3).b,f=texture(uKorn,vOb*4.1).a;eN=a*.3+b*.33+c*.22+f*.15;float h=clamp((vFz.y-uBod)/1.35,0.,1.),z=smoothstep(.4,.66,eN);
float d=mix(.62,.07,sqrt(h))+.42*(1.-eEck)*(1.-.4*h)+.16*max(n.y,0.)*(1.-.6*h);d*=.35+z;float sp=smoothstep(.7,.78,texture(uKorn,vOb*2.3+.7).r*.75+f*.3)*(1.-smoothstep(.15,.75,h));d+=sp*.4;
if(uGummi>.5){float q=length(vOb.yz),g=smoothstep(${(spec.rad * 0.995).toFixed(4)},${(spec.rad * 0.955).toFixed(4)},q>${((spec.radh || 9) * 0.9).toFixed(4)}&&${spec.radh ? 'true' : 'false'}?q*${(spec.rad / (spec.radh || spec.rad)).toFixed(4)}:q);d=d*(.35+.75*g)+.08;diffuseColor.rgb*=mix(1.55,.9,g)*(.75+.5*eN);}
eSt=clamp(d*uStaub,0.,.82);vec3 sf=mix(vec3(.3,.235,.165),vec3(.47,.385,.285),c);float ke=uAbr*smoothstep(.62,.8,e.a)*smoothstep(.62,.74,texture(uKorn,vOb*9.).g*.6+c*.4);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.3,.3),ke*.3);eN*=1.-.5*ke;diffuseColor.rgb=mix(diffuseColor.rgb*(.93+.14*b),sf,eSt);}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(mix(roughnessFactor*(.72+.56*eN),.95,eSt),.03,1.);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-eSt;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(uFein>0.){float w=uFein*(1.-smoothstep(4.,14.,length(vViewPosition)));if(w>.002)normal=normalize(normal+w*(texture(uKorn,vOb*5.5).rgb+.6*texture(uKorn,vOb*13.).gbr-.8));}')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-.95*eSt;material.clearcoatRoughness=clamp(material.clearcoatRoughness+.12*eN*eN+.4*eSt,.03,1.);\n#endif')
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
{float nv=saturate(dot(normal,normalize(vViewPosition)));float so=clamp(pow(nv+eEck,exp2(-16.*material.roughness-1.))-1.+eEck,0.,1.);reflectedLight.indirectSpecular*=so;
#if NUM_DIR_LIGHTS > 0
reflectedLight.indirectDiffuse+=directionalLights[0].color*uLi*vec3(.13,.115,.07)*(.55-.45*normalize(vFn).y)*diffuseColor.rgb*(1.-metalnessFactor)*RECIPROCAL_PI;
#endif
reflectedLight.indirectDiffuse*=eEck;reflectedLight.directDiffuse*=mix(.72,1.,smoothstep(0.,.5,eEck));
#ifdef USE_CLEARCOAT
clearcoatSpecularIndirect*=clamp(so*.8+.2*eEck,0.,1.);
#endif
}`); };
    m.customProgramCacheKey = () => pk + 'echt' + spec.id + (A.klein ? 'k' : ''); m.needsUpdate = true; });
  return g;
}
