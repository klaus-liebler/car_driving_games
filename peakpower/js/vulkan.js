// Vulkanregion "Feuerkamm": zweite offene Bergregion mit aktiven und erloschenen Vulkanen, Lavaströmen und Brücken aus Steinplatten.
// Gelände vorab ausgearbeitet (werkzeuge/vulkan/), gleiches Format wie die Bergregion. Ohne Grafik, läuft auch in Node.
import { Region, RHX, RS, RW } from './region.js';
import { clamp, mix, rauschen, ss } from './berg.js';
// schnee: ab hier liegt Vulkanasche statt Firn
export const VULKAN = { id: 'vulkan', name: 'Feuerkamm', info: 'Offene Vulkanregion, zwei mal zwei Kilometer, ohne Zeitdruck. Zwei Vulkane spucken Lava, drei schlafen. Über die Lavaströme führen nur Brücken aus Steinplatten, und in den Farnwäldern leben Dinosaurier.', zahl: { gip: 5, aus: 7, arten: 7 }, schnee: 0.74, wald: [-0.2, 0.5], dichte: 1, rau: 0.8, himmel: 'vulkan', sonne: [122, 18.5], basis: 280, vulkan: true };
// Die acht Bodenlagen sind dieselben Plätze wie in berg.js, hier aber: Farnwiese, Urwaldboden, Basaltgeröll, Basalt, Asche, Lavakruste, Lavasand, Tuff
export const VNAMEN = ['Farnwiese', 'Urwaldboden', 'Basaltgeröll', 'Basalt', 'Vulkanasche', 'Lavakruste', 'Lavasand', 'Tuff'], VGRIP = [0.93, 0.88, 0.8, 1.1, 0.68, 0.98, 0.8, 0.98];
// Große Farne: Höhe in Metern bei s = 1 und Stammradius. art 3: Baumfarn, 4: Palmfarn, 5: abgebrannter Stamm
export const FARN = { 3: [6.5, 0.16], 4: [2.6, 0.3], 5: [7, 0.16] };
export class Vulkan extends Region {
  grund() { const d = this.def = VULKAN; this.region = this.vulkan = true; this.nx = this.nz = RW; this.hx = RHX; this.z0 = 0; this.Z1 = this.L = RS; this.N = rauschen(313); this.griff = VGRIP; this.namen = VNAMEN; this.farn = FARN; const a = d.sonne[0] * Math.PI / 180, e = d.sonne[1] * Math.PI / 180; this.sun = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; }
  async auspacken(J, fort) { this.vulkane = J.vulkane; await super.auspacken(J, fort); }
  // Umland: auslaufende Hänge, dahinter ein Kranz weiterer Vulkankegel
  fern(x, z) {
    const N = this.N, cx = clamp(x, -RHX, RHX), cz = clamp(z, 0, RS), R = Math.hypot(x - cx, z - cz), h = this.bilin(cx, cz); if (R < 0.01) return h; let y = 30 + 50 * N.fbm(x / 900, z / 900, 3) + ss(900, 4000, R) * 260 * Math.max(0, N.grat(x / 2300 + 3, z / 2300, 5) - 0.35);
    for (const [kx, kz, kh, kr] of KEGEL) { const d = Math.hypot(x - kx, z - kz); if (d > kr * 4) continue; const w = Math.atan2(x - kx, z - kz), q = Math.abs(d - kr * 0.16) - kr * 0.02, prof = d < kr * 0.16 ? 1 - 0.13 * (1 - d / (kr * 0.16)) : Math.exp(-Math.max(0, q) / kr); y = Math.max(y, kh * prof * (1 + 0.07 * N.fbm(Math.cos(w) * 5 + kx, Math.sin(w) * 5, 4) * Math.min(1, d / (kr * 0.3)))); }
    return mix(y, h, Math.exp(-R / 380)) + N.fbm(x / 120, z / 120, 4) * 22 * ss(5, 120, R);
  }
}
// Ferne Vulkane: x, z, Höhe, Auslauf
export const KEGEL = [[2600, 5200, 1500, 1050], [-3600, 3300, 1050, 800], [-1500, 6900, 1900, 1400], [5200, 1500, 1300, 1000], [-4700, -1400, 1200, 950], [1500, -4300, 900, 800], [4300, -3300, 1400, 1100]];
