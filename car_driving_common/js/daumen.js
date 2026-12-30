// Handysteuerung aller Spiele: linke Bildhälfte Gas und Bremse (hoch, runter), rechte Bildhälfte Lenkung (links, rechts), beides stufenlos.
// Der Knüppel entsteht dort, wo der Daumen aufsetzt. Zieht der Daumen weiter als nötig, wandert die Mitte mit, damit Gegenlenken sofort wirkt.
// Die Seite braucht zwei Flächen #zGas und #zLenk; ihr erstes Kind ist der Knüppel und bekommt den Ausschlag als CSS-Variable --v (-1 bis 1).
// #zGas trägt data-modus: gas, bremse, rueck oder leer.
const $ = i => document.getElementById(i), R = 64, TOT = 7 / R;
const kurve = (v, e) => { const a = Math.abs(v); return a <= TOT ? 0 : Math.sign(v) * Math.min(1, (a - TOT) / (1 - TOT)) ** e; };
const NAMEN = { rueck: 'Rückwärts', bremse: 'Bremse' };
export class Daumen {
  // zeige: Rückruf bei Wechsel von gas, bremse, rueck; ohne ihn wird #zText beschriftet
  constructor(zeige = t => { $('zText').textContent = NAMEN[t] || 'Gas'; }) { this.zeige = zeige; this.gas = this.neu('zGas', 'y'); this.lenk = this.neu('zLenk', 'x'); this.modus = ''; }
  neu(id, achse) {
    const z = $(id), s = { z, k: z.firstElementChild, achse, id: null, v: 0 }, y = achse === 'y';
    const zeige = () => { s.k.style.setProperty('--v', (y ? -s.v : s.v).toFixed(3)); };
    const zug = e => { const w = y ? innerHeight : innerWidth, p = y ? e.clientY : e.clientX; if (p > s.m + R) s.m = p - R; if (p < s.m - R) s.m = p + R; const d = p - s.m, weg = Math.min(R, Math.max(26, d > 0 ? w - 6 - s.m : s.m - 6)); s.v = Math.max(-1, Math.min(1, d / weg)) * (y ? -1 : 1); zeige(); }; // nahe am Bildrand genügt ein kürzerer Weg
    s.los = () => { s.id = null; s.v = 0; z.classList.remove('an'); s.k.style.left = s.k.style.top = ''; zeige(); };
    z.addEventListener('pointerdown', e => {
      e.preventDefault(); if (s.id !== null) return; s.id = e.pointerId; try { z.setPointerCapture(e.pointerId); } catch { } if (e.pointerType === 'touch') document.body.classList.add('touch');
      s.m = y ? e.clientY : e.clientX; if (y) this.modus = '';
      const b = z.getBoundingClientRect(); s.k.style.left = e.clientX - b.left + 'px'; s.k.style.top = e.clientY - b.top + 'px'; z.classList.add('an'); zug(e);
    });
    z.addEventListener('pointermove', e => { if (e.pointerId === s.id) zug(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(n, e => { if (e.pointerId === s.id) s.los(); }); z.addEventListener('contextmenu', e => e.preventDefault()); return s;
  }
  loslassen() { if (this.gas.id !== null) this.gas.los(); if (this.lenk.id !== null) this.lenk.los(); this.modus = ''; }
  // vf: Tempo in Fahrtrichtung. Erstes Runterziehen bremst bis zum Stand und hält; erneutes Ziehen im Stand fährt rückwärts.
  lies(vf) {
    const g = kurve(this.gas.v, 1), l = kurve(this.lenk.v, 1.35); if (g > 0) this.modus = 'gas'; else if (!g) this.modus = ''; else if (this.modus !== 'bremse' && this.modus !== 'rueck') this.modus = vf < 1.5 ? 'rueck' : 'bremse';
    const t = this.modus; if (this.zeigt !== t) { this.zeigt = t; this.gas.z.dataset.modus = t; this.zeige(t); }
    return { gas: Math.max(0, g), bremse: Math.max(0, -g), halt: t === 'bremse', lenk: l };
  }
}
