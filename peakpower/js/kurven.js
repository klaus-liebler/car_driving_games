// Kurvenassistent für die Passstraßen: empfohlenes Tempo je Straßenpunkt, die nächste Kurve und wie dringend gebremst werden muss. Ohne Grafik, läuft auch in Node.
// Ideallinie: von außen anfahren, innen am Scheitel vorbei, außen heraus. Kleinste Krümmung innerhalb der Fahrbahn, erst grob, dann immer feiner gerechnet
export function ideallinie(S, breit = 3) {
  const n = S.length, N = S.map((_, i) => { const p = S[Math.max(0, i - 2)], q = S[Math.min(n - 1, i + 2)], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; }); let I = [], A = [];
  for (const s of [16, 8, 4, 2]) {
    const J = []; for (let i = 0; i < n - 1; i += s) J.push(i); J.push(n - 1); const a = J.map(i => { if (!I.length) return 0; let k = Math.min(I.length - 2, i / (s * 2) | 0); while (k > 0 && I[k] > i) k--; return A[k] + (A[k + 1] - A[k]) * Math.min(1, (i - I[k]) / (I[k + 1] - I[k])); }), P = J.map((i, k) => [S[i][0] + N[i][0] * a[k], S[i][1] + N[i][1] * a[k]]), m = J.length;
    for (let r = 0; r < 160; r++) { const D = P.map((p, k) => { if (!k || k === m - 1) return [0, 0, 0]; const q = P[k - 1], z = P[k + 1], h = (Math.hypot(p[0] - q[0], p[1] - q[1]) + Math.hypot(z[0] - p[0], z[1] - p[1])) / 2; return [q[0] - 2 * p[0] + z[0], q[1] - 2 * p[1] + z[1], 1 / Math.max(0.5, h) ** 3]; });
      for (let k = 2; k < m - 2; k++) { const M = N[J[k]], u = D[k - 1], v = D[k], w = D[k + 1]; let g = 0; for (const c of [0, 1]) g += (u[c] * u[2] - 2 * v[c] * v[2] + w[c] * w[2]) * M[c]; const d = Math.max(-breit, Math.min(breit, a[k] - g / (u[2] + 4 * v[2] + w[2]))) - a[k]; a[k] += d; for (const c of [0, 1]) { const e = M[c] * d; P[k][c] += e; u[c] += e; v[c] -= 2 * e; w[c] += e; } } }
    I = J; A = a;
  }
  const L = S.map((q, i) => { const k = Math.min(I.length - 2, i >> 1), t = Math.min(1, (i - I[k]) / (I[k + 1] - I[k])), a = A[k] + (A[k + 1] - A[k]) * t; return [q[0] + N[i][0] * a, q[1] + N[i][1] * a, q[2], q[3], a]; });
  for (let r = 0; r < 2; r++) for (let i = 1; i < n - 1; i++) for (const c of [0, 1]) L[i][c] = (L[i - 1][c] + 2 * L[i][c] + L[i + 1][c]) / 4; return L;
}
const G = 9.81, KURVE = 0.8, BREMSE = 0.88, BEREIT = 1.4, // Anteil der Haftung im Bogen, Anteil der gemessenen Vollbremsung, Sekunden Vorwarnung
  dreh = d => Math.atan2(Math.sin(d), Math.cos(d));
export class Kurven {
  // Reserve gegenüber der Haftgrenze: Kurventempo und Bremsweg sind auch für normale Fahrer zu schaffen
  constructor(b, s, vmax = s.vmax) {
    const S = this.S = b.strasse, I = b.ideal ||= ideallinie(S), n = S.length, haft = 0.78 * s.griff, mu = haft * KURVE, ab = s.abtrieb || 0; this.vmax = vmax; this.s = s;
    const w = S.map((_, i) => { if (i < 4 || i > n - 5) return 0; const p = I[Math.max(0, i - 4)], r = I[Math.min(n - 1, i + 4)], q = I[i]; return dreh(Math.atan2(r[0] - q[0], r[1] - q[1]) - Math.atan2(q[0] - p[0], q[1] - p[1])) / Math.max(1, Math.hypot(r[0] - p[0], r[1] - p[1]) / 2); });
    this.v = Float32Array.from(w, k => { k = Math.max(1e-4, Math.abs(k)); const e = k - mu * ab; let v = Math.sqrt(mu * G / Math.max(e, 1e-5)); if (ab * v * v > 8) v = Math.sqrt(mu * (G + 8) / k); return Math.min(vmax * 1.2, v); });
    // Zusammenhängende Stücke gleicher Richtung, in denen das Tempo wirklich begrenzt ist
    const K = this.K = []; let c = null; const zu = () => { if (c && Math.abs(c.w) > 0.2) { while (c.a < c.t && this.v[c.a] > c.v * 1.4 + 1) c.a++; K.push(c); } c = null; }; this.bremsprofil(w, haft, ab);
    for (let i = 0; i < n; i++) { const eng = this.v[i] < vmax * 0.93, d = Math.sign(w[i]); if (c && (d !== c.d && Math.abs(w[i]) > 0.004 || i - c.e > 4)) zu(); if (!eng) continue; const l = i ? S[i - 1][3] - S[i][3] : 0; if (!c) c = { a: i, e: i, t: i, d, w: 0, v: 1e9 }; c.e = i; c.w += w[i] * l; if (this.v[i] <= c.v + 0.3) { c.t = i; c.v = Math.min(c.v, this.v[i]); } } zu();
  }
  // Höchsttempo je Punkt, von dem aus die Kurven dahinter mit kräftigem Bremsen noch passen. Verzögerung wie im Spiel gemessen (bremsweg.mjs): Reifen, Anpressdruck, Luft und Steigung, im Bogen bleibt weniger fürs Bremsen
  bremsprofil(w, haft, ab) {
    const S = this.S, s = this.s, n = S.length, B = this.B = Float32Array.from(this.v), D = this.S1 = new Float32Array(n), y = i => S[Math.max(0, Math.min(n - 1, i))][2];
    for (let i = n - 2; i >= 0; i--) { const v = B[i + 1], l = S[i][3] - S[i + 1][3], N = G + Math.min(8, ab * v * v), q = Math.min(0.9, Math.abs(w[i]) * v * v / (haft * N)), st = (y(i + 5) - y(i - 5)) / Math.max(4, S[Math.max(0, i - 5)][3] - S[Math.min(n - 1, i + 5)][3]); D[i] = st;
      const a = Math.max(2, (Math.min(s.brems || 8, haft * N * 0.95 * Math.sqrt(1 - q * q)) + (s.luft || 0.006) * v * v + G * st) * BREMSE); B[i] = Math.min(this.v[i], Math.sqrt(v * v + 2 * a * l)); }
  }
  // Tempo am Ende des Bremsens, das bei Punkt k läuft
  tal(k) { const B = this.B; while (k < B.length - 1 && B[k + 1] < B[k] - 0.01) k++; return B[k]; }
  // Nächste Kurve ab Straßenpunkt i: m bis zum Anfang (0: mittendrin), kmh: Empfehlung. null: nichts mehr zu bremsen
  naechste(i) { const c = this.K.find(q => q.t >= i); return c ? { k: (Math.abs(c.w) > 2.1 ? 'Kehre ' : '') + (c.d > 0 ? 'links' : 'rechts'), m: Math.max(0, this.S[i][3] - this.S[c.a][3]), kmh: Math.max(10, Math.floor(c.v * 3.6 / 5) * 5) } : null; }
  // Bremszonen voraus als [Bereitschaft, Bremspunkt, Ende] in m bis zum Ziel, also fest auf der Straße. Fährt die Strecke in Gedanken ab: mit dem jetzigen Tempo und Gas bis zum ersten Bremspunkt, danach zügig weiter
  zonen(i, v, gas = 0, weit = 420) {
    const S = this.S, B = this.B, s = this.s, Z = [], zieh = 0.75 * s.griff * G; let u = Math.max(v, 0.5), z = null; const nutz = () => { if (z && z.v - z.u > 0.8 + 0.06 * z.v) Z.push([z.a + z.v * BEREIT, z.a, z.e, z.v]); };
    for (let k = i; k < S.length - 1 && S[i][3] - S[k][3] < weit; k++) {
      if (u >= B[k] - 0.02 && B[k + 1] < B[k] - 0.01) { if (!z || z.l - S[k][3] > 7) { nutz(); z = { a: S[k][3], e: S[k][3], v: Math.max(u, B[k]) }; } z.l = S[k + 1][3]; if (B[k] - this.tal(k) > 1.2) z.e = S[k + 1][3]; z.u = B[k + 1]; u = B[k + 1]; continue; }
      const g = Math.min(s.acc, s.kw / Math.max(u, 1.5), zieh) * (z ? 0.9 : gas) - G * this.S1[k] - (s.luft || 0.006) * u * u - 0.05 * u; u = Math.min(this.vmax, B[k + 1], Math.sqrt(Math.max(0.25, u * u + 2 * Math.max(0, g) * (S[k][3] - S[k + 1][3]))));
    } nutz();
    // Ruhige Grenzen: ein Bremspunkt wandert erst, wenn er sich um mehr als eine Pfeillänge verschiebt
    for (const q of Z) { const o = this.alt?.find(p => Math.abs(p[2] - q[2]) < 9); if (o) { if (Math.abs(o[1] - q[1]) < 3) q[1] = o[1]; if (Math.abs(o[0] - q[0]) < 5) q[0] = o[0]; } } return this.alt = Z;
  }
  // 0 frei, 1 bremsbereit, 2 bremsen
  static farbe(Z, rest) { let f = 0; for (const q of Z) if (rest <= q[1] && rest > q[2]) return 2; else if (rest <= q[0] && rest > q[1]) f = 1; return f; }
}
