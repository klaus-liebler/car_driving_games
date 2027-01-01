// Lädt Fototexturen, Himmel, Pflanzen und Felsen. Quellen stehen in QUELLEN.
import { alle, bildort, himmelsbild, ladeJson, setzeTextur } from '../../car_driving_common/js/texturen.js';
import * as THREE from 'three';
const GEMEINSAM = ['asphalt', 'asphalt_n', 'beton', 'wiese_a']; // liegen in car_driving_common/assets
export const QUELLEN = [
  ['Texturen, Himmel, Bäume, Gras und Felsen', 'Poly Haven, CC0', 'https://polyhaven.com/license'],
  ['Auto „Habicht“: nach „Car Concept“', 'Khronos Group, nach einem Modell von Unity Fan, CC BY 4.0. Vereinfacht, umlackiert, Logos entfernt.', 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept'],
  ['Auto „Donnerkeil“: nach „Fictional supercar V12 Goblin“', 'ollitei, CC BY 4.0, aus dem Spiel Stunt Rally. Umlackiert und vereinfacht. Reifen und Felgen auch am „Zitteraal“.', 'https://sketchfab.com/3d-models/fictional-supercar-v12-goblin-0a20e49ad5774d778567cb5c3f345786'],
  ['Auto „Kiesel“: Buggy', 'greyoxide, CC BY, bearbeitet von CryHam für Stunt Rally. Umlackiert, verkleinert, vereinfacht.', 'https://www.blendswap.com/blends/view/18430'],
  ['Auto „Brocken“: nach „Drunk Monster Truck“', 'aleksandr.yatsenco, CC BY 4.0, bearbeitet von CryHam für Stunt Rally. Umlackiert, verkleinert.', 'https://sketchfab.com/3d-models/drunk-monster-truck-82b67c22d68343d399439342ab935e0a'],
  ['Auto „Zitteraal“: nach „Sci-Fi Vehicle 012“', 'Unity Fan, CC0, aus dem Spiel Stunt Rally. Um Räder ergänzt.', 'https://sketchfab.com/3d-models/free-sci-fi-vehicle-012-01-public-domain-cc0-be5907569dec439881bcaf91284de555'],
  ['Technik', 'Three.js, MIT-Lizenz', 'https://threejs.org']
];
export const A = {};
const COLOR = ['asphalt', 'beton', 'wiese_a', 'wiese_b', 'wiese_c', 'salz', 'fels', 'stein_a', 'stein_b', 'trees1', 'trees2', 'grass'];
const DATA = [...COLOR.map(n => n + '_n'), 'sky_heide', 'sky_salz', 'sky_nacht'];
const AUTOS = ['kiesel', 'donnerkeil', 'zitteraal', 'brocken', 'kapriole'].map(n => 'auto_' + n);
const LACK = ['donnerkeil_t', 'donnerkeil_l', 'reifen', 'kiesel_t', 'kiesel_ao', 'kiesel_rad', 'brocken_t', 'brocken_lack', 'brocken_rad'].map(n => 'auto_' + n), LACK_N = ['auto_reifen_n', 'auto_brocken_rad_n'];
export async function loadAssets(progress) {
  const L = new THREE.ImageLoader(), jobs = [...COLOR, ...DATA, ...LACK, ...LACK_N].map(n => async () => { setzeTextur(A, n, await L.loadAsync(bildort(n, GEMEINSAM)), { srgb: COLOR.includes(n) || LACK.includes(n), form: n.startsWith('sky') ? himmelsbild : null }); });
  for (const n of ['steine', 'auto_habicht', ...AUTOS]) jobs.push(() => ladeJson(A, n));
  await alle(jobs, progress);
}
