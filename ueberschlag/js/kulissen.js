// Kulissen neben der Strecke: Tribüne, Startrampe, Gebäude. Eigene Entwürfe aus Grundkörpern.
// Ursprung ist die Mitte der Grundfläche am Boden, die Schauseite zeigt nach +z. Maße und Hindernisse: pieces.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rand } from '../../car_driving_common/js/mathe.js';

const PI = Math.PI, M4 = () => new THREE.Matrix4();
const uhr = { value: 0 };
const bild = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };

// ---- Materialien, einmal je Tageszeit ----------------------------------------------
const fenster = (art, licht) => (g, w, h) => {
  const r = rand(art === 'hoch' ? 5 : 9), nx = 8, ny = art === 'hoch' ? 12 : 4, a = w / nx, b = h / ny; g.fillStyle = licht ? '#000' : art === 'hoch' ? '#c9c5bb' : '#8d9296'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const an = r() < 0.42, warm = r(); const X = x * a + a * 0.1, Y = y * b + b * 0.16, W = a * 0.8, H = b * 0.66;
    if (licht) { if (an) { g.fillStyle = warm < 0.7 ? '#ffcf8a' : '#cfe4ff'; g.globalAlpha = 0.45 + r() * 0.55; g.fillRect(X, Y, W, H); g.globalAlpha = 1; } else r(); continue; }
    const q = g.createLinearGradient(0, Y, 0, Y + H), k = r() * 30 | 0; q.addColorStop(0, `rgb(${70 + k},${98 + k},${118 + k})`); q.addColorStop(1, `rgb(${28 + k},${42 + k},${52 + k})`); g.fillStyle = q; g.fillRect(X, Y, W, H);
    g.fillStyle = '#23282c'; g.fillRect(X + W / 2 - 1.5, Y, 3, H); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(X, Y, W, 4); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(X - 2, Y + H, W + 4, 3);
  }
};
const S = {};
function mats(o) {
  const n = !!o.night; if (S[n]) return S[n]; const std = x => new THREE.MeshStandardMaterial(x);
  const f = (art, u, v) => { const m = bild(512, art === 'hoch' ? 1024 : 512, fenster(art, false)), e = bild(512, art === 'hoch' ? 1024 : 512, fenster(art, true)); return std({ map: m, emissiveMap: e, emissive: 0xffffff, emissiveIntensity: n ? 1.7 : 0, roughness: 0.45, metalness: 0.15 }); };
  return S[n] = {
    matt: std({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), metall: std({ vertexColors: true, roughness: 0.35, metalness: 0.65, side: THREE.DoubleSide }), lack: std({ vertexColors: true, roughness: 0.3, metalness: 0.05 }),
    beton: o.deck, hoch: f('hoch'), buero: f('buero'), glas: std({ color: 0x1b2a33, roughness: 0.06, metalness: 0.7, emissive: 0xffc47a, emissiveIntensity: n ? 0.7 : 0 }),
    licht: std({ color: 0x222222, emissive: 0xfff2d8, emissiveIntensity: n ? 7 : 1.1 }), rot: std({ color: 0x330505, emissive: 0xff2010, emissiveIntensity: n ? 6 : 2 }),
    pv: std({ roughness: 0.16, metalness: 0.55, side: THREE.DoubleSide, map: bild(256, 256, (g, w, h) => { g.fillStyle = '#b9c2c8'; g.fillRect(0, 0, w, h); for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) { g.fillStyle = '#0d1c36'; g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122); g.strokeStyle = '#2c4670'; g.lineWidth = 1; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x * 128 + 3 + i * 20.3, y * 128 + 3); g.lineTo(x * 128 + 3 + i * 20.3, y * 128 + 125); g.moveTo(x * 128 + 3, y * 128 + 3 + i * 20.3); g.lineTo(x * 128 + 125, y * 128 + 3 + i * 20.3); g.stroke(); } } }) })
  };
}
const tafeln = {};
const tafel = (txt, bg, fg, w = 1024, h = 128) => tafeln[txt + bg] ||= new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.12, map: bild(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `800 ${h * 0.68}px Archivo, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h * 0.54, w * 0.94); }) });

// ---- Baukasten: sammelt Körper je Material und verschmilzt sie -------------------------
class Bau {
  constructor(m) { this.m = m; this.l = new Map(); this.g = new THREE.Group(); }
  add(mat, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (rx || ry || rz) g.applyMatrix4(M4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'))); g.translate(x, y, z);
    const m = typeof mat === 'string' ? this.m[mat] : mat;
    if (m.vertexColors) { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    if (!this.l.has(m)) this.l.set(m, []); this.l.get(m).push(g); return this;
  }
  box(mat, w, h, d, x, y, z, color, rx, ry, rz) { return this.add(mat, new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  cyl(mat, r0, r1, h, x, y, z, color, n = 20, rx, ry, rz) { return this.add(mat, new THREE.CylinderGeometry(r1, r0, h, n), color, x, y, z, rx, ry, rz); }
  // Stab zwischen zwei Punkten
  stab(mat, a, b, r, color, n = 6) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), n).toNonIndexed(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const c = A.add(B).multiplyScalar(0.5); return this.add(mat, g, color, c.x, c.y, c.z); }
  // Quader mit Bild in Metern je Kachel
  bild(mat, w, h, d, x, y, z, u, v, rx, ry, rz) { const g = new THREE.BoxGeometry(w, h, d), t = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < t.count; i++) { const a = Math.abs(n.getX(i)) > 0.5 ? d : w, b = Math.abs(n.getY(i)) > 0.5 ? d : h; t.setXY(i, t.getX(i) * Math.max(1, Math.round(a / u)), t.getY(i) * Math.max(1, Math.round(b / v))); } return this.add(mat, g, 0, x, y, z, rx, ry, rz); }
  fertig(name) { const g = new THREE.Group(); if (name) g.name = name; for (const [m, l] of this.l) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = o.receiveShadow = true; g.add(o); } return g; }
}
const gitter = (b, x, z, w, h, step, r, col) => { // Fachwerkmast
  const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [x + p * w / 2, z + q * w / 2]);
  for (const [a, c] of e) b.box('metall', r * 2, h, r * 2, a, h / 2, c, col);
  for (let y = 0, k = 0; y < h - 0.1; y += step, k++) for (let i = 0; i < 4; i++) { const a = e[i], c = e[(i + 1) % 4], t = Math.min(h, y + step); b.stab('metall', [a[0], k & 1 ? t : y, a[1]], [c[0], k & 1 ? y : t, c[1]], r * 0.6, col, 4); b.stab('metall', [a[0], t, a[1]], [c[0], t, c[1]], r * 0.6, col, 4); }
};

// Zuschauer: ein Körper und ein Kopf je Platz, sie hüpfen im Grafikprozessor
let leute; const wippen = m => { m.onBeforeCompile = s => { s.uniforms.uhr = uhr; s.vertexShader = 'uniform float uhr;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=instanceMatrix[3][0]*2.7+instanceMatrix[3][1]*5.1+instanceMatrix[3][2];transformed.y+=pow(max(0.,sin(uhr*(3.+fract(ph)*2.)+ph)),3.)*.24*step(.35,fract(ph*1.7))+pow(max(0.,sin(uhr*.9-instanceMatrix[3][0]*.09)),14.)*.45;'); }; return m; };
function publikum(plaetze) {
  leute ||= { m: wippen(new THREE.MeshStandardMaterial({ roughness: 0.9 })), k: wippen(new THREE.MeshStandardMaterial({ roughness: 0.8 })) };
  const rumpf = mergeGeometries([new THREE.CylinderGeometry(0.17, 0.24, 0.62, 7).translate(0, 0.72, 0), new THREE.BoxGeometry(0.42, 0.3, 0.45).translate(0, 0.38, 0.12), new THREE.BoxGeometry(0.09, 0.5, 0.09).rotateZ(-0.5).translate(0.32, 1.05, 0.05), new THREE.BoxGeometry(0.09, 0.5, 0.09).rotateZ(0.5).translate(-0.32, 1.05, 0.05)].map(g => g.toNonIndexed()));
  const a = new THREE.InstancedMesh(rumpf, leute.m, plaetze.length), b = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.155, 1).translate(0, 1.2, 0), leute.k, plaetze.length), m = M4(), c = new THREE.Color(), r = rand(77);
  const T = [0xc8361f, 0xf6c62f, 0x14616b, 0xf2efe9, 0x2b5fb8, 0x3a3f45, 0x6cbf2c, 0xe08a2c, 0x8b3a6b, 0x9fb7c4], H = [0xf0c8a4, 0xd9a47c, 0xa8744c, 0x6e4630, 0x4a2f20];
  plaetze.forEach(([x, y, z], i) => { m.makeRotationY((r() - 0.5) * 0.7).setPosition(x + (r() - 0.5) * 0.2, y, z); a.setMatrixAt(i, m); b.setMatrixAt(i, m); a.setColorAt(i, c.setHex(T[r() * T.length | 0]).multiplyScalar(0.6 + r() * 0.4)); b.setColorAt(i, c.setHex(H[r() * H.length | 0])); });
  a.castShadow = true; a.receiveShadow = b.receiveShadow = true; for (const o of [a, b]) { o.frustumCulled = false; o.userData.keinGeist = true; } return [a, b];
}

// Weiche Teilchen für Rauch und Feuer
const wolke = (tint, add) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { tint: { value: new THREE.Color(...tint) } }, vertexShader: 'attribute vec2 dat;varying float a;void main(){a=dat.y;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(700.,dat.x*900./max(1.,-q.z));}', fragmentShader: 'varying float a;uniform vec3 tint;void main(){float r=length(gl_PointCoord-.5)*2.;float k=smoothstep(1.,.05,r)*a;if(k<.01)discard;gl_FragColor=vec4(tint*(1.1-.35*gl_PointCoord.y),k);}' });
function teilchen(N, tint, add) {
  const p = new Float32Array(N * 3), d = new Float32Array(N * 2), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('dat', new THREE.BufferAttribute(d, 2));
  const o = new THREE.Points(g, wolke(tint, add)), ps = [...Array(N)].map(() => ({ l: 0 })); o.frustumCulled = false; o.userData.keinGeist = true; let k = 0;
  return { o, neu(q) { ps[k] = { ...q, L: q.l }; k = (k + 1) % N; }, step(dt) { ps.forEach((q, i) => { if (q.l > 0) { q.l -= dt; for (let j = 0; j < 3; j++) { q.p[j] += q.v[j] * dt; q.v[j] *= 1 - 0.9 * dt; p[i * 3 + j] = q.p[j]; } q.s += q.g * dt; d[i * 2] = q.s; d[i * 2 + 1] = q.a * Math.min(1, Math.max(0, q.l / q.L) * 1.6); } else d[i * 2 + 1] = 0; }); g.attributes.position.needsUpdate = g.attributes.dat.needsUpdate = true; } };
}
export function flammen() {
  const g = new THREE.Group(), N = 260, p = new Float32Array(N * 3), d = new Float32Array(N * 2), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); q.setAttribute('dat', new THREE.BufferAttribute(d, 2));
  const o = new THREE.Points(q, wolke([2.6, 0.85, 0.16], true)); o.frustumCulled = false; g.add(o);
  return { g, tick(dt, dist, t) { if (dist > 500) return; for (let i = 0; i < N; i++) { const a = i / N * PI * 2, f = (t * (1.3 + i % 7 * 0.12) + i * 0.618) % 1; p[i * 3] = Math.cos(a) * 8.4 + Math.sin(t * 5 + i) * 0.18 * f; p[i * 3 + 1] = Math.sin(a) * 8.4 + f * 2.3; p[i * 3 + 2] = Math.sin(i * 12.9) * 0.4; d[i * 2] = 1.7 * (1 - f * 0.75); d[i * 2 + 1] = 0.5 * (1 - f); } q.attributes.position.needsUpdate = q.attributes.dat.needsUpdate = true; } };
}

// ---- Die einzelnen Kulissen ---------------------------------------------------------
const BAU = {
  tribuene(b, o) {
    const N = 12, W = 52, plaetze = [], r = rand(31);
    for (let i = 0; i < N; i++) { const y = 1.5 + i * 0.72, z = 5.6 - i * 1.3; b.box('beton', W, 0.72, 1.32, 0, y - 0.36, z); b.box('lack', W - 1, 0.06, 0.42, 0, y + 0.4, z - 0.25, i % 4 < 2 ? 0x14616b : 0xc8361f); for (let k = 0; k < 74; k++) { const x = -25.4 + k * 0.69; if (Math.abs(Math.abs(x) - 8.7) < 0.8 || r() < 0.2) continue; plaetze.push([x, y, z - 0.2]); } }
    b.box('beton', W, 1.2, 0.3, 0, 1.4, 6.5); b.box('beton', W, 10.4, 0.4, 0, 5.2, -10.2); for (const q of [-1, 1]) for (let i = 0; i < N; i++) b.box('beton', 0.3, 1.9 + i * 0.72, 1.32, q * 26.1, (1.9 + i * 0.72) / 2, 5.6 - i * 1.3);
    for (const x of [-25, -12.5, 0, 12.5, 25]) { b.box('metall', 0.5, 14, 0.5, x, 7, -10.7, 0xdfe3e4); b.stab('metall', [x, 13.6, -10.7], [x, 14.8, 4.5], 0.2, 0xdfe3e4); b.stab('metall', [x, 9.6, -10.6], [x, 14.1, -4], 0.14, 0xdfe3e4); }
    b.bild('pv', 54, 0.25, 17.5, 0, 14.6, -3, 3.4, 3.4, -0.08); b.box('lack', 54, 0.7, 0.2, 0, 15.1, 5.8, 0xc8361f); for (const x of [-22, -11, 0, 11, 22]) b.box('licht', 3, 0.12, 0.5, x, 14.35, 3.2);
    b.add(tafel('ÜBERSCHLAG   •   STUNTRENNEN', '#14616b', '#fff3dc', 2048, 96), new THREE.PlaneGeometry(50, 1.1), 0, 0, 1.35, 6.67); b.stab('metall', [-26, 2.6, 6.5], [26, 2.6, 6.5], 0.04, 0xffffff);
    for (const [x, c] of [[-26, 0xf6c62f], [-13, 0xc8361f], [13, 0xf6c62f], [26, 0xc8361f]]) { b.stab('metall', [x, 14, -10.7], [x, 20, -10.7], 0.07, 0xffffff); b.box('matt', 2.6, 1.5, 0.05, x + 1.35, 19.1, -10.7, c); }
    const g = b.fertig(); g.add(...publikum(plaetze)); return g;
  },
  haus(b, o, v) {
    const c = [0xf1e6d2, 0xd8b48a, 0xc9d3cf][v % 3], w = 12, d = 9, h = 5.4, t = 3.9, a = Math.atan2(t, d / 2 + 0.5), L = Math.hypot(t, d / 2 + 0.5) + 0.35;
    b.box('matt', w, h, d, 0, h / 2, 0, c); b.box('beton', w + 0.3, 0.7, d + 0.3, 0, 0.3, 0);
    for (const q of [-1, 1]) { const s = new THREE.Shape([[-d / 2, 0], [d / 2, 0], [0, t * d / (d + 1)]].map(p => new THREE.Vector2(...p))); b.add('matt', new THREE.ShapeGeometry(s).rotateY(PI / 2), c, q * w / 2, h, 0); b.box('matt', w + 1.2, 0.22, L, 0, h + t / 2 - 0.12, q * (d / 4 + 0.12), [0x7a3426, 0x4a4d52, 0x5b3b30][v % 3], q * a); }
    b.bild('pv', 8.4, 0.12, 3.7, 0, h + t / 2 + 0.12, d / 4 + 0.25, 1.9, 1.9, a);
    for (const [x, y] of [[-4, 1.6], [4, 1.6], [-4, 4], [0, 4], [4, 4]]) for (const q of [-1, 1]) { b.box('lack', 1.9, 1.5, 0.12, x, y, q * (d / 2 + 0.03), 0xf6f2ea); b.box('glas', 1.6, 1.2, 0.14, x, y, q * (d / 2 + 0.05)); b.box('lack', 0.5, 1.5, 0.1, x - 1.25, y, q * (d / 2 + 0.05), 0x3f6b5c); b.box('lack', 0.5, 1.5, 0.1, x + 1.25, y, q * (d / 2 + 0.05), 0x3f6b5c); }
    b.box('lack', 1.5, 2.4, 0.16, 0, 1.4, d / 2 + 0.05, 0x7a4a2c); b.box('matt', 2.8, 0.15, 1.5, 0, 2.95, d / 2 + 0.7, 0x5b3b30); b.box('beton', 2.4, 0.3, 1.6, 0, 0.15, d / 2 + 0.8); b.box('matt', 0.9, 2.2, 0.9, -3.4, h + 3.2, -1.2, 0x8a4a38);
    for (let i = 0; i < 11; i++) if (i !== 5) b.box('lack', 0.12, 0.9, 0.06, -8 + i * 1.6, 0.45, 8.5, 0xf6f2ea); b.box('lack', 16, 0.1, 0.06, 0, 0.65, 8.5, 0xf6f2ea);
    for (const x of [-7, 7]) b.add('matt', new THREE.IcosahedronGeometry(1.1, 1), 0x4a6a35, x, 0.8, 6.2); return b.fertig();
  },
  hochhaus(b, o, v) {
    const s = 18, h = [46, 38, 42][v % 3]; b.box('beton', s + 1.6, 0.5, s + 1.6, 0, 0.2, 0); b.box('glas', s - 1.6, 4.4, s - 1.6, 0, 2.4, 0); for (const x of [-8, 0, 8]) for (const z of [-8, 0, 8]) if (x || z) b.box('beton', 1, 4.6, 1, x, 2.3, z);
    b.bild('hoch', s, h, s, 0, 4.6 + h / 2, 0, 18, 36); const y = 4.6 + h; b.box('beton', s + 0.6, 0.8, s + 0.6, 0, y + 0.2, 0); b.box('beton', s + 0.6, 0.6, s + 0.6, 0, 4.6, 0); b.box('matt', 6, 3, 5, -4, y + 1.9, -4, 0x9aa0a4); b.bild('pv', 8, 0.15, 6, 4, y + 1.5, 4, 2, 2, 0.35); b.stab('metall', [-4, y + 3, -4], [-4, y + 10, -4], 0.12, 0xffffff); b.add('rot', new THREE.IcosahedronGeometry(0.4, 1), 0, -4, y + 10, -4);
    b.box('lack', 5, 0.25, 2.6, 0, 3.5, s / 2 + 0.6, 0xc8361f); return b.fertig();
  },
  halle(b) {
    const w = 42, d = 19, h = 7.4; b.box('matt', w, h, d, 0, h / 2, -1, 0xd8d4ca); b.box('lack', w + 0.2, 0.9, d + 0.2, 0, h - 0.6, -1, 0x14616b); b.box('beton', w + 0.6, 0.5, d + 0.6, 0, 0.2, -1);
    const R = 15.5, a0 = Math.asin(d / 2 / R), g = new THREE.CylinderGeometry(R, R, w + 1, 24, 1, true, -a0, a0 * 2).rotateZ(PI / 2).rotateX(-PI / 2 + PI / 2); b.add('metall', new THREE.CylinderGeometry(R, R, w + 1, 28, 1, true, PI / 2 - a0 * 1.05, a0 * 2.1).rotateZ(PI / 2), 0x9aa4a8, 0, h - Math.cos(a0) * R, -1, 0); g.dispose();
    for (const q of [-1, 1]) { const s = new THREE.Shape(); s.moveTo(-d / 2, 0); for (let i = 0; i <= 14; i++) { const a = -a0 + a0 * 2 * i / 14; s.lineTo(Math.sin(a) * R, Math.cos(a) * R - Math.cos(a0) * R); } b.add('matt', new THREE.ShapeGeometry(s).rotateY(PI / 2), 0xd8d4ca, q * w / 2, h, -1); }
    for (let i = 0; i < 4; i++) { const x = -15.6 + i * 10.4; b.box('metall', 8.2, 5, 0.2, x, 2.7, d / 2 - 0.92, [0xe9e4d8, 0xc8361f, 0xe9e4d8, 0x14616b][i]); for (let k = 0; k < 6; k++) b.box('matt', 8.2, 0.05, 0.24, x, 0.8 + k * 0.8, d / 2 - 0.92, 0x6d7478); b.box('glas', 6, 0.7, 0.26, x, 3.6, d / 2 - 0.92); b.box('licht', 1.4, 0.2, 0.4, x, 5.7, d / 2 - 0.7); }
    b.add(tafel('WERKSTATT', '#c8361f', '#fff3dc', 1024, 160), new THREE.PlaneGeometry(14, 2.1), 0, 0, h + 1.2, d / 2 - 0.35); b.box('lack', 14.5, 2.5, 0.2, 0, h + 1.2, d / 2 - 0.5, 0x2a1512); for (const x of [-5, 5]) b.stab('metall', [x, h, d / 2 - 0.6], [x, h + 2.4, d / 2 - 0.6], 0.1, 0x555555);
    b.bild('pv', 32, 0.15, 5.4, 0, h + 2.55, 3.2, 2, 2, 0.28); for (const [x, z] of [[-19, 11.4], [-17.6, 11.7], [19, 11.4]]) for (let k = 0; k < 3; k++) b.add('matt', new THREE.TorusGeometry(0.5, 0.22, 8, 18).rotateX(PI / 2), 0x17181a, x, 0.24 + k * 0.44, z); return b.fertig();
  },
  ladepark(b) {
    b.box('beton', 60, 0.16, 20, 0, 0.02, 0); for (let i = 0; i <= 12; i++) b.box('lack', 0.14, 0.03, 6, -27 + i * 4.5, 0.115, 6, 0xf2efe9);
    for (const x of [-20, 0, 20]) { for (const z of [-4, 4]) { b.box('metall', 0.5, 6.4, 0.7, x, 3.2, z, 0xe9ecec); b.stab('metall', [x, 4.4, z], [x - 5, 6.4, z], 0.13, 0xe9ecec); b.stab('metall', [x, 4.4, z], [x + 5, 6.9, z], 0.13, 0xe9ecec); } b.bild('pv', 17.5, 0.22, 13, x, 6.8, 0, 2.2, 2.2, 0.06); b.box('lack', 17.7, 0.35, 0.15, x, 6.45, 6.5, 0x35b8a0); b.box('licht', 9, 0.08, 0.3, x, 6.5, 2);
      for (const q of [-4.4, 4.4]) { b.box('lack', 0.8, 2.1, 0.5, x + q, 1.1, 0.4, 0xf4f4f0); b.box('glas', 0.5, 0.45, 0.06, x + q, 1.65, 0.68); b.box('lack', 0.82, 0.2, 0.52, x + q, 2.1, 0.4, 0x35b8a0); b.add('matt', new THREE.TorusGeometry(0.45, 0.045, 6, 14, PI).rotateZ(PI), 0x17181a, x + q + 0.5, 1.3, 0.7); } }
    b.box('lack', 2.4, 5.2, 0.5, -28.5, 2.7, 8.6, 0x14616b); b.add(tafel('SONNE', '#14616b', '#ffe08a', 256, 128), new THREE.PlaneGeometry(2.2, 1.1), 0, -28.5, 4.5, 8.87); b.add(tafel('LADEN', '#14616b', '#ffffff', 256, 128), new THREE.PlaneGeometry(2.2, 1.1), 0, -28.5, 3.3, 8.87);
    for (let i = 0; i < 6; i++) b.box('matt', 3, 1, 1, -12 + i * 5, 0.5, -9.4, 0x4a6a35); return b.fertig();
  },
  wald(b) { b.box('matt', 0.01, 0.01, 0.01, 0, -1, 0, 0); return b.fertig(); },
  rakete(b) {
    b.box('beton', 40, 0.5, 40, 0, -0.14, 0); b.box('beton', 9, 0.5, 13, 0, -0.16, 25.5); for (let i = 0; i < 3; i++) for (const q of [-1, 1]) b.box('lack', 2.6, 0.04, 0.6, q * 0.9, 0.12, 29 - i * 4, 0xf6c62f, 0, q * 0.7); b.cyl('beton', 7.4, 7.4, 0.06, 0, 0.13, 0, 0, 40); b.cyl('matt', 5, 5, 0.06, 0, 0.15, 0, 0x26282b, 40); for (const q of [-1, 1]) for (let i = 0; i < 10; i++) { b.box('lack', 1.9, 0.05, 0.9, -18 + i * 4, 0.13, q * 19, i & 1 ? 0x17181a : 0xf6c62f); b.box('lack', 0.9, 0.05, 1.9, q * 19, 0.13, -18 + i * 4, i & 1 ? 0x17181a : 0xf6c62f); }
    for (const [x, z, l, q] of [[-4.5, 9.5, 28, 0], [-4.5, -9.5, 28, 0], [9.5, 0, 19, 1], [-18.5, 0, 19, 1]]) { // Schutzbande
      const n = Math.round(l / 2), s = l / n; for (let i = 0; i < n; i++) { const t = -l / 2 + (i + 0.5) * s; for (const y of [0.62, 1.12]) b.box('lack', q ? 0.14 : s, 0.36, q ? s : 0.14, q ? x : x + t, y, q ? t : z, i & 1 ? 0xf4f3ee : 0xd3261a); }
      for (let i = 0; i <= n; i += 2) { const t = -l / 2 + i * s; b.box('metall', 0.18, 1.35, 0.18, q ? x - Math.sign(x) * 0.15 : x + t, 0.7, q ? t : z - Math.sign(z) * 0.15, 0x8a9094); }
    }
    gitter(b, -13, 0, 6, 60, 5, 0.22, 0xc8482c); for (const y of [16, 30, 43]) { b.box('metall', 9.6, 0.7, 1.6, -6.6, y, 0, 0xd9dcdc); b.box('metall', 9.6, 0.08, 0.08, -6.6, y + 1.4, 0.75, 0xd9dcdc); b.box('metall', 9.6, 0.08, 0.08, -6.6, y + 1.4, -0.75, 0xd9dcdc); } b.box('matt', 5, 5, 5, -13, 62, 0, 0xd8d4ca); b.stab('metall', [-13, 64, 0], [-13, 74, 0], 0.15, 0xffffff); b.add('rot', new THREE.IcosahedronGeometry(0.5, 1), 0, -13, 74, 0);
    for (const [x, z] of [[24, -22], [24, -11]]) { b.add('lack', new THREE.SphereGeometry(3.6, 24, 16), 0xf2f3f1, x, 5, z); for (const [a, c] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) b.stab('metall', [x + a, 0, z + c], [x + a * 0.8, 3.4, z + c * 0.8], 0.16, 0x8a9094); } b.stab('metall', [21, 3.4, -16], [6.4, 2.6, -4], 0.25, 0xd9dcdc);
    for (const [x, z] of [[22, 22], [-24, 22], [-24, -24]]) { b.stab('metall', [x, 0, z], [x, 17, z], 0.22, 0xb9bfc2); b.box('licht', 2.6, 1.6, 0.4, x * 0.98, 17, z * 0.98, 0, 0.3, Math.atan2(-x, -z)); } b.box('matt', 9, 4, 6, -22, 2, 15, 0xd8d4ca); b.box('glas', 7, 1.2, 0.2, -22, 2.6, 18);
    const g = b.fertig(), r = new Bau(b.m), W = 0xf4f3ee, K = 0x1b1d20; // die Rakete selbst
    r.cyl('lack', 2.7, 2.7, 27, 0, 16.5, 0, W, 32).cyl('lack', 2.72, 2.72, 2.4, 0, 21, 0, K, 32).cyl('lack', 2.72, 2.72, 0.7, 0, 27, 0, 0xc8361f, 32).cyl('lack', 2.7, 2.1, 2.4, 0, 31.2, 0, K, 32).cyl('lack', 2.1, 2.1, 9, 0, 36.9, 0, W, 32).cyl('lack', 2.12, 2.12, 0.6, 0, 40.6, 0, 0xc8361f, 32);
    const nase = [...Array(13)].map((_, i) => new THREE.Vector2(2.1 * Math.sqrt(1 - (i / 12) ** 2) + 0.001, i / 12 * 7.4)); r.add('lack', new THREE.LatheGeometry(nase, 32), W, 0, 41.4, 0); r.stab('metall', [0, 48.4, 0], [0, 51, 0], 0.1, 0xb9bfc2); r.cyl('metall', 2.2, 1.4, 1.8, 0, 2.6, 0, 0x5a5f63, 28);
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, x = Math.cos(a) * 3.9, z = Math.sin(a) * 3.9; r.cyl('lack', 1.25, 1.25, 15, x, 11.2, z, W, 20).cyl('lack', 1.25, 0.12, 4, x, 20.7, z, 0xc8361f, 20).cyl('lack', 1.27, 1.27, 0.8, x, 15, z, K, 20).cyl('metall', 1.15, 0.6, 1.5, x, 3, z, 0x5a5f63, 18); r.box('lack', 0.18, 5, 2.6, Math.cos(a) * 5.7, 6.2, Math.sin(a) * 5.7, 0xc8361f, 0, -a + PI / 2, 0); }
    for (let i = 0; i < 3; i++) r.box('glas', 0.8, 0.9, 0.2, (i - 1) * 1.25, 38.2, 1.98 - Math.abs(i - 1) * 0.36, 0, 0, (i - 1) * 0.62); const text = tafel('ÜBERSCHLAG 1', '#f4f3ee', '#c8361f', 1024, 128); r.add(text, new THREE.PlaneGeometry(13, 1.6).rotateZ(PI / 2), 0, 0, 12.4, 2.74);
    const rk = r.fertig('rakete'); rk.position.y = -2; g.add(rk);
    const fl = new THREE.Group(); fl.name = 'flamme'; fl.visible = false; for (const [rr, h, c] of [[1.9, 17, [3.4, 1.3, 0.3]], [1.1, 11, [5, 4, 2.4]]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(rr, h, 20, 1, true).rotateX(PI).translate(0, -h / 2 + 2, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.userData.keinGeist = true; fl.add(m); } rk.add(fl); return g;
  },
  riesenrad(b) {
    const Y = 25, R = 19, n = 14; b.box('beton', 34, 0.8, 16, 0, 0.3, 0); b.box('lack', 6, 3, 3, 0, 1.9, 11, 0xc8361f); b.box('glas', 4.6, 1.2, 0.1, 0, 2.3, 12.55); b.box('lack', 7, 0.3, 4.4, 0, 3.5, 11, 0xf6c62f);
    for (const z of [-5, 5]) for (const x of [-10, 10]) { const q = z * 0.52; b.stab('metall', [x, 0.5, z], [0, Y, q], 0.42, 0xf2efe9, 10); b.stab('metall', [x * 0.56, Y * 0.44, z * 0.8], [-x * 0.56, Y * 0.44, z * 0.8], 0.16, 0xf2efe9); } b.cyl('metall', 0.7, 0.7, 7, 0, Y, 0, 0x5a5f63, 18, PI / 2);
    const g = b.fertig(), r = new Bau(b.m); for (const z of [-1.5, 1.5]) { r.add('lack', new THREE.TorusGeometry(R, 0.22, 8, 72), 0xc8361f, 0, 0, z); r.add('metall', new THREE.TorusGeometry(R * 0.72, 0.12, 6, 60), 0xf2efe9, 0, 0, z); }
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2, c = Math.cos(a), s = Math.sin(a), A = (i + 1) / n * PI * 2; for (const z of [-1.5, 1.5]) { r.stab('metall', [0, 0, z * 1.4], [c * R, s * R, z], 0.09, 0xf2efe9); r.stab('metall', [c * R * 0.72, s * R * 0.72, z], [Math.cos(A) * R, Math.sin(A) * R, z], 0.06, 0xf2efe9, 4); r.add('licht', new THREE.IcosahedronGeometry(0.22, 0), 0, c * R, s * R, z * 1.12); } r.stab('metall', [c * R, s * R, -1.5], [c * R, s * R, 1.5], 0.12, 0xf2efe9); }
    const rad = r.fertig('rad'); rad.position.y = Y; g.add(rad);
    const F = [0x14616b, 0xf6c62f, 0xc8361f, 0x35b8a0], kab = F.map(c => { const k = new Bau(b.m); k.cyl('lack', 1.15, 1.35, 1.1, 0, -2.3, 0, c, 14).cyl('lack', 1.6, 0.3, 0.7, 0, -0.35, 0, c, 14).cyl('glas', 1.2, 1.2, 1, 0, -1.25, 0, 0, 14).stab('metall', [0, 0, 0], [0, -2, 0], 0.08, 0xffffff); return k.fertig(); });
    for (let i = 0; i < n; i++) { const k = kab[i % 4].clone(); k.name = 'kabine'; g.add(k); } return g;
  },
  wasserturm(b) {
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { b.stab('metall', [x * 4.4, 0, z * 4.4], [x * 2.8, 18.5, z * 2.8], 0.28, 0xb9bfc2, 8); b.box('beton', 1.6, 0.8, 1.6, x * 4.4, 0.3, z * 4.4); }
    for (const [y, k] of [[6, 3.88], [12, 3.36]]) for (let i = 0; i < 4; i++) { const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]], a = e[i], c = e[(i + 1) % 4]; b.stab('metall', [a[0] * k, y, a[1] * k], [c[0] * k, y, c[1] * k], 0.12, 0xb9bfc2); b.stab('metall', [a[0] * k, y, a[1] * k], [c[0] * (k + 0.52), y - 6, c[1] * (k + 0.52)], 0.06, 0xb9bfc2); }
    b.cyl('metall', 0.5, 0.5, 18, 0, 9.5, 0, 0x8a9094).cyl('metall', 1, 5, 2.6, 0, 19.4, 0, 0xe9e4d8, 32).cyl('lack', 5, 5, 5.6, 0, 23.4, 0, 0xe9e4d8, 32).cyl('lack', 5.03, 5.03, 1.1, 0, 21.9, 0, 0xc8361f, 32).cyl('lack', 5.4, 0.2, 2.6, 0, 27.5, 0, 0x14616b, 32).cyl('metall', 5.9, 5.9, 0.15, 0, 20.7, 0, 0x8a9094, 32); b.add('metall', new THREE.TorusGeometry(5.9, 0.05, 6, 40).rotateX(PI / 2), 0xffffff, 0, 21.8, 0);
    for (const q of [-0.25, 0.25]) b.stab('metall', [q, 0, 3.6], [q, 20.8, 3.6], 0.04, 0xffffff); for (let y = 0.4; y < 20; y += 0.5) b.stab('metall', [-0.25, y, 3.6], [0.25, y, 3.6], 0.025, 0xffffff, 4); return b.fertig();
  },
  flutlicht(b) {
    b.box('beton', 2, 1, 2, 0, 0.4, 0); b.cyl('metall', 0.5, 0.26, 23, 0, 12, 0, 0xb9bfc2, 14); b.box('metall', 7, 4, 0.3, 0, 24.6, 0.1, 0x5a5f63, 0.25); for (let x = 0; x < 5; x++) for (let y = 0; y < 3; y++) b.box('licht', 1.05, 0.95, 0.2, -2.7 + x * 1.35, 23.4 + y * 1.2, 0.62 - y * 0.3, 0, 0.25); return b.fertig();
  },
  windrad(b) {
    b.cyl('beton', 2.6, 2.4, 0.8, 0, 0.3, 0, 0, 24); b.cyl('lack', 1.4, 0.75, 41, 0, 20.8, 0, 0xf2f3f1, 24); b.box('lack', 2, 2, 5.4, 0, 42, -0.3, 0xf2f3f1); b.add('rot', new THREE.IcosahedronGeometry(0.25, 1), 0, 0, 43.2, -2.2);
    const g = b.fertig(), r = new Bau(b.m); r.add('lack', new THREE.SphereGeometry(1.1, 20, 14).scale(1, 1, 1.3), 0xf2f3f1); for (let i = 0; i < 3; i++) { const s = new THREE.Shape([[-0.35, 0], [0.45, 0], [0.95, 3], [0.55, 9], [0.1, 15.5], [-0.12, 15.5], [-0.3, 6]].map(p => new THREE.Vector2(...p))); r.add('lack', new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false }).rotateY(0.25).rotateZ(i * PI * 2 / 3), 0xf2f3f1); r.add('lack', new THREE.BoxGeometry(0.5, 1.6, 0.2).translate(0.2, 14, 0.05).rotateY(0.25).rotateZ(i * PI * 2 / 3), 0xc8361f); }
    const k = r.fertig('rad'); k.position.set(0, 42, 3.2); g.add(k); return g;
  }
};

const fertig = new Map();
let laufend = 0;
export function baueKulisse(t, o) {
  const v = (laufend++) % 3, key = t + (o.night ? 'n' : '') + (t === 'haus' || t === 'hochhaus' ? v : ''); if (!fertig.has(key)) fertig.set(key, BAU[t](new Bau(mats(o)), o, v));
  const g = fertig.get(key).clone(true), all = n => { const l = []; g.traverse(q => { if (q.name === n) l.push(q); }); return l; };
  if (t === 'windrad') { const r = all('rad')[0]; r.rotation.z = laufend; return { g, tick: dt => { r.rotation.z += dt * 1.1; } }; }
  if (t === 'riesenrad') { const r = all('rad')[0], k = all('kabine'), put = () => k.forEach((q, i) => { const a = r.rotation.z + i / k.length * PI * 2; q.position.set(Math.cos(a) * 19, 25 + Math.sin(a) * 19, 0); }); put(); return { g, tick: dt => { r.rotation.z += dt * 0.14; put(); } }; }
  if (t === 'tribuene') return { g, tick: (dt, d, zeit) => { uhr.value = zeit; } };
  if (t === 'rakete') {
    const r = all('rakete')[0], f = all('flamme')[0], q = teilchen(150, o.night ? [0.5, 0.42, 0.4] : [0.92, 0.88, 0.84]); g.add(q.o); const st = o.rakete || {}; let s = -1, y = 0, neu = 0;
    return { g, tick(dt) { // startet, sobald ein Auto die Schutzbande oder das Gestell antippt, und steht nach einer Weile wieder bereit
      if (s < 0) { if (st.an) { s = 0; o.beimStart(); } q.step(dt); return; }
      s += dt; f.visible = s > 1.4 && s < 15; const fl = 0.8 + Math.random() * 0.4; f.scale.set(1, (s < 2.6 ? 0.35 : 1) * fl, 1); y = s > 2.6 ? 4.2 * (s - 2.6) ** 2 : 0; r.position.y = y - 2; st.weg = y > 6; r.position.x = s > 0.8 && s < 3 ? (Math.random() - 0.5) * 0.06 : 0; r.visible = s < 15;
      for (neu += dt * (s < 5 ? 34 : s < 11 ? 14 : 0); neu > 1; neu--) { const a = Math.random() * 6.28, boden = y < 45, k = boden ? 13 + Math.random() * 9 : 2; q.neu({ p: [Math.cos(a) * 3, boden ? 1.2 : y - 14, Math.sin(a) * 3], v: [Math.cos(a) * k, boden ? 2.5 + Math.random() * 3 : -8, Math.sin(a) * k], l: 4 + Math.random() * 3, s: 5, g: 4.2, a: s < 1.4 ? 0.35 : 0.6 }); }
      q.step(dt); if (s > 34) { s = -1; y = 0; st.an = st.weg = false; r.position.set(0, -2, 0); r.visible = true; f.visible = false; }
    } };
  }
  return { g };
}
