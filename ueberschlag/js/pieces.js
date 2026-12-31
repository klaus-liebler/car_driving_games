// Streckenbaukasten: reine Daten und Geometrie, ohne Grafik-Abhängigkeit.
// Läuft unverändert auch in Node (Tests, später Server).
export const CELL = 32;      // Kantenlänge einer Rasterzelle in Metern
export const LEVEL = 8;      // Höhe einer Etage
export const HALF = 6;       // halbe Fahrbahnbreite
export const GRID = 28;      // Zellen je Kartenseite
export const MAXLEVEL = 5;
export const ROAD_Y = 0.12;
export const KERB_H = 0.05;   // höchste Stelle eines Curbs über dem Asphalt
// Breite des Randstreifens neben dem Asphalt: in engen Stuntteilen schmal, damit sich nichts überschneidet
export const rimWidth = (type, hw) => type === 'x' || type === 'tun' ? 0.35 : 0.35 + 0.65 * Math.max(0, Math.min(1, hw - 5));

const PI = Math.PI;
const UP = [0, 1, 0];
const quint = t => t * t * t * (t * (6 * t - 15) + 10);
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mad: (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]),
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  rot: (v, k, ang) => { // Rodrigues, k normiert
    const c = Math.cos(ang), s = Math.sin(ang), d = (v[0] * k[0] + v[1] * k[1] + v[2] * k[2]) * (1 - c);
    return [
      v[0] * c + (k[1] * v[2] - k[2] * v[1]) * s + k[0] * d,
      v[1] * c + (k[2] * v[0] - k[0] * v[2]) * s + k[1] * d,
      v[2] * c + (k[0] * v[1] - k[1] * v[0]) * s + k[2] * d];
  }
};

// ---- Teile -----------------------------------------------------------------
// Lokales System: Einfahrt in Zelle (0,0) bei z = -CELL/2, Fahrtrichtung +z,
// links ist +x. Richtungen: 0 = +z, 1 = +x, 2 = -z, 3 = -x.
// ports[i]: { c:[Zelle x, Zelle z], d: Richtung nach außen, l: Etage }
// f(u): Mittellinie mit Punkt p, Oben-Vektor up und halber Breite hw.

const Z0 = -CELL / 2;
const io = (n, l = 0, cx = 0) => [{ c: [0, 0], d: 2, l: 0 }, { c: [cx, n - 1], d: 0, l }];
const line = n => ({ len: n * CELL, step: 4, f: u => ({ p: [0, 0, Z0 + n * CELL * u], up: UP }) });

function curve(n, bankDeg) {
  const R = (n - 0.5) * CELL, B = bankDeg * PI / 180;
  return {
    len: R * PI / 2, step: n === 1 ? 1.6 : 2.5,
    f: u => {
      const a = u * PI / 2, cx = Math.cos(a), cz = -Math.sin(a);
      const b = B * smooth(Math.min(u, 1 - u) / 0.3);
      return {
        p: [R - R * Math.cos(a), HALF * Math.sin(b), Z0 + R * Math.sin(a)],
        up: [Math.sin(b) * cx, Math.cos(b), Math.sin(b) * cz]
      };
    }
  };
}
const curvePorts = n => [{ c: [0, 0], d: 2, l: 0 }, { c: [n - 1, n - 1], d: 1, l: 0 }];

function jump(gap) {
  const n = gap + 2, L = n * CELL, lip = 5;
  return {
    len: L, step: 2, strips: [[0, 1 / n], [1 - 1 / n, 1]],
    f: u => {
      const z = u * L, a = z < CELL ? z / CELL : z > L - CELL ? (L - z) / CELL : 1;
      return { p: [0, lip * a * a, Z0 + z], up: UP };
    }
  };
}

const looping = LOOP_R => {
  const a = 1.5 * CELL, c = 2 * PI * LOOP_R, L = 2 * a + c, off = 5.6, zc = Z0 + a;
  return {
    len: L, step: 1.2,
    f: u => {
      const s = u * L;
      if (s < a) { const t = s / a; return { p: [off * quint(t), 0, Z0 + s], up: UP, hw: lerp(HALF, 5, smooth(t)) }; }
      if (s > a + c) { const t = (L - s) / a; return { p: [-off * quint(t), 0, zc + s - a - c], up: UP, hw: lerp(HALF, 5, smooth(t)) }; }
      const p = (s - a) / LOOP_R;
      return { p: [off * Math.cos(p / 2), LOOP_R * (1 - Math.cos(p)), zc + LOOP_R * Math.sin(p)], up: [0, Math.cos(p), -Math.sin(p)], hw: 5 };
    }
  };
};
const loopPath = looping(11), loopBig = looping(15);

const corkPath = (() => {
  const L = 4 * CELL, r = 5.5;
  return {
    len: L * 1.1, step: 1.6,
    f: u => {
      const p = 2 * PI * u - Math.sin(2 * PI * u);
      return { p: [r * Math.sin(p), r * (1 - Math.cos(p)), Z0 + L * u], up: [-Math.sin(p), Math.cos(p), 0], hw: lerp(HALF, 5, smooth(Math.min(u, 1 - u) * 6)) };
    }
  };
})();

const wave = (n, h, k) => ({ len: n * CELL, step: 2, f: u => ({ p: [0, h * (1 - Math.cos(k * PI * u)) / 2, Z0 + n * CELL * u], up: UP }) });
const sbend = { len: 102, step: 2.5, f: u => ({ p: [CELL * quint(u), 0, Z0 + 3 * CELL * u], up: UP }) };
// Wendel: Kurve, die dabei eine Etage steigt. Vier davon übereinander ergeben einen Turm
const helix = q => { const c = curve(2, 10); return { ...c, f: u => { const o = c.f(u), h = LEVEL * (1 - Math.cos(PI * u)) / 2; return { p: [o.p[0] * q, o.p[1] + h, o.p[2]], up: [o.up[0] * q, o.up[1], o.up[2]] }; } }; };
const narrow = { len: 3 * CELL, step: 3, f: u => ({ p: [0, 0, Z0 + 3 * CELL * u], up: UP, hw: lerp(HALF, 3.4, smooth(Math.min(u, 1 - u) * 5)) }) };
const crossB = { len: CELL, step: 4, f: u => ({ p: [Z0 + CELL * u, 0, 0], up: UP }) };

// v: Tempo, das der Computerfahrer hier höchstens anpeilt (m/s)
export const TYPES = {
  start:  { ports: io(1), paths: [line(1)], gantry: 'START' },
  finish: { ports: io(1), paths: [line(1)], gantry: 'ZIEL' },
  s1:     { ports: io(1), paths: [line(1)] },
  s3:     { ports: io(3), paths: [line(3)] },
  c1:     { ports: curvePorts(1), paths: [curve(1, 0)], signs: true, kerb: true },
  c2:     { ports: curvePorts(2), paths: [curve(2, 0)], signs: true, kerb: true },
  c3:     { ports: curvePorts(3), paths: [curve(3, 0)], kerb: true },
  b2:     { ports: curvePorts(2), paths: [curve(2, 38)], solid: true, kerb: true },
  b3:     { ports: curvePorts(3), paths: [curve(3, 32)], solid: true, kerb: true },
  ess:    { ports: io(3, 0, 1), paths: [sbend], kerb: true },
  ramp:   { ports: io(2, 1), paths: [wave(2, LEVEL, 1)], v: 48 },
  hill:   { ports: io(2), paths: [wave(2, 4.5, 2)], v: 33, solid: true },
  j1:     { ports: io(3), paths: [jump(1)], v: 35, vmin: 28, solid: true },
  j2:     { ports: io(4), paths: [jump(2)], v: 44, vmin: 38, solid: true },
  loop:   { ports: io(3), paths: [loopPath], v: 38, vmin: 30, guide: 1, must: true },
  loop2:  { ports: io(3), paths: [loopBig], v: 45, vmin: 37, guide: 1, must: true },
  jr:     { ports: io(4), paths: [jump(2)], v: 44, vmin: 38, solid: true, feuer: true },
  cu:     { ports: [{ c: [0, 0], d: 2, l: 0 }, { c: [1, 1], d: 1, l: 1 }], paths: [helix(1)], v: 38, kerb: true },
  cur:    { ports: [{ c: [0, 0], d: 2, l: 0 }, { c: [-1, 1], d: 3, l: 1 }], paths: [helix(-1)], v: 38, kerb: true },
  welle:  { ports: io(3), paths: [wave(3, 1.5, 6)], v: 30, solid: true },
  eng:    { ports: io(3), paths: [narrow], v: 50 },
  cork:   { ports: io(4), paths: [corkPath], v: 38, vmin: 30, guide: 1, must: true, rings: true },
  tun:    { ports: io(2), paths: [line(2)], tunnel: true },
  x:      { ports: [...io(1), { c: [0, 0], d: 3, l: 0 }, { c: [0, 0], d: 1, l: 0 }], paths: [line(1), crossB] }
};
// Kulissen: stehen neben der Strecke auf ebenem Boden. w, d: Zellen, h: Höhe in Metern, front zeigt nach +z.
// box: Hindernisse [x, z, halbe Breite, halbe Tiefe, Höhe] um die Mitte der Grundfläche
const kulisse = (w, d, h, box) => ({ ports: [], paths: [], deco: { w, d, h, box } });
Object.assign(TYPES, {
  tribuene:  kulisse(2, 1, 15, [[0, -2, 27, 9.5, 14]]),
  haus:      kulisse(1, 1, 11, [[0, 0, 7, 5.5, 10]]),
  hochhaus:  kulisse(1, 1, 52, [[0, 0, 9.5, 9.5, 50]]),
  halle:     kulisse(2, 1, 13, [[0, -1, 22, 10.5, 12]]),
  ladepark:  kulisse(2, 1, 8, [[-20, 0, .6, 5, 7], [0, 0, .6, 5, 7], [20, 0, .6, 5, 7]]),
  wald:      kulisse(2, 2, 18, []),
  rakete:    kulisse(2, 2, 74, [[0, 0, 4.7, 4.7, 40, 'rakete'], [-13, 0, 4, 4, 60, 'gestell'], [-4.5, 0, 14.2, 9.7, 1.6, 'bande'], [24, -16.5, 3.4, 9, 9], [-22, 15, 4.5, 3, 4], [22, 22, 0.3, 0.3, 17], [-24, 22, 0.3, 0.3, 17], [-24, -24, 0.3, 0.3, 17]]),
  riesenrad: kulisse(2, 1, 46, [[0, 5, 11, 1.2, 8], [0, -5, 11, 1.2, 8], [0, 11, 3, 1.5, 3]]),
  wasserturm: kulisse(1, 1, 30, [[0, 0, 5, 5, 29]]),
  flutlicht: kulisse(1, 1, 27, [[0, 0, 1, 1, 26]]),
  windrad:   kulisse(1, 1, 58, [[0, 0, 1.6, 1.6, 42]])
});
export const TYPE_KEYS = Object.keys(TYPES);

// Baukasten-Einträge: Teil + Anschluss, an dem eingefahren wird
export const PALETTE = [
  { id: 's', t: 's1', p: 0, name: 'Gerade', g: 'Strecke' },
  { id: 's3', t: 's3', p: 0, name: 'Lange Gerade', g: 'Strecke' },
  { id: 'tun', t: 'tun', p: 0, name: 'Tunnel', g: 'Strecke' },
  { id: 'x', t: 'x', p: 0, name: 'Kreuzung', g: 'Strecke' },
  { id: 'finish', t: 'finish', p: 0, name: 'Ziel', g: 'Strecke' },
  { id: 'l1', t: 'c1', p: 0, name: 'Eng links', g: 'Kurven' },
  { id: 'r1', t: 'c1', p: 1, name: 'Eng rechts', g: 'Kurven' },
  { id: 'l2', t: 'c2', p: 0, name: 'Mittel links', g: 'Kurven' },
  { id: 'r2', t: 'c2', p: 1, name: 'Mittel rechts', g: 'Kurven' },
  { id: 'l3', t: 'c3', p: 0, name: 'Weit links', g: 'Kurven' },
  { id: 'r3', t: 'c3', p: 1, name: 'Weit rechts', g: 'Kurven' },
  { id: 'el', t: 'ess', p: 0, name: 'Versatz links', g: 'Kurven', m: 1 },
  { id: 'er', t: 'ess', p: 0, name: 'Versatz rechts', g: 'Kurven', m: -1 },
  { id: 'bl2', t: 'b2', p: 0, name: 'Steil links', g: 'Steilkurven' },
  { id: 'br2', t: 'b2', p: 1, name: 'Steil rechts', g: 'Steilkurven' },
  { id: 'bl3', t: 'b3', p: 0, name: 'Weit steil links', g: 'Steilkurven' },
  { id: 'br3', t: 'b3', p: 1, name: 'Weit steil rechts', g: 'Steilkurven' },
  { id: 'up', t: 'ramp', p: 0, name: 'Rampe hoch', g: 'Höhe und Stunts' },
  { id: 'dn', t: 'ramp', p: 1, name: 'Rampe runter', g: 'Höhe und Stunts' },
  { id: 'hill', t: 'hill', p: 0, name: 'Kuppe', g: 'Höhe und Stunts' },
  { id: 'j1', t: 'j1', p: 0, name: 'Sprung', g: 'Höhe und Stunts' },
  { id: 'j2', t: 'j2', p: 0, name: 'Weitsprung', g: 'Höhe und Stunts' },
  { id: 'loop', t: 'loop', p: 0, name: 'Looping', g: 'Höhe und Stunts' },
  { id: 'cork', t: 'cork', p: 0, name: 'Schraube', g: 'Höhe und Stunts' },
  { id: 'loop2', t: 'loop2', p: 0, name: 'Riesenlooping', g: 'Höhe und Stunts' },
  { id: 'jr', t: 'jr', p: 0, name: 'Feuerring', g: 'Höhe und Stunts' },
  { id: 'welle', t: 'welle', p: 0, name: 'Wellenbahn', g: 'Höhe und Stunts' },
  { id: 'eng', t: 'eng', p: 0, name: 'Schmale Brücke', g: 'Höhe und Stunts' },
  { id: 'wl', t: 'cu', p: 0, name: 'Wendel links hoch', g: 'Wendeln' },
  { id: 'wr', t: 'cur', p: 0, name: 'Wendel rechts hoch', g: 'Wendeln' },
  { id: 'vl', t: 'cur', p: 1, name: 'Wendel links runter', g: 'Wendeln' },
  { id: 'vr', t: 'cu', p: 1, name: 'Wendel rechts runter', g: 'Wendeln' },
  ...[['tribuene', 'Tribüne'], ['wald', 'Wald'], ['rakete', 'Raketen-Startrampe'], ['haus', 'Haus'], ['hochhaus', 'Hochhaus'], ['halle', 'Werkstatt'], ['ladepark', 'Solar-Ladepark'], ['riesenrad', 'Riesenrad'], ['wasserturm', 'Wasserturm'], ['flutlicht', 'Flutlicht'], ['windrad', 'Windrad']].map(([t, name]) => ({ id: t, t, p: 0, name, g: 'Kulissen' }))
];
// Welche Teile an derselben Einfahrt füreinander einspringen, wenn man ein Teil dreht: [Teil, Einfahrt]
export function variants(t, k) {
  if (t === 'cu' || t === 'cur') { const o = t === 'cu' ? 'cur' : 'cu'; return k ? [[o, 1], [o, 0], [t, 0]] : [[o, 0], [o, 1], [t, 1]]; }
  if (t === 'ess' || t === 'essr') return [[t === 'ess' ? 'essr' : 'ess', k]];
  return /^(c|b)\d$|^ramp$/.test(t) ? [[t, k ^ 1]] : [];
}
// Versatz nach rechts ist ein gespiegeltes eigenes Teil
TYPES.essr = {
  kerb: true,
  ports: io(3, 0, -1),
  paths: [{ ...sbend, f: u => { const o = sbend.f(u); return { p: [-o.p[0], o.p[1], o.p[2]], up: UP }; } }]
};
TYPE_KEYS.push('essr');
PALETTE.find(e => e.id === 'er').t = 'essr';

export const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const rotCell = (c, r) => { let [x, z] = c; for (let i = 0; i < r; i++) [x, z] = [z, -x]; return [x, z]; };
const rotVec = (v, r) => { let x = v[0], z = v[2]; for (let i = 0; i < r; i++) [x, z] = [z, -x]; return [x, v[1], z]; };

export function piecePorts(pc) {
  return TYPES[pc.t].ports.map(p => {
    const c = rotCell(p.c, pc.r);
    return { x: pc.x + c[0], z: pc.z + c[1], d: (p.d + pc.r) % 4, l: pc.l + p.l };
  });
}

// Teil so setzen, dass Anschluss `port` am Cursor {x,z,d,l} liegt (d = Fahrtrichtung hinein)
export function placeAt(type, port, cur) {
  const p = TYPES[type].ports[port];
  const r = (cur.d + 2 - p.d + 8) % 4;
  const c = rotCell(p.c, r);
  return { t: type, x: cur.x - c[0], z: cur.z - c[1], r, l: cur.l - p.l };
}

// Um die eigene Mitte drehen: r ist die neue Richtung
export function turned(pc, r = (pc.r + 1) % 4) {
  const mid = p => { const o = occupancy(p), a = o.map(c => c.x), b = o.map(c => c.z); return [Math.min(...a) + Math.max(...a), Math.min(...b) + Math.max(...b)]; };
  const n = { ...pc, r }, a = mid(pc), b = mid(n); n.x += Math.round((a[0] - b[0]) / 2); n.z += Math.round((a[1] - b[1]) / 2); return n;
}
// Mitte der Grundfläche einer Kulisse in Metern, dazu ihre Zellen
export function decoAt(pc) {
  const D = TYPES[pc.t].deco, c = [];
  for (let x = 0; x < D.w; x++) for (let z = 0; z < D.d; z++) { const q = rotCell([x, z], pc.r); c.push({ x: pc.x + q[0], z: pc.z + q[1] }); }
  const m = rotCell([(D.w - 1) / 2, (D.d - 1) / 2], pc.r); return { x: (pc.x + m[0]) * CELL, y: pc.l * LEVEL, z: (pc.z + m[1]) * CELL, cells: c, ry: pc.r * PI / 2 };
}

// ---- Abtastung ---------------------------------------------------------------
const cache = new Map();
function localSamples(type) {
  if (cache.has(type)) return cache.get(type);
  const T = TYPES[type];
  const out = T.paths.map(path => (path.strips || [[0, 1]]).map(([u0, u1]) => {
    const n = Math.max(2, Math.ceil(path.len * (u1 - u0) / path.step));
    const P = [], Tn = [], U = [], R = [], hw = [], e = 1e-4;
    for (let i = 0; i <= n; i++) {
      const u = lerp(u0, u1, i / n);
      const a = path.f(Math.max(u0, u - e)), b = path.f(Math.min(u1, u + e)), m = path.f(u);
      const t = V.norm(V.sub(b.p, a.p)), r = V.norm(V.cross(t, m.up));
      P.push(m.p); Tn.push(t); R.push(r); U.push(V.cross(r, t)); hw.push(m.hw || HALF);
    }
    return { P, T: Tn, U, R, hw };
  }));
  cache.set(type, out);
  return out;
}

// Weltkoordinaten: paths[path][strip] = { P, T, U, R, hw, s, box }
export function samplePiece(pc) {
  return localSamples(pc.t).map(strips => strips.map(st => {
    const P = st.P.map(p => { const q = rotVec(p, pc.r); return [q[0] + pc.x * CELL, q[1] + pc.l * LEVEL + ROAD_Y, q[2] + pc.z * CELL]; });
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const p of P) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    const s = [0];
    for (let i = 1; i < P.length; i++) s.push(s[i - 1] + V.len(V.sub(P[i], P[i - 1])));
    return { P, T: st.T.map(v => rotVec(v, pc.r)), U: st.U.map(v => rotVec(v, pc.r)), R: st.R.map(v => rotVec(v, pc.r)), hw: st.hw, rim: st.hw.map(w => rimWidth(pc.t, w)), s, lo, hi };
  }));
}

// ---- Gelände ----------------------------------------------------------------
// Etagenhöhen an den Ecken von Feldern zu 2x2 Zellen, als Ziffernkette (fehlt: alles eben).
// Benachbarte Ecken unterscheiden sich um höchstens eine Etage. Der Übergang hat genau
// das Profil der Rampe, damit eine Auffahrt bündig auf dem Hang liegt.
export const BLK = 2 * CELL;
export const LN = GRID / 2 + 1;   // Ecken je Seite
export const MAXLAND = 3;
export const maxLevel = land => land ? MAXLEVEL + 1 : MAXLEVEL;
const corner = (land, i, j) => land.charCodeAt(j * LN + i) - 48;
const flatLand = '0'.repeat(LN * LN);
const wv = t => (1 - Math.cos(PI * t)) / 2;
export function groundAt(land, x, z) {
  if (!land) return 0;
  const u = (x + CELL / 2) / BLK, v = (z + CELL / 2) / BLK, i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= LN - 1 || j >= LN - 1) return 0;
  const a = corner(land, i, j), b = corner(land, i + 1, j), c = corner(land, i, j + 1), d = corner(land, i + 1, j + 1);
  if (a === b && a === c && a === d) return a * LEVEL;
  const s = wv(u - i), t = wv(v - j);
  return LEVEL * lerp(lerp(a, b, s), lerp(c, d, s), t);
}
export function groundNormal(land, x, z) {
  if (!land) return [0, 1, 0];
  const e = 0.25;
  return V.norm([(groundAt(land, x - e, z) - groundAt(land, x + e, z)) / (2 * e), 1, (groundAt(land, x, z - e) - groundAt(land, x, z + e)) / (2 * e)]);
}
// Feld unter einer Zelle: tiefste/höchste Ecke und Richtung hangauf (d: 0-3, -1 = Hangecke)
export function blockAt(land, x, z) {
  const i = x >> 1, j = z >> 1;
  if (!land || i < 0 || j < 0 || i >= LN - 1 || j >= LN - 1) return { i, j, lo: 0, hi: 0, flat: true, d: -1 };
  const a = corner(land, i, j), b = corner(land, i + 1, j), c = corner(land, i, j + 1), d = corner(land, i + 1, j + 1);
  const lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d);
  return { i, j, lo, hi, flat: lo === hi, d: lo === hi ? -1 : a === b && c === d ? (c > a ? 0 : 2) : a === c && b === d ? (b > a ? 1 : 3) : -1 };
}
// Gelände formen. how: 'up' | 'down' hebt/senkt ein Feld, 'hill' hebt eine Ecke. null = geht hier nicht
export function shapeLand(land, how, i, j) {
  const h = [...(land || flatLand)].map(Number), at = (a, b) => b * LN + a, q = [];
  const set = (a, b, v) => { if (h[at(a, b)] !== v) { h[at(a, b)] = v; q.push([a, b]); } };
  if (how === 'hill') {
    if (i < 0 || j < 0 || i >= LN || j >= LN || h[at(i, j)] >= MAXLAND) return null;
    set(i, j, h[at(i, j)] + 1);
  } else {
    if (i < 0 || j < 0 || i >= LN - 1 || j >= LN - 1) return null;
    const cs = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]], v = cs.map(c => h[at(...c)]), lo = Math.min(...v), hi = Math.max(...v);
    const to = how === 'up' ? (lo === hi ? hi + 1 : hi) : (lo === hi ? lo - 1 : lo);
    if (to < 0 || to > MAXLAND) return null;
    for (const c of cs) set(...c, to);
  }
  const up = how !== 'down';
  while (q.length) {
    const [a, b] = q.pop(), v = h[at(a, b)];
    for (let x = Math.max(0, a - 1); x <= Math.min(LN - 1, a + 1); x++) for (let z = Math.max(0, b - 1); z <= Math.min(LN - 1, b + 1); z++)
      if (up ? h[at(x, z)] < v - 1 : h[at(x, z)] > v + 1) set(x, z, up ? v - 1 : v + 1);
  }
  for (let k = 0; k < LN; k++) if (h[at(k, 0)] || h[at(k, LN - 1)] || h[at(0, k)] || h[at(LN - 1, k)]) return null;
  return cleanLand(h.join(''));
}
export function cleanLand(land) {
  if (typeof land !== 'string' || land.length !== LN * LN || !/^[0-3]+$/.test(land) || land === flatLand) return undefined;
  for (let j = 0; j < LN; j++) for (let i = 0; i < LN; i++) {
    const v = corner(land, i, j);
    if (v && (i === 0 || j === 0 || i === LN - 1 || j === LN - 1)) return undefined;
    for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (i + a >= 0 && i + a < LN && j + b < LN && Math.abs(corner(land, i + a, j + b) - v) > 1) return undefined;
  }
  return land;
}
// Was auf dem Gelände liegen darf: Ebenen tragen alles. Auf einem Hang liegt nur die Rampe,
// gerade hangauf oder hangab. Geraden dürfen auf Höhe der Oberkante über den Hang hinausführen.
export function landWhy(pc, occ, land) {
  if (TYPES[pc.t].deco) return occ.every(c => { const b = blockAt(land, c.x, c.z); return b.flat && b.lo === pc.l; }) ? null : 'Kulissen brauchen ebenen Boden.';
  if (!land) return null;
  let cells = occ;
  if (TYPES[pc.t].paths[0].strips) { // Sprung: auch das Loch zwischen den Schanzen prüfen
    const [a, b] = piecePorts(pc), n = Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)); cells = [];
    for (let k = 0; k <= n; k++) cells.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n, lo: pc.l * LEVEL });
  }
  for (const c of cells) {
    const b = blockAt(land, c.x, c.z), l = (c.lo + 0.5) / LEVEL;
    if (b.flat) { if (l < b.lo) return 'Hier ist das Gelände höher als das Teil.'; continue; }
    if (l >= b.hi + 1) continue;
    if (pc.t === 'ramp') { if (b.d === pc.r && pc.l === b.lo && cells.every(q => q.x >> 1 === b.i && q.z >> 1 === b.j)) return null; }
    else if (l >= b.hi && (pc.t === 's1' || pc.t === 's3') && b.d >= 0 && (pc.r - b.d) % 2 === 0) continue;
    return b.d < 0 ? 'An einer Hangecke lässt sich nichts bauen.' : 'Auf dem Hang passt nur die Rampe, gerade hangauf oder hangab.';
  }
  return null;
}

// Belegte Zellen mit Höhenbereich, lokal zwischengespeichert
const occCache = new Map();
export function occupancy(pc) {
  const D = TYPES[pc.t].deco; if (D) return decoAt(pc).cells.map(c => ({ ...c, lo: pc.l * LEVEL, hi: pc.l * LEVEL + D.h }));
  const key = pc.t + pc.r;
  let o = occCache.get(key);
  if (!o) {
    const m = new Map();
    for (const strips of samplePiece({ t: pc.t, x: 0, z: 0, r: pc.r, l: 0 })) for (const st of strips)
      st.P.forEach((p, i) => {
        for (const k of [-2.5, 2.5]) {
          const q = V.mad(p, st.R[i], k), t = i === 0 ? 0.05 : i === st.P.length - 1 ? -0.05 : 0;
          const x = Math.round((q[0] + st.T[i][0] * t) / CELL), z = Math.round((q[2] + st.T[i][2] * t) / CELL);
          const c = m.get(x + ',' + z) || { x, z, lo: 1e9, hi: -1e9 };
          c.lo = Math.min(c.lo, p[1]); c.hi = Math.max(c.hi, p[1]); m.set(x + ',' + z, c);
        }
      });
    if (TYPES[pc.t].paths[0].strips) { // Flugbahn über der Lücke freihalten; eine Straße am Boden darunter ist erlaubt
      const [a, b] = piecePorts({ t: pc.t, x: 0, z: 0, r: pc.r, l: 0 }), n = Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z));
      for (let k = 1; k < n; k++) m.set('g' + k, { x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n, lo: 5.3, hi: 12, gap: true });
    }
    o = [...m.values()]; occCache.set(key, o);
  }
  return o.map(c => ({ x: c.x + pc.x, z: c.z + pc.z, lo: c.lo + pc.l * LEVEL, hi: c.hi + pc.l * LEVEL, ...(c.gap && { gap: true }) }));
}
const CLEAR = 5;
export function overlaps(occA, occB) {
  for (const a of occA) for (const b of occB)
    if (a.x === b.x && a.z === b.z && a.lo < b.hi + CLEAR && b.lo < a.hi + CLEAR) return true;
  return false;
}
// null, wenn das Teil passt, sonst Grund
export function whyNot(pieces, pc, land) {
  const occ = occupancy(pc), ports = piecePorts(pc);
  if (ports.some(p => p.l < 0)) return 'Tiefer als der Boden geht es nicht.';
  const max = maxLevel(land);
  if (ports.some(p => p.l > max)) return `Höher als Etage ${max} geht es nicht.`;
  if (occ.some(c => c.x < 0 || c.z < 0 || c.x >= GRID || c.z >= GRID)) return 'Hier endet das Baugelände.';
  if (pc.t === 'start' && pieces.some(q => q.t === 'start')) return 'Es gibt schon einen Start.';
  for (const q of pieces) { const o = occupancy(q); if (overlaps(occ, o)) return 'Hier steht schon ein Teil.'; if ((TYPES[pc.t].deco || TYPES[q.t].deco) && [...occ, ...o].some(a => a.gap) && overlaps(occ.map(c => ({ ...c, lo: 0 })), o.map(c => ({ ...c, lo: 0 })))) return 'Unter einem Sprung ist kein Platz für Kulissen.'; }
  return landWhy(pc, occ, land);
}

// ---- Streckenverlauf ------------------------------------------------------------
const key = (x, z, d, l) => x + ',' + z + ',' + d + ',' + l;
const next = p => ({ x: p.x + DIRS[p.d][0], z: p.z + DIRS[p.d][1], d: p.d, l: p.l });

// Folgt der Strecke ab Start. status: 'closed' | 'finish' | 'open' | 'nostart'
export function traceRoute(pieces) {
  const ends = new Map();
  pieces.forEach((pc, i) => piecePorts(pc).forEach((p, k) => ends.set(key(p.x, p.z, (p.d + 2) % 4, p.l), { i, k })));
  const si = pieces.findIndex(p => p.t === 'start');
  if (si < 0) return { status: 'nostart', legs: [] };
  const legs = [{ i: si, path: 0, rev: false }];
  let port = piecePorts(pieces[si])[1];
  const goal = next(piecePorts(pieces[si])[0]);
  for (let guard = 0; guard < 2000; guard++) {
    const cur = next(port), e = ends.get(key(cur.x, cur.z, cur.d, cur.l));
    if (!e) return { status: 'open', legs, end: cur, goal };
    if (e.i === si) return e.k === 0 ? { status: 'closed', legs } : { status: 'open', legs, end: null, goal };
    const path = e.k >> 1, rev = (e.k & 1) === 1;
    if (legs.some(g => g.i === e.i && g.path === path)) return { status: 'open', legs, end: null, goal };
    legs.push({ i: e.i, path, rev });
    if (pieces[e.i].t === 'finish') return { status: 'finish', legs };
    port = piecePorts(pieces[e.i])[e.k ^ 1];
  }
  return { status: 'open', legs, end: null, goal };
}

// Offene Enden aller Teile (für das Einrasten im Editor)
export function openEnds(pieces) {
  const ins = new Set();
  pieces.forEach(pc => piecePorts(pc).forEach(p => ins.add(key(p.x, p.z, (p.d + 2) % 4, p.l))));
  const out = [];
  pieces.forEach(pc => piecePorts(pc).forEach(p => { const n = next(p); if (!ins.has(key(n.x, n.z, n.d, n.l))) out.push(n); }));
  return out;
}

// Sucht einen kurzen Weg vom offenen Ende zurück zum Start (Dijkstra über Teile)
export function autoClose(pieces, land, ziel) { // ziel: anderer Zeiger {x,z,d,l} statt der Startlinie
  const max = maxLevel(land);
  const tr = traceRoute(pieces);
  if (tr.status !== 'open' || !tr.end) return null;
  const st = piecePorts(pieces.find(p => p.t === 'start'))[0];
  const goal = ziel ? key(ziel.x, ziel.z, ziel.d, ziel.l) : key(st.x, st.z, (st.d + 2) % 4, st.l), Z = ziel || st;
  const moves = [['s1', 0, 1], ['c2', 0, 3.6], ['c2', 1, 3.6], ['c3', 0, 5.6], ['c3', 1, 5.6], ['c1', 0, 4], ['c1', 1, 4], ['ramp', 0, 3], ['ramp', 1, 3], ['ess', 0, 4], ['essr', 0, 4]];
  const occs = pieces.map(occupancy);
  const est = c => Math.abs(c.x - Z.x) + Math.abs(c.z - Z.z) + Math.abs(c.l - Z.l) * 2;
  const open = [{ cur: tr.end, cost: 0, f: 0, par: null }], done = new Set();
  let n = 0;
  while (open.length && n++ < 20000) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bi].f) bi = i;
    const node = open[bi]; open[bi] = open[open.length - 1]; open.pop();
    const k = key(node.cur.x, node.cur.z, node.cur.d, node.cur.l);
    if (k === goal) { const res = []; for (let q = node; q.par; q = q.par) res.unshift(q.pc); return res; }
    if (done.has(k)) continue;
    done.add(k);
    for (const [t, p, c] of moves) {
      const pc = placeAt(t, p, node.cur), occ = occupancy(pc), ports = piecePorts(pc);
      const nx = next(ports[p ^ 1]);
      if (done.has(key(nx.x, nx.z, nx.d, nx.l))) continue;
      if (ports.some(q => q.l < 0 || q.l > max) || occ.some(q => q.x < 0 || q.z < 0 || q.x >= GRID || q.z >= GRID)) continue;
      if (landWhy(pc, occ, land) || occs.some(o => overlaps(occ, o))) continue;
      let hit = false;
      for (let q = node; q.par && !hit; q = q.par) hit = overlaps(occ, q.occ);
      if (!hit) open.push({ cur: nx, cost: node.cost + c, f: node.cost + c + est(nx), par: node, pc, occ });
    }
  }
  return null;
}

// Baut Teile aus einer Kette von Baukasten-Kürzeln
export function chain(start, ids, land) {
  const pieces = [{ t: 'start', x: start[0], z: start[1], r: start[2], l: start[3] || 0 }];
  for (const id of ids.trim().split(/\s+/)) {
    if (id === 'auto') { const add = autoClose(pieces, land); if (!add) throw new Error('kein Rückweg'); pieces.push(...add); continue; }
    const e = PALETTE.find(q => q.id === id), tr = traceRoute(pieces);
    if (!e || !tr.end) throw new Error('Kette bricht bei ' + id);
    const pc = placeAt(e.t, e.p, tr.end), why = whyNot(pieces, pc, land);
    if (why) throw new Error(`${id} an ${JSON.stringify(tr.end)}: ${why}`);
    pieces.push(pc);
  }
  return pieces;
}

// Kulissen passend zur Strecke aufstellen. spec: "tribuene@loop wald rakete@jr": Kulisse, dahinter das Teil, an dem sie stehen soll
export function schmuck(pieces, land, spec) {
  const out = [...pieces], weg = pieces.filter(p => !TYPES[p.t].deco), nr = {}, list = spec.trim().split(/\s+/), mid = p => { const o = occupancy(p); return [o.reduce((s, c) => s + c.x, 0) / o.length, o.reduce((s, c) => s + c.z, 0) / o.length]; };
  list.forEach((w, n) => {
    const [t, bei] = w.split('@'), hits = bei ? weg.filter(p => p.t === bei) : [], k = nr[w] = (nr[w] ?? -1) + 1, m = mid(hits.length ? hits[k % hits.length] : weg[Math.floor((n * 0.618 % 1) * weg.length)]); let best = null;
    for (let x = Math.floor(m[0]) - 7; x <= m[0] + 7; x++) for (let z = Math.floor(m[1]) - 7; z <= m[1] + 7; z++) for (let r = 0; r < 4; r++) {
      const p = { t, x, z, r, l: blockAt(land, x, z).lo }, a = decoAt(p), dx = m[0] - a.x / CELL, dz = m[1] - a.z / CELL, d = Math.hypot(dx, dz) || 1, c = d - 1.6 * (dx * DIRS[r][0] + dz * DIRS[r][1]) / d;
      if ((!best || c < best.c) && !whyNot(out, p, land)) best = { c, p };
    }
    if (best) out.push(best.p);
  });
  return out;
}

// ---- Teilen-Code -----------------------------------------------------------------
export function encodeTrack(t) {
  const o = { n: t.name, h: t.theme, l: t.laps, p: t.pieces.map(p => [p.t, p.x, p.z, p.r, p.l]) };
  if (t.land) o.g = t.land;
  const bytes = new TextEncoder().encode(JSON.stringify(o));
  let s = ''; bytes.forEach(b => s += String.fromCharCode(b));
  return 'UE1.' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeTrack(code) {
  const m = /UE1\.([\w-]+)/.exec(code);
  if (!m) throw new Error('Das ist kein Streckencode.');
  const bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
  const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
  return cleanTrack({ name: o.n, theme: o.h, laps: o.l, land: o.g, pieces: o.p.map(a => ({ t: a[0], x: a[1], z: a[2], r: a[3], l: a[4] })) });
}
export function cleanTrack(t) {
  const pieces = [], land = cleanLand(t.land);
  for (const p of (Array.isArray(t.pieces) ? t.pieces : []).slice(0, 600)) {
    if (!Object.hasOwn(TYPES, p.t) || ![p.x, p.z, p.r, p.l].every(Number.isInteger) || p.r < 0 || p.r > 3) continue;
    const pc = { t: p.t, x: p.x, z: p.z, r: p.r, l: p.l };
    if (!whyNot(pieces, pc, land)) pieces.push(pc);
  }
  return {
    name: String(t.name || 'Ohne Namen').slice(0, 40),
    theme: ['heide', 'salz', 'nacht'].includes(t.theme) ? t.theme : 'heide',
    laps: Math.max(1, Math.min(9, t.laps | 0 || 1)), pieces, ...(land && { land })
  };
}
