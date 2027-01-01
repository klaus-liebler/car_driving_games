// Cockpit: Innenraum, drehendes Lenkrad, laufende Instrumente und Rückspiegel.
// Der Habicht nutzt den Innenraum seines Modells, die anderen drei bekommen einen eigenen, der aus ihrer Karosserieform entsteht.
import * as THREE from 'three';
import { SHAPES, loft, dense, cabRing } from './carmodel.js';

const HIDDEN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); // unsichtbar, wirft aber weiter Schatten
// eye: Augpunkt im Auto (x: links, y: oben, z: vorn), wheel: Abstand zum Lenkrad, rim: Kranzform (1 rund, darunter abgeflacht)
const SEAT = {
  habicht: { eye: [0, 0.97, 0.36], pitch: -0.1, turn: 0.85, mirror: [0, 1.085, 0.82, 0.17], screen: [0, 0.79, 0.985, 0.215, 0.1, -0.5] },
  kiesel: { eye: [0.34, 1.17, -0.2], pitch: -0.07, turn: 1.9, rim: 0.86, wheel: 0.52, dash: 0.62, head: 0.3 },
  donnerkeil: { eye: [0.35, 1.1, -0.42], pitch: -0.06, turn: 2.1, rim: 1, wheel: 0.52, dash: 0.62, head: 0 },
  zitteraal: { eye: [0.33, 0.95, -0.2], pitch: -0.06, turn: 1.3, rim: 0.72, wheel: 0.52, dash: 0.62, head: 0.16 },
  brocken: { eye: [0.28, 1.78, -0.2], pitch: -0.12, turn: 1.9, rim: 0.86, wheel: 0.52, dash: 0.62, head: 0.3 },
  kapriole: { eye: [0.36, 1.17, -0.3], pitch: -0.07, turn: 2.4, rim: 1, wheel: 0.5, dash: 0.62, head: 0.12, leder: [0x5a3c22, 0x8a6a48] }
};

function grain() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) { const v = 150 + Math.random() * 90; d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---- Instrumente ---------------------------------------------------------------------
const F = (g, px, w = 700) => { g.font = `${w} ${px}px Archivo, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; };
const text = (g, t, x, y, px, col = '#f4f1ea', w) => { F(g, px, w); g.fillStyle = col; g.fillText(t, x, y); };
function dial(g, x, y, R, val, marks, o = {}) {
  const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22, at = q => a0 + (a1 - a0) * q; g.lineCap = 'butt';
  if (o.red) { g.strokeStyle = '#e02a18'; g.lineWidth = R * 0.07; g.beginPath(); g.arc(x, y, R * 0.93, at(o.red), a1); g.stroke(); }
  marks.forEach((m, i) => {
    const q = i / (marks.length - 1), a = at(q), c = Math.cos(a), s = Math.sin(a); g.strokeStyle = '#f4f1ea'; g.lineWidth = R * 0.03; g.beginPath(); g.moveTo(x + c * R * 0.84, y + s * R * 0.84); g.lineTo(x + c * R * 0.97, y + s * R * 0.97); g.stroke();
    text(g, m, x + c * R * 0.67, y + s * R * 0.67, R * 0.17); if (i < marks.length - 1) { const b = at((i + 0.5) / (marks.length - 1)); g.lineWidth = R * 0.015; g.beginPath(); g.moveTo(x + Math.cos(b) * R * 0.89, y + Math.sin(b) * R * 0.89); g.lineTo(x + Math.cos(b) * R * 0.97, y + Math.sin(b) * R * 0.97); g.stroke(); }
  });
  const a = at(Math.min(1.02, val)); g.strokeStyle = o.needle || '#ff5a3c'; g.lineWidth = R * 0.045; g.beginPath(); g.moveTo(x - Math.cos(a) * R * 0.14, y - Math.sin(a) * R * 0.14); g.lineTo(x + Math.cos(a) * R * 0.86, y + Math.sin(a) * R * 0.86); g.stroke(); g.fillStyle = '#26262a'; g.beginPath(); g.arc(x, y, R * 0.1, 0, 7); g.fill();
}
const seq = (n, k) => [...Array(n)].map((_, i) => String(i * k));
const powBar = (g, x, y, w, h, z, p, col) => { g.fillStyle = '#1b2a30'; g.fillRect(x, y, w, h); g.fillStyle = p > 0 ? col : '#35e0c0'; const o = x + w * z; if (p > 0) g.fillRect(o, y, w * (1 - z) * p, h); else g.fillRect(o + w * z * p, y, -w * z * p, h); g.fillStyle = '#fff'; g.fillRect(o - 1, y - 6, 3, h + 12); };
const PANELS = {
  habicht(g, W, H, s) { // digitale Anzeige: Leistungsband, links davon Rückgewinnung in Türkis
    for (let i = -6; i < 24; i++) { const on = i < 0 ? -s.pow * 6 > -i - 1 && s.pow < 0 : s.pow * 24 > i; g.fillStyle = on ? (i < 0 ? '#35e0c0' : i > 19 ? '#ff5a3c' : i > 14 ? '#ffc93c' : '#eef6f4') : '#24303a'; const h = 26 + Math.abs(i) / 24 * 34; g.fillRect(118 + i * 15.4, 84 - h, 11, h); }
    text(g, s.v, W / 2, 152, 116, '#ffffff', 800); text(g, 'km/h', W / 2, 222, 26, '#8fa5ad'); text(g, s.gear, 66, 152, 74, '#ffc93c', 800); text(g, s.kw, W - 76, 146, 50, s.pow < 0 ? '#35e0c0' : '#fff'); text(g, s.pow < 0 ? 'kW lädt' : 'kW', W - 76, 196, 24, '#8fa5ad');
  },
  kiesel(g, W, H, s) { // ein großes Rundinstrument für das Tempo, daneben Leistung
    dial(g, W / 2, 134, 118, s.kmh / 240, seq(9, 30), {}); g.fillStyle = '#0d0f12'; g.beginPath(); g.arc(W / 2, 134, 54, 0, 7); g.fill();
    text(g, s.v, W / 2, 128, 52, '#fff', 800); text(g, 'km/h', W / 2, 164, 18, '#9fb1b5'); text(g, s.gear, 76, 134, 92, '#ffc93c', 800);
    text(g, s.pow < 0 ? 'Lädt' : 'Leistung', W - 74, 40, 24, '#9fb1b5'); for (let i = -3; i < 9; i++) { g.fillStyle = (i < 0 ? s.pow * 3 <= i + 0.6 : s.pow * 9 > i) ? (i < 0 ? '#35e0c0' : '#ffc93c') : '#243036'; g.fillRect(W - 102, 178 - i * 13, 56, 9); }
  },
  donnerkeil(g, W, H, s) { // zwei klassische Rundinstrumente: Leistung und Tempo
    dial(g, 130, 130, 118, Math.max(0, s.pow), seq(6, 200), { red: 0.88 }); dial(g, W - 130, 130, 118, s.kmh / 320, seq(9, 40), {}); text(g, 'kW', 130, 196, 22, '#b9b2a2'); text(g, 'km/h', W - 130, 196, 19, '#b9b2a2'); text(g, s.gear, W / 2, 218, 42, '#ffc93c', 800); if (s.pow < 0) text(g, 'lädt', 130, 226, 24, '#35e0c0');
  },
  zitteraal(g, W, H, s) { // flaches Band: Leistung nach rechts, Rückgewinnung nach links
    text(g, s.v, W / 2, 96, 132, '#eafcff', 800); text(g, 'km/h', W / 2, 176, 24, '#79a6ad'); powBar(g, 40, 206, W - 80, 18, 0.25, s.pow, '#eafcff'); text(g, s.gear, 62, 96, 60, '#79a6ad');
  },
  brocken(g, W, H, s) { // Baustellenuhr: Tempo groß, Leistung als dicker Balken
    dial(g, 134, 130, 118, s.kmh / 240, seq(9, 30), { red: 0.85, needle: '#a6f04a' }); text(g, 'km/h', 134, 196, 20, '#b9b2a2'); text(g, s.v, W - 120, 84, 104, '#fff', 800); powBar(g, W - 226, 158, 206, 30, 0.25, s.pow, '#a6f04a'); text(g, s.gear, W - 120, 224, 44, '#ffc93c', 800);
  },
  kapriole(g, W, H, s) { // Bandtacho wie bei großen Wagen der Siebziger, darunter Leistung
    const x0 = 46, x1 = W - 50, at = v => x0 + (x1 - x0) * v / 280; g.fillStyle = '#e9dfc6'; g.fillRect(16, 20, W - 32, 124); g.strokeStyle = '#2a2118';
    for (let v = 0; v <= 280; v += 10) { const l = v % 40 ? 14 : 28; g.lineWidth = v % 40 ? 2 : 4; g.beginPath(); g.moveTo(at(v), 136); g.lineTo(at(v), 136 - l); g.stroke(); if (!(v % 40)) text(g, String(v), at(v), 84, 30, '#2a2118'); }
    text(g, 'km/h', W / 2, 42, 20, '#6a5a44'); g.fillStyle = '#e0431c'; g.fillRect(at(Math.min(282, s.kmh)) - 4, 24, 8, 116);
    text(g, s.gear, 54, 198, 62, '#ffc93c', 800); powBar(g, 104, 178, 250, 34, 0.25, s.pow, '#ffb04a'); text(g, s.pow < 0 ? 'lädt' : 'Leistung', 229, 232, 20, '#b9b2a2'); text(g, s.kw, W - 76, 190, 46, s.pow < 0 ? '#35e0c0' : '#fff'); text(g, 'kW', W - 76, 230, 20, '#b9b2a2');
  }
};

export class Cockpit {
  constructor(spec, car) {
    this.id = spec.id; this.car = car; this.S = SEAT[spec.id]; this.on = false; this.tint = 1; this.mats = []; this.t = 0; this.wheel = null; this.sway = 0; this.yaw = 0; this.lift = 0;
    this.g = new THREE.Group(); this.g.visible = false; car.userData.body.add(this.g);
    const c = this.cv = document.createElement('canvas'); c.width = 512; c.height = 256; this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.rt = new THREE.WebGLRenderTarget(512, 144, { type: THREE.HalfFloatType, samples: 2 }); this.rt.texture.wrapS = THREE.RepeatWrapping; this.rt.texture.repeat.x = -1; this.rt.texture.offset.x = 1;
    this.rear = new THREE.PerspectiveCamera(15, 512 / 144, 0.3, 6000); this.n = 0;
    if (spec.id === 'habicht') this.photo(); else this.interior(spec);
    this.g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; } });
  }
  mat(color, roughness = 0.85, x = {}) { const m = new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide, ...x }); this.mats.push([m, m.color.clone()]); return m; }
  add(geo, m, x = 0, y = 0, z = 0, p = this.g) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; }
  face(o, e = this.S.eye) { o.lookAt(0, 0, 0); const d = new THREE.Vector3(...e).sub(o.position); o.rotation.set(-Math.atan2(d.y, Math.hypot(d.x, d.z)), Math.atan2(d.x, d.z), 0, 'YXZ'); return o; }
  mirror(x, y, z, w, house) {
    const h = w * 144 / 512, sh = (a, b, r) => { const s = new THREE.Shape(); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; };
    const k = new THREE.Group(); k.position.set(x, y, z); this.g.add(k); const e = this.S.eye; k.rotation.set(-Math.atan2(e[1] - y, Math.hypot(e[0] - x, e[2] - z)), Math.atan2(e[0] - x, e[2] - z), 0, 'YXZ');
    const q = new THREE.ShapeGeometry(sh(w / 2, h / 2, h * 0.3), 6), p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
    this.glassHq = new THREE.MeshBasicMaterial({ map: this.rt.texture, color: 0xd8dde0 }); this.glassLq = new THREE.MeshStandardMaterial({ color: 0x3a4248, metalness: 1, roughness: 0.25 }); this.mg = this.add(q, this.glassHq, 0, 0, 0.002, k);
    this.add(new THREE.ExtrudeGeometry(sh(w / 2 + 0.007, h / 2 + 0.007, h * 0.34), { depth: 0.022, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3 }), house, 0, 0, -0.027, k);
    this.add(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 8), house, 0, h / 2 + 0.03, -0.03, k).rotation.x = -0.5;
  }
  photo() {
    const [x, y, z, w, h, tilt] = this.S.screen, dark = this.mat(0x0a0b0d, 0.5), m = this.S.mirror; this.wheel = this.car.userData.wheel; if (this.wheel) this.wheel.position.y = -0.045;
    const p = this.add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex }), x, y, z); p.rotation.set(0, Math.PI, 0); p.rotation.order = 'YXZ'; p.rotation.x = tilt; this.scr = p;
    this.mirror(m[0], m[1], m[2], m[3], dark);
  }
  interior(spec) {
    const S = this.S, H = SHAPES[spec.id], cab = dense(H.cab, 6), end = H.cab[H.cab.length - 1], [ex, ey, ez] = S.eye, st = dense(H.body, 5), gr = grain(); gr.repeat.set(6, 6); this.gr = gr;
    const at = (l, z) => { let i = 1; while (i < l.length - 1 && l[i][0] < z) i++; const a = l[i - 1], b = l[i], t = (z - a[0]) / (b[0] - a[0]); return a.map((v, j) => v + (b[j] - v) * t); };
    const base = this.car.userData.base, soft = this.mat(S.leder?.[0] ?? 0x1b1c1f, 0.92, { bumpMap: gr, bumpScale: 0.6 }), hard = this.mat(0x0d0e10, 0.6), cloth = this.mat(S.leder?.[1] ?? 0x2a2b2e, 1), trim = this.mat(spec.color, 0.45, { metalness: 0.2 }), metal = this.mat(0x9aa0a6, 0.32, { metalness: 0.9 });
    const v3 = p => new THREE.Vector3(...p), tube = (pts, r, m, n = 24) => this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v3)), n, r, 10), m);
    const ring = (z, grow) => cabRing(base, grow)(at(cab, z)), rf = S.head, zc = end[0], zf = ez + S.dash, half = at(st, ez + 0.4)[1] - 0.06;
    // Dach, Dachrahmen und Säulen folgen genau der Kabinenform. on: Punkt auf der Kabine beim Winkelschritt k (0 bis 16)
    const on = (z, k, grow) => { const r = ring(z, grow), i = Math.min(15, Math.floor(k)), t = k - i; return r[i].map((v, j) => v + (r[i + 1][j] - v) * t); };
    const zs = [...Array(10)].map((_, i) => ez - 0.7 + (rf - ez + 0.7) * i / 9); this.add(loft(zs.map(z => ring(z, -0.012).slice(4, 13))), cloth);
    tube([...Array(13)].map((_, i) => on(rf, 4.6 + 6.8 * i / 12, -0.02)), 0.026, hard, 40);
    for (const q of [1, -1]) {
      const K = k => q > 0 ? k : 16 - k; tube([...Array(9)].map((_, i) => on(rf + (zc - rf) * i / 8, K(4.6 - 3.2 * (i / 8) ** 1.3), -0.025)), 0.03, hard, 32);
      tube([...Array(7)].map((_, i) => on(ez - 0.7 + (rf - ez + 0.7) * i / 6, K(4.6), -0.02)), 0.024, hard); tube([0, 1, 2, 3, 4].map(i => on(ez - 0.3 - i * 0.02, K(i * 1.15), -0.03)), 0.05, hard, 12);
    }
    // Türen mit Brüstung
    for (const q of [1, -1]) {
      const zz = [...Array(9)].map((_, i) => ez - 0.8 + (zc - ez + 0.8) * i / 8), bw = z => Math.min(at(st, z)[1] - 0.05, half + 0.03);
      this.add(loft(zz.map(z => { const w = bw(z) * q, y = base + 0.02; return [[w, y + 0.03, z], [w - 0.05 * q, y + 0.035, z], [w - 0.1 * q, y - 0.02, z], [w - 0.07 * q, y - 0.12, z], [w - 0.09 * q, y - 0.3, z], [w - 0.07 * q, 0.2, z]]; })), soft);
      this.add(loft(zz.slice(2, 8).map((z, i) => { const w = bw(z) * q, y = base - 0.13 - i * 0.004; return [[w - 0.085 * q, y, z], [w - 0.098 * q, y - 0.05, z], [w - 0.095 * q, y - 0.1, z]]; })), trim); this.add(new THREE.CapsuleGeometry(0.012, 0.14, 4, 8).rotateX(Math.PI / 2), metal, (half - 0.075) * q, base - 0.07, ez + 0.38);
    }
    // Armaturenbrett: gewölbtes Profil von Tür zu Tür
    const yd = Math.max(base + 0.03, end[2] + 0.03, ey - 0.235), yc = end[2] - 0.01, X = [...Array(17)].map((_, i) => (i / 8 - 1) * (half - 0.02));
    const prof = x => { const b = 0.05 * (x / half) ** 2, f = zf + b; return [[x, 0.3, f + 0.16], [x, yd - 0.3, f + 0.1], [x, yd - 0.2, f + 0.035], [x, yd - 0.11, f + 0.02], [x, yd - 0.05, f + 0.005], [x, yd - 0.015, f + 0.02], [x, yd, f + 0.06], [x, yd - 0.004, f + 0.14], [x, yd + (yc - yd) * 0.55, f + (zc - f) * 0.6], [x, yc - 0.01, zc + 0.04]]; };
    this.add(loft(X.map(prof)), soft); const band = X.map(x => { const p = prof(x); return [[x, p[3][1] + 0.022, p[3][2] - 0.007], [x, p[3][1], p[3][2] - 0.009], [x, p[3][1] - 0.022, p[3][2] - 0.004]]; }); this.add(loft(band), trim);
    // Mittelkonsole, Lüftungsdüsen, Schalter
    this.add(new THREE.BoxGeometry(0.24, 0.5, 0.3), hard, 0, yd - 0.46, zf + 0.17); this.add(new THREE.BoxGeometry(0.2, 0.22, 0.75), soft, 0, 0.42, ez + 0.4);
    for (const x of [-0.07, 0.07, -half + 0.14, half - 0.1]) { this.add(new THREE.BoxGeometry(0.115, 0.05, 0.02), hard, x, yd - 0.055, zf + 0.012 + 0.05 * (x / half) ** 2); for (let i = 0; i < 4; i++) this.add(new THREE.BoxGeometry(0.105, 0.003, 0.012), metal, x, yd - 0.073 + i * 0.012, zf + 0.002 + 0.05 * (x / half) ** 2); }
    for (let i = 0; i < 3; i++) { const k = this.add(new THREE.CylinderGeometry(0.018, 0.02, 0.012, 24).rotateX(Math.PI / 2), metal, -0.07 + i * 0.07, yd - 0.17, zf + 0.008); k.userData.k = 1; }
    // Instrumententräger mit Haube
    const wide = 0.27, hi = spec.id === 'zitteraal' ? 0.11 : 0.135, sy = yd - 0.028, sz = zf - 0.045;
    const hood = [...Array(7)].map((_, i) => { const z = sz - 0.05 + i * 0.045, k = 1 - i * 0.03, r = []; for (let a = 0; a <= 16; a++) { const t = Math.PI * a / 16; r.push([ex + Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.45 * (wide / 2 + 0.022) * k, sy - hi / 2 + Math.sin(t) ** 0.55 * (hi + 0.024) * k, z]); } return r; }); this.add(loft(hood), soft);
    const scr = this.scr = this.add(new THREE.PlaneGeometry(wide, hi), new THREE.MeshBasicMaterial({ map: this.tex }), ex, sy, sz + 0.01); this.face(scr); scr.rotation.x *= 0.7; this.add(new THREE.PlaneGeometry(wide + 0.05, hi + 0.05), hard, ex, sy, sz + 0.035).rotation.copy(scr.rotation);
    // Lenkrad
    const h = new THREE.Group(), w = this.wheel = new THREE.Group(), R = spec.id === 'zitteraal' ? 0.175 : 0.188, wy = ey - 0.3; h.position.set(ex, wy, ez + S.wheel); h.rotation.x = 0.34; h.add(w); this.g.add(h);
    const rim = a => { const x = Math.cos(a), y = Math.sin(a), lo = -S.rim, up = spec.id === 'zitteraal' ? 0.8 : 1.2; return new THREE.Vector3(x * R * (S.rim < 0.8 ? 1.08 : 1), Math.max(lo + (y - lo) * 0.12 * (y < lo), Math.min(up, y)) * R, 0); };
    const cur = (a, b, n) => new THREE.CatmullRomCurve3([...Array(n)].map((_, i) => rim(a + (b - a) * i / (n - 1)))), full = new THREE.CatmullRomCurve3([...Array(48)].map((_, i) => rim(Math.PI * 2 * i / 48)), true);
    const leather = this.mat(0x141416, 0.7, { bumpMap: gr, bumpScale: 0.5 }); this.add(new THREE.TubeGeometry(full, 96, 0.0155, 12, true), leather, 0, 0, 0, w); this.add(new THREE.TubeGeometry(cur(Math.PI / 2 - 0.09, Math.PI / 2 + 0.09, 6), 8, 0.0162, 12), trim, 0, 0, 0, w);
    const sp = spec.id === 'donnerkeil' ? metal : hard; for (const a of S.rim < 0.8 ? [0, Math.PI] : [0.05, Math.PI - 0.05, -Math.PI / 2]) { const e = rim(a), l = e.length(), b = this.add(new THREE.BoxGeometry(l - 0.03, a < -1 ? 0.03 : 0.036, 0.012), sp, e.x / 2, e.y / 2, 0.012, w); b.rotation.z = Math.atan2(e.y, e.x); }
    this.add(new THREE.CylinderGeometry(0.052, 0.058, 0.04, 28).rotateX(Math.PI / 2), leather, 0, 0, 0.012, w); this.add(new THREE.TorusGeometry(0.052, 0.003, 8, 28), trim, 0, 0, -0.008, w); this.add(new THREE.CylinderGeometry(0.035, 0.045, 0.22, 16).rotateX(Math.PI / 2), hard, 0, 0, 0.13, h);
    for (const q of [1, -1]) this.add(new THREE.CapsuleGeometry(0.008, 0.11, 4, 8).rotateZ(Math.PI / 2 - q * 0.25), hard, q * 0.1, 0.035, 0.06, h);
    const top = ring(rf, -0.02)[8]; this.mirror(0, Math.min(top[1] - 0.075, ey + 0.16), rf + 0.1, 0.2, hard);
  }
  show(v, hq) {
    this.mg.material = hq ? this.glassHq : this.glassLq; if (v === this.on) return; this.on = v; this.g.visible = v;
    const u = this.car.userData; for (const o of u.shell) { if (v) { o.userData.m = o.material; o.material = HIDDEN; } else o.material = o.userData.m; } if (u.hood) u.hood.visible = v;
  }
  // c: Auto aus der Physik, d: Antrieb
  update(c, d, dt) {
    if (this.wheel) { this.st = (this.st || 0) + (c.steer - (this.st || 0)) * Math.min(1, dt * 14); this.wheel.rotation.z = this.st * this.S.turn; }
    const k = c.sf?.tunnel ? 0.3 : 1; if (Math.abs(k - this.tint) > 0.01) { this.tint += (k - this.tint) * Math.min(1, dt * 6); for (const [m, b] of this.mats) m.color.copy(b).multiplyScalar(this.tint); }
    if ((this.t -= dt) > 0) return; this.t = 0.045; const g = this.cv.getContext('2d'), v = c.v[0] * c.f[0] + c.v[1] * c.f[1] + c.v[2] * c.f[2];
    g.fillStyle = '#07090b'; g.fillRect(0, 0, 512, 256);
    PANELS[this.id](g, 512, 256, { kmh: c.speed * 3.6, v: String(Math.round(c.speed * 3.6)), gear: v < -1 ? 'R' : 'D', pow: Math.max(-1, Math.min(1, d.pow)), kw: String(Math.abs(Math.round(d.kw / 5) * 5)) });
    this.tex.needsUpdate = true;
  }
  camera(cam, c, dt) {
    const v = c.speed, k = Math.min(1, dt * 5), lat = c.ground ? c.steer * Math.min(1, v / 22) : 0; this.sway += (lat - this.sway) * k; this.yaw += (c.steer * Math.min(1, v / 8) - this.yaw) * Math.min(1, dt * 3.5);
    const l = c.ground ? Math.max(-0.02, -Math.max(0, c.N / 13 - 1) * 0.012) : 0.014; this.lift += (l - this.lift) * Math.min(1, dt * 9);
    this.car.updateMatrixWorld(true); const m = this.car.userData.body.matrixWorld, e = this.S.eye;
    // Kopf neigt sich nach außen, der Blick geht in die Kurve
    cam.position.set(e[0] + this.sway * 0.03, e[1] + this.lift, e[2]).applyMatrix4(m);
    const q = new THREE.Quaternion().setFromRotationMatrix(m), r = new THREE.Quaternion().setFromEuler(new THREE.Euler(-this.S.pitch, Math.PI - this.yaw * 0.13, 0, 'YXZ')); r.setFromEuler(new THREE.Euler(this.S.pitch, Math.PI - this.yaw * 0.13, 0, 'YXZ')); cam.quaternion.copy(q).multiply(r);
    cam.up.setFromMatrixColumn(m, 1);
  }
  // Rückspiegel: zweites kleines Bild nach hinten, jedes zweite Bild
  reflect(st) {
    if (!st.hq || this.n++ % 2) return; const m = this.car.userData.body.matrixWorld, r = st.r, vis = this.car.visible, sh = r.shadowMap.autoUpdate;
    this.rear.position.set(0, this.S.eye[1] + 0.06, -1.7).applyMatrix4(m); this.rear.quaternion.setFromRotationMatrix(m); this.rear.rotateX(-0.045);
    this.car.visible = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.render(st.scene, this.rear); r.setRenderTarget(null); r.shadowMap.autoUpdate = sh; this.car.visible = vis;
  }
  dispose() { this.show(false, true); this.rt.dispose(); this.tex.dispose(); this.gr?.dispose(); this.glassHq.dispose(); this.glassLq.dispose(); }
}
