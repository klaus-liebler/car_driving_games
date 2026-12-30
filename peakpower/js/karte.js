// Karte der Bergregion: Übersicht mit Zielen zum Antippen und kleine Karte beim Fahren. Norden ist oben, wie beim Blick bergauf.
import { RHX, RS, RW } from './region.js';
const $ = i => document.getElementById(i), N = 697, FARBE = [[126, 158, 84], [70, 108, 62], [150, 146, 136], [128, 124, 120], [240, 245, 250], [190, 220, 238], [178, 170, 150], [118, 128, 88]];
const px = x => (RHX - x) / RS, pz = z => 1 - z / RS;
export class Karte {
  constructor(b) {
    this.b = b; const c = this.bild = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), I = g.createImageData(N, N), D = I.data, { H, W } = b;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = RW - 1 - i * 2, d = RW - 1 - j * 2, o = d * RW + a, q = (j * N + i) * 4, gx = (H[o - (a ? 2 : 0)] - H[o + (a < RW - 2 ? 2 : 0)]) / 6, gz = (H[o + (d < RW - 2 ? 2 * RW : 0)] - H[o - (d > 1 ? 2 * RW : 0)]) / 6; let s = (0.75 + gx * 0.55 - gz * 0.55) / Math.hypot(1, gx, gz); s = 0.45 + 0.75 * Math.max(0, Math.min(1, s)); if (Math.floor(H[o] / 25) !== Math.floor(H[d > 1 ? o - 2 * RW : o] / 25) || Math.floor(H[o] / 25) !== Math.floor(H[a > 1 ? o - 2 : o] / 25)) s *= 0.86; for (let k = 0; k < 3; k++) { let v = 0; for (let l = 0; l < 8; l++) v += FARBE[l][k] * W[o * 8 + l]; D[q + k] = v / 255 * s; } D[q + 3] = 255; }
    g.putImageData(I, 0, 0); g.strokeStyle = g.fillStyle = '#2f7fc4'; g.lineJoin = 'round'; for (const q of b.baeche) { g.lineWidth = q.k ? 2 : 3.4; g.beginPath(); for (let i = 0; i < q.n; i += 4) g.lineTo(px(q.P[i * 5]) * N, pz(q.P[i * 5 + 1]) * N); g.stroke(); } const s = b.see; g.beginPath(); for (let a = 0; a < 6.3; a += 0.1) { const x = Math.sin(a), z = Math.cos(a), R = s.r - b.imSee(s.x + x * s.r, s.z + z * s.r); g.lineTo(px(s.x + x * R) * N, pz(s.z + z * R) * N); } g.fill();
    g.strokeStyle = '#f3e2c0'; g.lineWidth = 4; for (const q of b.bruecken) { g.beginPath(); for (const e of [-1, 1]) g.lineTo(px(q.x - q.tz * q.hl * e * 1.3) * N, pz(q.z + q.tx * q.hl * e * 1.3) * N); g.stroke(); }
    const l = b.leben?.plan; if (l) { g.strokeStyle = '#2b2f33'; g.lineWidth = 1.6; for (const q of l.lifte) { g.beginPath(); for (const e of q.st) g.lineTo(px(e.x) * N, pz(e.z) * N); g.stroke(); g.fillStyle = '#2b2f33'; for (const e of q.st) g.fillRect(px(e.x) * N - 1.5, pz(e.z) * N - 1.5, 3, 3); } for (const [L, f, r] of [[l.huetten, '#7a3f1c', 3], [l.raeder, '#ffffff', 2], [l.pv.flatMap(q => q.t), '#1d3a78', 1.6]]) { g.fillStyle = f; for (const e of L) g.fillRect(px(e.x) * N - r, pz(e.z) * N - r, 2 * r, 2 * r); } }
    this.t = 0;
  }
  pfeil(g, x, y, w, r) { g.save(); g.translate(x, y); g.rotate(w); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.75, r * 0.8); g.lineTo(0, r * 0.4); g.lineTo(-r * 0.75, r * 0.8); g.closePath(); g.fillStyle = '#fff'; g.strokeStyle = '#10181c'; g.lineWidth = 2.5; g.stroke(); g.fill(); g.restore(); }
  spur(g, W, f, farbe) { if (!W) return; g.beginPath(); for (let i = 0; i < W.length; i += 3) g.lineTo(...f(W[i][0], W[i][1])); g.lineTo(...f(W[W.length - 1][0], W[W.length - 1][1])); g.lineJoin = 'round'; g.strokeStyle = '#10181ccc'; g.lineWidth = 6; g.stroke(); g.strokeStyle = farbe; g.lineWidth = 3; g.stroke(); }
  // Kleine Karte: Ausschnitt um das Auto, in Fahrtrichtung gedreht
  klein(dt, auto, orte, W, farbe) {
    if ((this.t -= dt) > 0) return; this.t = 0.1; const c = $('mini'), d = Math.min(2, devicePixelRatio || 1), S = Math.round(c.clientWidth * d); if (!S) return; if (c.width !== S) c.width = c.height = S; const g = c.getContext('2d'), m = 230, k = S / 2 / m, p = auto.p, w = Math.atan2(auto.f[0], auto.f[2]), co = Math.cos(w), si = Math.sin(w), f = (x, z) => { const a = p[0] - x, b = z - p[2]; return [S / 2 + (a * co + b * si) * k, S / 2 - (b * co - a * si) * k]; };
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#5b6a58'; g.fillRect(0, 0, S, S); g.save(); g.translate(S / 2, S / 2); g.rotate(w); g.scale(k * RS / N, k * RS / N); g.drawImage(this.bild, -px(p[0]) * N, -pz(p[2]) * N); g.restore(); g.save(); g.scale(1, 1); this.spur(g, W, f, farbe); g.restore();
    for (const o of orte) { let [x, y] = f(o.x, o.z); const a = x - S / 2, b = y - S / 2, l = Math.hypot(a, b), r = S / 2 - 8 * d; if (l > r) { if (!o.ziel) continue; x = S / 2 + a * r / l; y = S / 2 + b * r / l; } g.beginPath(); g.arc(x, y, (o.ziel ? 6 : 4.5) * d, 0, 7); g.fillStyle = o.farbe; g.fill(); g.lineWidth = 1.5 * d; g.strokeStyle = o.ziel ? '#fff' : '#10181c'; g.stroke(); }
    this.pfeil(g, S / 2, S / 2, 0, 8 * d);
  }
  // Große Karte: Bild, Route und Schaltflächen für alle Ziele
  gross(auto, orte, W, farbe, wahl) {
    const c = $('kBild'); c.width = c.height = 1000; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(this.bild, 0, 0, 1000, 1000); const f = (x, z) => [px(x) * 1000, pz(z) * 1000]; g.save(); this.spur(g, W, f, farbe); g.restore(); if (auto) { const [x, y] = f(auto.p[0], auto.p[2]); this.pfeil(g, x, y, -Math.atan2(auto.f[0], auto.f[2]), 17); }
    const L = $('kOrte'); while (L.children.length < orte.length) { const e = document.createElement('button'); e.append(document.createElement('i'), document.createElement('span')); L.append(e); } [...L.children].forEach((e, i) => { const o = orte[i]; e.hidden = !o; if (!o) return; e.className = o.art + (o.da ? ' da' : ''); e.style.left = px(o.x) * 100 + '%'; e.style.top = pz(o.z) * 100 + '%'; e.lastChild.textContent = o.text; e.setAttribute('aria-pressed', !!o.ziel); e.dataset.links = px(o.x) > 0.66 ? 1 : 0; e.onclick = () => wahl(o); });
  }
}
