// Eigenes 3D-Modell als Fahrzeug: Der Spieler öffnet eine GLB-Datei von seinem Gerät. Sie bleibt im Browser (IndexedDB), nichts wird hochgeladen.
// Angaben zum Fahrwerk darf die Datei selbst mitbringen (extras.peakpower); Knoten rad_v, rad_h, bremse_v, bremse_h sind Räder der linken Seite um die Nabe.
import * as THREE from 'three';
import { liesGlb, modellspeicher, zahl as zwischen } from '../../car_driving_common/js/modell-datei.js';
import { luft } from './welt.js';

const VOR = { acc: 9.4, kw: 58, vmax: 20, akku: 3.5, hub: 0.32, rad: 0.42, griff: 1.02, eis: 1, watt: 0.65, hinten: 0.2, l: 1.35, b: 0.82, hoch: 1.6, ue: 0.6, tiefer: 0, farbe: 0xffffff };
const RAHMEN = { acc: [7, 12], kw: [40, 75], vmax: [12, 25], akku: [2, 4.5], hub: [0.2, 0.55], rad: [0.25, 0.7], griff: [0.8, 1.15], eis: [0.8, 2.4], watt: [0.3, 1.1], hinten: [0, 0.7], l: [0.8, 2.4], b: [0.5, 1.2], hoch: [0.9, 3], ue: [0.2, 1.2], tiefer: [0, 0.25], farbe: [0, 0xffffff] };
const text = (v, n, d) => typeof v === 'string' && v.trim() ? v.replace(/[<>&"]/g, '').trim().slice(0, n) : d, zahl = (v, [a, b], d) => zwischen(v, a, b, d);

const { gemerkt, merken, vergessen } = modellspeicher('peakpower');
export { gemerkt, merken, vergessen };

export async function lese(daten, datei = '') {
  const g = await liesGlb(daten);
  const szene = g.scene, roh = g.parser.json.extras?.peakpower, x = roh && typeof roh === 'object' ? roh : {}, s = { id: 'eigen' }, qb = /^https:\/\/[\w.-]+\//.test(x.link || '') ? x.link : null; let dreiecke = 0;
  szene.traverse(o => { if (o.isMesh) dreiecke += (o.geometry.index || o.geometry.attributes.position).count / 3; }); if (!dreiecke) throw Error('In der Datei steckt kein 3D-Modell.'); if (dreiecke > 1.5e6) throw Error('Das Modell ist zu fein für das Spiel (über 1,5 Millionen Dreiecke).');
  szene.updateMatrixWorld(true); const teil = n => szene.getObjectByName(n), eigene = !!(teil('rad_v') && teil('rad_h')), bx = new THREE.Box3().setFromObject(szene), d = bx.getSize(new THREE.Vector3());
  // Ohne Angaben: längste Seite nach vorn, auf Fahrzeuglänge bringen, Fahrwerk aus den Maßen schätzen
  const lage = { k: 1, dreh: 0, x: 0, y: 0, z: 0 }; let g0 = VOR; if (!x.v) { lage.dreh = d.x > d.z ? Math.PI / 2 : 0; const lang = Math.max(d.x, d.z), breit = Math.min(d.x, d.z); lage.k = lang > 2.5 && lang < 6.5 ? 1 : 4.4 / lang; const w = breit * lage.k; g0 = { ...VOR, l: lang * lage.k * 0.3, b: w / 2 - 0.14, hoch: d.y * lage.k, ue: lang * lage.k * 0.19 }; const c = bx.getCenter(new THREE.Vector3()); lage.x = c.x; lage.z = c.z; lage.y = bx.min.y; }
  for (const k in RAHMEN) s[k] = zahl(x[k], RAHMEN[k], zahl(g0[k], RAHMEN[k], VOR[k])); s.xs = [s.l, -s.l]; if (Array.isArray(x.haube) && x.haube.length === 2) s.haube = [zahl(x.haube[0], [0.2, 2.5], 0.9), zahl(x.haube[1], [-1, 3], 0.6)];
  if (x.v) { lage.z = zahl(x.mitte, [-5, 5], 0); lage.nabe = zahl(x.nabe, [0, 1], s.rad); lage.hoeher = zahl(x.hoeher, [0, 0.4], 0); }
  s.name = text(x.name, 18, text(datei.replace(/\.glb$/i, '').replace(/[_-]+/g, ' '), 14, 'Eigenes')); s.art = text(x.art, 40, 'Eigenes Modell'); s.info = text(x.info, 220, 'Dein eigenes Modell auf einem gutmütigen Allradfahrwerk.'); s.quelle = text(x.quelle, 200, text(g.asset?.copyright, 200, '')); s.link = qb; s.modell = { szene, lage, eigene }; return s;
}

export function baueEigen(spec, geist) {
  const { szene, lage, eigene } = spec.modell, g = new THREE.Group(), li = { value: 1 }, mats = new Map(); let gm = null;
  const mat = m => { if (geist) return gm ||= new THREE.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.2, depthWrite: false }); if (!mats.has(m)) { const n = m.isMeshStandardMaterial ? m.clone() : new THREE.MeshStandardMaterial({ color: m.color || 0xffffff, map: m.map || null, roughness: 0.6 }); n.userData = { key: 'eigen' + mats.size }; if (n.transparent) n.depthWrite = false; mats.set(m, luft(n, s => { s.uniforms.uLi = li; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLi;').replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );directLight.color*=uLi;')); })); } return mats.get(m); };
  const kopie = (o, p) => { const k = o.clone(true); k.traverse(q => { if (!q.isMesh) return; const m = Array.isArray(q.material) ? q.material[0] : q.material; if (q.geometry.groups.length && Array.isArray(q.material)) q.material = q.material.map(mat); else q.material = mat(m); q.castShadow = !geist && !m.transparent; q.receiveShadow = !geist; }); p.add(k); return k; };
  const kasten = new THREE.Group(); g.add(kasten); const raeder = [], NR = /^(rad|bremse)_[vh]$/, ruhe = spec.hub * 0.58;
  const innen = new THREE.Group(); innen.position.set(-lage.x, -lage.y, -lage.z); for (const o of szene.children) if (!eigene || !NR.test(o.name)) kopie(o, innen); kasten.add(innen); kasten.scale.setScalar(lage.k); kasten.rotation.y = lage.dreh;
  // Karosserie so hoch, dass die Räder in Ruhe in den Radhäusern sitzen; ohne eigene Räder steht das ganze Modell auf dem Boden
  kasten.position.y = 0.12 - ruhe - (eigene ? lage.nabe - lage.hoeher : spec.rad);
  if (eigene) for (const z of spec.xs) for (const q of [-1, 1]) { const n = new THREE.Group(), l = new THREE.Group(), d = new THREE.Group(), s = new THREE.Group(), a = z > 0 ? 'v' : 'h'; n.add(l); l.add(s); s.scale.x = -q; s.add(d); kopie(szene.getObjectByName('rad_' + a), d); const b = szene.getObjectByName('bremse_' + a); if (b) kopie(b, s); g.add(n); raeder.push({ q, z, n, l, d }); }
  const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  g.userData = { li, raeder, panel: null, stelle(p, u, f, rad) { Y.fromArray(u); Z.fromArray(f); X.crossVectors(Y, Z); g.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); g.position.fromArray(p); raeder.forEach((w, i) => { const r = rad[i]; w.n.position.set(-w.q * spec.b, 0.12 - r.len, w.z); w.l.rotation.y = -(r.w || 0); w.d.rotation.x = r.dreh; }); } };
  return g;
}
