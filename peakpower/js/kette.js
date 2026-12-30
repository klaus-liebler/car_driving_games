// Laufwerk des Kettenfahrzeugs: Gliederkette, Laufrollen an Schwingarmen, Leitrad vorn, Antriebsrad hinten.
// Die Kette wird jedes Bild straff um die Räder gelegt, die Glieder am Boden stehen still, wie bei einer echten Kette.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const GLIEDER = 60, BREIT = 0.38, DICK = 0.045, TAU = Math.PI * 2;
const fest = l => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g));
const scheibe = (r, b, x = 0, n = 28) => new THREE.CylinderGeometry(r, r, b, n).rotateZ(Math.PI / 2).translate(x, 0, 0);

// Rolle mit zwei Laufflächen; dazwischen laufen die Führungszähne der Kette
function rolle(R) {
  const gummi = [], alu = [];
  for (const q of [-1, 1]) { gummi.push(new THREE.TorusGeometry(R - 0.035, 0.035, 8, 30).rotateY(Math.PI / 2).scale(1.7, 1, 1).translate(q * 0.1, 0, 0)); gummi.push(scheibe(R - 0.05, 0.05, q * 0.1)); alu.push(new THREE.TorusGeometry(R - 0.075, 0.014, 6, 28).rotateY(Math.PI / 2).translate(q * 0.128, 0, 0)); for (let i = 0; i < 6; i++) alu.push(new THREE.BoxGeometry(0.03, R * 0.6, 0.05).translate(q * 0.125, R * 0.4, 0).rotateX(i * TAU / 6)); alu.push(scheibe(R * 0.26, 0.08, q * 0.13, 16)); }
  gummi.push(scheibe(R * 0.3, 0.2)); return [fest(gummi), fest(alu)];
}
// Antriebsrad mit Zähnen
function zahnrad(R) {
  const a = [scheibe(R * 0.3, 0.34, 0, 18)];
  for (const q of [-1, 1]) { a.push(scheibe(R - 0.06, 0.03, q * 0.09)); for (let i = 0; i < 14; i++) a.push(new THREE.BoxGeometry(0.03, 0.075, 0.05).translate(q * 0.09, R - 0.035, 0).rotateX(i * TAU / 14)); for (let i = 0; i < 7; i++) a.push(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 6).rotateZ(Math.PI / 2).translate(q * 0.115, R * 0.55, 0).rotateX(i * TAU / 7)); }
  return fest(a);
}

export class Laufwerk {
  // mk(geo, material, eltern) legt ein Teil mit Schatten an, mt sind die Materialien des Fahrzeugs
  constructor(spec, g, mt, mk) {
    this.s = spec; const K = spec.kette, sp = this.sp = 0.15, [rg, ra] = rolle(this.R = spec.rad - DICK - 0.012), [lg, la] = rolle(K.r), zg = zahnrad(K.r), stange = new THREE.CylinderGeometry(1, 1, 1, 8);
    // Kettenglied: Gummiplatte mit Stollen außen, Führungszahn innen (y zeigt nach außen, z in Laufrichtung)
    const platte = fest([new THREE.BoxGeometry(BREIT, 0.026, sp * 0.93), new THREE.BoxGeometry(BREIT * 0.98, 0.036, sp * 0.3).translate(0, 0.022, 0), new THREE.BoxGeometry(BREIT * 0.3, 0.03, sp * 0.62).translate(0, 0.016, 0)]);
    const stahl = fest([new THREE.BoxGeometry(0.045, 0.07, sp * 0.42).translate(0, -0.045, 0), new THREE.BoxGeometry(BREIT + 0.03, 0.016, 0.024).translate(0, 0, sp * 0.42)]);
    this.kp = new THREE.InstancedMesh(platte, mt.reifen, GLIEDER * 2); this.ks = new THREE.InstancedMesh(stahl, mt.alu, GLIEDER * 2); this.ks.instanceMatrix = this.kp.instanceMatrix; this.kp.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (const m of [this.kp, this.ks]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = m.material === mt.lack ? false : true; g.add(m); }
    this.seiten = [-1, 1].map(q => { const x = -q * spec.b, gr = new THREE.Group(); gr.position.x = x; g.add(gr); const rad = (a, b) => { const n = new THREE.Group(); mk(a, mt.reifen, n); if (b) mk(b, mt.alu, n); gr.add(n); return n; };
      const vorn = rad(lg, la), hinten = new THREE.Group(); mk(zg, mt.alu, hinten); gr.add(hinten); vorn.position.set(0, K.y, K.z); hinten.position.set(0, K.y, -K.z);
      const oben = [0.62, -0.62].map(z => { const o = mk(scheibe(0.07, 0.26, 0, 14), mt.dunkel, gr); o.position.set(0, K.y + K.r - 0.095, z); return o; });
      // Rahmenträger und Schwingarme
      const innen = q * 0.2; mk(new THREE.BoxGeometry(0.09, 0.15, K.z * 1.9).translate(innen, 0.17, 0), mt.dunkel, gr);
      const rollen = spec.xs.map(z => ({ z, n: rad(rg, ra), arm: mk(stange, mt.farbe, gr) })); return { q, x, vorn, hinten, oben, rollen, innen }; });
    this.M = new THREE.Matrix4(); this.A = new THREE.Vector3(); this.B = new THREE.Vector3(); this.Y = new THREE.Vector3(0, 1, 0);
  }
  stelle(rad) {
    const K = this.s.kette, R = this.R, lauf = this.s.rad;
    this.seiten.forEach((S, si) => {
      const dreh = rad[si].dreh, y = S.rollen.map((r, i) => 0.12 - Math.max(-0.02, rad[i * 2 + si].len)); S.vorn.rotation.x = S.hinten.rotation.x = dreh * lauf / K.r; for (const o of S.oben) o.rotation.x = dreh * lauf / 0.07;
      S.rollen.forEach((r, i) => { r.n.position.set(0, y[i], r.z); r.n.rotation.x = dreh * lauf / R; const a = this.A.set(S.innen, 0.15, r.z + 0.3), b = this.B.set(S.innen * 0.95, y[i], r.z); r.arm.position.copy(a).add(b).multiplyScalar(0.5); b.sub(a); r.arm.scale.set(0.035, b.length(), 0.035); r.arm.quaternion.setFromUnitVectors(this.Y, b.normalize()); });
      // Räder in Umlaufrichtung: Leitrad, oben zurück, Antriebsrad, unten nach vorn
      const C = [[K.z, K.y, K.r], ...S.oben.map(o => [o.position.z, o.position.y, 0.07]), [-K.z, K.y, K.r], ...S.rollen.map((r, i) => [r.z, y[i], R]).reverse()], n = C.length, W = [];
      for (let i = 0; i < n; i++) { const a = C[i], b = C[(i + 1) % n], dz = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dz, dy) || 1, s = Math.max(-1, Math.min(1, (a[2] - b[2]) / d)), c = Math.sqrt(1 - s * s); W.push(Math.atan2(-dz / d * c + dy / d * s, dy / d * c + dz / d * s)); }
      const P = []; for (let i = 0; i < n; i++) { const c = C[i], w0 = W[(i + n - 1) % n], r = c[2] + DICK * 0.5; let d = ((W[i] - w0) % TAU + TAU) % TAU; if (d > 4.7) { const w = w0 - (TAU - d) / 2; P.push([c[0] + Math.cos(w) * r, c[1] + Math.sin(w) * r]); continue; } const k = Math.max(1, Math.ceil(d / 0.22)); for (let j = 0; j <= k; j++) { const w = w0 + d * j / k; P.push([c[0] + Math.cos(w) * r, c[1] + Math.sin(w) * r]); } }
      const L = [0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const ganz = L[P.length], sp = ganz / GLIEDER; let s0 = (-dreh * lauf) % sp; if (s0 < 0) s0 += sp;
      const ort = s => { s = (s % ganz + ganz) % ganz; while (this.k < P.length - 1 && L[this.k + 1] < s) this.k++; while (this.k > 0 && L[this.k] > s) this.k--; const a = P[this.k], b = P[(this.k + 1) % P.length], t = (s - L[this.k]) / (L[this.k + 1] - L[this.k] || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }; this.k = 0;
      const h = this.sp * 0.4; for (let i = 0; i < GLIEDER; i++) { const s = s0 + i * sp, a = ort(s - h), b = ort(s + h), dz = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dz, dy) || 1, tz = dz / d, ty = dy / d, f = sp / this.sp; this.M.fromArray([-1, 0, 0, 0, 0, -tz, ty, 0, 0, ty * f, tz * f, 0, S.x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2, 1]); this.kp.setMatrixAt(si * GLIEDER + i, this.M); }
    });
    this.kp.instanceMatrix.needsUpdate = true;
  }
}
