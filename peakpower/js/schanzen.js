// Natürliche Sprungschanzen: eine Felsrampe am Ufer tiefer Bäche, davor ein freier Anlauf, drüben ein sanfter Aufsprung.
// Schnelle Fahrzeuge kommen so ohne Brücke hinüber, langsame landen im Bach. Ohne Grafik, läuft auch in Node.
import { glatt as ss, klemm as clamp, mix } from '../../car_driving_common/js/mathe.js';
const LR = 11, AN = 46, AUF = 34, BR = 3.4; // Rampe, Anlauf, Aufsprung, halbe Breite in m
const SAG = (b, q, a, l) => [q.x + q.tx * a + q.nx * l, q.z + q.tz * a + q.nz * l];
// Stellen entlang der tiefen Bäche: Mitte, Bachrichtung t, Sprungrichtung n, halbe Breite w
function* ufer(b) {
  if (!b.region) { for (const c of b.baeche) if (c.tief) for (let x = -190; x <= 190; x += 5) { const g = (c.zc(x + 1) - c.zc(x - 1)) / 2, l = Math.hypot(1, g); yield { b: c, x, z: c.zc(x), tx: 1 / l, tz: g / l, nx: -g / l, nz: 1 / l, w: b.bw(c, x) }; } return; }
  for (const c of b.baeche) for (let i = 6; i < c.n - 14; i += 4) { const P = c.P, o = i * 5; if (P[o + 4] < 0.9) continue; const dx = P[o + 15] - P[o - 15], dz = P[o + 16] - P[o - 14], l = Math.hypot(dx, dz) || 1; for (const s of [1, -1]) yield { b: c, x: P[o], z: P[o + 1], tx: dx / l * s, tz: dz / l * s, nx: -dz / l * s, nz: dx / l * s, w: P[o + 3] }; }
}
// Ausgleichsgerade durch Punkte [l, y]
function gerade(P) { let a = 0, y = 0; for (const p of P) { a += p[0]; y += p[1]; } a /= P.length; y /= P.length; let u = 0, v = 0; for (const p of P) { u += (p[0] - a) * (p[1] - y); v += (p[0] - a) ** 2; } const m = u / v; return { m, y0: y - m * a, f: Math.sqrt(P.reduce((s, p) => s + (p[1] - y - m * (p[0] - a)) ** 2, 0) / P.length) }; }
function pruefe(b, q) {
  const w = q.w, h = l => b.hoehe(...SAG(b, q, 0, l)), K = -(w + 1), F = w + 1.6, A = [], Z = []; for (let l = K - LR - AN; l <= K - 1; l += 3) A.push([l, h(l)]); for (let l = F + 1; l <= F + AUF; l += 3) Z.push([l, h(l)]);
  const a = gerade(A), z = gerade(Z); a.m = clamp(a.m, -0.12, 0.16); z.m = clamp(z.m, -0.2, 0.24); a.y0 = A.reduce((s, p) => s + p[1] - a.m * p[0], 0) / A.length; z.y0 = Z.reduce((s, p) => s + p[1] - z.m * p[0], 0) / Z.length;
  const y1 = a.y0 + a.m * K, y2 = z.y0 + z.m * F, hub = clamp(y2 + 0.7 - y1, 2.1, 9); if (hub > 2.7 || y2 < y1 - 3.5 || a.f > 1.6 || z.f > 1.8) return null;
  // Anlauf und Aufsprung dürfen quer nicht zu schräg liegen
  let schief = 0, n = 0; for (let l = K - LR - AN; l <= F + AUF; l += 5) if (l < K || l > F) { const k = Math.abs(b.hoehe(...SAG(b, q, 5, l)) - b.hoehe(...SAG(b, q, -5, l))) / 10; if (k > 0.42) return null; schief += k; n++; } schief /= n; if (schief > 0.26) return null;
  // Freie Bahn: keine Brücke, kein anderer Bach, nicht auf der Spur des Navis, nicht am Rand, kein Bauwerk
  for (let l = K - LR - AN; l <= F + AUF; l += 4) for (const s of [-4, 0, 4]) { const [x, y] = SAG(b, q, s, l); if (b.draussen(x, y) || b.region && b.seeBei(x, y, 12)) return null; if (l < K - 2 || l > F + 2) { const t = b.tiefe(x, y); if (t && t.d > 0) return null; } if (b.leben) for (let i = -8; i <= 8; i += 8) for (let j = -8; j <= 8; j += 8) if (b.leben.G.get(Math.floor((x + i) / 16) + 5000 * Math.floor((y + j) / 16))?.length) return null; for (const m of b.lader || []) if (Math.hypot(m.x - x, m.z - y) < 14) return null; }
  for (const p of b.bruecken) if (Math.hypot(p.x - q.x, p.z - q.z) < 26) return null; let nah = 1e9; if (b.spur) { for (const p of b.spur) nah = Math.min(nah, Math.hypot(p[0] - q.x, p[1] - q.z)); if (nah < 16) return null; } else nah = 40;
  return { ...q, K, F, am: a.m, ay: a.y0, zm: z.m, zy: z.y0, hub, y: y1 + hub, preis: a.f * 1.3 + z.f + Math.max(0, hub - 2.1) * 2 + Math.max(0, nah - 30) * 0.012 + Math.abs(a.m) * 2 + schief * 5 };
}
export function schanzenPlanen(b, max = 2, weit = 90) { const L = []; for (const q of ufer(b)) { const p = pruefe(b, q); if (p) L.push(p); } L.sort((p, q) => p.preis - q.preis); const A = []; for (const p of L) { if (A.filter(q => q.b === p.b).length >= max || A.some(q => Math.hypot(q.x - p.x, q.z - p.z) < weit)) continue; A.push(p); } return A; }
// Gelände und Untergrund formen. Gibt die freizuräumenden Kreise [x, z, Radius] zurück
export function schanzenBauen(b, L) {
  const { H, W, N } = b, weg = []; b.schanzen = L; for (const q of L) {
    b.gebiet(q.x, q.z, q.w + LR + AN + 14, (x, z, o) => {
      const dx = x - q.x, dz = z - q.z, a = dx * q.tx + dz * q.tz, l = dx * q.nx + dz * q.nz, s = Math.abs(a) + 0.5 * N.n(x / 5, z / 5); if (l < q.K - LR - AN - 8 || l > q.F + AUF + 8 || s > 12) return; const alt = H[o]; let y = null, k = 0;
      if (l <= q.K + 0.6) { const t = clamp((l - q.K + LR) / LR, 0, 1), r = q.hub * t ** 1.6, breit = BR + 0.6 * r; y = q.ay + q.am * Math.min(l, q.K) + r + 0.06 * N.n(x / 3, z / 3); k = (1 - ss(BR + 0.2, breit + 2.2 + r * 0.9, s)) * ss(q.K - LR - AN - 8, q.K - LR - AN + 10, l);
        if (t > 0.02 && s < breit + 1.6) { const f = ss(0.02, 0.3, t) * (1 - ss(breit, breit + 1.6, s)); for (let i = 0; i < 8; i++) W[o * 8 + i] = Math.round(W[o * 8 + i] * (1 - f) + (i === 3 ? 200 : i === 7 ? 55 : 0) * f); } }
      else if (l >= q.F - 0.4) { y = q.zy + q.zm * Math.max(l, q.F); k = (1 - ss(BR + 1.4, BR + 6, s)) * (1 - ss(q.F + AUF - 12, q.F + AUF + 6, l)); }
      if (y !== null && k > 0) H[o] = mix(alt, y, k);
    });
    for (let l = q.K - LR - AN; l <= q.F + AUF; l += 4) if (l < q.K + 2 || l > q.F - 2) weg.push([...SAG(b, q, 0, l), 5.2]); else weg.push([...SAG(b, q, 0, l), 3.5]);
  } return weg;
}
