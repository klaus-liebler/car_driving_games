// Autos: aus Querschnitten gezogene Karosserien, eigene Entwürfe.
import * as THREE from 'three';
import { A } from './assets.js';
import { kapriole } from './kapriole.js';

// Stationen entlang z (hinten nach vorn): [z, halbe Breite, Unterkante, Schulterhöhe, Oberkante]
// Kabine: [z, halbe Breite unten, Dachhöhe]
export const SHAPES = {
  habicht: {
    body: [[-2.15, .78, .42, .72, .8], [-2.02, .92, .3, .78, .93], [-1.5, .98, .22, .8, .98], [-.8, .95, .2, .74, .92], [.2, .93, .2, .68, .82], [1, .96, .2, .7, .8], [1.55, .95, .22, .62, .72], [2, .84, .26, .48, .56], [2.2, .62, .3, .42, .46]],
    cab: [[-1.75, .6, .9], [-1.2, .72, 1.14], [-.55, .76, 1.27], [0, .76, 1.25], [.55, .74, 1.02], [1.05, .66, .78]], roof: [-1.35, .28], wz: [-1.32, 1.36], wr: .36, wing: 'lip'
  },
  kiesel: {
    body: [[-1.78, .74, .42, .82, .95], [-1.68, .86, .3, .88, 1.05], [-1.2, .92, .24, .86, 1.02], [-.4, .91, .22, .82, .96], [.4, .91, .22, .8, .94], [1, .92, .24, .78, .92], [1.5, .86, .26, .7, .82], [1.76, .7, .32, .58, .66]],
    cab: [[-1.68, .66, 1.02], [-1.42, .76, 1.4], [-.8, .79, 1.52], [-.1, .79, 1.5], [.4, .77, 1.32], [1, .7, .92]], roof: [-1.4, .3], wz: [-1.14, 1.16], wr: .35, wing: 'top'
  },
  donnerkeil: {
    body: [[-2.35, .84, .42, .84, .92], [-2.24, .96, .3, .9, 1.02], [-1.6, 1.02, .24, .88, 1.02], [-.8, .97, .22, .8, .94], [.2, .95, .22, .78, .92], [1.1, .99, .22, .82, .96], [1.8, .99, .24, .8, .92], [2.25, .95, .28, .72, .8], [2.36, .86, .34, .64, .68]],
    cab: [[-2, .62, .98], [-1.3, .74, 1.2], [-.7, .77, 1.32], [-.2, .77, 1.31], [.25, .75, 1.14], [.7, .68, .9]], roof: [-1.3, .02], wz: [-1.42, 1.48], wr: .39, wing: 'duck', stripes: true
  },
  zitteraal: {
    body: [[-2.2, .8, .4, .66, .74], [-2.05, .94, .26, .72, .86], [-1.4, .99, .2, .74, .9], [-.6, .93, .18, .66, .84], [.4, .92, .18, .6, .74], [1.2, .97, .18, .62, .7], [1.75, .95, .2, .5, .58], [2.25, .8, .24, .36, .4]],
    cab: [[-1.95, .5, .82], [-1.2, .68, 1.06], [-.3, .74, 1.17], [.4, .74, 1.1], [1, .7, .88], [1.55, .56, .62]], roof: [-1.1, .1], wz: [-1.36, 1.4], wr: .37, wing: 'none', bar: true
  }
};
// Brocken: nur für den Innenraum gebraucht, deshalb die hochgesetzte Kabine des Kiesels
SHAPES.brocken = { ...SHAPES.kiesel, body: SHAPES.kiesel.body.map(([z, w, a, b, c]) => [z, w * 0.78, a + 0.62, b + 0.62, c + 0.62]), cab: SHAPES.kiesel.cab.map(([z, w, h]) => [z, w * 0.82, h + 0.62]) };
// Kapriole: ebenfalls nur für den Innenraum
SHAPES.kapriole = {
  body: [[-2.67, .86, .36, .78, .83], [-2.4, .92, .3, .86, .93], [-1.7, .95, .23, .91, 1], [-.5, .96, .22, .9, .97], [.7, .955, .22, .88, .96], [1.5, .955, .22, .85, .93], [2.1, .93, .25, .81, .87], [2.36, .89, .3, .76, .8]],
  cab: [[-1.7, .8, 1], [-1.2, .84, 1.34], [-.6, .85, 1.4], [0, .85, 1.38], [.3, .84, 1.28], [.9, .8, .91]], roof: [-1.2, .2], wz: [-1.473, 1.473], wr: .345
};
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export function dense(st, per) {
  const out = []; for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < per; k++) out.push(st[i].map((_, j) => cr(st[Math.max(0, i - 1)][j], st[i][j], st[i + 1][j], st[Math.min(st.length - 1, i + 2)][j], k / per)));
  out.push(st[st.length - 1]); return out;
}
export function loft(rings, close) {
  const n = rings.length, m = rings[0].length, pos = rings.flat(2), idx = [];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k, c = a + m; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  if (close) for (const i of [0, n - 1]) { const c = pos.length / 3, r = rings[i], q = [0, 1, 2].map(j => r.reduce((s, p) => s + p[j], 0) / m), b = c + 1; pos.push(...q); r.forEach(p => pos.push(...p)); for (let k = 0; k < m; k++) { const e = b + (k + 1) % m; i ? idx.push(c, b + k, e) : idx.push(c, e, b + k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const se = (v, e) => Math.sign(v) * Math.abs(v) ** e;
const bodyRing = ([z, w, y0, ys, yt]) => {
  const r = [[w * .8, y0, z], [w * .97, y0 + .05, z], [w, y0 + (ys - y0) * .5, z]];
  for (let k = 0; k <= 14; k++) { const a = Math.PI * k / 14; r.push([w * se(Math.cos(a), .42), ys + (yt - ys) * se(Math.sin(a), .75), z]); }
  return r.concat([[-w, y0 + (ys - y0) * .5, z], [-w * .97, y0 + .05, z], [-w * .8, y0, z]]);
};
export const cabRing = (base, grow = 0) => ([z, w, yt]) => { const r = []; for (let k = 0; k <= 16; k++) { const a = Math.PI * k / 16, s = se(Math.sin(a), .7), y = base + (yt + grow - base) * s; r.push([(w * (1 - .2 * s) + grow) * se(Math.cos(a), .5), y, z]); } return r; };

// Habicht: vereinfachtes Fotomodell (Quelle und Lizenz in assets.js)
const dec = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
function photoCar(spec, D, M, ghost) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  D.geo ||= Object.fromEntries(Object.entries(D.parts).map(([k, o]) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(dec(o.p, Int16Array), v => v / 8000), 3)); q.setAttribute('normal', new THREE.BufferAttribute(dec(o.n, Int8Array), 3, true)); q.setIndex(new THREE.BufferAttribute(dec(o.i, o.b ? Uint32Array : Uint16Array), 1)); return [k, q]; }));
  const P = (color, roughness, metalness = 0, x = {}) => M({ color, roughness, metalness, side: THREE.DoubleSide, ...x }), rear = P(0x300204, .4, 0, { emissive: 0xff1010, emissiveIntensity: 1.2 });
  const mats = { paint: P(spec.color, .28, .45, { clearcoat: 1, clearcoatRoughness: .04, side: THREE.FrontSide }), paint2: P(0x17181b, .32, .5, { clearcoat: 1, clearcoatRoughness: .08 }), glass: P(0x0b1014, .03, 0, { transparent: true, opacity: .62, clearcoat: 1 }), dark: P(0x0c0d0f, .7), inner: P(0x101114, .6), seat: P(0x5a1410, .5), cloth: P(0x1c1c20, .92), metal: P(0x55585c, .4, .9), chrome: P(0xdddddd, .05, 1), signal: P(0x201000, .4, 0, { emissive: 0xff7a00, emissiveIntensity: .6 }), rear, front: P(0x111111, .4, 0, { emissive: 0xcfe0ff, emissiveIntensity: 4 }), rim: P(0xb9bdc2, .15, 1), rimD: P(0x15161a, .35, .6), brake: P(0xa01212, .3, .4), disc: P(0x77797c, .5, .9), tyre: P(0x101113, .85) };
  const put = (k, m, p) => { const o = new THREE.Mesh(D.geo[k], mats[m]); o.castShadow = !ghost && m !== 'glass'; o.receiveShadow = !ghost; o.userData.keep = true; p.add(o); return o; };
  const shell = []; for (const k in D.geo) if (k.startsWith('body.')) { const o = put(k, k.slice(5), body); if (k === 'body.glass') shell.push(o); }
  // Lenkrad als eigenes, drehbares Teil
  let wheel; if (D.steer) { const h = new THREE.Group(); wheel = new THREE.Group(); h.position.set(...D.steer.c); h.rotation.x = .2; h.add(wheel); body.add(h); for (const k in D.geo) if (k.startsWith('steer.')) put(k, k.slice(6), wheel); }
  const wheels = ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'].map(n => {
    const c = D.wheels[n], left = c[0] > 0, h = new THREE.Group(), s = new THREE.Group(), a = new THREE.Group(), b = new THREE.Group(); h.position.set(left ? .985 : -.985, D.r, c[2]); a.rotation.y = b.rotation.y = left ? 0 : Math.PI; h.add(s, b); s.add(a);
    for (const k in D.geo) if (k.startsWith('wheel.')) put(k, k.slice(6), k === 'wheel.brake' ? b : a); g.add(h); return { h, s, front: n.includes('Front') };
  });
  g.userData = { body, wheels, r: D.r, rear, wheel, shell }; return g;
}

// Kiesel, Donnerkeil, Zitteraal, Brocken: Netze mit Texturen aus auto_<name>.json (Quellen und Lizenzen in assets.js)
function meshCar(spec, D, M, ghost) {
  const id = spec.id, g = new THREE.Group(), body = new THREE.Group(), T = n => A['auto_' + n] || null; g.add(body);
  D.geo ||= Object.fromEntries(Object.entries(D.parts).map(([k, o]) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(dec(o.p, Int16Array), v => v / 8000), 3)); q.setAttribute('normal', new THREE.BufferAttribute(dec(o.n, Int8Array), 3, true)); q.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(dec(o.t, Int16Array), v => v / 4000), 2)); q.setIndex(new THREE.BufferAttribute(dec(o.i, o.b ? Uint32Array : Uint16Array), 1)); return [k, q]; }));
  const P = (color, roughness, metalness = 0, x = {}) => M({ color, roughness, metalness, side: THREE.DoubleSide, ...x }), yg = id === 'donnerkeil' || id === 'zitteraal';
  const tyre = yg ? P(0xb0b0b0, .85, 0, { map: T('reifen'), normalMap: T('reifen_n') }) : id === 'kiesel' ? P(0x55524e, .85, 0, { map: T('kiesel_rad') }) : P(0xb8b4ae, .9, 0, { map: T('brocken_rad'), normalMap: T('brocken_rad_n') });
  const glow = P(0x5a0508, .4, 0, { emissive: 0xff1a1a, emissiveIntensity: 1.2 }), inner = P(0xffffff, yg ? .42 : .55, yg ? .35 : .25, { map: T((yg ? 'donnerkeil' : id) + '_t') });
  if (id === 'donnerkeil' && !ghost) { inner.emissive.set(0xffffff); inner.emissiveMap = T('donnerkeil_l'); inner.emissiveIntensity = 1.2; }
  const mats = { paint: P(spec.color, id === 'brocken' ? .45 : .28, .4, { map: id === 'kiesel' ? T('kiesel_ao') : id === 'brocken' ? T('brocken_lack') : null, clearcoat: 1, clearcoatRoughness: .06 }), tex: inner, tyre, glass: P(0x0b1014, .03, 0, { transparent: true, opacity: .68, clearcoat: 1 }), panel: P(0x2b3436, .34, .75), felge: P(0xffffff, .38, .6, { map: inner.map }), rear: glow, front: P(0x222222, .4, 0, { emissive: 0xdfeaff, emissiveIntensity: 4 }) };
  mats.felge.color.setScalar(3); // die Vorlage ist fast schwarz
  const put = (k, p) => { const m = yg && k === 'wheel.tex' ? 'felge' : k.split('.')[1], o = new THREE.Mesh(D.geo[k], mats[m]); o.castShadow = !ghost && m !== 'glass'; o.receiveShadow = !ghost; o.userData.keep = true; p.add(o); return o; };
  // Zitteraal: Die Vorlage hat geschlossene Flanken. Radausschnitte aus dem Blech schneiden, innen ein dunkler Kasten, außen eine Kante
  if (id === 'zitteraal') {
    const R = .385, C = [D.wheels.WheelFrontL, D.wheels.WheelRearL], cut = m => { m.onBeforeCompile = q => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOrt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrt = position;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOrt;').replace('void main() {', `void main() {\nif (abs(vOrt.x) > .5 && (${C.map(c => `length(vOrt.yz - vec2(${c[1].toFixed(4)}, ${c[2].toFixed(4)})) < ${R}`).join(' || ')})) discard;`); }; m.customProgramCacheKey = () => 'radausschnitt'; };
    cut(mats.paint); cut(mats.panel);
    const innen = P(0x07080a, .95), kante = P(0x1d2326, .4, .6);
    for (const [i, c] of C.entries()) for (const u of [-1, 1]) { const [kasten, leiste] = (D.radhaus ||= [])[i * 2 + (u > 0)] ||= radhaus(D, c, R, u); for (const [q, m] of [[kasten, innen], [leiste, kante]]) { const o = new THREE.Mesh(q, m); o.userData.keep = true; o.receiveShadow = !ghost; body.add(o); } }
  }
  const shell = []; for (const k in D.geo) if (k.startsWith('body.')) shell.push(put(k, body));
  for (const [i, [w, h, m, x, y, q]] of (LAMPEN[id] || []).entries()) for (const u of [-1, 1]) {
    const [z, dreh] = (D.lampen ||= [])[i] ||= sitz(D, x, y, w, q), o = new THREE.Mesh(new THREE.BoxGeometry(w, h, .05), mats[m]);
    o.position.set(u * x, y, z - .012 * q); o.rotation.y = u * dreh; body.add(o); shell.push(o);
  }
  const wheels = ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'].map(n => {
    const c = D.wheels[n], h = new THREE.Group(), s = new THREE.Group(), a = new THREE.Group(); h.position.set(...c); a.rotation.y = (c[0] > 0) === (id !== 'kiesel') ? Math.PI : 0; h.add(s); s.add(a);
    for (const k in D.geo) if (k.startsWith('wheel.')) put(k, a); g.add(h); return { h, s, front: n.includes('Front') };
  });
  // Haube und Kabinenmaß für den Blick aus dem Cockpit
  const S = SHAPES[id], st = dense(S.body, 5), zc = S.cab[S.cab.length - 1][0], at = z => { let i = 1; while (i < st.length - 1 && st[i][0] < z) i++; const a = st[i - 1], b = st[i], t = (z - a[0]) / (b[0] - a[0]); return a.map((v, j) => v + (b[j] - v) * t); };
  const hood = new THREE.Mesh(loft([at(zc - .02), ...st.filter(r => r[0] > zc)].map(bodyRing)), M({ color: spec.color, metalness: .35, roughness: .32, clearcoat: 1 })); hood.visible = false; body.add(hood);
  g.userData = { body, wheels, r: D.r, rear: glow, shell, hood, lenk: yg ? .3 : .42, base: Math.min(...S.cab.map(c => at(c[0])[3])) - .02 }; return g;
}
// Leuchten: Breite, Höhe, Art, x, y, Seite (1 vorn, -1 hinten). Tiefe und Schräge kommen aus der Karosserie, x und y müssen auf ihr liegen
const LAMPEN = { kiesel: [[.07, .05, 'rear', .2, .76, -1], [.12, .05, 'front', .28, .95, 1]], brocken: [[.07, .18, 'rear', .41, 1.6, -1], [.12, .07, 'front', .37, 1.5, 1]], donnerkeil: [[.26, .035, 'rear', .72, .84, -1], [.2, .03, 'front', .7, .68, 1]] };
// äußerster Treffer eines Strahls längs der Fahrzeugachse
function treffer(D, x, y, q) {
  let best = null; for (const k in D.geo) if (k.startsWith('body.')) {
    const p = D.geo[k].attributes.position.array, ix = D.geo[k].index.array;
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, bx = p[b] - p[a], by = p[b + 1] - p[a + 1], cx = p[c] - p[a], cy = p[c + 1] - p[a + 1], e = bx * cy - cx * by; if (Math.abs(e) < 1e-9) continue;
      const dx = x - p[a], dy = y - p[a + 1], u = (dx * cy - cx * dy) / e, v = (bx * dy - dx * by) / e; if (u < 0 || v < 0 || u + v > 1) continue;
      const z = p[a + 2] + u * (p[b + 2] - p[a + 2]) + v * (p[c + 2] - p[a + 2]); if (best === null || z * q > best * q) best = z;
    }
  }
  return best;
}
// Radkasten und Kante, folgen der Flanke rund um das Rad c
function radhaus(D, c, R, u) {
  const n = 28, pos = [], ix = [], rand = [];
  for (let i = 0; i <= n; i++) {
    const w = -.32 + (Math.PI + .64) * i / n, y = c[1] + Math.sin(w) * R, z = c[2] + Math.cos(w) * R, x = flanke(D, c[1] + Math.sin(w) * (R + .012), c[2] + Math.cos(w) * (R + .012));
    if (x === null) continue;
    const k = pos.length / 3; pos.push(u * .5, y, z, u * (x - .004), y, z, u * .5, c[1], c[2]); rand.push(new THREE.Vector3(u * (x + .002), y, z)); if (rand.length > 1) ix.push(k - 3, k - 2, k, k, k - 2, k + 1, k - 3, k, k - 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  return [g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rand), 60, .016, 6)];
}
// äußerstes x der Karosserie auf Höhe y, z
function flanke(D, y, z) {
  let best = null; for (const k of ['body.paint', 'body.panel']) {
    const p = D.geo[k].attributes.position.array, ix = D.geo[k].index.array;
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, by = p[b + 1] - p[a + 1], bz = p[b + 2] - p[a + 2], cy = p[c + 1] - p[a + 1], cz = p[c + 2] - p[a + 2], e = by * cz - cy * bz; if (Math.abs(e) < 1e-9) continue;
      const dy = y - p[a + 1], dz = z - p[a + 2], u = (dy * cz - cy * dz) / e, v = (by * dz - dy * bz) / e; if (u < 0 || v < 0 || u + v > 1) continue;
      const x = p[a] + u * (p[b] - p[a]) + v * (p[c] - p[a]); if (x > .5 && (best === null || x > best)) best = x;
    }
  }
  return best;
}
const sitz = (D, x, y, w, q) => { const i = treffer(D, x - w / 2, y, q), a = treffer(D, x + w / 2, y, q); if (i === null || a === null) console.warn('Leuchte neben der Karosserie', x, y); return [((i ?? a ?? q * 1.5) + (a ?? i ?? q * 1.5)) / 2, -Math.atan2((a ?? 0) - (i ?? 0), w)]; };

export function buildCar(spec, ghost) {
  const S = SHAPES[spec.id], g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const M = o => ghost ? new THREE.MeshStandardMaterial({ color: 0xbfefff, emissive: 0x4fd0ff, emissiveIntensity: .35, transparent: true, opacity: .32, depthWrite: false }) : new THREE.MeshPhysicalMaterial(o);
  if (spec.id === 'habicht' && A.auto_habicht) return photoCar(spec, A.auto_habicht, M, ghost);
  if (spec.id === 'kapriole' && A.auto_kapriole) return kapriole(spec, A.auto_kapriole, M, ghost);
  if (A['auto_' + spec.id]) return meshCar(spec, A['auto_' + spec.id], M, ghost);
  const paint = M({ color: spec.color, metalness: .35, roughness: .32, clearcoat: 1, clearcoatRoughness: .06 });
  const glass = M({ color: 0x0a0f16, metalness: .2, roughness: .05, clearcoat: 1 });
  const dark = M({ color: 0x15171b, roughness: .7 }), rim = M({ color: 0x8d939b, metalness: .85, roughness: .3 }), tyre = M({ color: 0x111214, roughness: .9 });
  const front = M({ color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 3 }), rear = M({ color: 0x5a0508, emissive: 0xff1a1a, emissiveIntensity: 1.2 });
  const add = (geo, m, x = 0, y = 0, z = 0, p = body) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = !ghost; o.receiveShadow = !ghost; p.add(o); return o; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const st = dense(S.body, 5), at = (list, z) => { let i = 1; while (i < list.length - 1 && list[i][0] < z) i++; const a = list[i - 1], b = list[i], t = (z - a[0]) / (b[0] - a[0]); return a.map((v, j) => v + (b[j] - v) * t); };
  const shell = [add(loft(st.map(bodyRing), true), paint)];
  const base = Math.min(...S.cab.map(c => at(st, c[0])[3])) - .02, cab = dense(S.cab, 5);
  shell.push(add(loft(cab.map(cabRing(base)), true), glass));
  shell.push(add(loft(cab.filter(c => c[0] > S.roof[0] && c[0] < S.roof[1]).map(c => cabRing(base, .014)(c).slice(5, 12))), paint));
  // Nur vom Cockpit aus zu sehen: Haube ohne den Teil unter der Kabine
  const zc = S.cab[S.cab.length - 1][0], hood = add(loft([at(st, zc - .02), ...st.filter(r => r[0] > zc)].map(bodyRing)), paint); hood.visible = hood.castShadow = false;
  const L = S.body[S.body.length - 1][0], B = S.body[0][0], fr = at(st, L - .22), re = S.body[1];
  // Schweller, Frontlippe, Diffusor
  add(box(1.86, .1, 2.0), dark, 0, .22, 0); add(box(1.6, .07, .5), dark, 0, .25, L - .3); add(box(1.4, .2, .4), dark, 0, .36, B + .14);
  // Leuchten sitzen auf den ausgewerteten Flächen
  for (const q of [-1, 1]) {
    const l = add(box(.42, .07, .1), front, q * fr[1] * .72, fr[3] + (fr[4] - fr[3]) * .25, L - .2 + .06); l.rotation.y = q * .35;
    if (!S.bar) add(box(.5, .09, .08), rear, q * re[1] * .6, re[3] - .06, B - .0);
  }
  if (S.bar) { add(box(1.5, .05, .08), rear, 0, .64, B + .0); add(box(1.05, .035, .08), front, 0, .4, L - .03); }
  if (S.stripes) { for (const q of [-1, 1]) add(box(.2, .012, 1.2), dark, q * .5, .972, 1.2); }
  if (S.wing === 'lip') { add(box(1.7, .05, .3), dark, 0, 1.12, B + .2); for (const q of [-1, 1]) add(box(.05, .24, .18), dark, q * .6, 1.0, B + .25); }
  if (S.wing === 'top') add(box(1.35, .05, .36), dark, 0, 1.46, -1.62);
  if (S.wing === 'duck') { const d = add(box(1.84, .07, .34), paint, 0, 1.05, B + .14); d.rotation.x = .22; }
  for (const q of [-1, 1]) { const m = add(box(.2, .12, .1), paint, q * 1.0, base + .22, S.cab[4][0] + .05); m.rotation.y = q * .2; shell.push(m); }
  // Räder
  const wheels = [], r = S.wr, tg = new THREE.CylinderGeometry(r, r, .27, 28).rotateZ(Math.PI / 2), rg = new THREE.CylinderGeometry(r * .68, r * .68, .28, 20).rotateZ(Math.PI / 2), arch = new THREE.CylinderGeometry(r * 1.17, r * 1.17, .1, 28).rotateZ(Math.PI / 2);
  S.wz.forEach((z, a) => {
    for (const q of [-1, 1]) {
      const w = at(st, z)[1]; shell.push(add(arch, dark, q * (w - .035), r + .03, z));
      const h = new THREE.Group(), s = new THREE.Group(); h.position.set(q * (w - .06), r, z); h.add(s); g.add(h);
      add(tg, tyre, 0, 0, 0, s); add(rg, dark, q * .004, 0, 0, s);
      for (let k = 0; k < 5; k++) { const p = add(box(.03, r * 1.3, .07), rim, q * .145, 0, 0, s); p.rotation.x = k * Math.PI / 5; }
      add(new THREE.TorusGeometry(r * .68, .022, 6, 28).rotateY(Math.PI / 2), rim, q * .14, 0, 0, s);
      wheels.push({ h, s, front: a === 1 });
    }
  });
  g.userData = { body, wheels, r, rear, len: L, shell, hood, base };
  return g;
}
