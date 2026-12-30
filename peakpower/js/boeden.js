// Fahrgeräusche der Untergründe, aus einzelnen Körnern zusammengesetzt: Steinchen, Zweige, Schneekristalle, Grashalme.
// Ohne Browserfunktionen. Je Untergrund ein nahtloses Band (Rollen) und einige Einzelklänge, die beim Fahren zufällig dazukommen.
import { rand } from '../../car_driving_common/js/mathe.js';
export const RATE = 24000;
const TAU = Math.PI * 2;
// Zweipoliger Bandpass auf ein ganzes Band, zweimal durchlaufen, damit Anfang und Ende zusammenpassen. breite: Bandbreite / Mittenfrequenz
function band(x, hz, breite) { const w = TAU * hz / RATE, al = Math.sin(w) * breite / 2, a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0, y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let r = 0; r < 2; r++) for (let i = 0; i < x.length; i++) { const v = b0 * (x[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; }
const tief = (x, hz) => { const k = 1 - Math.exp(-TAU * hz / RATE), y = new Float32Array(x.length); let v = 0, u = 0; for (let r = 0; r < 2; r++) for (let i = 0; i < x.length; i++) { v += (x[i] - v) * k; u += (v - u) * k; y[i] = u; } return y; };
const rausch = (n, r) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; };
const mische = (z, x, v) => { for (let i = 0; i < z.length; i++) z[i] += x[i] * v; };
const pegel = (x, soll) => { let s = 0; for (const v of x) s += v * v; const k = soll / (Math.sqrt(s / x.length) || 1); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k * 0.9) / 0.9; return x; };
// Langsames, zufälliges Schwanken um 1, nahtlos: der Reifen trifft nie überall gleich viel
const wogen = (x, r, tiefe, schritte) => { const p = Array.from({ length: schritte }, () => 1 + (r() * 2 - 1) * tiefe), n = x.length; for (let i = 0; i < n; i++) { const t = i / n * schritte, k = Math.floor(t), f = t - k, g = f * f * (3 - 2 * f); x[i] *= p[k % schritte] * (1 - g) + p[(k + 1) % schritte] * g; } return x; };

// Ein Korn ab Stelle i0 in z schreiben (am Ende wieder von vorn). Stein auf Stein: zwei bis drei kurze, unharmonische Eigentöne und ein Hauch Rauschen
function stein(z, i0, r, hz, ms, laut) {
  const n = Math.floor(ms * 5 * RATE / 1000), N = z.length, m = [[1, 1], [1.5 + r() * 0.6, 0.6], [2.5 + r() * 0.9, 0.35]].map(([q, v]) => ({ w: TAU * Math.min(10500, hz * q) / RATE, p: r() * TAU, v, d: Math.exp(-1000 * (0.75 + q * 0.35) / (ms * RATE)) }));
  let k = laut; const dk = Math.exp(-1000 * 3 / (ms * RATE)), an = Math.max(3, RATE * 0.00025 * (1200 / hz + 0.4)); for (let i = 0; i < n; i++) { let v = (r() * 2 - 1) * 0.55 * k; k *= dk; for (const q of m) { v += Math.sin(q.p + q.w * i) * q.v * laut * 0.6; q.v *= q.d; } z[(i0 + i) % N] += v * Math.min(1, i / an); }
}
// Weiches Rascheln: gefiltertes Rauschen mit rundem Verlauf (Halme, Laub)
function wisch(z, i0, r, hz, ms, laut) { const n = Math.floor(ms * RATE / 1000), N = z.length, k1 = 1 - Math.exp(-TAU * hz * 1.5 / RATE), k2 = 1 - Math.exp(-TAU * hz * 0.6 / RATE); let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const x = r() * 2 - 1; c += (x - c) * k1; a += (c - a) * k1; b += (a - b) * k2; const t = i / n, h = Math.sin(Math.PI * Math.pow(t, 0.6)); z[(i0 + i) % N] += (a - b) * h * h * laut * 2.4; } }
// Schnee: jeder Druck ist ein Bündel winziger Brüche, die in wenigen Hundertstel ausklingen
function knirsch(z, i0, r, hz, ms, laut) { const n = 14 + Math.floor(r() * 16); for (let i = 0; i < n; i++) { const t = Math.pow(r(), 1.7) * ms / 1000; stein(z, i0 + Math.floor(t * RATE), r, hz * (0.6 + r() * 0.9), 0.8 + r() * 1.6, laut * (0.25 + r() * 0.75) * (1 - t * 700 / ms)); } }
// Dumpfer Schlag (Bohle, Karosserie auf weichem Grund)
function dumpf(z, i0, r, hz, ms, laut) { const n = Math.floor(ms * 5 * RATE / 1000), N = z.length; let k = laut, v = 0; const d = Math.exp(-1000 / (ms * RATE)); for (let i = 0; i < n; i++) { v += ((r() * 2 - 1) - v) * 0.09; z[(i0 + i) % N] += (Math.sin(TAU * hz * i / RATE) * 0.9 + Math.sin(TAU * hz * 2.37 * i / RATE + 1) * 0.35 * Math.exp(-i / RATE * 40) + v * 1.2) * k * Math.min(1, i / 40); k *= d; } }

const korn = (z, r, jeSek, f) => { const m = Math.round(jeSek * z.length / RATE); for (let i = 0; i < m; i++) f(Math.floor(r() * z.length), r); };
// Unterton des rollenden Reifens, zuletzt aufrufen. laut: im Verhältnis zu dem, was schon da ist; stollen: Klopfen des Profils auf hartem Grund
function rollen(z, r, hz, laut, stollen = 0) { let e = 0; for (const v of z) e += v * v; e = Math.sqrt(e / z.length) || 0.1; const x = wogen(tief(rausch(z.length, r), hz), r, 0.45, 23); pegel(x, laut * e); mische(z, x, 1); if (stollen) { const n = Math.round(z.length / RATE * 22); for (let i = 0; i < n; i++) dumpf(z, Math.floor((i + (r() - 0.5) * 0.25) / n * z.length), r, 95 + r() * 40, 9, e * stollen * (0.6 + r() * 0.5)); } }

// Je Lage (Reihenfolge wie NAMEN in berg.js): Band und Einzelklänge. Bezugstempo der Bänder: 6 m/s
const REZEPT = {
  wiese: { band(z, r) { korn(z, r, 34, (i, r) => wisch(z, i, r, 900 + r() * 1500, 60 + r() * 110, 0.10 + r() * 0.13)); rollen(z, r, 150, 0.9); }, eins: r => z => wisch(z, 0, r, 1300 + r() * 2200, 90 + r() * 130, 0.5) },
  wald: { band(z, r) { korn(z, r, 24, (i, r) => wisch(z, i, r, 1100 + r() * 1900, 35 + r() * 70, 0.12 + r() * 0.15)); korn(z, r, 46, (i, r) => stein(z, i, r, 900 + r() * 1700, 1.2 + r() * 2.2, 0.03 + r() * r() * 0.13)); rollen(z, r, 135, 0.7); }, eins: (r, k) => z => { if (k % 3) knirsch(z, 0, r, 1200, 60, 0.16); else { stein(z, 0, r, 620 + r() * 500, 7, 0.6); stein(z, Math.floor(RATE * (0.004 + r() * 0.012)), r, 1300 + r() * 700, 3, 0.4); } } },
  geroell: { band(z, r) { korn(z, r, 85, (i, r) => stein(z, i, r, 700 + r() * 1500, 2.5 + r() * 5, 0.05 + r() * r() * 0.32)); korn(z, r, 15, (i, r) => stein(z, i, r, 260 + r() * 340, 8 + r() * 9, 0.18 + r() * 0.25)); rollen(z, r, 170, 0.45); }, eins: r => z => { let t = 0, v = 0.7; const n = 1 + Math.floor(r() * 3), hz = 420 + r() * 900; for (let i = 0; i < n; i++) { stein(z, Math.floor(t * RATE), r, hz * (0.9 + r() * 0.25), 6 + r() * 6, v); t += 0.035 + r() * 0.06; v *= 0.55; } } },
  fels: { band(z, r) { mische(z, wogen(band(rausch(z.length, r), 520, 1.1), r, 0.5, 31), 0.13); korn(z, r, 7, (i, r) => stein(z, i, r, 1700 + r() * 2200, 1.5 + r() * 2, 0.04 + r() * 0.09)); rollen(z, r, 210, 1.0, 1.6); }, eins: r => z => stein(z, 0, r, 1500 + r() * 1800, 3, 0.4) },
  schnee: { band(z, r) { korn(z, r, 26, (i, r) => knirsch(z, i, r, 900 + r() * 900, 70 + r() * 70, 0.05 + r() * 0.11)); const x = tief(z, 3400); z.set(x); rollen(z, r, 120, 0.5); }, eins: r => z => { knirsch(z, 0, r, 800 + r() * 700, 120 + r() * 90, 0.3); z.set(tief(z, 3200)); } },
  eis: { band(z, r) { mische(z, wogen(band(rausch(z.length, r), 2600, 0.8), r, 0.7, 41), 0.045); korn(z, r, 20, (i, r) => stein(z, i, r, 2600 + r() * 2600, 1 + r() * 2, 0.02 + r() * r() * 0.08)); rollen(z, r, 190, 0.8); }, eins: r => z => { const f = 1900 + r() * 900, n = z.length; for (let i = 0; i < n; i++) { const t = i / RATE; z[i] += Math.sin(TAU * (f * t + 5 * (1 - Math.exp(-t * 90)))) * Math.exp(-t * 34) * 0.18; } stein(z, 0, r, f * 0.8, 3, 0.25); } },
  kies: { band(z, r) { korn(z, r, 330, (i, r) => stein(z, i, r, 1500 + r() * 2600, 1 + r() * 2.4, 0.02 + r() * r() * 0.17)); korn(z, r, 26, (i, r) => stein(z, i, r, 600 + r() * 600, 4 + r() * 4, 0.05 + r() * 0.14)); rollen(z, r, 160, 0.4); }, eins: r => z => { const n = 2 + Math.floor(r() * 4); for (let i = 0; i < n; i++) stein(z, Math.floor(r() * 0.05 * RATE), r, 1500 + r() * 2400, 2 + r() * 2.5, 0.2 + r() * 0.4); } },
  schrofen: { band(z, r) { korn(z, r, 22, (i, r) => wisch(z, i, r, 1400 + r() * 1700, 45 + r() * 80, 0.08 + r() * 0.1)); korn(z, r, 34, (i, r) => stein(z, i, r, 900 + r() * 1500, 2 + r() * 4, 0.03 + r() * r() * 0.22)); rollen(z, r, 160, 0.6, 0.7); }, eins: r => z => stein(z, 0, r, 600 + r() * 1200, 5 + r() * 4, 0.5) },
  // kein Untergrund aus berg.js: Holzbrücke und Wasser am Rad
  holz: { band(z, r) { const n = Math.round(z.length / RATE * 18); for (let i = 0; i < n; i++) dumpf(z, Math.floor((i + (r() - 0.5) * 0.2) / n * z.length), r, 105 + r() * 60, 24, 0.22 * (0.6 + r() * 0.6)); korn(z, r, 5, (i, r) => stein(z, i, r, 480 + r() * 260, 7, 0.12)); rollen(z, r, 180, 0.5); }, eins: r => z => dumpf(z, 0, r, 100 + r() * 50, 45, 0.6) },
  wasser: { band(z, r) { mische(z, wogen(band(rausch(z.length, r), 520, 1.5), r, 0.5, 37), 0.34); mische(z, wogen(band(rausch(z.length, r), 1900, 1.2), r, 0.8, 53), 0.10); korn(z, r, 70, (i, r) => blase(z, i, r, 380 + r() * 1100, 0.05 + r() * r() * 0.22)); }, eins: r => z => { wisch(z, 0, r, 1500 + r() * 900, 220 + r() * 120, 0.55); for (let i = 0; i < 9; i++) blase(z, Math.floor((0.02 + r() * 0.24) * RATE), r, 450 + r() * 1300, 0.12 + r() * 0.16); } },
  // Bach aus der Ferne: viele Blasen, wenig Rauschen
  bach: { band(z, r) { mische(z, wogen(band(rausch(z.length, r), 700, 1.6), r, 0.25, 29), 0.24); korn(z, r, 95, (i, r) => blase(z, i, r, 420 + r() * 1500, 0.03 + r() * r() * 0.16)); } },
  kette: { eins: r => z => { stein(z, 0, r, 900 + r() * 350, 4.5, 0.4); dumpf(z, 0, r, 150 + r() * 40, 9, 0.35); } }
};
// Luftblase: kurzer Ton, der beim Aufsteigen höher wird
function blase(z, i0, r, hz, laut) { const d = 0.008 + 7 / hz, n = Math.floor(d * 5 * RATE), N = z.length; let p = 0; for (let i = 0; i < n; i++) { const t = i / RATE; p += TAU * hz * (1 + t * 9) / RATE; z[(i0 + i) % N] += Math.sin(p) * Math.exp(-t / d) * Math.min(1, i / 24) * laut; } }

export const KLAENGE = Object.keys(REZEPT);
// Fertige Klänge eines Untergrunds: { band, eins: [...] }, Werte zwischen -1 und 1
export function bodenklang(name, sek = 3) {
  const R = REZEPT[name], r = rand(name.length * 977 + name.charCodeAt(0) * 31 + 7), aus = { band: null, eins: [] };
  if (R.band) { const z = new Float32Array(sek * RATE); R.band(z, r); aus.band = pegel(z, 0.13); }
  if (R.eins) for (let k = 0; k < 6; k++) { const z = new Float32Array(Math.floor(0.5 * RATE)); R.eins(r, k)(z); let m = 0; for (const v of z) m = Math.max(m, Math.abs(v)); for (let i = 0; i < z.length; i++) z[i] *= 0.6 / m * Math.min(1, (z.length - i) / 800); aus.eins.push(z); }
  return aus;
}
