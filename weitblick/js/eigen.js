// Eigenes Fahrzeugmodell: GLB-Datei vom Gerät öffnen. Sie bleibt in diesem Browser (IndexedDB), nichts wird hochgeladen.
// Angaben stehen in der Datei (extras.weitblick): wie = Messwerte welches Autos, achsen, spur, nabe, rad. Knoten koerper, rad_v, rad_h.
import * as THREE from 'three';
import { liesGlb, modellspeicher, zahl } from '../../car_driving_common/js/modell-datei.js';
import { luft } from './szene.js';
import { AUTOS } from './energie.js';
const { gemerkt, merken, vergessen } = modellspeicher('weitblick');
export { gemerkt, merken, vergessen };
export async function lese(daten) {
  const g = await liesGlb(daten);
  const x = g.parser.json.extras?.weitblick, T = n => g.scene.getObjectByName(n); if (!x || !T('koerper') || !T('rad_v') || !T('rad_h')) throw Error('Der Datei fehlen die Angaben für dieses Spiel. Nimm bitte ID7_Weitblick.glb.');
  const li = { value: new THREE.Vector4() }, mats = new Map(), heck = [], auto = AUTOS.find(a => a.id === x.wie)?.id || 'kranich';
  const mat = o => { if (!mats.has(o)) { const n = o.clone(); if (n.transparent) n.depthWrite = false; if (/^glas|scheinwerferglas/.test(n.name)) n.side = THREE.FrontSide; if (n.name === 'licht_heck' || n.name === 'logo_hinten') { n.userData.e = n.emissiveIntensity; heck.push(n); } if (n.name === 'blinker_h') luft(n, s => { s.uniforms.uBl = li; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSx=position.x;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSx;uniform vec4 uBl;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.34,.01)*3.*(vSx>0.?uBl.y:uBl.z);'); }, 'eigenblink'); else luft(n, null, 'eigen'); mats.set(o, n); } return mats.get(o); };
  const kopie = n => { const k = T(n).clone(true); k.traverse(q => { if (!q.isMesh) return; const a = q.material; q.material = mat(a); q.castShadow = !a.transparent; q.receiveShadow = true; }); return k; };
  return { wie: auto, name: String(x.name || 'Eigenes Modell').replace(/[<>&"]/g, '').slice(0, 20), achsen: [zahl(x.achsen?.[0], 0.5, 3, 1.5), zahl(x.achsen?.[1], -3, -0.5, -1.5)], spur: zahl(x.spur, 0.4, 1.2, 0.79), nabe: zahl(x.nabe, 0.2, 0.6, 0.35), R: zahl(x.rad, 0.2, 0.6, 0.35), koerper: () => kopie('koerper'), rad: v => kopie(v ? 'rad_v' : 'rad_h'), licht(b, l, r) { li.value.set(b, l, r, 0); for (const m of heck) m.emissiveIntensity = m.userData.e * (b ? 2 : 0.8); } };
}
