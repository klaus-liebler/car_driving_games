// Eigene 3D-Modelle: GLB-Datei vom Gerät lesen und im Browser merken (IndexedDB). Nichts wird hochgeladen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const GRENZE = 80e6;

// Speicher im Browser; kann gesperrt sein, dann gilt das Modell nur für diesen Besuch. name: Datenbank des Spiels, nie ändern
export function modellspeicher(name) {
  const db = (art, f) => new Promise((ja, nein) => { const o = indexedDB.open(name, 1); o.onupgradeneeded = () => o.result.createObjectStore('modell'); o.onerror = () => nein(o.error); o.onsuccess = () => { const t = o.result.transaction('modell', art), q = f(t.objectStore('modell')); t.oncomplete = () => { o.result.close(); ja(q.result); }; t.onerror = t.onabort = () => { o.result.close(); nein(t.error); }; }; });
  return {
    async gemerkt() { try { return await db('readonly', s => s.get('eigen')) || null; } catch { return null; } },
    async merken(d) { try { await db('readwrite', s => s.put(d, 'eigen')); return true; } catch { return false; } },
    async vergessen() { try { await db('readwrite', s => s.delete('eigen')); } catch { } }
  };
}

// Datei prüfen und laden. Verweise auf fremde Adressen in der Datei werden nicht verfolgt.
export async function liesGlb(daten) {
  if (daten.byteLength > GRENZE) throw Error('Die Datei ist größer als 80 MB. Bitte eine kleinere nehmen.');
  if (daten.byteLength < 20 || new DataView(daten).getUint32(0, true) !== 0x46546c67) throw Error('Das ist keine GLB-Datei. Das Spiel braucht ein Modell im Format GLB.');
  const m = new THREE.LoadingManager(); m.setURLModifier(u => /^(blob|data):/.test(u) ? u : 'data:,'); const L = new GLTFLoader(m); L.register(p => { p.textureLoader = new THREE.TextureLoader(m); return { name: 'eigene_bilder' }; });
  try { return await L.parseAsync(daten, ''); } catch (e) { console.warn(e); throw Error('Diese GLB-Datei lässt sich nicht lesen. Komprimierte Modelle (Draco, Meshopt) gehen nicht.'); }
}
export const zahl = (v, a, b, sonst) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : sonst;
