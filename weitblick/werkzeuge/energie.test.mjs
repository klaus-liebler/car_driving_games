// Prüft das Energiemodell: Bilanz geht auf, Verbräuche liegen bei den Messwerten
import { AUTOS, Antrieb, konstant, KWH, netzKwh, G } from '../js/energie.js';
const u = { T: 23, steig: 0, h: 200, klima: 0 };
for (const a of AUTOS) console.log(a.vorbild.padEnd(26), [50, 80, 100, 110, 120, 130, 150].map(k => k + ':' + konstant(a, k, { ...u }).toFixed(1)).join('  '), ' Winter110:' + konstant(a, 110, { T: -2 }).toFixed(1), ' 0-100:', (() => { const d = new Antrieb(a, 0.8, 20); let v = 0, t = 0; while (v < 27.78 && t < 60) { v = d.schritt(v, 1e9, 0, u, 0.02).v; t += 0.02; } return t.toFixed(1); })());
// WLTP-ähnlicher Zyklus: Stadt / Land / Autobahn mit Halten
const fahr = (a, ziele, T = 23, klima = 0) => { const d = new Antrieb(a, 0.7, T); let v = 0, s = 0; for (const [z, sek, st = 0] of ziele) for (let t = 0; t < sek; t += 0.05) { const e = z / 3.6 - v, acc = Math.max(-1.3, Math.min(1.2, e * 0.8)), h = (s, f) => f; const F = a.m * 1.04 * acc + (z || v > 0.1 ? 0.5 * 1.2 * a.cw * a.A * v * v + a.m * G * (a.crr + st) : 0); const r = d.schritt(v, Math.max(0, F), Math.max(0, -F), { ...u, T, steig: st, klima }, 0.05); s += (v + r.v) / 2 * 0.05; v = r.v; } return { d, s, v }; };
const stadt = []; for (let i = 0; i < 12; i++) stadt.push([50, 45], [0, 25], [30, 25], [0, 15]); const bab = [[110, 900], [0, 40]];
for (const a of AUTOS) for (const [n, z] of [['Stadt', stadt], ['110', bab], ['Berg auf+ab', [[70, 400, 0.06], [70, 400, -0.06], [0, 30]]]]) {
  const { d, s, v } = fahr(a, z), b = d.b, sum = b.luft + b.roll + b.steig + b.tempo + b.antrieb + b.akku + b.neben + b.klima + b.reib;
  console.log(a.name.padEnd(12), n.padEnd(12), (b.netto / KWH / s * 1e5).toFixed(1), 'kWh/100 km ab Akku,', (netzKwh(a, b.netto) / s * 1e5).toFixed(1), 'ab Netz, Rekuperation', (b.rekup / b.raus * 100).toFixed(0) + ' %, Bilanzfehler', ((sum - b.netto) / b.netto * 100).toFixed(3) + ' %');
}
