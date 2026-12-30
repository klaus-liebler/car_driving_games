// Gesichter der Prototypen: jedes Fahrzeug hat eine eigene Front mit eigenen Lampen, eigenem Gitter und eigenem Stoßfänger.
// w: Bauhelfer aus fahrzeuge.js. Rückgabe: [Höhe, z] des Stoßfängers für Schäkel
import * as THREE from 'three';
const TAU = Math.PI * 2;
// Runder Scheinwerfer: Topf, Reflektor, gewölbte Linse, Leuchtring
const auge = (w, x, y, z, r, ring = true) => { const { mt, rad3, lege } = w; rad3(mt.dunkel, r * 1.16, 0.07, x, y, z, 'z', 28); rad3(mt.alu, r * 0.96, 0.03, x, y, z + 0.024, 'z', 28, r * 0.96); lege(mt.linse, new THREE.SphereGeometry(r * 0.88, 22, 10, 0, TAU, 0, 1.15).rotateX(Math.PI / 2).scale(1, 1, 0.5).translate(x, y, z + 0.012)); if (ring) w.ring(mt.led, r * 0.97, r * 0.075, x, y, z + 0.04, 'z', 30); };
const winde = (w, y, z) => { const { mt, box, rad3, ring, grob } = w; box(mt.dunkel, 0.3, 0.09, 0.1, 0, y + 0.02, z + 0.05, 0, 0, 0, 0.015); rad3(mt.seil, 0.034, 0.2, 0, y + 0.055, z + 0.09, 'x', 16); for (let i = 0; i < (grob ? 0 : 9); i++) ring(mt.seil, 0.033, 0.0075, -0.09 + i * 0.0225, y + 0.055, z + 0.09, 'x', 14); };
const fenster = (w, y, z) => { const { mt, box, ring } = w; box(mt.alu, 0.17, 0.065, 0.014, 0, y, z + 0.036, 0, 0, 0, 0.015); box(mt.rand, 0.11, 0.024, 0.016, 0, y, z + 0.038); ring(mt.rot, 0.024, 0.007, 0, y - 0.035, z + 0.055, 'x', 14); };
const blech = (w, b, y, z, n = 3) => { w.box(w.mt.alu, b, 0.022, 0.4, 0, y, z, -0.5, 0, 0, 0.008); for (let i = 0; i < n; i++) w.box(w.mt.dunkel, 0.05, 0.026, 0.3, (i - (n - 1) / 2) * b * 0.36, y + 0.005, z, -0.5, 0, 0, 0.006); };

export const FRONT = {
  // Gämse: schmale, schräg gestellte Augen, dazwischen Wagenfarbe, kleiner Einlass unten, schlanker Bügel mit zwei Nebellampen
  gams(w, { b, u, h, z }) {
    const { mt, box, rad3, bogen, rohr } = w, y = u + h * 0.68;
    for (const q of [-1, 1]) { box(mt.rand, b * 0.78, h * 0.34, 0.05, q * b * 0.56, y, z + 0.006, 0, q * 0.12, q * 0.3, 0.03); box(mt.led, b * 0.66, 0.015, 0.02, q * b * 0.56, y + h * 0.1, z + 0.036, 0, q * 0.12, q * 0.3, 0.006); for (let i = 0; i < 3; i++) { const x = q * b * (0.34 + i * 0.21), yy = y - h * 0.03 + (x * q - b * 0.56) * 0.3; rad3(mt.linse, 0.026, 0.02, x, yy, z + 0.034, 'z', 16); rad3(mt.led, 0.011, 0.022, x, yy, z + 0.035, 'z', 10); } box(mt.signal, 0.03, 0.05, 0.05, q * b * 0.97, y + 0.02, z - 0.03, 0, q * 0.5, 0, 0.01); }
    // Einlass als umgedrehtes Trapez
    for (let i = 0; i < 3; i++) box(mt.rand, b * (0.86 - i * 0.16), h * 0.09, 0.03, 0, u + h * (0.33 - i * 0.115), z + 0.012, 0, 0, 0, 0.008);
    const s = b * 1.12, v = z + 0.13, y0 = u + 0.0; bogen(mt.farbe, [[-s, y0 + 0.04, z - 0.3], [-s * 0.8, y0, v - 0.05], [-s * 0.35, y0 - 0.03, v], [s * 0.35, y0 - 0.03, v], [s * 0.8, y0, v - 0.05], [s, y0 + 0.04, z - 0.3]], 0.026); for (const q of [-1, 1]) { rohr(mt.farbe, [q * s * 0.35, y0 - 0.03, v], [q * b * 0.4, y0 - 0.02, z - 0.1], 0.02); rohr(mt.farbe, [q * s * 0.8, y0, v - 0.05], [q * b * 0.55, y0 + 0.03, z - 0.05], 0.018); rad3(mt.dunkel, 0.052, 0.05, q * b * 0.62, y0 + 0.035, v, 'z', 20); rad3(mt.signal, 0.044, 0.02, q * b * 0.62, y0 + 0.035, v + 0.022, 'z', 20); rad3(mt.led, 0.016, 0.02, q * b * 0.62, y0 + 0.035, v + 0.026, 'z', 10); }
    blech(w, b * 0.95, u - 0.08, z - 0.16); return [y0 - 0.02, v];
  },
  // Steinbock: hoher Lastwagen-Grill mit dicken Querstreben und Hörnern, runde Augen in eckigen Rahmen, schwerer Stahlstoßfänger mit Winde
  bock(w, { b, u, h, z }) {
    const { mt, box, lege, bogen, rohr } = w, y = u + h * 0.62; box(mt.rand, b * 1.22, h * 0.66, 0.05, 0, y, z + 0.004, 0, 0, 0, 0.03); for (const q of [-1, 1]) { box(mt.alu, 0.035, h * 0.68, 0.06, q * b * 0.6, y, z + 0.018, 0, 0, 0, 0.01); box(mt.alu, b * 1.22, 0.035, 0.06, 0, y + q * h * 0.33, z + 0.018, 0, 0, 0, 0.01); }
    for (let i = 0; i < 3; i++) box(mt.dunkel, b * 1.16, h * 0.1, 0.05, 0, y + (i - 1) * h * 0.19, z + 0.028, 0.35, 0, 0, 0.012);
    // Kopf mit nach hinten geschwungenen Hörnern
    for (const q of [-1, 1]) { const K = new THREE.CatmullRomCurve3([[0.02, -0.03], [0.045, 0.05], [0.12, 0.125], [0.21, 0.12], [0.255, 0.05], [0.24, -0.01]].map(p => new THREE.Vector3(q * p[0], y + p[1], z + 0.075))), g = new THREE.TubeGeometry(K, w.grob ? 14 : 26, 0.022, 8), P = g.attributes.position, n = 9; for (let i = 0; i < P.count; i++) { const t = Math.floor(i / n) / (w.grob ? 14 : 26), c = K.getPointAt(Math.min(1, t)), f = (1 - t * 0.85) * (1 + 0.16 * Math.sin(t * 75)); P.setXYZ(i, c.x + (P.getX(i) - c.x) * f, c.y + (P.getY(i) - c.y) * f, c.z + (P.getZ(i) - c.z) * f); } g.computeVertexNormals(); lege(mt.alu, g); }
    lege(mt.alu, new THREE.CylinderGeometry(0.05, 0.018, 0.15, 6).scale(1, 1, 0.5).translate(0, y - 0.085, z + 0.075));
    for (const q of [-1, 1]) { const x = q * b * 0.82; box(mt.dunkel, 0.25, 0.27, 0.07, x, y + 0.03, z, 0, 0, 0, 0.03); auge(w, x, y + 0.03, z + 0.03, 0.088); box(mt.signal, 0.22, 0.045, 0.05, x, y - 0.145, z + 0.012, 0, 0, 0, 0.01); }
    const v = z + 0.15, y0 = u + 0.0; box(mt.dunkel, b * 1.36, 0.2, 0.13, 0, y0, v, 0, 0, 0, 0.02); for (const q of [-1, 1]) { box(mt.dunkel, 0.36, 0.17, 0.12, q * b * 0.87, y0 + 0.02, v - 0.07, 0, q * 0.55, 0, 0.02); box(mt.led, 0.12, 0.04, 0.02, q * b * 0.52, y0 + 0.02, v + 0.066, 0, 0, 0, 0.01); for (const x of [0.3, 0.62]) box(mt.alu, 0.022, 0.022, 0.012, q * b * x, y0 + 0.07, v + 0.066, 0, 0, 0.785, 0.004); rohr(mt.dunkel, [q * 0.5, y0, v - 0.05], [q * 0.45, y0 - 0.04, z - 0.3], 0.04); }
    winde(w, y0 + 0.1, v - 0.07); fenster(w, y0 + 0.01, v + 0.032); bogen(mt.dunkel, [[-0.3, y0 + 0.08, v], [-0.27, y0 + 0.27, v - 0.02], [0.27, y0 + 0.27, v - 0.02], [0.3, y0 + 0.08, v]], 0.026); return [y0 - 0.09, v + 0.045];
  },
  // Auerochs: hohe schmale Traktornase, senkrechtes Rippengitter, schmale Lampen an den Kanten, Nasenring und Frontgewichte
  firn(w, { b, u, h, z, V }) {
    const { mt, box, lege, rad3, ring } = w, y = u + h * 0.56; box(mt.rand, b * 1.25, h * 0.78, 0.04, 0, y, z + 0.006, 0, 0, 0, 0.05); for (let i = 0; i < 7; i++) box(mt.alu, 0.016, h * 0.7, 0.03, (i - 3) * b * 0.155, y, z + 0.026, 0, 0, 0, 0.005); box(mt.rot, b * 1.3, 0.05, 0.035, 0, y + h * 0.42, z + 0.016, 0, 0, 0, 0.012);
    for (const q of [-1, 1]) { const x = q * (b + 0.022), a = q * 0.42; box(mt.rand, 0.085, h * 0.62, 0.05, x, y + 0.02, z - 0.035, 0, a, 0, 0.02); for (const d of [0.1, -0.02]) { rad3(mt.linse, 0.03, 0.03, x + q * 0.004, y + d, z - 0.008, 'z', 18); } box(mt.led, 0.014, h * 0.5, 0.02, x + q * 0.026, y + 0.02, z - 0.018, 0, a, 0, 0.004); box(mt.signal, 0.05, 0.035, 0.02, x, y - h * 0.24, z - 0.008, 0, a, 0, 0.006); }
    ring(mt.alu, 0.062, 0.011, 0, y - h * 0.32, z + 0.062, 'z', 26); rad3(mt.alu, 0.02, 0.07, 0, y - h * 0.32 + 0.062, z + 0.045, 'z', 12);
    // Zehn Gewichtsplatten im Träger
    const v = z + 0.2, yg = u - 0.06; box(mt.dunkel, 0.62, 0.07, 0.34, 0, yg + 0.02, z + 0.0, 0, 0, 0, 0.012); for (let i = 0; i < 10; i++) { const x = (i - 4.5) * 0.062; box(mt.dunkel, 0.054, 0.3, 0.2, x, yg - 0.03, v, 0, 0, 0, 0.018); box(i % 9 ? mt.dunkel : mt.rot, 0.055, 0.05, 0.24, x, yg + 0.1, v - 0.03, 0, 0, 0, 0.014); } rad3(mt.alu, 0.014, 0.66, 0, yg - 0.03, v, 'x', 10);
    return [yg - 0.13, v + 0.08];
  },
  // Heliotrop: glatte Nase ohne Gitter, große freundliche Rundaugen in Wagenfarbe, leuchtende Sonne in der Mitte
  sonne(w, { b, u, h, z, V }) {
    const { mt, box, lege, rad3, ring } = w, y = u + h * 0.55; for (const q of [-1, 1]) { const x = q * b * 0.98, zz = z - 0.1, yy = V(z - 0.1)[3] - 0.015; lege(mt.farbe, new THREE.CylinderGeometry(0.118, 0.1, 0.24, 28).rotateX(Math.PI / 2).translate(x, yy, zz - 0.02), new THREE.SphereGeometry(0.1, 24, 12, 0, TAU, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 1.5).translate(x, yy, zz - 0.14)); auge(w, x, yy, zz + 0.085, 0.092); box(mt.signal, 0.12, 0.018, 0.02, q * b * 0.55, u + h * 0.12, z + 0.01, 0, 0, 0, 0.006); }
    rad3(mt.rand, 0.062, 0.014, 0, y, z + 0.014, 'z', 28); ring(mt.led, 0.03, 0.006, 0, y, z + 0.024, 'z', 24); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; box(mt.led, 0.007, 0.014, 0.008, Math.cos(a) * 0.047, y + Math.sin(a) * 0.047, z + 0.022, 0, 0, a + Math.PI / 2, 0.002); }
    // Schlanker Unterfahrschutz aus Alu, kein Rohrbügel
    box(mt.alu, b * 1.5, 0.05, 0.06, 0, u - 0.01, z + 0.05, 0, 0, 0, 0.02); for (const q of [-1, 1]) { box(mt.alu, 0.05, 0.045, 0.3, q * b * 0.85, u - 0.0, z - 0.07, 0, -q * 0.35, 0, 0.015); box(mt.dunkel, 0.05, 0.05, 0.16, q * b * 0.4, u, z, 0, 0, 0, 0.01); } blech(w, b * 1.1, u - 0.08, z - 0.16, 2); return [u - 0.035, z + 0.06];
  },
  // Murmel: Arbeitsmaschine. Runde Augen hinter Schutzgittern, grobes Lochgitter, zwei helle "Nagezähne" als Abschlepppunkte, gerader Balken
  murmel(w, { b, u, h, z }) {
    const { mt, box, rad3, ring, rohr } = w, y = u + h * 0.62; box(mt.rand, b * 0.92, h * 0.5, 0.03, 0, y, z + 0.006, 0, 0, 0, 0.05); const nx = w.grob ? 5 : 7, ny = 4; for (let j = 0; j < ny; j++) for (let i = 0; i < nx - j % 2; i++) ring(mt.alu, 0.027, 0.005, (i - (nx - 1 - j % 2) / 2) * b * 0.84 / nx, y + (j - (ny - 1) / 2) * h * 0.115, z + 0.026, 'z', 6);
    for (const q of [-1, 1]) { const x = q * b * 0.76, yy = y + h * 0.1; auge(w, x, yy, z + 0.02, 0.085); ring(mt.farbe, 0.112, 0.014, x, yy, z + 0.045, 'z', 28); for (const d of [-0.036, 0.036]) { rohr(mt.dunkel, [x - 0.105, yy + d, z + 0.075], [x + 0.105, yy + d, z + 0.075], 0.006, 6); rohr(mt.dunkel, [x + d, yy - 0.105, z + 0.075], [x + d, yy + 0.105, z + 0.075], 0.006, 6); } box(mt.signal, 0.13, 0.04, 0.03, x, yy - 0.17, z + 0.012, 0, 0, 0, 0.012); }
    // Zähne
    for (const q of [-1, 1]) { box(mt.zahn, 0.062, 0.12, 0.035, q * 0.036, y - h * 0.36, z + 0.05, 0.12, 0, 0, 0.014); }
    box(mt.dunkel, b * 2.05, 0.13, 0.09, 0, u - 0.05, z + 0.1, 0, 0, 0, 0.015); for (let i = 0; i < 9; i++) box(i % 2 ? mt.rand : mt.gelb, b * 2 / 9, 0.05, 0.012, (i - 4) * b * 2.0 / 9, u - 0.02, z + 0.143, 0, 0, 0, 0.002); for (const q of [-1, 1]) box(mt.dunkel, 0.07, 0.1, 0.3, q * b * 0.5, u - 0.04, z - 0.03, 0, 0, 0, 0.01); blech(w, b * 1.5, u - 0.18, z - 0.1); return [u - 0.12, z + 0.13];
  }
};

// Rückleuchten, ebenfalls je Fahrzeug eigen. b: halbe Breite, u: Unterkante, h: Höhe, z: Heckfläche (nach hinten zeigt -z). Beim Traktor sitzen sie auf den Kotflügeln (fahrzeuge.js)
const topf = (w, m, x, y, z, r) => { const { mt, rad3, ring, lege } = w; rad3(mt.dunkel, r * 1.2, 0.06, x, y, z, 'z', 24); lege(m, new THREE.SphereGeometry(r, 20, 8, 0, TAU, 0, 1.2).rotateX(-Math.PI / 2).scale(1, 1, 0.45).translate(x, y, z - 0.028)); ring(mt.alu, r * 1.06, r * 0.07, x, y, z - 0.032, 'z', 26); };
export const HECK = {
  // Gämse: zwei Pfeile, die nach außen zeigen
  gams(w, { b, u, h, z }) { const { mt, box } = w, y = u + h * 0.68; box(mt.rand, b * 1.66, h * 0.44, 0.03, 0, y, z - 0.01, 0, 0, 0, 0.04); for (const q of [-1, 1]) { for (let i = 0; i < 2; i++) for (const s of [-1, 1]) box(mt.rueck, 0.115, 0.02, 0.025, q * (b * 0.74 - 0.04 - i * 0.07), y + s * 0.034, z - 0.03, 0, 0, -q * s * 0.75, 0.006); box(mt.signal, 0.07, 0.022, 0.02, q * b * 0.34, y, z - 0.028, 0, 0, 0, 0.006); } box(mt.rueck, 0.16, 0.01, 0.012, 0, y + h * 0.16, z - 0.03, 0, 0, 0, 0.004); },
  // Steinbock: Lastwagenleuchten, je drei Rundlampen in einem Stahlkasten
  bock(w, { b, u, h, z }) { const { mt, box } = w, y = u + h * 0.2; for (const q of [-1, 1]) { box(mt.dunkel, 0.4, 0.15, 0.07, q * b * 0.68, y, z - 0.03, 0, 0, 0, 0.015); [mt.rueck, mt.rueck, mt.signal].forEach((m, i) => topf(w, m, q * (b * 0.68 + (i - 1) * 0.122), y, z - 0.06, 0.044)); box(mt.rueck, 0.05, 0.02, 0.012, q * b * 0.92, y + h * 0.42, z - 0.012, 0, 0, 0, 0.004); } },
  // Heliotrop: zwei Leuchtringe und eine kleine rote Sonne
  sonne(w, { b, u, h, z }) { const { mt, box, rad3, ring } = w, y = u + h * 0.62; for (const q of [-1, 1]) { const x = q * b * 0.72; rad3(mt.rand, 0.088, 0.03, x, y, z - 0.012, 'z', 30); ring(mt.rueck, 0.074, 0.011, x, y, z - 0.03, 'z', 34); rad3(mt.signal, 0.026, 0.014, x, y, z - 0.03, 'z', 18); ring(mt.rueck, 0.044, 0.004, x, y, z - 0.03, 'z', 26); } rad3(mt.rand, 0.05, 0.02, 0, y + 0.03, z - 0.01, 'z', 24); rad3(mt.rueck, 0.02, 0.012, 0, y + 0.03, z - 0.022, 'z', 16); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; box(mt.rueck, 0.006, 0.013, 0.008, Math.cos(a) * 0.034, y + 0.03 + Math.sin(a) * 0.034, z - 0.022, 0, 0, a + Math.PI / 2, 0.002); } },
  // Murmel: hohe Blöcke, rot über gelb über weiß, hinter Schutzbügeln
  murmel(w, { b, u, h, z }) { const { mt, box, rohr } = w, y = u + h * 0.58; for (const q of [-1, 1]) { const x = q * b * 0.74; box(mt.dunkel, 0.15, 0.36, 0.05, x, y, z - 0.02, 0, 0, 0, 0.02); [[mt.rueck, 0.08, 0.15], [mt.signal, -0.045, 0.08], [mt.linse, -0.125, 0.06]].forEach(([m, d, hh]) => box(m, 0.115, hh, 0.03, x, y + d, z - 0.042, 0, 0, 0, 0.012)); for (const d of [-0.1, 0.02, 0.13]) rohr(mt.dunkel, [x - 0.085, y + d, z - 0.075], [x + 0.085, y + d, z - 0.075], 0.007, 6); for (const s of [-1, 1]) rohr(mt.dunkel, [x + s * 0.085, y - 0.13, z - 0.075], [x + s * 0.085, y + 0.16, z - 0.075], 0.007, 6); } }
};
