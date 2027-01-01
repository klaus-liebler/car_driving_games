// Bergen nach Überschlag oder Absaufen: Das Fahrzeug schwebt wie von Geisterhand an eine freie, sichere Stelle in der Nähe.
// Regel: Die neue Stelle liegt nie höher als der Punkt, an dem es zuletzt normal auf den Rädern stand (kein Höhengewinn).
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const RUND = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [Math.sin(i * Math.PI / 4), Math.cos(i * Math.PI / 4)]);

// Freie Stelle: trocken, eben genug, kein Fels, Baum, Bauwerk, Tier oder Brücke im Weg
export function frei(a, x, z, eben, dir = 0) {
  const b = a.b, s = a.s, R = s.l + 0.75, h = b.hoehe(x, z); if (b.draussen(x, z) || b.draussen(x + 6, z) || b.draussen(x - 6, z) || b.draussen(x, z + 6) || b.draussen(x, z - 6)) return false;
  const nass = (x, z) => { const w = b.tiefe(x, z); return w && w.d > 0.05; }; if (nass(x, z) || b.brueckeBei(x, z, R + 0.8)) return false; const g = b.boden(x, z); if (g.lage === 5 && !b.vulkan) return false;
  let nx = 0, nz = 0; for (const [i, j] of RUND) { const y = b.hoehe(x + i * 2, z + j * 2); nx -= (y - h) * i; nz -= (y - h) * j; } nx /= 8; nz /= 8; if (1 / Math.hypot(1, nx, nz) < eben) return false;
  for (const [i, j] of RUND) for (const r of [R * 0.55, R]) { const X = x + i * r, Z = z + j * r, y = b.hoehe(X, Z); if (nass(X, Z) || b.flaeche(X, Z) - y > 0.12 || Math.abs(y - (h - (nx * i + nz * j) * r)) > 0.55) return false; }
  for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) for (const q of b.steineBei(x + i * 3, z + j * 3)) if (Math.hypot(q.x - x, q.z - z) < q.R + R * 0.85) return false;
  for (const t of b.baeumeBei(x, z, [])) if (Math.hypot(t.x - x, t.z - z) < t.r + R) return false;
  const L = b.leben; if (L) { for (const w of L.W || []) if (Math.hypot(w.x - x, w.z - z) < (w.T?.nah || 1) + R + 1) return false; let hit = false; for (const d of [dir, dir + 0.8, dir + 1.57, dir + 2.36]) { L.halt({ p: [x, h + s.rad + s.hub * 0.6, z], f: [Math.sin(d), 0, Math.cos(d)], u: [0, 1, 0], s }, () => { hit = true; }); if (hit) return false; } }
  return true;
}
// Blickrichtung: möglichst wie gewünscht, aber nicht ins Wasser, gegen Fels oder in einen Abgrund
function blick(a, x, z, dir) {
  const b = a.b; for (const d of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.7, -2.7, 3.14]) { const w = dir + d, sx = Math.sin(w), sz = Math.cos(w); let y = b.hoehe(x, z), gut = true; for (let r = 1.5; r <= 9 && gut; r += 1.5) { const X = x + sx * r, Z = z + sz * r, h = b.hoehe(X, Z), t = b.tiefe(X, Z); if (Math.abs(h - y) > 0.95 || t && t.d > a.s.watt * 0.7 || b.flaeche(X, Z) - h > 0.6 && !b.brueckeBei(X, Z)) gut = false; y = h; } if (gut) return w; } return dir;
}
// Nächste freie Stelle zu x, z auf höchstens yMax: [x, z, Richtung] oder null
export function stelleFinden(a, x, z, yMax, dir) {
  const b = a.b, S = b.strasse; yMax += 0.02;
  if (S) { const [i0] = b.stelle(x, z, a.st ?? b.ab, 400), i1 = Math.min(i0, a.gut?.[4] ?? i0); for (let i = i1; i > Math.max(0, i1 - 160); i--) if (S[i][2] <= yMax + 0.05) { const [X, Z, d] = b.quer(i, 0); if (!b.teilBei?.(X, Z, 4) && b.steineBei(X, Z).every(q => Math.hypot(q.x - X, q.z - Z) > q.R + 2)) return [X, Z, d]; } return null; }
  // Offene Region: nur Stellen, von denen ein Weg weiterführt (nicht wieder in den Krater), dafür darf es auch ein Stück höher sein
  if (b.erreichbar) { const K = []; for (let r = 0; r <= 130; r += r < 12 ? 1.5 : 3) { const n = r ? Math.max(8, Math.round(r * 1.4)) : 1; for (let k = 0; k < n; k++) { const w = k / n * Math.PI * 2 + r, X = x + Math.sin(w) * r, Z = z + Math.cos(w) * r; if (!b.draussen(X, Z) && b.erreichbar(X, Z)) K.push([r + 2.5 * Math.max(0, b.hoehe(X, Z) - yMax), X, Z]); } } K.sort((p, q) => p[0] - q[0]); for (const eben of [0.94, 0.87, 0.78]) for (const [, X, Z] of K) if (frei(a, X, Z, eben, dir)) return [X, Z, blick(a, X, Z, dir)]; }
  const y0 = b.hoehe(x, z), K = []; for (let r = 0; r <= 70; r += r < 12 ? 1.5 : 3) { const n = r ? Math.max(8, Math.round(r * 1.4)) : 1; for (let k = 0; k < n; k++) { const w = k / n * Math.PI * 2 + r, X = x + Math.sin(w) * r, Z = z + Math.cos(w) * r, y = b.hoehe(X, Z); if (y <= yMax) K.push([r + 2.5 * Math.max(0, y - y0) + 0.8 * Math.max(0, y0 - y), X, Z]); } } K.sort((p, q) => p[0] - q[0]);
  let wege = 0, not = null, ra = null; for (const eben of [0.94, 0.87, 0.78]) { for (const [, X, Z] of K) { if (!frei(a, X, Z, eben, dir)) continue; let d = blick(a, X, Z, dir);
    // Auf den Bergen zählt nur eine Stelle, von der aus es einen Weg nach oben gibt
    if (!b.region && b.suche) { if (++wege > 4) return not; ra ||= b.raster?.(); const W = b.suche(X, Z, false, 0, b.L, ra); if (!W?.length) { not ||= [X, Z, d]; continue; } const q = W.find(p => Math.hypot(p[0] - X, p[1] - Z) > 5) || W[W.length - 1]; d = blick(a, X, Z, Math.atan2(q[0] - X, q[1] - Z)); } return [X, Z, d]; } if (not) return not; }
  return not;
}

// Drehung von (u0, f0) nach (u1, f1) als Achse und Winkel
function drehung(u0, f0, u1, f1) { const A = [cross(f0, u0), u0, f0], B = [cross(f1, u1), u1, f1], c = klemm((dot(A[0], B[0]) + dot(A[1], B[1]) + dot(A[2], B[2]) - 1) / 2, -1, 1), w = Math.acos(c); if (w < 1e-3) return [[0, 1, 0], 0]; let n = [0, 0, 0]; if (w < 3.1) for (let i = 0; i < 3; i++) n = add(n, cross(A[i], B[i])); else for (let i = 0; i < 3; i++) { const q = add(A[i], B[i]); if (len(q) > len(n)) n = q; } return [norm(n), w]; }
const drehe = (v, n, w) => { const c = Math.cos(w), s = Math.sin(w), k = dot(n, v) * (1 - c), q = cross(n, v); return [v[0] * c + q[0] * s + n[0] * k, v[1] * c + q[1] * s + n[1] * k, v[2] * c + q[2] * s + n[2] * k]; };

// Startet das Schweben; false, wenn es in der Nähe keine erlaubte Stelle gibt
export function bergen(a) {
  const g = a.gut || [a.p[0], a.b.hoehe(a.p[0], a.p[2]), a.p[2], 0], q = stelleFinden(a, a.p[0], a.p[2], g[1], g[3]) || stelleFinden(a, g[0], g[2], g[1], g[3]); if (!q) return false;
  const p0 = a.p, u0 = a.u, f0 = a.f; a.setze(q[0], q[1], q[2]); const p1 = a.p, u1 = a.u, f1 = a.f, d = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]); a.p = p0; a.u = u0; a.f = f0; a.schweb = { t: 0, T: klemm(1.3 + d * 0.035, 1.3, 3), p0, p1, u0, f0, u1, f1, d, R: drehung(u0, f0, u1, f1) }; return true;
}
export function schweben(a, dt) {
  const w = a.schweb; w.t = Math.min(1, w.t + dt / w.T); const t = w.t, e = t * t * t * (t * (t * 6 - 15) + 10), hub = Math.sin(Math.PI * t), x = w.p0[0] + (w.p1[0] - w.p0[0]) * e, z = w.p0[2] + (w.p1[2] - w.p0[2]) * e, boden = a.b.flaeche(x, z) + a.s.rad + a.s.hub * 0.6;
  a.p = [x, Math.max(w.p0[1] + (w.p1[1] - w.p0[1]) * e + hub * (1 + w.d * 0.03), boden + hub * 0.9 - (1 - Math.min(1, hub * 6)) * 1.5), z]; const k = klemm((t - 0.08) / 0.78, 0, 1), s = k * k * (3 - 2 * k); a.u = norm(drehe(w.u0, w.R[0], w.R[1] * s)); a.f = norm(drehe(w.f0, w.R[0], w.R[1] * s));
  a.v = [0, 0, 0]; a.om = [0, 0, 0]; a.gas = a.br = a.rueck = a.schlupf = a.rutsch = a.reg = a.tief = a.anBoden = 0; a.lenk *= 0.98; for (const r of a.r) { r.boden = false; r.N = 0; r.slip = 0; r.vdreh = 0; r.len += (a.s.hub * 0.58 - r.len) * 0.03; }
  if (t >= 1) { a.schweb = null; a.setze(w.p1[0], w.p1[2], Math.atan2(w.f1[0], w.f1[2])); a.p = w.p1.slice(); a.u = w.u1.slice(); a.f = w.f1.slice(); if (a.b.strasse) a.st = a.b.stelle(a.p[0], a.p[2], a.st ?? a.b.ab, 400)[0]; }
}
