// Wo ein Bach in die Karte kommt, stürzt er über eine Felsstufe herein; wo er sie verlässt, geht das Tal offen weiter.
// Ohne Grafik, läuft auch in Node. Gilt für die Berge auf Zeit (Bäche quer zum Hang).
import { glatt as ss, klemm as clamp, mix, rand } from '../../car_driving_common/js/mathe.js';
const C = 1.5, WEIT = 330, ST = 3;

// Abstand zur Bachmitte, auch außerhalb der Karte
const quer = (b, x, z) => { const g = (b.zc(x + 1) - b.zc(x - 1)) / 2; return (z - b.zc(x)) / Math.sqrt(1 + g * g); };
const tab = (A, a) => { const q = clamp(a / ST, 0, A.length - 1.01), i = q | 0; return A[i] + (A[i + 1] - A[i]) * (q - i); };

export function taelerPlanen(B, seed) {
  B.taeler = []; const hx = B.hx, r = rand(seed * 13 + 41);
  for (const b of B.baeche) for (const s of [-1, 1]) {
    const oben = s === -b.dir, xe = s * hx, zk = b.zc(xe), wl = B.wasser(b, xe), n = Math.ceil(WEIT / ST) + 1, Y = new Float32Array(n), t = { b, s, oben, Y, w: b.w0 * (oben ? 0.8 : 1.05) };
    if (oben) { // Hängetal: der Bach kommt weiter oben aus der Landschaft
      t.top = clamp(B.fernRoh(xe, zk), wl + 13, wl + 30); for (let i = 0; i < n; i++) Y[i] = t.top - 0.75 + Math.min(i * ST, 210) * 0.2; t.fall = { b, s, w: t.w };
    } else { let y = wl; for (let i = 0; i < n; i++) { Y[i] = y; const a = (i + 1) * ST; y = Math.min(y - 0.1, Math.max(y - 2.2, mix(1e3, B.fernRoh(xe + s * a, b.zc(xe + s * a)) - 2, a > 20 ? 1 : 0))); } }
    B.taeler.push(t);
  }
  for (const t of B.taeler) if (t.oben) stufe(B, t, r);
  // Bäume und Steine, denen der Boden weggezogen wurde
  const weg = new Set(), alt = B.hVor; for (const L of ['baeume', 'steine']) B[L] = B[L].filter(q => { if (Math.abs(q.x) < hx - 75) return true; const d = B.hoehe(q.x, q.z) - B.bilin(q.x, q.z, alt); if (Math.abs(d) < 0.04) return true; const eben = Math.abs(B.hoehe(q.x + 2, q.z) - B.hoehe(q.x - 2, q.z)) + Math.abs(B.hoehe(q.x, q.z + 2) - B.hoehe(q.x, q.z - 2)); if (eben < 3 && L === 'baeume' && !imBett(B, q.x, q.z, 3)) { q.y += d; return true; } weg.add(q); return false; });
  for (const M of [B.bk, B.sk]) for (const [k, l] of M) if (l.some(q => weg.has(q))) M.set(k, l.filter(q => !weg.has(q)));
  B.hVor = null; for (const t of B.taeler) if (t.oben) brocken(B, t, r); B.untergrund();
  // Senkrechter Fels statt Bachkies in der Wand
  const { W, tan, nx, nz } = B; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = i * C - hx; if (Math.abs(x) < hx - 45) { i = Math.ceil((2 * hx - 45) / C); continue; } const o = j * nx + i, k = o * 8, g = Math.round(W[k + 6] * ss(0.7, 1.1, tan[o])); W[k + 6] -= g; W[k + 3] += g; }
}
const imBett = (B, x, z, m) => B.baeche.some(b => Math.abs(quer(b, x, z)) < b.w0 * 1.6 + m);

// Felsstufe im Raster: gebuchtete Wand mit einem Absatz auf halber Höhe, oben eine Kerbe für das Wasser, unten ein Gumpen
function stufe(B, t, r) {
  const { nx, nz, H, N, hx } = B, { b, s, top } = t, f = t.fall, k0 = r() * 50, wl0 = B.wasser(b, s * (hx - 36)) + 0.02; B.hVor ||= H.slice(); f.fuss = 21; f.k = k0;
  // Der Gumpen ist breiter als der Bach
  for (let i = 0; i < b.w.length; i++) { const a = hx - s * (b.x0 + i * 1.5), e = Math.exp(-(((a - 27) / 8) ** 2)); b.w[i] *= 1 + 0.55 * e; if (a < 36) b.wl[i] = wl0; }
  const kante = new Map(), oben = z => { let v = kante.get(z); if (v === undefined) kante.set(z, v = talHoehe(B, s * hx, z, B.fernRoh(s * hx, z), t)); return v; };
  for (let i0 = 0; i0 < 46; i0++) for (let j = 0; j < nz; j++) {
    const i = s > 0 ? nx - 1 - i0 : i0, x = i * C - hx, z = j * C + B.z0, a = i0 * C, d = quer(b, x, z), ad = Math.abs(d); if (ad > 95) continue; const o = j * nx + i, h0 = H[o];
    const rand1 = 1 - ss(62, 95, ad), af = 20.5 + Math.min(17, ad * ad * 0.013) + (3.4 * N.n(z / 8 + k0, 3.3) + 1.5 * N.n(z / 3.1, x / 9 + k0)) * ss(1, 7, ad) - 1.6 * (1 - ss(2, 6, ad)), q = af - a;
    const bw = B.bw(b, x), nah = 1 - ss(bw * 0.75, bw + 1.8, ad), gum = Math.exp(-(((a - 26) / 6) ** 2)) * nah; if (q < 0.4 && gum > 0.02) H[o] = Math.min(h0, wl0 + mix(0.6, -(b.tief ? 1.7 : 0.8), gum));
    if (q <= 0) continue; const T = oben(z) + 0.05 * a, D = T - H[o]; if (D <= 0.3) continue;
    const l = clamp(0.44 + (0.12 + 0.5 * ss(3, 12, ad)) * N.n(z / 9 + k0, 7) + 0.16 * N.n(z / 3.7, k0) * ss(2, 6, ad), 0.12, 0.85), q1 = 7.4 - 3.2 * ss(3, 9, ad) * ss(-0.15, 0.35, N.n(z / 12 + 4, k0 + 5)), p = q < 3.4 ? l * ss(0, 3.4, q) : q < q1 ? l + 0.06 * (q - 3.4) / 4 : q < 10.8 ? mix(l + 0.06, 0.97, ss(q1, 10.8, q)) : 0.97 + 0.03 * ss(10.8, 20, q), rau = Math.sin(Math.min(1, p) * Math.PI) * ss(0, 1.5, q) * Math.min(1, D / 10);
    H[o] += D * p * rand1 + rau * (2.6 * N.fbm(x / 7 + 3, z / 7 + H[o] / 9, 3) + 0.8 * N.n(x / 2.6, z / 2.6 + H[o] / 5)) * ss(0.5, 4, ad);
    // Kerbe an der Oberkante, das Bachbett führt bis zum Kartenrand
    if (q > 7) { const bett = tab(t.Y, 0) - 0.35 + (ad / t.w) ** 2 * 0.35 + Math.max(0, ad - t.w) * 0.5; H[o] = Math.min(H[o], mix(H[o], bett, ss(7.4, 10.8, q))); }
  }
}
// Felsbrocken am Fuß, wie sie aus der Wand gebrochen sind
function brocken(B, t, r) {
  const F = B.felsen, art = F.map((f, i) => f.tex === 'grau' || f.tex === 'block' ? i : -1).filter(i => i >= 0), b = t.b;
  for (let n = 0, k = 0; n < 22 && k < 160; k++) {
    const a = 19 + r() * 22, x = t.s * (B.hx - a), seite = r() < 0.5 ? -1 : 1, d = seite * (n < 6 ? t.w * (0.75 + r() * 0.6) : b.w0 * 1.2 + r() ** 1.6 * 20), z = b.zc(x) + d, i = art[Math.floor(r() * art.length)], f = F[i], s = (n < 6 ? 0.9 + r() * 0.7 : 0.25 + r() ** 2 * 1.5) * (f.tex === 'block' ? 0.7 : 1), R = Math.max(f.hx, f.hz) * s; if (z < B.z0 + 6 || z > B.Z1 - 6) continue;
    if (B.steine.some(q => Math.hypot(q.x - x, q.z - z) < (q.R + R) * 0.75) || B.baeume.some(q => Math.hypot(q.x - x, q.z - z) < R + 1)) continue; let y = 1e9, m = -1e9; for (let e = 0; e < 6; e++) { const h = B.hoehe(x + Math.cos(e) * R * 0.7, z + Math.sin(e) * R * 0.7); y = Math.min(y, h); m = Math.max(m, h); } if (m - y > R * 1.6 + 0.6) continue;
    const w = r() * 6.283, q = { x, z, y: Math.max(y, B.hoehe(x, z) - f.H * s * 0.4) - f.H * s * 0.12, s, k: i, c: Math.cos(w), si: Math.sin(w), a: w, R, H: f.H * s, tex: f.tex }; B.steine.push(q); n++;
    const c = Math.ceil(R / 8); for (let u = -c; u <= c; u++) for (let v = -c; v <= c; v++) { const kk = (Math.floor((x + u * 8) / 8) + 200) * 4096 + Math.floor((z + v * 8) / 8) + 64; B.sk.has(kk) ? B.sk.get(kk).push(q) : B.sk.set(kk, [q]); }
  }
}

// Gelände außerhalb der Karte rund um einen Bach. h: Höhe der Fernlandschaft ohne Tal
export function talHoehe(B, x, z, h, nur) {
  const a = Math.abs(x) - B.hx; if (a < -0.1 || a > WEIT + 120) return h;
  for (const t of nur ? [nur] : B.taeler) {
    if (t.s * x < 0) continue; const d = quer(t.b, x, z), ad = Math.abs(d); if (ad > 130) continue; const N = B.N, y = tab(t.Y, a), ende = 1 - ss(WEIT - 80, WEIT, a);
    if (t.oben) { const f = h + Math.max(0, y + 1.2 - h) * Math.exp(-((ad / 80) ** 2)) * (1 - ss(230, 440, a)) , tal = y + 1 + Math.max(0, ad - t.w - 3) * 0.42 + 3 * N.fbm(x / 24, z / 24, 3) * ss(4, 20, ad), g = Math.min(f, tal); h = mix(f, bett(g, y, ad, t.w), ende); }
    else { const steil = 0.62 + 0.25 * N.n(x / 60 + 9, z / 60), hang = y + 0.5 + Math.max(0, ad - t.w) * 0.1 + Math.max(0, ad - t.w - 7) * steil + 5 * N.fbm(x / 22, z / 22, 4) * ss(6, 24, ad), g = Math.min(h, hang); h = mix(h, bett(g, y, ad, t.w), ende); }
    if (!nur && a < 30 && ad < 95) h = mix(B.hoehe(t.s * B.hx, z), h, Math.max(ss(0, 30, a), ss(62, 95, ad)));
  } return h;
}
const bett = (h, y, ad, w) => ad < w ? y - 0.7 * (1 - (ad / w) ** 2) : mix(y + (ad - w) * 0.16, h, ss(w + 1, w + 5, ad));
// Das grobe Fernnetz weicht unter den feinen Talnetzen aus
export function talTuck(B, x, z) { const a = Math.abs(x) - B.hx; if (a < -14 || a > WEIT) return 0; let m = 0; for (const t of B.taeler) if (t.s * x > 0) m = Math.max(m, 9 * (1 - ss(30, 56, Math.abs(quer(t.b, x, z)))) * (1 - ss(WEIT - 70, WEIT - 20, a))); return m; }
export { quer, tab, WEIT };
