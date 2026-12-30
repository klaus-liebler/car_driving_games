// Bilder laden und zu Texturen machen
import * as THREE from 'three';
// Ort eines Bildes: gemeinsame liegen in der Bibliothek, alle anderen im Ordner assets/ des Spiels. klein: halbe Auflösung
export const bildort = (n, gemeinsam = [], klein = false) => { const p = (klein ? 'klein/' : '') + n + '.webp'; return gemeinsam.includes(n) ? new URL('../assets/' + p, import.meta.url).href : 'assets/' + p; };
export const himmelsbild = t => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapT = THREE.ClampToEdgeWrapping; };
export const randlos = t => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; };
export const modellbild = t => { t.flipY = false; };
// Bild in A[n] ablegen. Gibt es die Textur schon, wird nur ihr Bild getauscht, Materialien behalten sie
export function setzeTextur(A, n, bild, { srgb = false, ani = 8, form } = {}) {
  let t = A[n]; if (t) t.dispose(); else { t = A[n] = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; form?.(t); }
  t.image = bild; t.anisotropy = ani; t.needsUpdate = true; return t;
}
// Texturstapel, damit ein Material mehrere Böden mischen kann. ort: Name -> Adresse. Gibt Ladeaufgaben und den Abschluss zurück
export function stapel(A, name, lagen, ort, { S = 1024, srgb = false, ani = 8 } = {}) {
  const L = new THREE.ImageLoader(), d = new Uint8Array(S * S * 4 * lagen.length);
  const jobs = lagen.map((n, k) => async () => { const im = await L.loadAsync(ort(n)), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, S, S); d.set(g.getImageData(0, 0, S, S).data, k * S * S * 4); });
  const fertig = () => { let t = A[name]; if (t) { t.dispose(); t.image = { data: d, width: S, height: S, depth: lagen.length }; } else { t = A[name] = new THREE.DataArrayTexture(d, S, S, lagen.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; if (srgb) t.colorSpace = THREE.SRGBColorSpace; } t.anisotropy = ani; t.needsUpdate = true; };
  return { jobs, fertig };
}
export const ladeJson = async (A, n) => { const r = await fetch('assets/' + n + '.json'); if (!r.ok) throw Error(n); A[n] = await r.json(); };
// Alle Aufgaben zugleich; fehlt eine Datei, läuft das Spiel weiter. Ergebnis: true, wenn alles da ist
export async function alle(jobs, fort) { let n = 0, gut = true; await Promise.all(jobs.map(j => j().catch(e => { console.warn('Datei fehlt:', e?.message || String(e)); gut = false; }).then(() => fort(++n / jobs.length)))); return gut; }
