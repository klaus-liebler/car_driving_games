// Startbildschirm: das Fahrerlager. Der Anzeigeturm neben dem Auto ist das Menü.
import * as THREE from 'three';
import { A } from './assets.js';
import { chain } from './pieces.js';
import { World, Car, Bot, CARS, DT } from './sim.js';
import { buildCar } from './carmodel.js';

const $ = id => document.getElementById(id);
let pcs; export const KULISSE = { id: 'kulisse', name: 'Fahrerlager', theme: 'heide', laps: 9999, get pieces() { return pcs ||= chain([9, 10, 1], 's loop s3 l2 s hill l2 s3 auto'); } };
// Blickachsen: d in die Tiefe, r nach rechts. So steht die Abendsonne seitlich rechts.
const D = new THREE.Vector3(0.53, 0, -0.848), R = new THREE.Vector3(0.848, 0, 0.53), O = new THREE.Vector3(337, 0, 444), UP = new THREE.Vector3(0, 1, 0);
const at = (r, y, d) => O.clone().addScaledVector(R, r).addScaledVector(D, d).setY(y);
export const FOCUS = at(0, 0, 12);
const YAW = Math.atan2(-D.x, -D.z); // Tafeln schauen zur Kamera
const ROWS = [['go', 'FAHREN'], ['car', 'AUTO'], ['track', 'STRECKE'], ['edit', 'STRECKENEDITOR'], ['set', 'EINSTELLUNGEN']];
const DISP = '"Dela Gothic One", Archivo, system-ui, sans-serif';

function tex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const mk = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };

export class Home {
  constructor(stage) {
    this.st = stage; this.focus = FOCUS; this.on = false; this.sel = -1; this.view = 'main'; this.t = 0; this.mouse = [0, 0]; this.sub = {}; this.push = ROWS.map(() => 0);
    this.world = new World(KULISSE); this.world.yard = { x: O.x + 2, z: O.z, r: 27 }; const near = t => { const v = new THREE.Vector3(t.x, 0, t.z).sub(O), d = v.dot(D), r = v.dot(R); return d > -30 && d < 150 && Math.abs(r + d * 0.12) < 24 + d * 0.16; }; this.world.trees = this.world.trees.filter(t => !near(t));
    this.build(); addEventListener('pointermove', e => { this.mouse = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; });
    document.fonts?.load?.(`40px ${DISP}`, 'Ü').then(() => { this.title(); this.labels(this.sub); }).catch(() => {});
  }
  build() {
    const g = this.g = new THREE.Group(); g.visible = false; this.st.scene.add(g);
    const M = (color, roughness = 0.7, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...x }), steel = M(0x8c9398, 0.4, { metalness: 0.8 }), dark = M(0x16191c, 0.6), red = M(0xc8361f, 0.6), cream = M(0xe9dfca, 0.8), rubber = M(0x141416, 0.95), wood = M(0x8a6a45, 0.9), teal = M(0x14616b, 0.7);
    // Platz: Asphalt mit verblasster Markierung, der Rand läuft in die Wiese aus
    const pt = tex(1024, 1024), c = pt.image.getContext('2d'); c.fillStyle = '#4b4d55'; c.fillRect(0, 0, 1024, 1024); if (A.asphalt) for (let i = 0; i < 64; i++) c.drawImage(A.asphalt.image, (i % 8) * 128, (i >> 3) * 128, 129, 129);
    c.strokeStyle = '#d9d4c6b0'; c.lineWidth = 4; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(330 + i * 92, 380); c.lineTo(330 + i * 92, 560); c.stroke(); } for (let i = 0; i < 40; i++) { const x = Math.random() * 1024, y = Math.random() * 1024, q = c.createRadialGradient(x, y, 0, x, y, 40); q.addColorStop(0, '#08080a50'); q.addColorStop(1, '#08080a00'); c.fillStyle = q; c.fillRect(x - 40, y - 40, 80, 80); }
    c.globalCompositeOperation = 'destination-in'; c.filter = 'blur(14px)'; c.fillStyle = '#000'; c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2, q = 470 + Math.sin(a * 5) * 10 + Math.sin(a * 11) * 7; c.lineTo(512 + Math.cos(a) * q, 512 + Math.sin(a) * q); } c.fill();
    const pad = mk(new THREE.PlaneGeometry(56, 56).rotateX(-Math.PI / 2), M(0xffffff, 0.85, { map: pt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, normalMap: A.asphalt_n || null }), ...at(2, 0.02, 0).toArray(), g); pad.rotation.y = YAW; pad.castShadow = false; pad.renderOrder = -1;
    // Gitterträger
    const truss = (a, b, w, p) => { const v = b.clone().sub(a), L = v.length(), o = new THREE.Group(); o.position.copy(a); o.quaternion.setFromUnitVectors(UP, v.normalize()); p.add(o); const h = w / 2; for (const x of [-h, h]) for (const z of [-h, h]) mk(new THREE.CylinderGeometry(0.035, 0.035, L, 8), steel, x, L / 2, z, o); const n = Math.round(L / w), s = L / n, dg = Math.hypot(s, w), q = Math.atan2(w, s); const di = new THREE.CylinderGeometry(0.018, 0.018, dg, 6); for (let i = 0; i < n; i++) for (const k of [-h, h]) { mk(di, steel, 0, (i + 0.5) * s, k, o).rotation.z = i & 1 ? q : -q; mk(di, steel, k, (i + 0.5) * s, 0, o).rotation.x = i & 1 ? q : -q; } };
    // Startgerüst mit Schriftzug
    const G = this.gate = new THREE.Group(); G.position.copy(at(-4.4, 0, 6.5)); G.rotation.y = YAW; g.add(G); const V = (x, y, z) => new THREE.Vector3(x, y, z);
    truss(V(-5.4, 0, 0), V(-5.4, 6.9, 0), 0.5, G); truss(V(5.4, 0, 0), V(5.4, 6.9, 0), 0.5, G); truss(V(-5.7, 6.9, 0), V(5.7, 6.9, 0), 0.5, G); for (const x of [-5.4, 5.4]) mk(new THREE.BoxGeometry(1.5, 0.35, 1.5), M(0x9a968c, 0.9, { map: A.beton || null }), x, 0.17, 0, G);
    this.tt = tex(1536, 384); const tm = new THREE.MeshStandardMaterial({ map: this.tt, roughness: 0.8, emissive: 0xffffff, emissiveMap: this.tt, emissiveIntensity: 0.28 }); mk(new THREE.PlaneGeometry(10, 2.5), tm, 0, 5.45, 0.36, G); mk(new THREE.BoxGeometry(10.1, 2.6, 0.08), dark, 0, 5.45, 0.3, G);
    // Anzeigeturm
    const P = this.tower = new THREE.Group(); g.add(P); for (const x of [-2.2, 2.2]) truss(V(x, 0, -0.45), V(x, 7.3, -0.45), 0.36, P); mk(new THREE.BoxGeometry(5.6, 0.4, 1.3), M(0x9a968c, 0.9, { map: A.beton || null }), 0, 0.2, -0.35, P);
    this.rows = ROWS.map(([id], i) => { const o = new THREE.Group(), t = tex(1024, i ? 208 : 272), h = i ? 1.06 : 1.4, y = i ? 5.72 - 1.17 * i - 0.18 : 5.9; o.position.set(0, y + 0.2, 0); P.add(o); mk(new THREE.BoxGeometry(5.3, h, 0.24), i ? dark : red, 0, 0, -0.13, o); const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.5 }), f = mk(new THREE.PlaneGeometry(5.2, h - 0.08), m, 0, 0, 0, o); f.castShadow = false; return { id, o, t, m, h }; });
    this.cap = mk(new THREE.PlaneGeometry(5.2, 1.3), tm, 0, 7.72, 0, P); // im Hochformat trägt der Turm den Schriftzug
    // Beiwerk: Reifenstapel, Hütchen, Zeltdach, Fahnen, Kisten
    const tor = new THREE.TorusGeometry(0.29, 0.13, 10, 24).rotateX(Math.PI / 2), stack = (r, d, n) => { for (let i = 0; i < n; i++) { const p = at(r + (Math.random() - 0.5) * 0.06, 0.13 + i * 0.245, d + (Math.random() - 0.5) * 0.06); mk(tor, i === n - 1 ? cream : i % 2 ? rubber : red, ...p.toArray(), g); } };
    for (const [r, d, n] of [[-8.6, 3.2, 4], [-7.9, 3.5, 3], [-8.4, 2.5, 2], [1.35, 5.2, 4], [0.65, 5.4, 3], [8.6, 2.2, 4], [9.3, 2.5, 3]]) stack(r, d, n);
    const cone = new THREE.LatheGeometry([[0, 0.55], [0.03, 0.55], [0.13, 0.05], [0.2, 0.05], [0.2, 0], [0, 0]].map(p => new THREE.Vector2(...p)).reverse(), 18), band = new THREE.CylinderGeometry(0.062, 0.088, 0.12, 18, 1, true); for (const [r, d] of [[-5.6, -1.6], [-6.4, 0.6], [1.1, 1.8], [2, -0.8]]) { mk(cone, red, ...at(r, 0, d).toArray(), g); mk(band, cream, ...at(r, 0.34, d).toArray(), g); }
    const T = new THREE.Group(); T.position.copy(at(-12.5, 0, 9)); T.rotation.y = YAW + 0.25; g.add(T); for (const x of [-2.6, 2.6]) for (const z of [-2, 2]) mk(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 8), steel, x, 1.35, z, T); mk(new THREE.ConeGeometry(4.05, 1.3, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, 0.8), M(0xe9dfca, 0.9, { side: THREE.DoubleSide }), 0, 3.3, 0, T); for (const z of [-2.3, 2.3]) mk(new THREE.BoxGeometry(5.7, 0.4, 0.03), teal, 0, 2.52, z, T); mk(new THREE.BoxGeometry(3.4, 0.07, 0.8), wood, 0, 0.95, 0, T); for (const x of [-1.5, 1.5]) mk(new THREE.BoxGeometry(0.08, 0.9, 0.7), wood, x, 0.47, 0, T); mk(new THREE.BoxGeometry(0.7, 0.4, 0.4), red, -0.8, 1.2, 0, T);
    this.flags = [[-10, 8, teal], [10.6, 5, red], [12.2, 6.2, teal]].map(([r, d, m]) => { const p = at(r, 0, d), q = new THREE.PlaneGeometry(0.9, 3.4, 6, 12); mk(new THREE.CylinderGeometry(0.03, 0.045, 5, 8), steel, p.x, 2.5, p.z, g); const mm = m.clone(); mm.side = THREE.DoubleSide; const f = mk(q.translate(0.47, 0, 0), mm, p.x, 3.2, p.z, g); f.rotation.y = YAW; f.userData.b = q.attributes.position.array.slice(); return f; });
    this.title();
  }
  title() {
    const c = this.tt.image.getContext('2d'), W = 1536, H = 384; c.fillStyle = '#ece2cd'; c.fillRect(0, 0, W, H); c.fillStyle = '#c8361f'; for (let i = 0; i < 7; i++) c.fillRect(0, H - 30 + i * 9, W * (1 - i * 0.12), 5); c.fillStyle = '#14616b'; for (let i = 0; i < 4; i++) c.fillRect(W * (0.3 + i * 0.16), 14 + i * 9, W, 5);
    c.font = `170px ${DISP}`; c.textBaseline = 'middle'; const s = 'Überschlag', w = [...s].map(k => c.measureText(k).width), sum = w.reduce((a, b) => a + b, 0), f = Math.min(1.25, (W - 130) / sum); let x = (W - sum * f) / 2;
    [...s].forEach((k, i) => { c.save(); c.translate(x + w[i] * f / 2, H / 2 + 6); c.scale(f, f); c.textAlign = 'center'; c.fillStyle = i === 0 ? '#c8361f' : '#151b20'; c.fillText(k, 0, 0); c.restore(); x += w[i] * f; }); this.tt.needsUpdate = true;
  }
  // Klapptafeln: jeder Buchstabe auf einem eigenen Plättchen
  labels(sub) {
    this.sub = sub; this.rows.forEach((r, i) => {
      const c = r.t.image.getContext('2d'), W = 1024, H = r.t.image.height, s = ROWS[i][1], n = Math.max(10, s.length), big = !i, hot = i === this.sel; c.fillStyle = big ? (hot ? '#ff6a44' : '#c8361f') : hot ? '#24343a' : '#101518'; c.fillRect(0, 0, W, H);
      const tw = Math.min(big ? 104 : 68, (W - 40) / n), th = big ? 150 : 104, y = big ? 26 : 16, x0 = 26; for (let k = 0; k < (big ? s.length : n); k++) { const x = x0 + k * tw; c.fillStyle = big ? '#231512' : '#1f272b'; c.beginPath(); c.roundRect(x, y, tw - 6, th, 7); c.fill(); if (s[k]) { c.font = `800 ${big ? 128 : 84}px Archivo, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = big ? '#fff3dc' : hot ? '#ffc93c' : '#f3ead6'; c.fillText(s[k], x + (tw - 6) / 2, y + th / 2 + 5, tw - 10); } c.fillStyle = '#0008'; c.fillRect(x, y + th / 2 - 1, tw - 6, 3); }
      c.font = `600 ${big ? 46 : 40}px Archivo, system-ui, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = big ? '#ffe9d2' : '#a9bcc0'; c.fillText(sub[r.id] || '', 30, H - (big ? 26 : 26), W - 60); r.t.needsUpdate = true;
    });
  }
  select(i) { if (i === this.sel) return; this.sel = i; this.labels(this.sub); }
  setCar(spec) {
    if (this.car) { this.car.removeFromParent(); this.car.traverse(o => { if (!o.userData.keep) o.geometry?.dispose(); o.material?.dispose(); }); }
    const c = this.car = buildCar(spec); for (const w of c.userData.wheels) if (w.front) w.h.rotation.y = 0.32; this.g.add(c); this.place();
  }
  place() { // Aufstellung für Quer- und Hochformat
    const tall = this.tall = innerWidth / innerHeight < 1; this.cap.visible = tall; this.gate.visible = !tall; this.tower.position.copy(at(tall ? 4.6 : 4.75, 0, 3)); this.tower.rotation.y = YAW - (tall ? 0 : 0.2);
    if (this.car) { this.car.position.copy(at(tall ? 4.3 : -2.3, 0.02, tall ? -2.5 : 0.4)); this.car.rotation.y = YAW + (tall ? 0.95 : 0.62); }
  }
  open(spec) {
    this.on = true; this.g.visible = true; this.st.setTheme('heide'); this.st.buildTrack(this.world); this.setCar(spec); this.view = 'main'; this.cam = null;
    // Zwei Computerfahrer drehen im Hintergrund ihre Runden
    this.bots = [0, 1].map(i => { const s = CARS[(CARS.indexOf(spec) + 1 + i) % CARS.length], c = new Car(this.world, s), b = new Bot(c, 0.92), g = buildCar(s); g.matrixAutoUpdate = false; this.g.add(g); for (let k = 0; k < (i ? 9 : 1.5) / DT; k++) this.drive({ c, b }); return { c, b, g, r: 0 }; }); this.acc = 0;
  }
  drive({ c, b }) { c.step(b.input()); if (c.events.some(e => e.k === 'respawn')) b.seek(); c.events.length = 0; }
  close() { if (!this.on) return; this.on = false; this.g.visible = false; for (const b of this.bots) { b.g.removeFromParent(); b.g.traverse(o => { if (!o.userData.keep) o.geometry?.dispose(); o.material?.dispose(); }); } this.bots = []; }
  frame(dt) {
    this.t += dt; this.acc += dt; while (this.acc >= DT) { this.acc -= DT; for (const b of this.bots) this.drive(b); }
    for (const b of this.bots) { const { c, g } = b, u = new THREE.Vector3(...c.u), f = new THREE.Vector3(...c.f), l = new THREE.Vector3().crossVectors(u, f).normalize(); u.crossVectors(f, l); g.matrix.makeBasis(l, u, f).setPosition(...c.p); g.matrixWorldNeedsUpdate = true; b.r += c.speed / g.userData.r * dt; for (const w of g.userData.wheels) w.s.rotation.x = b.r; }
    for (const f of this.flags) { const p = f.geometry.attributes.position, b = f.userData.b; for (let i = 0; i < p.count; i++) { const x = b[i * 3]; p.setZ(i, Math.sin(x * 4 - this.t * 5 + b[i * 3 + 1]) * 0.14 * x); } p.needsUpdate = true; }
    if (this.tall !== innerWidth / innerHeight < 1) this.place();
    this.rows.forEach((r, i) => { const on = i === this.sel ? 1 : 0; this.push[i] += (on - this.push[i]) * Math.min(1, dt * 12); r.o.position.z = this.push[i] * 0.22; r.m.emissiveIntensity = 0.5 + this.push[i] * 0.35; });
    const cam = this.st.cam, w = innerWidth / innerHeight, s = Math.sin(this.t * 0.25) * 0.25, mx = this.mouse[0] * 0.35, my = this.mouse[1] * 0.12; let p, l, f;
    if (this.view === 'car') { // Das Auto steht mitten in der Fläche, die Liste und Werte frei lassen
      const a = this.t * 0.18 + 2.6, q = this.car.position, R = document.getElementById('hCarL').getBoundingClientRect(), I = document.getElementById('hCarI').getBoundingClientRect(), hoch = w < 1;
      const x0 = hoch ? 0 : R.right / innerWidth, y0 = hoch ? I.bottom / innerHeight : 0, y1 = hoch ? R.top / innerHeight : I.top / innerHeight, hy = Math.tan(21 * Math.PI / 180), hx = hy * w;
      const k = Math.max(5.6, 2.9 / (hx * (1 - x0)) + 0.8, 1.35 / (hy * Math.max(0.15, y1 - y0)) + 1.6), ax = Math.atan(x0 * hx), ay = Math.atan((1 - y0 - y1) * hy);
      p = new THREE.Vector3(q.x + Math.cos(a) * k, 1.5 + (k - 5.6) * 0.12, q.z + Math.sin(a) * k); const d = q.clone().setY(0.75).sub(p).normalize(), r = new THREE.Vector3().crossVectors(d, UP).normalize();
      d.applyAxisAngle(r, -ay).applyAxisAngle(UP, ax); l = p.clone().addScaledVector(d, k); f = 42;
    }
    else if (w < 1) { const k = Math.max(0, 0.62 - w) * 14; p = at(4.6 + s + mx * 0.5, 1.9, -9.6 - k); l = at(4.6, 3.1, 3); f = 54; }
    else { const k = Math.max(0, 1.72 - w) * 9; p = at(0.4 + s + mx, 1.75 - my, -9.4 - k); l = at(0.75, 2.95, 3); f = 41; }
    if (!this.cam) this.cam = { p: p.clone(), l: l.clone(), f }; const k = 1 - Math.exp(-dt * 4); this.cam.p.lerp(p, k); this.cam.l.lerp(l, k); this.cam.f += (f - this.cam.f) * k;
    cam.position.copy(this.cam.p); cam.up.copy(UP); cam.fov = this.cam.f; cam.near = 0.2; cam.updateProjectionMatrix(); cam.lookAt(this.cam.l); cam.updateMatrixWorld();
    // Unsichtbare Knöpfe genau über den Tafeln: Maus, Finger, Tastatur und Vorleseprogramme funktionieren wie gewohnt
    if (this.view === 'main') this.rows.forEach(r => { r.o.updateWorldMatrix(true, false); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const x of [-2.65, 2.65]) for (const y of [-r.h / 2, r.h / 2]) { const v = new THREE.Vector3(x, y, 0).applyMatrix4(r.o.matrixWorld).project(cam); a = Math.min(a, v.x); c = Math.max(c, v.x); b = Math.min(b, v.y); d = Math.max(d, v.y); } const e = $('h_' + r.id).style; e.left = (a + 1) / 2 * innerWidth + 'px'; e.width = (c - a) / 2 * innerWidth + 'px'; e.top = (1 - d) / 2 * innerHeight + 'px'; e.height = (d - b) / 2 * innerHeight + 'px'; });
  }
}
