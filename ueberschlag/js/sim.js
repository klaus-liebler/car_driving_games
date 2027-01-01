// Fahrphysik, Rennlogik und Computerfahrer. Fester Zeittakt, ohne Grafik,
// damit derselbe Code später auch auf einem Server oder für Mitspieler läuft.
import { CELL, GRID, V, TYPES, samplePiece, traceRoute, groundAt, groundNormal, decoAt } from './pieces.js';

export const DT = 1 / 120;
export const GRAV = 13;

// acc: Anfahrbeschleunigung, top: Höchsttempo (m/s), grip: Haftung, turn: Einlenken
export const CARS = [
  { id: 'habicht', name: 'Habicht', info: 'Elektro-GT mit zwei Motoren. Verzeiht viel.', acc: 13, top: 72, grip: 1.6, turn: 1, color: 0xc8151b },
  { id: 'kiesel', name: 'Kiesel', info: 'Kleiner Stromer, leicht, klebt in Kurven.', acc: 13.5, top: 62, grip: 1.85, turn: 1.15, color: 0xf6c62f },
  { id: 'donnerkeil', name: 'Donnerkeil', info: 'Drei Motoren, enormes Tempo, rutscht gern.', acc: 14.5, top: 82, grip: 1.4, turn: 0.9, color: 0x1f5fd0 },
  { id: 'zitteraal', name: 'Zitteraal', info: 'Volles Drehmoment. Schießt aus jeder Kurve.', acc: 18, top: 66, grip: 1.55, turn: 1, color: 0x12b5a6 },
  { id: 'brocken', name: 'Brocken', info: 'Riesige Räder, hoher Sitz. Kräftig, aber gemütlich.', acc: 15, top: 58, grip: 1.75, turn: 1.05, color: 0x6cbf2c },
  { id: 'kapriole', name: 'Kapriole', info: 'Straßenkreuzer von 1978, umgebaut auf Strom. Riesig und weich.', acc: 12.5, top: 70, grip: 1.45, turn: 0.92, color: 0xa8481c }
];

import { rand } from '../../car_driving_common/js/mathe.js';

export class World {
  constructor(track) {
    this.track = track; this.land = track.land;
    this.strips = [];
    this.pieceStrips = track.pieces.map((pc, i) => samplePiece(pc).map(strips => strips.map(st => {
      const T = TYPES[pc.t];
      Object.assign(st, { piece: i, solid: !!T.solid, tunnel: !!T.tunnel, kerb: !!T.kerb });
      this.strips.push(st);
      return st;
    })));
    this.trace = traceRoute(track.pieces);
    this.buildRoute();
    this.buildScenery();
  }

  ground(x, z) { return groundAt(this.land, x, z); }

  buildRoute() {
    const r = this.route = { P: [], T: [], U: [], R: [], s: [], leg: [], legStart: [], mid: [], total: 0, loop: this.trace.status === 'closed' };
    this.trace.legs.forEach((g, li) => {
      let strips = this.pieceStrips[g.i][g.path];
      if (g.rev) strips = [...strips].reverse();
      r.legStart.push(r.P.length);
      const a = r.P.length;
      for (const st of strips) {
        const n = st.P.length;
        for (let k = 0; k < n; k++) {
          const j = g.rev ? n - 1 - k : k, q = g.rev ? -1 : 1;
          if (k === 0 && r.P.length && V.len(V.sub(st.P[j], r.P[r.P.length - 1])) < 0.05) continue;
          if (r.P.length) r.total += V.len(V.sub(st.P[j], r.P[r.P.length - 1]));
          r.P.push(st.P[j]); r.U.push(st.U[j]); r.T.push(V.mul(st.T[j], q)); r.R.push(V.mul(st.R[j], q)); r.s.push(r.total); r.leg.push(li);
        }
      }
      r.mid.push(r.P[Math.min(r.P.length - 1, (a + r.P.length) >> 1)]);
    });
    const n = r.P.length;
    r.kg = new Array(n).fill(0); r.kn = new Array(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
      const ds = r.s[i + 1] - r.s[i - 1] || 1, d = V.mul(V.sub(r.T[i + 1], r.T[i - 1]), 1 / ds);
      r.kg[i] = V.dot(d, r.R[i]); r.kn[i] = V.dot(d, r.U[i]);
    }
    this.profile = this.speedProfile(1.45, 15);
  }

  // Tempo, das man an jeder Stelle höchstens fahren sollte
  speedProfile(mu, brake) {
    const r = this.route, n = r.P.length, v = new Array(n);
    for (let i = 0; i < n; i++) {
      const T = TYPES[this.track.pieces[this.trace.legs[r.leg[i]].i].t];
      const kg = Math.abs(r.kg[i]), side = -GRAV * r.R[i][1] * Math.sign(r.kg[i]);
      const den = kg - mu * r.kn[i] * (T.guide ? 0 : 1);
      let m = 90;
      if (!T.guide && den > 1e-4) m = Math.sqrt(Math.max(30, (mu * GRAV * r.U[i][1] + side) * 0.82 / den));
      if (T.v) m = T.vmin ? T.v : Math.min(m, T.v);
      v[i] = m;
    }
    for (let pass = 0; pass < (r.loop ? 2 : 1); pass++) {
      if (r.loop && pass) v[n - 1] = Math.min(v[n - 1], v[0]);
      for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * brake * (r.s[i + 1] - r.s[i])));
    }
    return v;
  }

  buildScenery() {
    // Hindernisse: Stützen und Bäume. Fester Zufallsstart, also bei allen Spielern gleich.
    const pcs = this.track.pieces;
    const seed = 7, rnd = rand(seed);
    const grid = new Map(), put = (x, z, w) => { const k = Math.floor(x / 8) + ',' + Math.floor(z / 8); if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, z, w]); };
    for (const st of this.strips) for (let i = 0; i < st.P.length; i++) put(st.P[i][0], st.P[i][2], st.P[i][1]);
    const near = (x, z, rad, below = 1e9) => {
      const a = Math.floor(x / 8), b = Math.floor(z / 8);
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (const q of grid.get((a + i) + ',' + (b + j)) || [])
        if (q[2] < below && Math.hypot(q[0] - x, q[1] - z) < rad) return true;
      return false;
    };
    this.pillars = []; this.trees = []; this.obst = new Map();
    const obst = (x, z, r, h) => { const k = Math.floor(x / 16) + ',' + Math.floor(z / 16); if (!this.obst.has(k)) this.obst.set(k, []); this.obst.get(k).push({ x, z, r, h }); };
    this.decos = pcs.filter(p => TYPES[p.t].deco); const taken = new Set(); this.raketen = new Map(); // je Startrampe: an = angetippt, weg = abgehoben
    for (const p of this.decos) {
      const D = TYPES[p.t].deco, m = decoAt(p), c = Math.round(Math.cos(m.ry)), s = Math.round(Math.sin(m.ry)); for (const q of m.cells) taken.add(q.x + ',' + q.z);
      for (const [bx, bz, hx, hz, h, was] of D.box) { // Quader in alle berührten Felder der Hinderniskarte
        const o = { x: m.x + bx * c + bz * s, z: m.z - bx * s + bz * c, hx: c ? hx : hz, hz: c ? hz : hx, h: m.y + h }; if (was) { if (!this.raketen.has(p)) this.raketen.set(p, { an: false, weg: false }); o.start = this.raketen.get(p); o.flug = was === 'rakete'; }
        for (let i = Math.floor((o.x - o.hx) / 16); i <= Math.floor((o.x + o.hx) / 16); i++) for (let j = Math.floor((o.z - o.hz) / 16); j <= Math.floor((o.z + o.hz) / 16); j++) { const k = i + ',' + j; if (!this.obst.has(k)) this.obst.set(k, []); this.obst.get(k).push(o); }
      }
    }
    for (const st of this.strips) {
      if (st.solid || TYPES[pcs[st.piece].t].guide) continue;
      let last = -99;
      for (let i = 0; i < st.P.length; i++) {
        const p = st.P[i], y = this.ground(p[0], p[2]);
        if (p[1] - y < 2.5 || st.U[i][1] < 0.8 || st.s[i] - last < 15) continue;
        if (near(p[0], p[2], 9.5, p[1] - 4)) continue;
        last = st.s[i];
        this.pillars.push({ x: p[0], z: p[2], y, h: p[1] - y - 0.9, r: st.R[i] });
        obst(p[0], p[2], 1, p[1] - 1);
      }
    }
    const max = GRID * CELL, salzig = this.track.theme === 'salz';
    for (const p of this.decos) if (p.t === 'wald') { // dichter Wald, Bäume auf lockerem Raster
      const m = decoAt(p), w = rand(p.x * 31 + p.z * 17 + 3);
      for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const x = m.x - 27 + i * 9 + (w() - 0.5) * 6, z = m.z - 27 + j * 9 + (w() - 0.5) * 6, s = 0.75 + w() * 0.6, k = w(), a = w() * 6.28; this.trees.push({ x, y: m.y, z, s, k, a, kind: salzig ? (k < 0.75 ? 'busch' : 'aloe') : k < 0.68 ? 'tanne' : 'laub' }); obst(x, z, 0.5 * s, m.y + 6); }
    }
    const wild = this.trees.length + 620;
    for (let i = 0; i < 1500 && this.trees.length < wild; i++) {
      const x = rnd() * (max + 160) - 96, z = rnd() * (max + 160) - 96;
      const clump = Math.sin(x * 0.021 + seed % 7) + Math.cos(z * 0.027 - seed % 5) + Math.sin((x + z) * 0.013);
      if (clump < 0.15 + rnd() * 0.8 || near(x, z, 15) || taken.has(Math.round(x / CELL) + ',' + Math.round(z / CELL))) continue;
      const s = 0.7 + rnd() * 0.8, k = rnd(), a = rnd() * 6.28, salz = this.track.theme === 'salz';
      if (salz && rnd() < 0.6) continue;
      const kind = salz ? (k < 0.22 ? 'busch' : k < 0.45 ? 'aloe' : 'fels') : (k < 0.55 ? 'tanne' : k < 0.88 ? 'laub' : 'fels');
      const y = this.ground(x, z);
      this.trees.push({ x, y, z, s, k, a, kind });
      obst(x, z, (kind === 'fels' ? 1.1 : 0.5) * s, y + (kind === 'fels' ? 1.6 : 6));
    }
  }

  // Nächste Fahrbahnfläche unter/über p. Ergebnis in out: h, d, n, t, piece ...
  surface(p, cur, out) {
    out.hit = false; out.block = null; out.road = false;
    let best = 1e9;
    for (const st of this.strips) {
      if (p[0] < st.lo[0] - 8 || p[0] > st.hi[0] + 8 || p[2] < st.lo[2] - 8 || p[2] > st.hi[2] + 8 || p[1] < st.lo[1] - 9 || p[1] > st.hi[1] + 7) continue;
      const { P, T, U, R, hw, rim } = st;
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i], b = P[i + 1], ta = T[i], tb = T[i + 1];
        const ax = p[0] - a[0], ay = p[1] - a[1], az = p[2] - a[2];
        if (ax * ax + ay * ay + az * az > 170) continue;
        const f0 = ax * ta[0] + ay * ta[1] + az * ta[2];
        if (f0 < 0) continue;
        const f1 = (p[0] - b[0]) * tb[0] + (p[1] - b[1]) * tb[1] + (p[2] - b[2]) * tb[2];
        if (f1 >= 0) continue;
        const t = f0 / (f0 - f1), w = 1 - t;
        const cx = a[0] * w + b[0] * t, cy = a[1] * w + b[1] * t, cz = a[2] * w + b[2] * t;
        const n = V.norm([U[i][0] * w + U[i + 1][0] * t, U[i][1] * w + U[i + 1][1] * t, U[i][2] * w + U[i + 1][2] * t]);
        const rx = R[i][0] * w + R[i + 1][0] * t, ry = R[i][1] * w + R[i + 1][1] * t, rz = R[i][2] * w + R[i + 1][2] * t;
        const h = (p[0] - cx) * n[0] + (p[1] - cy) * n[1] + (p[2] - cz) * n[2];
        const d = (p[0] - cx) * rx + (p[1] - cy) * ry + (p[2] - cz) * rz;
        const edge = hw[i] * w + hw[i + 1] * t, W = edge + Math.max(0.3, rim[i] * w + rim[i + 1] * t - 0.1);
        if (Math.abs(d) > W) continue;
        const tol = cur === st.piece ? 1.6 : 0.45;
        if (h > -tol) {
          if (h < 6 && Math.abs(h) < best) {
            best = Math.abs(h);
            out.hit = out.road = true; out.h = h; out.d = d; out.n = n; out.w = W; out.edge = edge; out.piece = st.piece; out.tunnel = st.tunnel;
            out.t = V.norm([ta[0] * w + tb[0] * t, ta[1] * w + tb[1] * t, ta[2] * w + tb[2] * t]);
            out.r = [rx, ry, rz]; out.st = st; out.i = i;
          }
        } else if (n[1] > 0.4 && h > (st.solid ? -7 : -1.9)) out.block = { d, W, r: [rx, ry, rz] };
      }
    }
    // Wiese
    const gy = p[1] - this.ground(p[0], p[2]);
    if (gy < best && gy < 6 && !(out.road && out.h < 0.5)) {
      const n = groundNormal(this.land, p[0], p[2]);
      out.hit = true; out.road = false; out.h = gy * n[1]; out.n = n; out.piece = -1; out.tunnel = false;
    }
    if (out.road && out.h < 0.6) out.block = null;
    return out;
  }

  obstacle(p) {
    const a = Math.floor(p[0] / 16), b = Math.floor(p[2] / 16);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of this.obst.get((a + i) + ',' + (b + j)) || [])
      if (p[1] < o.h && !(o.flug && o.start.weg) && (o.hx ? Math.abs(p[0] - o.x) < o.hx + 1 && Math.abs(p[2] - o.z) < o.hz + 1 : Math.hypot(p[0] - o.x, p[2] - o.z) < o.r + 1)) return o;
    return null;
  }
}

// Radstand von der Mitte aus: seitlich, längs
const SPUR = 0.85, ACHSE = 1.25;

// Hülle des Autos: Eckpunkte (quer, hoch, längs) ab dem Boden zwischen den Rädern. Damit schlägt die Karosserie auf statt einzutauchen
const huelle = L => L.flatMap(([x, y, z0, z1]) => [[x, y, z0], [-x, y, z0], [x, y, z1], [-x, y, z1]]);
const HUELLE = huelle([[0.95, 0.03, -1.6, 1.6], [0.95, 0.6, -2.12, 2.2], [0.68, 1.2, -0.95, 0.45]]);
const HUELLE_LANG = huelle([[0.95, 0.03, -1.8, 1.8], [0.95, 0.4, -2.85, 2.42], [0.85, 0.85, -2.6, 2.25], [0.62, 1.38, -1.15, 0.2]]);
const HUELLE_HOCH = huelle([[1.1, 0.03, -1.45, 1.35], [1.12, 1.0, -1.6, 1.5], [0.72, 1.75, -1.86, 1.5], [0.6, 2.18, -0.6, 0.35]]);

export class Car {
  constructor(world, spec) {
    this.w = world; this.spec = spec; this.sf = {}; this.events = [];
    const v3 = spec.top ** 3; this.cd = 0.0011; this.P = this.cd * v3;
    this.reset();
  }
  reset() {
    const r = this.w.route;
    Object.assign(this, { time: 0, lap: 0, gate: 0, must: false, finished: false, lapTimes: [], lapStart: 0, penalty: 0, resets: 0, passed: 0 });
    this.gateSide = -1; this.started = false;
    if (r.P.length) this.place(V.mad(r.P[0], r.T[0], 13), r.T[0], r.U[0], 0);
    else this.place([GRID * CELL / 2, 0, GRID * CELL / 2], [0, 0, 1], [0, 1, 0], 0);
  }
  place(p, f, u, speed) {
    this.p = [...p]; this.f = [...f]; this.u = [...u]; this.v = V.mul(f, speed);
    this.om = [0, 0, 0]; this.steer = 0; this.N = GRAV; this.ground = true; this.air = 0; this.cur = -1; this.slip = 0;
    this.crash = 0; this.spin = 0; this.kerb = 0; this.onRoad = true; this.n = [...u]; this.missed = 0; this.throttle = 0; this.brake = 0; this.kipp = 0; this.kippV = 0; this.kippR = null; this.sturz = false; this.hub = 0;
    this.gateSide = this.gateDot();
  }
  get speed() { return V.len(this.v); }

  // Tore: Ende jedes Teils der Reihe nach, zuletzt die Startlinie
  gateFrame() {
    const r = this.w.route, legs = this.w.trace.legs.length;
    if (!legs) return null;
    if (this.gate >= legs) return { p: V.mad(r.P[0], r.T[0], 16), t: r.T[0] };
    const i = this.gate + 1 < legs ? r.legStart[this.gate + 1] - 1 : r.P.length - 1;
    return { p: r.P[Math.max(0, i)], t: r.T[Math.max(0, i)] };
  }
  gateDot() { const g = this.gateFrame(); return g ? V.dot(V.sub(this.p, g.p), g.t) : -1; }

  checkGates() {
    const w = this.w, legs = w.trace.legs, g = this.gateFrame();
    if (!g || this.finished) return;
    const T = this.gate < legs.length ? TYPES[w.track.pieces[legs[this.gate].i].t] : {};
    if (T.must && !this.must && this.ground && this.sf.piece === legs[this.gate].i && V.len(V.sub(this.p, w.route.mid[this.gate])) < 9) { this.must = true; this.events.push({ k: 'stunt', t: w.track.pieces[legs[this.gate].i].t }); }
    const d = this.gateDot(), rel = V.sub(this.p, g.p), lat = Math.hypot(rel[0] - g.t[0] * d, rel[2] - g.t[2] * d);
    if (d > 0 && this.gateSide <= 0 && d < 8 && lat < 15 && rel[1] > -5 && rel[1] < 16) {
      if (T.must && !this.must) this.missed = 1;
      else this.passGate();
      this.gateSide = this.gateDot();
      return;
    }
    this.gateSide = d;
    // Auf einem späteren Teil unterwegs: Tor verpasst
    if (this.onRoad && this.ground && this.sf.piece >= 0) {
      const li = legs.findIndex(q => q.i === this.sf.piece);
      const cross = w.track.pieces[this.sf.piece].t === 'x';
      this.missed = !cross && li > this.gate + 1 && this.gate < legs.length ? this.missed + DT : (T.must && this.missed ? this.missed : 0);
    }
  }
  passGate() {
    const w = this.w, n = w.trace.legs.length;
    this.must = false; this.missed = 0; this.passed++;
    this.events.push({ k: 'gate', n: this.passed });
    if (w.trace.status === 'finish' && this.gate === n - 1) return this.finish();
    if (w.trace.status === 'open' && this.gate >= n - 1) { this.gate = n + 1e6; return; }
    if (this.gate >= n) {
      this.lapTimes.push(this.time - this.lapStart); this.lapStart = this.time; this.lap++;
      if (this.lap >= w.track.laps) return this.finish();
      this.events.push({ k: 'lap', t: this.lapTimes[this.lapTimes.length - 1] });
      this.gate = 0; return;
    }
    this.gate++;
  }
  finish() { this.finished = true; this.events.push({ k: 'finish' }); }

  respawn(manual) {
    const w = this.w, r = w.route, n = w.trace.legs.length;
    this.resets++; this.time += 2; this.penalty += 2;
    if (!n) return this.reset();
    let li = Math.min(this.gate, n - 1);
    if (this.gate > n) li = n - 1;
    if (this.gate === 0 && this.passed === 0) { const t = this.time, q = this.resets; this.place(V.mad(r.P[0], r.T[0], 13), r.T[0], r.U[0], 0); this.time = t; this.resets = q; return; }
    // Vor schnellen Teilen etwas Anlauf geben
    const T = TYPES[w.track.pieces[w.trace.legs[li].i].t];
    if (T.vmin && li > 0) li--;
    const i = Math.min(r.legStart[li] + 1, r.P.length - 1);
    this.gate = Math.min(this.gate, li + (this.gate >= n ? 1 : 0)); if (this.gate > li) this.gate = li;
    this.must = false;
    this.place(r.P[i], r.T[i], r.U[i], Math.max(10, Math.min(w.profile[i] * 0.85, 36)));
    this.events.push({ k: 'respawn', manual });
  }
  wreck(why) {
    if (this.crash) return;
    this.crash = 1.7; this.events.push({ k: 'crash', why, v: this.speed });
    this.ground = false; this.hub = 0; const dach = why === 'dach';
    this.om = dach ? V.mul(this.om, 0.6) : V.mad(V.mul(V.cross([0, 1, 0], this.v), 0.12), this.f, 2.5);
    if (!dach) this.v = V.mad(V.mul(this.v, 0.45), [0, 1, 0], 4 + this.speed * 0.08); // vom Dach prallt es von selbst ab
  }

  step(inp) {
    const s = this, dt = DT, w = this.w, sp = this.spec;
    if (!s.finished) s.time += dt;
    if (s.crash) {
      s.crash -= dt; s.taumeln(dt);
      if (s.crash <= 0) { s.crash = 0; s.respawn(false); }
      return;
    }
    const want = Math.max(-1, Math.min(1, inp.steer || 0));
    s.steer += (want - s.steer) * Math.min(1, dt * (Math.abs(want) < Math.abs(s.steer) ? 11 : 6.5));
    const thr = s.throttle = inp.throttle || 0, brk = s.brake = inp.brake || 0;

    if (s.ground) {
      const n = s.n;
      let f = V.norm(V.mad(s.f, n, -V.dot(s.f, n))), r = V.cross(f, n);
      let vf = V.dot(s.v, f), vr = V.dot(s.v, r);
      const N = Math.max(0, Math.min(s.N, GRAV * 4.5));
      const mu = sp.grip * (s.onRoad ? 1 : 0.55) * (inp.hand ? 0.5 : 1), lim = mu * N * Math.max(0, 1 - s.kipp * 2.5);
      // Lenken: höchstens so stark, wie die Haftung trägt
      const av = Math.abs(vf);
      let yaw = -s.steer * Math.min(av * 0.13 * sp.turn, lim * (inp.hand ? 2.1 : 1.1) / Math.max(av, 4)) * Math.sign(vf || 1);
      const sf = s.sf;
      if (sf.road && TYPES[w.track.pieces[sf.piece].t].guide) {
        // Stuntteile führen das Auto mit der Fahrbahn
        const q = Math.sign(V.dot(f, sf.t)) || 1, st = sf.st, i = sf.i, ds = st.s[i + 1] - st.s[i];
        const kg = V.dot(V.sub(st.T[i + 1], st.T[i]), sf.r) / ds;
        const err = V.dot(f, sf.r) * q;
        yaw += (-kg * av * q) + (err * 3.5 + Math.max(-1, Math.min(1, sf.d / 5)) * 0.9 * q * (av > 5 ? 1 : 0)) * q;
      }
      f = V.rot(f, n, yaw * dt); r = V.cross(f, n); vf = V.dot(s.v, f); vr = V.dot(s.v, r);
      let a = 0;
      if (brk > 0) a = vf > 0.5 ? -24 * brk : (vf > -12 ? -7 * brk : 0);
      if (thr > 0) a += vf < -0.5 ? 22 * thr : Math.min(sp.acc, s.P / Math.max(vf, 5)) * thr;
      if (inp.hand) a -= Math.sign(vf) * Math.min(9, av / dt);
      a *= Math.min(1, N / (GRAV * 0.45));
      a -= vf * (s.onRoad ? 0.018 : 0.16);
      if (!thr && !brk && av < 0.4) a = -vf / dt * 0.2;
      s.v = V.mad(s.v, f, a * dt);
      const dv = Math.max(-lim * dt, Math.min(lim * dt, -vr));
      s.v = V.mad(s.v, r, dv);
      s.slip += (Math.max(0, Math.abs(vr) - lim * dt) - s.slip) * 0.1;
      s.om = V.mul(n, yaw);
      if (s.kipp) { const q = V.cross(n, s.kippR); s.v = V.mad(s.v, s.kippR, GRAV * Math.sin(s.kipp) * dt); s.kippN = V.rot(n, V.norm(q), s.kipp); }
      const ou = s.u, zu = s.kipp ? s.kippN : n, ang = Math.acos(Math.max(-1, Math.min(1, V.dot(ou, zu))));
      if (ang > 1e-5) {
        const ax = V.norm(V.cross(ou, zu)), st = Math.min(ang, 9 * dt);
        s.u = V.rot(ou, ax, st);
        if (st < 9 * dt) s.om = V.mad(s.om, ax, st / dt);
      } else s.u = [...zu];
      s.f = V.norm(V.mad(f, s.u, -V.dot(f, s.u)));
    } else {
      s.air += dt; s.slip = 0;
      // In der Luft: Nase folgt sanft der Flugbahn, Lenken dreht leicht nach
      const pitchRoll = V.mad(s.om, s.u, -V.dot(s.om, s.u));
      s.om = V.mad(V.mul(pitchRoll, s.sturz ? 1 : 1 - 1.6 * dt), s.u, V.dot(s.om, s.u) * (1 - 1.2 * dt) - s.steer * 1.2 * dt);
      s.turnBody(s.om, dt);
      if (s.u[1] > 0.2 && s.speed > 6 && !s.sturz) {
        const dir = V.norm(s.v), k = V.cross(s.f, dir), up = V.cross(s.u, [0, 1, 0]);
        s.turnBody(V.add(V.mul(V.mad(k, s.u, -V.dot(k, s.u)), 1.6), V.mul(s.f, V.dot(up, s.f) * 2)), dt);
      }
    }
    s.v[1] -= GRAV * dt;
    const spd = V.len(s.v); s.v = V.mul(s.v, 1 - s.cd * spd * dt);
    const old = s.p;
    s.p = V.mad(s.p, s.v, dt);

    const sf = w.surface(s.p, s.cur, s.sf);
    if (sf.block) {
      const b = sf.block;
      if (spd > 15) return s.wreck('wand');
      s.p = V.mad(old, b.r, Math.sign(b.d) * 0.05);
      s.v = V.mul(s.v, -0.3);
      s.events.push({ k: 'bump' });
    }
    const vn = sf.hit ? V.dot(s.v, sf.n) : 0;
    if (sf.hit && !sf.block && !s.ground && vn < 0 && V.dot(s.u, sf.n) < (s.sturz ? 0.97 : 0.8)) { // schräg in der Luft: Die tiefste Ecke berührt zuerst
      const tief = -Math.min(...s.ecken().map(o => V.dot(o, sf.n)));
      if (sf.h < tief) {
        if (V.dot(s.u, sf.n) < 0.35) return s.wreck('dach');
        s.hub = Math.max(0, tief); s.p = V.mad(s.p, sf.n, -sf.h); sf.h = 0;
      }
    }
    if (sf.hit && !sf.block && (sf.h <= 0 || (s.ground && sf.h < 0.15 && vn < 1.6))) {
      const wasAir = s.air;
      if (sf.h < 0) s.p = V.mad(s.p, sf.n, -sf.h);
      if (vn < 0) {
        const m = V.len(s.v);
        s.v = V.mad(s.v, sf.n, -vn);
        if (wasAir > 0.12) {
          if (V.dot(s.u, sf.n) < 0.35) return s.wreck('dach');
          if (-vn > 25) return s.wreck('hart');
          s.events.push({ k: 'land', v: -vn, air: wasAir });
        } else if (m > 8 && -vn < 0.15 * m) s.v = V.mul(s.v, m / (V.len(s.v) || 1));
      }
      s.N += (Math.max(0, -vn / dt) - s.N) * 0.2;
      if (wasAir) s.N = GRAV;
      s.ground = true; s.air = 0; s.sturz = false; s.n = sf.n; s.onRoad = sf.road; s.cur = sf.piece;
      // Räder einer Seite auf dem Curb: nur Rückmeldung (Bild, Ton), die Haftung bleibt
      s.kerb = sf.road && sf.st.kerb && Math.abs(sf.d) + 0.95 > sf.edge ? Math.sign(sf.d) : 0;
      s.kante(sf, dt);
      if (s.hub) s.hub = V.dot(s.u, sf.n) > 0.999 ? 0 : Math.min(s.hub, Math.max(0, -Math.min(...s.ecken().map(o => V.dot(o, sf.n)))));
      if (sf.tunnel && Math.abs(sf.d) > sf.w - 1.3) {
        const q = Math.sign(sf.d); s.p = V.mad(s.p, sf.r, -(sf.d - q * (sf.w - 1.3)));
        const o = V.dot(s.v, sf.r); if (o * q > 0) { s.v = V.mad(s.v, sf.r, -o * 1.2); s.v = V.mul(s.v, 0.985); if (Math.abs(o) > 3) s.events.push({ k: 'bump' }); }
      }
    } else if (s.ground) {
      s.ground = false; s.air = dt; s.kerb = 0; s.hub = 0;
      if (s.kipp) { s.sturz = true; s.om = V.mul(V.norm(V.cross(s.n, s.kippR)), 2.6); s.kipp = s.kippV = 0; } // über die Kante: weiter überrollen
    }

    const o = w.obstacle(s.p);
    if (o) {
      if (o.start) o.start.an = true; // Schutzbande oder Gestell der Startrampe angetippt: Die Rakete zündet
      if (spd > 13) return s.wreck('hindernis');
      let d = V.norm([s.p[0] - o.x, 0, s.p[2] - o.z]);
      if (o.hx) { // Wand: zur nächsten Seite hinaus
        const a = s.p[0] - o.x, b = s.p[2] - o.z, x = o.hx + 1.02, z = o.hz + 1.02, side = x - Math.abs(a) < z - Math.abs(b); d = side ? [Math.sign(a) || 1, 0, 0] : [0, 0, Math.sign(b) || 1];
        s.p = side ? [o.x + d[0] * x, s.p[1], s.p[2]] : [s.p[0], s.p[1], o.z + d[2] * z];
      } else s.p = [o.x + d[0] * (o.r + 1.02), s.p[1], o.z + d[2] * (o.r + 1.02)];
      s.v = V.mul(d, 1.5);
      s.events.push({ k: 'bump' });
    }
    const m = GRID * CELL + 90;
    if (s.p[0] < -106 || s.p[2] < -106 || s.p[0] > m || s.p[2] > m || s.p[1] < -20) return s.respawn(false);
    s.checkGates();
  }
  // Brückenkante: Hängen beide Räder einer Seite (oder Achse) über dem Rand, trägt sie nichts mehr und das Auto kippt nach außen.
  // Wer früh gegenlenkt und die Räder zurück auf die Fahrbahn bringt, fängt es ab.
  kante(sf, dt) {
    let frei = false;
    if (sf.road && !sf.tunnel && sf.n[1] > 0.6 && Math.abs(sf.d) + SPUR + ACHSE > sf.w) {
      const q = Math.sign(sf.d), r = V.cross(this.f, sf.n), leer = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => {
        const o = V.add(V.mul(this.f, a * ACHSE), V.mul(r, b * SPUR)); if ((sf.d + V.dot(o, sf.r)) * q < sf.w) return false;
        const t = this.w.surface(V.mad(V.add(this.p, o), sf.n, 0.3), sf.piece, this.tast ||= {}); return !(t.hit && t.h < 0.9);
      });
      frei = leer[0] && leer[2] || leer[1] && leer[3] || leer[0] && leer[1] || leer[2] && leer[3];
      if (frei && this.halt) { const o = V.dot(this.v, sf.r) * q; if (o > -1.5) this.v = V.mad(this.v, sf.r, -(o + 1.5) * q * Math.min(1, 14 * dt)); frei = false; } // Kindermodus: sanft zurück auf die Fahrbahn
      if (frei) { if (!this.kipp) this.events.push({ k: 'kippt' }); this.kippR = V.mul(sf.r, q); }
    }
    if (frei) { this.kippV = Math.min(3.2, this.kippV + 7.5 * dt); this.kipp = Math.min(1.1, this.kipp + this.kippV * dt); }
    else if (this.kipp) { this.kippV = 0; this.kipp = Math.max(0, this.kipp - 2.2 * dt); }
  }
  ecken() { const l = V.cross(this.u, this.f); return (this.spec.id === 'brocken' ? HUELLE_HOCH : this.spec.id === 'kapriole' ? HUELLE_LANG : HUELLE).map(([x, y, z]) => V.mad(V.mad(V.mul(l, x), this.u, y), this.f, z)); }
  // Nach einem Unfall: starrer Körper, der mit seinen Ecken aufschlägt, abprallt, rutscht und liegen bleibt
  taumeln(dt) {
    const s = this, w = s.w, hoch = s.spec.id === 'brocken' ? 0.95 : 0.5, k2 = 1.1;
    s.v[1] -= GRAV * dt; let c = V.mad(V.mad(s.p, s.u, hoch), s.v, dt);
    s.turnBody(s.om, dt);
    const sf = w.surface(c, s.cur, s.tast ||= {}), deck = sf.hit && sf.road && sf.n[1] > 0.3; let tief = 0, tn = null;
    for (const o of s.ecken()) {
      const e = V.mad(o, s.u, -hoch), q = V.add(c, e), n = deck ? sf.n : groundNormal(w.land, q[0], q[2]);
      const h = deck ? sf.h + V.dot(e, sf.n) : (q[1] - w.ground(q[0], q[2])) * n[1];
      if (h >= 0) continue;
      if (h < tief) { tief = h; tn = n; }
      const vp = V.add(s.v, V.cross(s.om, e)), vn = V.dot(vp, n); if (vn >= 0) continue;
      const stoss = (dir, soll) => { const x = V.cross(e, dir), j = soll / (1 + V.dot(x, x) / k2); s.v = V.mad(s.v, dir, j); s.om = V.mad(s.om, x, j / k2); return j; };
      const j = stoss(n, -vn * (vn < -2 ? 1.25 : 1)), tv = V.mad(vp, n, -vn), t = V.len(tv);
      if (t > 0.01) stoss(V.mul(tv, -1 / t), Math.min(t, 0.5 * j * (1 + 1 / k2)));
    }
    if (tn) { c = V.mad(c, tn, -tief); s.om = V.mul(s.om, 1 - 1.5 * dt); }
    const m = V.len(s.om); if (m > 9) s.om = V.mul(s.om, 9 / m);
    s.p = V.mad(c, s.u, -hoch);
  }
  turnBody(om, dt) {
    const a = V.len(om); if (a < 1e-6) return;
    const k = V.mul(om, 1 / a);
    this.f = V.norm(V.rot(this.f, k, a * dt)); this.u = V.rot(this.u, k, a * dt);
    this.u = V.norm(V.mad(this.u, this.f, -V.dot(this.u, this.f)));
  }
}

// Computerfahrer: folgt der Mittellinie nach Tempoprofil
export class Bot {
  constructor(car, skill = 1) { this.c = car; this.skill = skill; this.i = 0; this.stuck = 0; this.prof = car.w.speedProfile(car.spec.grip * 0.92 * skill, 15 * skill); }
  input() {
    const c = this.c, r = c.w.route, n = r.P.length;
    if (n < 3 || c.finished) return { throttle: 0, brake: c.finished ? 0.6 : 1, steer: 0 };
    if (c.events.some(e => e.k === 'respawn')) this.seek();
    for (let g = 0; g < 60; g++) {
      const j = (this.i + 1) % n;
      if (j === 0 && !r.loop) break;
      if (V.dot(V.sub(c.p, r.P[j]), r.T[j]) > 0) this.i = j; else break;
    }
    const i = this.i, ahead = m => { let j = i, s = 0; while (s < m) { const k = (j + 1) % n; if (k === 0 && !r.loop) break; s += k ? r.s[k] - r.s[j] : 0.1; j = k; } return j; };
    const v = c.speed, lead = ahead(v * 0.18), d = V.dot(V.sub(c.p, r.P[i]), r.R[i]);
    const fr = V.dot(c.f, r.R[i]);
    const T = TYPES[c.w.track.pieces[c.w.trace.legs[r.leg[i]].i].t];
    let yaw = T.guide ? 0 : r.kg[lead] * v;                       // rechtsherum positiv
    yaw += -d * 0.35 - fr * 3.2;
    const max = Math.min(v * 0.13 * c.spec.turn, c.spec.grip * Math.max(c.N, 5) * 1.1 / Math.max(v, 4));
    const tv = Math.min(this.prof[ahead(v * 0.06)], this.prof[i] + 2);
    const inp = { steer: Math.max(-1, Math.min(1, yaw / Math.max(max, 0.05))), throttle: v < tv ? Math.min(1, (tv - v) * 0.6) : 0, brake: v > tv + 0.8 ? Math.min(1, (v - tv) * 0.25) : 0 };
    this.stuck = v < 2 ? this.stuck + DT : 0;
    if (this.stuck > 3 || c.missed > 0.5 || Math.abs(d) > 40) { if (this.frei) return inp; this.stuck = 0; c.respawn(true); this.seek(); }
    return inp;
  }
  seek() {
    const c = this.c, r = c.w.route; let b = 1e9;
    r.P.forEach((p, i) => { const l = V.len(V.sub(c.p, p)) + (V.dot(r.T[i], c.f) < 0.5 ? 50 : 0); if (l < b) { b = l; this.i = i; } });
  }
}

// Kindermodus: Gas und Bremse kommen von der Automatik, gelenkt wird selbst.
// Am Fahrbahnrand und vor Stunts hilft sie beim Lenken etwas mehr mit.
export class Helper extends Bot {
  constructor(car) {
    super(car, 0.68); car.halt = true; const w = car.w, r = w.route, n = r.P.length, T = i => TYPES[w.track.pieces[w.trace.legs[r.leg[i]].i].t], need = new Array(n).fill(0);
    // Gemütliches Höchsttempo, aber immer genug Anlauf für Looping, Schraube und Sprung
    for (let pass = 0; pass < (r.loop ? 2 : 1); pass++) for (let i = n - 1; i >= 0; i--) { const j = i + 1 < n ? i + 1 : r.loop && pass ? 0 : -1; const back = j < 0 ? 0 : Math.sqrt(Math.max(0, need[j] ** 2 - 2 * 5 * Math.max(0.1, j ? r.s[j] - r.s[i] : 0.1))); need[i] = Math.max(T(i).vmin ? T(i).v : 0, back); }
    this.prof = this.prof.map((v, i) => Math.min(v, Math.max(27, need[i]))); this.need = need; this.off = 0; this.help = 0; this.grace = 0;
  }
  seek() { super.seek(); this.grace = 4; } // nach dem Zurücksetzen erst einmal sicher auf die Spur bringen
  drive(steer) {
    // Neben der Strecke auf eine Startrampe zu: freie Fahrt, bis man wieder weg ist
    const pad = !this.c.onRoad && this.c.w.decos.find(p => { const m = decoAt(p); return p.t === 'rakete' && Math.hypot(m.x - this.c.p[0], m.z - this.c.p[2]) < (this.frei ? 110 : 90) && (this.frei || (m.x - this.c.p[0]) * this.c.f[0] + (m.z - this.c.p[2]) * this.c.f[2] > 0); });
    this.frei = pad ? (this.frei || 0) + DT : 0; if (this.frei > 25) this.frei = 0;
    const c = this.c, r = c.w.route, n = r.P.length, b = this.input(); if (n < 3 || c.finished) return b;
    const i = this.i, q = V.dot(V.sub(c.p, r.P[i]), r.R[i]), d = Math.max(Math.abs(q), Math.abs(q + V.dot(V.sub(c.f, r.T[i]), r.R[i]) * c.speed * 0.5)), fr = V.dot(c.f, r.R[i]), // d: Abstand zur Mitte, auch der gleich erreichte
      T = TYPES[c.w.track.pieces[c.w.trace.legs[r.leg[i]].i].t];
    if (this.frei) { b.steer = steer; b.throttle = c.speed < 11 ? 0.6 : 0; b.brake = c.speed > 13 ? 0.4 : 0; this.off = 0; return b; }
    const stunt = T.guide || T.vmin || this.need[i] > 24 || !c.ground, edge = Math.max(0, Math.min(1, (d - 1.4) / 2.2)), out = V.dot(V.sub(c.p, r.P[i]), r.R[i]) * fr > 0 || d > 5;
    this.grace = Math.max(0, this.grace - DT); const bank = r.U[i][1] < 0.97;
    const want = !c.onRoad || this.grace > 0 ? 1 : Math.max(stunt ? 0.85 : bank ? 0.7 : 0.42, out ? edge : edge * 0.7); this.help += (want - this.help) * Math.min(1, DT * 12);
    b.steer = steer * (1 - this.help) + b.steer * this.help;
    // Neben der Strecke langsam zurück; wer hängen bleibt, wird ohne Strafe zurückgesetzt
    if (!c.onRoad && c.ground && c.speed > 14) { b.throttle = 0; b.brake = 0.35; }
    this.off = c.ground && !c.onRoad ? this.off + DT : 0; if (this.off > 2.5) { this.off = 0; c.respawn(true); this.seek(); }
    return b;
  }
}
