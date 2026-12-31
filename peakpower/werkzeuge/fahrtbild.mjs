// Fahrzeug im laufenden Spiel aus allen vier Kameras: node fahrtbild.mjs [stufe] [berg] [fahrzeug]  ->  /tmp/w/fahrt_<fahrzeug>_<stufe>_<berg>_<kamera>.jpg
import { start } from './spiel.mjs'; import fs from 'fs'; const S = +(process.argv[2] ?? 2), B = process.argv[3] || 'eis', O = process.argv[4] || 'firn';
const x = await start(800, 450, { stufe: S, berg: B, auto: O }), p = x.p;
await p.evaluate(o => document.querySelector(`[data-a=${o}]`).click(), O); await p.waitForTimeout(500);
console.log(S, B, await p.evaluate(() => { pp.los(); vor(0.2); return [pp.auto.s.name, pp.modus]; })); await p.keyboard.down('ArrowUp');
for (const k of [0, 1, 2, 3]) { const r = await p.evaluate(k => { pp.E.kam = k; vor(1); schritt(1); return [pp.auto.tempo.toFixed(1), pp.welt.r.domElement.toDataURL('image/jpeg', 0.88)]; }, k); console.log(k, r[0]); fs.writeFileSync(`/tmp/w/fahrt_${O}_${S}_${B}_${k}.jpg`, Buffer.from(r[1].split(',')[1], 'base64')); }
await x.close();
