// Landschaft des Startbildschirms: ein kleines Tal, in dem alles vorkommt, was es im Spiel gibt: Schneeberg mit Gletscher, Alm,
// Fluss mit Brücke, Schotterserpentinen und gegenüber ein Vulkan mit Lavastrom. Bewusst ohne Tiere. Hier wird nicht gefahren.
// Wird beim Start berechnet, gleiche Schnittstelle wie die Regionen. Ohne Grafik, läuft auch in Node.
import { C, clamp, key, mix, rand, rauschen, ss } from './berg.js';
import { Leben } from './leben.js';
import { Region } from './region.js';
import { FARN, VGRIP } from './vulkan.js';
export const SCHAU = { id: 'schau', name: 'Startbildschirm', schnee: 0.56, wald: [-1, 0.33], dichte: 1, rau: 1, himmel: 'klar', sonne: [-118, 33], basis: 900, kies: [1.4, 1.18, 0.98, 0.3] };
const NX = 385, HALB = (NX - 1) * C / 2, TIEF = 2 * HALB;
// Hauptdarsteller: Vulkan [x, z, Kraterrand-Radius, Kraterrand-Höhe], Schneeberge [x, z, Radius, Höhe]
export const VK = { x: 168, z: 372, R: 21, kamm: 116 }, GIPFEL = [[-112, 480, 215, 142], [-238, 330, 150, 92], [-10, 560, 120, 78]], AUTO = [4, 92];
// Hier beginnt Asche und Lava: 0 Alpenland, 1 Vulkanland. Steht genauso im Geländematerial (welt.js, SCHAU)
export const asche = (x, z) => 1 - ss(118, 158, Math.hypot(x - 176, z - 352) + 13 * Math.sin(x * 0.045 + 1) * Math.sin(z * 0.038));
const glatt = (P, n = 24) => { // Spline durch die Stützpunkte, dann alle 1,5 m ein Punkt
  const A = [], W = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); A.push([f(0), f(1)]); } } A.push(P[P.length - 1]);
  let r = 0; W.push(A[0]); for (let i = 1; i < A.length; i++) { const [x0, z0] = A[i - 1], [x1, z1] = A[i], l = Math.hypot(x1 - x0, z1 - z0); while (r + 1.5 <= l + 1e-9) { r += 1.5; W.push([mix(x0, x1, r / l), mix(z0, z1, r / l)]); } r -= l; } return W;
};
const FLUSS = [[22, 560], [6, 500], [-16, 440], [-2, 388], [16, 340], [-4, 292], [-34, 248], [-28, 204], [-48, 160], [-44, 122], [-70, 86], [-64, 44], [-92, 0]];
const LAVA = [[155, 355], [143, 334], [146, 314], [124, 296], [128, 272], [104, 252], [106, 230], [88, 214], [84, 204]];
const STRASSE = [[10, 30], [8, 62], [9, 92], [2, 120], [-16, 142], [-46, 152], [-84, 164], [-118, 190], [-98, 214], [-62, 222], [-52, 240], [-76, 262], [-124, 268], [-150, 288], [-128, 310], [-84, 318], [-68, 336], [-92, 358], [-130, 372]];
export class Schau extends Region {
  static async neu(felsen, fort = async () => { }) { const b = new this(SCHAU, felsen); await b.baue(fort); return b; }
  grund() { const d = this.def = SCHAU; this.region = this.schau = this.vulkan = true; this.nx = this.nz = NX; this.hx = HALB; this.z0 = 0; this.Z1 = this.L = TIEF; this.N = rauschen(421); this.griff = VGRIP; this.farn = FARN; const a = d.sonne[0] * Math.PI / 180, e = d.sonne[1] * Math.PI / 180; this.sun = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; }
  roh(x, z) {
    const N = this.N; let h = 14 + z * 0.035 + N.fbm(x / 95, z / 95, 4) * 13 + N.fbm(x / 24, z / 24, 3) * 1.6 + 26 * ss(150, 290, Math.abs(x + 10)) * ss(0, 160, z + 60);
    for (const [gx, gz, R, H] of GIPFEL) { const d = Math.hypot(x - gx, z - gz), w = Math.atan2(x - gx, z - gz), q = d / (R * (1 + 0.16 * Math.sin(w * 3 + gx) + 0.1 * Math.sin(w * 5 + gz))); if (q < 1.25) { const f = Math.max(0, 1 - q * 0.8) ** 1.55, g = N.grat(x / 78 + gx, z / 78, 5) - 0.5; h += f * H + g * 62 * ss(1.25, 0.6, q) * ss(0, 0.12, q) * (0.35 + 0.65 * f); } }
    const v = Math.hypot(x - VK.x, z - VK.z), w = Math.atan2(x - VK.x, z - VK.z); if (v < 260) { const rk = VK.R * (1 + 0.1 * Math.sin(w * 2 + 1)), kamm = VK.kamm + 5 * Math.sin(w * 2.3) - 9 * Math.exp(-(((w + 2.4) / 0.35) ** 2)), rippe = Math.abs(Math.sin(w * 11 + N.n(x / 30, z / 30) * 2.2)), p = v < rk ? kamm - 15 * (1 - (v / rk) ** 2) : 16 + (kamm - 16) * Math.exp(-(v - rk) / 72) + (rippe - 0.5) * 7 * ss(rk, rk + 26, v) * ss(150, 70, v) + N.fbm(x / 16, z / 16, 3) * 4 * ss(rk, rk + 20, v); h = mix(h, Math.max(p, h * ss(40, 130, v)), ss(190, 120, v)); }
    return h;
  }
  async baue(fort) {
    this.grund(); const n = NX, nn = n * n, H = this.H = new Float32Array(nn), N = this.N, r = rand(77), lauf = (P, f) => { for (const [x, z] of P) this.gebiet(x, z, 30, f.bind(null, x, z)); };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = this.roh(i * C - HALB, j * C); await fort(0.2); this.erosion(5); await fort(0.45);
    // Fluss, Lavastrom und Schotterstraße als Linien in das Gelände schneiden. Wasserstand fällt stetig bachab
    const linie = (L, w0, tief, unter) => { const W = glatt(L), P = new Float32Array(W.length * 5); let y = 1e9; W.forEach(([x, z], i) => { let m = 1e9; for (let a = 0; a < 6; a++) m = Math.min(m, this.bilin(x + Math.cos(a) * w0, z + Math.sin(a) * w0)); y = Math.min(y - 0.015, m - unter); P.set([x, z, y, w0 * (1 + 0.25 * N.n(i / 16, L.length)), tief], i * 5); }); for (let k = 0; k < 30; k++) for (let i = 1; i < W.length - 1; i++) P[i * 5 + 2] = Math.min(P[i * 5 - 3], (P[i * 5 - 3] + P[i * 5 + 2] * 2 + P[i * 5 + 7]) / 4); return { n: W.length, P }; };
    const schnitt = (b, ufer, steil) => { const D = new Float32Array(nn).fill(1e9), I = new Int32Array(nn); for (let i = 0; i < b.n; i++) this.gebiet(b.P[i * 5], b.P[i * 5 + 1], 26, (x, z, o) => { const d = Math.hypot(x - b.P[i * 5], z - b.P[i * 5 + 1]); if (d < D[o]) { D[o] = d; I[o] = i; } }); for (let o = 0; o < nn; o++) if (D[o] < 26) { const i = I[o] * 5, w = b.P[i + 3], y = b.P[i + 2], t = D[o] - w; H[o] = t < 0 ? y - b.P[i + 4] * (1 - (D[o] / w) ** 3) : mix(y + ufer * ss(0, 3, t) + t * 0.08, H[o], ss(2, steil, t)); } };
    const fl = { ...linie(FLUSS, 4.6, 0.55, 0.9), k: 0, tief: false, lava: false }, lv = { ...linie(LAVA, 2.3, 1.2, 0.6), k: 1, tief: true, lava: true }; schnitt(fl, 0.5, 22); schnitt(lv, 0.9, 12);
    const glut = { x: 80, z: 190, r: 15, lava: true }; glut.y = lv.P[(lv.n - 1) * 5 + 2] - 0.3; this.gebiet(glut.x, glut.z, 44, (x, z, o) => { const d = this.imSee(x, z, glut); H[o] = d < 0 ? glut.y - 1.5 * ss(0, -4, d) : mix(glut.y + 0.9 * ss(0, 2, d) + d * 0.05, H[o], ss(2, 22, d)); });
    const krater = { x: VK.x, z: VK.z, r: 14, lava: true, krater: 'Start', y: VK.kamm - 11 }; this.vulkane = [{ n: 'Start', x: VK.x, z: VK.z, R: VK.R, kamm: VK.kamm, boden: VK.kamm - 15, aktiv: 1 }];
    this.schwaerme = [[118, 300, 62, 34, 4, 10, 1]]; this.seen = [glut, krater]; this.see = null; this.baeche = [fl, lv]; this.ordne(); this.spalten = []; this.stufe0 = this.rise = 190;
    // Straße: Höhenverlauf glätten, eine Spur von sieben Metern einebnen, Kehren bleiben flach
    const S = this.spurS = glatt(STRASSE), hs = S.map(([x, z]) => this.bilin(x, z)), br = S.map(([x, z]) => Math.abs(this.bach(x, z, 3)?.d ?? 99)); let bi = br.indexOf(Math.min(...br)); { const q = this.bach(...S[bi], 3), y = this.wert(q.b, q.i, 2) + 1.9; for (let i = 0; i < S.length; i++) if (Math.abs(i - bi) < 10) hs[i] = y; }
    for (let k = 0; k < 500; k++) for (let i = 1; i < S.length - 1; i++) if (Math.abs(i - bi) > 8) hs[i] = (hs[i - 1] + hs[i + 1]) / 2 * 0.5 + hs[i] * 0.5; this.strD = new Float32Array(nn).fill(99); const SY = new Float32Array(nn); S.forEach(([x, z], i) => this.gebiet(x, z, 17, (a, b, o) => { const d = Math.hypot(a - x, b - z); if (d < this.strD[o]) { this.strD[o] = d; SY[o] = hs[i]; } }));
    const [bx, bz] = S[bi], t = [S[bi + 2][0] - S[bi - 2][0], S[bi + 2][1] - S[bi - 2][1]], l = Math.hypot(...t), qb = this.bach(bx, bz, 3), bw = this.wert(qb.b, qb.i, 3); this.bruecken = [{ x: bx, z: bz, tx: t[1] / l, tz: -t[0] / l, hw: 2.9, w: bw + 0.6, hl: bw + 5.2, y: hs[bi], b: fl }];
    for (let o = 0; o < nn; o++) if (this.strD[o] < 17) { const x = (o % n) * C - HALB, z = Math.floor(o / n) * C, q = this.bach(x, z), im = q && !q.b.lava && Math.abs(q.d) < this.wert(q.b, q.i, 3) + 1.2; if (!im) H[o] = mix(SY[o] + 0.05 * N.n(x / 3, z / 3), H[o], ss(4, 16, this.strD[o])); }
    this.ufern(this.wasserZellen()); this.start = { x: AUTO[0], z: AUTO[1] }; await fort(0.6);
    this.lagen(); this.pflanzen(r); await fort(0.75); this.gip = []; this.aus = []; this.lader = []; this.fund = []; this.schanzen = []; this.gipfel = { x: GIPFEL[0][0], z: GIPFEL[0][1], y: this.hoehe(GIPFEL[0][0], GIPFEL[0][1]) }; this.gip = [this.gipfel]; this.leben = new Leben(this, this.plan()); this.licht(); for (const w of this.leben.W) this.leben.boden(w); await fort(1);
  }
  wasserZellen() { const M = new Set(), b = this.baeche[0]; for (let i = 0; i < b.n; i += 2) this.gebiet(b.P[i * 5], b.P[i * 5 + 1], b.P[i * 5 + 3] + 3.6, (x, z, o) => M.add(o)); return M; }
  bachAbstand(x, z) { const q = this.bach(x, z, 5); return q ? [q.d, q.b] : [1e9, null]; }
  // Untergrund: links und hinten Alpenland, rund um den Vulkan Asche, Lavakruste und Farnwiese
  lagen() {
    const { H, N } = this, n = NX, W = this.W = new Uint8Array(n * n * 8), T = this.tan = new Float32Array(n * n), w = new Float32Array(8), D = this.def;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = j * n + i, x = i * C - HALB, z = j * C, y = H[o], tan = T[o] = Math.hypot((H[j * n + Math.min(n - 1, i + 1)] - H[j * n + Math.max(0, i - 1)]) / (2 * C), (H[Math.min(n - 1, j + 1) * n + i] - H[Math.max(0, j - 1) * n + i]) / (2 * C)), fein = N.fbm(x / 9, z / 9, 3), grob = N.fbm(x / 60 + 5, z / 60, 3), v = asche(x, z), vd = Math.hypot(x - VK.x, z - VK.z);
      let rest = 1; w.fill(0); const nimm = (k, a) => { const q = rest * clamp(a, 0, 1); w[k] += q; rest -= q; }, str = 1 - ss(3.2, 4.6, this.strD[o] + fein * 1.6), b = this.bach(x, z), nass = b ? 1 - ss(0.6, b.b.lava ? 5 : 4, Math.abs(b.d) - this.wert(b.b, b.i, 3) + fein * 2) : 0, see = this.seeBei(x, z, 9), sd = see ? this.imSee(x, z, see) : 99; nimm(6, str);
      if (v > 0.5) { nimm(5, Math.max(b?.b.lava ? nass : 0, 1 - ss(1, 7, sd + fein * 4)) * 0.95); nimm(4, ss(118, 78, vd + grob * 50) * (1 - ss(0.95, 1.3, tan + fein * 0.4)) * 0.9); nimm(3, ss(0.78, 1.05, tan + fein * 0.3)); nimm(7, ss(0.5, 0.72, tan + fein * 0.25) * 0.8); nimm(2, ss(150, 100, vd + grob * 70) * 0.8); nimm(1, ss(-0.1, 0.15, grob)); w[0] += rest; }
      else { nimm(6, nass); const sn = ss(78, 96, y + grob * 34 + fein * 8) * (1 - ss(0.95, 1.35, tan + fein * 0.3)); nimm(5, sn * ss(0.12, 0.2, N.fbm(x / 46 + 31, z / 62, 3)) * ss(105, 130, y)); nimm(4, sn); nimm(3, ss(0.74, 1.02, tan + fein * 0.35)); nimm(7, ss(0.52, 0.7, tan + fein * 0.25) * 0.85); nimm(2, ss(58, 84, y + grob * 40) * 0.9); nimm(1, ss(-0.12, 0.08, N.fbm(x / 58 + 11, z / 58, 3) - 0.3 * ss(60, 20, Math.hypot(x + 20, z - 150)))); w[0] += rest; }
      for (let k = 0; k < 8; k++) W[o * 8 + k] = Math.round(w[k] * 255);
    }
  }
  pflanzen(r) {
    const { N } = this; this.baeume = []; this.bk = new Map(); this.steine = []; this.sk = new Map(); const o = (x, z) => clamp(Math.round(z / C), 0, NX - 1) * NX + clamp(Math.round((x + HALB) / C), 0, NX - 1), nah = (x, z, R) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of this.bk.get(key(x + i * 8, z + j * 8)) || []) if (Math.hypot(t.x - x, t.z - z) < R) return true; return false; }, frei = (x, z, m) => { if (this.strD[o(x, z)] < 5.5 + m || this.seeBei(x, z, 3 + m)) return false; const q = this.bach(x, z); if (q && Math.abs(q.d) < this.wert(q.b, q.i, 3) + 2 + m) return false; for (const [a, b, R] of LICHT) if (Math.hypot(x - a, z - b) < R + m) return false; return true; };
    const baum = (x, z, s, art) => { const q = { x, z, y: this.hoehe(x, z) - 0.15, s, art, a: r() * 6.283, f: r(), r: 0.04 + 0.15 * s, h: 14 * s }, fa = FARN[art]; if (fa) { q.h = fa[0] * s; q.r = fa[1] * s; } this.baeume.push(q); const k = key(x, z), l = this.bk.get(k); l ? l.push(q) : this.bk.set(k, [q]); };
    for (let i = 0; i < 26000 && this.baeume.length < 3000; i++) { const x = (r() - 0.5) * 2 * (HALB - 4), z = 4 + r() * (TIEF - 8), k = o(x, z), v = asche(x, z), y = this.H[k], wa = this.W[k * 8 + 1] / 255; if (this.tan[k] > 0.85) continue;
      // Sichtachse vom Auto ins Tal bleibt frei von hohen Bäumen
      const vor = z > AUTO[1] - 30 && z < 250 && Math.abs(x - AUTO[0]) < 24 + (z - AUTO[1]) * 0.32, am = Math.hypot(x - 176, z - 352) < 172 || (x > 34 && z > 120 && z < 260 && x < 120); if (am && r() < 0.85) { if (v > 0.5 && this.W[k * 8] + this.W[k * 8 + 1] < 90 || r() > (v > 0.5 ? 0.5 : 0.3) || !frei(x, z, 1) || nah(x, z, 3.4)) continue; const d = Math.hypot(x - VK.x, z - VK.z), art = d < 120 && r() < 0.4 ? 5 : r() < 0.6 ? 3 : 4; baum(x, z, 0.7 + r() * 0.6, art); continue; }
      if (vor || v > 0.3 || y > 74 || r() > 0.03 + wa * (1 - ss(54, 74, y)) || !frei(x, z, 1)) continue; const s = mix(0.45, 1, 1 - ss(40, 74, y)) * (0.62 + r() * 0.62); if (nah(x, z, 2.6 + s * 2.2)) continue; baum(x, z, s, Math.floor(r() * 2.4)); }
    const F = this.felsen, art = n => F.map((f, i) => f.tex === n ? i : -1).filter(i => i >= 0), A = { moos: art('moos'), grau: art('grau'), block: art('block'), stamm: art('stamm') }, setz = (x, z, n, s) => { const L = A[n], k = L[Math.floor(r() * L.length)], f = F[k]; if (nah(x, z, Math.max(f.hx, f.hz) * s + 0.6)) return; this.stein({ x, z, y: this.hoehe(x, z) - f.H * s * 0.2, s, a: r() * 6.283, k }); };
    for (let i = 0; i < 9000 && this.steine.length < 1500; i++) { const x = (r() - 0.5) * 2 * (HALB - 6), z = 4 + r() * (TIEF - 8), k = o(x, z) * 8, W = this.W; if (r() > 0.03 + (W[k + 2] * 0.5 + W[k + 3] * 0.3 + W[k + 1] * 0.1 + W[k + 5] * 0.3) / 255 || !frei(x, z, 1)) continue; const q = r(); setz(x, z, q > 0.97 ? 'block' : W[k + 1] > 120 ? 'moos' : 'grau', q > 0.96 ? 1.4 + r() * 1.3 : q > 0.8 ? 0.7 + r() * 0.7 : 0.2 + r() * 0.45); }
    const b = this.baeche[0]; for (let i = 0; i < 420; i++) { const k = Math.floor(r() * (b.n - 1)) * 5, a = r() * 6.28, d = b.P[k + 3] * (0.55 + r() * 0.7), x = b.P[k] + Math.cos(a) * d, z = b.P[k + 1] + Math.sin(a) * d; if (z < 4 || this.strD[o(x, z)] < 7) continue; setz(x, z, r() < 0.5 ? 'grau' : 'moos', 0.2 + r() ** 2 * 0.8); } N.n(0, 0);
  }
  plan() {
    const y = (x, z) => this.hoehe(x, z), hu = (x, z, a, v) => { const h = y(x, z); this.gebiet(x, z, 15, (p, q, o) => { this.H[o] = mix(h, this.H[o], ss(8, 15, Math.hypot(p - x, q - z))); }); return { x, z, y: h, a, v }; };
    const huetten = [hu(-62, 184, 2.5, 0), hu(-84, 142, 2.1, 1)], zaun = P => { const L = []; for (let i = 0; i < P.length - 1; i++) { const n = Math.ceil(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / 2.4); for (let k = 0; k < n; k++) { const x = mix(P[i][0], P[i + 1][0], k / n), z = mix(P[i][1], P[i + 1][1], k / n); L.push([x, y(x, z), z]); } } const e = P[P.length - 1]; L.push([e[0], y(...e), e[1]]); return L; };
    const rad = (x, z) => ({ x, z, y: y(x, z), a: 3.3 });
    return { huetten, raeder: [rad(-196, 232), rad(-222, 268), rad(-176, 282)], pv: [], zaeune: [{ p: [zaun([[-34, 168], [-4, 164], [0, 212], [-32, 214]])] }], tore: [], lifte: [], wesen: [] };
  }
  draussen(x, z) { return Math.abs(x) > HALB - 8 || z < 8 || z > TIEF - 8; }
  fern(x, z) {
    const N = this.N, cx = clamp(x, -HALB, HALB), cz = clamp(z, 0, TIEF), R = Math.hypot(x - cx, z - cz), h = this.bilin(cx, cz); if (R < 0.01) return h; const gr = N.grat(x / 1500 + 5, z / 1500 + 2, R > 2500 ? 4 : 6), vor = mix(0.45, 1, ss(-400, 700, z));
    return mix(26 + 30 * N.fbm(x / 700, z / 700, 2), h, Math.exp(-R / 190)) + ss(260, 1700, R) * Math.max(0, gr * 1.2 + N.fbm(x / 2600 + 1, z / 2600, 3) * 0.8 - 0.3) * 720 * vor + (gr - 0.5) * 90 * ss(10, 260, R) + N.fbm(x / 120, z / 120, 4) * 24 * ss(5, 100, R);
  }
}
// Bauplätze und Weiden ohne Bäume und Steine: x, z, Radius
const LICHT = [[-62, 184, 15], [-84, 142, 12], [-18, 190, 26], [-33, 131, 10], [31, 170, 13], [42, 136, 15], [64, 186, 13], [44, 204, 13], [60, 150, 11], [82, 174, 11], [4, 92, 24], [20, 112, 17], [6, 76, 18]];
