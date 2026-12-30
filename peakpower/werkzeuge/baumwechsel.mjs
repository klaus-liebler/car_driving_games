// Vergleicht denselben Baum als Fernbild und als echtes Modell: node baumwechsel.mjs [stufe] [abstand] [name]
import { start } from './spiel.mjs'; import fs from 'fs';
const S = +(process.argv[2] ?? 2), D = +(process.argv[3] ?? 40), N = process.argv[4] || 'baum', x = await start(700, 560, { stufe: S, berg: 'alm' }), p = x.p;
const r = await p.evaluate(D => {
  const { welt } = pp; pp.los(); schritt(5); const b = pp.berg, k = welt.kam, u = welt.nahU; let T = null;
  // Baum mit freier Sicht
  for (const t of b.baeume) { if (t.s < 0.8) continue; const X = t.x + 0.6 * D, Z = t.z - 0.8 * D; if (Math.abs(X) > b.hx - 3 || Z < b.z0 + 3) continue; let frei = 1; for (const q of b.baeume) { if (q === t) continue; const a = (q.x - X) * -0.6 + (q.z - Z) * 0.8, c = (q.x - X) * 0.8 + (q.z - Z) * 0.6; if (a > 0 && a < D + 8 && Math.abs(c) < 4) frei = 0; } for (let i = 1; i < 20; i++) if (b.flaeche(X + (t.x - X) * i / 20, Z + (t.z - Z) * i / 20) > b.hoehe(X, Z) + 2.5 + (t.y - b.hoehe(X, Z) - 1.5) * i / 20) frei = 0; if (frei) { T = t; T.X = X; T.Z = Z; break; } }
  k.position.set(T.X, b.hoehe(T.X, T.Z) + 2.5, T.Z); k.fov = 2 * Math.atan(9.5 * T.s / D) * 57.3; k.aspect = 700 / 560; k.updateProjectionMatrix(); k.lookAt(T.x, T.y + 7.5 * T.s, T.z);
  const aus = {}, mach = (n, v) => { u.value = v; welt.wo = null; welt.bild(0, k.position); aus[n] = welt.r.domElement.toDataURL('image/png'); }; mach('fern', 1); mach('nah', 200); return aus;
}, D);
for (const n in r) fs.writeFileSync(`/tmp/w/${N}_${n}.png`, Buffer.from(r[n].split(',')[1], 'base64')); await x.close();
