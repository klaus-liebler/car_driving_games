// Klang: Motor, Reifen, Wind, Aufprall und Musik, alles synthetisch. Die Stimmen der Elektromotoren stehen in engine.js.
import { tonwerk } from '../../car_driving_common/js/klang.js';
export class Sound {
  constructor() { this.on = true; this.music = true; }
  init() {
    if (this.c) { this.c.resume?.(); return; }
    const w = tonwerk(this.on ? 0.8 : 0, 2); if (!w) return; const { c, regler: g, filter: flt, welle: osc, rauschen: noise } = w;
    this.c = c; this.nb = w.puffer; this.out = w.aus; this.fx = g(0, this.out); this.mus = g(this.music ? 0.32 : 0, this.out); this.one = g(1, this.out);
    // Alles rund ums Auto läuft durch den Innenraumfilter, im Tunnel kommt Nachhall dazu
    this.mf = flt('lowpass', 20000, 0.5, this.out); this.fx.disconnect(); this.fx.connect(this.mf);
    const ir = c.createBuffer(2, c.sampleRate * 1.3, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); let lp = 0; for (let i = 0; i < q.length; i++) { const t = i / c.sampleRate; lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.35 * t); q[i] = lp * Math.exp(-t * 4.2); } }
    const cv = c.createConvolver(); cv.buffer = ir; this.rv = g(0, cv); this.fx.connect(this.rv); cv.connect(this.mf);
    this.zg = g(0, this.fx); this.zf = flt('lowpass', 5200, 0.7, this.zg); this.zo = [0, 1, 2, 3, 4].map(() => { const v = g(0, this.zf); return { v, o: osc('sine', v), k: 1 }; }); this.voice = '';
    this.zn = g(0, this.fx); this.znf = flt('bandpass', 2400, 1.4, this.zn); noise(this.znf);
    this.ig = g(0, this.fx); const il = flt('lowpass', 3200, 0.7, this.ig); this.io = osc('square', il); // Taktton beim Anfahren
    this.sq = g(0, this.fx); const sf = flt('bandpass', 1450, 5, this.sq); noise(sf);
    this.wg = g(0, this.fx); this.wf = flt('bandpass', 500, 0.6, this.wg); noise(this.wf);
    this.gg = g(0, this.fx); noise(flt('lowpass', 320, 1, this.gg));
    this.kg = g(0, this.fx); this.ko = osc('sawtooth', flt('lowpass', 420, 1.5, this.kg));
    this.next = c.currentTime + 0.1; this.step = 0;
  }
  setOn(v) { this.on = v; if (this.c) this.out.gain.setTargetAtTime(v ? 0.8 : 0, this.c.currentTime, 0.05); }
  setMusic(v) { this.music = v; if (this.c) this.mus.gain.setTargetAtTime(v ? 0.32 : 0, this.c.currentTime, 0.1); }
  // d: Zustand des Antriebs (engine.js), inside: Kamera im Cockpit
  car(c, active, d, inside) {
    if (!this.c) return; const t = this.c.currentTime, set = (p, v, k = 0.05) => p.setTargetAtTime(v, t, k);
    set(this.fx.gain, active ? 1 : 0, 0.1); if (!active || !c || !d) return;
    const tun = !!c.sf?.tunnel && !c.crash; set(this.mf.frequency, inside ? 2100 : 20000, 0.08); set(this.rv.gain, tun ? (inside ? 0.12 : 0.3) : 0, 0.12);
    const m = d.m, on = c.crash ? 0 : 1, push = Math.max(d.load, d.reg * 0.75), f = m.f0 + (m.f1 - m.f0) * d.r;
    if (this.voice !== c.spec.id) { this.voice = c.spec.id; this.zf.frequency.value = m.cut; this.zo.forEach((z, i) => { const x = m.mix[i]; if (x) { z.o.type = x[0]; z.k = x[1]; } set(z.v.gain, x ? x[2] : 0, 0.02); }); }
    for (const z of this.zo) set(z.o.frequency, f * z.k, 0.03);
    set(this.zg.gain, on * m.gain * Math.min(1, d.r * 9 + d.load * 0.25) * (0.035 + 0.2 * push), 0.04);
    set(this.znf.frequency, (900 + 3600 * d.r) * (m.cut / 5200)); set(this.zn.gain, on * d.r * (0.02 + 0.07 * push));
    // Der Wechselrichter schaltet beim Anfahren hörbar in Stufen hoch
    const st = Math.min(3, Math.floor(d.r / 0.07)); set(this.io.frequency, m.inv * (1 + st * 0.26), 0.012); set(this.ig.gain, on * push * 0.014 * Math.max(0, 1 - d.r / 0.3), 0.04);
    const v = c.speed;
    set(this.sq.gain, c.ground && c.onRoad ? Math.min(0.32, Math.max(0, c.slip - 0.4) * 0.09) : 0);
    // Rattern über die Querrippen: eine Rippe alle 40 cm
    set(this.kg.gain, c.kerb && v > 2 ? Math.min(0.3, 0.08 + v * 0.007) : 0, 0.02); set(this.ko.frequency, Math.max(8, Math.min(180, v / 0.4)), 0.03);
    set(this.wg.gain, Math.min(0.3, (v / 80) ** 2 * 0.4)); set(this.wf.frequency, 300 + v * 14);
    set(this.gg.gain, c.ground && !c.onRoad ? Math.min(0.5, v * 0.02) : c.ground ? Math.min(0.12, v * 0.002) : 0);
  }
  // Raketenstart: tiefes Grollen, das anschwillt und in der Ferne verklingt
  rakete() {
    if (!this.c) return; const c = this.c, t = c.currentTime; for (const [typ, f0, f1, vol] of [['lowpass', 90, 420, 1], ['bandpass', 500, 1500, 0.35]]) {
      const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.loop = true; b.type = typ; b.frequency.setValueAtTime(f0, t); b.frequency.linearRampToValueAtTime(f1, t + 3); b.frequency.exponentialRampToValueAtTime(70, t + 13);
      g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol * 0.35, t + 1.4); g.gain.linearRampToValueAtTime(vol, t + 3); g.gain.exponentialRampToValueAtTime(0.001, t + 14); s.connect(b).connect(g).connect(this.one); s.start(t); s.stop(t + 14.1);
    }
  }
  hit(f, dur, vol, q = 1) {
    if (!this.c) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nb; b.type = 'lowpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(60, t + dur); b.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(b).connect(g).connect(this.one); s.start(t, Math.random()); s.stop(t + dur);
  }
  tone(f, dur, vol = 0.2, type = 'triangle', at = 0, to = this.one) {
    if (!this.c) return; const c = this.c, t = (at || c.currentTime), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g).connect(to); o.start(t); o.stop(t + dur + 0.02);
  }
  jingle(ns) { if (this.c) ns.forEach((n, i) => this.tone(440 * 2 ** (n / 12), 0.35, 0.16, 'triangle', this.c.currentTime + 0.01 + i * 0.09)); }
  // Musik: kleiner Sequenzer, Harmonien und Melodie entstehen zur Laufzeit
  tick() {
    if (!this.c || !this.music || !this.on) { if (this.c) this.next = this.c.currentTime + 0.1; return; }
    const S = 60 / 122 / 4;
    if (this.next < this.c.currentTime - 0.3) this.next = this.c.currentTime + 0.05;
    while (this.next < this.c.currentTime + 0.25) {
      const n = this.step++, t = this.next, b = n % 16, bar = (n >> 4) % 8, root = [0, 0, 5, 5, -4, -4, 3, -2][bar], hz = k => 110 * 2 ** (k / 12);
      if (b % 4 === 0) { const o = this.c.createOscillator(), g = this.c.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g).connect(this.mus); o.start(t); o.stop(t + 0.2); }
      if (b % 8 === 4 || b % 2 === 1) { const s = this.c.createBufferSource(), f = this.c.createBiquadFilter(), g = this.c.createGain(), sn = b % 8 === 4; s.buffer = this.nb; f.type = 'highpass'; f.frequency.value = sn ? 1400 : 7000; g.gain.setValueAtTime(sn ? 0.28 : 0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + (sn ? 0.16 : 0.04)); s.connect(f).connect(g).connect(this.mus); s.start(t, Math.random()); s.stop(t + 0.2); }
      if ([0, 3, 6, 8, 11, 14].includes(b)) this.tone(hz(root - 12 + (b === 14 ? 12 : 0)), 0.16, 0.42, 'sawtooth', t, this.mus);
      const sc = [0, 3, 7, 10, 12, 15, 19], x = (n * 5 + (n >> 3) * 3 + bar * 2) % 7;
      if ((n * 7 + (n >> 5)) % 5 < 3 && (n >> 6) % 3) this.tone(hz(12 + root + sc[x]), 0.2, 0.13, 'square', t, this.mus);
      if (b === 0 && bar % 2 === 0) for (const k of [0, 3 + (root === -4 || root === 3 || root === -2 ? 1 : 0), 7]) this.tone(hz(12 + root + k), S * 30, 0.1, 'triangle', t, this.mus);
      this.next += S;
    }
  }
}
