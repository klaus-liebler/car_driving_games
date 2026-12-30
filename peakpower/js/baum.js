// Tanne für die Nähe: Quirle aus Astkarten mit gescannten Zweigen. Dieselbe Geometrie erzeugt auch die Fernbilder.
import * as THREE from 'three';
const FORM = [{ ab: 0.13, br: 0.94, ex: 0.78 }, { ab: 0.07, br: 0.96, ex: 0.7 }, { ab: 0.2, br: 0.72, ex: 0.62 }];
export function tannenGeo(T, k) {
  let sd = 77 + k * 31; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, F = FORM[k], p = [], n = [], uv = [], c = [], I = [];
  const mitte = y => { const l = T.trunk; let i = 0; while (i < l.length - 2 && l[i + 1][1] < y) i++; const a = l[i], b = l[i + 1], t = Math.max(0, Math.min(1, (y - a[1]) / (b[1] - a[1]))); return [a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]; };
  const ast = (y, w, L, neig, var_) => { // Rückgrat aus drei Stücken, Seiten hängen, dazu eine stehende Karte
    const [x0, z0] = mitte(y), sx = Math.sin(w), sz = Math.cos(w), B = L * 0.27 + 0.16, h = y / T.H, v0 = var_ ? 0 : 0.5, roll = (rnd() - 0.5) * 0.7; let r = 0, hy = y; const N = 3;
    for (const steh of [0, 1]) { const o = p.length / 3; r = 0.02; hy = y; let e = neig; for (let i = 0; i <= N; i++) { const t = i / N, hang = 0.42 - 0.2 * h;
        for (const s of steh ? [-1, 1] : [-1, 0, 1]) { const q = steh ? 0 : s * B, dy = steh ? s * B * 0.62 : -Math.abs(s) * B * hang + s * B * roll * 0.5; const X = x0 + sx * r + sz * q, Y = hy + dy, Z = z0 + sz * r - sx * q; p.push(X, Math.min(T.H, Y), Z); uv.push(t, v0 + (s * 0.5 + 0.5) * 0.5); const ny = 0.75 + (steh ? s * 0.25 : 0), nq = steh ? 0 : s * 0.45; const nx = sx * 0.6 + sz * nq, nz = sz * 0.6 - sx * nq, m = Math.hypot(nx, ny, nz); n.push(nx / m, ny / m, nz / m); const g = (0.42 + 0.95 * Math.pow(t, 0.8)) * (steh ? 0.62 + 0.3 * s : 1) * (0.7 + 0.35 * h); c.push(g, g, g); }
        r += Math.cos(e) * L / N; hy += Math.sin(e) * L / N; e += 0.09; }
      const m = steh ? 2 : 3; for (let i = 0; i < N; i++) for (let s = 0; s < m - 1; s++) { const a = o + i * m + s, b = a + m; I.push(a, b, a + 1, b, b + 1, a + 1); } } };
  let w = rnd() * 6; for (let y = T.H * F.ab; y < T.H - 0.75;) { const h = (y / T.H - F.ab) / (1 - F.ab), Z = Math.max(4, Math.round(6.6 - h * 1.6)), R = T.hw * F.br * Math.pow(1 - h, F.ex) * Math.min(1, 0.55 + h * 5); w += 1.3; for (let i = 0; i < Z; i++) { const L = Math.min(T.hw - 0.05, Math.max(0.42, R * (0.72 + rnd() * 0.36))); ast(y + (rnd() - 0.5) * 0.7, w + i * 6.2832 / Z + (rnd() - 0.5) * 0.5, L, -0.4 + h * 0.75 + (rnd() - 0.5) * 0.34, rnd() < 0.5); } y += (0.56 - h * 0.3) * (k === 2 ? 1.25 : 1); }
  ast(T.H - 1.25, 1, 1.25, 1.42, 0); ast(T.H - 1.3, 3, 1.1, 1.3, 1);
  const geo = (p, n, uv, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(I); return g; };
  const q = [], m = [], wu = [], J = [], K = 9; T.trunk.forEach((t, i) => { const R = i ? t[3] : 0.24; for (let j = 0; j <= K; j++) { const a = j / K * 6.2832; q.push(t[0] + Math.cos(a) * R, t[1] - (i ? 0 : 0.4), t[2] + Math.sin(a) * R); m.push(Math.cos(a), 0, Math.sin(a)); wu.push(j / K, t[1] / 1.6); if (i && j) { const o = i * (K + 1) + j; J.push(o - 1, o, o - K - 2, o, o - K - 1, o - K - 2); } } });
  const nadel = geo(p, n, uv, I); nadel.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return { nadel, stamm: geo(q, m, wu, J) };
}
