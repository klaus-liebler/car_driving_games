// Bergregion: ein großes, zusammenhängendes Gelände. Es ist vorab ausgearbeitet (werkzeuge/region/) und wird hier nur entpackt.
// Gleiche Schnittstelle wie Berg, dazu Bäche als freie Linien, ein See und eine Liste von Zielen. Ohne Grafik, läuft auch in Node.
import { Leben } from './leben.js';
import { schanzenBauen, schanzenPlanen } from './schanzen.js';
import { Berg, C, clamp, key, mix, rand, rauschen, ss } from './berg.js';
export const RW = 1393, RHX = 1044, RS = 2088;          // Rasterpunkte je Seite, halbe Breite, Tiefe
export const REGION = { id: 'region', name: 'Silberkamm', info: 'Offene Bergregion, zwei mal zwei Kilometer, ohne Zeitdruck. Fünf Gipfel, ein Bergsee und ein Gletscher. Fahr, wohin du willst.', zahl: { gip: 5, aus: 7, fund: 4 }, schnee: 0.7, wald: [0.05, 0.58], dichte: 1, rau: 0.8, himmel: 'klar', sonne: [118, 29], basis: 910 };
const Z8 = 8, bz = (x, z) => Math.floor((x + RHX) / Z8) + 300 * Math.floor(z / Z8);
export class Region extends Berg {
  // Datei auspacken. fort: Rückmeldung 0 bis 1, dazwischen bekommt der Browser Luft zum Zeichnen
  static async lade(J, felsen, fort = async () => { }) { const b = new this(J, felsen); await b.auspacken(J, fort); return b; }
  bau() { this.weg = []; }
  async auspacken(J, fort) {
    this.grund(); const n = RW, nn = n * n, roh = async t => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }, felder = async (t, m, w) => { const u = await roh(t), a = []; for (let k = 0; k < w; k++) { const f = new Uint16Array(m), o = k * m; for (let i = 0; i < m; i++) f[i] = u[o + i] | u[m * w + o + i] << 8; a.push(f); } return a; };
    { const u = await roh(J.h), q = new Int32Array(nn), H = this.H = new Float32Array(nn); for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) { const v = u[o] | u[nn + o] << 8, p = i && j ? q[o - 1] + q[o - n] - q[o - n - 1] : i ? q[o - 1] : j ? q[o - n] : 0; q[o] = p + (v & 1 ? -(v + 1) / 2 : v / 2); H[o] = q[o] / 50; } }
    // Furt am Seeabfluss: das Loch neben der schmalen Uferspur auffüllen, damit dort niemand absäuft
    if (this.def.id === 'region') for (let j = Math.floor(1222 / C); j <= 1242 / C; j++) for (let i = Math.floor((RHX - 646) / C); i <= (RHX - 630) / C; i++) { const x = i * C - RHX, z = j * C, o = j * n + i, k = (1 - ss(-636.5, -632, x)) * (1 - ss(6, 9, Math.abs(z - 1232))); this.H[o] = Math.max(this.H[o], mix(this.H[o], 149.38, k)); } await fort(0.25);
    // Untergrund, Sonne und Umgebungsschatten liegen auf dem halben Raster
    const m = (n + 1) / 2, mm = m * m, halb = (u, o0, k) => { const f = new Float32Array(mm); for (let j = 0, o = 0; j < m; j++) { let v = 0; for (let i = 0; i < m; i++, o++) { v = (v + u[o0 + o]) & 255; f[o] = v * k; } } return f; }, breit = (f, ziel, s, o0) => { for (let j = 0; j < n; j++) { const a = (j >> 1) * m, b = j & 1 ? a + m : a; for (let i = 0, o = j * n; i < n; i++, o++) { const p = i >> 1, q = i & 1 ? p + 1 : p; ziel[o * s + o0] = (f[a + p] + f[a + q] + f[b + p] + f[b + q]) * 0.25; } } };
    { const u = await roh(J.w); this.W = new Uint8Array(nn * 8); for (let k = 0; k < 8; k++) { breit(halb(u, k * mm, 17), this.W, 8, k); if (k & 1) await fort(0.3 + k * 0.04); } }
    this.sonne = new Float32Array(nn); breit(halb(await roh(J.s), 0, 1 / 63), this.sonne, 1, 0); this.ao = new Float32Array(nn); breit(halb(await roh(J.a), 0, 1 / 63), this.ao, 1, 0); await fort(0.65);
    this.rise = J.rise; this.start = J.start; this.gip = J.gip; this.gipfel = J.gip[4]; this.aus = J.aus; this.lader = J.lader; this.fund = this.def.id === 'region' ? [...J.fund, { x: -178, z: 1740, y: 237, a: 'murmel' }] : J.fund; this.bruecken = J.bruecken; this.see = J.see; this.seen = [...(J.see ? [J.see] : []), ...(J.glut || []).map(q => ({ ...q, lava: true }))]; const kalt = J.baeche.length - (J.lava || 0); this.spalten = []; this.stufe0 = this.rise;
    { const l = J.baeche.reduce((a, b) => a + b, 0), F = await felder(J.b, l, 5); let o = 0; this.baeche = J.baeche.map((k, nr) => { const P = new Float32Array(k * 5); for (let i = 0; i < k; i++, o++) { P[i * 5] = F[0][o] / 28 - 1100; P[i * 5 + 1] = F[1][o] / 25 - 300; P[i * 5 + 2] = (F[2][o] - 2000) / 120; P[i * 5 + 3] = F[3][o] / 1000; P[i * 5 + 4] = F[4][o] / 1000; } return { k: nr, n: k, P, tief: J.lava ? nr >= kalt : nr === 0, lava: nr >= kalt }; }); this.ordne(); const alt = this.H.slice(); this.ufern(this.wasserZellen()); this.hub = alt; }
    this.baeume = []; this.bk = new Map(); this.steine = []; this.sk = new Map();
    { const F = await felder(J.t, J.nt, 6); for (let i = 0; i < J.nt; i++) { const x = F[0][i] / 30 - RHX, z = F[1][i] / 30, s = F[2][i] / 1000, q = { x, z, y: this.hoehe(x, z) - 0.15, s, a: F[3][i] / 10000, f: F[4][i] / 65535, art: F[5][i], r: 0.04 + 0.15 * s, h: 14 * s }; const fa = this.farn?.[q.art]; if (fa) { q.h = fa[0] * s; q.r = fa[1] * s; } const k = key(x, z), l = this.bk.get(k); this.baeume.push(q); l ? l.push(q) : this.bk.set(k, [q]); } } await fort(0.75);
    { const F = await felder(J.st, J.ns, 6); for (let i = 0; i < J.ns; i++) this.stein({ x: F[0][i] / 30 - RHX, z: F[1][i] / 30, y: (F[2][i] - 2000) / 100 + this.gehoben(F[0][i] / 30 - RHX, F[1][i] / 30), s: F[3][i] / 1000, a: F[4][i] / 10000, k: F[5][i] }); } this.hub = null; this.quellen(); await fort(0.85);
    // Hütten, Zäune, Tiere und Wanderer: Plan liegt fertig in assets/region_leben.json (werkzeuge/region/leben.mjs)
    if (J.leben) { this.roden(J.leben.rode); this.leben = new Leben(this, J.leben.plan); }
    this.schanzen = []; if (!this.strasse) this.roden(schanzenBauen(this, schanzenPlanen(this, 3, 160)));
    this.schatten = new Float32Array(nn); this.baumSchatten();
  }
  grund() { // was Bau und Spiel gemeinsam brauchen
    const d = this.def = REGION; this.region = true; this.nx = this.nz = RW; this.hx = RHX; this.z0 = 0; this.Z1 = RS; this.L = RS; this.N = rauschen(77); const a = d.sonne[0] * Math.PI / 180, e = d.sonne[1] * Math.PI / 180; this.sun = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
  }
  stein(q) { const f = this.felsen[q.k], s = q.s, R = Math.max(f.hx, f.hz) * s; Object.assign(q, { c: Math.cos(q.a), si: Math.sin(q.a), R, H: f.H * s, tex: f.tex }); this.steine.push(q); const n = Math.ceil(R / 8); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const k = key(q.x + i * 8, q.z + j * 8), l = this.sk.get(k); l ? l.push(q) : this.sk.set(k, [q]); } }
  // Bäche entspringen zwischen Felsblöcken statt mitten in der Wiese
  quellen() {
    const r = rand(4711), F = this.felsen, art = F.map((f, i) => f.tex === 'moos' || f.tex === 'grau' ? i : -1).filter(i => i >= 0);
    for (const b of this.baeche) { if (b.lava || this.seeBei(b.P[0], b.P[1], 8)) continue; const P = b.P, w = P[3], l = Math.hypot(P[15] - P[0], P[16] - P[1]) || 1, rx = (P[0] - P[15]) / l, rz = (P[1] - P[16]) / l; for (let n = 0; n < 11; n++) { const e = (n / 10 - 0.5) * 3.7, c = Math.cos(e), s = Math.sin(e), R = w * (1.0 + 0.3 * r()) + (n % 2 ? 0.9 : 0.1), x = P[0] + (rx * c - rz * s) * R, z = P[1] + (rx * s + rz * c) * R, k = art[Math.floor(r() * art.length)], f = F[k], g = (0.75 + 0.75 * r()) * (0.7 + w * 0.22) * (n % 2 ? 1.1 : 0.8) / Math.max(f.hx, f.hz); this.stein({ x, z, y: Math.max(this.hoehe(x, z), P[2] - 0.7) - f.H * g * 0.3, s: g, a: r() * 6.283, k }); } }
  }
  // Bachpunkte in 8-m-Felder einsortieren. Bach: P = [x, z, Wasserstand, halbe Breite, Tiefe] je 1,5 m, bachab
  ordne() { this.bz = new Map(); for (const b of this.baeche) for (let i = 0; i < b.n - 1; i++) { const k = bz(b.P[i * 5], b.P[i * 5 + 1]); this.bz.has(k) ? this.bz.get(k).push(b, i) : this.bz.set(k, [b, i]); } }
  // Nächster Bach: {d: Abstand mit Seite, b, i: Stelle}
  bach(x, z, R = 1) {
    let m = 1e9, B = null, I = 0, S = 1; const i0 = Math.floor((x + RHX) / Z8), j0 = Math.floor(z / Z8);
    for (let j = j0 - R; j <= j0 + R; j++) for (let i = i0 - R; i <= i0 + R; i++) { const L = this.bz.get(i + 300 * j); if (!L) continue; for (let k = 0; k < L.length; k += 2) { const b = L[k], o = L[k + 1] * 5, P = b.P, ax = P[o], az = P[o + 1], dx = P[o + 5] - ax, dz = P[o + 6] - az, l = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / l, 0, 1), ex = x - ax - dx * t, ez = z - az - dz * t, q = ex * ex + ez * ez; if (q < m) { m = q; B = b; I = L[k + 1] + t; S = dx * ez - dz * ex > 0 ? 1 : -1; } } }
    return B && { d: Math.sqrt(m) * S, b: B, i: I };
  }
  wert(b, i, k) { const j = Math.min(b.n - 2, i | 0), t = i - j; return b.P[j * 5 + k] * (1 - t) + b.P[j * 5 + 5 + k] * t; }
  bachAbstand(x, z) { const q = this.bach(x, z, 5); return q ? [q.d, q.b] : [1e9, null]; }
  // Erster See (Wasser oder Lava), dessen Ufer höchstens m Meter entfernt ist
  seeBei(x, z, m) { for (const s of this.seen) if (this.imSee(x, z, s) < m) return s; return null; }
  imSee(x, z, s = this.see) { if (!s) return 1e9; const dx = x - s.x, dz = z - s.z, r = Math.hypot(dx, dz); if (r > s.r * 1.7) return 1e9; const w = Math.atan2(dx, dz); return r - s.r * (1 + 0.16 * Math.sin(2 * w + 0.6) + 0.09 * Math.sin(3 * w + 2) + 0.05 * Math.sin(5 * w + 1)); }
  tiefe(x, z) {
    const s = this.seeBei(x, z, 3); if (s) { const d = s.y - this.hoehe(x, z); if (d > -0.4) return { y: s.y, d, b: s, fx: 0, fz: 0 }; }
    const q = this.bach(x, z); if (!q || Math.abs(q.d) > this.wert(q.b, q.i, 3) + 2.4) return null; const P = q.b.P, o = Math.min(q.b.n - 2, q.i | 0) * 5, dx = P[o + 5] - P[o], dz = P[o + 6] - P[o + 1], l = Math.hypot(dx, dz) || 1, y = this.wert(q.b, q.i, 2); return { y, d: y - this.hoehe(x, z), b: q.b, fx: dx / l, fz: dz / l };
  }
  gehoben(x, z) { return this.bilin(x, z) - this.bilin(x, z, this.hub); } // so weit hat ufern() den Boden unter einem Stein verschoben
  fliessen(x, z, rand = 4) {
    const s = this.seeBei(x, z, 3); if (s && s.y - this.hoehe(x, z) > -0.4) return { b: s, y: s.y, s: x, d: z, w: 1, T: 4, st: -1, tx: 1, tz: 0 };
    const q = this.bach(x, z); if (!q) return null; const { b, i } = q, w = this.wert(b, i, 3); if (Math.abs(q.d) > w + rand) return null; const P = b.P, o = Math.min(b.n - 2, i | 0) * 5, dx = P[o + 5] - P[o], dz = P[o + 6] - P[o + 1], l = Math.hypot(dx, dz) || 1, g = (v, e) => Math.max(0, this.wert(b, clamp(v - e, 0, b.n - 1.01), 2) - this.wert(b, clamp(v + e, 0, b.n - 1.01), 2)) / (3 * e);
    return { b, y: this.wert(b, i, 2), s: i * 1.5, d: q.d, w, T: this.wert(b, i, 4), st: Math.min(1, Math.max(g(i, 0.8), 0.7 * g(Math.max(0, i - 1.6), 0.8)) * 2 + 0.03), tx: dx / l, tz: dz / l, ende: (b.k && i > b.n - 14) || !!this.seeBei(x, z, 9) };
  }
  wasserZellen() { const M = new Set(), n = RW, um = (x, z, R) => { const i0 = Math.round((x + RHX) / C), j0 = Math.round(z / C), k = Math.ceil(R / C); for (let j = Math.max(0, j0 - k); j <= Math.min(n - 1, j0 + k); j++) for (let i = Math.max(0, i0 - k); i <= Math.min(n - 1, i0 + k); i++) M.add(j * n + i); }; for (const b of this.baeche) for (let i = 0; i < b.n; i += 2) um(b.P[i * 5], b.P[i * 5 + 1], b.P[i * 5 + 3] + 3.6); for (const s of this.seen) um(s.x, s.z, s.r * 1.4); return M; }
  rahmen() { return { x0: -1020, z0: 24, w: 681, h: 681 }; }
  draussen(x, z) { return Math.abs(x) > 1036 || z < 8 || z > RS - 8; }
  // Umland: außerhalb der Karte weiterlaufende Hänge, dahinter ferne Ketten
  fern(x, z) {
    const N = this.N, cx = clamp(x, -RHX, RHX), cz = clamp(z, 0, RS), R = Math.hypot(x - cx, z - cz), h = this.bilin(cx, cz); if (R < 0.01) return h; const e = Math.exp(-R / 420), gr = N.grat(x / 1700 + 5, z / 1700 + 2, R > 2500 ? 4 : 6), tal = 60 + 40 * N.fbm(x / 900, z / 900, 2);
    return mix(tal, h, e) + ss(300, 2100, R) * Math.max(0, gr * 1.15 + N.fbm(x / 2900 + 1, z / 2900, 3) * 0.8 - 0.22) * 950 + (gr - 0.5) * 120 * ss(10, 300, R) + N.fbm(x / 120, z / 120, 4) * 30 * ss(5, 120, R);
  }
}
