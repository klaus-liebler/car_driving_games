// Klang: Reifen und Wasser aus echten Aufnahmen (assets/klang), Elektromotoren, Wind und Schläge berechnet
import { Klang } from '../../car_driving_common/js/klang.js';
import { RATE, bodenklang } from './boeden.js';
const LAGE = ['wiese', 'wald', 'geroell', 'fels', 'schnee', 'eis', 'kies', 'schrofen'];  // Reihenfolge wie LAGEN in berg.js
const VLAGE = ['wiese', 'wald', 'geroell', 'fels', 'kies', 'geroell', 'kies', 'schrofen']; // Vulkanregion: Asche klingt wie feiner Kies
// Lautstärke des Rollens, Einzelklänge je Meter, Lautstärke der Einzelklänge
const ART = { wiese: [0.2, 0.5, 0.1], wald: [0.26, 1.1, 0.13], geroell: [0.42, 1.7, 0.24], fels: [0.24, 0.35, 0.07], schnee: [0.36, 1.5, 0.17], eis: [0.17, 0.3, 0.07], kies: [0.38, 1.6, 0.17], schrofen: [0.3, 0.9, 0.16], holz: [0.4, 0.8, 0.2], wasser: [0.5, 0.9, 0.24] };
// Aufbau jeder Aufnahme in Sekunden, wie in werkzeuge/klang/aufnahmen.py: zwei Schleifen mit je 0,2 s Vor- und Nachlauf, danach Einzelklänge.
// Der Vorlauf fängt ab, dass manche Browser am Anfang einer MP3 etwas Stille einfügen: Die Schleife ist an jeder Stelle nahtlos.
const SCHNITT = { schleife: 6, rolle: 0.2, eins: 0.5, zahl: 8 }, TEIL = SCHNITT.schleife + 2 * SCHNITT.rolle;
const grenze = (x, a, b) => Math.max(a, Math.min(b, x));
export class Ton extends Klang {
  constructor() {
    super(0.75); this.K = {}; this.anteil = {}; this.offen = {}; this.wuchtZ = 0; this.kz = 0; this.vt = 0;
  }
  // Untergründe nacheinander holen. Fehlt eine Aufnahme, springt der berechnete Klang ein. Kette und Federungsschlag sind immer berechnet.
  async laden() {
    const c = this.c; for (const n of ['kette', 'schlag']) this.K[n] = { e: bodenklang(n === 'schlag' ? 'holz' : n).eins.map(x => this.puffer(x)) };
    for (const n of Object.keys(ART).concat('bach')) {
      await new Promise(f => setTimeout(f, 20));
      try { const a = await fetch(`assets/klang/${n}.mp3`); if (!a.ok) throw 0; const d = await a.arrayBuffer(); this.K[n] = this.aufnahme(await new Promise((f, x) => c.decodeAudioData(d, f, x)?.catch?.(x)), n !== 'bach'); }
      catch { const K = bodenklang(n); this.K[n] = { e: K.eins.map(x => this.puffer(x)) }; if (K.band) { const g = this.stumm(), q = this.schleife(this.puffer(K.band), g); Object.assign(this.K[n], { g, s: [q], m: [] }); } }
    }
  }
  puffer(x) { const b = this.c.createBuffer(1, x.length, RATE); b.getChannelData(0).set(x); return b; }
  stumm(z = this.bb, v = 0) { const g = this.c.createGain(); g.gain.value = v; g.connect(z); return g; }
  schleife(b, z, von = 0, bis = b.duration) { const s = this.c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = von; s.loopEnd = bis; s.connect(z); s.start(0, von + Math.random() * (bis - von)); return s; }
  // g: Lautstärke des Untergrunds, m: Regler für langsames und schnelles Rollen
  aufnahme(b, einzeln) { const g = this.stumm(), m = [this.stumm(g, 1), this.stumm(g)], v = SCHNITT.rolle / 2; return { b, g, m, s: m.map((z, i) => this.schleife(b, z, i * TEIL + v, i * TEIL + v + SCHNITT.schleife)), teile: einzeln ? SCHNITT.zahl : 0 }; }
  // wie: 0 langsames Rollen mit hörbaren einzelnen Knirschern, 1 schnelles, dichtes Rollen
  mische(K, wie, tempo, s) { if (K.m[1]) { s(K.m[0].gain, Math.cos(wie * 1.571), 0.15); s(K.m[1].gain, Math.sin(wie * 1.571), 0.15); } for (const q of K.s) s(q.playbackRate, tempo, 0.1); }
  // Einzelklang nach wann Sekunden: Steinchen, Zweig, Spritzer, Kettenglied. hoehe: Abspieltempo
  eins(n, laut, wann = 0, hoehe = 1) { const K = this.K[n], e = K?.e; if (!(e?.length || K?.teile) || laut < 0.004) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = e ? e[Math.floor(Math.random() * e.length)] : K.b; s.playbackRate.value = hoehe * (0.85 + Math.random() * 0.3); g.gain.value = laut; s.connect(g); g.connect(this.bb); if (e) s.start(c.currentTime + wann); else s.start(c.currentTime + wann, 2 * TEIL + Math.floor(Math.random() * K.teile) * SCHNITT.eins + 0.02, SCHNITT.eins - 0.04); }
  aufbau({ c, regler: g, filter: f, rauschen: r }) {
    this.mg = g(0, this.fx); const mf = f('lowpass', 3800, 0.6, this.mg); this.mo = [['sine', 1, 0.5], ['triangle', 2.01, 0.2], ['sine', 5.95, 0.11], ['sawtooth', 0.5, 0.07], ['sine', 11.9, 0.035]].map(([t, q, v]) => { const o = c.createOscillator(); o.type = t; o.connect(g(v, mf)); o.start(); return { o, q }; });
    this.bb = f('lowpass', 11000, 0.5, this.fx); this.laden(); this.lg = g(0.02, this.aus); this.lf = f('bandpass', 300, 0.5, this.lg); r(this.lf);
  }
  bild(a, aktiv, bach, h, fall = 1e9) {
    if (!this.c) return; const t = this.c.currentTime, s = (p, v, k = 0.05) => p.setTargetAtTime(v, t, k); s(this.fx.gain, aktiv ? 1 : 0, 0.15); s(this.lg.gain, 0.012 + 0.035 * Math.min(1, h) * (0.7 + 0.3 * Math.sin(t * 0.4)), 0.5); s(this.lf.frequency, 260 + 160 * Math.sin(t * 0.23) + 200 * h, 0.5); if (!a) return;
    const rad = Math.max(...a.r.map(r => Math.abs(r.vdreh))), last = Math.max(a.gas, a.rueck || 0), n = 70 + (Math.min(rad, 21) + Math.max(0, rad - 21) * 0.35) * 62; for (const m of this.mo) s(m.o.frequency, n * m.q, 0.04); s(this.mg.gain, Math.min(1, rad * 0.6 + last * 0.5) * (0.035 + 0.13 * last + (a.br && rad > 2 ? 0.07 : 0)));
    const dt = grenze(t - this.vt, 0, 0.1); this.vt = t; this.boden(a, aktiv, dt, s); if (aktiv) this.kette(a, dt);
    if (this.K.bach?.g) { const f = Math.max(0, 1 - fall / 120) ** 2; s(this.K.bach.g.gain, Math.max(0, 1 - bach / 45) ** 2 * 0.42 + f * 0.6, 0.15); this.mische(this.K.bach, Math.min(1, f * 1.6), 1 - 0.3 * f, s); } // Wasserfall: lauter und tiefer als der Bach
  }
  // Jedes Rad zählt mit seinem eigenen Untergrund, deshalb gehen die Geräusche ineinander über, statt umzuspringen
  boden(a, aktiv, dt, s) {
    const v = a.tempo, W = {}, rad = a.r.filter(r => !r.leit), nass = a.tief > 0.05 ? Math.min(1, a.tief * 2.5) : 0, br = a.b.brueckeBei(a.p[0], a.p[2], 0.3), holz = br && a.p[1] > br.q.y, te = a.b.teilBei?.(a.p[0], a.p[2], 0), bohle = te && (te.mat === 'bohlen' || te.wippe || te.stamm);
    for (const r of rad) if (r.boden) { const n = holz ? (br.q.stein ? 'fels' : 'holz') : r.fest ? bohle ? 'holz' : 'fels' : (a.b.vulkan ? VLAGE : LAGE)[r.lage]; W[n] = (W[n] || 0) + 1 / rad.length; }
    for (const n in ART) {
      const K = this.K[n], [laut, dichte, einL] = ART[n], ziel = n === 'wasser' ? nass : (W[n] || 0) * (1 - nass * 0.7), w = this.anteil[n] = (this.anteil[n] || 0) + (ziel - (this.anteil[n] || 0)) * Math.min(1, dt * 9); if (!K?.g) continue;
      const lose = n === 'fels' || n === 'holz' || n === 'eis' ? 0.5 : 1, sl = Math.min(1, a.schlupf) * lose, tempo = Math.max(v, sl * 4), roll = grenze((tempo - 0.3) / 2.2, 0, 1);
      s(K.g.gain, laut * Math.sqrt(w) * roll * (0.5 + 0.65 * Math.min(1, tempo / 11)) * (1 + sl * 0.6), 0.06); this.mische(K, grenze((tempo - 2) / 9, 0, 1), grenze(0.86 + tempo * 0.018 + sl * 0.08, 0.86, 1.25), s);
      // Einzelne Steinchen, Zweige, Brüche: beim langsamen Kriechen hört man sie einzeln, schnell gehen sie im Rollen auf
      if (!aktiv || w < 0.04) continue; const je = Math.min(16, (v + sl * 5) * dichte * 1.6) * w; let o = (this.offen[n] || 0) + je * dt * (0.4 + Math.random() * 1.2); while (o > 1) { o--; this.eins(n, einL * (0.35 + 0.65 * Math.random()) * (1.15 - 0.55 * Math.min(1, v / 9)) * Math.min(1, 0.4 + tempo / 3), Math.random() * 0.05, 0.9 + Math.min(0.25, v * 0.02)); } this.offen[n] = o;
    }
    // Federung schlägt ein: weicher, dumpfer Schlag
    this.wuchtZ -= dt; for (const r of rad) { const e = dt > 0 && r.lenT ? (r.lenT - r.len) / dt : 0; r.lenT = r.len; if (aktiv && r.boden && e > 1.1 && this.wuchtZ <= 0) { this.wuchtZ = 0.12; this.eins('schlag', Math.min(0.4, (e - 0.8) * 0.13), 0, 0.62); } }
  }
  // Kettenglieder laufen über das Antriebsrad: ein Klicken je Glied, im Takt der Fahrt
  kette(a, dt) { if (!a.s.kette) return; const v = Math.max(Math.abs(a.r[0].vdreh), Math.abs(a.r[1].vdreh)); if (v < 0.1) return; let p = 0.15 / v; while (p < 0.042) p *= 2; this.kz -= dt; while (this.kz < 0.05) { this.eins('kette', Math.min(0.13, 0.05 + v * 0.014), Math.max(0, this.kz)); this.kz += p; } }
  stoss(v) { if (!this.c) return; const c = this.c, t = c.currentTime, o = c.createOscillator(), g = c.createGain(), k = Math.min(1, v / 7); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.16); g.gain.setValueAtTime(0.55 * k, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28); o.connect(g); g.connect(this.aus); o.start(t); o.stop(t + 0.3); const s = c.createBufferSource(), h = c.createGain(), f = c.createBiquadFilter(); s.buffer = this.nb; f.type = 'bandpass'; f.frequency.value = 1100; h.gain.setValueAtTime(0.35 * k, t); h.gain.exponentialRampToValueAtTime(0.001, t + 0.12); s.connect(f); f.connect(h); h.connect(this.aus); s.start(t, Math.random()); s.stop(t + 0.15); }
  toene(l, d = 0.11) { super.toene(l, d, { laut: 0.16, art: 'triangle', ein: 0.01, dauer: 0.5 }); }
  // Einzelne Töne: Kuhglocke, Pfiff des Murmeltiers, Abbruch
  klang(art, L, dauer, laut, von = 0) { if (!this.c) return; const c = this.c, t = c.currentTime + von, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + dauer); g.connect(this.aus); for (const [q, v, q1] of L) { const o = c.createOscillator(), h = c.createGain(); o.type = art; o.frequency.setValueAtTime(q, t); if (q1) o.frequency.exponentialRampToValueAtTime(q1, t + dauer); h.gain.value = v; o.connect(h); h.connect(g); o.start(t); o.stop(t + dauer + 0.02); } }
  glocke(d, nr = 0) { const q = 520 + nr * 37 % 260, v = 0.07 * Math.max(0, 1 - d / 75) ** 1.5; for (let i = 0; i < 2 + nr % 3; i++) this.klang('sine', [[q, 1], [q * 1.51, 0.6], [q * 2.32, 0.4], [q * 3.7, 0.22]], 0.5, v * (0.6 + 0.4 * Math.sin(i * 2.1 + nr)), i * 0.31 + (i % 2) * 0.09); }
  pfiff(d) { const v = 0.09 * Math.max(0.1, 1 - d / 60); this.klang('sine', [[2900, 1, 2300], [5800, 0.15, 4600]], 0.26, v); this.klang('sine', [[2900, 1, 2350]], 0.22, v * 0.7, 0.42); }
  // Dinosaurier: tiefes Brüllen, Trompeten durch den Kamm, Grollen, heiseres Keckern
  dino(art, d) {
    if (!this.c) return; const [weit, laut] = { rex: [260, 0.5], brachio: [240, 0.3], para: [200, 0.2], trike: [120, 0.22], stego: [100, 0.16], raptor: [90, 0.13], ptero: [150, 0.1] }[art] || [100, 0.15], v = laut * Math.max(0, 1 - d / weit) ** 1.4; if (v < 0.002) return;
    if (art === 'para') { for (const [q, z] of [[0, 0], [0.55, 1]]) this.klang('triangle', [[z ? 196 : 147, 1, z ? 165 : 185], [z ? 392 : 294, 0.35, z ? 330 : 370], [98, 0.4, 104]], z ? 1.5 : 0.7, v, q); return; } if (art === 'raptor') { for (let i = 0; i < 4; i++) this.klang('sawtooth', [[620 + 90 * (i % 2), 0.5, 420], [940, 0.3, 700]], 0.11, v, i * 0.14); return; } if (art === 'ptero') { this.klang('sawtooth', [[1250, 0.5, 800], [1900, 0.25, 1300]], 0.5, v); return; }
    this.rauh(v, art === 'rex' ? [95, 52, 2.3, 750] : art === 'brachio' ? [58, 41, 2.8, 260] : art === 'trike' ? [84, 60, 1.1, 420] : [72, 55, 1.2, 320]);
  }
  rauh(v, [q0, q1, dauer, hell]) {
    const c = this.c, t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter(), w = c.createGain(), u = c.createWaveShaper(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dauer * 0.14); g.gain.setValueAtTime(v, t + dauer * 0.5); g.gain.exponentialRampToValueAtTime(0.0008, t + dauer); f.type = 'lowpass'; f.frequency.setValueAtTime(hell * 0.4, t); f.frequency.linearRampToValueAtTime(hell, t + dauer * 0.25); f.frequency.exponentialRampToValueAtTime(hell * 0.3, t + dauer); f.Q.value = 3; u.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 3)); w.connect(u); u.connect(f); f.connect(g); g.connect(this.aus);
    for (const [k, a] of [[1, 0.5], [1.5, 0.3], [2.03, 0.25]]) { const o = c.createOscillator(), h = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(q0 * k * 0.8, t); o.frequency.linearRampToValueAtTime(q0 * k, t + dauer * 0.2); o.frequency.exponentialRampToValueAtTime(q1 * k, t + dauer); h.gain.value = a; o.connect(h); h.connect(w); o.start(t); o.stop(t + dauer); }
    const n = Math.ceil(c.sampleRate * dauer), B = c.createBuffer(1, n, c.sampleRate), D = B.getChannelData(0); let z = 0; for (let i = 0; i < n; i++) { z += (Math.random() * 2 - 1 - z) * 0.16; D[i] = z * 1.8 * (0.6 + 0.4 * Math.sin(i / c.sampleRate * 6.28 * 27)); } const s = c.createBufferSource(); s.buffer = B; s.connect(w); s.start(t);
  }
  nein() { this.klang('sawtooth', [[196, 0.6, 180], [98, 0.8, 92], [233, 0.4, 215]], 0.55, 0.3); this.klang('sawtooth', [[147, 0.7, 120], [73.4, 0.9, 60], [175, 0.4, 145]], 1.1, 0.34, 0.42); }
}
