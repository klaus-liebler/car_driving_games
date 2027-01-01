// Lädt Fototexturen, Himmel, Pflanzen und Felsen
import * as THREE from 'three';
import { alle, bildort, himmelsbild, ladeJson, modellbild, randlos, setzeTextur, stapel } from '../../car_driving_common/js/texturen.js';
const GEMEINSAM = ['wiese', 'wald', 'fels', 'schnee', 'schrofen', 'schindel', 'himmel_wolken', 'himmel_klar', 'himmel_abend']; // liegen in car_driving_common/assets
export const QUELLEN = [
  ['Böden, Fels, Schnee, Himmel, Tannen, Kräuter, Steine, Totholz, Holz, Schindeln und Mauerwerk der Hütten', 'Poly Haven, CC0. Für das Spiel vereinfacht, farblich angepasst und zu Bildtafeln verarbeitet.', 'https://polyhaven.com/license'],
  ['Triceratops, Stegosaurus, Brachiosaurus, Velociraptor', 'mint.gg, CC0, als bewegliche Modelle aus dem Projekt dinosaur-game-mint. Vereinfacht, eigene Bewegungen.', 'https://github.com/sabertoothlyon/dinosaur-game-mint'],
  ['Tyrannosaurus', '„TRex PD“ von PAndras, CC BY 4.0. Vereinfacht, mit eigenen Bewegungen.', 'https://sketchfab.com/3d-models/1c7266374504408891d386aad9289079'],
  ['Parasaurolophus', '„parasaurolophus“ von dinomaster, CC BY 4.0. Vereinfacht, mit eigenen Bewegungen.', 'https://sketchfab.com/3d-models/5d6fded2e3544cc2a6ba1d647a6d8620'],
  ['Wanderer, Kühe, Schafe, Ziegen und Hunde', 'Microsoft Rocketbox, Copyright (c) 2020 Microsoft, MIT-Lizenz. Für das Spiel vereinfacht, Wanderer mit eigenen Rucksäcken, Tiere mit eigenen Bewegungen.', 'https://github.com/microsoft/Microsoft-Rocketbox'],
  ['Wolkenkehren und Wolkenpass: Höhendaten', 'U.S. Geological Survey, 3D Elevation Program, gemeinfrei. Für das Spiel vereinfacht.', 'https://www.usgs.gov/3d-elevation-program'],
  ['Wolkenkehren und Wolkenpass: Straßenverlauf', '© OpenStreetMap-Mitwirkende, über Overture Maps, Open Database License (ODbL).', 'https://www.openstreetmap.org/copyright'],
  ['Fahrgeräusche', 'Aufnahmen von freesound.org (Sammlung FSD50K), neu zusammengesetzt. CC0: SpliceSound, JoneagleX, Anthousai, hintringer, TicAshfield, SoundsForHim, aglinder, markbolden, mamos2, JarredGibb, suspensiondigital, domestophonics, Adam_N, nilbul, Inkahootz81, marcuspun und andere. CC BY 3.0: „Eze_Beach_splashing_feet“ von hadders, bearbeitet.', 'https://huggingface.co/datasets/Fhrozen/FSD50k'],
  ['Technik', 'Three.js, MIT-Lizenz', 'https://threejs.org']
];
export const A = {};
const FARBE = ['moos', 'grau', 'block', 'stamm', 'stumpf', 'rinde', 'bohlen', 'schindel', 'mauer', 'bretter'], FIGUREN = ['w1', 'w2', 'w3', 'm1', 'm2', 'm3', 'kuh1', 'kuh2', 'schaf1', 'ziege1', 'ziege2', 'hund1', 'hund2'], TAFEL = ['ast', 'tannen_fern', 'kraut'], HIMMEL = ['himmel_wolken', 'himmel_klar', 'himmel_abend'];
// Alle Bilder liegen doppelt vor: assets/ in voller, assets/klein/ in halber Auflösung für ältere Geräte.
// Ein zweiter Aufruf tauscht nur die Bilder aus, die Texturobjekte in den Materialien bleiben dieselben.
export async function lade(lagen, fortschritt, klein) {
  const L = new THREE.ImageLoader(), jobs = [], ani = klein ? 2 : 8, ort = n => bildort(n, GEMEINSAM, klein); A.klein = klein;
  const tex = (n, srgb, form) => jobs.push(async () => { setzeTextur(A, n, await L.loadAsync(ort(n)), { srgb, ani, form }); });
  for (const n of FARBE) { const f = ['rinde', 'bohlen', 'schindel', 'mauer', 'bretter'].includes(n) ? null : modellbild; tex(n, true, f); tex(n + '_n', false, f); }
  for (const n of FIGUREN) tex('fig_' + n, true, t => { modellbild(t); randlos(t); });
  for (const n of TAFEL) tex(n, true, randlos);
  for (const n of HIMMEL) tex(n, false, himmelsbild);
  tex('sperber_lack', true, null); for (const n of ['felsen', 'tannen', 'wesen', 'figuren', 'sperber']) if (!A[n] && !A[n + 'N']) jobs.push(() => ladeJson(A, n));
  // Bodenlagen als Texturstapel, damit ein Material alle Untergründe mischen kann
  const S = klein ? 512 : 1024, B = [stapel(A, 'boden', lagen, ort, { S, ani, srgb: true }), stapel(A, 'bodenN', lagen, n => ort(n + '_n'), { S, ani })]; for (const b of B) jobs.push(...b.jobs);
  if (!await alle(jobs, fortschritt)) A.fehler = true; for (const b of B) b.fertig();
}
