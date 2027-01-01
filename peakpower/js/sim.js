// Fahrphysik: Starrkörper mit Einzelradfederung auf dem echten Gelände. Fester Takt, ohne Grafik, läuft auch in Node.
import { bergen, schweben } from './bergen.js';
import { klemm as clamp } from '../../car_driving_common/js/mathe.js';
export const DT = 1 / 120, G = 9.81;
// Strafsekunden je berührter Sache, eine Sekunde steht für 50 Euro
export const BUSSE = { zaun: 4, tor: 5, stadel: 10, huette: 15, mast: 20, lift: 20, pv: 20, rad: 30 }, EURO = 50;
const SUB = 2, H = DT / SUB;

// Eigene Elektro-Prototypen. radh: größere Hinterräder. starr: ungefederte Hinterachse, nur der Reifen gibt so viele Meter nach. lenkw: größter Lenkwinkel vorn in Bogenmaß. schwer: schwere Räder ziehen den Schwerpunkt um so viele Meter nach unten. acc: Zugkraft je kg am Stand, kw: Leistung je kg (W/kg), akku in Wh je kg (Spielwert),
// kette: Leit- und Antriebsrad (z, y, r), Drehrate im Stand in rad/s, Vorteil auf losem Grund (weich)
// tc: Traktionsregelung, Anteil der Haftung für den Antrieb (weniger beim Lenken). abtrieb: Anpressdruck je v² in 1/m, luft: Luftwiderstand je v² in 1/m, tiefer: Unterboden so viele Meter tiefer
// rueckst: Tempo der Lenkrückstellung je s. stabil: Giermomentregelung über die einzelnen Motoren (Regelstärke je s), begrenzt auch den Lenkwinkel auf das, was die Reifen umsetzen können
// brems: größte Bremsverzögerung in m/s²
// hub: Federweg, griff/eis: Reifenfaktor, watt: Wattiefe, hinten: Lenkanteil der Hinterachse, pv: Solarleistung W/kg
export const AUTOS = [
  { id: 'gams', name: 'Gämse', art: 'Vier Radmotoren', info: 'Leicht, wendig, verzeiht viel. Beide Achsen lenken.', acc: 9.6, kw: 62, vmax: 21, akku: 3.3, hub: 0.34, rad: 0.42, griff: 1.03, eis: 1, watt: 0.7, hinten: 0.45, l: 1.32, b: 0.86, hoch: 1.55, xs: [1.32, -1.32], haube: [1.08, 1.0], farbe: 0xe86a1c },
  { id: 'bock', name: 'Steinbock', art: 'Schwerer Kletterer', info: 'Monstertruck-Räder, riesiger Federweg, viel Kraft, großer Akku. Oben eher gemütlich.', acc: 11.2, kw: 48, vmax: 16.5, akku: 3.9, hub: 0.52, rad: 0.8, schwer: 0.22, griff: 1.1, eis: 1, watt: 1.0, hinten: 0.6, l: 1.6, b: 1.14, hoch: 2.25, xs: [1.6, -1.6], haube: [1.62, 1.04], farbe: 0x4d6b52 },
  { id: 'firn', name: 'Auerochs', art: 'Elektro-Rallyetraktor', info: 'Rallye-Traktor mit Rohrkäfig und Akku statt Motor: starre Hinterachse, grobe Stollenreifen mit Spikes, vorn sehr weiter Lenkeinschlag. Zuhause auf Firn und Blankeis.', acc: 10.4, kw: 54, vmax: 16.5, akku: 3.7, hub: 0.36, rad: 0.615, radh: 0.7, starr: 0.07, lenkw: 0.8, griff: 1.02, eis: 2.35, watt: 0.9, hinten: 0, l: 1.35, b: 1.08, hoch: 2.3, xs: [1.35, -1.35], haube: [1.42, 0.85], farbe: 0xe2691c },
  { id: 'sonne', name: 'Heliotrop', art: 'PV-Prototyp', info: 'Fährt mit Sonne: große Module auf dem Dach, kleiner Pufferakku. Im Schatten kriecht es nur noch.', acc: 8.6, kw: 40, vmax: 17, akku: 0.32, hub: 0.36, rad: 0.45, griff: 1.02, eis: 1.05, watt: 0.65, hinten: 0.5, l: 1.62, b: 1.02, hoch: 1.75, xs: [1.62, -1.62], pv: 27, haube: [1.02, 1.24], farbe: 0x1d4f91 },
  { id: 'murmel', name: 'Murmel', art: 'Kettenfahrzeug', info: 'Zwei Gummiketten, dreht auf der Stelle. Krallt sich in Geröll und Firn und watet am tiefsten, ist aber langsam.', acc: 12, kw: 46, vmax: 13.5, akku: 4.2, hub: 0.3, rad: 0.3, griff: 1.12, eis: 1.7, watt: 1.05, hinten: 0, l: 1.55, b: 0.9, hoch: 1.75, xs: [1.23, 0.41, -0.41, -1.23], kette: { z: 1.78, y: 0.2, r: 0.27, dreh: 1.9, weich: 1.2 }, haube: [1.22, 1.42], farbe: 0xa3282c },
  // Leistungsgewicht, Beschleunigung und Spitze nach den Daten elektrischer Bergrennwagen: 500 kW auf 1.100 kg, 2,25 s auf 100 km/h, rund 240 km/h
  { id: 'luchs', name: 'Luchs', art: 'Rallye-Coupé', info: 'Rallye-Coupé mit Allrad und Geländereifen: schnell auf Schotter, dabei hoch genug für Wiesen und Bäche.', acc: 12, kw: 190, vmax: 47, brems: 12, akku: 5.2, hub: 0.34, rad: 0.4, griff: 1.15, eis: 1.15, watt: 0.62, hinten: 0.3, lenkw: 0.6, rueckst: 9, stabil: 5, tc: 0.95, luft: 0.0005, l: 1.45, ue: 0.8, b: 0.87, hoch: 1.62, xs: [1.45, -1.45], haube: [0.98, 1.08], farbe: 0xe9e9e7 },
  { id: 'sperber', name: 'Sperber', art: 'Kombi-Coupé', info: 'Viertüriges Kombi-Coupé mit Dachträger und Ersatzrad: langer Radstand, liegt ruhig auf schnellen Schotterstrecken, großer Akku, etwas schwerer als der Luchs.', acc: 11.6, kw: 175, vmax: 50, brems: 11.6, akku: 5.8, hub: 0.32, rad: 0.4, griff: 1.14, eis: 1.15, watt: 0.6, hinten: 0.35, lenkw: 0.6, rueckst: 9, stabil: 5.5, tc: 0.95, luft: 0.00045, l: 1.47, ue: 0.95, b: 0.87, hoch: 1.72, xs: [1.47, -1.47], haube: [0.98, 1.08], farbe: 0xb8babe },
  { id: 'falke', name: 'Falke', art: 'Rennwagen', info: 'Rennwagen mit Gierregelung: in gut zwei Sekunden auf 100, Spitze 245 km/h. Setzt im Gelände auf.', acc: 15, kw: 455, vmax: 70, brems: 15, akku: 6.5, hub: 0.22, rad: 0.37, griff: 1.35, eis: 1, watt: 0.4, hinten: 0.12, lenkw: 0.55, rueckst: 14, stabil: 9, tiefer: 0.07, abtrieb: 0.0034, tc: 0.95, luft: 0.0004, l: 1.45, b: 0.84, hoch: 1.34, xs: [1.45, -1.45], haube: [0.6, 1.22], farbe: 0x4b34a8 }
];

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]);
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Auto {
  constructor(berg, spec, o = {}) { this.b = berg; this.s = spec; this.o = o; this.ev = [];
    this.r = spec.xs.flatMap((z, i) => [-1, 1].map(q => ({ q, z0: z, achse: i, rad: z < 0 && spec.radh || spec.rad, hub: z < 0 && spec.starr || spec.hub, lok: [q * spec.b, z < 0 ? (spec.radh || spec.rad) - spec.rad - (spec.starr ? (spec.hub - spec.starr) * 0.58 : 0) : 0, z], vorn: z > 0.1 ? 1 : z < -0.1 ? -1 : 0, c: 0, len: spec.hub, boden: false, dreh: 0, vdreh: 0, slip: 0, lage: 0, N: 0 }))); this.nr = this.r.length; if (spec.kette) { const k = spec.kette; this.kd = [0, 0]; for (const z of [k.z, -k.z]) for (const q of [-1, 1]) this.r.push({ q, z0: z, leit: true, rad: k.r, hub: spec.hub, lok: [q * spec.b, k.y + spec.hub - 0.12, z], vorn: 0, c: 0, len: spec.hub, boden: false, dreh: 0, vdreh: 0, slip: 0, lage: 0, N: 0 }); } this.nah = []; this.neu(); }
  neu() { Object.assign(this, { zeit: 0, akku: 1, hoch: 0, hochZeit: 0, strafe: 0, busse: 0, ruhe: 0, zuletzt: null, ruecks: 0, wechsel: false, fertig: null, flut: 0, kopf: 0, gestartet: false, weg: 0, geborgen: 0, rekW: 0, kwh: 0, pvW: 0, sonne: 1, leer: 0, sicher: [], st: this.b.ab, stAb: 0, abseits: 0 }); this.setze(this.b.start.x, this.b.start.z, this.b.start.dir || 0); this.y0 = this.p[1]; this.hind = null; this.b.neu?.(); }
  // aufrecht auf den Hang stellen; dir: Blickrichtung (0 = bergauf)
  setze(x, z, dir) { const b = this.b, h = (a, c) => b.flaeche(a, c), n = norm([h(x - 1.2, z) - h(x + 1.2, z), 2.4, h(x, z - 1.2) - h(x, z + 1.2)]), y = Math.max(h(x, z), h(x + 1, z + 1.4), h(x - 1, z + 1.4), h(x + 1, z - 1.4), h(x - 1, z - 1.4));
    this.f = [Math.sin(dir), 0, Math.cos(dir)]; this.u = n; this.f = norm(add(this.f, n, -dot(this.f, n))); this.p = [x, Math.max(h(x, z) + 0.15, y - 0.3) + this.s.rad + this.s.hub * 0.6, z]; this.v = [0, 0, 0]; this.om = [0, 0, 0]; this.lenk = 0; this.gas = 0; this.luftZ = 0; this.schweb = null; this.kipp = 0; this.gut = [x, h(x, z), z, dir, this.st]; this.kopf = 0; this.flut = 0; this.tief = 0; for (const r of this.r) { r.c = 0; r.vdreh = 0; } }
  // Auf den nächsten Kartenausschnitt der Straße wechseln, ohne Tempo und Lage zu verlieren
  umziehen(b) { const a = this.b, p = this.p, x = p[0] + a.versatz[0] - b.versatz[0], z = p[2] + a.versatz[2] - b.versatz[2], dy = b.hoehe(x, z) - a.hoehe(p[0], p[2]); this.p = [x, p[1] + dy, z]; this.y0 += a.versatz[1] - b.versatz[1]; this.b = b; this.st = b.stelle(x, z, b.ab, 60)[0]; this.stAb = this.abseits = 0; this.wechsel = false; this.nah = []; this.nahT = null; this.lader = null; this.sicher = [[x, z, Math.atan2(this.f[0], this.f[2]), this.zeit]]; }
  get tempo() { return len(this.v); }
  get vf() { return dot(this.v, this.f); }
  get hm() { return this.p[1] - this.y0; }
  re() { return cross(this.f, this.u); }  // rechts
  welt(l) { const f = this.f, u = this.u, r = this.re(); return [r[0] * l[0] + u[0] * l[1] + f[0] * l[2], r[1] * l[0] + u[1] * l[1] + f[1] * l[2], r[2] * l[0] + u[2] * l[1] + f[2] * l[2]]; }
  kraft(F, arm) { this.F = add(this.F, F); this.T = add(this.T, cross(arm, F)); }

  schritt(inp) {
    const s = this.s, b = this.b; if (this.schweb) return schweben(this, DT);
    // Nach dem Ende bremst der Wagen zügig ab und steht dann fest, auch am steilsten Gipfel
    if (!this.fertig) this.steht = 0; else { if (this.steht) { this.v = [0, 0, 0]; this.om = [0, 0, 0]; this.gas = this.br = this.rueck = this.schlupf = this.rutsch = this.reg = 0; for (const r of this.r) { r.vdreh = 0; r.slip = 0; } return; }
      inp = { gas: 0, bremse: 1, lenk: 0, hand: 1, halt: 1 }; this.nachlauf = (this.nachlauf || 0) + DT; if (this.anBoden) { const k = Math.exp(-1.2 * DT); this.v = this.v.map(q => q * k); if (this.anBoden >= Math.min(4, this.nr) - 1 && ((this.tempo < 0.35 && len(this.om) < 0.25) || this.nachlauf > 4)) this.steht = 1; } } if (!this.fertig) this.nachlauf = 0;
    if (!this.gestartet && (inp.gas || inp.bremse)) this.gestartet = true; if (this.gestartet && !this.fertig) this.zeit += DT;
    const v = this.tempo, vf = this.vf; let gas = inp.gas || 0, br = inp.bremse || 0, rueck = 0;
    // Bremse im Stand wird zum Rückwärtsgang
    if (br > 0.05 && vf < 0.6 && !inp.hand && !inp.halt) { rueck = br; br = 0; } if (gas > 0.05 && vf < -0.6) { br = gas; gas = 0; }
    const leer = this.akku <= 0 && !s.pv; const kw = this.kwMax = s.pv && this.akku < 0.02 ? Math.max(5, this.pvW * 0.9) : s.kw; if (leer) { gas *= 0; rueck = 0; }
    const ziel = clamp(inp.lenk || 0, -1, 1), rate = Math.abs(ziel) < Math.abs(this.lenk) || ziel * this.lenk < 0 ? s.rueckst || 5 : s.rueckst ? 4.5 : 3; this.lenk += clamp(ziel - this.lenk, -rate * DT, rate * DT); this.gas = gas; this.br = br; this.rueck = rueck;
    const ab = s.abtrieb ? Math.min(8, s.abtrieb * vf * vf) : 0, quer = (this.haft || 0.8) * (G + ab), lwm = (s.lenkw || 0.62) / (1 + (v / 9) ** 1.5); // quer: größte Querbeschleunigung
    const lw = this.lenk * (s.stabil ? Math.min((s.lenkw || 0.62) / (1 + (v / 20) ** 2), quer * 2.2 * s.l / Math.max(1, v * v) + 0.012) : lwm), nr = this.nr, K = s.kette; let arbeit = 0; this.dreht = K && !leer && !this.fertig ? -this.lenk * K.dreh / (1 + (v / 9) ** 1.5) * (rueck || vf < -0.6 ? -1 : 1) : 0; if (K && Math.abs(inp.lenk || 0) > 0.1) this.gestartet = true; this.reg = 0; this.schlupf = 0; this.rutsch = 0;
    for (let sub = 0; sub < SUB; sub++) {
      this.F = [0, -G, 0]; this.T = [0, 0, 0]; const re = this.re(), u = this.u, f = this.f; let boden = 0, Ns = 0;
      for (const r of this.r) this.feder(r, re);
      for (const r of this.r) if (r.boden) { boden++; Ns += r.N; }
      // Zugkraft: elektrisch einzeln verteilt, dahin wo Last auf dem Rad ist
      const vv = Math.max(Math.abs(vf), kw < 20 ? 0.5 : 1.5), vk = this.o.vmax || s.vmax, zug = gas ? Math.min(s.acc, kw / vv) * gas * clamp((vk - vf) * 0.8, 0, 1) : rueck ? -Math.min(s.acc, kw / vv) * rueck * clamp((5 + vf) * 0.8, 0, 1) : 0;
      for (const r of this.r) this.reifen(r, zug * (Ns > 0.1 ? 0.7 * r.N / Ns + 0.3 / Math.max(1, boden) : 0), br, inp.hand, lw, nr, (gas || rueck) ? 0 : 1); arbeit += (this.lenkA || 0); this.lenkA = 0; arbeit += Math.max(0, zug * vf) * (boden ? 1 : 0.1) * H; 
      this.wanne(); this.wasser(H);
      // Luftwiderstand, Drehdämpfung, in der Luft leichte Lagekontrolle
      this.F = add(this.F, this.v, -(s.luft || 0.006) * v - 0.012); if (s.abtrieb) this.F = add(this.F, u, -ab); if (s.stabil && boden > 2 && !inp.hand && Math.abs(vf) > 3) { const soll = clamp(-vf * Math.tan(lw) * (1 + s.hinten) / (2 * s.l), -quer / Math.abs(vf), quer / Math.abs(vf)); this.T = add(this.T, u, clamp((soll - dot(this.om, u)) * s.stabil, -7, 7) * this.I[1]); } const d = boden ? 0.9 : 0.35; this.T = add(this.T, this.om, -d);
      if (!boden) { if (u[1] > 0.45) { this.T = add(this.T, re, -(gas - br - rueck) * 0.9); this.T = add(this.T, u, -this.lenk * 0.8); } this.luftZ += H; } else this.luftZ = 0;
      this.v = add(this.v, this.F, H); const L = [dot(this.T, re) / this.I[0], dot(this.T, u) / this.I[1], dot(this.T, f) / this.I[2]]; this.om = add(add(add(this.om, re, L[0] * H), u, L[1] * H), f, L[2] * H); const w = len(this.om); if (w > 7) this.om = this.om.map(q => q * 7 / w);
      this.p = add(this.p, this.v, H); this.f = norm(add(this.f, cross(this.om, this.f), H)); this.u = add(this.u, cross(this.om, this.u), H); this.u = norm(add(this.u, this.f, -dot(this.u, this.f))); this.aufschlag(); this.anBoden = boden;
    }
    b.bewege?.(this, DT); if (K) for (const q of [-1, 1]) { let n = 0, m = 0; for (const r of this.r) if (r.q === q && !r.leit && (r.boden || !this.anBoden)) { n++; m += r.vdreh; } const i = q > 0 ? 1 : 0; if (n) this.kv = m / n; this.kd[i] += (n ? m / n : 0) * DT / s.rad; for (const r of this.r) if (r.q === q) r.dreh = this.kd[i]; }
    this.weg += Math.abs(this.vf) * DT; this.energie(arbeit, br, vf); this.regeln();
  }
  get I() { const s = this.s; return this._I ||= [(s.l * 2.5) ** 2 / 12 + 0.25, (s.l * 2.6) ** 2 / 12 + 0.35, 0.62 + s.b * 0.35]; }
  feder(r, re) {
    const s = this.s, hb = r.hub, b = this.b, u = this.u, f = this.f, R = r.rad || s.rad, a = add(this.welt([r.lok[0], 0.12 + r.lok[1], r.lok[2]]), [0, 0, 0]), P = add(this.p, a); r.arm = a;
    // Rad als Kreis über das Gelände gelegt: fünf Tastpunkte ergeben die Höhe der Radnabe
    const fh = Math.hypot(f[0], f[2]) || 1, fx = f[0] / fh, fz = f[2] / fh; let L = r.len, hub, best = 0;
    for (let k = 0; k < 2; k++) { const x = P[0] - u[0] * L, y = P[1] - u[1] * L, z = P[2] - u[2] * L; hub = -1e9; for (let i = -2; i <= 2; i++) { const d = i * 0.4 * R, g = b.flaeche(x + fx * d, z + fz * d, y + R * 0.45) + Math.sqrt(R * R - d * d); if (g > hub) { hub = g; best = d; } } const e = (y - hub) / Math.max(0.35, u[1]); L += e; L = clamp(L, -0.25, hb + 0.02); }
    if (u[1] < 0.2) { r.boden = false; r.N = 0; r.len = hb; r.c = 0; return; }
    const c = hb - L, dc = (c - r.c) / H; r.c = c; r.len = L; r.boden = c > 0.0 && L < hb; const x = P[0] - u[0] * L, z = P[2] - u[2] * L; r.pos = [x, P[1] - u[1] * L, z];
    if (!r.boden) { r.N = 0; return; }
    const e = 0.3, y = r.pos[1] + R * 0.45, n = norm([b.flaeche(x - e, z, y) - b.flaeche(x + e, z, y), 2 * e, b.flaeche(x, z - e, y) - b.flaeche(x, z + e, y)]); r.n = n[1] > 0.4 ? n : norm([n[0], n[1] + 0.6, n[2]]);
    const nr = this.nr, k = G / (nr * hb * 0.42) * (r.leit ? 2.5 : 1), da = 1.05 * 2 * Math.sqrt(k / nr) * 0.62; let N = k * c + da * clamp(dc, -4, 4); if (c > hb * 0.92) N += (c - hb * 0.92) * 260 / nr * 4 + Math.max(0, dc) * 3 / nr; r.N = clamp(N, 0, 9 * G / nr); if (dc > 2.6 && c > hb * 0.6) this.stoss = Math.max(this.stoss || 0, dc);
    this.kraft([r.n[0] * r.N, r.n[1] * r.N, r.n[2] * r.N], add(a, u, -L));
  }
  reifen(r, zug, br, hand, lw, nr, roll) {
    const s = this.s; if (!r.boden) { r.vdreh += ((zug ? Math.sign(zug) * 14 : 0) - r.vdreh) * 0.02; r.dreh += r.vdreh * H / (r.leit ? s.rad : r.rad); r.slip = 0; return; }
    const w = lw * (r.vorn > 0 ? 1 : r.vorn < 0 ? -s.hinten : 0), re = this.re(), f = this.f, cw = Math.cos(w), sw = Math.sin(w); let d = [f[0] * cw + re[0] * sw, f[1] * cw + re[1] * sw, f[2] * cw + re[2] * sw]; d = norm(add(d, r.n, -dot(d, r.n))); const q = cross(d, r.n);
    const arm = add(r.arm, this.u, -(r.len + (r.leit ? s.rad : r.rad) * 0.9 - (s.schwer || 0))), vc = add(this.v, cross(this.om, arm)), vl = dot(vc, d), vq0 = dot(vc, q); let vq = vq0, vls = vl;
    // Kette: beide Seiten laufen so unterschiedlich schnell, dass sich der Wagen mit der gewünschten Rate dreht
    const K = s.kette; if (K && this.dreht) { const w0 = cross([this.u[0] * this.dreht, this.u[1] * this.dreht, this.u[2] * this.dreht], arm); vls -= dot(w0, d); vq -= dot(w0, q); }
    const bo = this.b.boden(r.pos[0], r.pos[2]); r.lage = bo.lage; const stein = r.pos[1] - (r.rad || s.rad) - this.b.hoehe(r.pos[0], r.pos[2]) > 0.12; r.fest = stein; let mu = (stein ? 1.02 : bo.grip * (this.b.vulkan ? 1 : bo.lage === 5 ? s.eis : bo.lage === 4 ? 1 + (s.eis - 1) * 0.22 : 1)) * s.griff; if (K && !stein && [1, 2, 4, 6].includes(bo.lage)) mu *= K.weich; if (this.tief > 0.05 && !stein) mu *= 0.86; const lim = mu * r.N; if (s.stabil) this.haft = (this.haft || mu) + (mu - (this.haft || mu)) * 0.02;
    // Lenkbremse wie beim Traktor: bei vollem Einschlag bremst das kurveninnere Hinterrad und bekommt keinen Antrieb
    const lb = s.starr && r.vorn < 0 && r.q * this.lenk > 0.6 ? clamp((Math.abs(this.lenk) - 0.6) / 0.35, 0, 1) * clamp(1.6 - Math.abs(vl) / 4, 0, 1) : 0; zug *= 1 - lb; if (s.tc) { const m = lim * s.tc * (1 - 0.5 * Math.abs(this.lenk)); zug = clamp(zug, -m, m); }
    let fl = zug; const halt = Math.abs(vls) < 1.2 && roll ? 1 : 0, bk = hand ? (s.kette ? 5 : r.vorn < 0 ? 9 : 1) : br * (s.brems || 8) + (roll ? (halt ? 7 : 0.45 + 0.75 * clamp((vl - 2) / 2, 0, 1)) : 0) + lb * 5; if (bk) fl += clamp(-vls / H * 0.42 / nr, -bk / nr, bk / nr); fl -= vl * 0.05 * (bo.lage === 4 ? 2.2 : bo.lage === 6 ? 2 : 1) / nr;
    if (K && this.dreht) { const st = clamp((dot(cross([this.u[0] * this.dreht, this.u[1] * this.dreht, this.u[2] * this.dreht], arm), d) - dot(cross(this.om, arm), d)) / H * 0.3 / nr, -6 / nr, 6 / nr); fl += st; this.lenkA = (this.lenkA || 0) + Math.abs(st * vl) * H * 0.25; }
    let fq = clamp(-vq / H * 0.36 / nr, -lim * 1.3, lim * 1.3); const g = Math.hypot(fl, fq); r.slip = 0; if (g > lim) { const k = lim * 0.94 / g; r.slip = clamp((Math.abs(fl) - lim) / (lim + 0.4), 0, 1.5); if (Math.abs(zug) > lim && !K) { fl = Math.sign(zug) * Math.min(Math.abs(fl), lim * 0.9); fq = clamp(fq, -lim * 0.42, lim * 0.42); } else { fl *= k; fq *= k; } this.rutsch = Math.max(this.rutsch, Math.abs(vq)); } if (bk && !hand && !zug && Math.abs(vl) > 0.8 && fl * vl < 0) this.reg += Math.min(Math.abs(fl), 5 / nr) * Math.abs(vl) * H;
    this.schlupf = Math.max(this.schlupf, r.slip); r.vdreh = vl + Math.sign(zug || (K ? fl : 1)) * r.slip * 5; r.dreh += r.vdreh * H / (r.leit ? s.rad : r.rad); r.w = w; this.kraft([d[0] * fl + q[0] * fq, d[1] * fl + q[1] * fq, d[2] * fl + q[2] * fq], arm);
  }
  // Harter Aufschlag nach einem Sturz: Karosserie und durchgeschlagene Räder dringen nicht in den Boden ein.
  // Jeder Punkt, der unter das Gelände gerät, wird angehalten (Impuls samt Drehung) und herausgeschoben.
  aufschlag() {
    const s = this.s, b = this.b, p = this.p; if (p[1] - b.hoehe(p[0], p[2]) > s.l + s.hoch + 1.5) return; const L = s.l + (s.ue || 0.45), B = s.b * 0.9, T = s.hoch - 0.35, t0 = s.tiefer || 0, I = this.I;
    const P = this.hartP ||= [...[-1, -0.5, 0, 0.5, 1].flatMap(z => [-B, 0, B].map(x => [x, -0.02 - t0, z * L, 0])), ...[-1, 0, 1].flatMap(z => [-B, B].map(x => [x, 0.55, z * L, 0])), ...[-0.55, 0, 0.45].flatMap(z => [-B * 0.8, B * 0.8].map(x => [x, T, z * L, 1])), ...this.r.filter(r => !r.leit).map(r => [r.lok[0], r.lok[1] + 0.12 + 0.12 - r.rad, r.lok[2], 2])];
    const re = this.re(); let tief = 0, ny = null;
    for (const l of P) {
      if (l[3] === 1 && this.u[1] > 0.8) continue; const a = this.welt(l), x = p[0] + a[0], z = p[2] + a[2], pen = b.hoehe(x, z) - p[1] - a[1]; if (pen < 0.03) continue;
      const e = 0.4, n = norm([b.hoehe(x - e, z) - b.hoehe(x + e, z), 2 * e, b.hoehe(x, z - e) - b.hoehe(x, z + e)]), q = pen * n[1]; if (q > tief) { tief = q; ny = n; }
      const stoss = (r, j) => { this.v = add(this.v, r, j); const c = cross(a, r); this.om = add(add(add(this.om, re, dot(c, re) * j / I[0]), this.u, dot(c, this.u) * j / I[1]), this.f, dot(c, this.f) * j / I[2]); }, masse = r => { const c = cross(a, r); return 1 + dot(c, re) ** 2 / I[0] + dot(c, this.u) ** 2 / I[1] + dot(c, this.f) ** 2 / I[2]; };
      const v = add(this.v, cross(this.om, a)), vn = dot(v, n); if (vn > -0.05) continue; if (vn < -2.5) this.schlag(-vn); const j = -vn * 1.08 / masse(n); stoss(n, j); const t = add(v, n, -vn), vt = len(t); if (l[3] !== 2 && vt > 0.05) { const h = [t[0] / vt, t[1] / vt, t[2] / vt]; stoss(h, -Math.min(0.35 * j, vt / masse(h))); }
    }
    if (tief > 0.05) this.p = add(p, ny, Math.min(0.07, (tief - 0.05) * 0.4));
  }
  // Karosserie gegen Gelände, Felsen und Bäume
  wanne() {
    const s = this.s, b = this.b, L = s.l + (s.ue || 0.45), B = s.b * 0.82, T = s.hoch - 0.35, t0 = s.tiefer || 0; this.pkt ||= [[-B, -0.02 - t0, L], [B, -0.02 - t0, L], [-B, -0.02 - t0, -L], [B, -0.02 - t0, -L], [0, -0.1 - t0, 0], [-B, -0.05 - t0, 0], [B, -0.05 - t0, 0], [-B, 0.55, L], [B, 0.55, L], [-B, 0.6, -L], [B, 0.6, -L], [-B * 0.8, T, 0.5], [B * 0.8, T, 0.5], [-B * 0.8, T, -0.8], [B * 0.8, T, -0.8]];
    for (const l of this.pkt) { const a = this.welt(l), x = this.p[0] + a[0], y = this.p[1] + a[1], z = this.p[2] + a[2], h = b.flaeche(x, z, y + 0.75); if (h <= y) continue; const pen = Math.min(0.5, h - y), e = 0.25, Y = y + 0.95; let n = norm([b.flaeche(x - e, z, Y) - b.flaeche(x + e, z, Y), 2 * e, b.flaeche(x, z - e, Y) - b.flaeche(x, z + e, Y)]); const v = add(this.v, cross(this.om, a)), vn = dot(v, n), N = Math.max(0, pen * 95 - vn * 5.5); if (vn < -2.5) this.schlag(-vn); const t = add(v, n, -vn), vt = len(t); this.kraft(add([n[0] * N, n[1] * N, n[2] * N], t, vt > 0.01 ? -Math.min(0.32 * N, vt * 6) / vt : 0), a); }
    // hohe Felsen: Karosserie und Räder als Kugeln gegen die Flanke
    const kug = this.kug ||= [[0, 0.35, L - 0.55, 0.85], [0, 0.4, 0, 0.85], [0, 0.35, -L + 0.55, 0.85], ...this.r.filter(r => !r.leit).map(r => [r.lok[0], r.lok[1] - 0.15, r.lok[2], r.rad * 0.9])];
    for (const k of kug) { const a = this.welt(k), x = this.p[0] + a[0], y = this.p[1] + a[1], z = this.p[2] + a[2], R = k[3] * (k[0] ? 1 : s.b), W = b.wand?.(x, y, z, R); if (W) this.stossen(a, W[0], W[1]); for (const q of b.steineBei(x, z)) { if (q.H * 0.86 < 0.55 || y > q.y + q.H || y < q.y - 1) continue; const dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz) || 0.01; if (d > q.R + R) continue; const ix = dx / d, iz = dz / d; let hit = 0; for (let t = 1; t >= 0.2; t -= 0.4) if (b.steinHoehe(q, x - ix * R * t, z - iz * R * t) > y + (k[0] ? 0.12 : -0.05)) hit = R * (1 - t) + 0.12; if (!hit) continue; this.stossen(a, [ix, 0.12, iz], hit); } }
    b.leben?.halt(this, (arm, n, t) => this.stossen(arm, n, t, 34));
    if (this.nahT !== (this.nahT = Math.floor(this.p[0] / 4) * 999 + Math.floor(this.p[2] / 4))) b.baeumeBei(this.p[0], this.p[2], this.nah);
    for (const t of this.nah) for (let i = 0; i < 3; i++) { const a = this.welt([0, 0.4, (i - 1) * (L - 0.6)]), dx = this.p[0] + a[0] - t.x, dz = this.p[2] + a[2] - t.z, d = Math.hypot(dx, dz) || 0.01, R = s.b * 0.98 + t.r; if (d > R || this.p[1] + a[1] > t.y + t.h) continue; this.stossen(a, [dx / d, 0, dz / d], R - d); }
  }
  stossen(a, n, pen, hart = 16) { const v = add(this.v, cross(this.om, a)), vn = dot(v, n), N = Math.max(0, Math.min(pen, 0.4) * 130 - vn * hart); if (vn < -1.2) this.schlag(-vn * 1.4); this.kraft([n[0] * N, n[1] * N, n[2] * N], a); }
  schlag(v) { if (this.zeit - (this.lz || -9) < 0.25 && v < (this.lv || 0) * 1.5) return; this.lz = this.zeit; this.lv = v; this.ev.push({ k: 'schlag', v }); }
  wasser(h) {
    const w = this.b.tiefe(this.p[0], this.p[2]); this.tief = 0; if (this.glut > 0) this.glut = Math.max(0, this.glut - DT * 0.5); if (!w || w.d <= 0.02) return; const unter = w.y - (this.p[1] - this.s.rad - this.s.hub * 0.55); if (unter <= 0) return;
    if (w.b.lava) { this.glut = (this.glut || 0) + DT; this.F = add(this.F, this.v, -4); this.F[1] += G * clamp(unter, 0, 0.7); this.T = add(this.T, this.om, -2); return; } // zäh und heiß, siehe regeln()
    this.tief = unter; const K = this.s.kette, e = clamp(unter / 1.2, 0, 1) * (K ? 0.55 : 1), auf = clamp((unter - (K ? 1.05 : 0.75)) * 0.8, 0, 0.8) * G;
    // Ketten halten den Wagen am Grund. Widerstand wächst mit dem Tempo, schlägt aber höchstens mit gut 2 g zu
    const vl = len(this.v); this.F = add(this.F, this.v, -Math.min(e * (0.7 + 0.22 * vl), 22 / Math.max(vl, 0.1))); this.F[1] += auf; const st = (unter > 0.7 ? 1.7 : 0.25) * e; if (w.fx === undefined) this.F[0] += w.b.dir * st; else { this.F[0] += w.fx * st; this.F[2] += w.fz * st; } this.T = add(this.T, this.om, -e * 1.5);
  }
  energie(arbeit, br, vf) {
    const s = this.s, nutz = s.akku * 3600 * (this.b.def.reichweite || 1); // J je kg
    let e = arbeit / 0.86 + (this.gestartet ? 0.55 * DT : 0); 
    // Rekuperation: was die Motoren an den Rädern wirklich abbremsen (höchstens 5 m/s² und Motorleistung), zu 70 % zurück in den Akku
    const rueckE = Math.min(this.reg, s.kw * DT) * 0.7; e -= rueckE; this.rekW = (this.rekW || 0) + (rueckE / DT - (this.rekW || 0)) * 0.08; if (this.akku < 1) this.geborgen += rueckE / nutz;
    this.kwL = arbeit / DT; if (this.o.kind) return;
    if (s.pv) { const S = this.b.sun, c = Math.max(0, dot(this.u, S)), d = this.b.sonneBei(this.p[0], this.p[2]); this.sonne += (d - this.sonne) * 0.03; this.pvW = s.pv * (0.14 + 0.86 * d * Math.min(1, 0.3 + c)); e -= this.pvW * DT; }
    if (this.lader) e -= nutz * 0.11 * DT; this.akku = clamp(this.akku - e / nutz, 0, 1);
  }
  regeln() {
    const b = this.b; if (this.fertig) return; if (b.leben && this.gestartet && !(this.takt = (this.takt || 0) + 1 & 3)) { const t = b.leben.treffer(this); if (t?.w) { this.fertig = 'nein'; this.nein = t; this.ev.push({ k: 'nein', t }); return; } this.ruhe -= DT * 4; if (t) this.gebuehr(t); } const h = this.hm; if (h > this.hoch + 0.02) { this.hoch = h; this.hochZeit = this.zeit; }
    this.lader = null; for (const l of b.lader) if (Math.hypot(l.x - this.p[0], l.z - this.p[2]) < 5.5 && this.tempo < 2.5) this.lader = l;
    // Straße: Fortschritt nur entlang der Strecke zählen, Abkürzen zwischen den Kehren führt zurück auf die Fahrbahn
    if (b.strasse) { const [i, d] = b.stelle(this.p[0], this.p[2], this.st ?? b.ab); this.st = i; this.stAb = d; this.abseits = d > 13 ? (this.abseits || 0) + DT * (d > 26 ? 4 : 1) : 0; if (this.abseits > 1.6) { this.abseits = 0; this.ev.push({ k: 'abseits' }); return this.zurueck(true); } if (!b.letzt && i >= b.bis && !this.wechsel) { this.wechsel = true; this.ev.push({ k: 'abschnitt' }); } b.zaehlen?.(this); }
    if (!this.o.frei && (!b.strasse || b.letzt && this.st > b.bis - 12) && Math.hypot(this.p[0] - b.gipfel.x, this.p[2] - b.gipfel.z) < (b.strasse ? 6 : 10) && this.p[1] > b.gipfel.y - 3) { this.fertig = 'gipfel'; this.hoch = Math.max(h, this.hoch); this.hochZeit = this.zeit; this.ev.push({ k: 'gipfel' }); return; }
    // Wassereinbruch
    if (this.glut > 0) { if (this.glut > 0.55) { this.glut = 0; this.ev.push({ k: 'verglueht' }); return this.zurueck(true, true); } }
    if (this.tief > this.s.watt + 0.35) { this.flut += DT; if (this.flut > 1.1) { this.ev.push({ k: 'abgesoffen' }); return this.zurueck(true, true); } } else this.flut = Math.max(0, this.flut - DT);
    // Umgekippt: liegt auf Seite oder Dach, oder rollt schon länger. gut: letzter Stand auf den Rädern im Trockenen
    const steht = this.u[1] > 0.6 && this.anBoden >= 2, liegt = this.u[1] < 0.4 || this.u[1] < 0.6 && !this.anBoden && this.tempo < 1; if (steht) this.kipp = this.kopf = 0; else if (liegt) { this.kipp += DT; if (this.tempo < 2) this.kopf += DT; } if (this.kopf > 1.1 || this.kipp > 4) { this.ev.push({ k: 'umgekippt' }); return this.zurueck(true, true); }
    if (this.anBoden >= 2 && this.u[1] > 0.6 && this.tief < 0.1) { const g = this.gut; g[0] = this.p[0]; g[1] = b.flaeche(this.p[0], this.p[2], this.p[1]); g[2] = this.p[2]; g[3] = Math.atan2(this.f[0], this.f[2]); g[4] = this.st; }
    if (b.draussen(this.p[0], this.p[2]) || this.p[1] < b.hoehe(this.p[0], this.p[2]) - 4) { this.ev.push({ k: 'rand' }); return this.zurueck(true); }
    // Leer: beim PV-Prototyp lädt die Sonne nach, sonst ist Schluss
    if (this.akku <= 0 && this.tempo < 0.5 && !this.lader) { this.leer += DT; if (this.leer > (this.s.pv ? 1e9 : 2)) { if (!this.o.frei) this.fertig = 'leer'; this.leer = 0; this.ev.push({ k: 'leer' }); } } else this.leer = 0;
    if (this.anBoden >= 3 && this.u[1] > 0.86 && this.tief < 0.1 && this.tempo < (b.strasse ? 80 : 14) && !(this.stAb > 5) && this.zeit > (this.naechst || 0)) { this.naechst = this.zeit + 0.7; if (!b.brueckeBei(this.p[0], this.p[2], 1) && !b.teilBei?.(this.p[0], this.p[2], 1)) { const l = this.sicher; if (!l.length || Math.hypot(l[l.length - 1][0] - this.p[0], l[l.length - 1][1] - this.p[2]) > 3) { l.push([this.p[0], this.p[2], Math.atan2(this.f[0], this.f[2]), this.zeit]); if (l.length > 40) l.shift(); } } }
  }
  // Hütte, Zaun, Mast und Co. berührt: einmal je Rempler zahlen, erst nach drei Sekunden Abstand wieder
  gebuehr(t) { const neu = this.ruhe <= 0 || t.art !== this.zuletzt && this.ruhe < 2; this.ruhe = 3; if (!neu) return; this.zuletzt = t.art; const s = BUSSE[t.art], uhr = !this.o.kind && !this.o.frei; if (uhr) { this.zeit += s; this.strafe += s; this.busse += s * EURO; } this.ev.push({ k: 'busse', art: t.art, n: t.n, s, euro: s * EURO, uhr }); }
  // Auf die letzte sichere Stelle zurück; mehrfach drücken geht weiter zurück
  zurueck(auto, nah = this.u[1] < 0.4 || this.tief > this.s.watt || this.b.erreichbar && !this.b.erreichbar(this.p[0], this.p[2])) { if (this.fertig || this.schweb) return; if (nah && bergen(this)) { if (!this.o.kind && !this.o.frei) { this.zeit += 5; this.strafe += 5; } this.flut = this.kopf = this.kipp = 0; this.ruecks++; this.ev.push({ k: 'geborgen', auto }); return; } const b0 = this.b, l = this.sicher; while (l.length > 1 && (this.zeit - l[l.length - 1][3] < 1.6 || Math.hypot(l[l.length - 1][0] - this.p[0], l[l.length - 1][1] - this.p[2]) < 4)) l.pop(); const q = l.length > 1 ? l.pop() : l[0] || [this.b.start.x, this.b.start.z, this.b.start.dir || 0]; this.setze(q[0], q[1], q[2]); if (b0.strasse) this.st = b0.stelle(q[0], q[1], this.st, 400)[0]; if (!this.o.kind && !this.o.frei) { this.zeit += 5; this.strafe += 5; } this.ruecks++; this.ev.push({ k: 'zurueck', auto }); }
}

// Fahrer: folgt einer Spur aus der Wegsuche. Für Tests, Vorführung und die Hilfe im Kindermodus
export class Lotse {
  constructor(auto, tempo = 1) { this.a = auto; this.t = tempo; this.W = auto.b.weg; this.i = 0; this.fest = 0; this.zur = 0; this.vers = 0; }
  neuerWeg() { if (this.a.b.region) { const w = this.route?.(); if (w) { this.W = w; this.i = 0; } return !!w; } const w = this.a.b.suche(this.a.p[0], this.a.p[2]); if (w) { this.W = w; this.i = 0; } return !!w; }
  eingabe() {
    const a = this.a, W = this.W; if (a.fertig || !W?.length) return { gas: 0, bremse: 1, lenk: 0 }; let b = 1e9, j = this.i; for (let k = Math.max(0, this.i - 4); k < Math.min(W.length, this.i + 14); k++) { const d = Math.hypot(W[k][0] - a.p[0], W[k][1] - a.p[2]); if (d < b) { b = d; j = k; } } this.i = j; this.ab = b;
    const v = a.tempo, voraus = 3.2 + v * 0.55; let k = j, s = 0; while (k < W.length - 1 && s < voraus) { s += Math.hypot(W[k + 1][0] - W[k][0], W[k + 1][1] - W[k][1]); k++; } const z = W[k], re = a.re(), dx = z[0] - a.p[0], dz = z[1] - a.p[2], l = Math.hypot(dx, dz) || 1, sr = (dx * re[0] + dz * re[2]) / l, vo = (dx * a.f[0] + dz * a.f[2]) / l;
    let lenk = clamp(Math.atan2(sr, vo) * 1.9, -1, 1); // Tempo nach Kurve und Untergrund
    let kr = 0, q = k; for (let n = 0; n < 5 && q < W.length - 2; n++, q++) { const a1 = Math.atan2(W[q + 1][0] - W[q][0], W[q + 1][1] - W[q][1]), a0 = Math.atan2(W[q][0] - W[q - 1]?.[0] || 0, W[q][1] - W[q - 1]?.[1] || 0); let d = Math.abs(a1 - a0); if (d > 3.14) d = 6.28 - d; kr += d; } const mu = a.b.boden(a.p[0], a.p[2]).grip; let vz = Math.min(12, 10.5 * this.t / (0.6 + kr * 0.9)) * (mu < 0.4 ? 0.5 : 1); if (a.b.brueckeBei(a.p[0], a.p[2], 9)) vz = Math.min(vz, 6); if (Math.abs(lenk) > 0.7) vz = Math.min(vz, 4.5);
    // Kettenfahrzeug: liegt der Weg weit seitlich oder hinten, erst auf der Stelle eindrehen
    if (a.s.kette && this.zur <= 0 && vo < 0.45) { this.dr = (this.dr || 0) + DT; if (this.dr < 5) { this.fest = 0; return { gas: 0, bremse: v > 1 && a.vf > 0 ? 0.6 : 0, lenk: sr < 0 ? -1 : 1 }; } } else this.dr = 0;
    this.fest = v < 0.7 && this.zur <= 0 ? this.fest + DT : 0; if (this.fest > 1.6) { this.zur = 1.3; this.fest = 0; this.vers++; if (this.vers > 3) { this.vers = 0; a.zurueck(false); } } if (v > 3 && this.zur <= 0) this.vers = Math.max(0, this.vers - DT * 0.3); if (this.zur > 0) { this.zur -= DT; return { gas: 0, bremse: 0.8, lenk: -lenk }; }
    return { gas: v < vz ? clamp((vz - v) * 0.7, 0.15, 1) : 0, bremse: v > vz + 1 ? clamp((v - vz) * 0.25, 0, 1) : 0, lenk };
  }
}
