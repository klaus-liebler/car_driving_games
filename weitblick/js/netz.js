// Straßennetz und Gelände, vollständig berechnet. Ohne Grafik, läuft in Node, im Spiel und im Hintergrundprozess.
// Koordinaten in Metern: x nach Osten, z nach Süden, y nach oben. Rechtsverkehr.
import { glatt, klemm, mix, rand } from '../../car_driving_common/js/mathe.js';
export { glatt, klemm, mix, rand };
const hash = (x, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const rausch = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
export const fbm = (x, z, o) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * rausch(x, z); const t = x * 1.6 - z * 1.2 + 17.3; z = x * 1.2 + z * 1.6 - 5.1; x = t; a *= 0.5; } return s; };
const grat = (x, z, o) => { let s = 0, a = 0.5, g = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(2 * rausch(x, z) - 1); n *= n; s += a * n * g; g = klemm(n * 1.6, 0, 1); const t = x * 1.6 - z * 1.2 + 31.7; z = x * 1.2 + z * 1.6 + 9.4; x = t; a *= 0.5; } return s; };

// lb: Spurbreite, n: Spuren je Richtung, rand: befestigter Rand, v: Tempolimit (0 = frei)
export const TYP = {
  bab: { lb: 3.75, n: 2, rechts: 2.7, links: 0.8, v: 0, ein: true }, rampe: { lb: 4.2, n: 1, rechts: 1.2, links: 0.6, v: 80, ein: true },
  land: { lb: 3.5, n: 1, rechts: 0.5, links: 0, v: 100 }, haupt: { lb: 3.3, n: 2, rechts: 0.4, links: 0, v: 50 }, stadt: { lb: 3.3, n: 1, rechts: 1.9, links: 0, v: 50 }, wohn: { lb: 3.1, n: 1, rechts: 1.9, links: 0, v: 30 }
};
export const halbBreite = t => TYP[t].ein ? [TYP[t].n * TYP[t].lb / 2 + TYP[t].links, TYP[t].n * TYP[t].lb / 2 + TYP[t].rechts] : [TYP[t].n * TYP[t].lb + TYP[t].rechts, TYP[t].n * TYP[t].lb + TYP[t].rechts];
export const HALB = 10240, SCHRITT = 6;

function kurve(P) { // zentripetaler Spline durch Stützpunkte, danach gleichmäßig abgetastet
  const Q = [P[0].map((v, i) => 2 * v - P[1][i]), ...P, P[P.length - 1].map((v, i) => 2 * v - P[P.length - 2][i])], O = [];
  for (let i = 1; i < Q.length - 2; i++) { const [a, b, c, d] = [Q[i - 1], Q[i], Q[i + 1], Q[i + 2]], D = (p, q) => Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1])) || 1e-4, t1 = D(a, b), t2 = t1 + D(b, c), t3 = t2 + D(c, d), n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2)); for (let k = 0; k < n; k++) { const t = t1 + (t2 - t1) * k / n, r = []; for (let m = 0; m < 2; m++) { const A1 = a[m] + (b[m] - a[m]) * t / t1, A2 = b[m] + (c[m] - b[m]) * (t - t1) / (t2 - t1), A3 = c[m] + (d[m] - c[m]) * (t - t2) / (t3 - t2), B1 = A1 + (A2 - A1) * t / t2, B2 = A2 + (A3 - A2) * (t - t1) / (t3 - t1); r.push(B1 + (B2 - B1) * (t - t1) / (t2 - t1)); } O.push(r); } }
  O.push(P[P.length - 1].slice(0, 2)); return O;
}
function gleich(O, d) { const L = [0]; for (let i = 1; i < O.length; i++) L.push(L[i - 1] + Math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1])); const len = L[L.length - 1], n = Math.max(1, Math.round(len / d)), R = []; let j = 0; for (let k = 0; k <= n; k++) { const s = len * k / n; while (j < O.length - 2 && L[j + 1] < s) j++; const t = L[j + 1] > L[j] ? (s - L[j]) / (L[j + 1] - L[j]) : 0; R.push(O[j].map((v, m) => mix(v, O[j + 1][m], t))); } return { p: R, len }; }

export class Welt {
  constructor(saat = 7) { this.saat = saat; this.knoten = new Map(); this.strassen = []; this.orte = []; this.spuren = []; this.plan(); this.ausbau(); this.grund(); this.fahrspuren(); }
  k(id, x, z, y, o = {}) { const n = { id, x, z, y, r: 0, an: [], ein: [], aus: [], ...o }; this.knoten.set(id, n); return n; }
  s(a, b, typ, mitte = [], o = {}) { const A = this.knoten.get(a), B = this.knoten.get(b), t = { a: A, b: B, typ, P: [[A.x, A.z, A.y], ...mitte, [B.x, B.z, B.y]], nr: this.strassen.length, ...o }; A.an.push(t); B.an.push(t); this.strassen.push(t); return t; }

  plan() {
    const r = rand(this.saat * 977 + 3), w = (x, z, y, k = 70) => [x + (r() - 0.5) * k, z + (r() - 0.5) * k, y];
    // Orte: Straßen im Umkreis bekommen Ortstempo und Bebauung
    this.orte = [{ id: 'A', name: 'Auental', x: -6000, z: 2000, r: 520, art: 'stadt' }, { id: 'B', name: 'Seefeld', x: 5930, z: 2475, r: 420, art: 'stadt' }, { id: 'L', name: 'Lindach', x: -2700, z: 640, r: 260, v: 50, art: 'dorf' }, { id: 'M', name: 'Mittelau', x: 300, z: 900, r: 300, v: 50, art: 'dorf' }, { id: 'K', name: 'Birkenried', x: 3300, z: 1150, r: 230, v: 50, art: 'dorf' }, { id: 'H', name: 'Hochfelden', x: -1200, z: -4300, r: 280, v: 50, art: 'dorf' }];
    this.see = { x: 7250, z: 3150, r: 620, y: 193.5 };
    const gitter = (p, xs, zs, y, haupt, frei = {}) => { for (const x of xs) for (const z of zs) this.k(p + xs.indexOf(x) + zs.indexOf(z), x, z, y + (x - xs[0]) * 0.004, { r: z === haupt ? 13 : 11, ampel: z === haupt, stadt: 1 }); xs.forEach((x, i) => zs.forEach((z, j) => { if (i) this.s(p + (i - 1) + j, p + i + j, z === haupt ? 'haupt' : j === 0 ? 'stadt' : 'wohn'); if (j) this.s(p + i + (j - 1), p + i + j, i === (frei.ns ?? 2) ? 'stadt' : 'wohn'); })); };
    gitter('A', [-6320, -6160, -6000, -5840, -5680], [1680, 1840, 2000, 2160, 2320], 205, 2000); gitter('B', [5700, 5850, 6000, 6150], [2250, 2400, 2550, 2700], 199, 2400);
    this.knoten.get('A20').ampel = true; this.knoten.get('B20').ampel = true;
    // Autobahn: Mittellinie, daraus zwei Fahrbahnen; Anschlussstelle in der Mitte
    this.k('W', -5180, 2000, 206, { r: 45 }); this.k('O', 5200, 2400, 199, { r: 45 }); this.s('A42', 'W', 'haupt', [], { v: 70 }); this.s('O', 'B01', 'haupt', [], { v: 70 });
    const M = [[-5180, 2000, 206], [-4700, 2010, 206], w(-3700, 2500, 238), w(-2300, 3500, 268), w(-700, 4250, 222), [500, 4500, 208], [1300, 4500, 208], w(2600, 4150, 252), w(3700, 3300, 240), [4500, 2520, 204], [4900, 2400, 200], [5200, 2400, 199]], mitte = this.hoehen(gleich(kurve(M), SCHRITT), M, 0.045);
    const seite = (von, bis, q) => { const O = []; for (let i = Math.max(0, von); i <= Math.min(mitte.length - 1, bis); i++) { const a = mitte[Math.max(0, i - 1)], b = mitte[Math.min(mitte.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); O.push([mitte[i][0] - (b[1] - a[1]) / l * q, mitte[i][1] + (b[0] - a[0]) / l * q, mitte[i][2]]); } return O; };
    let ix = 0; mitte.forEach((p, i) => { if (Math.abs(p[0] - 900) < Math.abs(mitte[ix][0] - 900)) ix = i; }); const vor = 104, N = mitte.length - 1, q = 7, cx = mitte[ix][0], cz = mitte[ix][1];
    for (const [sg, n1, n2, von, bis] of [[1, 'SO1', 'SO2', 'W', 'O'], [-1, 'NW1', 'NW2', 'O', 'W']]) { // Fahrbahn Richtung Osten (südlich) und Westen (nördlich)
      const L = sg > 0 ? [0, ix - vor, ix + vor, N] : [N, ix + vor, ix - vor, 0], teil = (a, b) => { const O = seite(Math.min(a, b), Math.max(a, b), q * sg); return sg > 0 ? O : O.reverse(); }, T = [teil(L[0], L[1]), teil(L[1], L[2]), teil(L[2], L[3])];
      const p1 = T[1][0], p2 = T[1][T[1].length - 1]; this.k(n1, p1[0], p1[1], p1[2], { gabel: 1 }); this.k(n2, p2[0], p2[1], p2[2], { gabel: 1 }); const lim = sg > 0 ? [[[0, 700, 100], [700, 1500, 120]], [], [[1500, 2300, 80, 'bau'], [1200, 1500, 100], [2300, 2700, 100], [3300, 9e9, 100]]] : [[[0, 600, 100]], [[0, 9e9, 120]], [[2900, 9e9, 100]]];
      T.forEach((t, i) => this.s([von, n1, n2][i], [n1, n2, bis][i], 'bab', [], { fertig: t, lim: lim[i], name: 'A 47' }));
    }
    // Querspange mit Brücke über die Autobahn
    this.k('M', 300, 900, 206, { r: 12, ampel: true }); this.k('R1', cx - 6, cz - 118, 214, { r: 13 }); this.k('R2', cx + 6, cz + 118, 214, { r: 13 });
    this.s('M', 'R1', 'land', [[300, 1200, 206], w(520, 2000, 212), w(260, 2900, 224), w(620, 3700, 212), [cx - 14, cz - 330, 209]]); this.s('R1', 'R2', 'land', [[cx - 3, cz - 45, 215.8], [cx + 3, cz + 45, 215.8]], { bruecke: [cx, cz, 40], v: 70 });
    // Rampen: Verzögerungs- und Beschleunigungsstreifen neben der rechten Spur, erst danach schwenkt die Rampe weg
    const quer = v => mix(1.875, 5.625, glatt(0, 75, v)) + 5 * glatt(225, 300, v) + (v > 300 ? (v - 300) * 0.2 : 0), VS = [0, 15, 30, 45, 60, 75, 100, 130, 160, 190, 220, 245, 270, 300, 330];
    for (const [n1, n2, R, sg] of [['SO1', 'SO2', 'R2', 1], ['NW1', 'NW2', 'R1', -1]]) { const st = this.strassen.find(t => t.fertig && t.a === this.knoten.get(n1)), B = st.fertig, Z = B.length - 1, nr = this.knoten.get(R), an = (v, q) => { const f = klemm(v / SCHRITT, 0, Z), i = Math.min(Z - 1, Math.floor(f)), a = B[i], b = B[i + 1], u = f - i, l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return [mix(a[0], b[0], u) - dz * q, mix(a[1], b[1], u) + dx * q, mix(a[2], b[2], u)]; }, ab = VS.map(v => an(v, quer(v))), auf = VS.map(v => an(Z * SCHRITT - v, quer(v))).reverse();
      this.s(n1, R, 'rampe', [], { neben: st, roh: [...ab, [nr.x - 180 * sg, nr.z - 34 * sg, ab[ab.length - 1][2] + 1.5], [nr.x - 70 * sg, nr.z - 4 * sg, 213], [nr.x, nr.z, nr.y]], lim: [[0, 290, 100], [290, 9e9, 60]] });
      this.s(R, n2, 'rampe', [], { neben: st, roh: [[nr.x, nr.z, nr.y], [nr.x + 70 * sg, nr.z - 4 * sg, 213], [nr.x + 180 * sg, nr.z - 34 * sg, auf[0][2] + 1.5], ...auf], lim: [[0, 120, 60], [120, 9e9, 0]] }); }
    // Talstraße
    this.s('A40', 'M', 'land', [[-5500, 1670, 206], w(-4900, 1400, 214), w(-4100, 1250, 232), w(-3300, 850, 216), [-2900, 660, 212], [-2500, 630, 212], w(-1700, 850, 226), w(-900, 1100, 218), [-150, 910, 206]], { name: 'L 12' });
    this.s('M', 'B00', 'land', [[700, 905, 206], w(1300, 1150, 222), w(2200, 1500, 240), w(2800, 1250, 224), [3150, 1150, 219], [3500, 1160, 218], w(4200, 1550, 208), w(4900, 2050, 201), [5450, 2250, 199]], { name: 'L 12' });
    // Passstraße mit Kehren: x0,z0 Start, n Schenkel, L Länge, ab Abstand, rz Richtung (-1 nach Norden)
    const kehren = (x0, z0, n, L, ab, rz, erst) => { const O = []; let sd = erst; for (let i = 0; i < n; i++) { const z = z0 + rz * ab * i, xa = x0 - sd * L / 2, xb = x0 + sd * L / 2, bo = (r() - 0.5) * 16; O.push([xa, z], [mix(xa, xb, 0.33), z + rz * bo], [mix(xa, xb, 0.67), z + rz * bo * 0.6], [xb, z]); if (i < n - 1) for (const a of [30, 60, 90, 120, 150]) O.push([xb + sd * Math.sin(a * Math.PI / 180) * ab * 0.5, z + rz * ab * 0.5 * (1 - Math.cos(a * Math.PI / 180))]); sd = -sd; } return O; };
    this.k('H', -1200, -4300, 742, { r: 0 }); const K1 = kehren(-4450, -1650, 8, 340, 62, -1, 1), K2 = kehren(2950, -3750, 8, 330, 60, 1, 1);
    this.s('A20', 'H', 'land', [[-6000, 1450, 206], w(-5900, 800, 216), w(-5450, 250, 232), w(-5000, -350, 258), w(-4900, -950, 292), [-4830, -1400, 318], ...K1, [-4600, -2350], w(-4200, -2650), w(-3500, -2750), w(-2900, -3200), w(-2350, -3300), w(-1950, -3850), [-1550, -4200, 736]], { name: 'Passstraße', steil: 0.078 });
    this.s('H', 'B20', 'land', [[-850, -4390, 752], w(-300, -4750), w(400, -4700), w(900, -5050, 868), w(1500, -4850), w(2000, -4350), [2520, -3900, 790], ...K2, [2650, -3100], w(2900, -2750), w(3500, -2450), w(3800, -1850), w(4400, -1500), w(4650, -800), w(5250, -350), w(5500, 450), w(5900, 1000, 225), [6000, 1700, 203], [6000, 2000, 200]], { name: 'Passstraße', steil: 0.078 });
  }
  // Höhenverlauf: gleichmäßige Steigung zwischen bekannten Höhen, danach geglättet und begrenzt
  hoehen(g, P, steil = 0.08, enden = 1) {
    const p = g.p, n = p.length, y = new Float64Array(n), fix = [[0, P[0][2]]]; let j = 0; for (let k = 1; k < P.length - 1; k++) { let b = 1e9, bi = j; for (let i = j; i < Math.min(n, j + 400); i++) { const d = Math.hypot(p[i][0] - P[k][0], p[i][1] - P[k][1]); if (d < b) { b = d; bi = i; } } j = bi; if (P[k][2] !== undefined && bi > fix[fix.length - 1][0]) fix.push([bi, P[k][2]]); } fix.push([n - 1, P[P.length - 1][2]]);
    for (let k = 1; k < fix.length; k++) { const [a, ya] = fix[k - 1], [b, yb] = fix[k]; for (let i = a; i <= b; i++) y[i] = b > a ? mix(ya, yb, (i - a) / (b - a)) : ya; }
    const w = Math.max(2, Math.min(14, Math.floor(n / 6))); for (let r = 0; r < 3; r++) { const c = Float64Array.from(y); for (let i = 1; i < n - 1; i++) { const q = Math.min(w, i, n - 1 - i); let s = 0; for (let m = -q; m <= q; m++) s += c[i + m]; y[i] = s / (2 * q + 1); } }
    return p.map((q, i) => [q[0], q[1], y[i]]);
  }
  ausbau() {
    for (const t of this.strassen) {
      if (t.fertig) t.p = t.fertig; else { const P = t.roh || t.P, g = gleich(kurve(P), P.length === 2 ? 8 : SCHRITT); t.p = this.hoehen(g, P, t.steil); }
      // t.u: seitlicher Abstand der Rampe von der Mitte ihrer Autobahnfahrbahn; dort liegt sie genau auf deren Höhe
      if (t.neben) { const B = t.neben.p; t.u = t.p.map(p => { let b = 1e18, u = 99, y = p[2], w = 0; for (let i = 0; i < B.length - 1; i++) { const a = B[i], c = B[i + 1], dx = c[0] - a[0], dz = c[1] - a[1], l = dx * dx + dz * dz, f = klemm(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l, 0, 1), ex = p[0] - a[0] - dx * f, ez = p[1] - a[1] - dz * f, d = ex * ex + ez * ez; if (d < b) { b = d; u = (dx * ez - dz * ex) / Math.sqrt(l); y = mix(a[2], c[2], f); w = i + f; } } p[2] = mix(y, p[2], glatt(12, 40, u)); return u; }); const z = g => t.u.filter(u => u < g).length * SCHRITT; t.neben.zone ||= {}; t.neben.zone[t.b.gabel ? 'ende' : 'anfang'] = [z(8.6), z(12)]; }
      delete t.fertig; const n = t.p.length, L = t.L = [0]; for (let i = 1; i < n; i++) L.push(L[i - 1] + Math.hypot(t.p[i][0] - t.p[i - 1][0], t.p[i][1] - t.p[i - 1][1])); t.len = L[n - 1]; t.hb = halbBreite(t.typ);
      t.v = t.p.map((p, i) => { let v = t.v ?? TYP[t.typ].v; for (const [a, b, q] of t.lim || []) if (L[i] >= a && L[i] < b) v = q; if (t.typ === 'land') { let ort = null; for (const o of this.orte) if (o.v && Math.hypot(p[0] - o.x, p[1] - o.z) < o.r) ort = o; if (ort) v = ort.v; else if (Math.min(L[i], t.len - L[i]) < 160 && (L[i] < 160 ? t.a : t.b).an.length > 2) v = 70; } return v; });
      t.br = t.p.map(p => t.bruecke ? Math.hypot(p[0] - t.bruecke[0], p[1] - t.bruecke[1]) < t.bruecke[2] : false);
    }
  }
  grund() { // Grobes Höhenfeld aus den Straßenhöhen, dazu ein Suchgitter für die Nähe
    const S = this.S = []; for (const t of this.strassen) t.p.forEach((p, i) => { if (!t.br[i]) S.push([p[0], p[1], p[2], t, i]); }); this.zelle = 64; this.git = new Map(); S.forEach((q, i) => { const k = this.key(q[0], q[1]); if (!this.git.has(k)) this.git.set(k, []); this.git.get(k).push(i); });
    const G = this.G = 160, n = this.gn = 2 * HALB / G + 1, F = S.filter((q, i) => i % 12 === 0).map(q => [q[0], q[1], q[2]]); for (let a = -HALB; a <= HALB; a += 1280) F.push([a, HALB, 260], [a, -HALB, 900], [HALB, a, a < -1500 ? 700 : 215], [-HALB, a, a < -1500 ? 700 : 240]);
    this.gb = new Float32Array(n * n); this.gd = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * G - HALB, z = j * G - HALB; let s = 0, w = 0, d = 1e18; for (const f of F) { const e = (f[0] - x) ** 2 + (f[1] - z) ** 2; if (e < d) d = e; const q = 1 / (e + 32400), g = q * Math.sqrt(q); s += g * f[2]; w += g; } this.gb[j * n + i] = s / w; this.gd[j * n + i] = Math.sqrt(d); }
  }
  key(x, z) { return (Math.floor(x / this.zelle) + 512) * 1024 + Math.floor(z / this.zelle) + 512; }
  gitter(F, x, z) { const n = this.gn, u = klemm((x + HALB) / this.G, 0, n - 1.001), v = klemm((z + HALB) / this.G, 0, n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * n + i; return (F[o] * (1 - a) + F[o + 1] * a) * (1 - b) + (F[o + n] * (1 - a) + F[o + n + 1] * a) * b; }
  // Höhe ohne Straßennähe
  natur(x, z) {
    const d = this.gitter(this.gd, x, z), B = this.gitter(this.gb, x, z), sa = this.saat * 13.7, berg = glatt(700, -2600, z + 500 * (rausch(x * 0.0006, sa) - 0.5)), rd = glatt(6000, 9800, Math.max(Math.abs(x), z)), weit = glatt(60, 1150, d);
    let h = B + (fbm(x * 0.0016 + sa, z * 0.0016, 3) - 0.44) * 60 * (0.35 + berg) * glatt(20, 380, d); const wx = (rausch(x * 0.0005 + 3, z * 0.0005 + sa) - 0.5) * 1500, wz = (rausch(x * 0.0005 + sa, z * 0.0005 + 9) - 0.5) * 1500, gx = (x + wx) * 0.86 - (z + wz) * 0.5, gz = (x + wx) * 0.5 + (z + wz) * 0.86, g = grat(gx * 0.0004 + sa, gz * 0.0004 + 4.2, 6); h += (g - 0.2) * 1500 * Math.max(berg, rd * 0.36) * weit; h += (fbm(x * 0.012, z * 0.012, 3) - 0.44) * mix(3, 22, berg) * glatt(15, 160, d);
    const s = this.see, e = Math.hypot(x - s.x, z - s.z) + (rausch(x * 0.004, z * 0.004) - 0.5) * 260; h = mix(s.y - 7, h, glatt(s.r - 140, s.r + 260, e)); this.nah = d; return h;
  }
  // Höhe mit Straßen. Danach stehen in this.rd der Abstand zum Fahrbahnrand und in this.rt die nächste Straße.
  hoehe(x, z) {
    const Z = this.zelle, ci = Math.floor(x / Z), cj = Math.floor(z / Z), S = this.S; let s = 0, w = 0, b = 1e18, bi = -1;
    for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) { const c = this.git.get((i + 512) * 1024 + j + 512); if (c) for (const k of c) { const q = S[k], e = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (e < b) { b = e; bi = k; } if (e < 16384) { const f = 1 - e / 16384, g = f * f / (e * Math.sqrt(e) + 60); s += g * q[2]; w += g; } } }
    if (bi < 0) { this.rd = this.gitter(this.gd, x, z); this.rt = null; if (this.rd < 130) this.rd = 130; return this.natur(x, z); }
    const q = S[bi], t = q[3], P = t.p; let bd = 1e18, by = q[2], sg = 1; for (const i of [q[4] - 1, q[4]]) { if (i < 0 || i >= P.length - 1) continue; const a = P[i], c = P[i + 1], dx = c[0] - a[0], dz = c[1] - a[1], l = dx * dx + dz * dz, u = klemm(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1), ex = x - a[0] - dx * u, ez = z - a[1] - dz * u, e = ex * ex + ez * ez; if (e < bd) { bd = e; by = mix(a[2], c[2], u); sg = dx * ez - dz * ex; } }
    const d = this.rd = Math.sqrt(bd) - t.hb[sg > 0 ? 1 : 0]; this.rt = t; const nat = this.natur(x, z); if (!w) return nat; const hw = s / w, h = mix(by, hw, glatt(2.5, 16, d)); return mix(h, nat, glatt(14, 118, d));
  }
  ortBei(x, z) { for (const o of this.orte) if (Math.hypot(o.x - x, o.z - z) < o.r) return o; return null; }
  // Bewuchs: wald 0..1, feld 0..1
  bewuchs(x, z, h) { const sa = this.saat * 3.1, berg = glatt(500, -1500, z); let w = glatt(0.5, 0.62, fbm(x * 0.0017 + sa, z * 0.0017 + 7, 4) * 1.06 + berg * 0.13), ort = 1; if (h > 1080) w *= glatt(1420, 1080, h); for (const o of this.orte) ort *= glatt(o.r * 0.95, o.r * 1.35, Math.hypot(o.x - x, o.z - z)); w *= ort; return { wald: w, feld: ort * (1 - w) * (1 - glatt(900, -900, z)) }; }

  // ---- Fahrspuren ----
  fahrspuren() {
    const spur = o => { o.id = this.spuren.length; o.next = []; const n = o.x.length; o.s = new Float32Array(n); for (let i = 1; i < n; i++) o.s[i] = o.s[i - 1] + Math.hypot(o.x[i] - o.x[i - 1], o.z[i] - o.z[i - 1]); o.len = o.s[n - 1]; o.autos = []; this.spuren.push(o); return o; };
    this.wege = []; for (const t of this.strassen) for (const ri of TYP[t.typ].ein ? [1] : [1, -1]) {
      const ein = TYP[t.typ].ein, von = ri > 0 ? t.a : t.b, bis = ri > 0 ? t.b : t.a, L = t.len, r0 = von.r, r1 = bis.r, w = { t, ri, von, bis, spuren: [], id: this.wege.length, name: t.name }; const at = s => { const u = ri > 0 ? s : L - s; let a = 0, b = t.L.length - 1; while (b - a > 1) { const m = a + b >> 1; t.L[m] <= u ? a = m : b = m; } const f = klemm((u - t.L[a]) / (t.L[b] - t.L[a]), 0, 1), p = t.p[a], q = t.p[b], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [mix(p[0], q[0], f), mix(p[1], q[1], f), mix(p[2], q[2], f), t.v[f < 0.5 ? a : b], (q[0] - p[0]) / l * ri, (q[1] - p[1]) / l * ri]; };
      const n = Math.max(2, Math.round((L - r0 - r1) / 5)), M = []; for (let i = 0; i <= n; i++) M.push(at(r0 + (L - r0 - r1) * i / n)); for (let i = 0; i <= n; i++) { const a = M[Math.max(0, i - 1)], b = M[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; M[i][6] = (b[0] - a[0]) / l; M[i][7] = (b[1] - a[1]) / l; }
      const T = TYP[t.typ]; for (let k = 0; k < T.n; k++) { const q = ein ? (T.n / 2 - 0.5 - k) * T.lb : (T.n - 0.5 - k) * T.lb; w.spuren.push(spur({ weg: w, k, x: Float64Array.from(M, m => m[0] - m[7] * q), z: Float64Array.from(M, m => m[1] + m[6] * q), y: Float32Array.from(M, m => m[2]), v: Uint8Array.from(M, m => m[3]) })); }
      w.len = w.spuren[0].len; von.aus.push(w); bis.ein.push(w); this.wege.push(w);
    }
    const ende = s => { const n = s.x.length - 1, l = Math.hypot(s.x[n] - s.x[n - 1], s.z[n] - s.z[n - 1]); return [s.x[n], s.z[n], s.y[n], (s.x[n] - s.x[n - 1]) / l, (s.z[n] - s.z[n - 1]) / l]; }, anfang = s => { const l = Math.hypot(s.x[1] - s.x[0], s.z[1] - s.z[0]); return [s.x[0], s.z[0], s.y[0], (s.x[1] - s.x[0]) / l, (s.z[1] - s.z[0]) / l]; };
    for (const K of this.knoten.values()) { K.verb = []; for (const e of K.ein) for (const a of K.aus) { if (e.t === a.t && !TYP[e.t.typ].ein) continue; if (K.ein.length > 1 && e.t.typ === 'rampe' && a.t.typ === 'rampe') continue;
      const E0 = ende(e.spuren[0]), A0 = anfang(a.spuren[0]), kr = E0[3] * A0[4] - E0[4] * A0[3], co = E0[3] * A0[3] + E0[4] * A0[4]; if (co < -0.75) continue; const art = Math.abs(kr) < 0.5 && co > 0 ? 'g' : kr > 0 ? 'r' : 'l', ne = e.spuren.length, na = a.spuren.length;
      const paare = K.gabel ? (a.t.typ === 'rampe' || e.t.typ === 'rampe' ? [[0, 0]] : [[0, 0], [1, 1]]) : art === 'r' ? [[0, 0]] : art === 'l' ? [[ne - 1, na - 1]] : ne === 2 && na === 2 ? [[0, 0], [1, 1]] : ne === 2 ? [[0, 0], [1, 0]] : na === 2 ? [[0, 0], [0, 1]] : [[0, 0]];
      for (const [i, j] of paare) { const S1 = e.spuren[i], S2 = a.spuren[j], p = ende(S1), q = anfang(S2), D = Math.hypot(q[0] - p[0], q[1] - p[1]); if (D < 3) { S1.next.push({ s: S2, art: a.t.typ === 'rampe' ? 'ab' : 'g', weg: a, v: null }); continue; }
        const c = p[3] * q[3] + p[4] * q[4], h = D / (3 * Math.max(0.5, Math.sqrt((1 + c) / 2) * 0.5 + 0.5)) * 1.03, n = Math.max(4, Math.ceil(D / 2.5)), X = [], Z = [], Y = []; for (let m = 0; m <= n; m++) { const t = m / n, u = 1 - t, b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t; X.push(b0 * p[0] + b1 * (p[0] + p[3] * h) + b2 * (q[0] - q[3] * h) + b3 * q[0]); Z.push(b0 * p[1] + b1 * (p[1] + p[4] * h) + b2 * (q[1] - q[4] * h) + b3 * q[1]); Y.push(mix(p[2], q[2], t)); }
        const v = spur({ weg: null, knoten: K, von: e, nach: a, art, x: Float64Array.from(X), z: Float64Array.from(Z), y: Float32Array.from(Y), v: new Uint8Array(X.length).fill(Math.min(S1.v[S1.v.length - 1] || 130, S2.v[0] || 130)), konf: [] }); v.next.push({ s: S2, art: 'g', weg: a }); S1.next.push({ s: v, art, weg: a }); K.verb.push(v); } }
      // Kreuzende Wege durch die Kreuzung und Vorfahrt
      const V = K.verb; for (let i = 0; i < V.length; i++) for (let j = 0; j < V.length; j++) { if (i === j || V[i].von === V[j].von) continue; let nah = 1e9; for (let a = 0; a < V[i].x.length; a++) for (let b = 0; b < V[j].x.length; b++) nah = Math.min(nah, Math.hypot(V[i].x[a] - V[j].x[b], V[i].z[a] - V[j].z[b])); if (nah < 2.4) V[i].konf.push(V[j]); }
      const rang = w => ({ bab: 5, haupt: 4, land: 3, stadt: 2, wohn: 1, rampe: 0 })[w.t.typ] + (w.t.v0 || 0), mx = Math.max(0, ...K.ein.map(rang)); if (K.ein.length > 1 && !K.gabel) for (const w of K.ein) { w.rang = rang(w); const s = w.spuren[0], e = ende(s); w.gruppe = Math.abs(e[3]) > Math.abs(e[4]) ? 0 : 1; w.halt = K.ampel ? 'ampel' : w.rang < mx ? 'vorfahrt' : K.ein.length > 2 ? 'gleich' : null; if (!K.ampel && !V.some(v => v.von === w && v.konf.length)) w.halt = null; }
    }
    // Fahrtrichtung je Stützpunkt, damit Autos zwischen den Punkten rund laufen; an Übergängen haben beide Seiten dieselbe Richtung
    for (const s of this.spuren) { const n = s.x.length - 1, X = s.tx = new Float32Array(n + 1), Z = s.tz = new Float32Array(n + 1); for (let i = 0; i <= n; i++) { const a = Math.max(0, i - 1), b = Math.min(n, i + 1); let x = 0, z = 0; for (let j = a; j < b; j++) { const l = s.s[j + 1] - s.s[j], g = 1 / l / l; x += (s.x[j + 1] - s.x[j]) * g; z += (s.z[j + 1] - s.z[j]) * g; } const l = Math.hypot(x, z) || 1; X[i] = x / l; Z[i] = z / l; } }
    for (const s of this.spuren) if (s.weg) for (const e of s.next) if (e.s.weg) { e.s.tx[0] = s.tx[s.tx.length - 1]; e.s.tz[0] = s.tz[s.tz.length - 1]; }
    for (const s of this.spuren) if (s.weg) for (const e of s.next) if (!e.s.weg) { const v = e.s, n = v.tx.length - 1, z = v.next[0].s; v.tx[0] = s.tx[s.tx.length - 1]; v.tz[0] = s.tz[s.tz.length - 1]; v.tx[n] = z.tx[0]; v.tz[n] = z.tz[0]; }
    // Kurventempo je Stützpunkt aus der Krümmung (für 1 m/s² Querbeschleunigung), geglättet
    for (const s of this.spuren) { const n = s.x.length, k = new Float32Array(n); for (let i = 1; i < n - 1; i++) { const a = Math.atan2(s.x[i] - s.x[i - 1], s.z[i] - s.z[i - 1]), b = Math.atan2(s.x[i + 1] - s.x[i], s.z[i + 1] - s.z[i]); let d = b - a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; k[i] = Math.abs(d) / ((s.s[i + 1] - s.s[i - 1]) / 2); } k[0] = k[1]; k[n - 1] = k[n - 2]; s.kv = new Float32Array(n); for (let i = 0; i < n; i++) { let q = 0, c = 0; for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) { q += k[j]; c++; } s.kv[i] = Math.min(90, Math.sqrt(1 / Math.max(1e-5, q / c))); } }
  }
  punkt(s, d, aus = {}) { const S = s.s, n = S.length - 1; let a = 0, b = n; while (b - a > 1) { const m = a + b >> 1; S[m] <= d ? a = m : b = m; } const l = S[b] - S[a], f = (d - S[a]) / l, g = klemm(f, 0, 1), u = d - S[a] - g * l, e = 1 - g, A = g * e * e * l, B = -g * g * e * l, H = g * g * (3 - 2 * g), ax = s.tx[a], az = s.tz[a], bx = s.tx[b], bz = s.tz[b]; let dx = ax * e + bx * g, dz = az * e + bz * g; const w = Math.hypot(dx, dz) || 1; dx /= w; dz /= w; aus.x = s.x[a] + (s.x[b] - s.x[a]) * H + ax * A + bx * B + dx * u; aus.z = s.z[a] + (s.z[b] - s.z[a]) * H + az * A + bz * B + dz * u; aus.y = mix(s.y[a], s.y[b], f); aus.dx = dx; aus.dz = dz; aus.st = (s.y[b] - s.y[a]) / l; aus.i = a; aus.v = s.v[f < 0.5 ? a : b]; aus.kv = mix(s.kv[a], s.kv[b], klemm(f, 0, 1)); return aus; }

  // Kürzeste Route über Wege. kosten(weg) liefert die Kosten, 0 oder negativ verboten.
  route(vonWeg, vonS, ziel, kosten) {
    const D = new Map([[vonWeg, kosten(vonWeg) * (1 - vonS / vonWeg.len)]]), V = new Map(), off = [vonWeg], fertig = new Set();
    while (off.length) { let bi = 0; for (let i = 1; i < off.length; i++) if (D.get(off[i]) < D.get(off[bi])) bi = i; const w = off.splice(bi, 1)[0]; if (fertig.has(w)) continue; fertig.add(w); if (w === ziel && (V.has(w) || vonWeg === ziel)) { const R = [w]; let q = w; while (V.has(q) && q !== vonWeg) { q = V.get(q); R.unshift(q); } return R; }
      const N = new Set(); for (const s of w.spuren) for (const e of s.next) N.add(e.weg); for (const x of N) { const k = kosten(x), d = D.get(w) + k; if (k > 0 && !(D.get(x) <= d)) { D.set(x, d); V.set(x, w); off.push(x); } } }
    return null;
  }
  wegVon(a, b) { return this.wege.find(w => w.von.id === a && w.bis.id === b); }
}
// Ampelschaltung: Gruppe 0 = Ost-West, 1 = Nord-Süd. Grüne Welle bei rund 45 km/h entlang der Hauptstraße.
export const UMLAUF = 56; const G0 = 26, GE = 3, RO = 2;
export function ampel(K, gruppe, t) {
  const ph = (((t - K.x / 12.5 + K.z / 40) % UMLAUF) + UMLAUF) % UMLAUF, g1 = UMLAUF - G0 - 2 * GE - 2 * RO, von = gruppe ? G0 + GE + RO : 0, gr = gruppe ? g1 : G0, p = (ph - von + UMLAUF) % UMLAUF;
  return p < gr ? { f: 'gruen', rest: gr - p, bis: UMLAUF - p } : p < gr + GE ? { f: 'gelb', rest: gr + GE - p, bis: UMLAUF - p } : p > UMLAUF - 1.2 ? { f: 'rotgelb', rest: UMLAUF - p, bis: UMLAUF - p } : { f: 'rot', rest: UMLAUF - p, bis: UMLAUF - p };
}
