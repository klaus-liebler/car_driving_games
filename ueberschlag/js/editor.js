// Streckeneditor: Teile am offenen Ende anhängen oder frei ins Raster setzen.
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { CELL, GRID, LEVEL, BLK, LN, PALETTE, DIRS, TYPES, placeAt, whyNot, traceRoute, openEnds, autoClose, occupancy, encodeTrack, decodeTrack, cleanTrack, maxLevel, groundAt, blockAt, shapeLand, landWhy } from './pieces.js';
import { World } from './sim.js';

const $ = id => document.getElementById(id);

// Kleine Schrägansicht eines Teils für den Baukasten
export function thumb(e) {
  const P = TYPES[e.t].paths, lines = [], up = e.id === 'dn' ? 1 : 0;
  for (const path of P) for (const [a, b] of path.strips || [[0, 1]]) {
    const L = [], R = [];
    for (let i = 0; i <= 28; i++) {
      const m = path.f(a + (b - a) * i / 28), n = path.f(Math.min(b, a + (b - a) * i / 28 + 1e-3)), k = path.f(Math.max(a, a + (b - a) * i / 28 - 1e-3));
      let t = [0, 1, 2].map(j => n.p[j] - k.p[j]); const u = m.up, r = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], l = Math.hypot(...r) || 1;
      const pr = (p, s) => { let x = -(p[0] + r[0] / l * s), y = p[1] + r[1] / l * s, z = p[2] + r[2] / l * s; if (e.p === 1 && e.t !== 'ramp') x = -x; if (up) z = 32 - z; return [x + z * 0.32, -y * 1.15 - z * 0.62]; };
      L.push(pr(m.p, -6)); R.push(pr(m.p, 6));
    }
    lines.push([...L, ...R.reverse()]);
  }
  const all = lines.flat(), x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])), y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1])), s = Math.max(x1 - x0, (y1 - y0) * 1.3, 34) * 1.12;
  const f = p => p.map(v => v.toFixed(1)).join(',');
  return `<svg viewBox="${(x0 + x1 - s) / 2} ${(y0 + y1 - s * 0.77) / 2} ${s} ${s * 0.77}" aria-hidden="true">${lines.map(l => `<path d="M${l.map(f).join('L')}Z" fill="currentColor" fill-opacity=".85" stroke="var(--coral)" stroke-width="${s * 0.022}" stroke-linejoin="round"/>`).join('')}</svg>`;
}

// Geländewerkzeuge
const LAND = [
  { id: 'up', name: 'Anheben', d: 'M3 25h9l5-12h12l5 12h9M23 9V2m-4 4 4-4 4 4' },
  { id: 'down', name: 'Absenken', d: 'M3 13h9l5 12h12l5-12h9M23 2v9m-4-4 4 4 4-4' },
  { id: 'hill', name: 'Hügel', d: 'M3 25c9 0 13-17 20-17s11 17 20 17' },
  { id: 'flat', name: 'Alles eben', d: 'M3 20h40M10 26h26' }
];

export class Editor {
  constructor(stage, api) {
    this.st = stage; this.api = api; this.active = false; this.dir = 0; this.lvl = 0; this.tool = null; this.erase = false;
    this.ctl = new MapControls(stage.cam, stage.r.domElement); this.ctl.enabled = false; this.ctl.maxPolarAngle = 1.35; this.ctl.minDistance = 40; this.ctl.maxDistance = 900; this.ctl.enableDamping = true;
    this.g = new THREE.Group(); this.g.visible = false; stage.scene.add(this.g);
    const grid = new THREE.GridHelper(GRID * CELL, GRID, 0xffffff, 0xffffff); grid.material.transparent = true; grid.material.opacity = 0.28; grid.material.depthWrite = false; const mid = (GRID - 1) * CELL / 2; grid.position.set(mid, 0.2, mid); this.g.add(grid); this.grid = grid;
    const shape = new THREE.Shape([[-7, -9], [0, -4], [7, -9], [0, 9]].map(p => new THREE.Vector2(...p)));
    this.arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a3c, side: THREE.DoubleSide, depthTest: false, transparent: true })); this.arrow.renderOrder = 9; this.g.add(this.arrow);
    this.goal = new THREE.Mesh(new THREE.RingGeometry(8, 11, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23c, side: THREE.DoubleSide, depthTest: false, transparent: true })); this.goal.renderOrder = 9; this.g.add(this.goal);
    this.mark = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x35ffd8, depthTest: false, transparent: true })); this.mark.renderOrder = 9; this.mark.visible = false; this.g.add(this.mark);
    this.ghost = null; this.ray = new THREE.Raycaster();
    const groups = [...new Set(PALETTE.map(p => p.g)), 'Gelände'], land = groups.length - 1;
    $('palette').innerHTML = `<div id="pTabs" role="tablist">${groups.map((g, i) => `<button role="tab" data-g="${i}">${g}</button>`).join('')}</div>` + groups.map((g, i) => `<div class="pg" data-p="${i}"><div>${PALETTE.filter(p => p.g === g).map(p => `<button data-id="${p.id}" title="${p.name}">${thumb(p)}<span>${p.name}</span></button>`).join('')}${i === land ? LAND.map(p => `<button data-land="${p.id}"><svg viewBox="0 0 46 30" aria-hidden="true"><path d="${p.d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${p.name}</span></button>`).join('') : ''}</div></div>`).join('');
    $('palette').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.g) this.tab(b.dataset.g); else if (b.dataset.land) this.pickLand(b.dataset.land); else this.pick(b.dataset.id); }); this.tab(0);
    const on = (id, f) => $(id).addEventListener('click', () => { f(); $(id).blur(); });
    on('eUndo', () => this.undo()); on('eRedo', () => this.redo()); on('eAuto', () => this.auto()); on('eBack', () => this.pop());
    on('eErase', () => { this.erase = !this.erase; this.select(null); }); on('eRot', () => this.rotate()); on('eUp', () => this.level(1)); on('eDown', () => this.level(-1));
    on('eTest', () => this.api.test(this.export())); on('eSave', () => this.save()); on('eExit', () => this.api.exit()); on('eShare', () => this.share()); on('eNew', () => { this.push(); this.tr.pieces = [{ t: 'start', x: 14, z: 8, r: 0, l: 0 }]; delete this.tr.land; this.id = null; this.rebuild(); this.focus(); this.say('Neue Strecke. Rückgängig holt die alte zurück.'); });
    $('eName').addEventListener('input', () => { this.tr.name = $('eName').value; this.draft(); });
    $('eTheme').addEventListener('change', () => { this.tr.theme = $('eTheme').value; this.st.setTheme(this.tr.theme); this.rebuild(); });
    $('eLaps').addEventListener('change', () => { this.tr.laps = +$('eLaps').value; this.draft(); });
    const el = stage.r.domElement; let down = null;
    el.addEventListener('pointerdown', e => { if (this.active) down = { x: e.clientX, y: e.clientY, b: e.button, n: (down?.n || 0) * 0 }; });
    el.addEventListener('pointermove', e => { if (this.active && e.pointerType !== 'touch') { this.mouse = [e.clientX, e.clientY]; this.hover(); } });
    el.addEventListener('pointerup', e => { if (!this.active || !down) return; const m = Math.hypot(e.clientX - down.x, e.clientY - down.y); const b = down.b; down = null; if (m > 6) return; this.mouse = [e.clientX, e.clientY]; if (b === 2 || this.erase) this.del(); else this.click(); });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  tab(i) { document.querySelectorAll('#pTabs button').forEach(b => { const on = b.dataset.g === String(i); b.setAttribute('aria-selected', on); }); document.querySelectorAll('#palette .pg').forEach(p => p.hidden = p.dataset.p !== String(i)); }
  // Teile, die am offenen Ende gerade nicht passen, treten zurück
  fits() { const e = this.trc.end, land = this.tr.land, ok = []; for (const b of document.querySelectorAll('#palette [data-id]')) { const q = PALETTE.find(p => p.id === b.dataset.id), why = e && whyNot(this.tr.pieces, placeAt(q.t, q.p, e), land); if (!why) ok.push(q.name); b.classList.toggle('no', !!why); b.title = why ? `${q.name}: ${why}` : q.name; }
    const b = e && blockAt(land, e.x, e.z); return b && !b.flat && e.l <= b.hi ? ok : null; }
  open(track) {
    const c = cleanTrack(track); this.id = track.own ? track.id : null;
    this.tr = c; if (!c.pieces.length) c.pieces = [{ t: 'start', x: 14, z: 8, r: 0, l: 0 }];
    this.un = []; this.re = []; this.resume(true);
  }
  resume(focus) {
    this.near ??= this.st.cam.near; this.st.cam.near = 5; // genauere Tiefe für die Lagen über dem Boden
    this.active = true; this.g.visible = true; this.ctl.enabled = true; this.select(null); this.erase = false;
    $('eName').value = this.tr.name; $('eTheme').value = this.tr.theme; $('eLaps').value = this.tr.laps;
    this.st.setTheme(this.tr.theme); this.rebuild(); this.focus(focus);
  }
  close() { if (this.near) { this.st.cam.near = this.near; this.st.cam.updateProjectionMatrix(); } this.active = false; this.g.visible = false; this.ctl.enabled = false; this.setGhost(null); }
  focus() {
    const ps = this.tr.pieces, x0 = Math.min(...ps.map(p => p.x)), x1 = Math.max(...ps.map(p => p.x)), z0 = Math.min(...ps.map(p => p.z)), z1 = Math.max(...ps.map(p => p.z));
    const t = new THREE.Vector3((x0 + x1) / 2 * CELL, 0, (z0 + z1) / 2 * CELL), d = Math.max(150, Math.max(x1 - x0, z1 - z0) * CELL * 1.05 + 110);
    this.ctl.target.copy(t); this.st.cam.up.set(0, 1, 0); this.st.cam.position.set(t.x, d * 0.95, t.z - d * 0.62); this.st.cam.fov = 50; this.st.cam.updateProjectionMatrix(); this.ctl.update();
  }
  export() { return { ...this.tr, pieces: this.tr.pieces.map(p => ({ ...p })), id: this.id || 'entwurf', own: true }; }
  snap() { return JSON.stringify([this.tr.pieces, this.tr.land || 0]); }
  unsnap(s) { const [p, g] = JSON.parse(s); this.tr.pieces = p; if (g) this.tr.land = g; else delete this.tr.land; }
  push() { this.un.push(this.snap()); if (this.un.length > 200) this.un.shift(); this.re = []; }
  undo() { if (!this.un.length) return; this.re.push(this.snap()); this.unsnap(this.un.pop()); this.rebuild(); }
  redo() { if (!this.re.length) return; this.un.push(this.snap()); this.unsnap(this.re.pop()); this.rebuild(); }
  draft() { this.api.draft(this.export()); }
  rebuild() {
    this.world = new World(this.tr); this.st.buildTrack(this.world, true); this.trc = this.world.trace; this.draft(); this.drape();
    const t = this.trc, n = this.tr.pieces.length, len = Math.round(this.world.route.total).toLocaleString('de-DE');
    const put = (m, e) => { m.visible = !!e; if (e) { m.position.set(e.x * CELL, Math.max(e.l * LEVEL, groundAt(this.tr.land, e.x * CELL, e.z * CELL)) + 0.8, e.z * CELL); m.rotation.y = e.d * Math.PI / 2; } };
    put(this.arrow, t.status === 'open' ? t.end : null); put(this.goal, t.status === 'open' && n > 3 ? { x: t.goal.x, z: t.goal.z, l: t.goal.l, d: 0 } : null);
    if (t.goal && n > 3 && this.goal.visible) { const s = this.tr.pieces.find(p => p.t === 'start'); this.goal.position.set(s.x * CELL, s.l * LEVEL + 0.8, s.z * CELL); }
    if (t.end) { this.dir = t.end.d; this.lvl = t.end.l; }
    $('eState').textContent = t.status === 'closed' ? `Rundkurs geschlossen. ${len} m, ${n} Teile.` : t.status === 'finish' ? `Strecke mit Ziel. ${len} m, ${n} Teile.` : t.status === 'nostart' ? 'Es fehlt ein Start. „Neu“ setzt einen.' : `Noch offen beim Pfeil. ${len} m, ${n} Teile.`;
    $('eState').className = t.status === 'closed' || t.status === 'finish' ? 'ok' : '';
    $('eAuto').disabled = t.status !== 'open'; $('eUndo').disabled = !this.un.length; $('eRedo').disabled = !this.re.length; $('eLvl').textContent = 'Etage ' + this.lvl; const fit = this.fits(); if (fit) $('eState').textContent += fit.length ? ` Am Hang passt hier: ${fit.join(', ')}.` : ' Hier am Hang passt kein Teil. Letztes Teil wegnehmen oder das Gelände ändern.'; this.hover();
  }
  say(t) { this.api.toast(t); }
  // Raster liegt auf dem Gelände auf
  drape() {
    const land = this.tr.land || ''; if (land === this.draped) return; this.draped = land; this.grid.visible = !land;
    if (this.net) { this.st.clear(this.net); this.g.remove(this.net); this.net = null; } if (!land) return;
    const a = [], y = (x, z) => groundAt(land, x, z) + 0.25, n = GRID * CELL, s = 4;
    for (let k = 0; k <= GRID; k++) for (let i = 0; i < n; i += s) { const c = k * CELL - 16, p = i - 16, q = p + s; a.push(c, y(c, p), p, c, y(c, q), q, p, y(p, c), c, q, y(q, c), c); }
    this.net = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(a, 3)), this.grid.material); const lines = this.net; this.net = new THREE.Group(); this.net.add(lines, this.zones(land)); this.g.add(this.net);
  }
  // Farbige Lage über dem Gelände: Hochebenen hell, Auffahrten türkis mit Pfeil hangauf, Hangecken rot
  zones(land) {
    const pos = [], col = [], idx = [], g = new THREE.BufferGeometry(), Y = (x, z) => groundAt(land, x, z) + 0.06;
    const patch = (x0, z0, w, n, f, c) => { const o = pos.length / 3; for (let v = 0; v <= n; v++) for (let u = 0; u <= n; u++) { const [x, z] = f(u / n, v / n); pos.push(x0 + x * w, Y(x0 + x * w, z0 + z * w), z0 + z * w); col.push(...c); if (u < n && v < n) { const a = o + v * (n + 1) + u; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } } };
    for (let j = 0; j < LN - 1; j++) for (let i = 0; i < LN - 1; i++) {
      const b = blockAt(land, i * 2, j * 2), x = i * BLK - 16, z = j * BLK - 16; if (!b.hi) continue;
      patch(x, z, BLK, b.flat ? 8 : 20, (u, v) => [u, v], b.flat ? [1, 0.93, 0.7, 0.14 + b.lo * 0.09] : b.d < 0 ? [0.9, 0.16, 0.12, 0.42] : [0.1, 0.85, 0.75, 0.4]);
      if (b.d >= 0) for (const q of [0.25, 0.75]) { // ein Pfeil je Spur
        const t = b.d, turn = (a, c) => t === 0 ? [a, c] : t === 1 ? [c, a] : t === 2 ? [a, 1 - c] : [1 - c, a];
        for (const s of [-1, 1]) patch(x, z, BLK, 6, (u, v) => turn(q + s * u * 0.13, 0.62 - u * 0.2 + (v - 0.5) * 0.09), [1, 1, 1, 0.8]);
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
    const m = new THREE.Mesh(g, this.zm ||= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); return m;
  }
  // Gelände formen: Werkzeug wählen, dann Felder antippen
  pickLand(id) {
    if (id !== 'flat') { this.erase = false; this.select(null); this.shape = id; this.marks(); this.back(); this.hover(); return; }
    if (!this.tr.land) return this.say('Das Gelände ist schon eben.'); this.setLand(undefined);
  }
  back() { const c = this.st.cam.position, t = this.ctl.target, d = c.distanceTo(t), min = innerWidth < innerHeight ? 620 : 400; if (d < min) { c.sub(t).multiplyScalar(min / d).add(t); this.ctl.update(); } } // Überblick zum Formen
  marks() { document.querySelectorAll('#palette [data-land]').forEach(b => b.classList.toggle('on', b.dataset.land === this.shape)); }
  spot() {
    const h = this.hit(); if (!h) return null; const u = (h.x + CELL / 2) / BLK, v = (h.z + CELL / 2) / BLK, r = this.shape === 'hill' ? Math.round : Math.floor;
    const i = r(u), j = r(v); return i < 0 || j < 0 || i > LN - 2 || j > LN - 2 ? null : { i, j };
  }
  setLand(land) {
    const ps = this.tr.pieces; let next = ps;
    if (ps.length === 1 && ps[0].t === 'start') { const b = blockAt(land, ps[0].x, ps[0].z); if (b.flat) next = [{ ...ps[0], l: b.lo }]; } // der Start allein wandert mit
    if (next.some(p => landWhy(p, occupancy(p), land) || p.l > maxLevel(land))) return this.say('Hier steht schon Strecke. Erst die Teile abreißen, dann das Gelände ändern.');
    this.push(); this.tr.pieces = next; if (land) this.tr.land = land; else delete this.tr.land; this.api.click(); this.rebuild();
  }
  mold() {
    const s = this.spot(); if (!s) return; const land = shapeLand(this.tr.land, this.shape, s.i, s.j);
    if (land === null) return this.say(this.shape === 'down' ? 'Tiefer geht es hier nicht.' : 'Hier geht es nicht höher. Drei Etagen sind das Höchste, und am Rand bleibt es flach.');
    this.setLand(land);
  }
  outline() {
    const s = this.shape && this.mouse && this.spot(); this.mark.visible = !!s; if (!s) return;
    const o = this.shape === 'hill' ? 0.5 : 0, x0 = (s.i - o) * BLK - 16, z0 = (s.j - o) * BLK - 16, a = [], y = (x, z) => groundAt(this.tr.land, x, z) + 0.4;
    for (let k = 0; k < 16; k++) for (const [ax, az, dx, dz] of [[0, 0, 1, 0], [0, 1, 1, 0], [0, 0, 0, 1], [1, 0, 0, 1]]) for (const t of [k / 16, (k + 1) / 16]) { const x = x0 + (ax + dx * t) * BLK, z = z0 + (az + dz * t) * BLK; a.push(x, y(x, z), z); }
    this.mark.geometry.dispose(); this.mark.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
  }
  select(id) { this.tool = id; this.shape = null; this.marks(); this.mark.visible = false; if (id) this.erase = false; $('eErase').classList.toggle('on', this.erase); document.querySelectorAll('#palette [data-id]').forEach(b => b.classList.toggle('on', b.dataset.id === id)); if (!id) this.setGhost(null); }
  // Klick im Baukasten hängt das Teil sofort ans offene Ende
  pick(id) {
    this.select(id); const e = PALETTE.find(p => p.id === id), end = this.trc.end;
    if (this.trc.status === 'nostart') return this.say('Zuerst „Neu“ wählen, damit es einen Start gibt.');
    if (!end) return this.say('Kein offenes Ende. Klick ins Raster, um das Teil frei zu setzen.');
    const pc = placeAt(e.t, e.p, end), why = whyNot(this.tr.pieces, pc, this.tr.land);
    if (why) return this.say(why);
    this.push(); this.tr.pieces.push(pc); this.api.click(); this.rebuild(); this.follow();
  }
  follow() { // Kamera wandert mit, wenn das Ende aus dem Bild läuft
    const e = this.trc.end; if (!e) return; const v = new THREE.Vector3(e.x * CELL, 0, e.z * CELL), q = v.clone().project(this.st.cam);
    if (Math.abs(q.x) > 0.55 || q.y > 0.6 || q.y < -0.25) { const d = v.sub(this.ctl.target).multiplyScalar(0.6); this.ctl.target.add(d); this.st.cam.position.add(d); }
  }
  pop() {
    const t = this.trc; if (t.legs.length < 2) return; this.push();
    this.tr.pieces.splice(t.legs[t.legs.length - 1].i, 1); this.rebuild();
  }
  auto() {
    const add = autoClose(this.tr.pieces, this.tr.land); if (!add) return this.say('Von hier findet sich kein freier Weg zum Start.');
    this.push(); this.tr.pieces.push(...add); this.api.click(); this.rebuild(); this.say(`${add.length} Teile ergänzt, Rundkurs geschlossen.`);
  }
  rotate() { this.dir = (this.dir + 1) % 4; this.manual = true; this.hover(); }
  level(d) { this.lvl = Math.max(0, Math.min(maxLevel(this.tr.land), this.lvl + d)); $('eLvl').textContent = 'Etage ' + this.lvl; this.hover(); }
  // Punkt auf dem Gelände unter dem Zeiger
  hit() {
    if (!this.mouse) return null; const el = this.st.r.domElement;
    this.ray.setFromCamera(new THREE.Vector2(this.mouse[0] / el.clientWidth * 2 - 1, 1 - this.mouse[1] / el.clientHeight * 2), this.st.cam);
    const o = this.ray.ray.origin, d = this.ray.ray.direction; if (d.y > -0.01) return null;
    const end = -o.y / d.y; let t = Math.max(0, (24 - o.y) / d.y);
    for (; t < end; t += 1.5) if (o.y + d.y * t <= groundAt(this.tr.land, o.x + d.x * t, o.z + d.z * t)) break;
    t = Math.min(t, end); return { x: o.x + d.x * t, z: o.z + d.z * t };
  }
  cell(y) {
    if (!this.mouse) return null; const el = this.st.r.domElement;
    this.ray.setFromCamera(new THREE.Vector2(this.mouse[0] / el.clientWidth * 2 - 1, 1 - this.mouse[1] / el.clientHeight * 2), this.st.cam);
    const o = this.ray.ray.origin, d = this.ray.ray.direction, t = (y - o.y) / d.y; if (t < 0) return null;
    return { x: Math.round((o.x + d.x * t) / CELL), z: Math.round((o.z + d.z * t) / CELL) };
  }
  target() {
    const h = this.tr.land && this.hit(), hx = h && Math.round(h.x / CELL), hz = h && Math.round(h.z / CELL), hb = h && blockAt(this.tr.land, hx, hz);
    if (hb && hb.lo > this.lvl) { const e = !this.manual && openEnds(this.tr.pieces).find(q => q.x === hx && q.z === hz && q.l === hb.lo); return e || { x: hx, z: hz, d: this.dir, l: hb.lo }; }
    const c = this.cell(this.lvl * LEVEL); if (!c) return null;
    const e = !this.manual && openEnds(this.tr.pieces).find(q => q.x === c.x && q.z === c.z && Math.abs(q.l - this.lvl) < 1);
    return e || { ...c, d: this.dir, l: this.lvl };
  }
  hover() {
    if (this.active && this.shape) { this.setGhost(null); return this.outline(); }
    if (!this.active || !this.tool || !this.mouse) return this.setGhost(null);
    const t = this.target(), e = PALETTE.find(p => p.id === this.tool); if (!t) return this.setGhost(null);
    const pc = placeAt(e.t, e.p, t); this.setGhost(pc, !whyNot(this.tr.pieces, pc, this.tr.land));
  }
  setGhost(pc, ok) {
    const k = pc ? JSON.stringify(pc) + ok : ''; if (k === this.gk) return; this.gk = k;
    if (this.ghost) { this.st.clear(this.ghost); this.g.remove(this.ghost); this.ghost = null; }
    if (pc) { this.ghost = this.st.ghostPiece(pc, ok); this.g.add(this.ghost); }
  }
  click() {
    if (this.shape) return this.mold();
    if (!this.tool) return; const t = this.target(); if (!t) return;
    const e = PALETTE.find(p => p.id === this.tool), pc = placeAt(e.t, e.p, t), why = whyNot(this.tr.pieces, pc, this.tr.land);
    if (why) return this.say(why);
    this.push(); this.tr.pieces.push(pc); this.manual = false; this.api.click(); this.rebuild();
  }
  del() {
    let hit = -1; for (let l = maxLevel(this.tr.land) + 1; l >= 0 && hit < 0; l--) { const c = this.cell(l * LEVEL * 0.9); if (c) hit = this.tr.pieces.findIndex(p => occupancy(p).some(o => o.x === c.x && o.z === c.z && o.hi >= l * LEVEL * 0.9 - 4 && o.lo <= l * LEVEL * 0.9 + 4)); }
    if (hit < 0) return; if (this.tr.pieces[hit].t === 'start') return this.say('Der Start bleibt stehen.');
    this.push(); this.tr.pieces.splice(hit, 1); this.rebuild();
  }
  save() {
    this.tr.name = $('eName').value.trim() || 'Ohne Namen'; $('eName').value = this.tr.name;
    this.id = this.api.save(this.export()); this.draft();
  }
  share() {
    $('shareBox').hidden = false; $('shareTxt').value = encodeTrack(this.tr); $('shareMsg').textContent = ''; $('shareTxt').select();
  }
  importCode(txt) {
    const t = decodeTrack(txt); if (!t.pieces.length) throw new Error('Der Code enthält keine Teile.');
    this.push(); this.id = null; this.tr = t; this.resume();
  }
  key(e) {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); return e.shiftKey ? this.redo() : this.undo(); }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); return this.redo(); }
    if (e.ctrlKey || e.metaKey) return;
    if (k === 'r') this.rotate(); else if (k === 'pageup' || k === '+') this.level(1); else if (k === 'pagedown' || k === '-') this.level(-1);
    else if (k === 'backspace') { e.preventDefault(); this.pop(); } else if (k === 'escape') { this.erase = false; this.select(null); } else if (k === 't') this.api.test(this.export());
  }
  frame() { this.ctl.update(); this.arrow.material.opacity = 0.65 + 0.35 * Math.sin(performance.now() / 180); }
}
