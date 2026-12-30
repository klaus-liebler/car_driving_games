// Räder und Aufhängung: Stollenreifen, Beadlock-Felge, Bremse, Kotflügel, Doppelquerlenker, Antriebswelle, Federbein
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { A } from './dateien.js'; // A.klein: einfache Grafik, dann mit weniger Ecken
const TAU = Math.PI * 2, X90 = g => g.rotateZ(Math.PI / 2);
export const fest = l => mergeGeometries(l.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
const zyl = (r, l, x, n = 20, r2 = r) => X90(new THREE.CylinderGeometry(r, r2, l, n)).translate(x, 0, 0);
// Drehkörper um die x-Achse aus [x, Radius]
const dreh = (p, n = 40) => (A.klein && (n = Math.round(n * 0.6)), X90(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[1], -q[0])), n)));
// Stollenblock mit angeschrägten Flanken: b breit (x), h hoch (y), l lang (z)
function block(b, h, l, sch = 0.18) { const g = new THREE.BoxGeometry(b, h, l), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) { P.setX(i, P.getX(i) * (1 - sch)); P.setZ(i, P.getZ(i) * (1 - sch * 1.2)); } const q = g.toNonIndexed(); q.computeVertexNormals(); return q; }

export function reifen(R, w, spikes) {
  const h = w / 2, f = R / 0.42, L = [dreh([[-0.70, 0.575], [-0.80, 0.585], [-0.84, 0.61], [-0.95, 0.66], [-1.02, 0.745], [-1.035, 0.80], [-1.0, 0.81], [-1.015, 0.83], [-0.97, 0.905], [-0.87, 0.95], [-0.5, 0.965], [0, 0.97], [0.5, 0.965], [0.87, 0.95], [0.97, 0.905], [1.015, 0.83], [1.0, 0.81], [1.035, 0.80], [1.02, 0.745], [0.95, 0.66], [0.84, 0.61], [0.80, 0.585], [0.70, 0.575]].map(([x, r]) => [x * h, r * R]), 44)], n = 25;
  const setz = (g, a) => L.push(g.rotateX(a));
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, da = TAU / n;
    for (const s of [-1, 1]) {
      // Schulterstollen greifen abwechselnd lang und kurz auf die Flanke, innen zwei versetzte Reihen
      const lang = (i + (s > 0 ? 1 : 0)) % 2; setz(block(0.34 * h, 0.042 * f, 0.062 * f).rotateY(s * -0.12).translate(s * h * 0.76, R * 0.977, 0), a + (s > 0 ? da / 2 : 0));
      setz(block(0.05, (lang ? 0.105 : 0.06) * f, 0.055 * f, 0.1).rotateZ(s * 0.32).translate(s * h * 0.965, R * (lang ? 0.86 : 0.895), 0), a + (s > 0 ? da / 2 : 0));
      setz(block(0.27 * h, 0.042 * f, 0.07 * f).rotateY(s * (lang ? 0.5 : 0.22)).translate(s * h * (lang ? 0.36 : 0.43), R * 0.984, 0), a + (s > 0 ? da * 0.95 : da * 0.45));
      if (spikes) { const z = X90(new THREE.ConeGeometry(0.009, 0.03, 5)).rotateZ(-Math.PI / 2).translate(s * h * (lang ? 0.72 : 0.4), R * 1.055, 0); setz(z, a + (s > 0 ? da / 2 : 0)); }
    }
    setz(block(0.24 * h, 0.042 * f, 0.05 * f).rotateY(i % 2 ? 0.45 : -0.45).translate(0, R * 0.987, 0), a + da * 0.2);
  }
  // Erhabene Rippen und Schriftfelder auf der Flanke
  for (const s of [-1, 1]) for (let i = 0; i < 36; i++) if (i % 9 > 3 && !A.klein) L.push(new THREE.BoxGeometry(0.008, 0.03 * f, 0.014 * f).translate(s * h * 1.0, R * 0.71, 0).rotateX(i / 36 * TAU));
  return fest(L);
}
// a: Metall, b: Wagenfarbe, c: schwarz. Außenseite bei +x
export function felge(R, art) {
  const r = R * 0.585, a = [], b = [], c = [], n = art === 'bock' ? 8 : 6;
  c.push(dreh([[-0.13, r], [-0.12, r * 0.95], [-0.04, r * 0.9], [0.05, r * 0.88], [0.10, r * 0.93], [0.125, r]], 32)); c.push(dreh([[0.125, r], [0.10, r * 0.93], [0.05, r * 0.88], [-0.04, r * 0.9], [-0.12, r * 0.95]].map(q => [q[0], q[1] - 0.004]), 32));
  // Beadlock-Ring mit Schrauben
  b.push(dreh([[0.118, r * 0.90], [0.146, r * 0.915], [0.150, r * 0.955], [0.148, r * 1.01], [0.132, r * 1.045], [0.115, r * 1.03]], 40)); for (let i = 0; i < 18; i += A.klein ? 2 : 1) a.push(zyl(0.0095, 0.018, 0.153, 6).translate(0, r * 0.968, 0).rotateX(i * TAU / 18));
  // Doppelspeichen: vom Ring zur Nabe nach innen gewölbt
  const speiche = (dz, v) => { const P = [], I = []; const S = [[0.92, 0.112, 0.024], [0.7, 0.098, 0.017], [0.45, 0.076, 0.016], [0.2, 0.07, 0.024]]; for (const [q, x, w] of S) for (const [dx, k] of [[0, -1], [0.012, -0.55], [0.012, 0.55], [0, 1], [-0.03, 0.8], [-0.03, -0.8]]) P.push(x + dx, q * r, dz * q * r + k * w); for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < 6; k++) { const o = i * 6 + k, p = i * 6 + (k + 1) % 6; I.push(o, o + 6, p, p, o + 6, p + 6); } let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g = g.toNonIndexed(); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g.rotateX(v); };
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) a.push(speiche(s * (art === 'bock' ? 0.13 : 0.19), i * TAU / n));
  a.push(dreh([[0.03, 0.001], [0.03, r * 0.3], [0.072, r * 0.3], [0.088, r * 0.26], [0.088, r * 0.16], [0.105, r * 0.15], [0.112, r * 0.11], [0.112, 0.001]].reverse().map(q => q), 24)); for (let i = 0; i < 5; i++) c.push(zyl(0.009, 0.02, 0.094, 6).translate(0, r * 0.215, 0).rotateX(i * TAU / 5)); b.push(zyl(r * 0.095, 0.006, 0.115, 16));
  // Bremsscheibe mit Bohrungen, dreht sich mit
  a.push(zyl(r * 0.74, 0.014, 0.0, 32)); if (!A.klein) for (let i = 0; i < 20; i++) c.push(zyl(0.0065, 0.017, 0.0, 5).translate(0, r * (i % 2 ? 0.6 : 0.68), 0).rotateX(i * TAU / 20)); c.push(zyl(r * 0.46, 0.022, 0.0, 24));
  return { a: fest(a), b: fest(b), c: fest(c) };
}
// Radträger mit Motorgehäuse und Bremssattel, lenkt mit, dreht sich nicht. Außenseite bei +x
export function traeger(R) { const r = R * 0.585, k = [], b = []; k.push(zyl(r * 0.5, 0.11, -0.085, 24), zyl(r * 0.42, 0.05, -0.16, 24)); for (let i = 0; i < 14; i++) k.push(new THREE.BoxGeometry(0.09, 0.014, 0.012).translate(-0.085, r * 0.51, 0).rotateX(i * TAU / 14)); k.push(new THREE.BoxGeometry(0.05, r * 1.55, 0.06).translate(-0.13, 0, 0)); b.push(new THREE.BoxGeometry(0.062, 0.075, 0.15).translate(0, r * 0.7, 0).rotateX(-0.9)); return { k: fest(k), b: fest(b) }; }
// Kotflügel mit gewölbter Schale, Lippe außen, Halter und Schmutzlappen. Außenseite bei +x, hinten bei -z
export function kotfluegel(R, w) {
  const P = [], I = [], n = A.klein ? 14 : 22, r0 = R * 1.13, prof = [[-w * 0.5, -0.05], [-w * 0.5, -0.006], [-w * 0.44, 0.006], [-w * 0.1, 0.022], [w * 0.3, 0.02], [w * 0.5, 0.004], [w * 0.56, -0.018], [w * 0.56, -0.05], [w * 0.52, -0.05], [w * 0.52, -0.022], [w * 0.3, 0.006], [-w * 0.1, 0.008], [-w * 0.44, -0.008], [-w * 0.46, -0.05]], m = prof.length, a0 = 0.42, a1 = Math.PI - 0.16;
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, e = Math.min(1, Math.min(i, n - i) / 2.5) * 0.4 + 0.6; for (const [x, k] of prof) P.push(x * (0.9 + 0.1 * e), Math.sin(a) * (r0 + k), Math.cos(a) * (r0 + k)); if (i) for (let k = 0; k < m; k++) { const o = (i - 1) * m, p = o + m, k2 = (k + 1) % m; I.push(o + k, p + k, o + k2, o + k2, p + k, p + k2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); const L = [g];
  L.push(new THREE.BoxGeometry(w * 0.92, R * 0.52, 0.012).rotateX(0.10).translate(0, -R * 0.02, -r0 - 0.012)); for (const [y, z] of [[R * 1.1, 0.3 * R], [R * 1.1, -0.3 * R], [R * 0.5, -R * 1.05]]) { const d = Math.hypot(y, z), c = new THREE.CylinderGeometry(0.011, 0.011, d, 6).translate(0, d / 2, 0).rotateX(Math.atan2(z, y)); L.push(c.translate(-w * 0.5 - 0.012, 0, 0)); }
  for (let i = 0; i < 7; i++) L.push(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 6).translate(w * 0.4, r0 + 0.02, 0).rotateX(Math.PI / 2 - a0 - (a1 - a0) * (i + 0.5) / 7 + 0)); return fest(L);
}
// Welle mit zwei Faltenbälgen, Dämpfer (Rohr und Kolbenstange) und Feder, alle mit Länge 1 entlang y
export const wellenG = () => { const p = [[0.022, -0.5]]; for (const [y0, s] of [[-0.44, 1], [0.44, -1]]) { const l = []; for (let i = 0; i < 6; i++) l.push([0.052 - i * 0.004, y0 + s * i * 0.026], [0.04 - i * 0.004, y0 + s * (i * 0.026 + 0.013)]); p.push(...(s > 0 ? l : l.reverse())); } p.push([0.022, 0.5]); return new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 12); };
export const daempferG = () => { const l = []; l.push(new THREE.CylinderGeometry(0.036, 0.036, 0.5, 14).translate(0, 0.24, 0), new THREE.CylinderGeometry(0.075, 0.075, 0.018, 18).translate(0, 0.46, 0), new THREE.CylinderGeometry(0.07, 0.07, 0.018, 18).translate(0, -0.28, 0), new THREE.CylinderGeometry(0.044, 0.044, 0.05, 14).translate(0, 0.02, 0), new THREE.CylinderGeometry(0.024, 0.024, 0.34, 10).translate(0.075, 0.27, 0.0)); return fest(l); };
export const stangeG = () => fest([new THREE.CylinderGeometry(0.014, 0.014, 0.6, 10).translate(0, -0.2, 0), new THREE.SphereGeometry(0.03, 10, 8).scale(1, 0.4, 1).translate(0, -0.49, 0)]);
export function federG(fein = 1) { class K extends THREE.Curve { getPoint(t) { const a = t * 7 * TAU; return new THREE.Vector3(Math.cos(a) * 0.062, t * 0.72 - 0.27, Math.sin(a) * 0.062); } } return new THREE.TubeGeometry(new K(), fein ? 120 : 70, 0.0095, fein ? 6 : 4); }
