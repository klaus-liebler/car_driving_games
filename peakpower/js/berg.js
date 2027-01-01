// Der Berg: Höhen, Untergrund, Bäche, Brücken, Bäume, Felsen, Sonne und Schatten.
// Ohne Grafik, läuft auch in Node. x: quer, z: bergauf, y: Höhe (alles in Metern).
export const C = 1.5, HX = 270, Z0 = -75;              // Rasterweite, halbe Breite, unterer Rand
import { glatt as ss, klemm as clamp, mix, rand } from '../../car_driving_common/js/mathe.js';
export { ss, clamp, mix, rand };
import { Leben, MENGE, planen } from './leben.js';
import { talHoehe, taelerPlanen } from './taeler.js';
import { schanzenBauen, schanzenPlanen } from './schanzen.js';
export const LAGEN = ['wiese', 'wald', 'geroell', 'fels', 'schnee', 'eis', 'kies', 'schrofen'];
export const GRIP = [0.95, 0.9, 0.8, 1.12, 0.62, 0.18, 0.78, 1.0];
export const NAMEN = ['Wiese', 'Waldboden', 'Geröll', 'Fels', 'Firn', 'Blankeis', 'Kies', 'Schrofen'];

// sonne: [Azimut gegen bergauf in Grad, Höhe in Grad]; schnee/wald: Anteil der Gesamthöhe
export const BERGE = [
  { id: 'alm', name: 'Almkogel', info: 'Wiesen, lichter Wald, zwei flache Bäche und eine erste Schlucht. Zum Einfahren.', seed: 11, len: 820, rise: 250, schnee: 0.93, wald: [0.1, 0.62], dichte: 0.75, rau: 0.7, himmel: 'wolken', sonne: [128, 48], baeche: [[0.17, 0], [0.42, 1], [0.7, 0, 1]], spalten: 0, basis: 940 },
  { id: 'schlucht', name: 'Rabenschlucht', info: 'Dichter Tannenwald und drei Schluchten. Ohne Brücke kommt hier niemand weiter.', seed: 23, len: 1080, rise: 410, schnee: 0.86, wald: [0.04, 0.72], dichte: 1.25, rau: 1, himmel: 'klar', sonne: [118, 29], baeche: [[0.13, 0], [0.29, 1], [0.5, 1], [0.7, 1]], spalten: 2, basis: 1120 },
  { id: 'eis', name: 'Firnhorn', info: 'Kurzer Wald, viel Geröll, dann ein langer Gletscher mit Spalten und Blankeis.', seed: 37, len: 1450, rise: 510, schnee: 0.5, wald: [0.02, 0.34], dichte: 0.9, rau: 1.05, himmel: 'abend', sonne: [122, 18.5], baeche: [[0.12, 1], [0.3, 0], [0.44, 1]], spalten: 9, basis: 1860 }
];
export function zufallsBerg(nr) {
  const r = rand(nr * 7919 + 5), n = 2 + Math.floor(r() * 3), schnee = 0.45 + r() * 0.5, b = [];
  for (let i = 0; i < n; i++) b.push([0.13 + (i + r() * 0.35) * 0.62 / n, i ? (r() < 0.6 ? 1 : 0) : 0]);
  const len = 800 + r() * 500, h = [['wolken', 48], ['klar', 29], ['abend', 18.5]][Math.floor(r() * 3)];
  return { id: 'z' + nr, name: 'Zufallsberg ' + nr, info: 'Neu gewürfelt. Dieselbe Nummer ergibt immer denselben Berg.', seed: 1000 + nr, len, rise: len * (0.32 + r() * 0.11), schnee, wald: [0.03 + r() * 0.1, Math.min(0.75, schnee - 0.08)], dichte: 0.6 + r() * 0.7, rau: 0.75 + r() * 0.35, himmel: h[0], sonne: [112 + r() * 26, h[1]], baeche: b, spalten: schnee < 0.7 ? Math.floor(r() * 8) : 0, basis: 900 + Math.floor(r() * 10) * 100 };
}


export function rauschen(seed) {
  const r = rand(seed), P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
  for (let i = 0; i < 256; i++) { P[i] = i; const a = r() * 6.2831853; GX[i] = Math.cos(a) * 1.5; GY[i] = Math.sin(a) * 1.5; }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = P[i]; P[i] = P[j]; P[j] = t; }
  for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const n = (x, y) => { // -1..1
    const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, xi = X & 255, yi = Y & 255;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = P[P[xi] + yi], b = P[P[xi + 1] + yi], c = P[P[xi] + yi + 1], d = P[P[xi + 1] + yi + 1];
    const n0 = GX[a] * fx + GY[a] * fy, n1 = GX[b] * (fx - 1) + GY[b] * fy, n2 = GX[c] * fx + GY[c] * (fy - 1), n3 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
    return (n0 + (n1 - n0) * u) * (1 - v) + (n2 + (n3 - n2) * u) * v;
  };
  const fbm = (x, y, o = 4) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * n(x, y); const t = x * 1.62 - y * 1.17 + 3.1; y = x * 1.17 + y * 1.62 + 7.7; x = t; a *= 0.5; } return s; };
  // Grate mit Erosionscharakter: steile Stellen bekommen weniger Kleinrauschen
  const grat = (x, y, o = 5) => { let a = 0.5, s = 0, w = 1; for (let i = 0; i < o; i++) { let v = 1 - Math.abs(n(x, y)); v *= v; s += a * v * w; w = clamp(v * 1.6, 0, 1); const t = x * 1.62 - y * 1.17 + 3.1; y = x * 1.17 + y * 1.62 + 7.7; x = t; a *= 0.5; } return s; };
  return { n, fbm, grat };
}

export class Berg {
  // felsen: Inhalt von assets/felsen.json (für Höhenbilder der Felsen)
  constructor(def, felsen) {
    this.def = def; this.felsen = felsen;
    for (let v = 0; v < 12; v++) { this.bau(def.seed + v * 101); if (this.weg) { this.versuch = v; break; } }
  }
  bau(seed) { this.steineDa = false;
    const d = this.def, N = this.N = rauschen(seed), r = rand(seed * 31 + 7);
    this.L = d.len; this.nx = Math.round(2 * this.hx / C) + 1; this.nz = Math.round((d.len + 95 - this.z0) / C) + 1; this.Z1 = this.z0 + (this.nz - 1) * C;
    this.sun = (() => { const a = d.sonne[0] * Math.PI / 180, e = d.sonne[1] * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; })();
    // Bachläufe: Höhenlinien des Hangs, leicht geneigt
    this.baeche = d.baeche.map(([t, tief, richtung], i) => { const p = [r() * 6, r() * 6, r() * 6], q = r() < 0.5 ? -1 : 1, dir = richtung || q, A = 15 + r() * 12;
      return { u: t * d.len, tief: !!tief, dir, zc: x => t * d.len + A * Math.sin(x / 95 + p[0]) + 9 * Math.sin(x / 41 + p[1]) + 3 * Math.sin(x / 17 + p[2]), w0: tief ? 5 + r() * 1.2 : 3.6 + r() * 1.6, tiefe: tief ? 2.3 : 0.38, i }; });
    const B = this.baeche;
    // Hangprofil entlang u: Flachstücke an Bächen, Start und Gipfel
    const nP = Math.ceil(d.len) + 200, P = this.P = new Float32Array(nP); let s = 0;
    const f = u => { let q = u < 0 ? 0.15 : u > d.len ? -0.7 : mix(0.25, 1, ss(6, 50, u)); const t = u / d.len; if (t > d.schnee) q *= 0.66; else if (t > d.wald[1]) q *= 1.12; if (u > d.len - 16 && u <= d.len) q *= 0.3; for (const b of B) q *= mix(0.12, 1, ss(8, 34, Math.abs(u - b.u))); return q; };
    let sum = 0; for (let u = 0; u < d.len; u++) sum += f(u); const k = d.rise / sum; this.steil = k;
    for (let i = 0; i < nP; i++) { P[i] = s; s += f(i - 80) * k; } const p0 = P[80]; for (let i = 0; i < nP; i++) P[i] -= p0;
    this.hoehen(seed); this.erosion(seed); this.schneiden(r); this.untergrund(); this.ebnen(); this.schanzen = []; const raum = this.spur ? schanzenBauen(this, schanzenPlanen(this)) : []; this.hindernisse(r); this.roden(raum);
    this.steineDa = true; this.weg = this.suche(); if (!this.weg) return; taelerPlanen(this, seed); this.stationen(r); const { plan, rode } = planen(this, this.weg, MENGE(d.len), seed * 17 + 3); this.roden(rode); this.leben = new Leben(this, plan); this.licht(); for (const w of this.leben.W) this.leben.boden(w);
  }
  // Bäume und Steine auf Bauplätzen wegräumen. L: [x, z, Radius]
  roden(L) {
    const Q = new Map(), weg = new Set(); for (const q of L) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = key(q[0] + i * 8, q[1] + j * 8); Q.has(k) ? Q.get(k).push(q) : Q.set(k, [q]); } const im = (o, m) => (Q.get(key(o.x, o.z)) || []).some(q => Math.hypot(q[0] - o.x, q[1] - o.z) < q[2] + m);
    this.baeume = this.baeume.filter(t => !im(t, 0.8) || !weg.add(t)); this.steine = this.steine.filter(t => !im(t, t.R * 0.8) || !weg.add(t)); for (const M of [this.bk, this.sk]) for (const [k, l] of M) if (l.some(t => weg.has(t))) M.set(k, l.filter(t => !weg.has(t)));
  }
  profil(u) { const q = clamp(u + 80, 0, this.P.length - 1.01), i = q | 0; return this.P[i] + (this.P[i + 1] - this.P[i]) * (q - i); }
  // Hangkoordinate: u ist auf jedem Bach konstant
  hang(x, z) {
    const B = this.baeche, L = this.L; let a = -80, za = -80, ta = 0, b = L + 200, zb = L + 200, tb = 0;
    for (const q of B) { const c = q.zc(x); if (c <= z) { a = q.u; za = c; ta = -q.dir * 0.032 * x; } else { b = q.u; zb = c; tb = -q.dir * 0.032 * x; break; } }
    const t = (z - za) / (zb - za), st = t * t * (3 - 2 * t); return [a + (b - a) * t, ta + (tb - ta) * st];
  }
  bachAbstand(x, z) { let m = 1e9, best = null; for (const b of this.baeche) { const g = (b.zc(x + 1) - b.zc(x - 1)) / 2, d = (z - b.zc(x)) / Math.sqrt(1 + g * g); if (Math.abs(d) < Math.abs(m)) { m = d; best = b; } } return [m, best]; }
  hoehen() {
    const { nx, nz, N, L } = this, d = this.def, H = this.H = new Float32Array(nx * nz); this.ruhe = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = i * C - this.hx, z = j * C + this.z0, [u, tilt] = this.hang(x, z), [bd] = this.bachAbstand(x, z), t = u / L;
      let h = this.profil(u) + tilt;
      const frei = ss(14, 48, Math.abs(bd)) * ss(10, 45, Math.hypot(x, z)) * (1 - ss(L - 40, L - 8, u) * (1 - ss(12, 50, Math.abs(x)))), gl = ss(d.schnee, d.schnee + 0.08, t);
      const stufe = ss(-0.1, 0.22, N.fbm(x / 120 + 3, z / 105, 2)), ph = N.n(x / 90 + 40, z / 140) * 3.5;
      h += frei * stufe * mix(8, 3, gl) * d.rau * Math.sin(u / 13.5 + ph);
      h += (N.grat(x / 74, z / 88, 4) - 0.52) * mix(12, 5, gl) * d.rau * mix(0.15, 1, frei);
      h += N.fbm(x / 26 + 9, z / 26, 3) * mix(3.4, 1.8, gl) * d.rau * mix(0.2, 1, frei);
      // Gipfelkegel und seitliche Felsgrate
      const g = clamp((u - (L - 150)) / 150, 0, 1.4); h -= g * g * Math.min(70, (x / 62) ** 2 * 15);
      const ax = Math.abs(x) - (186 + 26 * N.n(z / 60, x > 0 ? 3 : 9));
      if (ax > 0) { const schl = ss(5, 34, Math.abs(bd)); h += (1 - Math.exp(-ax / 24)) * (34 + 26 * N.n(z / 85, x > 0 ? 13 : 19)) * mix(0.08, 1, schl) * (1 - g * 0.6) + Math.min(1, ax / 20) * N.grat(x / 22, z / 22, 4) * 13 * schl; }
      H[j * nx + i] = h; this.ruhe[j * nx + i] = frei;
    }
  }
  // Wassertropfen tragen Rinnen ein und lagern unten ab
  erosion(seed) {
    const { nx, nz, H } = this, r = rand(seed + 77), n = Math.round(nx * nz * 0.3);
    for (let k = 0; k < n; k++) {
      let x = r() * (nx - 3) + 1, y = r() * (nz - 3) + 1, dx = 0, dy = 0, v = 1, w = 1, s = 0;
      for (let l = 0; l < 34; l++) {
        const i = x | 0, j = y | 0, fx = x - i, fy = y - j, o = j * nx + i, a = H[o], b = H[o + 1], c = H[o + nx], e = H[o + nx + 1];
        const gx = (b - a) * (1 - fy) + (e - c) * fy, gy = (c - a) * (1 - fx) + (e - b) * fx, h = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + e * fx * fy;
        dx = dx * 0.25 - gx * 0.75; dy = dy * 0.25 - gy * 0.75; const q = Math.hypot(dx, dy); if (q < 1e-5) break; dx /= q; dy /= q; x += dx; y += dy;
        if (x < 1 || y < 1 || x >= nx - 2 || y >= nz - 2) break;
        const i2 = x | 0, j2 = y | 0, f2 = x - i2, g2 = y - j2, p = j2 * nx + i2, hn = H[p] * (1 - f2) * (1 - g2) + H[p + 1] * f2 * (1 - g2) + H[p + nx] * (1 - f2) * g2 + H[p + nx + 1] * f2 * g2, dh = hn - h;
        const cap = Math.max(-dh, 0.02) * v * w * 2.6; let m;
        if (s > cap || dh > 0) { m = dh > 0 ? Math.min(dh, s) : (s - cap) * 0.25; s -= m; } else { m = -Math.min((cap - s) * 0.22, -dh * 0.5, 0.12); s -= m; }
        H[o] += m * (1 - fx) * (1 - fy); H[o + 1] += m * fx * (1 - fy); H[o + nx] += m * (1 - fx) * fy; H[o + nx + 1] += m * fx * fy;
        v = Math.sqrt(Math.max(0.05, v * v - dh * 1.2)); if (v > 3) v = 3; w *= 0.965;
      }
    }
    // Steile Partien zerklüften
    { const T = H.slice(), N = this.N; for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = j * nx + i, t = Math.hypot(T[o + 1] - T[o - 1], T[o + nx] - T[o - nx]) / (2 * C), k = ss(0.62, 1.05, t); if (k <= 0) continue; const x = i * C - this.hx, z = j * C + this.z0; H[o] += k * (Math.sin(T[o] * 0.95 + N.fbm(x / 34, z / 34, 3) * 9) * 0.85 + Math.sin(T[o] * 2.6 + N.n(x / 13, z / 13) * 4) * 0.22 + N.fbm(x / 7 + T[o] / 9, z / 7, 2) * 1.7); } }
    const T = H.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = j * nx + i; H[o] = T[o] * 0.5 + (T[o - 1] + T[o + 1] + T[o - nx] + T[o + nx]) * 0.125; }
  }
  schneiden(r) {
    const { nx, nz, H, N, L } = this, d = this.def; this.bruecken = [];
    const NB = Math.round(2 * (this.hx + 60) / 1.5) + 1;
    for (const b of this.baeche) {
      // Wasserspiegel fällt stromab stetig, mit kleinen Stufen
      b.x0 = -this.hx - 60; b.wl = new Float32Array(NB); b.w = new Float32Array(NB); let w = 1e9;
      const at = x => this.bilin(clamp(x, -this.hx + 2, this.hx - 2), b.zc(clamp(x, -this.hx + 2, this.hx - 2)));
      for (let k = 0; k < NB; k++) { const i = b.dir > 0 ? k : NB - 1 - k, x = b.x0 + i * 1.5; w = Math.min(w - 0.012, at(x) - (b.tief ? 1.5 : 0.5)); b.wl[i] = w; b.w[i] = b.w0 * (1 + 0.32 * N.n(x / 22, b.i * 7 + 2)); }
      for (let p = 0; p < 6; p++) for (let i = 1; i < NB - 1; i++) b.wl[i] = (b.wl[i - 1] + b.wl[i] * 2 + b.wl[i + 1]) / 4;
      for (let i = 0; i < NB; i++) { const q = b.wl[i] / 0.55, f = Math.floor(q); b.wl[i] = 0.55 * (f + ss(0.62, 1, q - f)); }
      for (let i = b.dir > 0 ? 1 : NB - 2; i > 0 && i < NB - 1; i += b.dir) b.wl[i] = Math.min(b.wl[i], b.wl[i - b.dir] - 0.002);
      if (b.tief) { const n = b.i % 2 ? 2 : 1, s = r() < 0.5 ? -1 : 1; for (let k = 0; k < n; k++) { const xb = (k ? -s : s) * (70 + r() * 75), g = (b.zc(xb + 1) - b.zc(xb - 1)) / 2, l = Math.hypot(1, g); this.bruecken.push({ x: xb, z: b.zc(xb), tx: 1 / l, tz: g / l, hw: 2.5, hl: this.bw(b, xb) + 3.4, w: this.bw(b, xb), y: this.wasser(b, xb) + 1.75, b }); } }
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = i * C - this.hx, z = j * C + this.z0, o = j * nx + i, [bd, b] = this.bachAbstand(x, z); if (!b) continue; const a = Math.abs(bd), w = this.bw(b, x), wl = this.wasser(b, x), t = a - w, bw = b.tief ? 2.4 : 5;
      if (t > bw + 34) continue;
      if (t < 0) H[o] = wl - b.tiefe * (1 - (a / w) ** (b.tief ? 4 : 2)) * (1 + 0.35 * N.n(x / 4, z / 4)) - 0.02;
      else { const ufer = wl + (b.tief ? 1.7 : 0.45) * ss(0, bw, t) + t * 0.05 + 0.25 * N.n(x / 7, z / 7) * ss(1, 5, t); H[o] = mix(ufer, H[o], ss(bw + 2, bw + 32, t)); }
    }
    for (const q of this.bruecken) this.gebiet(q.x, q.z, 40, (x, z, o) => { const dx = x - q.x, dz = z - q.z, a = Math.abs(dx * q.tx + dz * q.tz), b = Math.abs(-dx * q.tz + dz * q.tx); if (b < q.w + 0.9) return; const k = (1 - ss(4, 11, a)) * (1 - ss(q.hl + 5, q.hl + 24, b)); H[o] = mix(H[o], q.y, k); });
    { const zs = []; for (let o = 0; o < nx * nz; o++) zs.push(o); this.ufern(zs); }
    // Gletscherspalten
    this.spalten = []; for (let k = 0, g = 0; k < d.spalten && g < 80; g++) { const z = L * mix(d.schnee + 0.07, 0.95, r()), x = (r() - 0.5) * 300, l = 22 + r() * 34, w = (r() - 0.5) * 0.5; if (Math.abs(this.bachAbstand(x, z)[0]) < 60 || this.spalten.some(s => Math.abs(s.z - z) < 26)) continue; this.spalten.push({ x, z, l, c: Math.cos(w), s: Math.sin(w), b: 1.9 + r() * 0.8 }); k++; }
    this.spalt = new Float32Array(nx * nz);
    for (const q of this.spalten) this.gebiet(q.x, q.z, q.l + 6, (x, z, o) => { const dx = x - q.x, dz = z - q.z, a = dx * q.c + dz * q.s, b = -dx * q.s + dz * q.c + 2.5 * N.n(a / 9, q.z), e = 1 - (a / q.l) ** 2; if (e <= 0) return; const hw = q.b * Math.sqrt(e) + 0.5, t = Math.abs(b) / hw; if (t > 1.7) return; this.spalt[o] = 1 - ss(0.9, 1.7, t); H[o] -= 6.5 * e ** 0.5 * (1 - ss(0.45, 1.15, t)); });
    // Startplatz und Gipfel
    this.start = { x: 0, z: 0 }; const hs = this.bilin(0, 0); this.gebiet(0, 0, 30, (x, z, o) => { H[o] = mix(hs + z * 0.05, H[o], ss(8, 28, Math.hypot(x, z))); });
    this.gipfel = { x: 0, z: L }; const hg = Math.max(this.bilin(0, L), this.bilin(0, L - 8)); this.gebiet(0, L, 26, (x, z, o) => { H[o] = mix(hg, H[o], ss(6, 24, Math.hypot(x, z - L))); }); this.gipfel.y = hg; this.y0 = hs; this.rise = hg - hs;
  }
  gebiet(x, z, R, f) { const { nx, nz } = this, i0 = Math.max(0, Math.ceil((x - R + this.hx) / C)), i1 = Math.min(nx - 1, Math.floor((x + R + this.hx) / C)), j0 = Math.max(0, Math.ceil((z - R - this.z0) / C)), j1 = Math.min(nz - 1, Math.floor((z + R - this.z0) / C)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(i * C - this.hx, j * C + this.z0, j * nx + i); }
  tab(A, b, x) { const q = clamp((x - b.x0) / 1.5, 0, A.length - 1.01), i = q | 0; return A[i] + (A[i + 1] - A[i]) * (q - i); }
  // Natürliches Bett: die Rinne pendelt in der Breite, daneben liegen Kiesbänke, das Ufer hat kleine Buchten.
  // Tiefe Bäche behalten ihre Rinne, sie bleiben ohne Brücke unpassierbar.
  ufern(zellen) {
    const { nx, H, N } = this; for (const o of zellen) {
      const i = o % nx, j = (o - i) / nx, x = i * C - this.hx, z = j * C + this.z0, q = this.fliessen(x, z, 4.6); if (!q || q.st < 0 || q.ende || this.bruecken.some(p => Math.hypot(x - p.x, z - p.z) < p.hl + 6)) continue;
      const { w, T, y } = q, t = Math.abs(q.d) - w, tief = T > 0.9; let h = H[o];
      if (t < 0) { if (w < 1.9) continue; const A = tief ? 0.14 : 0.36, k0 = tief ? 0.8 + 0.14 * N.n(x / 9 + 9, z / 9) : 0.62 + 0.24 * N.n(x / 13 + 9, z / 13), c = w * A * clamp(N.n(x / 21 + 3, z / 21) * 1.9, -1, 1), k = Math.abs(q.d - c) / (w * k0), bett = k < 1 ? y - Math.max(0.3, T) * 1.2 * (1 - k ** (tief ? 4 : 2)) + 0.05 * N.n(x / 2.9, z / 2.9) : y + Math.min(0.3, (k - 1) * w * k0 * 0.2) + 0.08 * N.n(x / 2.9, z / 2.9); h = T > 0.5 ? Math.max(h, bett) : bett; }
      else if (tief) h += (0.6 * N.n(x / 4.4, z / 4.4) - 0.5 * ss(0.1, 0.5, N.n(x / 11 + 5, z / 11))) * ss(0.1, 1.2, t) * (1 - ss(3, 4.5, t)); else h = mix(Math.min(h, y + 0.07 + t * 0.07 + 0.26 * N.n(x / 4.6 + 2, z / 4.6)), h, ss(1.3, 3.3, t));
      H[o] = h;
    }
  }
  // Wasserlauf an einer Stelle: Spiegel y, Weg s bachab, Abstand d zur Mitte, halbe Breite w, Bett-Tiefe T, Gefälle st, Richtung
  fliessen(x, z, rand = 4) {
    const [bd, b] = this.bachAbstand(x, z); if (!b) return null; const w = this.bw(b, x); if (Math.abs(bd) > w + rand) return null; if (!b.S) { b.S = new Float32Array(b.w.length); for (let i = 1; i < b.S.length; i++) b.S[i] = b.S[i - 1] + Math.hypot(1.5, b.zc(b.x0 + i * 1.5) - b.zc(b.x0 + i * 1.5 - 1.5)); }
    const g = b.zc(x + 0.5) - b.zc(x - 0.5), l = Math.hypot(1, g) * b.dir, st = Math.abs(this.wasser(b, x + 0.9) - this.wasser(b, x - 0.9)) / 1.8, vor = Math.abs(this.wasser(b, x + (0.9 - 2.4) * b.dir) - this.wasser(b, x - (0.9 + 2.4) * b.dir)) / 1.8;
    return { b, y: this.wasser(b, x), s: this.tab(b.S, b, x) * b.dir, d: bd * b.dir, w, T: b.tiefe, st: Math.min(1, Math.max(st, vor * 0.7) * 2 + 0.03), tx: 1 / l, tz: g / l };
  }
  // Rasterfelder, in denen Wasser stehen kann
  *wasserZellen() { const { nx, nz } = this; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = i * C - this.hx, z = j * C + this.z0, [bd, b] = this.bachAbstand(x, z); if (b && Math.abs(bd) < this.bw(b, x) + 3) yield j * nx + i; } }
  bw(b, x) { return this.tab(b.w, b, x); }
  wasser(b, x) { return this.tab(b.wl, b, x); }
  bilin(x, z, A = this.H) { const { nx, nz } = this, a = clamp((x + this.hx) / C, 0, nx - 1.001), b = clamp((z - this.z0) / C, 0, nz - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * nx + i; return (A[o] * (1 - u) + A[o + 1] * u) * (1 - v) + (A[o + nx] * (1 - u) + A[o + nx + 1] * u) * v; }
  // Geländehöhe auf genau den Dreiecken, die gezeichnet werden
  hoehe(x, z) { const { nx, nz, H } = this, a = clamp((x + this.hx) / C, 0, nx - 1.001), b = clamp((z - this.z0) / C, 0, nz - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * nx + i; return u + v <= 1 ? H[o] + (H[o + 1] - H[o]) * u + (H[o + nx] - H[o]) * v : H[o + nx + 1] + (H[o + nx] - H[o + nx + 1]) * (1 - u) + (H[o + 1] - H[o + nx + 1]) * (1 - v); }
  untergrund() {
    const { nx, nz, H, N, L } = this, d = this.def, W = this.W = new Uint8Array(nx * nz * 8), T = this.tan = new Float32Array(nx * nz), w = new Float32Array(8);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const o = j * nx + i, x = i * C - this.hx, z = j * C + this.z0, i0 = Math.max(0, i - 1), i1 = Math.min(nx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(nz - 1, j + 1);
      const tan = T[o] = Math.hypot((H[j * nx + i1] - H[j * nx + i0]) / ((i1 - i0) * C), (H[j1 * nx + i] - H[j0 * nx + i]) / ((j1 - j0) * C));
      const [bd, b] = this.bachAbstand(x, z), t = z / L + N.fbm(x / 70 + 5, z / 70, 3) * 0.13, fein = N.fbm(x / 9, z / 9, 3);
      const [wa, wb] = d.wald; let schnee = ss(d.schnee - 0.02, d.schnee + 0.05, t) * (1 - ss(0.85, 1.25, tan + fein * 0.3));
      const altschnee = ss(0.3, 0.42, N.fbm(x / 30 + 70, z / 22, 3)) * ss(d.schnee - 0.28, d.schnee - 0.05, t) * (1 - ss(0.6, 0.9, tan)); schnee = Math.max(schnee, altschnee);
      const eis = schnee * Math.max(ss(0.1, 0.17, N.fbm(x / 46 + 31, z / 62, 3) + fein * 0.05) * ss(d.schnee + 0.05, d.schnee + 0.1, t), this.spalt[o]);
      const fels = ss(0.72, 1.02, tan + fein * 0.35) * (1 - schnee * 0.75), wald = ss(wa - 0.02, wa + 0.05, t) * (1 - ss(wb - 0.05, wb + 0.03, t)) * ss(-0.16, 0.1, N.fbm(x / 58 + 11, z / 58, 3) + (d.dichte - 1) * 0.35);
      const ger = Math.max(ss(wb - 0.02, wb + 0.14, t + fein * 0.1), 0.85 * ss(0.12, 0.24, N.fbm(x / 34 + 90, z / 40, 3)) * ss(0.1, 0.4, t)), schr = ss(0.5, 0.68, tan + fein * 0.25) * (1 - ger * 0.7);
      const ks = b ? 1 - ss(this.bw(b, x) + 0.6, this.bw(b, x) + (b.tief ? 3 : 4.5), Math.abs(bd) + fein * 2) : 0;
      let rest = 1; const nimm = (k, v) => { w[k] = rest * v; rest -= w[k]; };
      nimm(6, ks * (1 - schnee * 0.6)); nimm(5, eis); nimm(4, schnee); nimm(3, fels); nimm(7, schr); nimm(2, ger); nimm(1, wald); w[0] = rest;
      for (let k = 0; k < 8; k++) W[o * 8 + k] = Math.round(w[k] * 255);
    }
  }
  // Mischung der Untergründe an einer Stelle: Haftung und stärkste Lage
  boden(x, z) { const { nx, nz, W } = this, GR = this.griff || GRIP, i = clamp(Math.round((x + this.hx) / C), 0, nx - 1), j = clamp(Math.round((z - this.z0) / C), 0, nz - 1), o = (j * nx + i) * 8; let g = 0, s = 0, b = 0; for (let k = 0; k < 8; k++) { g += W[o + k] * GR[k]; s += W[o + k]; if (W[o + k] > W[o + b]) b = k; } return { grip: g / (s || 1), lage: b }; }
  frei(x, z, m = 0) { const [bd, b] = this.bachAbstand(x, z); if (b && Math.abs(bd) < this.bw(b, x) + 1.5 + m) return false; for (const q of this.bruecken) if (Math.hypot(x - q.x, z - q.z) < q.hl + 11) return false; if (this.steineDa) for (const q of this.schanzen) { const a = (x - q.x) * q.tx + (z - q.z) * q.tz, l = (x - q.x) * q.nx + (z - q.z) * q.nz; if (Math.abs(a) < 7 + m && l > q.K - 58 - m && l < q.F + 34 + m) return false; } return Math.hypot(x, z) > 17 + m && Math.hypot(x, z - this.L) > 14 + m; }
  hindernisse(r) {
    const { N, L, W, nx, felsen } = this, d = this.def; this.baeume = []; this.steine = []; this.bk = new Map(); this.sk = new Map();
    const nah = (x, z, R) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of this.bk.get(key(x + i * 8, z + j * 8)) || []) if (Math.hypot(t.x - x, t.z - z) < R) return true; return false; };
    const wo = (x, z) => (clamp(Math.round((z - this.z0) / C), 0, this.nz - 1) * nx + clamp(Math.round((x + this.hx) / C), 0, nx - 1));
    const [wa, wb] = d.wald, ziel = Math.round(2 * this.hx * L * (wb - wa) / 40 * d.dichte);
    for (let i = 0; i < ziel * 9 && this.baeume.length < Math.min(ziel, 5200); i++) {
      const x = (r() - 0.5) * 2 * (this.hx - 4), z = r() * L * (wb + 0.1) - 60, o = wo(x, z), t = z / L + N.fbm(x / 70 + 5, z / 70, 3) * 0.13, wald = W[o * 8 + 1] / 255;
      if (this.spurN?.has(key2(x, z)) || this.tan[o] > 0.95 || r() > 0.03 + wald * 1.1 + (W[o * 8] / 255) * 0.05 || W[o * 8 + 2] > 200 || !this.frei(x, z, 1)) continue;
      const rand1 = 1 - ss(wb - 0.14, wb + 0.08, t), s = mix(0.3, 1, rand1) * (0.62 + r() * 0.62); if (nah(x, z, 2.6 + s * 2.2)) continue;
      const q = { x, z, y: this.hoehe(x, z) - 0.15, s, art: wald > 0.5 ? Math.floor(r() * 2.5) : Math.floor(r() * 1.9), a: r() * 6.283, r: 0.04 + 0.15 * s, h: 14 * s, f: r() }; this.baeume.push(q); const k = key(x, z); this.bk.has(k) ? this.bk.get(k).push(q) : this.bk.set(k, [q]);
    }
    const F = felsen, idx = n => F.map((f, i) => f.tex === n ? i : -1).filter(i => i >= 0), art = { moos: idx('moos'), grau: idx('grau'), block: idx('block'), stamm: idx('stamm'), stumpf: idx('stumpf') };
    const setz = (x, z, tex, s) => { const l = art[tex], k = l[Math.floor(r() * l.length)], f = F[k], a = r() * 6.283, R = Math.max(f.hx, f.hz) * s; if (nah(x, z, R + 0.7) || (f.H * s > 0.42 && this.anSpur(x, z, R))) return; for (const [, li] of [[0, this.sk.get(key(x, z)) || []]]) for (const q of li) if (Math.hypot(q.x - x, q.z - z) < (q.R + R) * 0.8) return;
      let y = 1e9; for (let q = 0; q < 6; q++) y = Math.min(y, this.hoehe(x + Math.cos(q) * R * 0.7, z + Math.sin(q) * R * 0.7)); y = Math.max(y, this.hoehe(x, z) - f.H * s * 0.45) - f.H * s * (tex === 'stamm' || tex === 'stumpf' ? 0.08 : 0.14);
      const st = { x, z, y, s, k, c: Math.cos(a), si: Math.sin(a), a, R, H: f.H * s, tex }; this.steine.push(st); const n = Math.ceil(R / 8); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const kk = key(x + i * 8, z + j * 8); this.sk.has(kk) ? this.sk.get(kk).push(st) : this.sk.set(kk, [st]); } };
    const n = Math.round(2 * this.hx * L / 75);
    for (let i = 0; i < n * 3 && this.steine.length < 5600; i++) {
      const x = (r() - 0.5) * 2 * (this.hx - 6), z = r() * (L + 60) - 30, o = wo(x, z) * 8, w = W[o + 1] / 255, g = W[o + 2] / 255, f = W[o + 3] / 255, sn = (W[o + 4] + W[o + 5]) / 255;
      if (r() > 0.05 + w * 0.16 + g * 0.62 + f * 0.4 - sn * 0.03 || !this.frei(x, z, 1)) continue;
      const q = r(), big = q > 0.965 ? 1.7 + r() * 1.5 : q > 0.8 ? 0.8 + r() * 0.8 : 0.2 + r() * 0.5;
      if (w > 0.5 && r() < 0.16) setz(x, z, r() < 0.5 ? 'stamm' : 'stumpf', 0.8 + r() * 0.5); else setz(x, z, big > 1.5 && r() < 0.4 ? 'block' : w > 0.4 || (z / L < d.wald[1] && r() < 0.6) ? 'moos' : 'grau', big);
    }
    // Steine im und am Bach
    for (const b of this.baeche) for (let i = 0; i < 420; i++) { const x = (r() - 0.5) * 2 * (this.hx - 5), w = this.bw(b, x), off = (r() - 0.5) * 2 * (w + 2.5), z = b.zc(x) + off; if (this.bruecken.some(q => Math.hypot(x - q.x, z - q.z) < q.hl + 3)) continue; setz(x, z, r() < 0.5 ? 'grau' : 'moos', b.tief && Math.abs(off) < w ? 0.9 + r() * 1.4 : 0.22 + r() ** 2 * 0.65); }
  }
  anSpur(x, z, R) { if (!this.spurN) return false; for (let k = 0; k < 8; k++) if (this.spurN.has(key2(x + Math.cos(k * 0.785) * R, z + Math.sin(k * 0.785) * R))) return true; return this.spurN.has(key2(x, z)); }
  // Oberkante eines Felsens an einer Stelle, sonst -1e9
  steinHoehe(q, x, z) { const f = this.felsen[q.k], dx = x - q.x, dz = z - q.z, lx = (dx * q.c - dz * q.si) / q.s, lz = (dx * q.si + dz * q.c) / q.s, G = f.G, a = (lx / f.hx * 0.5 + 0.5) * (G - 1), b = (lz / f.hz * 0.5 + 0.5) * (G - 1); if (a < 0 || b < 0 || a > G - 1.001 || b > G - 1.001) return -1e9;
    const i = a | 0, j = b | 0, u = a - i, v = b - j, t = f.top, o = j * G + i, p = t[o], s = t[o + 1], n = t[o + G], m = t[o + G + 1]; if (p < 0 || s < 0 || n < 0 || m < 0) { const e = Math.max(p, s, n, m); if (e < 0 || t[(b + 0.5 | 0) * G + (a + 0.5 | 0)] < 0) return -1e9; return q.y + t[(b + 0.5 | 0) * G + (a + 0.5 | 0)] * q.s; }
    return q.y + ((p * (1 - u) + s * u) * (1 - v) + (n * (1 - u) + m * u) * v) * q.s; }
  steineBei(x, z) { return this.sk.get(key(x, z)) || LEER; }
  baeumeBei(x, z, out) { out.length = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.bk.get(key(x + i * 8, z + j * 8)); if (l) out.push(...l); } return out; }
  brueckeBei(x, z, m = 0) { for (const q of this.bruecken) { const dx = x - q.x, dz = z - q.z, a = dx * q.tx + dz * q.tz, b = -dx * q.tz + dz * q.tx; if (Math.abs(a) < q.hw + m && Math.abs(b) < q.hl + m) return { q, a, b }; } return null; }
  // Befahrbare Oberfläche: Gelände, Felsen, Brücken. ymax: höher liegende Teile zählen nicht
  flaeche(x, z, ymax = 1e9) { let h = this.hoehe(x, z); for (const q of this.steineBei(x, z)) { if (q.y > ymax || Math.abs(q.x - x) > q.R || Math.abs(q.z - z) > q.R) continue; const t = this.steinHoehe(q, x, z); if (t > h && t < ymax) h = t; } const b = this.brueckeBei(x, z); if (b) { const y = b.q.y + (!b.q.stein && Math.abs(b.a) > b.q.hw - 0.24 ? 0.26 : 0.04); if (b.q.y < ymax && y > h) h = y; } return h; }
  // Wassertiefe und Strömung
  tiefe(x, z) { const [bd, b] = this.bachAbstand(x, z); if (!b || Math.abs(bd) > this.bw(b, x) + 2.4) return null; const y = this.wasser(b, x); return { y, d: y - this.hoehe(x, z), b }; }
  // Baumschatten: Ellipse in Schattenrichtung
  baumSchatten() {
    const S = this.schatten, sx = this.sun[0], sz = this.sun[2], l = Math.hypot(sx, sz), ty = this.sun[1] / l, dx = sx / l, dz = sz / l;
    for (const t of this.baeume) { const l0 = t.h * 0.3 / ty, l1 = Math.min(60, t.h * 1.25 / ty), m = (l0 + l1) / 2, ha = (l1 - l0) / 2 + 1.5, hb = 2.3 * t.s + 0.4, cx = t.x - dx * m, cz = t.z - dz * m; this.gebiet(cx, cz, ha, (x, z, o) => { const a = ((x - cx) * dx + (z - cz) * dz) / ha, b = (-(x - cx) * dz + (z - cz) * dx) / hb, e = 1 - a * a - b * b; if (e > 0) S[o] = 1 - (1 - S[o]) * (1 - Math.min(0.72, e * 1.3)); }); }
  }
  licht() {
    const { nx, nz, H, sun } = this, sx = sun[0], sz = sun[2], l = Math.hypot(sx, sz), ty = sun[1] / l, dx = sx / l, dz = sz / l, V = this.sonne = new Float32Array(nx * nz), S = this.schatten = new Float32Array(nx * nz);
    const n2 = Math.ceil(nx / 2), m2 = Math.ceil(nz / 2), v2 = new Float32Array(n2 * m2);
    for (let j = 0; j < m2; j++) for (let i = 0; i < n2; i++) { const x = i * 2 * C - this.hx, z = j * 2 * C + this.z0, h = H[Math.min(nz - 1, j * 2) * nx + Math.min(nx - 1, i * 2)] + 0.8; let v = 1; for (let t = 5; t < 260; t *= 1.22) { const px = x + dx * t, pz = z + dz * t; if (px < -this.hx || px > this.hx || pz < this.z0 || pz > this.Z1) break; const e = (h + ty * t - this.bilin(px, pz)) / (t * 0.05 + 0.6); if (e < v) { v = e; if (v < -1) break; } } v2[j * n2 + i] = ss(-0.6, 1, v); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = Math.min(i / 2, n2 - 1.001), b = Math.min(j / 2, m2 - 1.001), p = a | 0, q = b | 0, u = a - p, v = b - q, o = q * n2 + p; V[j * nx + i] = (v2[o] * (1 - u) + v2[o + 1] * u) * (1 - v) + (v2[o + n2] * (1 - u) + v2[o + n2 + 1] * u) * v; }
    this.baumSchatten();
    // Umgebungsverschattung aus der Krümmung
    const bl = (A, R) => { const T = new Float32Array(A.length), O = new Float32Array(A.length); for (let j = 0; j < nz; j++) { let s = 0; for (let i = -R; i <= R; i++) s += A[j * nx + clamp(i, 0, nx - 1)]; for (let i = 0; i < nx; i++) { T[j * nx + i] = s / (2 * R + 1); s += A[j * nx + Math.min(nx - 1, i + R + 1)] - A[j * nx + Math.max(0, i - R)]; } } for (let i = 0; i < nx; i++) { let s = 0; for (let j = -R; j <= R; j++) s += T[clamp(j, 0, nz - 1) * nx + i]; for (let j = 0; j < nz; j++) { O[j * nx + i] = s / (2 * R + 1); s += T[Math.min(nz - 1, j + R + 1) * nx + i] - T[Math.max(0, j - R) * nx + i]; } } return O; };
    const a = bl(H, 3), b = bl(H, 12), dicht = new Float32Array(nx * nz); for (const t of this.baeume) this.gebiet(t.x, t.z, 3.2, (x, z, o) => { dicht[o] += Math.max(0, 1 - Math.hypot(x - t.x, z - t.z) / 3.2) * t.s; }); const e = bl(dicht, 3), A = this.ao = new Float32Array(nx * nz);
    for (let o = 0; o < nx * nz; o++) A[o] = clamp(1 - Math.max(0, a[o] - H[o]) * 0.5 - Math.max(0, b[o] - H[o]) * 0.07, 0.35, 1) * (1 - Math.min(0.5, e[o] * 0.8));
  }
  // Anteil direkter Sonne, 0 bis 1 (Hangschatten und Baumschatten): Energiequelle für den PV-Prototyp
  sonneBei(x, z) { return this.bilin(x, z, this.sonne) * (1 - this.bilin(x, z, this.schatten) * 0.95); }

  // Mindestens eine Linie zum Gipfel bleibt fahrbar: beste Spur suchen und nur dort zu steile Stellen abflachen
  ebnen() {
    this.baeume = []; this.steine = []; this.bk = new Map(); this.sk = new Map(); const W = this.spur = this.suche(0, 0, true); if (!W) return; const n = W.length, h = W.map(p => this.hoehe(p[0], p[1])), l = W.map((p, i) => i ? Math.hypot(p[0] - W[i - 1][0], p[1] - W[i - 1][1]) : 0);
    const fest = W.map(p => { const t = this.tiefe(p[0], p[1]), b = this.brueckeBei(p[0], p[1], 4); if (b) h[W.indexOf(p)] = b.q.y; return !!(b || (t && t.d > -0.4)); }), lim = W.map(p => Math.min(0.46, this.boden(p[0], p[1]).grip * 0.78 - 0.13)); fest[0] = fest[n - 1] = true;
    for (let k = 0; k < 400; k++) { let m = 0; for (let i = 1; i < n; i++) { const g = Math.max(0.28, Math.min(lim[i], lim[i - 1])) * l[i], d = h[i] - h[i - 1], e = Math.abs(d) - g; if (e <= 0.01) continue; m = Math.max(m, e); const q = e * Math.sign(d); if (fest[i] && fest[i - 1]) continue; if (fest[i]) h[i - 1] += q; else if (fest[i - 1]) h[i] -= q; else { h[i - 1] += q / 2; h[i] -= q / 2; } } if (m < 0.03) break; }
    const G = new Float32Array(this.H.length), S = new Float32Array(this.H.length); for (let i = 1; i < n; i++) for (let k = 0; k < 2; k++) { const t = k / 2, x = mix(W[i - 1][0], W[i][0], t), z = mix(W[i - 1][1], W[i][1], t), y = mix(h[i - 1], h[i], t); if (this.brueckeBei(x, z, 3)) continue; this.gebiet(x, z, 13, (a, b, o) => { const d = Math.hypot(a - x, b - z), w = Math.exp(-d * d / 7) + 1e-6; G[o] += w; S[o] += w * y; const e = 1 - ss(3, 13, d); if (e > this.ruhe[o] - 10) this.ruhe[o] = e + 10; }); }
    for (let o = 0; o < G.length; o++) if (G[o] > 0) { const e = this.ruhe[o] - 10; if (e > 0) { const x = (o % this.nx) * C - this.hx, z = Math.floor(o / this.nx) * C + this.z0, t = this.tiefe(x, z); if (t && t.d > -0.3) continue; if (this.brueckeBei(x, z, 2)) continue; this.H[o] = mix(this.H[o], S[o] / G[o] + 0.22 * this.N.n(x / 5, z / 5), e); } }
    this.spurN = new Set(); for (const [x, z] of W) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (Math.hypot(i, j) < 2.6) this.spurN.add(key2(x + i * 1.5, z + j * 1.5)); this.untergrund();
  }
  // Lage und Größe des Fahrrasters (3 m)
  rahmen() { return { x0: -225, z0: -9, w: 151, h: Math.floor((this.L + 20) / 3) + 1 }; }
  // Darf hier gefahren werden, oder endet die Karte?
  draussen(x, z) { return Math.abs(x) > 262 || z < -68 || z > this.L + 78; }
  // Fahrraster für Wegsuche und Navi: Höhe, Grip, Brücken und gesperrte Zellen (Bäume, Felsen, tiefes Wasser)
  raster() {
    const R = 3, { x0, z0, w, h } = this.rahmen(), X = i => i * R + x0, Z = j => j * R + z0, n = w * h, zu = new Uint8Array(n), Y = new Float32Array(n), mu = new Float32Array(n), bk = new Uint8Array(n), tw = new Uint8Array(n);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i, x = X(i), z = Z(j), br = this.brueckeBei(x, z, 0.6), t = this.tiefe(x, z); Y[o] = br ? br.q.y : this.hoehe(x, z); mu[o] = this.boden(x, z).grip; if (br) { if (Math.abs(br.a) > 2) zu[o] = 1; else bk[o] = 1; mu[o] = 0.9; } else { if (t && (t.d > 0.55 || t.b.lava && t.d > -0.15)) zu[o] = tw[o] = 1; for (const q of this.bruecken) if (Math.abs((x - q.x) * q.tx + (z - q.z) * q.tz) < q.hw + 2 && Math.abs(-(x - q.x) * q.tz + (z - q.z) * q.tx) < q.w + 2) zu[o] = 1; } }
    const sperr = (x, z, r) => { for (let j = Math.max(0, Math.ceil((z - r - z0) / R)); j <= Math.min(h - 1, (z + r - z0) / R); j++) for (let i = Math.max(0, Math.ceil((x - r - x0) / R)); i <= Math.min(w - 1, (x + r - x0) / R); i++) if (Math.hypot(X(i) - x, Z(j) - z) < r) zu[j * w + i] = 1; };
    for (const t of this.baeume) sperr(t.x, t.z, 1.75); for (const s of this.steine) if (s.H * 0.86 > 0.42) sperr(s.x, s.z, s.R * 0.9 + 1.35);
    this.leben?.sperren(sperr);
    return { R, x0, z0, w, h, X, Z, n, zu, Y, mu, bk, tw };
  }
  // Wegsuche auf 3-m-Raster vom Start zum Gipfel. Sichert, dass jeder Berg schaffbar ist.
  suche(vonX = 0, vonZ = 0, weich = false, zx = 0, zz = this.L, ra = this.raster()) {
    const { R, x0, z0, w, h, X, Z, n, zu, Y, mu, bk } = ra;
    const G = new Float32Array(n).fill(1e9), von = new Int32Array(n).fill(-1), heap = [], hk = [], push = (o, k) => { let i = heap.length; heap.push(o); hk.push(k); while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = o; hk[i] = k; }, pop = () => { const r = heap[0], o = heap.pop(), k = hk.pop(), m = heap.length; if (m) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= m) break; if (c + 1 < m && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; heap[i] = heap[c]; hk[i] = hk[c]; i = c; } heap[i] = o; hk[i] = k; } return r; };
    const ci = x => clamp(Math.round((x - x0) / R), 0, w - 1), cj = z => clamp(Math.round((z - z0) / R), 0, h - 1), st = cj(vonZ) * w + ci(vonX), ziel = cj(zz) * w + ci(zx); G[st] = 0; push(st, 0); const fertig = new Uint8Array(n);
    while (heap.length) { const o = pop(); if (o === ziel) break; if (fertig[o]) continue; fertig[o] = 1; const i = o % w, j = (o - i) / w; if (i < 1 || j < 1 || i > w - 2 || j > h - 2) continue; const gx = bk[o] ? 0 : (Y[o + 1] - Y[o - 1]) / (2 * R), gz = bk[o] ? 0 : (Y[o + w] - Y[o - w]) / (2 * R);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const p = o + a + b * w; if (zu[p] || fertig[p]) continue; if (a && b && !bk[o] && !bk[p] && (zu[o + a] || zu[o + b * w])) continue; const l = R * Math.hypot(a, b), s = (Y[p] - Y[o]) / l, q = Math.abs(gx * b - gz * a) / Math.hypot(a, b), m = Math.min(mu[o], mu[p]), sm = Math.min(0.62, m * 0.78 - 0.02), qm = Math.min(0.42, m * 0.7); let st = 0; if (weich) st = Math.max(0, s - sm + 0.12) * 25 + Math.max(0, -s - 0.4) * 25 + Math.max(0, q - qm + 0.1) * 12; else if (s > sm || s < -0.7 || q > qm) continue; const c = G[o] + l * (1 + st + 3 * Math.max(0, s) ** 2 * 3 + q * 2.5 + (m < 0.4 ? 3 : 0) + (0.9 - Math.min(0.9, m))); if (c < G[p]) { G[p] = c; von[p] = o; push(p, c + Math.hypot(X(p % w) - zx, Z((p / w) | 0) - zz)); } } }
    if (von[ziel] < 0) return null; const W = []; for (let o = ziel; o >= 0; o = von[o]) W.push([X(o % w), Z((o / w) | 0)]); W.reverse(); this.wegRoh = W.length;
    // glätten
    for (let k = 0; k < 2; k++) for (let i = 1; i < W.length - 1; i++) W[i] = [(W[i - 1][0] + 2 * W[i][0] + W[i + 1][0]) / 4, (W[i - 1][1] + 2 * W[i][1] + W[i + 1][1]) / 4];
    // Brücken mittig anfahren
    for (const p of W) { const b = this.brueckeBei(p[0], p[1], 9); if (b && Math.abs(b.a) < 9 && Math.abs(b.b) < b.q.hl + 7) { const k = 1 - ss(b.q.hl, b.q.hl + 9, Math.abs(b.b)); p[0] -= b.a * b.q.tx * k; p[1] -= b.a * b.q.tz * k; } } return W;
  }
  stationen() { this.lader = []; for (const t of this.L > 1000 ? [0.36, 0.68] : [0.52]) { let best = null, b = 1e9; for (const [x, z] of this.weg) { if (!this.frei(x, z, 6)) continue; const o = clamp(Math.round((z - this.z0) / C), 0, this.nz - 1) * this.nx + clamp(Math.round((x + this.hx) / C), 0, this.nx - 1), k = Math.abs(z / this.L - t) * 6 + this.tan[o] * 2; if (k < b) { b = k; best = [x, z]; } } if (best) this.lader.push({ x: best[0], z: best[1], y: this.hoehe(...best) }); } }
  // Fernlandschaft um das Raster herum, mit den Tälern der Bäche
  fern(x, z) { const h = this.fernRoh(x, z); return this.taeler ? talHoehe(this, x, z, h) : h; }
  fernRoh(x, z) {
    const N = this.N, L = this.L, ax = Math.max(0, Math.abs(x) - 215), zz = clamp(z, -80, L), mass = this.profil(zz) + 38 * ss(0, 40, ax) * (z > 0 ? 1 : 0), dz = z < 0 ? -z : Math.max(0, z - L), e = Math.exp(-((ax / 330) ** 1.5) - (z > L ? (dz / 420) ** 1.3 : 0));
    const R = Math.hypot(ax, z < 0 ? dz : dz * 0.9), gr = N.grat(x / 1700 + 5, z / 1700 + 2, R > 2500 ? 4 : 6), sockel = -26 - 40 * ss(0, 500, dz) * (z < 0 ? 1 : 0);
    const kette = ss(420, 1900, R) * (gr * 1.05 + N.fbm(x / 2900 + 1, z / 2900, 3) * 0.9 - 0.26) * (z < -100 && Math.abs(x) < 900 ? mix(0.35, 1, ss(200, 900, Math.abs(x))) : 1) * 900;
    return mix(sockel, mass, z < 0 ? Math.exp(-dz / 160) * e : e) + kette + (gr - 0.5) * 70 * ss(20, 260, R) + N.fbm(x / 120, z / 120, 4) * 26 * ss(10, 120, R);
  }
}
Berg.prototype.hx = HX; Berg.prototype.z0 = Z0;
export const key2 = (x, z) => Math.round(x / 1.5) * 8192 + Math.round(z / 1.5), LEER = [], key = (x, z) => (Math.floor(x / 8) + 200) * 4096 + Math.floor(z / 8) + 64;
