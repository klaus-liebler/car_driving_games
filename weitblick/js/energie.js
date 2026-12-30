// Energiemodell: Fahrwiderstände, Antrieb, Akku, Klima. Ohne Grafik, läuft auch in Node.
// Alle Größen in SI-Einheiten (m, s, kg, N, W, J), Temperaturen in Grad Celsius.
export const G = 9.81, KWH = 3.6e6;

// m: Leergewicht (EU, mit Fahrer 75 kg); cw/A: Luftwiderstand; crr: Rollwiderstand bei 20 °C; F/P: größte Antriebskraft und Leistung
// reg: größte Rekuperationsleistung; kap: nutzbarer Akkuinhalt (kWh); ri: Innenwiderstand bei 25 °C; lade: Akkuinhalt / Strom aus dem Netz bei Vollladung
// ver: Verluste im Antrieb, siehe antriebVerlust(); klima: [Wärmebedarf W/K, Arbeitszahl Heizen, Kühlen]; laerm: dB(A) bei 130 km/h
export const AUTOS = [
  { id: 'kranich', name: 'Kranich', art: 'Reiselimousine', vorbild: 'VW ID.7 Pro', farbe: 0x2f5d73, m: 2172, cw: 0.23, A: 2.46, crr: 0.0082, F: 10200, P: 210e3, reg: 170e3, kap: 77, u: 352, ri: 0.075, lfp: false, lade: 0.877, dc: 175, ver: { p0: 90, v1: 13, v2: 0.33, f2: 2.6e-4, p1: 0.028 }, neben: 260, klima: [95, 2.4, 2.6], laerm: 66.8, sitz: 0.94, feder: 0.92, vmax: 180, l: 4.96, b: 1.86, h: 1.54,
    text: 'Leise, bequem und windschlüpfig. Schwer, aber der niedrige Luftwiderstand zahlt sich auf jeder langen Strecke aus.', quelle: 'ADAC-Test 4/2024: 2172 kg, cW 0,23, 77 kWh netto, 87,8 kWh je Vollladung, 66,8 dB(A). Stirnfläche aus Breite und Höhe geschätzt.' },
  { id: 'segler', name: 'Mauersegler', art: 'Einsitzer-Prototyp', vorbild: 'Konzept VW Nils (2011)', farbe: 0xd9dee0, m: 535, cw: 0.33, A: 1.12, crr: 0.0085, F: 2000, P: 25e3, reg: 18e3, kap: 5.3, u: 150, ri: 0.11, lfp: false, lade: 0.87, dc: 0, ver: { p0: 35, v1: 5, v2: 0.12, f2: 2.2e-3, p1: 0.035 }, neben: 90, klima: [32, 1, 2.2], laerm: 77, sitz: 0.5, feder: 0.45, vmax: 130, l: 3.04, b: 1.35, h: 1.2,
    text: 'Eine Person, 460 Kilo, winziger Akku. Braucht kaum Energie, ist dafür laut, hart gefedert und schwach geheizt.', quelle: 'Volkswagen 2011: 460 kg, 5,3 kWh, 15 kW Dauer- und 25 kW Spitzenleistung, 130 km/h. Luftwiderstand, Lautstärke und Komfort geschätzt.' },
  { id: 'linyu', name: 'Linyu 3', art: 'Kompakt-SUV aus China', vorbild: 'BYD Atto 3', farbe: 0x4f8f86, m: 1825, cw: 0.29, A: 2.52, crr: 0.0098, F: 7600, P: 150e3, reg: 75e3, kap: 60.5, u: 390, ri: 0.13, lfp: true, lade: 0.881, dc: 88, ver: { p0: 170, v1: 22, v2: 0.5, f2: 5e-4, p1: 0.045 }, neben: 380, klima: [105, 2.0, 2.3], laerm: 66.5, sitz: 0.8, feder: 0.72, vmax: 160, l: 4.46, b: 1.88, h: 1.62,
    text: 'Ordentlich gedämmt und günstig, aber hoch gebaut. Ab 100 km/h kostet die Stirnfläche spürbar.', quelle: 'ADAC-Test 5/2023: 1750 kg, cW 0,29, 60,5 kWh netto, 68,7 kWh je Vollladung, 66,5 dB(A). Antriebsverluste angepasst an gemessene Verbräuche.' },
  { id: 'xiaohe', name: 'Xiaohe 60', art: 'Kleinwagen aus China', vorbild: 'BYD Dolphin', farbe: 0xc77f63, m: 1733, cw: 0.30, A: 2.31, crr: 0.0098, F: 7400, P: 150e3, reg: 70e3, kap: 60.4, u: 390, ri: 0.13, lfp: true, lade: 0.896, dc: 88, ver: { p0: 160, v1: 21, v2: 0.48, f2: 5e-4, p1: 0.045 }, neben: 350, klima: [90, 2.0, 2.3], laerm: 69.3, sitz: 0.7, feder: 0.62, vmax: 160, l: 4.29, b: 1.77, h: 1.57,
    text: 'In der Stadt handlich, auf der Autobahn laut und durstiger, als er aussieht.', quelle: 'ADAC-Test 10/2024: 1658 kg, cW 0,30, 60,4 kWh netto, 67,4 kWh je Vollladung, 69,3 dB(A). Antriebsverluste angepasst an gemessene Verbräuche.' },
  { id: 'taishan', name: 'Taishan 100', art: 'Oberklasse-SUV aus China', vorbild: 'NIO EL7', farbe: 0x343a46, m: 2441, cw: 0.26, A: 2.86, crr: 0.0102, F: 18000, P: 480e3, reg: 160e3, kap: 90, u: 358, ri: 0.075, lfp: false, lade: 0.89, dc: 125, ver: { p0: 260, v1: 30, v2: 0.62, f2: 2e-4, p1: 0.042 }, neben: 520, klima: [120, 2.2, 2.4], laerm: 66.0, sitz: 0.97, feder: 0.95, vmax: 200, l: 4.91, b: 1.99, h: 1.72,
    text: 'Sehr leise, sehr stark, sehr schwer. 480 kW verführen zum Beschleunigen, und zwei Motoren wollen versorgt sein.', quelle: 'ADAC-Test 5/2023: 2366 kg, cW 0,26, 90 kWh netto, 101,1 kWh je Vollladung, 23,9 kWh/100 km im Ecotest, 66,0 dB(A).' }
];

// Strom: g CO2 je kWh ab Steckdose
export const STROM = { mix: 344 };
export const BENZIN = { l100: 7, kg: 2.37 }; // Vergleichswagen: 7 l/100 km, 2,37 kg CO2 je Liter (nur Verbrennung)

export const WETTER = {
  sommer: { name: 'Sommer, 24 °C', T: 24, wind: 1.5 }, herbst: { name: 'Herbst, 10 °C', T: 10, wind: 3 }, winter: { name: 'Winter, −2 °C', T: -2, wind: 2 }
};
export const luftdichte = (T, h = 0) => 101325 * Math.pow(1 - 2.25577e-5 * h, 5.25588) / (287.05 * (T + 273.15));
export const luftKraft = (a, v, rho, gegen = 0, schatten = 0) => 0.5 * rho * a.cw * a.A * (1 - schatten) * (v + gegen) * Math.abs(v + gegen);
// Rollwiderstand steigt leicht mit dem Tempo und bei Kälte (etwa 0,6 % je Grad)
export const rollKraft = (a, v, T, cos = 1, k = 1) => a.m * G * cos * a.crr * k * (1 + 0.006 * (20 - T)) * (1 + 2.2e-4 * v * v);
// Motor, Umrichter und Getriebe: Leerlauf, drehzahlabhängig (Lager, Eisen), kraftabhängig (Kupfer, I²R), leistungsabhängig (Umrichter, Zahnräder)
export const antriebVerlust = (a, v, F) => v < 0.05 && !F ? 0 : a.ver.p0 + a.ver.v1 * v + a.ver.v2 * v * v + a.ver.f2 * F * F + a.ver.p1 * Math.abs(F * v);
export const klimaLeistung = (a, T, stufe) => { const soll = stufe === 2 ? 21 : 18, d = T < 18 ? Math.max(0, soll - T) : Math.max(0, T - (stufe === 2 ? 21 : 24)); if (!stufe) return 0; return a.klima[0] * d / a.klima[T < 18 ? 1 : 2] * (stufe === 1 ? 0.6 : 1) + (d ? 60 : 0); };
const spannung = (a, soc) => a.u * (a.lfp ? 0.985 + 0.03 * soc - 0.1 * Math.max(0, 0.1 - soc) * 10 : 0.9 + 0.17 * soc);
export const ladeGrenze = soc => soc > 0.98 ? 0.02 : soc > 0.85 ? 1 - (soc - 0.85) / 0.13 * 0.85 : 1;

export class Antrieb {
  constructor(auto, soc = 1, T = 20) {
    this.a = auto; this.T = T; this.e = auto.kap * KWH * soc; // Akkuinhalt in J
    // Bilanz in J: wohin die Energie ging
    this.b = { luft: 0, roll: 0, steig: 0, tempo: 0, antrieb: 0, akku: 0, neben: 0, klima: 0, reib: 0, rekup: 0, raus: 0, netto: 0 };
    this.pBat = 0; this.reg = 0; this.reibF = 0; this.fA = 0;
  }
  get soc() { return this.e / (this.a.kap * KWH); }
  // Größte Antriebs- und Rekuperationskraft bei diesem Tempo
  fMax(v) { const s = this.soc, k = s < 0.05 ? 0.25 + s * 15 : 1; return s <= 0 ? 0 : Math.min(this.a.F, this.a.P * k / Math.max(1, v)); }
  rMax(v) { return Math.min(this.a.F * 0.62, this.a.reg * ladeGrenze(this.soc) * (this.T < 5 ? 0.6 : 1) / Math.max(1, v)) * Math.max(0, Math.min(1, (v - 0.8) / 2.2)); }
  // fSoll: gewünschte Kraft am Rad (negativ = verzögern); fReib: zusätzlich verlangte Bremskraft. Liefert die Beschleunigung.
  schritt(v, fSoll, fBrems, u, dt) {
    const a = this.a, B = this.b, sin = u.steig / Math.hypot(1, u.steig), cos = 1 / Math.hypot(1, u.steig), rho = luftdichte(u.T, u.h || 0);
    let f = Math.min(fSoll, this.fMax(v)); // Antrieb oder Schub-Rekuperation
    let br = Math.max(0, fBrems); if (f < 0) { br += -f; f = 0; } const nurReg = fBrems <= 0; // Bremswunsch: erst Rekuperation, dann Scheiben
    const r = Math.min(br, this.rMax(v)), reib = nurReg ? 0 : br - r; const fE = f - r; this.fA = fE; this.reibF = reib;
    const fl = luftKraft(a, v, rho, u.gegen || 0, u.schatten || 0), fr = v > 0.02 ? rollKraft(a, v, u.T, cos, u.grund || 1) : 0, fs = a.m * G * sin, rot = 1.04;
    let ac = (fE - reib - fl - fr - fs) / (a.m * rot); let v1 = v + ac * dt;
    if (v1 < 0) { v1 = 0; ac = -v / dt; } // steht: Bremse hält
    const vm = (v + v1) / 2, halt = v1 === 0 && v < 0.3;
    // Elektrisch: Leistung am Rad plus Verluste, Bordnetz, Klima
    const pr = fE * vm, pv = halt && !f ? 0 : antriebVerlust(a, vm, fE), pk = klimaLeistung(a, u.T, u.klima ?? 2), pn = a.neben; let pt = pr + pv + pk + pn; if (r > 0 && pr + pv > 0 && !f) pt = pk + pn; // unterhalb der Leerlaufverluste lohnt Rekuperation nicht
    const U = spannung(a, this.soc), Ri = a.ri * (this.T < 25 ? 1 + 0.03 * (25 - this.T) : 1), I = (U - Math.sqrt(Math.max(0, U * U - 4 * Ri * pt))) / (2 * Ri), pw = I * I * Ri, pb = U * I; // pb: Leistung aus den Zellen
    this.e = Math.max(0, Math.min(a.kap * KWH, this.e - pb * dt)); this.pBat = pt; this.reg = r > 0 ? Math.max(0, -(pr + pv)) : 0;
    B.luft += fl * vm * dt; B.roll += fr * vm * dt; B.steig += fs * vm * dt; B.tempo += a.m * rot * ac * vm * dt; B.reib += reib * vm * dt; B.antrieb += (r > 0 && pr + pv > 0 && !f ? -pr : pv) * dt; B.akku += pw * dt; B.neben += pn * dt; B.klima += pk * dt; if (r > 0) B.rekup += this.reg * dt; else B.raus += Math.max(0, pr + pv) * dt; B.netto += pb * dt;
    this.halt = halt; return { a: ac, v: v1 };
  }
}
export const netzKwh = (a, j) => Math.max(0, j) / KWH / a.lade; // Strom ab Steckdose, inklusive Ladeverluste
export const co2 = (a, j, g = STROM.mix) => netzKwh(a, j) * g; // Gramm

// Verbrauch bei konstantem Tempo in kWh/100 km ab Akku
export function konstant(a, kmh, u = {}) {
  const v = kmh / 3.6, T = u.T ?? 20, s = u.steig || 0, F = luftKraft(a, v, luftdichte(T, u.h || 0), u.gegen || 0) + rollKraft(a, v, T) + a.m * G * s; let p = F * v + antriebVerlust(a, v, F); p += a.neben + klimaLeistung(a, T, u.klima ?? 2);
  const Ri = a.ri * (T < 25 ? 1 + 0.03 * (25 - T) : 1), I = p / a.u; p += I * I * Ri; return p / v / 36;
}
