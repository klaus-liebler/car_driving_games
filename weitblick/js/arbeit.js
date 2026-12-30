// Hintergrundprozess: rechnet Geländekacheln und Bäume, damit das Bild nicht stockt.
import { Welt, glatt, klemm, rausch, fbm, rand, HALB } from './netz.js';
let W = null;
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) self.onmessage = e => { const d = e.data; if (d.saat !== undefined) { W = new Welt(d.saat); postMessage({ bereit: 1 }); return; } const r = d.art === 'baum' ? baeume(d) : kachel(d); postMessage(r, r.t); };
// Kachel: Position, Normale, Gewichte (Wald, Fels, Schnee, Feld). Unter der Fahrbahn liegt das Gelände tiefer.
export function kachel({ id, x0, z0, g, n }, w = W) {
  const m = n + 3, st = g / n, H = new Float32Array(m * m), D = new Float32Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const x = x0 + (i - 1) * st, z = z0 + (j - 1) * st; H[j * m + i] = w.hoehe(x, z); D[j * m + i] = w.rd; }
  const k = n + 1, R = k * 4, P = new Float32Array((k * k + R) * 3), N = new Int8Array((k * k + R) * 4), G = new Uint8Array((k * k + R) * 4); let o = 0; const ein = (i, j, tief) => {
    const q = (j + 1) * m + i + 1, x = i * st, z = j * st, h = H[q], d = D[q], nx = H[q - 1] - H[q + 1], nz = H[q - m] - H[q + m], ny = 2 * st, l = Math.hypot(nx, ny, nz), X = x0 + x, Z = z0 + z, sl = 1 - ny / l, b = w.bewuchs(X, Z, h), ab = d < Math.max(6, st * 0.8) ? 0.45 + st * 0.05 + (d < 0 ? st * 0.02 : 0) : 0;
    P[o * 3] = x; P[o * 3 + 1] = h - ab - tief; P[o * 3 + 2] = z; N[o * 4] = nx / l * 127; N[o * 4 + 1] = ny / l * 127; N[o * 4 + 2] = nz / l * 127;
    const wo = (rausch(X * 0.01, Z * 0.01) - 0.5), fels = glatt(0.13, 0.26, sl + wo * 0.07 + glatt(900, 1500, h) * 0.1), schnee = glatt(1150, 1420, h + wo * 260 - sl * 700); G[o * 4] = 255 * b.wald * (d < 14 ? glatt(4, 14, d) : 1); G[o * 4 + 1] = 255 * fels * glatt(1, 9, d); G[o * 4 + 2] = 255 * schnee; G[o * 4 + 3] = 255 * b.feld * glatt(5, 12, d) * glatt(0.06, 0.02, sl); o++; };
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) ein(i, j, 0); const s = 4 + st * 1.2; for (let i = 0; i < k; i++) ein(i, 0, s); for (let i = 0; i < k; i++) ein(i, n, s); for (let i = 0; i < k; i++) ein(0, i, s); for (let i = 0; i < k; i++) ein(n, i, s);
  return { art: 'kachel', id, P, N, G, t: [P.buffer, N.buffer, G.buffer] };
}
export const kachelIndex = n => { const k = n + 1, I = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * k + i, b = a + k; (i + j) & 1 ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, b + 1, a + 1, a, b, b + 1); } const S = k * k, e = (a, b, f) => { for (let i = 0; i < n; i++) { const p = a(i), q = a(i + 1), r = S + b * k + i, t = r + 1; f ? I.push(p, q, r, q, t, r) : I.push(p, r, q, q, r, t); } }; e(i => i, 0, 1); e(i => n * k + i, 1, 0); e(i => i * k, 2, 0); e(i => i * k + n, 3, 1); return I; };
// Bäume einer Zelle: x, y, z, Größe, Art (0-2 Tanne, 3-6 Laub), Zufall
export function baeume({ id, x0, z0, g, d }, w = W) {
  const r = rand((x0 * 73856093 ^ z0 * 19349663) >>> 0), O = [], st = 11 / Math.sqrt(d); for (let j = 0; j * st < g; j++) for (let i = 0; i * st < g; i++) { const x = x0 + (i + r()) * st, z = z0 + (j + r()) * st, q = r(), a = r(), v = r(); const b0 = w.bewuchs(x, z, 300).wald; if (b0 < 0.05 && q > 0.012) continue; const h = w.hoehe(x, z), rd = w.rd; if (rd < 7) continue; const b = w.bewuchs(x, z, h); let ok = q < b.wald * 0.8 * (rd < 16 ? 0.5 : 1); if (!ok) ok = q < 0.006 && rd > 12 && !w.ortBei(x, z); if (!ok || h < w.see.y + 1.2) continue; const h2 = w.hoehe(x + 5, z), h3 = w.hoehe(x, z + 5); if (Math.hypot(h2 - h, h3 - h) > 5.5 || h > 1330) continue; const nadel = glatt(330, 620, h + (fbm(x * 0.004, z * 0.004, 2) - 0.45) * 380); const art = v < Math.max(0.3, nadel) ? Math.floor(a * 3) : [4, 6, 4, 6, 4, 6, 5, 3][Math.floor(a * 8)]; O.push(x - x0, h - 0.25, z - z0, art < 3 ? 0.7 + r() * 0.55 : (0.75 + r() * 0.6), art, a * 7 % 1); }
  // Alleebäume und einzelne Bäume an Landstraßen
  const F = Float32Array.from(O); return { art: 'baum', id, F, t: [F.buffer] };
}
