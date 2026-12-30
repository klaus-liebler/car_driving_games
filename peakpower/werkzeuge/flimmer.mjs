// Misst das Flimmern des Waldbodens: Kamera schiebt sich in kleinen Schritten vor, jedes Bild wird mit dem geglätteten Sollbild derselben Ansicht verglichen.
// Aufruf: node flimmer.mjs [stufe] [berg]
import { start } from './spiel.mjs';
const S = +(process.argv[2] ?? 0), B = process.argv[3] || 'schlucht', x = await start(900, 420, { stufe: S, berg: B }), p = x.p;
const r = await p.evaluate(async B => {
  const { welt } = pp; pp.los(); schritt(20); const b = pp.berg, w = b.weg; let best = null;
  // Stelle am Weg mit viel Waldboden
  for (let i = 4; i < w.length - 30; i += 2) { let s = 0; for (let k = 0; k < 12; k++) { const q = w[i + k], o = b.boden(q[0], q[1]); if (o.lage === 1) s++; } if (!best || s > best[0]) best = [s, i]; }
  const a = w[best[1]], c = w[best[1] + 12], d = Math.hypot(c[0] - a[0], c[1] - a[1]), dx = (c[0] - a[0]) / d, dz = (c[1] - a[1]) / d, k = welt.kam, gl = welt.r, W = 450, H = 210;
  const stell = t => { const X = a[0] + dx * t, Z = a[1] + dz * t; k.position.set(X, b.hoehe(X, Z) + 2.2, Z); k.lookAt(X + dx * 9, b.hoehe(X + dx * 9, Z + dz * 9) + 0.6, Z + dz * 9); };
  const U = gl.domElement, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
  gl.setPixelRatio(1); gl.setSize(W, H, false); k.aspect = W / H; k.updateProjectionMatrix(); welt.comp.setPixelRatio(1); welt.comp.setSize(W, H); const G = gl.getContext(), P = new Uint8Array(W * H * 4);
  const lies = () => { welt.bild(0); G.readPixels(0, 0, W, H, G.RGBA, G.UNSIGNED_BYTE, P); const o = new Float32Array(W * H); for (let i = 0; i < o.length; i++) o[i] = P[i * 4] * .3 + P[i * 4 + 1] * .59 + P[i * 4 + 2] * .11; return o; };
  // Sollbild: Mittel aus neun um Bruchteile eines Bildpunkts versetzten Bildern, mit derselben Bildschärfe der Texturen
  const soll = () => { const o = new Float32Array(W * H); for (let n = 0; n < 9; n++) { k.setViewOffset(W, H, (n % 3 - 1) / 3, ((n / 3 | 0) - 1) / 3, W, H); lies().forEach((v, i) => { o[i] += v / 9; }); } k.clearViewOffset(); return o; };
  const teile = { alles: [], nurBoden: [welt.hg, welt.kg] }, aus = {}; aus.ort = [best, a];
  for (const n in teile) { const M = []; welt.szene.traverse(o => { if (o.geometry && teile[n].includes(o.geometry)) M.push(o); }); for (const m of M) m.visible = false;
    let vor = null, sum = 0, fl = 0, N = 0, hell = 0, korn = 0; for (let i = 0; i < 4; i++) { stell(i * 0.13); const A = lies(), R = soll(), e = A.map((v, j) => v - R[j]); for (let y = 0; y < H * .6; y++) for (let x = 0; x < W; x++) { const j = y * W + x; sum += e[j] ** 2; hell += R[j]; if (x) korn += Math.abs(A[j] - A[j - 1]); if (vor) fl += (e[j] - vor[j]) ** 2; N++; } vor = e; }
    aus[n] = { fehler: Math.sqrt(sum / N).toFixed(2), flimmern: Math.sqrt(fl / N * 4 / 3).toFixed(2), korn: (korn / hell * 100).toFixed(1) + ' %', hell: (hell / N).toFixed(1) }; for (const m of M) m.visible = true; }
  gl.setSize(900, 420, false); welt.comp.setSize(900, 420); welt.bild(0); aus.url = U.toDataURL('image/png'); return aus;
}, B);
import fs from 'fs'; fs.writeFileSync(`${process.env.BILD || "/tmp/w"}/flimmer_${S}.png`, Buffer.from(r.url.split(',')[1], 'base64')); delete r.url; console.log(JSON.stringify(r, null, 1)); await x.close();
