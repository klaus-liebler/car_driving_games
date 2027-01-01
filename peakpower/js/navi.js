// Navigation: für jedes Ziel einmal rückwärts die besten Wege aller Stellen des Bergs berechnen.
// Danach kostet eine neue Route fast nichts, egal wohin man abkommt. Ohne Grafik, läuft auch in Node.
import { glatt as ss } from '../../car_driving_common/js/mathe.js';
export class Navi {
  constructor(berg) { this.b = berg; if (berg.strasse) return; const r = this.r = berg.raster(); 
    // Abstand zur Schluchtkante: zwei Zellen Rand kosten extra, damit Brücken gerade angefahren werden
    const ka = r.kante = new Uint8Array(r.n); for (let j = 2; j < r.h - 2; j++) for (let i = 2; i < r.w - 2; i++) { const o = j * r.w + i; if (!r.tw[o]) continue; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) ka[o + a + b * r.w] = 1; }
    if (berg.region) return; // große Karte: Felder erst bei Bedarf und häppchenweise, siehe suche() und arbeite()
    this.gipfel = { art: 'gipfel', x: berg.gipfel.x, z: berg.gipfel.z, ...this.feld(0, berg.L) }; this.laden = berg.lader.map(l => ({ art: 'laden', x: l.x, z: l.z, ...this.feld(l.x, l.z) })); r.mu = r.bk = r.zu = r.tw = r.kante = null; }
  // Neues Ziel aus einem oder mehreren Orten; fertig wird es Stück für Stück in arbeite(ms)
  suche(art, orte) { const f = { art, orte, x: orte[0].x, z: orte[0].z, name: orte[0].n }; f.lauf = this.rechne(f, orte.map(o => this.zelle(o.x, o.z))); (this.offen ||= []).push(f); return f; }
  arbeite(ms) { const bis = performance.now() + ms; while (this.offen?.length && performance.now() < bis) { const f = this.offen[this.offen.length - 1]; if (f.tot || f.lauf.next().done) { f.fertig = !f.tot; f.lauf = null; this.offen.pop(); } } }
  zelle(x, z) { const { R, x0, z0, w, h } = this.r, k = (v, m) => Math.max(0, Math.min(m, v)); return k(Math.round((z - z0) / R), h - 1) * w + k(Math.round((x - x0) / R), w - 1); }
  // Dijkstra vom Ziel aus gegen die Fahrtrichtung; dieselben Grenzen für Steigung und Querneigung wie Berg.suche
  feld(zx, zz) { const f = {}; for (const _ of this.rechne(f, [this.zelle(zx, zz)])); return f; }
  *rechne(f, start) {
    const { R, w, h, n, zu, Y, mu, bk, kante } = this.r, K = f.K = new Float32Array(n).fill(1e9), nach = f.nach = new Int32Array(n).fill(-1), fertig = new Uint8Array(n), H = [], HK = [], steil = this.b.region ? -0.52 : -0.7;
    const rein = (o, k) => { let i = H.length; H.push(o); HK.push(k); while (i) { const p = (i - 1) >> 1; if (HK[p] <= k) break; H[i] = H[p]; HK[i] = HK[p]; i = p; } H[i] = o; HK[i] = k; }, raus = () => { const r = H[0], o = H.pop(), k = HK.pop(), m = H.length; if (m) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= m) break; if (c + 1 < m && HK[c + 1] < HK[c]) c++; if (HK[c] >= k) break; H[i] = H[c]; HK[i] = HK[c]; i = c; } H[i] = o; HK[i] = k; } return r; };
    let zahl = 0; for (const z of start) { K[z] = 0; rein(z, 0); }
    while (H.length) { const o = raus(); if (fertig[o]) continue; fertig[o] = 1; if (!(++zahl & 1023)) yield; const oi = o % w, oj = (o - oi) / w;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const pi = oi - a, pj = oj - b; if (pi < 1 || pj < 1 || pi > w - 2 || pj > h - 2) continue; const p = pj * w + pi; if (zu[p] || fertig[p]) continue; if (a && b && !bk[o] && !bk[p] && (zu[p + a] || zu[p + b * w])) continue;
        const gx = bk[p] ? 0 : (Y[p + 1] - Y[p - 1]) / (2 * R), gz = bk[p] ? 0 : (Y[p + w] - Y[p - w]) / (2 * R), e = Math.hypot(a, b), l = R * e, s = (Y[o] - Y[p]) / l, q = Math.abs(gx * b - gz * a) / e, m = Math.min(mu[o], mu[p]); if (s > Math.min(0.62, m * 0.78 - 0.02) || s < steil || q > Math.min(0.42, m * 0.7)) continue;
        const c = K[o] + l * (1 + 9 * Math.max(0, s) ** 2 + (steil > -0.6 ? 14 * Math.max(0, -s - 0.3) ** 2 : 0) + q * 2.5 + (m < 0.4 ? 3 : 0) + (kante[p] && !bk[p] ? 4 : 0) + 0.9 - Math.min(0.9, m)); if (c < K[p]) { K[p] = c; nach[p] = o; rein(p, c); } } }
  }
  // Nächste befahrbare Stelle; abseits davon zeigt das Navi erst einmal dorthin zurück
  einstieg(f, x, z) { const { w, h, X, Z } = this.r, o = this.zelle(x, z); if (f.K[o] < 1e9) return o; const i0 = o % w, j0 = (o / w) | 0; let best = -1, k = 1e9; for (let j = Math.max(0, j0 - 14); j <= Math.min(h - 1, j0 + 14); j++) for (let i = Math.max(0, i0 - 14); i <= Math.min(w - 1, i0 + 14); i++) { const q = j * w + i; if (f.K[q] >= 1e9) continue; const c = Math.hypot(X(i) - x, Z(j) - z) * 6 + f.K[q] * 0.5; if (c < k) { k = c; best = q; } } return best; }
  station(x, z) { if (this.b.region) return this.ladeF?.fertig ? this.ladeF : null; let b = null, k = 1e9; for (const l of this.laden) { const o = this.einstieg(l, x, z); if (o >= 0 && l.K[o] < k) { k = l.K[o]; b = l; } } return b; }
  // Route als Punkte mit Restweg: [x, z, y, Meter bis zum Ziel]
  route(f, x, z) {
    const { w, X, Z } = this.r, b = this.b; let o = this.einstieg(f, x, z); if (o < 0) return null; const W = [[x, z]]; let k = 0; for (; o >= 0 && k < 6000; o = f.nach[o], k++) { const q = [X(o % w), Z((o / w) | 0)]; if (k || Math.hypot(q[0] - x, q[1] - z) > 6) W.push(q); }
    if (W.length > 2 && Math.hypot(W[1][0] - x, W[1][1] - z) < 2.5) W.splice(1, 1); { let e = f; const l = W[W.length - 1]; if (f.orte) for (const q of f.orte) if (Math.hypot(q.x - l[0], q.z - l[1]) < Math.hypot(e.x - l[0], e.z - l[1])) e = q; W.push([e.x, e.z]); W.ende = e; }
    for (let r = 0; r < 3; r++) for (let i = 1; i < W.length - 1; i++) for (const c of [0, 1]) W[i][c] = (W[i - 1][c] + 2 * W[i][c] + W[i + 1][c]) / 4;
    for (let i = 1; i < W.length; i++) { const p = W[i], q = b.brueckeBei(p[0], p[1], 9); if (q && Math.abs(q.a) < 9 && Math.abs(q.b) < q.q.hl + 7) { const e = 1 - ss(q.q.hl, q.q.hl + 9, Math.abs(q.b)); p[0] -= q.a * q.q.tx * e; p[1] -= q.a * q.q.tz * e; } }
    let s = 0; for (let i = W.length - 1; i >= 0; i--) { if (i < W.length - 1) s += Math.hypot(W[i + 1][0] - W[i][0], W[i + 1][1] - W[i][1]); W[i][2] = this.oben(W[i][0], W[i][1]); W[i][3] = s; } return W;
  }
  oben(x, z) { if (this.b.arena) return this.b.flaeche(x, z); const q = this.b.brueckeBei(x, z, 0.3); if (q) return q.q.y; const t = this.b.tiefe(x, z), h = this.b.hoehe(x, z); return t && t.d > 0 ? h + t.d : h; }
  // Energiebedarf in J je kg: Hubarbeit durch Wirkungsgrad, dazu Roll-, Luft- und Schlupfverluste je Meter (an Testfahrten geeicht)
  bedarf(W) { let e = 0; for (let i = 1; i < W.length; i++) { const d = W[i][2] - W[i - 1][2]; e += (d > 0 ? d * 11.4 : d * 4) + (W[i - 1][3] - W[i][3]) * 2.35; } return e; }
  sonne(W) { let s = 0, l = 0; for (let i = 1; i < W.length; i += 3) { s += this.b.sonneBei(W[i][0], W[i][1]); l++; } return l ? s / l : 1; }
  punkt(W, m) { const s0 = W[0][3]; for (let i = 1; i < W.length; i++) if (s0 - W[i][3] >= m) { const d = W[i - 1][3] - W[i][3] || 1, t = (m - (s0 - W[i - 1][3])) / d; return [W[i - 1][0] + (W[i][0] - W[i - 1][0]) * t, W[i - 1][1] + (W[i][1] - W[i - 1][1]) * t]; } const e = W[W.length - 1]; return [e[0], e[1]]; }
  // Was als Nächstes kommt: Brücke, Furt oder deutliche Kurve
  hinweis(W, weit = 160) {
    const N = Math.min(weit, W[0][3]), P = []; for (let m = 0; m <= N + 14; m += 4) P.push(this.punkt(W, m)); const r = i => Math.atan2(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
    for (let i = 0; i * 4 < N; i++) { const [x, z] = P[i]; if (i && this.b.brueckeBei(x, z, 0.5)) return { k: 'Brücke', m: i * 4 }; const t = this.b.tiefe(x, z); if (i && t && !t.b.lava && t.d > 0.04 && !this.b.brueckeBei(x, z, 2)) return { k: 'Furt', m: i * 4 };
      if (i >= 3 && i + 4 < P.length) { let d = r(i + 2) - r(i - 3); d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 0.75) return { k: d > 0 ? 'Links' : 'Rechts', m: i * 4 }; } }
    return null;
  }
}
