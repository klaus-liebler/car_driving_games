// Karosserien der Prototypen: Rumpf und Kabine als Flächen, dazu die Folie mit Fugen, Schrauben, Beschriftung und Schmutz.
// Alle Maße in Metern, x zeigt nach links, z nach vorn, y bezogen auf die Bodenplatte.
import * as THREE from 'three';
import { rand } from './berg.js';
import { A } from './dateien.js';

// rumpf: Querschnitte [z, halbe Breite, Unterkante, Oberkante]. kabine: Scheibenfuß, Dachkante vorn, Dachkante hinten, Fuß hinten; Dachhöhe; halbe Breite unten und oben; Säulen
export const FORM = {
  gams: { rumpf: [[-1.96, 0.56, 0.32, 0.68], [-1.88, 0.64, 0.17, 0.79], [-1.3, 0.70, 0.02, 0.84], [-0.2, 0.74, -0.04, 0.80], [0.9, 0.72, 0, 0.76], [1.5, 0.67, 0.10, 0.69], [1.86, 0.61, 0.2, 0.6], [1.97, 0.54, 0.28, 0.52]], kabine: { z: [0.98, 0.26, -0.62, -1.5], y: 1.34, w: [0.65, 0.5], saeulen: [-0.38] }, tuer: [0.62, -0.4], nr: 1 },
  bock: { rumpf: [[-2.13, 0.72, 0.26, 0.93], [-2.06, 0.79, 0.12, 1.02], [-1, 0.83, -0.02, 1.04], [0.4, 0.85, -0.04, 1.02], [1.4, 0.83, 0.03, 0.99], [2.02, 0.79, 0.15, 0.93], [2.13, 0.72, 0.26, 0.85]], kabine: { z: [0.98, 0.42, -1.74, -1.98], y: 1.73, w: [0.77, 0.68], saeulen: [-0.32, -1.12] }, tuer: [0.7, -0.34], hebe: 0.3, nr: 2 },
  firn: { rumpf: [[-1.52, 0.46, 0.34, 0.76], [-1.44, 0.54, 0.22, 0.86], [-1.0, 0.6, 0.12, 0.92], [0.1, 0.61, 0.08, 0.96], [0.62, 0.47, 0.08, 1.0], [1.3, 0.41, 0.1, 0.99], [1.84, 0.375, 0.16, 0.93], [1.94, 0.33, 0.24, 0.87]], kabine: { z: [0.5, 0.3, -0.98, -1.2], y: 2.02, w: [0.64, 0.59], saeulen: [] }, tuer: [0.22, -0.72], nr: 3 },
  sonne: { rumpf: [[-2.32, 0.46, 0.24, 0.52], [-2.22, 0.56, 0.13, 0.6], [-1, 0.7, 0, 0.66], [0.4, 0.72, -0.02, 0.66], [1.5, 0.65, 0.05, 0.59], [2.1, 0.54, 0.15, 0.49], [2.32, 0.43, 0.23, 0.41]], kabine: { z: [1.2, 0.5, -0.28, -0.82], y: 1.22, w: [0.62, 0.48], saeulen: [] }, tuer: [0.72, -0.36], nr: 4 },
  murmel: { rumpf: [[-2.03, 0.54, 0.3, 0.86], [-1.92, 0.62, 0.16, 0.96], [-1, 0.66, 0.02, 1.0], [0.3, 0.66, 0, 0.98], [1.3, 0.65, 0.05, 0.93], [1.9, 0.63, 0.16, 0.86], [2.0, 0.58, 0.22, 0.8]], kabine: { z: [1.38, 0.72, -0.5, -0.76], y: 1.66, w: [0.71, 0.6], saeulen: [0.04] }, tuer: [0.62, 0.02], nr: 5 }
};
const misch = (a, b, t) => a + (b - a) * t, klemm = (x, a, b) => Math.max(a, Math.min(b, x));
// Weich durch die Stützstellen (monoton, kein Überschwingen). l: Liste [z, ...Werte]
export function verlauf(l) { const n = l.length, m = l.map((q, i) => q.map((v, k) => { if (!k || !i || i === n - 1) return 0; const a = (v - l[i - 1][k]) / (q[0] - l[i - 1][0]), b = (l[i + 1][k] - v) / (l[i + 1][0] - q[0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); })); m[0] = l[0].map((v, k) => k ? (l[1][k] - v) / (l[1][0] - l[0][0]) : 0); m[n - 1] = l[n - 1].map((v, k) => k ? (v - l[n - 2][k]) / (l[n - 1][0] - l[n - 2][0]) : 0);
  return z => { let i = 0; while (i < n - 2 && z > l[i + 1][0]) i++; const a = l[i], b = l[i + 1], h = b[0] - a[0], t = klemm((z - a[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t; return a.map((v, k) => k ? v * (2 * t3 - 3 * t2 + 1) + m[i][k] * h * (t3 - 2 * t2 + t) + b[k] * (3 * t2 - 2 * t3) + m[i + 1][k] * h * (t3 - t2) : z); }; }

// Halber Querschnitt von unten Mitte nach oben Mitte: Kanten mit kleinen Radien statt einer Blase
function schnitt([, w, y0, y1]) {
  const h = y1 - y0, P = [[0, y0], [w * 0.78, y0], [w * 0.955, y0 + h * 0.2], [w, y0 + h * 0.56], [w * 0.972, y0 + h * 0.62], [w * 0.955, y0 + h * 0.86], [w * 0.86, y1], [w * 0.45, y1 + 0.018], [0, y1 + 0.026]], R = [0, 0.05, 0.07, 0.022, 0.022, 0.05, 0.045, 0.2, 0], o = [P[0]];
  for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(R[i], la * 0.45, lc * 0.45), p = [b[0] + (a[0] - b[0]) / la * r, b[1] + (a[1] - b[1]) / la * r], q = [b[0] + (c[0] - b[0]) / lc * r, b[1] + (c[1] - b[1]) / lc * r], n = i === 3 || i === 4 ? 2 : 3; for (let k = 0; k <= n; k++) { const t = k / n; o.push([0, 1].map(d => p[d] * (1 - t) ** 2 + 2 * b[d] * t * (1 - t) + q[d] * t * t)); } }
  o.push(P[P.length - 1]); return o;
}
export const netz = (P, N, U, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; };
// Fläche aus einer Funktion f(u, v) -> [x, y, z] mit Normalen aus Differenzen. us, vs: Stützstellen; feld(i, j) wählt aus, welche Zellen dazugehören
export function flaeche(f, us, vs, uv, feld, dreh) {
  const P = [], N = [], U = [], I = [], a = new THREE.Vector3(), b = new THREE.Vector3(), e = 1e-3, m = vs.length;
  for (const u of us) for (const v of vs) { const p = f(u, v), u0 = Math.max(us[0], u - e), u1 = Math.min(us[us.length - 1], u + e), v0 = Math.max(vs[0], v - e), v1 = Math.min(vs[m - 1], v + e); a.fromArray(f(u1, v)).sub(b.fromArray(f(u0, v))); const c = a.clone(); a.fromArray(f(u, v1)).sub(b.fromArray(f(u, v0))); c.cross(a).normalize(); if (dreh) c.negate(); if (!isFinite(c.x) || c.lengthSq() < 0.5) c.set(0, 1, 0); P.push(...p); N.push(c.x, c.y, c.z); U.push(...uv(p, u, v)); }
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < m - 1; j++) { if (feld && !feld(i, j)) continue; const o = i * m + j, q = o + m; dreh ? I.push(o, o + 1, q, o + 1, q + 1, q) : I.push(o, q, o + 1, o + 1, q, q + 1); } return netz(P, N, U, I);
}
export const teilung = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// Aufteilung der Folie (2048 x 2048): Zeile 0 linke Seite, 1 rechte Seite, 2 von oben, 3 vorn und hinten. 2,5 mm je Bildpunkt
const LZ = 5.2, YU = -0.16, YH = 1.3, XB = 1.0;
const uvSeite = (l, y, z) => [0.5 + (l ? -z : z) / LZ, 1 - (l ? 0 : 0.25) - (1 - (y - YU) / YH) * 0.25], uvOben = (x, z) => [0.5 + z / LZ, 0.25 + (x / XB * 0.5 + 0.5) * 0.25], uvEnde = (vorn, x, y) => [(vorn ? 0.25 : 0.75) + (vorn ? x : -x) / XB * 0.24, (y - YU) / YH * 0.25];

export function rumpf(S) {
  const V = verlauf(S.rumpf), z0 = S.rumpf[0][0], z1 = S.rumpf[S.rumpf.length - 1][0], Z = []; for (let i = 0; i <= 44; i++) { const t = i / 44, q = 0.5 - 0.5 * Math.cos(Math.PI * t); Z.push(misch(z0, z1, t * 0.45 + q * 0.55)); }
  const R = Z.map(z => { const h = schnitt(V(z)); return [...h.map(p => [p[0], p[1], z]), ...h.slice(1, -1).reverse().map(p => [-p[0], p[1], z])]; }), n = R[0].length, hn = (n + 2) / 2, a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3();
  const nor = (i, k) => { a.fromArray(R[Math.min(Z.length - 1, i + 1)][k]).sub(t.fromArray(R[Math.max(0, i - 1)][k])); b.fromArray(R[i][(k + 1) % n]).sub(t.fromArray(R[i][(k + n - 1) % n])); return b.cross(a).normalize().toArray(); };
  // Zonen: Punkte 0..4 Boden, bis 20 Seite, darüber Deck
  const G = [], zone = (ks, uv) => { const P = [], N = [], U = [], I = [], m = ks.length; for (let i = 0; i < Z.length; i++) for (const k of ks) { const p = R[i][k % n]; P.push(...p); N.push(...nor(i, k % n)); U.push(...uv(p)); } for (let i = 0; i < Z.length - 1; i++) for (let j = 0; j < m - 1; j++) { const o = i * m + j, q = o + m; I.push(o, o + 1, q, o + 1, q + 1, q); } G.push(netz(P, N, U, I)); };
  const s1 = 1, s2 = hn - 9, von = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i); zone(von(s1, s2), p => uvSeite(true, p[1], p[2])); zone(von(s2, n - s2), p => uvOben(p[0], p[2])); zone(von(n - s2, n - s1), p => uvSeite(false, p[1], p[2])); zone(von(n - s1, n + s1), p => uvOben(p[0], p[2]));
  for (const [i, v] of [[0, false], [Z.length - 1, true]]) { const P = [0, (R[i][0][1] + R[i][hn - 1][1]) / 2, Z[i] + (v ? 0.012 : -0.012)], N = [0, 0, v ? 1 : -1], U = uvEnde(v, 0, P[1]), I = []; R[i].forEach((p, k) => { P.push(...p); const l = Math.hypot(p[0], p[1] - P[1]) || 1; N.push(p[0] / l * 0.25, (p[1] - P[1]) / l * 0.25, v ? 0.95 : -0.95); U.push(...uvEnde(v, p[0], p[1])); const c = 1 + (k + 1) % n; v ? I.push(0, 1 + k, c) : I.push(0, c, 1 + k); }); G.push(netz(P, N, U, I)); }
  return { G, V, z0, z1 };
}
// Kabine: Seiten, Dachholm, Scheiben. Liefert Listen je Werkstoff: lack, rand (schwarzer Rahmen), glas
export function kabine(S, V) {
  const K = S.kabine, [zf, zk, zh, zr] = K.z, aus = { lack: [], rand: [], glas: [] }, yb = z => V(z)[3] - 0.03, bogen = z => 0.03 * (1 - ((z - (zk + zh) / 2) / ((zk - zh) / 2)) ** 2);
  const dach = z => { if (z > zk) { const t = (zf - z) / (zf - zk); return misch(yb(zf) + 0.03, K.y, t + 0.10 * t * (1 - t)); } if (z < zh) { const t = (z - zr) / (zh - zr); return misch(yb(zr) + 0.03, K.y, t + 0.12 * t * (1 - t)); } return K.y + bogen(z); };
  const wb = z => K.w[0] * (1 - 0.13 * klemm((z - zk) / (zf - zk), 0, 1) ** 1.6 - 0.1 * klemm((zh - z) / (zh - zr), 0, 1) ** 1.6), wr = z => K.w[1] * (1 - 0.05 * klemm((z - zk) / (zf - zk), 0, 1) - 0.04 * klemm((zh - z) / (zh - zr), 0, 1));
  const xy = (z, y) => { const t = klemm((y - yb(z)) / (K.y - yb(z)), 0, 1.05); return misch(wb(z), wr(z), t) + 0.018 * Math.sin(Math.PI * Math.min(1, t)); }, rh = z => Math.min(0.055, (dach(z) - yb(z)) * 0.45);
  const seite = q => (z, t) => { const y = misch(yb(z), dach(z) - rh(z), t); return [q * xy(z, y), y, z]; }, kante = z => xy(z, dach(z) - rh(z)) - rh(z) * 0.9;
  const holm = q => (z, t) => { const r = rh(z), a = seite(1)(z, 1), b = kante(z), y1 = dach(z), u = 1 - t; return [q * (a[0] * u * u + 2 * t * u * misch(a[0], xy(z, y1), 0.8) + b * t * t), a[1] * u * u + 2 * t * u * y1 + y1 * t * t, z]; };
  const oben = (z, s) => [s * kante(z), dach(z) + 0.04 * (1 - s * s) * klemm((dach(z) - yb(z)) * 4, 0, 1), z], uvs = p => uvSeite(p[0] > 0, p[1], p[2]), uvo = p => uvOben(p[0], p[2]);
  const ein = (a, b, m, n) => [a, a + m, ...teilung(a + m, b - m, n).slice(1, -1), b - m, b], zz = [zr, zh, zk, zf], fein = [...teilung(zr, zh, 7), ...teilung(zh, zk, 8).slice(1), ...teilung(zk, zf, 9).slice(1)];
  for (const q of [1, -1]) {
    aus.lack.push(flaeche(holm(q), fein, teilung(0, 1, 5), uvs, null, q > 0));
    // Seitenscheiben zwischen den Säulen; ganz vorn und hinten bleibt ein Zwickel in Wagenfarbe
    const gr = [zr + (zh - zr) * 0.38, ...[...K.saeulen].sort((a, b) => a - b), zf - (zf - zk) * 0.3]; aus.lack.push(flaeche(seite(q), teilung(zr, gr[0], 4), teilung(0, 1, 6), uvs, null, q > 0), flaeche(seite(q), teilung(gr[gr.length - 1], zf, 4), teilung(0, 1, 6), uvs, null, q > 0));
    for (let i = 0; i < gr.length - 1; i++) { const a = gr[i] + (i ? 0.035 : 0), b = gr[i + 1] - (i < gr.length - 2 ? 0.035 : 0), us = ein(a, b, 0.028, 8), vs = [0, 0.09, ...teilung(0.09, 0.95, 5).slice(1, -1), 0.95, 1], innen = (i, j) => i && j && i < us.length - 2 && j < vs.length - 2; aus.rand.push(flaeche(seite(q), us, vs, uvs, (i, j) => !innen(i, j), q > 0)); aus.glas.push(flaeche((z, t) => { const p = seite(q)(z, t); p[0] -= q * 0.006; return p; }, us, vs, uvs, innen, q > 0)); if (i) aus.rand.push(flaeche(seite(q), [a - 0.07, a], teilung(0, 1, 6), uvs, null, q > 0)); }
  }
  const breit = ein(-1, 1, 0.055, 9), scheibe = (a, b) => { const us = ein(a, b, 0.045, 7), innen = (i, j) => i && j && i < us.length - 2 && j < breit.length - 2; aus.rand.push(flaeche(oben, us, breit, uvo, (i, j) => !innen(i, j))); aus.glas.push(flaeche((z, s) => { const p = oben(z, s); p[1] -= 0.006; return p; }, us, breit, uvo, innen)); };
  scheibe(zk + 0.015, zf); scheibe(zr, zh - 0.015); aus.lack.push(flaeche(oben, [zh - 0.015, ...teilung(zh, zk, 10), zk + 0.015], breit, uvo)); return { ...aus, dach, yb, xy, kante, z: zz };
}

// Folie in zwei Bildern: Farbe, und in einem zweiten Rot = Höhe (Fugen, Schrauben), Grün = Rauheit (Schmutz)
export function folie(S, spec) {
  const G = A.klein ? 1024 : 2048, k = G / 2048, mal = () => { const c = document.createElement('canvas'); c.width = c.height = G; const g = c.getContext('2d'); g.scale(k, k); return [c, g]; }, [cf, f] = mal(), [ch, h] = mal(), r = rand(S.nr * 71 + 5), c0 = new THREE.Color(spec.farbe), ton = (t, hell) => '#' + c0.clone().lerp(new THREE.Color(hell ? 0xffffff : 0x0c0e11), t).getHexString(), hell = c0.r + c0.g + c0.b > 1.1;
  const px = 2048 / LZ, py = 512 / YH, V = verlauf(S.rumpf), [zt0, zt1] = S.tuer, K = S.kabine, ende = [S.rumpf[0][0], S.rumpf[S.rumpf.length - 1][0]];
  f.fillStyle = ton(0); f.fillRect(0, 0, 2048, 2048); h.fillStyle = 'rgb(200,80,0)'; h.fillRect(0, 0, 2048, 2048);
  // Koordinaten: Seite (l: links), oben, Enden
  const sx = (l, z) => 1024 + (l ? -z : z) * px, sy = (l, y) => (l ? 0 : 512) + (1 - (y - YU) / YH) * 512, ox = z => 1024 + z * px, oy = x => 1024 + (1 - (x / XB * 0.5 + 0.5)) * 512, ex = (v, x) => (v ? 512 : 1536) + (v ? x : -x) / XB * 0.24 * 2048, ey = y => 1536 + (1 - (y - YU) / YH) * 512;
  const klippe = (y, t) => { for (const g of [f, h]) { g.save(); g.beginPath(); g.rect(0, y, 2048, 512); g.clip(); } t(); f.restore(); h.restore(); };
  const fuge = (L, zu = false, b = 3.2) => { for (const [g, s, w] of [[f, 'rgba(6,7,8,.85)', b], [h, 'rgb(40,150,0)', b * 1.5]]) { g.strokeStyle = s; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); L.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); if (zu) g.closePath(); g.stroke(); } f.strokeStyle = 'rgba(255,255,255,.16)'; f.lineWidth = 1.2; f.beginPath(); L.forEach((p, i) => i ? f.lineTo(p[0] + 2.4, p[1] + 2.4) : f.moveTo(p[0] + 2.4, p[1] + 2.4)); if (zu) f.closePath(); f.stroke(); };
  const rund = (x0, y0, x1, y1, q) => { const o = [], [a, b] = [Math.min(x0, x1), Math.max(x0, x1)], [c, d] = [Math.min(y0, y1), Math.max(y0, y1)]; for (const [cx, cy, w] of [[b - q, c + q, -90], [b - q, d - q, 0], [a + q, d - q, 90], [a + q, c + q, 180]]) for (let i = 0; i <= 5; i++) { const u = (w + i * 18) * Math.PI / 180; o.push([cx + Math.cos(u) * q, cy + Math.sin(u) * q]); } return o; };
  const schraube = (x, y, R = 4) => { f.fillStyle = 'rgba(15,17,19,.8)'; f.beginPath(); f.arc(x, y, R + 1, 0, 7); f.fill(); f.fillStyle = '#9aa0a5'; f.beginPath(); f.arc(x - 0.5, y - 0.5, R - 1, 0, 7); f.fill(); f.fillStyle = '#33373b'; f.fillRect(x - R + 2, y - 0.7, R * 2 - 4, 1.4); h.fillStyle = 'rgb(255,90,0)'; h.beginPath(); h.arc(x, y, R, 0, 7); h.fill(); };
  const gitter = (x, y, w, hh, n) => { f.fillStyle = '#0b0c0e'; f.fillRect(x, y, w, hh); h.fillStyle = 'rgb(20,190,0)'; h.fillRect(x, y, w, hh); for (let i = 0; i < n; i++) { const Y = y + (i + 0.25) * hh / n; f.fillStyle = '#34393e'; f.fillRect(x + 3, Y, w - 6, hh / n * 0.42); h.fillStyle = 'rgb(210,120,0)'; h.fillRect(x + 3, Y, w - 6, hh / n * 0.42); } };
  const schrift = (t, x, y, gr, farbe, a = 'left', fett = 700) => { f.fillStyle = farbe; f.textAlign = a; f.font = `${fett} ${gr}px "Barlow Condensed","Arial Narrow",sans-serif`; f.fillText(t, x, y); }, dkl = '#15181b', kontr = hell ? '#c8321f' : '#f2efe6', zw = hell ? '#2b3138' : ton(0.6);
  const hoehen = (X, Y, w, hh, a) => { f.lineWidth = 1.5; for (let i = 0; i < 17; i++) { f.strokeStyle = hell ? `rgba(40,50,60,${a})` : `rgba(255,255,255,${a})`; f.beginPath(); for (let x = 0; x <= w; x += 8) { const y = Y + (i + 0.5) * hh / 17 + 13 * Math.sin(x / 71 + i * 0.42) + 8 * Math.sin(x / 29 + i * 0.9); x ? f.lineTo(X + x, y) : f.moveTo(X, y); } f.stroke(); } };
  const mat = (g, pts, farbe) => { g.fillStyle = farbe; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); };
  // Seiten
  for (const l of [true, false]) klippe(l ? 0 : 512, () => {
    const X = z => sx(l, z), Y = y => sy(l, y), mitte = V((zt0 + zt1) / 2), U = z => V(z)[2] + (V(z)[3] - V(z)[2]) * 0.24, fein = teilung(ende[0], ende[1], 40);
    hoehen(0, Y(1.15), 2048, 512, 0.10);
    // Schwung in Zweitfarbe zum Heck hin, dunkler Schweller, Zierlinie
    mat(f, [[X(zt1 + 0.15), Y(U(zt1))], [X(zt1 - 0.35), Y(1.3)], [X(zt1 - 0.62), Y(1.3)], [X(zt1 - 0.12), Y(U(zt1))]], kontr); mat(f, [[X(zt1 - 0.2), Y(U(zt1))], [X(zt1 - 0.7), Y(1.3)], [X(-3), Y(1.3)], [X(-3), Y(-0.2)]], zw); for (let i = 0; i < 26; i++) { const z = zt1 - 0.6 - r() * 1.4, y = r() * 1.1, s = 0.05 + r() * 0.13; mat(f, [[X(z), Y(y)], [X(z - s), Y(y + s * 0.6)], [X(z - s * 1.7), Y(y - s * 0.15)]], [ton(0.2), ton(0.75), ton(0.4), kontr][Math.floor(r() * 3.3)]); }
    mat(f, [...fein.map(z => [X(z), Y(U(z))]), [X(ende[1]), Y(-0.3)], [X(ende[0]), Y(-0.3)]], dkl); mat(h, [...fein.map(z => [X(z), Y(U(z))]), [X(ende[1]), Y(-0.3)], [X(ende[0]), Y(-0.3)]], 'rgb(190,165,0)'); fuge(fein.map(z => [X(z), Y(U(z))]), false, 2.4);
    // Tür, Griffmulde, Blech- und Haubenfugen
    const yu = U(zt0) + 0.02; fuge([[X(zt0), Y(1.3)], [X(zt0 + 0.02), Y(yu + 0.16)], [X(zt0 - 0.05), Y(yu)], [X(zt1 + 0.05), Y(yu)], [X(zt1), Y(yu + 0.08)], [X(zt1), Y(1.3)]]); if (K.saeulen.length > 1) { const zb = zt1 - 0.72; fuge([[X(zt1 - 0.03), Y(1.3)], [X(zt1 - 0.03), Y(yu)], [X(zb + 0.1), Y(yu)], [X(zb), Y(yu + 0.14)], [X(zb), Y(1.3)]]); }
    const gy = mitte[2] + (mitte[3] - mitte[2]) * 0.77; for (const zg of K.saeulen.length > 1 ? [zt1 + 0.2, zt1 - 0.55] : [zt1 + 0.2]) { const R = rund(X(zg - 0.08), Y(gy - 0.025), X(zg + 0.08), Y(gy + 0.025), 8); mat(f, R, '#0d0f11'); mat(h, R, 'rgb(20,150,0)'); fuge(R, true, 2); const Q = rund(X(zg - 0.066), Y(gy + 0.002), X(zg + 0.066), Y(gy + 0.018), 3); mat(f, Q, ton(0.25)); mat(h, Q, 'rgb(235,90,0)'); }
    fuge([[X(zt0 + 0.34), Y(1.3)], [X(zt0 + 0.36), Y(U(zt0 + 0.36))]]); fuge([[X(ende[0] + 0.3), Y(1.3)], [X(ende[0] + 0.34), Y(U(ende[0] + 0.34))]]);
    // Ladeklappe links, Lüftung rechts, Schrauben, Beschriftung
    const zl = zt1 - (K.saeulen.length > 1 ? 1.0 : 0.62), yl = V(zl)[2] + (V(zl)[3] - V(zl)[2]) * 0.72; if (l) { const R = rund(X(zl - 0.075), Y(yl - 0.075), X(zl + 0.075), Y(yl + 0.075), 14); mat(f, R, ton(0.12)); fuge(R, true); schraube(X(zl - 0.055), Y(yl)); f.fillStyle = '#ffd21f'; mat(f, [[X(zl) + 6, Y(yl) - 17], [X(zl) - 9, Y(yl) + 3], [X(zl) - 1, Y(yl) + 3], [X(zl) - 6, Y(yl) + 17], [X(zl) + 10, Y(yl) - 4], [X(zl) + 1, Y(yl) - 4]], '#ffd21f'); } else gitter(X(zl) - 52, Y(yl) - 26, 104, 50, 5);
    for (const z of teilung(ende[0] + 0.16, ende[1] - 0.16, 15)) schraube(X(z), Y(U(z)) + 13, 3.6); for (const y of [0.3, 0.55]) { schraube(X(zt0 + 0.31), Y(y + mitte[2]), 3.2); schraube(X(ende[0] + 0.26), Y(y + mitte[2]), 3.2); }
    const zn = (zt0 + zt1) / 2 + 0.06, yn = mitte[2] + (mitte[3] - mitte[2]) * 0.5; f.fillStyle = '#f4f2ea'; f.beginPath(); f.arc(X(zn), Y(yn), 62, 0, 7); f.fill(); f.strokeStyle = dkl; f.lineWidth = 4; f.stroke(); schrift('0' + S.nr, X(zn), Y(yn) + 31, 92, dkl, 'center');
    const zv = zt0 + 0.42, yv = V(zv)[2] + (V(zv)[3] - V(zv)[2]) * 0.72; schrift('PEAK POWER', X(zv + (l ? 0.62 : 0)), Y(yv), 38, hell ? dkl : '#f4f2ea'); schrift('E-PROTOTYP  ' + spec.name.toUpperCase(), X(zv + (l ? 0.62 : 0)) + 2, Y(yv) + 21, 17, hell ? dkl : 'rgba(255,255,255,.8)', 'left', 500); schrift('▲ HOCHVOLT 800 V', X(zt1 + (l ? -0.03 : -0.38)), Y(U(zt1)) + 44, 17, '#ffd21f', 'left', 600);
    // Schmutz: Sprühnebel von unten, dichter hinter den Rädern
    const n = 9000; for (let i = 0; i < n; i++) { const z = misch(ende[0], ende[1], r()), rn = Math.min(...spec.xs.map(q => Math.abs(z - q + 0.35))), hoch = 0.13 + 0.5 * Math.exp(-rn * rn * 4), y = V(z)[2] - 0.05 + hoch * Math.pow(r(), 1.9) * 1.6, s = 1 + r() * r() * 4.5; f.fillStyle = `rgba(${118 + r() * 34 | 0},${96 + r() * 26 | 0},${66 + r() * 20 | 0},${0.1 + r() * 0.42})`; f.fillRect(X(z), Y(y), s, s * (0.7 + r())); if (i % 2) { h.fillStyle = 'rgba(205,235,0,.5)'; h.fillRect(X(z), Y(y), s, s); } }
  });
  // Von oben: Haube, Dach, Heck
  klippe(1024, () => { const zf = K.z[0], zv = ende[1]; hoehen(0, 1024, 2048, 512, 0.09); mat(f, [[ox(-3), oy(1)], [ox(K.z[3] + 0.05), oy(1)], [ox(K.z[3] - 0.3), oy(-1)], [ox(-3), oy(-1)]], zw); for (const q of [-1, 1]) { mat(f, [[ox(zf - 0.1), oy(q * 0.2)], [ox(zv), oy(q * 0.12)], [ox(zv), oy(q * 0.19)], [ox(zf - 0.1), oy(q * 0.31)]], kontr); mat(f, [[ox(K.z[2]), oy(q * 0.2)], [ox(K.z[1] + 0.2), oy(q * 0.2)], [ox(K.z[1] + 0.2), oy(q * 0.31)], [ox(K.z[2]), oy(q * 0.31)]], kontr); }
    const w = S.rumpf[S.rumpf.length - 3][1]; fuge([[ox(zv - 0.16), oy(w * 0.62)], [ox(zf + 0.06), oy(w * 0.86)], [ox(zf + 0.06), oy(-w * 0.86)], [ox(zv - 0.16), oy(-w * 0.62)]], true); for (const q of [-1, 1]) { for (const z of [zv - 0.24, zf + 0.14]) schraube(ox(z), oy(q * w * 0.52), 6); if (zv - zf > 0.8) gitter(ox(zf + 0.24), oy(q * 0.4) - 34, 108, 68, 6); fuge([[ox(ende[0] + 0.1), oy(q * 0.45)], [ox(K.z[3] - 0.03), oy(q * 0.52)]]); } fuge([[ox(K.z[3] - 0.05), oy(0.52)], [ox(K.z[3] - 0.05), oy(-0.52)]]); fuge([[ox(ende[0] + 0.1), oy(0.45)], [ox(ende[0] + 0.1), oy(-0.45)]]); f.save(); f.translate(ox((K.z[1] + K.z[2]) / 2), oy(0)); f.rotate(Math.PI / 2); f.fillStyle = '#f4f2ea'; f.beginPath(); f.arc(0, 0, 58, 0, 7); f.fill(); schrift('0' + S.nr, 0, 30, 88, dkl, 'center'); f.restore();
    for (let i = 0; i < 2600; i++) { const s = 1 + r() * 2.4; f.fillStyle = `rgba(140,118,84,${0.05 + r() * 0.2})`; f.fillRect(r() * 2048, 1024 + r() * 512, s, s); } });
  // Enden: dunkle Maske, die Lampen und Gitter sind Bauteile
  klippe(1536, () => { for (const v of [true, false]) { const q = S.rumpf[v ? S.rumpf.length - 1 : 0], [, w, y0, y1] = q, hh = y1 - y0; f.fillStyle = dkl; f.fillRect(ex(v, 0) - 512, ey(y0 + hh * 0.26), 1024, 300); h.fillStyle = 'rgb(190,170,0)'; h.fillRect(ex(v, 0) - 512, ey(y0 + hh * 0.26), 1024, 300); fuge([[ex(v, -w), ey(y0 + hh * 0.26)], [ex(v, w), ey(y0 + hh * 0.26)]]); for (const s of [-1, 1]) for (const y of [0.13, 0.9]) schraube(ex(v, s * w * 0.8), ey(y0 + hh * y), 4); } });
  const tex = (c, farbe) => { const t = new THREE.CanvasTexture(c); t.anisotropy = A.klein ? 2 : 8; if (farbe) t.colorSpace = THREE.SRGBColorSpace; return t; }; return { farbe: tex(cf, true), relief: tex(ch) };
}
