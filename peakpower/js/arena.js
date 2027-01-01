// Arena: ein Parcours aus künstlichen Bergen und Geschicklichkeitshindernissen in einem Talkessel mit Tribünen.
// Wird beim Laden berechnet. Gleiche Schnittstelle wie die Passstraße: eine Strecke von Start bis Ziel. Ohne Grafik, läuft auch in Node.
// Jedes Hindernis ist ein Teil mit einer Höhenfunktion h(a, b): a längs in Fahrtrichtung, b quer. Aus derselben Funktion entsteht das sichtbare Netz (arenabau.js).
import { C, clamp, key, mix, rand, rauschen, ss } from './berg.js';
import { Pass } from './pass.js';
import { Region } from './region.js';
export const ARENA = { id: 'arena', name: 'Donnerkuhle', info: 'Ein Parcours mit künstlichen Bergen, Wippe, Balkenbrücke, Baumstämmen und Wasserbecken. Wer ein Hindernis umfährt, bekommt zehn Strafsekunden.', zahl: 12, km: 1.3, rise: 17, schnee: 20, wald: [-9, 14], dichte: 1, rau: 1, himmel: 'klar', sonne: [150, 38], basis: 640, kies: [1.15, 1.02, 0.86, 0.35] };
const NX = 385, HALB = (NX - 1) * C / 2, TIEF = 2 * HALB, MZ = 288, Y0 = 12;
export const FELD = { x: 112, z: 92, mz: MZ, y: Y0 };                       // halbe Breite und Tiefe des ebenen Platzes
const ENDE = 92, ABSTAND = 30, BAHNEN = 6, ZB = k => MZ - 75 + k * ABSTAND;  // sechs Bahnen entlang x, verbunden durch Halbkreise
// Höhenprofil aus Eckpunkten [a, Höhe], Knicke auf gut zwei Metern ausgerundet
const profil = P => { const f = a => { if (a <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (a <= P[i][0]) return mix(P[i - 1][1], P[i][1], (a - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); return P[P.length - 1][1]; }; return a => { let s = 0; for (let k = -4; k <= 4; k++) s += f(a + k * 0.3); return s / 9; }; };
// Bahn, Mitte (Meter ab Bahnanfang), Name, Aufbau
const PLAN = [
  [0, 52, 'Bodenwellen', () => ({ hl: 15, hw: 4, mat: 'kies', h: (a, b) => 0.2 * (1 - Math.cos(a / 5 * 2 * Math.PI)) * (1 - ss(3.2, 4, Math.abs(b))) })],
  [0, 118, 'Verschränkung', () => ({ hl: 25, hw: 3.6, mat: 'beton', h: (a, b) => { const k = (a + 25) / 6.25 + (b > 0 ? 0.5 : 0), e = ss(25, 22, Math.abs(a)); return 0.46 * (0.5 - 0.5 * Math.cos(k * 2 * Math.PI)) ** 1.4 * ss(0.15, 0.6, Math.abs(b)) * (1 - ss(3, 3.6, Math.abs(b))) * e; } })],
  [1, 100, 'Steilberg', () => ({ hl: 34, hw: 4.5, mat: 'bohlen', dach: 1, p: profil([[-34, 0], [-31, 0], [-7, 12], [5, 12], [24, 0], [34, 0]]) })],
  [2, 48, 'Baumstämme', () => ({ hl: 15, hw: 4.2, stamm: [-13, -9.6, -6, -2.6, 1, 4.4, 8, 12].map((a, i) => [a, [0.17, 0.2, 0.26, 0.22, 0.3, 0.24, 0.32, 0.27][i]]) })],
  [2, 116, 'Steinfeld', () => ({ hl: 17, hw: 4.5, steine: 1 })],
  [3, 48, 'Wippe', () => ({ hl: 6.5, hw: 2, wippe: 1.35, dick: 0.22, mat: 'bohlen' })],
  [3, 112, 'Balkenbrücke', () => ({ hl: 11, hw: 1.75, graben: 1.5, dick: 0.35, mat: 'bohlen', h: (a, b) => { const q = Math.abs(b); return q < 0.35 || q > 1.7 ? null : 0.9 * (1 - ss(6.6, 11, Math.abs(a))) + 0.04; } })],
  [4, 34, 'Wasserbecken', () => ({ hl: 12, hw: 9, becken: 1 })],
  [4, 100, 'Schräghang', () => ({ hl: 27, hw: 4.5, mat: 'bohlen', h: (a, b) => (b + 4.5) * 0.37 * ss(27, 17, Math.abs(a)) })],
  [4, 154, 'Treppe', () => ({ hl: 15, hw: 4.5, mat: 'beton', stufen: 1, h: a => a < 3 ? 0.27 * clamp(Math.floor((a + 15) / 3) , 0, 6) : a < 7 ? 1.62 : 1.62 * clamp((15 - a) / 8, 0, 1) })],
  [5, 46, 'Doppelhügel', () => ({ hl: 34, hw: 4.5, mat: 'kies', dach: 1, p: a => a < -2 ? 2.4 * (1 - Math.cos((a + 34) / 32 * 2 * Math.PI)) : 3.1 * (1 - Math.cos((a + 2) / 36 * 2 * Math.PI)) })],
  [5, 138, 'Gipfelrampe', () => ({ hl: 46, hw: 4.5, mat: 'bohlen', dach: 1, offen: 1, mehr: 12, p: profil([[-46, 0], [-43, 0], [-24, 7], [-17, 7], [1, 17], [60, 17]]) })]
];
export class Arena extends Pass {
  static async neu(felsen, fort = async () => { }) { const b = new this(ARENA, felsen); await b.baue(fort); return b; }
  grund() { const d = this.def = ARENA; this.region = this.arena = true; this.nx = this.nz = NX; this.hx = HALB; this.z0 = 0; this.Z1 = this.L = TIEF; this.N = rauschen(911); const a = d.sonne[0] * Math.PI / 180, e = d.sonne[1] * Math.PI / 180; this.sun = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; }
  // Abstand zum Rand des Platzes: abgerundetes Rechteck, innen negativ
  platz(x, z) { const R = 30, a = Math.abs(x) - FELD.x + R, b = Math.abs(z - MZ) - FELD.z + R; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - R; }
  roh(x, z) { const N = this.N, d = this.platz(x, z), w = Math.atan2(x, z - MZ); if (d < 0) return Y0 + 0.05 * N.n(x / 7, z / 7); return Y0 + 13 * ss(3, 27, d) + N.fbm(x / 70, z / 70, 4) * 22 * ss(40, 110, d) + (30 + 26 * Math.sin(w * 2 + 1)) * ss(40, 190, d) + N.fbm(x / 20, z / 20, 3) * 1.8 * ss(36, 60, d); }
  async baue(fort) {
    this.grund(); const n = NX, nn = n * n, H = this.H = new Float32Array(nn), r = rand(5150); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = this.roh(i * C - HALB, j * C); await fort(0.3);
    this.baeume = []; this.bk = new Map(); this.steine = []; this.sk = new Map(); this.baeche = []; this.bz = new Map(); this.bruecken = []; this.seen = []; this.see = null; this.spalten = []; this.gip = []; this.aus = []; this.lader = []; this.fund = []; this.schanzen = []; this.rise = this.stufe0 = ARENA.rise;
    // Strecke: je zwei Meter ein Punkt [x, z, y, Meter bis zum Ziel]
    const S = this.strasse = [], bahn = (k, s) => [k & 1 ? ENDE - s : s - ENDE, ZB(k)]; this.bahn = bahn; let rest = 0; const P = []; for (let k = 0; k < BAHNEN; k++) { for (let s = k ? 1 : 0; s < 2 * ENDE; s += 2) P.push(bahn(k, s)); if (k < BAHNEN - 1) for (let w = 1, m = Math.round(Math.PI * 15 / 2); w < m; w++) { const q = w / m * Math.PI, v = k & 1 ? -1 : 1; P.push([v * (ENDE + 15 * Math.sin(q)), ZB(k) + 15 - 15 * Math.cos(q)]); } }
    for (const p of P) S.push([p[0], p[1], 0, 0]); this.ab = 5; this.bis = S.length - 9; this.nordUnten = false; this.zielName = this.torName = 'Ziel'; this.letzt = true; this.kehren = []; this.punkte = []; this.rest = 0;
    this.teile = PLAN.map(([k, s, n, f], nr) => { const [x, z] = bahn(k, s), q = { nr, n, x, z, tx: k & 1 ? -1 : 1, tz: 0, y: Y0, w: 0, wv: 0, ...f() }; if (q.p) { const p = q.p; q.h = a => p(a); } let m = 1e9; S.forEach((e, i) => { const d = Math.hypot(e[0] - x, e[1] - z); if (d < m) { m = d; q.i = i; } }); q.i0 = q.i - Math.round(q.hl / 2); q.i1 = Math.min(this.bis - 14, q.i + Math.round(q.hl / 2)); return q; });
    this.formen(r); this.sortieren(); const oben = (x, z) => this.flaeche(x, z); for (const e of S) e[2] = oben(e[0], e[1]); for (let i = S.length - 1; i >= 0; i--) { if (i < S.length - 1) rest += Math.hypot(S[i + 1][0] - S[i][0], S[i + 1][1] - S[i][1]); S[i][3] = rest - 0; } const r0 = S[this.bis][3]; for (const e of S) e[3] = Math.max(0, e[3] - r0);
    this.weg = S.slice(this.ab, this.bis + 1); this.ideal = S.map(e => [...e, 0]); await fort(0.5);
    const a = S[this.ab - 2], g = S[this.bis]; this.start = { x: a[0], z: a[1], y: a[2], dir: Math.PI / 2 }; this.gipfel = { n: 'Ziel', x: g[0], z: g[1], y: g[2] }; this.gip = [this.gipfel]; this.lagen(); this.pflanzen(r); await fort(0.75); this.licht(); this.pfosten(); await fort(1);
  }
  strecke() { }
  // Gelände unter und neben den Teilen: fester Kern unter den Bergen, Graben unter den Balken, Becken für das Wasser
  formen(r) {
    const H = this.H, N = this.N; for (const q of this.teile) {
      if (q.dach && q.mat === 'kies') this.gebiet(q.x, q.z, q.hl + 30, (x, z, o) => { const a = (x - q.x) * q.tx, b = Math.abs(z - q.z); if (b > 3.2 || a < -q.hl || a > q.hl + (q.mehr || 0) - 0.6) return; const y = Y0 + q.p(a) - 0.6; if (y > H[o]) H[o] = y; });
      if (q.graben) this.gebiet(q.x, q.z, 20, (x, z, o) => { const a = Math.abs(x - q.x), b = Math.abs(z - q.z); H[o] -= q.graben * (1 - ss(4.2, 7.4, a)) * (1 - ss(4.5, 8, b)); });
      if (q.becken) { const s = { x: q.x, z: q.z, r: 8.4, y: Y0 - 0.1 }; this.seen.push(s); this.see = s; this.gebiet(q.x, q.z, 22, (x, z, o) => { const d = this.imSee(x, z, s); if (d < 6) H[o] = d < 0 ? s.y - 0.5 * ss(0, -4.5, d) : mix(s.y + 0.02 + d * 0.06, H[o], ss(0.5, 5, d)); }); }
      if (q.steine) { const F = this.felsen, L = F.map((f, i) => f.tex === 'grau' ? i : -1).filter(i => i >= 0); for (let i = 0; i < 900 && !(i > 400 && this.steine.length > 150); i++) { const a = (r() - 0.5) * 2 * q.hl, b = (r() - 0.5) * 2 * q.hw, k = L[Math.floor(r() * L.length)], f = F[k], hoch = 0.2 + 0.3 * r() * ss(q.hl, q.hl - 6, Math.abs(a)), s = hoch / 0.62 / f.H, R = Math.max(f.hx, f.hz) * s, x = q.x + a, z = q.z + b; if (R > 1.1 || this.steine.some(e => Math.hypot(e.x - x, e.z - z) < (e.R + R) * 0.72)) continue; this.stein({ x, z, y: this.hoehe(x, z) - f.H * s * 0.38, s, a: r() * 6.283, k }); } }
    }
  }
  sortieren() { const K = this.tk = new Map(); for (const q of this.teile) if (q.h || q.stamm || q.wippe) for (let i = Math.floor((q.x - q.hl - (q.mehr || 0) - 2) / 8); i <= (q.x + q.hl + (q.mehr || 0) + 2) / 8; i++) for (let j = Math.floor((q.z - q.hw - 2) / 8); j <= (q.z + q.hw + 2) / 8; j++) { const k = i + 999 * j; K.has(k) ? K.get(k).push(q) : K.set(k, [q]); } }
  // Oberkante eines Teils an der Stelle (a, b), null daneben
  teilHoehe(q, a, b) {
    if (a < -q.hl || a > q.hl + (q.mehr || 0) || Math.abs(b) > q.hw) return null; if (q.wippe) return q.y + q.wippe + a * Math.tan(q.w); if (q.h) { const h = q.h(a, b); return h === null ? null : q.y + h; }
    for (const [m, R] of q.stamm) if (Math.abs(a - m) < R) return q.y + Math.sqrt(R * R - (a - m) ** 2) * 1.05; return null;
  }
  ort(q, x, z) { return [(x - q.x) * q.tx, (z - q.z) * q.tx]; }
  teilBei(x, z, m = 0) { for (const q of this.teile || []) { const [a, b] = this.ort(q, x, z); if (Math.abs(a) < q.hl + m && Math.abs(b) < q.hw + m) return q; } return null; }
  flaeche(x, z, ymax = 1e9) { let h = super.flaeche(x, z, ymax); const L = this.tk?.get(Math.floor(x / 8) + 999 * Math.floor(z / 8)); if (L) for (const q of L) { const [a, b] = this.ort(q, x, z), y = this.teilHoehe(q, a, b); if (y !== null && y > h && y < ymax) h = y; } return h; }
  // Seitenwände: schiebt Kugeln (Mitte, Radius) quer heraus, wenn sie neben oder in einem höheren Teil stecken. Liefert [Richtung, Tiefe]
  wand(x, y, z, R) {
    const L = this.tk.get(Math.floor(x / 8) + 999 * Math.floor(z / 8)); if (!L) return null; for (const q of L) { if (q.stamm) continue; const [a, b] = this.ort(q, x, z), c = Math.abs(b); if (Math.abs(a) > q.hl || c > q.hw + R || c < q.hw - 1.2) continue; const t = this.teilHoehe(q, a, Math.sign(b) * (q.hw - 0.06)); if (t === null || t < y + 0.1 || q.dick && t - q.dick > y + R) continue; return [[0, 0, Math.sign(b) * q.tx], q.hw + R - c]; } return null;
  }
  // Wippe: das Gewicht des Wagens dreht die Bohle um ihre Achse, ohne Last sinkt sie zur Einfahrt
  bewege(auto, dt) {
    for (const q of this.teile) if (q.wippe) { const [a, b] = this.ort(q, auto.p[0], auto.p[2]), drauf = Math.abs(a) < q.hl + 0.6 && Math.abs(b) < q.hw && auto.anBoden && auto.p[1] > q.y + 0.4, m = Math.asin((q.wippe - 0.04) / q.hl); q.wv += ((drauf ? -a * 0.42 : 0) + (drauf ? 0 : 0.35) - q.wv * 1.6) * dt; q.w = clamp(q.w + q.wv * dt, -m, m); if (Math.abs(q.w) >= m && q.wv * q.w > 0) { if (Math.abs(q.wv) > 0.25) q.knall = Math.abs(q.wv); q.wv = 0; } }
  }
  // Wer neben einem Hindernis vorbeifährt, hat es ausgelassen
  zaehlen(auto) {
    const Z = auto.hind ||= { k: 0, gut: 0, aus: 0, neben: false }; if (Z.k >= this.teile.length) return; const q = this.teile[Z.k], i = auto.st; if (i < q.i0) { Z.neben = false; return; }
    if (i <= q.i1) { if (i > q.i0 + 1 && i < q.i1 - 1 && auto.stAb > (q.becken ? 6.5 : q.hw + 0.3)) Z.neben = true; return; } Z.k++; if (Z.neben) { Z.aus++; if (!auto.o.kind) { auto.zeit += 10; auto.strafe += 10; } } else Z.gut++; auto.ev.push({ k: 'hindernis', n: q.n, aus: Z.neben, nr: Z.k, von: this.teile.length }); Z.neben = false;
  }
  wasserZellen() { const M = [], s = this.see; for (let j = Math.floor((s.z - 14) / C); j <= (s.z + 14) / C; j++) for (let i = Math.floor((s.x - 14 + HALB) / C); i <= (s.x + 14 + HALB) / C; i++) M.push(j * this.nx + i); return M; }
  neu() { for (const q of this.teile) if (q.wippe) { q.w = Math.asin((q.wippe - 0.04) / q.hl); q.wv = 0; } }
  strAb(x, z) { if (Math.abs(x) <= ENDE) return Math.min(...[0, 1, 2, 3, 4, 5].map(k => Math.abs(z - ZB(k)))); let m = 1e9; for (let k = 0; k < BAHNEN - 1; k++) if ((k & 1 ? -1 : 1) * x > 0) m = Math.min(m, Math.abs(Math.hypot(Math.abs(x) - ENDE, z - ZB(k) - 15) - 15)); return m; }
  pfosten() {
    this.tore = [[this.ab, 'START'], [this.bis, 'ZIEL']].map(([i, t], nr) => { const [x, z, a] = this.quer(i, 0), R = nr ? 4.3 : 6; return { x, z, a, t, y: this.strasse[i][2], f: [-R, R].map(e => { const [px, pz] = this.quer(i, e); return { x: px, z: pz, y: this.flaeche(px, pz) }; }), breit: R }; }); this.leit = [];
    for (let i = this.ab + 3; i < this.bis - 3; i += 5) for (const s of [-1, 1]) { const [x, z] = this.quer(i, s * 6); if (!this.teilBei(x, z, 1) && !this.seeBei(x, z, 1.5)) this.leit.push({ x, z, y: this.hoehe(x, z) }); }
    this.reifen = []; for (let k = 0; k < BAHNEN - 1; k++) for (let w = 0.25; w < 2.9; w += 0.042) { const v = k & 1 ? -1 : 1; this.reifen.push([v * (ENDE + 21.5 * Math.sin(w)), ZB(k) + 15 - 21.5 * Math.cos(w)]); } for (let i = -6; i <= 6; i++) this.reifen.push([-ENDE + 1.2, ZB(5) + i * 0.68]);
    const fest = (q, r, h) => { const k = key(q.x, q.z), t = { x: q.x, z: q.z, y: q.y, r, h, s: 0 }, l = this.bk.get(k); l ? l.push(t) : this.bk.set(k, [t]); }; for (const t of this.tore) for (const f of t.f) fest(f, 0.18, 6); for (const q of this.leit) fest(q, 0.05, 1); for (const [x, z] of this.reifen) fest({ x, z, y: this.flaeche(x, z) }, 0.48, 1.1);
  }
  lagen() {
    const { H, N } = this, n = NX, W = this.W = new Uint8Array(n * n * 8), T = this.tan = new Float32Array(n * n), w = new Float32Array(8);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = j * n + i, x = i * C - HALB, z = j * C, tan = T[o] = Math.hypot((H[j * n + Math.min(n - 1, i + 1)] - H[j * n + Math.max(0, i - 1)]) / (2 * C), (H[Math.min(n - 1, j + 1) * n + i] - H[Math.max(0, j - 1) * n + i]) / (2 * C)), fein = N.fbm(x / 9, z / 9, 3), d = this.platz(x, z); let rest = 1; w.fill(0); const nimm = (k, a) => { const q = rest * clamp(a, 0, 1); w[k] += q; rest -= q; }, see = this.seeBei(x, z, 5);
      if (see) nimm(6, 1); if (d < 2) { nimm(6, 1 - ss(5, 7.5, this.strAb(x, z) + fein * 3)); nimm(2, ss(0.1, 0.35, fein) * 0.6); nimm(1, ss(0, 0.2, N.fbm(x / 22 + 9, z / 22, 2)) * 0.6); } else { nimm(3, ss(0.85, 1.1, tan)); nimm(1, ss(-0.05, 0.15, N.fbm(x / 58 + 11, z / 58, 3)) * ss(36, 50, d)); } w[0] += rest; for (let k = 0; k < 8; k++) W[o * 8 + k] = Math.round(w[k] * 255);
    }
  }
  pflanzen(r) {
    const o = (x, z) => clamp(Math.round(z / C), 0, NX - 1) * NX + clamp(Math.round((x + HALB) / C), 0, NX - 1), nah = (x, z, R) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of this.bk.get(key(x + i * 8, z + j * 8)) || []) if (Math.hypot(t.x - x, t.z - z) < R) return true; return false; };
    for (let i = 0; i < 24000 && this.baeume.length < 2600; i++) { const x = (r() - 0.5) * 2 * (HALB - 4), z = 4 + r() * (TIEF - 8), d = this.platz(x, z); if (d < 46 || this.tan[o(x, z)] > 0.85 || r() > 0.15 + this.W[o(x, z) * 8 + 1] / 255) continue; const s = 0.6 + r() * 0.7; if (nah(x, z, 2.4 + s * 2)) continue; const q = { x, z, y: this.hoehe(x, z) - 0.15, s, art: Math.floor(r() * 2.4), a: r() * 6.283, f: r(), r: 0.04 + 0.15 * s, h: 14 * s }; this.baeume.push(q); const k = key(x, z), l = this.bk.get(k); l ? l.push(q) : this.bk.set(k, [q]); }
  }
  draussen(x, z) { return this.platz(x, z) > 26; }
  fern(x, z) {
    const N = this.N, cx = clamp(x, -HALB, HALB), cz = clamp(z, 0, TIEF), R = Math.hypot(x - cx, z - cz), h = this.bilin(cx, cz); if (R < 0.01) return h; const gr = N.grat(x / 1500 + 5, z / 1500 + 2, R > 2500 ? 4 : 6);
    return mix(30 + 30 * N.fbm(x / 700, z / 700, 2), h, Math.exp(-R / 190)) + ss(260, 1700, R) * Math.max(0, gr * 1.2 + N.fbm(x / 2600 + 1, z / 2600, 3) * 0.8 - 0.3) * 760 + (gr - 0.5) * 90 * ss(10, 260, R) + N.fbm(x / 120, z / 120, 4) * 24 * ss(5, 100, R);
  }
  bachAbstand() { return [1e9, null]; }
}
