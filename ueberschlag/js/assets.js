// Lädt Fototexturen, Himmel, Pflanzen und Felsen. Quellen stehen in QUELLEN.
import { alle, bildort, himmelsbild, ladeJson, setzeTextur } from '../../car_driving_common/js/texturen.js';
import * as THREE from 'three';
const GEMEINSAM = ['asphalt', 'asphalt_n', 'beton', 'wiese_a']; // liegen in car_driving_common/assets
export const QUELLEN = [
  ['Texturen, Himmel, Bäume, Gras und Felsen', 'Poly Haven, CC0', 'https://polyhaven.com/license'],
  ['Auto „Habicht“: nach „Car Concept“', 'Khronos Group, nach einem Modell von Unity Fan, CC BY 4.0. Vereinfacht, umlackiert, Logos entfernt.', 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept'],
  ['Technik', 'Three.js, MIT-Lizenz', 'https://threejs.org']
];
export const A = {};
const COLOR = ['asphalt', 'beton', 'wiese_a', 'wiese_b', 'wiese_c', 'salz', 'fels', 'stein_a', 'stein_b', 'trees1', 'trees2', 'grass'];
const DATA = [...COLOR.map(n => n + '_n'), 'sky_heide', 'sky_salz', 'sky_nacht'];
export async function loadAssets(progress) {
  const L = new THREE.ImageLoader(), jobs = [...COLOR, ...DATA].map(n => async () => { setzeTextur(A, n, await L.loadAsync(bildort(n, GEMEINSAM)), { srgb: COLOR.includes(n), form: n.startsWith('sky') ? himmelsbild : null }); });
  for (const n of ['steine', 'auto_habicht']) jobs.push(() => ladeJson(A, n));
  await alle(jobs, progress);
}
