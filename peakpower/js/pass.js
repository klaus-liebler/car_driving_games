// Passstraße: ein Bergrennen auf Schotter nach dem Vorbild des Pikes Peak. Echte Höhendaten (USGS, gemeinfrei), Straßenverlauf aus OpenStreetMap.
// Das Gelände ist vorab ausgearbeitet (werkzeuge/pass/) und liegt im selben Format wie die Bergregion. Ohne Grafik, läuft auch in Node.
import { Region, RHX, RS, RW } from './region.js';
import { Navi } from './navi.js';
import { clamp, key, mix, rauschen, ss } from './berg.js';
// reichweite: so viel länger hält der Akku als auf den kurzen Bergen. kies: Farbton des Schotters (rötlicher Granit)
export const PASS = { id: 'pass', name: 'Wolkenkehren', info: 'Schotterrennen auf echten Höhendaten vom Pikes Peak: fünf Kilometer bis fast 4.000 Meter. Wer abkommt, verliert Zeit.', schnee: 9, wald: [-9, 0.24], dichte: 1, rau: 1, himmel: 'klar', sonne: [62, 29], basis: 3488, reichweite: 2.7, kies: [1.5, 1.24, 1.02, 0.3] };
// Die ganze Strecke in sechs Kartenausschnitten, die unterwegs an den Zwischenzeiten gewechselt werden
export const GANZ = { ...PASS, id: 'ganz', name: 'Wolkenpass', info: 'Das ganze Bergrennen auf echten Höhendaten vom Pikes Peak: 20 Kilometer Schotter bis auf 4.300 Meter.', teile: 6, km: 20, kehren: 21, rise: 1442, reichweite: 9.5, basis: 2855 };
const M = (RW + 1) / 2; // Raster für den Abstand zur Straße, 3 m
export class Pass extends Region {
  static async lade(J, felsen, fort = async () => { }) { const b = new Pass(J, felsen); b.teil = J.teil || 0; b.letzt = !J.teil || J.teil === GANZ.teile; b.versatz = J.versatz || [0, 0, 0]; b.rest = J.rest || 0; if (J.teil) b.def0 = { ...GANZ, wald: [-9, (3600 - J.basis) / GANZ.rise] }; b.strecke(J); await b.auspacken(J, fort); b.gipfel = J.gip[0]; b.fund = []; if (b.teil) { b.restHm = GANZ.rise - b.versatz[1] - b.gipfel.y; b.rise = GANZ.rise; } b.weg = b.strasse.slice(J.ab, J.bis + 1); b.pfosten(); return b; }
  grund() { const d = this.def = this.def0 || PASS; this.region = true; this.nx = this.nz = RW; this.hx = RHX; this.z0 = 0; this.Z1 = this.L = RS; this.N = rauschen(77); const a = d.sonne[0] * Math.PI / 180, e = d.sonne[1] * Math.PI / 180; this.sun = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; }
  // Straße als Punkte [x, z, y, Meter bis zum Ziel], je 2 m; dazu ein Raster mit dem Abstand zur Mitte
  strecke(J) {
    const S = this.strasse = J.weg, bis = J.bis; this.ab = J.ab; this.bis = bis; this.nordUnten = true; this.zielName = 'Ziel'; this.torName = this.letzt === false ? 'Zwischenzeit' : 'Ziel'; let s = this.rest || 0; for (let i = bis; i >= 0; i--) { if (i < bis) s += Math.hypot(S[i + 1][0] - S[i][0], S[i + 1][1] - S[i][1]); S[i][3] = s; } for (let i = bis + 1; i < S.length; i++) S[i][3] = Math.max(0, S[i - 1][3] - Math.hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1]));
    const D = this.sd = new Float32Array(M * M).fill(99); for (let i = 1; i < S.length; i++) { const [ax, az] = S[i - 1], dx = S[i][0] - ax, dz = S[i][1] - az, l = dx * dx + dz * dz || 1, i0 = Math.round((ax + RHX) / 3), j0 = Math.round(az / 3); for (let j = Math.max(0, j0 - 8); j <= Math.min(M - 1, j0 + 8); j++) for (let k = Math.max(0, i0 - 8); k <= Math.min(M - 1, i0 + 8); k++) { const x = k * 3 - RHX, z = j * 3, t = clamp(((x - ax) * dx + (z - az) * dz) / l, 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t), o = j * M + k; if (d < D[o]) D[o] = d; } }
    this.fernB = J.fern && Object.values(J.fern).map(({ r, m, h }) => { const s = atob(h), H = new Float32Array(m * m); let v = 0; for (let j = 0, o = 0; j < m; j++) for (let i = 0; i < m; i++, o++) { const d = s.charCodeAt(o * 2) | s.charCodeAt(o * 2 + 1) << 8; v = i ? v + (d << 16 >> 16) : (j ? H[o - m] : 0) + (d << 16 >> 16); H[o] = v; } return { r, m, H }; });
    this.kehren = J.kehren; this.punkte = J.kehren.map((q, i) => ({ n: 'Kehre ' + (i + 1), x: q[0], z: q[1] }));
  }
  // Abstand zur Straßenmitte in Metern, ab etwa 24 m ungenau
  strAb(x, z) { const a = clamp((x + RHX) / 3, 0, M - 1.001), b = clamp(z / 3, 0, M - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * M + i, D = this.sd; return (D[o] * (1 - u) + D[o + 1] * u) * (1 - v) + (D[o + M] * (1 - u) + D[o + M + 1] * u) * v; }
  // Nächster Straßenpunkt ab einer bekannten Stelle: [Nummer, Abstand]. Nur in der Nähe suchen, sonst springt es auf die nächste Kehre
  stelle(x, z, i, w = 40) { const S = this.strasse; let b = 1e9, n = i; for (let k = Math.max(0, i - w); k <= Math.min(S.length - 1, i + w); k++) { const d = Math.hypot(S[k][0] - x, S[k][1] - z); if (d < b) { b = d; n = k; } } return [n, b]; }
  quer(i, a) { const S = this.strasse, p = S[Math.max(0, i - 1)], q = S[Math.min(S.length - 1, i + 1)], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return [S[i][0] - dz / l * a, S[i][1] + dx / l * a, Math.atan2(dx, dz)]; }
  // Start- und Zieltor, Leitpfosten außen an den Kehren: alles fest, deshalb wie dünne Bäume im Hindernisraster
  pfosten() {
    this.tore = [[this.ab, this.teil > 1 ? 'ZEIT ' + (this.teil - 1) : 'START'], [this.bis, this.letzt ? 'ZIEL' : 'ZEIT ' + this.teil]].map(([i, t]) => { const [x, z, a] = this.quer(i, 0); return { x, z, a, t, y: this.hoehe(x, z), f: [-6, 6].map(e => { const [px, pz] = this.quer(i, e); return { x: px, z: pz, y: this.hoehe(px, pz) }; }) }; }); this.leit = [];
    for (const [, , a, e, s] of this.kehren) for (let i = a; i <= e; i += 4) { const [x, z] = this.quer(i, s * 6.4); if (this.strAb(x, z) > 5.4) this.leit.push({ x, z, y: this.hoehe(x, z) }); }
    // An Abhängen alle 24 m ein Pfosten auf der Talseite
    for (let i = this.ab + 8; i < this.bis - 8; i += 12) for (const s of [-1, 1]) { const [x, z] = this.quer(i, s * 6.4), [tx, tz] = this.quer(i, s * 17); if (this.strAb(x, z) > 5.4 && this.strAb(tx, tz) > 12 && this.hoehe(tx, tz) < this.strasse[i][2] - 5 && this.leit.every(q => Math.hypot(q.x - x, q.z - z) > 9)) this.leit.push({ x, z, y: this.hoehe(x, z) }); }
    const fest = (q, r, h) => { const k = key(q.x, q.z), t = { x: q.x, z: q.z, y: q.y, r, h, s: 0 }, l = this.bk.get(k); l ? l.push(t) : this.bk.set(k, [t]); }; for (const t of this.tore) for (const f of t.f) fest(f, 0.18, 6); for (const q of this.leit) fest(q, 0.05, 1);
  }
  draussen(x, z) { return Math.abs(x) > 1036 || z < 8 || z > RS - 8; }
  // Fernblick aus echten Höhen: feines Gitter für 10 km, grobes für 42 km
  fern(x, z) {
    const cx = clamp(x, -RHX, RHX), cz = clamp(z, 0, RS), R = Math.hypot(x - cx, z - cz), h = this.bilin(cx, cz); if (R < 0.01) return h; const [A, B] = this.fernB, g = Q => { const e = Q.r * Q.m / 2, a = clamp((x + e) / Q.r - 0.5, 0, Q.m - 1.001), b = clamp((z - RHX + e) / Q.r - 0.5, 0, Q.m - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * Q.m + i, H = Q.H; return (H[o] * (1 - u) + H[o + 1] * u) * (1 - v) + (H[o + Q.m] * (1 - u) + H[o + Q.m + 1] * u) * v; };
    const nah = ss(4700, 3900, Math.max(Math.abs(x), Math.abs(z - RHX))), k = nah > 0.999 ? g(A) : nah < 0.001 ? g(B) : mix(g(B), g(A), nah); return mix(h, k + this.N.fbm(x / 60, z / 60, 3) * 5, ss(0, 90, R));
  }
}
// Navi für die Straße: Es gibt nur einen Weg, also keine Wegsuche
export class PassNavi extends Navi {
  constructor(b) { super(b); this.gipfel = { art: 'gipfel', x: b.gipfel.x, z: b.gipfel.z, fertig: true }; this.laden = []; this.i = b.ab; }
  route(f, x, z) { const b = this.b, S = b.strasse; let [i, d] = b.stelle(x, z, this.i); if (d > 30) [i, d] = b.stelle(x, z, 0, S.length); this.i = i; const bis = b.letzt ? b.bis : S.length - 1; if (i >= bis) return [[x, z, this.oben(x, z), S[bis][3] + 2], S[bis]]; const W = S.slice(Math.min(bis, i + 2), bis + 1), k = Math.min(3, W.length - 1); W.unshift([x, z, this.oben(x, z), W[0][3] + Math.hypot(W[0][0] - x, W[0][1] - z)]); return W; }
  station() { return null; }
  bedarf(W) { const b = this.b; return super.bedarf(W) + (b.letzt ? 0 : b.restHm * 11.4 + b.rest * 2.35); }
}
