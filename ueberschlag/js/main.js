import { streckenbild } from './ladebild.js';
import * as THREE from 'three';
import { GRID, CELL, BLK, LN, KERB_H, V, TYPES, cleanTrack, traceRoute, blockAt } from './pieces.js';
import { World, Car, Bot, Helper, CARS, DT } from './sim.js';
import { TRACKS } from './tracks.js';
import { Stage } from './render.js';
import { buildCar } from './carmodel.js';
import { Sound } from './audio.js';
import { Drive } from './engine.js';
import { Cockpit } from './cockpit.js';
import { Home } from './home.js';
import { Daumen } from '../../car_driving_common/js/daumen.js';
import { speicher } from '../../car_driving_common/js/speicher.js';
import { istVoll, setzeVoll } from '../../car_driving_common/js/vollbild.js';
import { pad, stick } from '../../car_driving_common/js/gamepad.js';
import { Editor } from './editor.js';
import { loadAssets, QUELLEN } from './assets.js';

const $ = id => document.getElementById(id);
const { lies, merke } = speicher('ueberschlag'), store = { get: lies, set: merke };
const fmt = t => { if (t == null) return '–'; const c = Math.floor(t * 100 + 1e-6); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')},${String(c % 100).padStart(2, '0')}`; };
const trackKey = t => { let h = 5381; for (const p of t.pieces) if (!TYPES[p.t].deco) for (const c of p.t + p.x + ',' + p.z + p.r + p.l) h = Math.imul(h, 33) ^ c.charCodeAt(0); for (const c of t.land || '') h = Math.imul(h, 33) ^ c.charCodeAt(0); return (h >>> 0).toString(36) + 'L' + t.laps; };

await loadAssets(f => { const b = $('bootMsg'); if (b) b.textContent = `Landschaft wird geladen … ${Math.round(f * 100)} %`; });
const stage = new Stage($('view')), snd = new Sound();
const opt = Object.assign({ car: 'habicht', track: 'heideblick', rival: 'geist', hq: true, sound: true, music: true, cam: 0, kid: false, retro: false }, store.get('opt', {}));
const saveOpt = () => store.set('opt', opt);
stage.beimStart = () => { if (mode !== 'race') return; snd.rakete(); say('Zündung!', 1.6, 'go'); camTrail.sh = 1; };
snd.on = opt.sound; snd.music = opt.music; stage.setQuality(opt.hq);
let own = store.get('tracks', []).map(t => ({ ...cleanTrack(t), id: t.id, own: true }));
const allTracks = () => [...TRACKS, ...own];

let mode = 'menu', world, track, me, drv, bot, rival, ghost, rec, countdown = 0, acc = 0, paused = false, testing = false, targets = null, camTrail = {}, endT = 0;

// ---- Auto-Ansicht: rechnet zwischen den Physikschritten weich um -----------------
class View {
  constructor(spec, isGhost) { this.g = buildCar(spec, isGhost); this.spec = spec; stage.scene.add(this.g); this.a = this.b = null; this.roll = this.pitch = this.squat = 0; this.rot = 0; }
  snap(c) { this.a = this.b; this.b = { p: c.hub ? V.mad(c.p, c.n, c.hub) : [...c.p], f: [...c.f], u: [...c.u] }; this.a ||= this.b; if (V.len(V.sub(this.a.p, this.b.p)) > 6) this.a = this.b; }
  draw(al, c, dt) {
    const { a, b } = this; if (!b) return; const L = (x, y) => new THREE.Vector3(x[0] + (y[0] - x[0]) * al, x[1] + (y[1] - x[1]) * al, x[2] + (y[2] - x[2]) * al);
    const p = this.pos = L(a.p, b.p), f = this.f = L(a.f, b.f).normalize(), u = L(a.u, b.u), l = new THREE.Vector3().crossVectors(u, f).normalize(); u.crossVectors(f, l); this.u = u;
    this.g.matrixAutoUpdate = false; this.g.matrix.makeBasis(l, u, f).setPosition(p); this.g.matrixWorldNeedsUpdate = true;
    if (!c) return; const d = this.g.userData, v = V.dot(c.v, c.f), k = Math.min(1, dt * 9);
    const lat = c.ground ? c.steer * Math.min(1, v / 25) : 0;
    this.roll += (lat * 0.055 - this.roll) * k; this.pitch += (((c.brake && v > 2 ? 0.035 : 0) - c.throttle * 0.018) * (c.ground ? 1 : 0) - this.pitch) * k;
    const load = c.ground ? Math.min(0.09, Math.max(0, c.N / 13 - 1) * 0.03) : -0.06; this.squat += (load - this.squat) * Math.min(1, dt * 12);
    d.body.rotation.set(this.pitch, 0, -this.roll); d.body.position.y = -this.squat;
    // Curb: die Räder dieser Seite steigen auf, die Karosserie neigt sich und rüttelt im Takt der Rippen
    this.kb ||= [0, 0]; [1, -1].forEach((q, i) => { this.kb[i] += ((c.kerb === q ? KERB_H * 0.8 : 0) - this.kb[i]) * Math.min(1, dt * 22); });
    const rat = c.kerb && v > 2 ? (Math.random() - 0.5) * Math.min(1, v / 15) : 0;
    d.body.rotation.z += (this.kb[0] - this.kb[1]) / 1.9 + rat * 0.008; d.body.position.y += (this.kb[0] + this.kb[1]) / 2 + rat * 0.014; this.rat = rat;
    this.rot += v / d.r * dt; for (const w of d.wheels) { w.h.position.y = d.r + this.kb[w.h.position.x < 0 ? 0 : 1] * (1 + rat * 0.5); w.s.rotation.x = this.rot; if (w.front) w.h.rotation.y = -c.steer * (d.lenk || 0.42); }
    d.rear.emissiveIntensity = c.brake ? 7 : 1.2;
  }
  remove() { this.cp?.dispose(); stage.scene.remove(this.g); this.g.traverse(o => { if (!o.userData.keep) o.geometry?.dispose(); o.material?.dispose(); }); }
}
let meV, rivV, ghV, helper = null; // helper: Automatik im Kindermodus

// ---- Staub, Rauch, Funken und Reifenspuren ------------------------------------------
const FX = (() => {
  const N = 360, pos = new Float32Array(N * 3), dat = new Float32Array(N * 2), col = new Float32Array(N * 3), ps = [...Array(N)].map(() => ({ l: 0 }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('dat', new THREE.BufferAttribute(dat, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec2 dat;attribute vec3 color;varying vec4 c;void main(){c=vec4(color,dat.y);vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(400.,dat.x*700./max(.1,-q.z));}', fragmentShader: 'varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.1,r)*c.a;if(a<.01)discard;gl_FragColor=vec4(c.rgb,a);}' })); m.frustumCulled = false; stage.scene.add(m);
  let k = 0;
  const S = 1400, sp = new Float32Array(S * 12), sg = new THREE.BufferGeometry(), ix = []; for (let i = 0; i < S; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setIndex(ix);
  const sm = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0x0c0c10, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); sm.frustumCulled = false; stage.scene.add(sm);
  let si = 0, last = [null, null];
  return {
    puff(p, v, life, size, grow, c, a = 0.5, gr = 0) { const q = ps[k]; Object.assign(q, { p: [...p], v, l: life, L: life, s: size, g: grow, a, gr }); col.set(c, k * 3); k = (k + 1) % N; },
    step(dt) { ps.forEach((q, i) => { if (q.l > 0) { q.l -= dt; q.v[1] -= q.gr * dt; q.p = V.mad(q.p, q.v, dt); q.s += q.g * dt; pos.set(q.p, i * 3); dat[i * 2] = q.s; dat[i * 2 + 1] = q.a * Math.max(0, q.l / q.L); } else dat[i * 2 + 1] = 0; }); for (const n of ['position', 'dat', 'color']) g.attributes[n].needsUpdate = true; },
    skid(c, on) {
      [-0.8, 0.8].forEach((x, i) => {
        if (!on) { last[i] = null; return; } const r = V.cross(c.f, c.u), b = V.mad(V.mad(V.mad(c.p, c.f, -1.3), r, x), c.u, 0.035), e = [V.mad(b, r, -0.11), V.mad(b, r, 0.11)];
        if (last[i] && V.len(V.sub(last[i][0], e[0])) > 0.35) { if (V.len(V.sub(last[i][0], e[0])) < 4) { sp.set([...last[i][0], ...last[i][1], ...e[0], ...e[1]], si * 12); si = (si + 1) % S; sg.attributes.position.needsUpdate = true; } last[i] = e; } else last[i] ||= e;
      });
    },
    clear() { sp.fill(0); sg.attributes.position.needsUpdate = true; ps.forEach(q => q.l = 0); last = [null, null]; }
  };
})();
function effects(c, dt) {
  const T = stage.T, v = c.speed, g = new THREE.Color(T.soil), R = () => Math.random() - 0.5;
  if (c.ground && !c.onRoad && v > 5 && Math.random() < dt * v * 1.6) FX.puff(V.mad(V.add(c.p, [R(), 0.2, R()]), c.f, -1.6), [R() * 2, 1 + Math.random(), R() * 2], 0.9, 0.7, 2.4, [g.r, g.g, g.b], 0.4);
  if (c.ground && c.onRoad && c.slip > 1.2 && Math.random() < dt * 45) FX.puff(V.mad(V.add(c.p, [R(), 0.2, R()]), c.f, -1.4), [R(), 0.7, R()], 0.8, 0.6, 2.2, T.night ? [0.3, 0.36, 0.42] : [0.86, 0.86, 0.88], 0.32);
  if (c.crash && Math.random() < dt * 18) FX.puff(V.add(c.p, [R(), 0.6, R()]), [R() * 2, 2.5, R() * 2], 1.3, 0.9, 2.6, [0.12, 0.12, 0.14], 0.55);
  FX.skid(c, c.ground && c.onRoad && (c.slip > 0.9 || (c.brake > 0.8 && v > 12)));
}

// ---- Eingabe -----------------------------------------------------------------------
const keys = {};
const K = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', ' ': 'hand' };
addEventListener('keydown', e => {
  if (mode === 'edit') return ed.key(e);
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (mode === 'race') {
    if (K[k]) { keys[K[k]] = 1; e.preventDefault(); }
    if (e.repeat) return;
    if (k === 'r') { if (countdown <= 0 && !me.finished && !me.crash && !paused) me.respawn(true); }
    else if (k === 'enter' && !paused) { e.preventDefault(); restart(); } else if (k === 'c') nextCam();
    else if (k === 'escape' || k === 'p') setPause(!paused);
  }
});
addEventListener('keyup', e => { const k = K[e.key.toLowerCase()]; if (k) keys[k] = 0; });
addEventListener('blur', () => { for (const k in keys) keys[k] = 0; daumen.loslassen(); if (mode === 'race' && !me?.finished) setPause(true); });
const daumen = new Daumen(t => { $('zText').textContent = t === 'rueck' ? 'Rückwärts' : 'Bremse'; });
function readInput() {
  const q = n => keys[n] ? 1 : 0; const i = { steer: q('right') - q('left'), throttle: q('up'), brake: q('down'), hand: !!q('hand') };
  const vf = V.dot(me.v, me.f), d = daumen.lies(vf), steht = d.halt && vf <= 0.6; // nach dem Bremsen steht das Auto und bleibt stehen
  i.steer = Math.max(-1, Math.min(1, i.steer + d.lenk)); i.throttle = Math.max(i.throttle, d.gas); i.brake = Math.max(i.brake, steht ? 0 : d.bremse); i.hand ||= steht;
  const gp = pad();
  if (gp) { const x = gp.axes[0] || 0, bt = n => gp.buttons[n]?.value || 0; if (stick(x)) i.steer = stick(x); i.throttle = Math.max(i.throttle, bt(7), bt(0)); i.brake = Math.max(i.brake, bt(6), bt(1)); i.hand ||= bt(2) > 0.5; if (bt(3) > 0.5 && !readInput.y && !me.crash) me.respawn(true); readInput.y = bt(3) > 0.5; }
  return i;
}

// ---- Rennen ------------------------------------------------------------------------
function load(t) {
  ohneUebersicht();
  track = t; world = new World(t); stage.setTheme(t.theme); stage.buildTrack(world); FX.clear(); drawMap();
}
// Zielzeiten: der Computerfahrer fährt die Strecke einmal unsichtbar ab
function calcTargets() {
  if (opt.kid) { const c = new Car(world, spec()), h = new Helper(c); if (!['closed', 'finish'].includes(world.trace.status)) return null; for (let i = 0; i < 600 / DT && !c.finished; i++) { c.step(h.drive(0)); if (c.events.some(e => e.k === 'respawn')) h.seek(); c.events.length = 0; } return c.finished ? { gold: c.time * 1.05, silber: c.time * 1.2, bronze: 1e9 } : null; }
  if (world.trace.status !== 'closed' && world.trace.status !== 'finish') return null;
  const c = new Car(world, CARS[0]), b = new Bot(c);
  for (let i = 0; i < 400 / DT && !c.finished; i++) { c.step(b.input()); if (c.events.some(e => e.k === 'respawn')) b.seek(); c.events.length = 0; }
  return c.finished ? { gold: c.time, silber: c.time * 1.12, bronze: c.time * 1.35 } : null;
}
const spec = () => CARS.find(c => c.id === opt.car) || CARS[0];
function dropViews() { for (const v of [meV, rivV, ghV]) v?.remove(); meV = rivV = ghV = null; }
function startRace(t, test) {
  testing = !!test; snd.init(); if (track !== t || test) load(t); targets = calcTargets(); show('race'); restart();
}
// Aus dem Menü gestartet: erst das Streckenbild, dahinter wird geladen. Das Rennen wartet, bis es fertig gezeichnet ist.
let wartet = false; async function rennen(t) {
  if (wartet) return; wartet = true; const b = streckenbild(t.name, t.own ? 'Deine eigene Strecke' : t.info || ''); await new Promise(r => setTimeout(r, 60));
  try { startRace(t); wartet = false; advance(1e-4); wartet = true; await b.zeichne(world.route, '#' + spec().color.toString(16).padStart(6, '0')); } finally { b.zu(); wartet = false; last = performance.now(); }
}
function restart() {
  dropViews(); FX.clear(); me = new Car(world, spec()); drv = new Drive(spec()); meV = new View(spec()); meV.snap(me); me.key = trackKey(track) + (opt.kid ? 'k' : ''); helper = opt.kid ? new Helper(me) : null; document.body.classList.toggle('kid', !!opt.kid);
  rival = bot = ghost = null; rec = [];
  const best = store.get('best', {})[me.key];
  if (opt.rival === 'rivale' && targets) { const s = { ...CARS[(CARS.indexOf(spec()) + 2) % CARS.length] }; rival = new Car(world, s); bot = opt.kid ? new Helper(rival) : new Bot(rival, 0.96); rival.p = V.mad(rival.p, V.cross(rival.f, rival.u), 3); me.p = V.mad(me.p, V.cross(me.f, me.u), -3); meV.b = null; meV.snap(me); rivV = new View(s); rivV.snap(rival); }
  if (opt.rival === 'geist') { const g = store.get('ghost.' + me.key, null); if (g?.d?.length > 2) { ghost = g; ghV = new View(CARS.find(c => c.id === g.car) || CARS[0], true); } }
  countdown = 3.2; acc = 0; paused = false; endT = 0; lastBeep = 4; camTrail = {}; $('result').hidden = true; $('pause').hidden = true; $('msg').textContent = ''; $('best').textContent = fmt(best?.t); if (opt.kid) toast('Du lenkst nur: links und rechts. Gas und Bremse macht das Auto.');
  $('laps').hidden = track.laps < 2; for (const k in keys) keys[k] = 0; daumen.loslassen(); document.activeElement?.blur?.();
}
let lastBeep = 4, msgT = 0, stuck = 0;
const say = (t, s = 1.6, c = '') => { $('msg').textContent = t; $('msg').className = 'pop ' + c; void $('msg').offsetWidth; msgT = s; };
let toastT; const toast = t => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), 3200); };
function handle(c) {
  for (const e of c.events) {
    if (e.k === 'crash') { snd.hit(2600, 0.9, 0.9); say({ dach: 'Aufs Dach!', hart: 'Zu hart gelandet!', wand: 'Volltreffer!', hindernis: 'Volltreffer!' }[e.why], 1.6, 'bad'); for (let i = 0; i < 26; i++) FX.puff(V.add(c.p, [0, 0.7, 0]), [(Math.random() - 0.5) * 16, Math.random() * 11, (Math.random() - 0.5) * 16], 0.8, 0.16, 0, [1, 0.75, 0.3], 1, 16); }
    if (e.k === 'land') { snd.hit(420, 0.25, Math.min(0.7, e.v / 22)); if (e.air > 0.9) say(`${e.air.toFixed(1).replace('.', ',')} s in der Luft`, 1.5); }
    if (e.k === 'bump') snd.hit(700, 0.15, 0.35);
    if (e.k === 'kippt') { snd.hit(320, 0.3, 0.5); say('Rad über der Kante!', 0.9, 'bad'); }
    if (e.k === 'stunt') { say(e.t === 'loop' ? 'Looping!' : 'Schraube!', 1.3); snd.jingle([12, 16, 19]); }
    if (e.k === 'lap') { say(`Runde ${fmt(e.t)}`, 2); snd.jingle([7, 12]); }
    if (e.k === 'respawn') { meV.b = null; camTrail = {}; if (helper) { helper.seek(); me.time -= 2; me.penalty = 0; toast('Weiter geht’s!'); } else toast('Zurück auf die Strecke, 2 Sekunden Strafe.'); }
    if (e.k === 'finish') finish();
  }
  c.events.length = 0;
}
function finish() {
  const all = store.get('best', {}), old = all[me.key], t = me.time, better = !old || t < old.t; snd.jingle([0, 4, 7, 12, 16]);
  if (better) { all[me.key] = { t, car: me.spec.id }; store.set('best', all); store.set('ghost.' + me.key, { car: me.spec.id, d: rec }); }
  const m = !targets ? '' : t <= targets.gold ? 'gold' : t <= targets.silber ? 'silber' : t <= targets.bronze ? 'bronze' : '';
  $('rTitle').textContent = helper && !(better && old) ? 'Super gefahren!' : better && old ? 'Neue Bestzeit!' : m === 'gold' ? 'Goldrunde!' : 'Im Ziel'; $('rTime').textContent = fmt(t);
  $('rInfo').textContent = [old ? `Bisher ${fmt(old.t)}` : 'Erste gewertete Fahrt', me.resets ? `${me.resets}-mal zurückgesetzt` : 'Ohne Rücksetzen', rival ? (rival.finished ? 'Der Rivale war schneller' : 'Rivale geschlagen') : ''].filter(Boolean).join('. ') + '.';
  $('rMedals').innerHTML = targets ? ['gold', 'silber', 'bronze'].map(k => `<li class="${k}${t <= targets[k] ? ' got' : ''}"><b>${k[0].toUpperCase() + k.slice(1)}</b>${targets[k] > 1e8 ? 'Geschafft!' : fmt(targets[k])}</li>`).join('') : '';
  $('rLaps').textContent = me.lapTimes.length > 1 ? 'Runden: ' + me.lapTimes.map(fmt).join('  ') : ''; endT = 1.4;
}
function setPause(v) { if (mode !== 'race' || me?.finished) return; paused = v; $('pause').hidden = !v; daumen.loslassen(); if (v) $('pGo').focus(); }
const CAMS = { 0: 'Verfolger', 1: 'Nah dran', 4: 'Cockpit', 2: 'Haube', 3: 'Hubschrauber' }, ORDER = [0, 1, 4, 2, 3]; // Nummern bleiben fest, sie stehen im Speicher
const setCam = n => { opt.cam = CAMS[n] ? n : 0; saveOpt(); camTrail = {}; document.body.dataset.cam = opt.cam; $('camSel').value = $('pCam').value = opt.cam; };
const nextCam = () => { setCam(ORDER[(ORDER.indexOf(opt.cam) + 1) % ORDER.length]); toast('Ansicht: ' + CAMS[opt.cam]); };

// ---- Kamera ------------------------------------------------------------------------
const cq = {}, sfc = {};
function chase(v, c, dt, type) {
  const cam = stage.cam, T = camTrail, sp = c.speed, k = 1 - Math.exp(-dt * (c.ground ? 7.5 : 4));
  if (!T.f) { T.f = v.f.clone(); T.u = v.u.clone(); T.fov = 60; T.sh = 0; }
  const inside = type === 4 && !c.crash && !c.sturz; if (cam.near !== (inside ? 0.1 : 0.2)) { cam.near = inside ? 0.1 : 0.2; cam.updateProjectionMatrix(); }
  if (type === 4) v.cp ||= new Cockpit(v.spec, v.g); v.cp?.show(inside, stage.hq);
  if (inside) {
    v.cp.update(c, drv, dt); v.cp.camera(cam, c, dt); v.cp.reflect(stage); T.f.copy(v.f); T.u.copy(v.u);
    const fov = (innerWidth < innerHeight ? 74 : 58) + Math.min(8, sp * 0.1); T.fov += (fov - T.fov) * Math.min(1, dt * 4); cam.fov = T.fov; cam.updateProjectionMatrix(); return;
  }
  if (c.crash || c.sturz) { cam.position.lerp(v.pos.clone().addScaledVector(T.f, -9).add(new THREE.Vector3(0, 4.5, 0)), Math.min(1, dt * 2)); cam.up.lerp(new THREE.Vector3(0, 1, 0), 0.05).normalize(); cam.lookAt(v.pos); return; }
  T.f.lerp(v.f, k).normalize(); T.u.lerp(v.u.y > 0.6 && !(world.track.pieces[c.cur]?.t in { loop: 1, cork: 1 }) ? v.u.clone().lerp(new THREE.Vector3(0, 1, 0), 0.55) : v.u, k * 0.9).normalize(); T.u.addScaledVector(T.f, -T.u.dot(T.f)).normalize();
  let fov = 60 + Math.min(24, sp * 0.33);
  if (type === 2) { cam.position.copy(v.pos).addScaledVector(v.u, 1.18).addScaledVector(v.f, 0.72); cam.up.copy(v.u); cam.lookAt(cam.position.clone().add(v.f).addScaledVector(v.u, -0.05)); fov += 8; }
  else if (type === 3) { cam.position.set(v.pos.x - T.f.x * 20, v.pos.y + 30, v.pos.z - T.f.z * 20); cam.up.set(0, 1, 0); cam.lookAt(v.pos.clone().addScaledVector(T.f, 8)); fov = 55; }
  else {
    const d = type === 1 ? 4.9 : 7.2, h = type === 1 ? 1.75 : 2.7, p = v.pos.clone().addScaledVector(T.f, -d).addScaledVector(T.u, h);
    const s = world.surface([p.x, p.y, p.z], c.cur, sfc); // nicht durch die Fahrbahn schauen
    if (s.hit && s.h < 1.1) p.addScaledVector(new THREE.Vector3(...s.n), 1.1 - s.h); p.y = Math.max(p.y, world.ground(p.x, p.z) + 0.6);
    cam.position.copy(p); cam.up.copy(T.u); cam.lookAt(v.pos.clone().addScaledVector(v.u, 1.25).addScaledVector(T.f, 5));
  }
  if (type !== 3 && v.rat) cam.position.y += v.rat * 0.02;
  T.fov += (fov - T.fov) * Math.min(1, dt * 4); if (Math.abs(cam.fov - T.fov) > 0.01) { cam.fov = T.fov; cam.updateProjectionMatrix(); }
}
// Übersicht in der Streckenauswahl: Blick wie im Editor, die ganze Strecke in der Fläche, die Liste und Knöpfe frei lassen
let fahrt = false, ueb = null, dunst = null; // dunst: eigentliche Nebeldichte, aus der Höhe stört sie
function ohneUebersicht() { if (dunst === null) return; stage.scene.fog.density = dunst; dunst = null; stage.cam.clearViewOffset(); stage.cam.near = 0.2; stage.cam.updateProjectionMatrix(); }
function uebersicht() {
  const cam = stage.cam, W = innerWidth, H = innerHeight, L = $('mL').getBoundingClientRect(), G = $('mR').getBoundingClientRect(), T = $('mTop').getBoundingClientRect(), hoch = L.width > W * 0.8;
  const r = hoch ? [0, T.bottom, W, L.top] : [L.right, T.bottom, W, G.top], key = r.join() + W + H;
  dunst ??= stage.scene.fog.density; stage.scene.fog.density = dunst * 0.25; cam.up.set(0, 1, 0); cam.fov = 50; cam.near = 5; cam.setViewOffset(W, H, W / 2 - (r[0] + r[2]) / 2, H / 2 - (r[1] + r[3]) / 2, W, H);
  if (ueb?.w !== world || ueb.key !== key) {
    const P = world.strips.flatMap(s => s.P.filter((_, i) => i % 3 === 0 || i === s.P.length - 1)).map(p => new THREE.Vector3(...p)), b = new THREE.Box3().setFromPoints(P), z = b.getCenter(new THREE.Vector3()), dir = new THREE.Vector3(0, 0.95, -0.62).normalize(), ty = Math.tan(25 * Math.PI / 180), tx = ty * W / H;
    const fx = tx * Math.max(0.1, (r[2] - r[0]) / W) * 0.86, fy = ty * Math.max(0.1, (r[3] - r[1]) / H) * 0.84, re = new THREE.Vector3(-1, 0, 0), ob = new THREE.Vector3().crossVectors(re, dir.clone().negate()); let k = 100;
    for (let n = 0; n < 12; n++) { // Mitte und Abstand abwechselnd nachziehen
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of P) { const d = p.clone().sub(z), t = k - d.dot(dir); if (t < 5) { k += 60; continue; } const x = d.dot(re) / t, y = d.dot(ob) / t; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      z.addScaledVector(re, (x0 + x1) / 2 * k).addScaledVector(ob, (y0 + y1) / 2 * k); k = Math.max(90, k * Math.max((x1 - x0) / 2 / fx, (y1 - y0) / 2 / fy));
    }
    ueb = { w: world, key, z, p: z.clone().addScaledVector(dir, k) };
  }
  cam.position.copy(ueb.p); cam.lookAt(ueb.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
function showCam(v, t) { // Vorschau im Menü
  const cam = stage.cam, s = Math.floor(t / 7) % 3, a = t * 0.22, wide = innerWidth > 820; cam.up.set(0, 1, 0); cam.fov = 48; cam.updateProjectionMatrix();
  const l = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), v.f).normalize(), r = s === 0 ? 11 : s === 1 ? 16 : 30, look = v.pos.clone().add(new THREE.Vector3(0, 1, 0));
  cam.position.set(v.pos.x + Math.cos(a + s * 2) * r, v.pos.y + [3, 6, 17][s], v.pos.z + Math.sin(a + s * 2) * r); cam.position.y = Math.max(cam.position.y, world.ground(cam.position.x, cam.position.z) + 1);
  if (wide) { const d = look.clone().sub(cam.position), q = new THREE.Vector3().crossVectors(d, cam.up).normalize(); look.addScaledVector(q, -r * 0.3); }
  cam.lookAt(look);
}

// ---- Anzeigen ----------------------------------------------------------------------
let mapB = null; const outline = (w, sx, sy, s) => w.strips.map(st => 'M' + st.P.filter((_, i) => i % 2 === 0 || i === st.P.length - 1).map(p => `${(sx - p[0] * s).toFixed(1)},${(sy - p[2] * s).toFixed(1)}`).join('L')).join('');
function bounds(w) { let a = [1e9, 1e9, -1e9, -1e9]; for (const s of w.strips) a = [Math.min(a[0], s.lo[0]), Math.min(a[1], s.lo[2]), Math.max(a[2], s.hi[0]), Math.max(a[3], s.hi[2])]; return a; }
function mapSvg(w, S) { const b = bounds(w), s = (S - 14) / Math.max(b[2] - b[0], b[3] - b[1], 60), sx = S / 2 + (b[0] + b[2]) / 2 * s, sy = S / 2 + (b[1] + b[3]) / 2 * s; return { d: outline(w, sx, sy, s), s, sx, sy }; }
// Hochebenen als hellere Flächen, je Etage eine Lage
function mapLand(land, m) {
  let out = ''; if (land) for (let l = 1; l <= 3; l++) { let d = ''; for (let j = 0; j < LN - 1; j++) for (let i = 0; i < LN - 1; i++) if (blockAt(land, i * 2, j * 2).hi >= l) d += `M${(m.sx - (i * BLK - 16) * m.s).toFixed(1)},${(m.sy - (j * BLK - 16) * m.s).toFixed(1)}h${(-BLK * m.s).toFixed(2)}v${(-BLK * m.s).toFixed(2)}h${(BLK * m.s).toFixed(2)}z`; if (d) out += `<path class="ld" d="${d}"/>`; }
  return out;
}
function drawMap() { mapB = mapSvg(world, 150); $('mapH').innerHTML = mapLand(world.land, mapB); $('mapP').setAttribute('d', mapB.d); $('mapQ').setAttribute('d', mapB.d); }
const dot = (id, p) => { const e = $(id); e.style.display = p ? '' : 'none'; if (p) { e.setAttribute('cx', mapB.sx - p[0] * mapB.s); e.setAttribute('cy', mapB.sy - p[2] * mapB.s); } };
const txt = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
function hud(dt) {
  txt('spd', String(Math.round(me.speed * 3.6))); const g = drv, v = V.dot(me.v, me.f);
  txt('gear', v < -1 ? 'R' : 'D'); $('rev').style.strokeDashoffset = String(100 - Math.min(1, g.r) * 100);
  txt('time', fmt(me.time)); if (track.laps > 1) txt('lap', `${Math.min(track.laps, me.lap + 1)}/${track.laps}`);
  dot('dMe', me.p); dot('dRi', rival?.p); dot('dGh', ghV?.b?.p);
  if (msgT > 0 && (msgT -= dt) <= 0) $('msg').textContent = '';
  stuck = me.ground && !me.onRoad && me.speed < 2 && me.time > 1 ? stuck + dt : 0; const miss = me.missed > 0.35; $('hint').hidden = !((miss || stuck > 1.5) && !me.crash && !me.finished); if (!$('hint').hidden) txt('hint', (miss ? 'Teil ausgelassen. ' : 'Festgefahren? ') + (document.body.classList.contains('touch') ? 'Hier tippen: zurück auf die Strecke.' : 'Mit R zurück auf die Strecke.'));
}

// ---- Seitenwechsel -----------------------------------------------------------------
function show(m) {
  ohneUebersicht();
  mode = m; document.body.dataset.mode = m; paused = false; if (m !== 'home') { homeS.close(); $('hCar').hidden = $('setBox').hidden = $('edBox').hidden = true; }
  if (m !== 'edit') ed.close(); if (m !== 'race') { $('result').hidden = $('pause').hidden = true; $('hint').hidden = true; }
}
function preview() {
  dropViews(); rival = ghost = null; me = new Car(world, spec()); bot = new Bot(me, 0.9); meV = new View(spec()); meV.snap(me);
}
function menu() {
  show('menu'); $('mGoBox').prepend($('oKid')); const t = allTracks().find(x => x.id === opt.track) || TRACKS[0]; opt.track = t.id; load(t); preview(); lists(); $('tracks').querySelector('.on')?.scrollIntoView({ block: 'nearest' });
}
const thumbs = new Map();
// Startbildschirm im Fahrerlager
const homeS = new Home(stage);
const subs = () => { const t = allTracks().find(x => x.id === opt.track) || TRACKS[0]; return { go: opt.kid ? 'Kindermodus, nur lenken' : 'Los geht’s', car: spec().name, track: t.name, edit: 'Eigene Strecken bauen', set: 'Ton, Grafik, Ansicht' }; };
function home() { show('home'); dropViews(); track = null; me = null; view('main'); homeS.open(spec()); homeS.labels(subs()); homeS.select(-1); lists(); }
function view(v) { // main, car, set, edit
  homeS.view = v; if (v === 'main') $('hKid').append($('oKid')); $('home').hidden = v !== 'main'; $('hCar').hidden = v !== 'car'; $('setBox').hidden = v !== 'set'; $('edBox').hidden = v !== 'edit'; if (v === 'main' && homeS.on) homeS.labels(subs());
  if (v === 'edit') { const d = store.get('draft', null); $('eDraft').hidden = !(d?.pieces?.length > 1 && d.id === 'entwurf'); $('edSel').replaceChildren(...[...own, ...TRACKS].map(t => new Option(t.own ? t.name + ' (eigene)' : t.name, t.id))); }
}
function lists() {
  const best = store.get('best', {});
  $('tracks').replaceChildren(...allTracks().map(t => {
    const key = trackKey(t), bk = key + (opt.kid ? 'k' : ''); if (!thumbs.has(key)) { const w = new World(t); thumbs.set(key, { d: mapSvg(w, 60).d, len: w.route.total, open: w.trace.status === 'open' }); }
    const h = thumbs.get(key), b = document.createElement('button'); b.className = 'tr' + (t.id === opt.track ? ' on' : ''); b.setAttribute('aria-pressed', t.id === opt.track);
    b.innerHTML = `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="${h.d}"/></svg><span><b></b><small></small></span><em></em>`;
    b.querySelector('b').textContent = t.name; b.querySelector('small').textContent = `${(h.len / 1000).toFixed(1).replace('.', ',')} km, ${t.laps === 1 ? '1 Runde' : t.laps + ' Runden'}${h.open ? ', noch offen' : t.own ? ', eigene' : ''}`; b.querySelector('em').textContent = best[bk] ? fmt(best[bk].t) : '';
    b.onclick = () => { opt.track = t.id; saveOpt(); load(t); preview(); lists(); }; return b;
  }));
  const t = allTracks().find(x => x.id === opt.track); $('tInfo').textContent = t.info || 'Deine eigene Strecke.'; $('mDel').hidden = !t.own; $('mEdit').textContent = t.own ? 'Bearbeiten' : 'Kopie bearbeiten';
  $('carList').replaceChildren(...CARS.map(c => { const b = document.createElement('button'), an = c.id === opt.car; b.className = 'ar' + (an ? ' on' : ''); b.setAttribute('aria-pressed', an); b.innerHTML = `<img src="assets/vorschau_${c.id}.webp" alt="" width="96" height="54"><span><b>${c.name}</b><small>${c.info}</small></span>`; b.onclick = () => { if (c.id === opt.car) return; opt.car = c.id; saveOpt(); homeS.setCar(spec()); lists(); $('carList').querySelector('.on')?.focus({ preventScroll: true }); }; return b; }));
  const c = spec(); $('hName').textContent = $('mCarN').textContent = c.name; $('mCarB').src = `assets/vorschau_${c.id}.webp`; $('hInfo').textContent = c.info; $('hStats').innerHTML = [['Tempo', (c.top - 50) / 34], ['Antritt', (c.acc - 9) / 9.5], ['Haftung', (c.grip - 1.1) / 0.8]].map(([n, v]) => `<div><span>${n}</span><u><i style="width:${Math.round(v * 100)}%"></i></u></div>`).join('');
  $('rivalSel').value = opt.rival;
}

const ed = new Editor(stage, {
  toast, click: () => snd.tone(520, 0.08, 0.12), draft: t => store.set('draft', t),
  test: t => { const s = traceRoute(t.pieces); if (s.legs.length < 2) return toast('Bau zuerst ein paar Teile an den Start.'); ed.close(); startRace(t, true); },
  exit: () => home(),
  save: t => { const id = t.id === 'entwurf' ? 'e' + Date.now().toString(36) : t.id, n = { ...cleanTrack(t), id, own: true }, i = own.findIndex(x => x.id === id); i < 0 ? own.push(n) : own[i] = n; const ok = store.set('tracks', own.map(x => ({ ...x }))); opt.track = id; saveOpt(); toast(ok ? `„${n.name}“ gespeichert. Sie steht jetzt im Menü.` : 'Dein Browser lässt kein Speichern zu. Sichere den Code über „Teilen“.'); return id; }
});
const edit = t => { snd.init(); show('edit'); dropViews(); track = null; ed.open(t); };

for (const id of ['camSel', 'pCam']) { $(id).replaceChildren(...ORDER.map(k => new Option(CAMS[k], k))); $(id).onchange = e => setCam(+e.target.value); } setCam(opt.cam);
const on = (id, f) => $(id).addEventListener('click', f);
on('mGo', () => rennen(allTracks().find(t => t.id === opt.track)));
on('mEdit', () => { const t = allTracks().find(x => x.id === opt.track); edit({ ...t, name: t.own ? t.name : t.name + ' (Kopie)', pieces: t.pieces }); });
on('mNew', () => { edit({ name: 'Meine Strecke', theme: 'heide', laps: 1, pieces: [] }); $('eHelp').hidden = !!store.get('hilfe2', 0); });
on('eHelpOk', () => { $('eHelp').hidden = true; store.set('hilfe2', 1); }); on('eDraft', () => edit(store.get('draft', null)));
on('edOpen', () => { const t = allTracks().find(x => x.id === $('edSel').value); edit({ ...t, name: t.own ? t.name : t.name + ' (Kopie)', pieces: t.pieces }); });
const HB = ['go', 'car', 'track', 'edit', 'set'], HF = { go: () => rennen(allTracks().find(t => t.id === opt.track) || TRACKS[0]), car: () => view('car'), track: () => menu(), edit: () => view('edit'), set: () => view('set') };
HB.forEach((k, i) => { const b = $('h_' + k); on('h_' + k, () => { snd.init(); snd.tone(520, 0.08, 0.12); HF[k](); }); for (const n of ['pointerenter', 'focus']) b.addEventListener(n, () => homeS.select(i)); for (const n of ['pointerleave', 'blur']) b.addEventListener(n, () => homeS.select(-1)); });
on('mHome', () => home()); for (const k of ['setClose', 'edClose']) on(k, () => view('main'));
// Autoauswahl aus der Streckenauswahl heraus: danach geht es dorthin zurück
let vonStrecke = false; const carOk = () => { const m = vonStrecke; vonStrecke = false; if (m) menu(); else view('main'); }; on('hCarOk', carOk); on('mCar', () => { home(); view('car'); vonStrecke = true; });
on('mFahrt', () => { fahrt = !fahrt; ohneUebersicht(); $('mFahrt').setAttribute('aria-pressed', fahrt); $('mFahrt').textContent = fahrt ? 'Übersicht zeigen' : 'Probefahrt zeigen'; if (fahrt) preview(); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('srcBox').hidden) return void ($('srcBox').hidden = true); if (mode === 'home') return homeS.view === 'car' ? carOk() : view('main'); if (mode === 'menu') return home(); }
  if (mode !== 'home' || homeS.view !== 'main' || !/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); const i = HB.findIndex(k => document.activeElement === $('h_' + k)), n = HB.length; $('h_' + HB[i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n]).focus();
});
let delArm = 0; on('mDel', () => { if (performance.now() > delArm) { delArm = performance.now() + 3000; $('mDel').textContent = 'Wirklich löschen?'; setTimeout(() => $('mDel').textContent = 'Löschen', 3000); return; } own = own.filter(t => t.id !== opt.track); store.set('tracks', own); opt.track = TRACKS[0].id; saveOpt(); menu(); });
$('rivalSel').onchange = e => { opt.rival = e.target.value; saveOpt(); };
const back = () => { if (testing) { testing = false; dropViews(); track = null; show('edit'); ed.resume(); } else home(); };
on('pGo', () => setPause(false)); on('pRe', restart); on('pEnd', back); on('rRe', restart); on('rEnd', back); const zurueck = () => { setPause(false); if (countdown <= 0 && !me.crash && !me.finished) me.respawn(true); }; on('bMenu', () => setPause(true)); on('pReset', zurueck); on('hint', zurueck);
let intro = 0; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; const tog = (id, k, f) => { const b = $(id), u = () => document.querySelectorAll(`#${id},[data-tog=${k}]`).forEach(x => x.setAttribute('aria-pressed', opt[k])); b.dataset.tog = k; on(id, () => { opt[k] = !opt[k]; saveOpt(); u(); f(opt[k]); }); u(); };
tog('oKid', 'kid', () => { lists(); if (mode === 'home') homeS.labels(subs()); }); tog('oRetro', 'retro', v => { intro = 9; stage.edge = v ? 1 : 0; }); tog('pSnd', 'sound', v => { snd.init(); snd.setOn(v); }); tog('pMus', 'music', v => { snd.init(); snd.setMusic(v); }); tog('oHq', 'hq', v => stage.setQuality(v)); tog('oSnd', 'sound', v => { snd.init(); snd.setOn(v); }); tog('oMus', 'music', v => { snd.init(); snd.setMusic(v); });
on('oFull', () => { setzeVoll(!istVoll()).catch(() => toast('Vollbild ist hier nicht erlaubt.')); });
on('shareClose', () => $('shareBox').hidden = true);
on('shareCopy', async () => { try { await navigator.clipboard.writeText($('shareTxt').value); $('shareMsg').textContent = 'Kopiert.'; } catch { $('shareTxt').select(); $('shareMsg').textContent = 'Bitte mit Strg+C kopieren.'; } });
on('shareLoad', () => { try { ed.importCode($('shareTxt').value); $('shareBox').hidden = true; toast('Strecke geladen.'); } catch { $('shareMsg').textContent = 'Das ist kein gültiger Streckencode.'; } });
$('srcList').replaceChildren(...QUELLEN.map(([a, b, u]) => { const l = document.createElement('li'), h = document.createElement('b'), k = document.createElement('a'); h.textContent = a; k.href = u; k.target = '_blank'; k.rel = 'noopener'; k.textContent = b; l.append(h, k); return l; }));
on('oSrc', () => $('srcBox').hidden = false); on('srcClose', () => $('srcBox').hidden = true);
on('eMenuB', () => $('eMenu').hidden = !$('eMenu').hidden); on('eMenuOk', () => $('eMenu').hidden = true); for (const id of ['eNew', 'eShare', 'eExit', 'eSave', 'eTest']) on(id, () => $('eMenu').hidden = true);
addEventListener('pointerdown', () => snd.init(), { once: true });
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');

// ---- Hauptschleife -----------------------------------------------------------------
function advance(dt) {
  if (wartet) return;
  // Auftakt: das Bild beginnt in Klötzchen und wird von einer Kante zur heutigen Grafik aufgezogen
  if (intro < 3) { intro += dt; const q = Math.min(1, Math.max(0, (intro - 1.1) / 1.5)); stage.edge = opt.retro ? 1 : calm || mode !== 'home' ? 0 : 1 - q * q * (3 - 2 * q); if (mode !== 'home') intro = 9; }
  if (mode === 'home') { homeS.frame(dt); if (homeS.on) { snd.car(null, false); snd.tick(); stage.render(dt, homeS.focus, 48); } return; }
  if (mode === 'edit') { ed.frame(); stage.render(dt, ed.ctl.target, 420); return; }
  if (mode === 'menu' && !fahrt) { meV.g.visible = false; uebersicht(); snd.car(null, false); snd.tick(); stage.render(dt, ueb.z, 420); return; }
  if (!paused) {
    if (mode === 'race' && countdown > 0) {
      countdown -= dt; const n = Math.ceil(countdown); if (n < lastBeep && n <= 3) { lastBeep = n; if (n > 0) { say(String(n), 1); snd.tone(440, 0.18, 0.2, 'square'); } else { say('Los!', 0.9, 'go'); snd.tone(880, 0.5, 0.2, 'square'); } }
      if (countdown > 0) { const i = readInput(); me.throttle = i.throttle; }
    }
    if (mode === 'menu' || countdown <= 0) acc += dt;
    while (acc >= DT) {
      acc -= DT;
      if (mode === 'menu') { me.step(bot.input()); if (me.events.some(e => e.k === 'respawn')) bot.seek(); me.events.length = 0; if (me.finished) { me.reset(); bot.i = 0; meV.b = null; } meV.snap(me); continue; }
      const i = me.finished ? { throttle: 0, brake: V.dot(me.v, me.f) > 1 ? 0.5 : 0, steer: 0 } : helper ? helper.drive(readInput().steer) : readInput(); me.step(i); 
      if (!me.finished && rec.length < 9 * 20 * 600 && (me.sn = (me.sn || 0) + 1) % 6 === 1) rec.push(...me.p.map(x => Math.round(x * 100)), ...me.f.map(x => Math.round(x * 100)), ...me.u.map(x => Math.round(x * 100)));
      handle(me); meV.snap(me);
      if (rival) { rival.step(bot.input()); if (rival.events.some(e => e.k === 'respawn')) bot.seek(); rival.events.length = 0; rivV.snap(rival); }
    }
    const al = acc / DT; meV.draw(al, me, dt); rivV?.draw(al, rival, dt);
    if (ghost) { // Aufzeichnung läuft mit 20 Hz ab Startsignal
      const q = Math.min((me.sn || 0) / 6, ghost.d.length / 9 - 2), k = Math.max(0, Math.floor(q)), G = o => [0, 1, 2].map(j => ghost.d[k * 9 + o + j] / 100), H = o => [0, 1, 2].map(j => ghost.d[(k + 1) * 9 + o + j] / 100);
      ghV.a = { p: G(0), f: G(3), u: G(6) }; ghV.b = { p: H(0), f: H(3), u: H(6) }; if (V.len(V.sub(ghV.a.p, ghV.b.p)) > 8) ghV.a = ghV.b; ghV.draw(Math.min(1, Math.max(0, q - k)), null, dt); ghV.g.visible = V.len(V.sub(ghV.b.p, me.p)) > 2.5;
    }
    effects(me, dt); FX.step(dt);
    if (mode === 'race') { meV.g.visible = opt.cam !== 2 || !!me.crash || me.sturz; drv.step(V.dot(me.v, me.f), me.finished ? 0 : me.throttle, me.brake, me.ground, dt); chase(meV, me, dt, opt.cam); hud(dt); if (endT > 0 && (endT -= dt) <= 0) { $('result').hidden = false; $('rRe').focus(); } } else showCam(meV, stage.time);
  }
  snd.car(me, mode === 'race' && !paused, drv, opt.cam === 4 && !me?.crash && !me?.sturz); snd.tick(); stage.render(dt, meV?.pos);
}
let last = performance.now(), slow = 0;
function loop(n) {
  const raw = (n - last) / 1000, dt = Math.min(0.05, raw); last = n; advance(dt);
  // Bei dauerhaft niedriger Bildrate einmalig auf einfache Grafik wechseln
  if (opt.hq && mode === 'race' && raw < 0.5) { slow = raw > 0.032 ? slow + raw : Math.max(0, slow - raw * 2); if (slow > 4) { opt.hq = false; $('oHq').setAttribute('aria-pressed', false); stage.setQuality(false); toast('Grafik vereinfacht, damit es flüssig läuft. Im Menü umstellbar.'); } }
  if (!window.__stop) requestAnimationFrame(loop);
}
home(); $('boot').remove();
window.__game = { daumen, home, homeS, view, endIntro() { intro = 9; stage.edge = 0; }, setCam, snd, get drv() { return drv; }, get view() { return meV; }, advance, startRace, restart, edit, ed, menu, get helper() { return helper; }, stage, keys, get me() { return me; }, get mode() { return mode; }, opt, TRACKS, Bot, skip() { countdown = 0.001; } };
requestAnimationFrame(loop);
