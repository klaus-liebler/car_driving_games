// Vulkanregion, Schritt 1: Kegel, Flusserosion, danach Krater, Lavaströme und Bäche (6-m-Raster). Ergebnis nach /tmp/v
import { rauschen, ss, mix, clamp } from '../../js/berg.js'; import fs from 'fs';
const M = 349, D = 6, S = (M - 1) * D, N = rauschen(313), n = M * M, h = new Float64Array(n), K = new Float64Array(n), X = i => i * D - S / 2, Z = j => j * D;
// h: Kammhöhe, r: Auslauf, R: Kraterradius, t: Kratertiefe, aktiv, kerbe: Richtung der Lücke im Kraterrand
export const VULKANE = [
  { n: 'Grünkuppe', x: -690, z: 600, h: 205, r: 300, R: 62, t: 26, kerbe: 2.2 },
  { n: 'Kesselberg', x: 560, z: 640, h: 265, r: 330, R: 92, t: 40, see: 1, kerbe: -1.9 },
  { n: 'Rauchhorn', x: -520, z: 1250, h: 335, r: 330, R: 50, t: 34, aktiv: 1, kerbe: 1.75 },
  { n: 'Schläfer', x: -170, z: 1830, h: 372, r: 340, R: 84, t: 46, kerbe: 3.6 },
  { n: 'Glutberg', x: 540, z: 1500, h: 468, r: 420, R: 74, t: 40, aktiv: 1, kerbe: -2.35 }];
const dw = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
  const o = j * M + i, x0 = X(i), z0 = Z(j); let s = 0, kk = 1; const p = 3.2;
  for (const g of VULKANE) { const dx = x0 - g.x, dz = z0 - g.z, d0 = Math.hypot(dx, dz), w = Math.atan2(dx, dz), d = Math.max(0, d0 * (1 + 0.13 * N.fbm(Math.cos(w) * 1.3 + g.x, Math.sin(w) * 1.3, 3)) + 40 * N.fbm(x0 / 200, z0 / 200, 3) * Math.min(1, d0 / 250)), bas = g.z * 0.05;
    // hohler Hang: oben steil, unten flach auslaufend; Rinnen strahlenförmig vom Gipfel
    const q = Math.max(0, d - g.R * 0.9), prof = Math.exp(-((q / g.r) ** 1.08)), rin = g.aktiv ? 5 : 11, ri = (Math.abs(N.fbm(Math.cos(w) * 3.4 + g.z, Math.sin(w) * 3.4 + d / 900, 4)) * 2 - 0.5) * rin * ss(0, 120, q) * ss(700, 260, q);
    s += Math.max(0, (g.h - bas) * prof + ri) ** p; if (d0 < 420) kk = Math.min(kk, g.aktiv ? 0.35 + d0 / 800 : 1); }
  const rd = Math.min(S / 2 - Math.abs(x0), S - z0, z0) + 130 * N.fbm(x0 / 230 + 20, z0 / 230, 3), wi = Math.atan2(x0, z0 - S / 2), rh = (105 + z0 * 0.04) * (1 + 0.9 * N.fbm(Math.cos(wi) * 2.4 + 3, Math.sin(wi) * 2.4, 3)), of = ss(150, 430, Math.hypot(x0 + 60, z0));
  s += Math.max(0, rh * of * Math.exp(-((Math.max(0, rd) / (120 + 50 * N.fbm(wi * 2, 3, 2))) ** 1.5))) ** p;
  const ma = s ** (1 / p); h[o] = z0 * 0.05 + ma + Math.min(1, ma / 160) * 34 * (N.grat(x0 / 300 + 2, z0 / 300, 4) - 0.5) + 12 * N.fbm(x0 / 150, z0 / 150, 4) + 4 * N.fbm(x0 / 40, z0 / 40, 3); K[o] = kk * (1 + 0.6 * N.fbm(x0 / 160 + 40, z0 / 160, 3)); }
const out = Math.round((-60 + S / 2) / D), rec = new Int32Array(n), A = new Float64Array(n), F = new Float64Array(n), ord = new Int32Array(n), off = [1, -1, M, -M, M + 1, M - 1, -M + 1, -M - 1], lg = (a, b) => { const q = Math.abs(a - b); return q === 1 || q === M ? 1 : 1.414; };
function route() {
  const heap = [], hk = [], done = new Uint8Array(n); let c = 0; const push = (o, k) => { let i = heap.length; heap.push(o); hk.push(k); while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; heap[i] = heap[p]; hk[i] = hk[p]; i = p; } heap[i] = o; hk[i] = k; }, pop = () => { const r = heap[0], o = heap.pop(), k = hk.pop(), m = heap.length; if (m) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= m) break; if (q + 1 < m && hk[q + 1] < hk[q]) q++; if (hk[q] >= k) break; heap[i] = heap[q]; hk[i] = hk[q]; i = q; } heap[i] = o; hk[i] = k; } return r; };
  rec.fill(-1); F[out] = h[out]; done[out] = 1; push(out, h[out]); while (heap.length) { const o = pop(); ord[c++] = o; const i = o % M; for (const q of off) { const p = o + q; if (p < 0 || p >= n || Math.abs(p % M - i) > 1 || done[p]) continue; done[p] = 1; F[p] = Math.max(h[p], F[o] + 1e-4); rec[p] = o; push(p, F[p]); } }
  for (let o = 0; o < n; o++) { if (o === out) continue; const i = o % M; let b = rec[o], s = (F[o] - F[b]) / lg(o, b); for (const q of off) { const p = o + q; if (p < 0 || p >= n || Math.abs(p % M - i) > 1) continue; const t = (F[o] - F[p]) / lg(o, p); if (t > s) { s = t; b = p; } } rec[o] = b; }
  A.fill(1); const L = Array.from(ord).sort((a, b) => F[a] - F[b]); for (let k = 0; k < n; k++) ord[k] = L[k]; for (let k = n - 1; k >= 0; k--) { const o = ord[k]; if (rec[o] >= 0) A[rec[o]] += A[o]; }
}
const k0 = 0.034, T = 0.6;
for (let it = 0; it < 34; it++) { route(); for (let k = 0; k < n; k++) { const o = ord[k]; if (o === out) continue; const r = rec[o], l = lg(o, r), f = k0 * K[o] * Math.sqrt(A[o]) / l; h[o] = (h[o] + f * h[r]) / (1 + f); const m = h[r] + T * D * l; if (h[o] > m) h[o] = m; } const t = h.slice(); for (let j = 1; j < M - 1; j++) for (let i = 1; i < M - 1; i++) { const o = j * M + i; h[o] += 0.13 * (t[o - 1] + t[o + 1] + t[o - M] + t[o + M] - 4 * t[o]); } }
route();
const at = (x, z) => { const a = clamp((x + S / 2) / D, 0, M - 1.001), b = clamp(z / D, 0, M - 1.001), i = a | 0, j = b | 0, u = a - i, v = b - j, o = j * M + i; return (h[o] * (1 - u) + h[o + 1] * u) * (1 - v) + (h[o + M] * (1 - u) + h[o + M + 1] * u) * v; };
// ---- Krater: Kamm auf einheitliche, leicht wellige Höhe, innen steil, Boden eben; Kerbe als Ausfluss ----
const kraft = []; for (const g of VULKANE) { let s = 0; for (let k = 0; k < 48; k++) s += at(g.x + Math.sin(k / 48 * 6.2832) * g.R, g.z + Math.cos(k / 48 * 6.2832) * g.R) / 48; g.kamm = s; const rim = w => s + 7 * N.fbm(Math.cos(w) * 1.7 + g.x, Math.sin(w) * 1.7 + 5, 3) * 2 - (g.see || g.aktiv ? 1 : 0.9) * g.t * 0.62 * Math.exp(-((dw(w, g.kerbe) / (g.aktiv ? 0.26 : 0.34)) ** 2)); g.boden = s - g.t; g.rim = rim;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const o = j * M + i, dx = X(i) - g.x, dz = Z(j) - g.z, d = Math.hypot(dx, dz); if (d > g.R + 130) continue; const w = Math.atan2(dx, dz), R = g.R * (1 + 0.1 * N.fbm(Math.cos(w) * 1.5 + 8, Math.sin(w) * 1.5 + g.z, 3)), y = rim(w); if (d <= R) { const t = d / R; h[o] = mix(g.boden, y, ss(0.5, 1, t) * 0.85 + 0.15 * t ** 6); } else { const k = ss(R + 110, R, d), auss = y - (d - R) * 0.5; h[o] = mix(h[o], Math.max(Math.min(h[o], y + 4), auss), k); } } }
// ---- Ströme: steilster Abstieg im gefluteten Gelände ab der Kerbe ----
route(); const spur = (x, z, max) => { let o = Math.round(z / D) * M + Math.round((x + S / 2) / D); const P = []; while (o >= 0 && P.length * D < max) { P.push(o); o = rec[o]; } return P; }, pt = o => [X(o % M), Z((o / M) | 0), +h[o].toFixed(2), A[o]];
const G = Object.fromEntries(VULKANE.map(g => [g.n, g])), kerb = (g, f, w = g.kerbe) => [g.x + Math.sin(w) * g.R * f, g.z + Math.cos(w) * g.R * f];
const E = { lava: [], wasser: [] }; for (const [g, l, w] of [[G.Glutberg, 1150], [G.Rauchhorn, 800], [G.Glutberg, 900, 1.2]]) { const P = spur(...kerb(g, w === undefined ? 0.45 : 1.9, w), l); E.lava.push({ n: g.n, seite: w !== undefined, P: P.map(pt) }); }
E.wasser.push({ n: 'Kesselbach', P: spur(...kerb(G.Kesselberg, 0.5), 5000).map(pt) }); E.wasser.push({ n: 'Riesenbach', P: spur(...kerb(G['Schläfer'], 1.6), 5000).map(pt) });
E.vulkane = VULKANE.map(({ rim, ...g }) => g); fs.writeFileSync('/tmp/v/h.f32', Buffer.from(new Float32Array(h).buffer)); fs.writeFileSync('/tmp/v/strom.json', JSON.stringify(E));
console.log(VULKANE.map(g => `${g.n} Kamm ${g.kamm.toFixed(0)}`).join(' | ')); for (const k of ['lava', 'wasser']) for (const q of E[k]) console.log(k, q.n, q.P.length * D, 'm', q.P[0].slice(0, 3), q.P[q.P.length - 1].slice(0, 3));
// Übersichtsbild
{ const B = Buffer.alloc(n * 3); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const o = j * M + i, gx = (h[Math.min(n - 1, o + 1)] - h[Math.max(0, o - 1)]) / 12, gz = (h[Math.min(n - 1, o + M)] - h[Math.max(0, o - M)]) / 12, l = clamp((0.75 + gx * 0.6 - gz * 0.5) / Math.hypot(1, gx, gz), 0, 1), q = ((M - 1 - j) * M + (M - 1 - i)) * 3, t = clamp(h[o] / 470, 0, 1); B[q] = l * (90 + 160 * t); B[q + 1] = l * (150 + 50 * t); B[q + 2] = l * (80 + 110 * t); } const mal = (P, c) => { for (const [x, z] of P) { const i = Math.round((x + S / 2) / D), j = Math.round(z / D), q = ((M - 1 - j) * M + (M - 1 - i)) * 3; B.set(c, q); } }; for (const q of E.wasser) mal(q.P, [40, 120, 255]); for (const q of E.lava) mal(q.P, [255, 60, 0]); fs.writeFileSync('/tmp/v/m.ppm', Buffer.concat([Buffer.from(`P6\n${M} ${M}\n255\n`), B])); }
