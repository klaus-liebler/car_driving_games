// Grundgerüst für berechneten Klang. Wie ein Fahrzeug klingt, steht im jeweiligen Spiel.
// tonwerk: AudioContext mit Ausgang hinter einem Kompressor, dazu Helfer. sek: Länge des Rauschens. null, wenn der Browser keinen Ton kann
export function tonwerk(laut, sek = 3) {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; const c = new AC();
  const regler = (v, z) => { const n = c.createGain(); n.gain.value = v; n.connect(z); return n; };
  const filter = (art, hz, guete, z) => { const n = c.createBiquadFilter(); n.type = art; n.frequency.value = hz; n.Q.value = guete; n.connect(z); return n; };
  const welle = (art, z) => { const o = c.createOscillator(); o.type = art; o.connect(z); o.start(); return o; };
  const kompressor = c.createDynamicsCompressor(); kompressor.connect(c.destination); const aus = regler(laut, kompressor);
  const puffer = c.createBuffer(1, c.sampleRate * sek, c.sampleRate), d = puffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const rauschen = z => { const s = c.createBufferSource(); s.buffer = puffer; s.loop = true; s.connect(z); s.start(0, Math.random() * (sek - 1)); return s; };
  return { c, regler, filter, welle, rauschen, puffer, aus };
}
// Basis für die Klänge eines Spiels: start() nach der ersten Berührung aufrufen; aufbau(werk) legt die eigenen Stimmen an
export class Klang {
  constructor(laut) { this.an = true; this.laut = laut; }
  start() {
    if (this.c) { this.c.resume?.(); return; } const w = tonwerk(this.an ? this.laut : 0); if (!w) return;
    this.c = w.c; this.aus = w.aus; this.nb = w.puffer; this.fx = w.regler(0, this.aus); this.aufbau(w);
  }
  setze(an) { this.an = an; if (this.c) this.aus.gain.setTargetAtTime(an ? this.laut : 0, this.c.currentTime, 0.05); }
  // Tonfolge. l: Frequenzen, d: Abstand in s
  toene(l, d = 0.1, { laut = 0.1, art = 'sine', ein = 0.012, dauer = 0.4 } = {}) {
    if (!this.c) return; const c = this.c;
    l.forEach((q, i) => { const t = c.currentTime + i * d, o = c.createOscillator(), g = c.createGain(); o.type = art; o.frequency.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + ein); g.gain.exponentialRampToValueAtTime(0.001, t + dauer); o.connect(g); g.connect(this.aus); o.start(t); o.stop(t + dauer + 0.05); });
  }
}
