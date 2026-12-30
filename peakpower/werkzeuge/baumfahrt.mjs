// Fährt auf einen Baum zu und misst, wie stark sich sein Bild von Schritt zu Schritt ändert (Umspringen = Ausreißer): node baumfahrt.mjs [stufe]
import { start } from './spiel.mjs'; import fs from 'fs';
const S = +(process.argv[2] ?? 2), x = await start(480, 400, { stufe: S, berg: 'schlucht' }), p = x.p;
const r = await p.evaluate(() => {
  const { welt } = pp; pp.los(); schritt(5); const b = pp.berg, k = welt.kam, w = b.weg, a = w[24], c = w[36], d = Math.hypot(c[0] - a[0], c[1] - a[1]), dx = (c[0] - a[0]) / d, dz = (c[1] - a[1]) / d, aus = { l: [], b: [] }, cv = document.createElement('canvas'); cv.width = 240; cv.height = 200; const g = cv.getContext('2d', { willReadFrequently: true }); let vor = null;
  for (let i = 0; i < 40; i++) { const X = a[0] + dx * i * 0.6, Z = a[1] + dz * i * 0.6; k.position.set(X, b.hoehe(X, Z) + 2.6, Z); k.lookAt(X + dx * 30, k.position.y + 9, Z + dz * 30); welt.bild(0, k.position); g.drawImage(welt.r.domElement, 0, 0, 240, 200); const P = g.getImageData(0, 0, 240, 200).data; let s = 0; if (vor) for (let j = 0; j < P.length; j += 4) s += Math.abs(P[j + 1] - vor[j + 1]); vor = P; aus.l.push(+(s / 48000).toFixed(1)); if (i % 13 === 0) aus.b.push(welt.r.domElement.toDataURL('image/jpeg', 0.9)); }
  return aus; });
console.log('Änderung je Schritt', r.l.join(' ')); r.b.forEach((u, i) => fs.writeFileSync(`${process.env.BILD || '/tmp/w'}/bf${S}_${i}.jpg`, Buffer.from(u.split(',')[1], 'base64'))); await x.close();
