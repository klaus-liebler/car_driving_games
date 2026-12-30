// Klang: leiser Elektroantrieb, Reifen, Wind; alles berechnet. Laute Autos klingen auch im Spiel lauter.
import { Klang } from '../../car_driving_common/js/klang.js';
export class Ton extends Klang {
  constructor() { super(0.7); }
  aufbau({ c, regler: g, filter: f, rauschen: r }) {
    this.mg = g(0, this.fx); this.mo = [['sine', 1, 0.5], ['sine', 2.02, 0.25], ['sine', 6.1, 0.1]].map(([t, q, v]) => { const o = c.createOscillator(); o.type = t; o.connect(g(v, this.mg)); o.start(); return { o, q }; });
    this.rg = g(0, this.fx); this.rf = f('bandpass', 260, 0.6, this.rg); r(this.rf); this.wg = g(0, this.fx); this.wf = f('bandpass', 700, 0.35, this.wg); r(this.wf);
  }
  bild(f, aktiv) { if (!this.c) return; const t = this.c.currentTime, s = (p, v, k = 0.08) => p.setTargetAtTime(v, t, k); s(this.fx.gain, aktiv ? 1 : 0, 0.15); if (!f) return; const v = f.v, L = Math.pow(10, (f.auto.laerm - 66) / 28), l = Math.min(1, Math.abs(f.d.fA) * v / f.auto.P * 2.5); for (const m of this.mo) s(m.o.frequency, (60 + v * 24) * m.q); s(this.mg.gain, Math.min(1, v * 0.3) * (0.006 + 0.05 * l) * L); s(this.rg.gain, Math.min(0.13, v * 0.0042) * L); s(this.rf.frequency, 170 + v * 5); s(this.wg.gain, Math.min(0.2, v * v * 0.000105) * L); s(this.wf.frequency, 420 + v * 14); }
  toene(l, d = 0.1, laut = 0.1) { super.toene(l, d, { laut }); }
}
