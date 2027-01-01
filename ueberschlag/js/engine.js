// Elektroantrieb: ein Gang, Leistung und Rückgewinnung. Liefert Klang und Instrumenten den Zustand.
// Ohne Browser-Funktionen, dadurch in Node prüfbar.
// f0, f1: Grundton des Motors im Stand und bei Höchsttempo; mix: [Wellenform, Vielfaches, Anteil]; inv: Taktton des Wechselrichters beim Anfahren
// t: Masse in Tonnen, nur für die Leistungsanzeige
export const MOTORS = {
  habicht: { t: 1.4, f0: 80, f1: 1180, mix: [['sine', 1, 0.5], ['sine', 1.012, 0.35], ['triangle', 2, 0.2], ['sine', 5.02, 0.11], ['sawtooth', 0.5, 0.09]], inv: 1250, cut: 4800, gain: 1 },
  kiesel: { t: 1.1, f0: 150, f1: 1750, mix: [['triangle', 1, 0.42], ['sine', 2.98, 0.17], ['sine', 7.1, 0.06], ['sawtooth', 0.5, 0.05]], inv: 1900, cut: 6500, gain: 0.8 },
  donnerkeil: { t: 1.7, f0: 42, f1: 560, mix: [['sawtooth', 1, 0.26], ['sawtooth', 1.009, 0.22], ['sine', 0.5, 0.42], ['triangle', 3, 0.16], ['sine', 8.05, 0.08]], inv: 720, cut: 2600, gain: 1.25 },
  zitteraal: { t: 1.3, f0: 95, f1: 1245, mix: [['sine', 1, 0.5], ['triangle', 2.02, 0.22], ['sine', 6.1, 0.12], ['sawtooth', 0.5, 0.1]], inv: 1500, cut: 5200, gain: 1 },
  brocken: { t: 2.6, f0: 34, f1: 430, mix: [['sawtooth', 1, 0.24], ['triangle', 2.01, 0.3], ['sine', 0.5, 0.45], ['sine', 11.2, 0.07]], inv: 560, cut: 2200, gain: 1.3 },
  kapriole: { t: 2.1, f0: 48, f1: 690, mix: [['sine', 1, 0.5], ['triangle', 2, 0.24], ['sine', 0.5, 0.34], ['sine', 7.04, 0.08], ['sawtooth', 1.007, 0.07]], inv: 880, cut: 2900, gain: 1.05 }
};
const REGEN = 160; // kW, höchstens beim Bremsen
export class Drive {
  constructor(spec) { this.m = MOTORS[spec.id]; this.s = spec; this.P = 0.0011 * spec.top ** 3; this.r = 0; this.load = 0; this.reg = 0; this.kw = 0; this.max = this.P * this.m.t; }
  step(speed, thr, brake, grounded, dt) {
    const v = Math.abs(speed), q = Math.min(1.05, v / this.s.top), k = Math.min(1, dt * 14);
    this.r += (Math.min(1.05, q + (grounded ? 0 : thr * 0.08)) - this.r) * k; this.load += (thr - this.load) * k;
    // Fuß vom Gas gewinnt etwas Strom zurück, Bremsen viel
    const reg = speed > 2 && grounded && !thr ? (brake > 0 ? Math.min(1, 0.35 + brake * 0.65) : 0.22) * Math.min(1, v / 18) : 0; this.reg += (reg - this.reg) * k;
    this.kw = this.load * Math.min(this.s.acc * v, this.P) * this.m.t - this.reg * REGEN; return this;
  }
  // Leistung als Anteil: 1 voll, negativ lädt
  get pow() { return this.kw >= 0 ? this.kw / this.max : this.kw / REGEN; }
}
