// Streckeneditor: Teile und Gelände anklicken, dann drehen, löschen, heben, senken. Neue Teile kommen aus dem Baukasten.
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { CELL, GRID, LEVEL, BLK, LN, PALETTE, TYPES, placeAt, piecePorts, turned, variants, decoAt, samplePiece, whyNot, traceRoute, openEnds, autoClose, occupancy, encodeTrack, decodeTrack, cleanTrack, maxLevel, groundAt, blockAt, shapeLand, landWhy } from './pieces.js';
import { World } from './sim.js';

const $ = id => document.getElementById(id);

// Sinnbilder der Kulissen
const BILD = {
  tribuene: 'M3 26h40M7 26V20h8v-5h8v-5h8V5h8v21M5 4l38-2', wald: 'M12 27v-5M5 22 12 5l7 17ZM33 27v-7M25 20 33 2l8 18ZM23 28v-4', rakete: 'M23 2c4 4 5 9 5 14v6H18v-6c0-5 1-10 5-14ZM18 17l-5 7h5M28 17l5 7h-5M21 26v3M25 26v3M7 28V6M3 28h9', haus: 'M6 14 23 3l17 11M10 12v16h26V12M20 28v-8h6v8M14 17h3M29 17h3',
  hochhaus: 'M13 28V3h20v25M18 8h3M25 8h3M18 13h3M25 13h3M18 18h3M25 18h3M21 28v-5h4v5', halle: 'M3 28V13Q23 2 43 13v15ZM9 28V18h8v10M20 28V18h8v10M31 28V18h7v10', ladepark: 'M4 10 42 5v4L4 14ZM10 13v15M34 10v18M22 16l-4 6h6l-4 6', riesenrad: 'M23 2a11 11 0 1 1 0 22 11 11 0 0 1 0-22ZM23 13 14 28M23 13l9 15M23 2v22M12 13h22M15 5l16 16M31 5 15 21', wasserturm: 'M14 5 23 1l9 4v9l-5 3h-8l-5-3ZM18 17l-4 12M28 17l4 12M16 23h14', flutlicht: 'M12 3h22v9H12ZM17 3v9M23 3v9M29 3v9M23 12v17M18 29h10', windrad: 'M23 11v18M23 11 21 0M23 11l10 6M23 11l-10 6'
};
// Kleine Schrägansicht eines Teils für den Baukasten
export function thumb(e) {
  if (TYPES[e.t].deco) return `<svg viewBox="-2 -1 50 32" aria-hidden="true"><path d="${BILD[e.t]}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const P = TYPES[e.t].paths, lines = [], up = e.id === 'dn' || e.t[0] === 'c' && e.t[1] === 'u' && e.p ? 1 : 0;
  for (const path of P) for (const [a, b] of path.strips || [[0, 1]]) {
    const L = [], R = [];
    for (let i = 0; i <= 28; i++) {
      const m = path.f(a + (b - a) * i / 28), n = path.f(Math.min(b, a + (b - a) * i / 28 + 1e-3)), k = path.f(Math.max(a, a + (b - a) * i / 28 - 1e-3));
      let t = [0, 1, 2].map(j => n.p[j] - k.p[j]); const u = m.up, r = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]], l = Math.hypot(...r) || 1;
      const pr = (p, s) => { let x = -(p[0] + r[0] / l * s), y = p[1] + r[1] / l * s, z = p[2] + r[2] / l * s; if (e.p === 1 && e.t !== 'ramp' && !up) x = -x; if (up) z = 32 - z; return [x + z * 0.32, -y * 1.15 - z * 0.62]; };
      L.push(pr(m.p, -6)); R.push(pr(m.p, 6));
    }
    lines.push([...L, ...R.reverse()]);
  }
  const all = lines.flat(), x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])), y0 = Math.min(...all.map(p => p[1])), y1 = Math.max(...all.map(p => p[1])), s = Math.max(x1 - x0, (y1 - y0) * 1.3, 34) * 1.12;
  const f = p => p.map(v => v.toFixed(1)).join(',');
  return `<svg viewBox="${(x0 + x1 - s) / 2} ${(y0 + y1 - s * 0.77) / 2} ${s} ${s * 0.77}" aria-hidden="true">${lines.map(l => `<path d="M${l.map(f).join('L')}Z" fill="currentColor" fill-opacity=".85" stroke="var(--coral)" stroke-width="${s * 0.022}" stroke-linejoin="round"/>`).join('')}</svg>`;
}

// Geländeform für das markierte Feld
const LAND = [
  { id: 'up', name: 'Höher', d: 'M3 25h9l5-12h12l5 12h9M23 9V2m-4 4 4-4 4 4' },
  { id: 'down', name: 'Tiefer', d: 'M3 13h9l5 12h12l5-12h9M23 2v9m-4-4 4 4 4-4' },
  { id: 'hill', name: 'Hügel', d: 'M3 25c9 0 13-17 20-17s11 17 20 17' },
  { id: 'flat', name: 'Alles eben', d: 'M3 20h40M10 26h26' }
];

export class Editor {
  constructor(stage, api) {
    this.st = stage; this.api = api; this.active = false; this.dir = 0; this.lvl = 0; this.tool = null; this.sel = null; // sel: { i } = Teil, { a, b } = Geländefelder von Ecke a bis b
    this.ctl = new MapControls(stage.cam, stage.r.domElement); this.ctl.enabled = false; this.ctl.maxPolarAngle = 1.35; this.ctl.minDistance = 40; this.ctl.maxDistance = 900; this.ctl.enableDamping = true;
    this.g = new THREE.Group(); this.g.visible = false; stage.scene.add(this.g);
    const grid = new THREE.GridHelper(GRID * CELL, GRID, 0xffffff, 0xffffff); grid.material.transparent = true; grid.material.opacity = 0.28; grid.material.depthWrite = false; const mid = (GRID - 1) * CELL / 2; grid.position.set(mid, 0.2, mid); this.g.add(grid); this.grid = grid;
    const shape = new THREE.Shape([[-7, -9], [0, -4], [7, -9], [0, 9]].map(p => new THREE.Vector2(...p)));
    this.arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a3c, side: THREE.DoubleSide, depthTest: false, transparent: true })); this.arrow.renderOrder = 9; this.g.add(this.arrow);
    this.goal = new THREE.Mesh(new THREE.RingGeometry(8, 11, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd23c, side: THREE.DoubleSide, depthTest: false, transparent: true })); this.goal.renderOrder = 9; this.g.add(this.goal);
    this.mark = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.75 }));
    this.selG = new THREE.Group(); this.g.add(this.selG); this.mark.renderOrder = 9; this.mark.visible = false; this.g.add(this.mark);
    this.ghost = null; this.ray = new THREE.Raycaster();
    const groups = [...new Set(PALETTE.map(p => p.g)), 'Gelände'], land = groups.length - 1;
    $('palette').innerHTML = `<div id="pTabs" role="tablist">${groups.map((g, i) => `<button role="tab" data-g="${i}">${g}</button>`).join('')}</div>` + groups.map((g, i) => `<div class="pg" data-p="${i}"><div>${PALETTE.filter(p => p.g === g).map(p => `<button data-id="${p.id}" title="${p.name}">${thumb(p)}<span>${p.name}</span></button>`).join('')}${i === land ? LAND.map(p => `<button data-land="${p.id}"><svg viewBox="0 0 46 30" aria-hidden="true"><path d="${p.d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${p.name}</span></button>`).join('') : ''}</div></div>`).join('');
    $('palette').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.g) this.tab(b.dataset.g); else if (b.dataset.land) this.mold(b.dataset.land); else if (!this.drop) this.pick(b.dataset.id); }); this.tab(0);
    const on = (id, f) => $(id).addEventListener('click', () => { f(); $(id).blur(); });
    on('eUndo', () => this.undo()); on('eRedo', () => this.redo()); on('eAuto', () => this.auto());
    on('eRot', () => this.rotate()); on('eUp', () => this.lift(1)); on('eDown', () => this.lift(-1)); on('eDel', () => this.remove()); on('eOff', () => this.escape());
    on('eTest', () => this.api.test(this.export())); on('eSave', () => this.save()); on('eExit', () => this.api.exit()); on('eShare', () => this.share()); on('eNew', () => { this.push(); this.tr.pieces = [{ t: 'start', x: 14, z: 8, r: 0, l: 0 }]; delete this.tr.land; this.id = null; this.select(null); this.rebuild(); this.focus(); this.say('Neue Strecke. Rückgängig holt die alte zurück.'); });
    $('eName').addEventListener('input', () => { this.tr.name = $('eName').value; this.draft(); });
    $('eTheme').addEventListener('change', () => { this.tr.theme = $('eTheme').value; this.st.setTheme(this.tr.theme); this.rebuild(); });
    $('eLaps').addEventListener('change', () => { this.tr.laps = +$('eLaps').value; this.draft(); });
    const el = stage.r.domElement; let down = null;
    // Maus und Finger auf dem Feld: kurzer Klick markiert oder setzt, Ziehen am markierten Teil verschiebt es, sonst bewegt sich die Karte
    el.addEventListener('pointerdown', e => {
      if (!this.active) return; if (down) { down = null; this.endDrag(false); return; } // zweiter Finger: nur Karte
      down = { x: e.clientX, y: e.clientY, b: e.button }; this.mouse = [e.clientX, e.clientY];
      if (e.button === 0 && this.sel?.i !== undefined && !this.tool && this.under()?.i === this.sel.i) { down.drag = true; this.ctl.enabled = false; }
    }, true);
    el.addEventListener('pointermove', e => {
      if (!this.active) return; if (e.pointerType !== 'touch' || down?.drag) this.mouse = [e.clientX, e.clientY];
      if (down?.drag) { if (this.drag || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) this.dragTo(down); } else if (!down && e.pointerType !== 'touch') this.hover();
    });
    const up = e => {
      if (!this.active || !down) return; const d = down; down = null; this.ctl.enabled = true; if (this.drag) return this.endDrag(e.type === 'pointerup');
      if (e.type !== 'pointerup' || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return; this.mouse = [e.clientX, e.clientY]; if (d.b === 0) this.click(e.shiftKey);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
    // Teil aus dem Baukasten aufs Feld ziehen
    $('palette').addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-id]'); this.drop = false; if (!b || !this.active) return; const x = e.clientX, y = e.clientY;
      const move = q => { if (!this.drop && y - q.clientY > 30 && y - q.clientY > Math.abs(q.clientX - x)) { this.drop = true; this.arm(b.dataset.id); } if (this.drop) { this.mouse = [q.clientX, q.clientY]; this.hover(); } };
      const end = q => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (!this.drop) return; setTimeout(() => this.drop = false); if (q.type === 'pointerup' && q.clientY < $('palette').getBoundingClientRect().top) this.place(); else this.escape(); };
      addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    });
  }
  tab(i) { document.querySelectorAll('#pTabs button').forEach(b => { const on = b.dataset.g === String(i); b.setAttribute('aria-selected', on); }); document.querySelectorAll('#palette .pg').forEach(p => p.hidden = p.dataset.p !== String(i)); }
  // Teile, die am offenen Ende gerade nicht passen, treten zurück
  fits() { const e = this.trc.end, land = this.tr.land, ok = []; for (const b of document.querySelectorAll('#palette [data-id]')) { const q = PALETTE.find(p => p.id === b.dataset.id); if (TYPES[q.t].deco) continue; const why = e && whyNot(this.tr.pieces, placeAt(q.t, q.p, e), land); if (!why) ok.push(q.name); b.classList.toggle('no', !!why); b.title = why ? `${q.name}: ${why}` : q.name; }
    const b = e && blockAt(land, e.x, e.z); return b && !b.flat && e.l <= b.hi ? ok : null; }
  open(track) {
    const c = cleanTrack(track); this.id = track.own ? track.id : null;
    this.tr = c; if (!c.pieces.length) c.pieces = [{ t: 'start', x: 14, z: 8, r: 0, l: 0 }];
    this.un = []; this.re = []; this.resume(true);
  }
  resume(focus) {
    this.near ??= this.st.cam.near; this.st.cam.near = 5; // genauere Tiefe für die Lagen über dem Boden
    this.active = true; this.g.visible = true; this.ctl.enabled = true; this.select(null);
    $('eName').value = this.tr.name; $('eTheme').value = this.tr.theme; $('eLaps').value = this.tr.laps;
    this.st.setTheme(this.tr.theme); this.rebuild(); this.focus(focus);
  }
  close() { if (this.near) { this.st.cam.near = this.near; this.st.cam.updateProjectionMatrix(); } this.active = false; this.g.visible = false; this.ctl.enabled = false; this.setGhost(null); }
  focus() {
    const ps = this.tr.pieces, x0 = Math.min(...ps.map(p => p.x)), x1 = Math.max(...ps.map(p => p.x)), z0 = Math.min(...ps.map(p => p.z)), z1 = Math.max(...ps.map(p => p.z));
    const t = new THREE.Vector3((x0 + x1) / 2 * CELL, 0, (z0 + z1) / 2 * CELL), d = Math.max(innerWidth < innerHeight ? 420 : 300, Math.max(x1 - x0, z1 - z0) * CELL * 1.05 + 110);
    this.ctl.target.copy(t); this.st.cam.up.set(0, 1, 0); this.st.cam.position.set(t.x, d * 0.95, t.z - d * 0.62); this.st.cam.fov = 50; this.st.cam.updateProjectionMatrix(); this.ctl.update();
  }
  export() { return { ...this.tr, pieces: this.tr.pieces.map(p => ({ ...p })), id: this.id || 'entwurf', own: true }; }
  snap() { return JSON.stringify([this.tr.pieces, this.tr.land || 0]); }
  unsnap(s) { const [p, g] = JSON.parse(s); this.tr.pieces = p; if (g) this.tr.land = g; else delete this.tr.land; }
  push() { this.un.push(this.snap()); if (this.un.length > 200) this.un.shift(); this.re = []; }
  undo() { if (!this.un.length) return; this.re.push(this.snap()); this.unsnap(this.un.pop()); this.sel = null; this.rebuild(); }
  redo() { if (!this.re.length) return; this.un.push(this.snap()); this.unsnap(this.re.pop()); this.sel = null; this.rebuild(); }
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
    $('eAuto').disabled = t.status !== 'open'; $('eUndo').disabled = !this.un.length; $('eRedo').disabled = !this.re.length; const fit = this.fits(); if (fit) $('eState').textContent += fit.length ? ` Am Hang passt hier: ${fit.join(', ')}.` : ' Hier am Hang passt kein Teil. Letztes Teil löschen oder das Gelände ändern.'; this.show(); this.hover();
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
  // Geländefelder zu 2x2 Zellen heben, senken oder eine Ecke zum Hügel ziehen
  mold(how) {
    if (how === 'flat') return this.tr.land ? this.setLand(undefined) : this.say('Das Gelände ist schon eben.');
    if (!this.sel?.a) return this.say('Erst ein Feld im Gelände anklicken, mit Umschalt mehrere.');
    const before = this.tr.land, key = JSON.stringify([this.sel.a.i, this.sel.a.j, this.sel.b.i, this.sel.b.j]), H0 = this.hist?.key === key && this.hist.now === (before || '') ? this.hist.l : []; // hoch und runter am selben Feld heben sich genau auf
    if (H0.length && H0[H0.length - 1].how !== how && how !== 'hill') { const q = H0.pop(); if (this.setLand(q.land)) this.hist = { key, l: H0, now: this.tr.land || '' }; return; }
    const { a, b } = this.sel, i0 = Math.min(a.i, b.i), i1 = Math.max(a.i, b.i), j0 = Math.min(a.j, b.j), j1 = Math.max(a.j, b.j); let land = this.tr.land, any = false;
    if (how === 'hill') { const n = shapeLand(land, how, a.i + Math.round(a.u), a.j + Math.round(a.v)); if (n !== null) { land = n; any = true; } }
    else { // alle markierten Felder auf dieselbe Höhe bringen
      const B = (i, j) => blockAt(land, i * 2, j * 2), H = []; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) H.push(B(i, j)); const lo = Math.min(...H.map(q => q.lo)), hi = Math.max(...H.map(q => q.hi)), to = how === 'up' ? (lo === hi ? hi + 1 : hi) : lo === hi ? lo - 1 : lo;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = 0; k < 6; k++) { const q = B(i, j); if (q.flat && q.lo === to) break; const n = shapeLand(land, how, i, j); if (n === null) break; land = n; any = true; }
    }
    if (!any) return this.say(how === 'down' ? 'Tiefer geht es hier nicht.' : 'Hier geht es nicht höher. Drei Etagen sind das Höchste, und am Rand bleibt es flach.');
    if (this.setLand(land)) this.hist = { key, l: [...H0, { how, land: before }], now: this.tr.land || '' };
  }
  setLand(land) {
    const ps = this.tr.pieces; let next = ps.map(p => { if (!TYPES[p.t].deco) return p; const b = blockAt(land, p.x, p.z); return b.flat ? { ...p, l: b.lo } : p; }); // Kulissen wandern mit
    if (ps.length === 1 && ps[0].t === 'start') { const b = blockAt(land, ps[0].x, ps[0].z); if (b.flat) next = [{ ...ps[0], l: b.lo }]; } // der Start allein wandert mit
    if (next.some(p => landWhy(p, occupancy(p), land) || p.l > maxLevel(land))) return this.say('Zu nah an der Strecke: Der Hang ringsum braucht ein ganzes Feld Platz.');
    this.push(); this.tr.pieces = next; if (land) this.tr.land = land; else delete this.tr.land; this.api.click(); this.rebuild(); return true;
  }
  // ---- Markieren ----------------------------------------------------------------------
  // Umriss einer Fläche in Zellen, folgt dem Gelände
  frame2(x0, z0, w, d, out, y0) {
    for (const [ax, az, dx, dz] of [[0, 0, 1, 0], [0, 1, 1, 0], [0, 0, 0, 1], [1, 0, 0, 1]]) for (let k = 0; k < 16; k++) for (const t of [k / 16, (k + 1) / 16]) { const x = (x0 - 0.5 + (ax + dx * t) * w) * CELL, z = (z0 - 0.5 + (az + dz * t) * d) * CELL; out.push(x, (y0 ?? groundAt(this.tr.land, x, z)) + 0.5, z); }
  }
  lines(a) { return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); }
  // Markierung zeichnen und die Knöpfe dazu einblenden
  show() {
    this.st.clear(this.selG); const s = this.sel, P = this.tr.pieces; if (s?.i !== undefined && !P[s.i]) this.sel = null; const q = this.sel, lm = this.lm ||= new THREE.LineBasicMaterial({ color: 0xffd23c, depthTest: false, transparent: true });
    if (q?.i !== undefined) {
      const pc = P[q.i], g = this.st.ghostPiece(pc, 'sel'); this.selG.add(g); const a = []; for (const c of occupancy(pc)) this.frame2(c.x, c.z, 1, 1, a); const l = new THREE.LineSegments(this.lines(a), lm); l.renderOrder = 9; this.selG.add(l);
    } else if (q) {
      const i = Math.min(q.a.i, q.b.i), j = Math.min(q.a.j, q.b.j), w = Math.abs(q.a.i - q.b.i) + 1, d = Math.abs(q.a.j - q.b.j) + 1, a = [], pos = [], n = 10;
      for (let x = 0; x < w; x++) for (let z = 0; z < d; z++) { this.frame2((i + x) * 2 + 0.5 - 0.5, (j + z) * 2, 2, 2, a); const X = u => (i + x) * BLK - 16 + u / n * BLK, Z = u => (j + z) * BLK - 16 + u / n * BLK, V = (u, v) => [X(u), groundAt(this.tr.land, X(u), Z(v)) + 0.35, Z(v)]; for (let u = 0; u < n; u++) for (let v = 0; v < n; v++) pos.push(...V(u, v), ...V(u, v + 1), ...V(u + 1, v), ...V(u + 1, v), ...V(u, v + 1), ...V(u + 1, v + 1)); }
      const m = new THREE.Mesh(this.lines(pos), this.fm ||= new THREE.MeshBasicMaterial({ color: 0xffd23c, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide })), l = new THREE.LineSegments(this.lines(a), lm); l.renderOrder = 9; this.selG.add(m, l);
    }
    const pc = q?.i !== undefined ? P[q.i] : null, tool = this.tool && PALETTE.find(p => p.id === this.tool), name = t => { if (t === 'start') return 'Start'; const e = PALETTE.find(p => p.t === t); return e.name; };
    $('eSel').hidden = !q && !tool; const deco = tool ? TYPES[tool.t].deco : pc && TYPES[pc.t].deco, land = q && !pc && !tool;
    const b = land && blockAt(this.tr.land, q.a.i * 2, q.a.j * 2), many = land && (q.a.i !== q.b.i || q.a.j !== q.b.j); // Beschriftung des Knopffelds
    $('eWhat').innerHTML = tool ? `<b>${tool.name} setzen</b>${deco ? 'Auf eine freie, ebene Stelle klicken.' : `Ins Raster klicken. Etage ${this.lvl}`}` : pc ? `<b>${this.label(q.i) || name(pc.t)}</b>${deco ? 'Kulisse' : 'Etage ' + pc.l}` : land ? `<b>Gelände</b>${many ? (Math.abs(q.a.i - q.b.i) + 1) * (Math.abs(q.a.j - q.b.j) + 1) + ' Felder' : b.flat ? 'Etage ' + b.lo : b.d < 0 ? 'Hangecke' : 'Hang, Etage ' + b.lo + ' bis ' + b.hi}` : '';
    $('eRot').hidden = !!land; $('eUp').hidden = $('eDown').hidden = !!deco; $('eDel').hidden = land || !!tool || pc?.t === 'start'; $('eOff').textContent = tool ? 'Abbrechen' : 'Fertig';
  }
  // Einfahrt eines Teils in Fahrtrichtung: { k: Anschluss, cur: Zeiger davor } oder null, wenn es nicht an der Strecke hängt
  entry(i) { const g = this.trc.legs.find(g => g.i === i); if (!g || TYPES[this.tr.pieces[i].t].gantry === 'START') return null; const k = g.path * 2 + (g.rev ? 1 : 0), p = piecePorts(this.tr.pieces[i])[k]; return { k, cur: { x: p.x, z: p.z, d: (p.d + 2) % 4, l: p.l } }; }
  label(i) { const e = this.entry(i), t = this.tr.pieces[i].t; return (e && PALETTE.find(p => p.t === t && p.p === (e.k & 1)) || null)?.name; }
  // Teil oder Kulisse unter dem Zeiger: { i, t } mit t = Abstand entlang des Strahls
  under() {
    this.aim(); const R = this.ray.ray, v = new THREE.Vector3(), T = [0, 1, 2, 3].map(() => new THREE.Vector3()), box = new THREE.Box3(); let best = null; const hit = (i, p) => { const t = p.distanceTo(R.origin); if (!best || t < best.t) best = { i, t }; };
    this.tr.pieces.forEach((pc, i) => {
      const D = TYPES[pc.t].deco;
      if (D) { const m = decoAt(pc), w = (pc.r & 1 ? D.d : D.w) * CELL / 2 - 3, d = (pc.r & 1 ? D.w : D.d) * CELL / 2 - 3; box.min.set(m.x - w, m.y, m.z - d); box.max.set(m.x + w, m.y + D.h * (D.h > 20 ? 0.8 : 1), m.z + d); if (R.intersectBox(box, v)) hit(i, v); return; }
      for (const st of this.world.pieceStrips[i].flat()) {
        box.min.set(...st.lo).addScalar(-7); box.max.set(...st.hi).addScalar(7); if (!R.intersectsBox(box)) continue;
        for (let k = 0; k < st.P.length - 1; k++) { [[k, -1], [k, 1], [k + 1, -1], [k + 1, 1]].forEach(([a, q], n) => T[n].set(...[0, 1, 2].map(j => st.P[a][j] + st.R[a][j] * q * (st.hw[a] + 1)))); if (R.intersectTriangle(T[0], T[1], T[2], false, v) || R.intersectTriangle(T[1], T[3], T[2], false, v)) hit(i, v); }
      }
    });
    if (best) { const h = this.hit(); if (h && h.t < best.t - 3) best = null; } return best;
  }
  spot() { const h = this.hit(); if (!h) return null; const u = (h.x + CELL / 2) / BLK, v = (h.z + CELL / 2) / BLK, i = Math.floor(u), j = Math.floor(v); return i < 0 || j < 0 || i > LN - 2 || j > LN - 2 ? null : { i, j, u: u - i, v: v - j }; }
  select(s) { this.sel = s; this.arm(null); }
  // Freies Setzen mit einem Teil aus dem Baukasten
  arm(id) { this.tool = id; this.manual = false; if (id) { this.sel = null; const e = this.trc?.end; if (e) this.lvl = e.l; } document.querySelectorAll('#palette [data-id]').forEach(b => b.classList.toggle('on', b.dataset.id === id)); if (!id) this.setGhost(null); if (this.world) this.show(); this.hover(); }
  escape() { if (this.tool) this.arm(null); else this.select(null); }
  // Klick im Baukasten hängt das Teil sofort ans offene Ende und markiert es, sonst wird es frei gesetzt
  pick(id) {
    if (this.tool === id) return this.arm(null); const e = PALETTE.find(p => p.id === id), end = this.trc.end;
    if (TYPES[e.t].deco) return this.arm(id);
    if (this.trc.status === 'nostart') return this.say('Zuerst „Neu beginnen“ wählen, damit es einen Start gibt.');
    if (!end) { this.arm(id); return this.say('Kein offenes Ende. Ins Raster klicken, um das Teil frei zu setzen.'); }
    const pc = placeAt(e.t, e.p, end), why = whyNot(this.tr.pieces, pc, this.tr.land);
    if (why) return this.say(why);
    this.add(pc); this.follow();
  }
  add(pc) { this.push(); this.tr.pieces.push(pc); this.api.click(); this.sel = { i: this.tr.pieces.length - 1 }; this.arm2(); this.rebuild(); }
  arm2() { this.tool = null; this.manual = false; this.setGhost(null); document.querySelectorAll('#palette [data-id]').forEach(b => b.classList.remove('on')); }
  // Markiertes Teil ersetzen; pcs: Vorschläge der Reihe nach, der erste passende gilt
  swap(pcs) {
    const i = this.sel.i, rest = this.tr.pieces.filter((_, k) => k !== i); let why;
    for (const pc of pcs) { const w = whyNot(rest, pc, this.tr.land); if (!w) { this.push(); this.tr.pieces[i] = pc; this.api.click(); this.rebuild(); return true; } why ||= w; }
    this.say(why); return false;
  }
  rotate() {
    if (this.tool) { this.dir = (this.dir + 1) % 4; this.manual = true; return this.hover(); }
    if (this.sel?.i === undefined) return this.say('Erst ein Teil anklicken, dann dreht R es.');
    const pc = this.tr.pieces[this.sel.i], e = this.entry(this.sel.i), v = e ? variants(pc.t, e.k) : [];
    if (v.length) return this.swap(v.map(([t, k]) => placeAt(t, k, e.cur)));
    const n = [1, 2, 3].map(k => turned(pc, (pc.r + k) % 4)); this.swap(n);
  }
  // Pfeil hoch und runter: Geländefeld formen, Teil eine Etage versetzen oder Setzhöhe ändern
  lift(d) {
    if (this.tool) { this.lvl = Math.max(0, Math.min(maxLevel(this.tr.land), this.lvl + d)); this.manual = true; this.show(); return this.hover(); }
    if (this.sel?.a) return this.mold(d > 0 ? 'up' : 'down'); if (!this.sel) return this.say('Erst ein Feld im Gelände oder ein Teil anklicken.');
    const pc = this.tr.pieces[this.sel.i]; if (!TYPES[pc.t].deco) this.swap([{ ...pc, l: pc.l + d }]);
  }
  remove() {
    const s = this.sel; if (s?.i === undefined) return this.say(s ? 'Hier ist nur Gelände. Zum Löschen ein Teil anklicken.' : 'Erst ein Teil anklicken, dann löscht Entf es.');
    if (this.tr.pieces[s.i].t === 'start') return this.say('Der Start bleibt stehen. Er lässt sich drehen und verschieben.');
    const L = this.trc.legs, last = L.length > 1 && L[L.length - 1].i === s.i ? L[L.length - 2].i : -1; this.push(); this.tr.pieces.splice(s.i, 1); this.sel = last > 0 ? { i: last > s.i ? last - 1 : last } : null; this.api.click(); this.rebuild(); // so lässt sich die Strecke von hinten abbauen
  }
  // Verschieben: das Teil folgt dem Zeiger im Raster und rastet an offenen Enden ein
  dragTo() {
    const pc = this.tr.pieces[this.sel.i], D = TYPES[pc.t].deco, c = D ? (h => h && { x: Math.round(h.x / CELL), z: Math.round(h.z / CELL) })(this.hit()) : this.cell(pc.l * LEVEL); if (!c) return;
    this.drag ||= { c, pc }; const rest = this.tr.pieces.filter((_, k) => k !== this.sel.i); let n = { ...pc, x: pc.x + c.x - this.drag.c.x, z: pc.z + c.z - this.drag.c.z }; if (D) n.l = blockAt(this.tr.land, n.x, n.z).lo;
    this.drag.n = n; this.drag.why = whyNot(rest, n, this.tr.land); this.selG.visible = false; this.setGhost(n, !this.drag.why);
  }
  endDrag(ok) { const d = this.drag; this.drag = null; this.ctl.enabled = true; this.selG.visible = true; this.setGhost(null); if (!d || !ok || d.n.x === d.pc.x && d.n.z === d.pc.z) return; if (d.why) return this.say(d.why); this.swap([d.n]); }
  follow() { // Kamera wandert mit, wenn das Ende aus dem Bild läuft
    const e = this.trc.end; if (!e) return; const v = new THREE.Vector3(e.x * CELL, 0, e.z * CELL), q = v.clone().project(this.st.cam);
    if (Math.abs(q.x) > 0.55 || q.y > 0.6 || q.y < -0.25) { const d = v.sub(this.ctl.target).multiplyScalar(0.6); this.ctl.target.add(d); this.st.cam.position.add(d); }
  }
  pop() {
    const t = this.trc; if (t.legs.length < 2) return; this.sel = { i: t.legs[t.legs.length - 1].i }; this.remove();
  }
  auto() {
    const add = autoClose(this.tr.pieces, this.tr.land); if (!add) return this.say('Von hier findet sich kein freier Weg zum Start.');
    this.push(); this.tr.pieces.push(...add); this.api.click(); this.rebuild(); this.say(`${add.length} Teile ergänzt, Rundkurs geschlossen.`);
  }
  aim() { const el = this.st.r.domElement; this.st.cam.updateMatrixWorld(); this.ray.setFromCamera(new THREE.Vector2(this.mouse[0] / el.clientWidth * 2 - 1, 1 - this.mouse[1] / el.clientHeight * 2), this.st.cam); }
  // Punkt auf dem Gelände unter dem Zeiger
  hit() {
    if (!this.mouse) return null; this.aim();
    const o = this.ray.ray.origin, d = this.ray.ray.direction; if (d.y > -0.01) return null;
    const end = -o.y / d.y; let t = Math.max(0, (24 - o.y) / d.y);
    for (; t < end; t += 1.5) if (o.y + d.y * t <= groundAt(this.tr.land, o.x + d.x * t, o.z + d.z * t)) break;
    t = Math.min(t, end); return { x: o.x + d.x * t, z: o.z + d.z * t, t };
  }
  cell(y) {
    if (!this.mouse) return null; this.aim();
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
    this.mark.visible = false; if (!this.active || !this.mouse) return this.setGhost(null);
    if (this.tool) { const pc = this.free(); return this.setGhost(pc, pc && !whyNot(this.tr.pieces, pc, this.tr.land)); }
    if (this.drag) return; this.setGhost(null); if (matchMedia('(hover: none)').matches || !this.world) return;
    const u = this.under(), s = !u && this.spot(), a = []; if (u && u.i === this.sel?.i) return; if (u) for (const c of occupancy(this.tr.pieces[u.i])) this.frame2(c.x, c.z, 1, 1, a); else if (s) this.frame2(s.i * 2, s.j * 2, 2, 2, a); else return;
    this.mark.geometry.dispose(); this.mark.geometry = this.lines(a); this.mark.visible = true;
  }
  // Teil aus dem Baukasten an der Stelle unter dem Zeiger
  free() {
    const e = PALETTE.find(p => p.id === this.tool); if (!TYPES[e.t].deco) { const t = this.target(); return t && placeAt(e.t, e.p, t); }
    const h = this.hit(); if (!h) return null; const p = { t: e.t, x: 0, z: 0, r: this.dir, l: 0 }, m = decoAt(p); p.x = Math.round((h.x - m.x) / CELL); p.z = Math.round((h.z - m.z) / CELL); p.l = blockAt(this.tr.land, p.x, p.z).lo; return p;
  }
  place() { const pc = this.free(); if (!pc) return; const why = whyNot(this.tr.pieces, pc, this.tr.land); if (why) return this.say(why); this.add(pc); }
  setGhost(pc, ok) {
    const k = pc ? JSON.stringify(pc) + ok : ''; if (k === this.gk) return; this.gk = k;
    if (this.ghost) { this.st.clear(this.ghost); this.g.remove(this.ghost); this.ghost = null; }
    if (pc) { this.ghost = this.st.ghostPiece(pc, ok); this.g.add(this.ghost); }
  }
  click(shift) {
    if (this.tool) return this.place(); const s = this.spot(), u = shift && this.sel?.a ? null : this.under();
    if (u && u.i !== this.sel?.i) return this.select({ i: u.i }); // nochmal auf dasselbe Teil: das Gelände darunter
    if (!s) return this.select(null); this.select(shift && this.sel?.a ? { a: this.sel.a, b: s } : { a: s, b: s });
    if (!shift) this.tabFor();
  }
  tabFor() { const n = document.querySelectorAll('#pTabs button'); this.tab(n.length - 1); }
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
    const f = { r: () => this.rotate(), delete: () => this.remove(), backspace: () => this.sel?.i !== undefined ? this.remove() : this.pop(), arrowup: () => this.lift(1), arrowdown: () => this.lift(-1), pageup: () => this.lift(1), pagedown: () => this.lift(-1), escape: () => this.escape(), t: () => this.api.test(this.export()) }[k];
    if (f) { e.preventDefault(); f(); }
  }
  frame() { this.ctl.update(); this.arrow.material.opacity = 0.65 + 0.35 * Math.sin(performance.now() / 180); }
}
