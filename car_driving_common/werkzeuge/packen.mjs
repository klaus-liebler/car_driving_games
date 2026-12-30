// Stellt ein Spiel samt Bibliothek zum Veröffentlichen zusammen: node car_driving_common/werkzeuge/packen.mjs [spiel ...]
// Ergebnis: dist/<spiel>/, ein eigenständiger Ordner ohne Werkzeuge und Tests. Die Quellen bleiben unverändert.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), CO = path.join(W, 'car_driving_common'), ALLE = ['ueberschlag', 'peakpower', 'weitblick'], wahl = process.argv.slice(2);
for (const s of wahl) if (!ALLE.includes(s)) { console.error('Unbekanntes Spiel: ' + s + '. Möglich: ' + ALLE.join(', ')); process.exit(1); }
const alleDateien = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? alleDateien(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const spiel of wahl.length ? wahl : ALLE) {
  const von = path.join(W, spiel), nach = path.join(W, 'dist', spiel), lege = (rel, inhalt) => { const z = path.join(nach, rel); fs.mkdirSync(path.dirname(z), { recursive: true }); fs.writeFileSync(z, inhalt); };
  fs.rmSync(nach, { recursive: true, force: true }); let js = '';
  for (const f of ['index.html', 'style.css', 'js', 'assets'].flatMap(n => { const p = path.join(von, n); return fs.statSync(p).isDirectory() ? alleDateien(p) : [p]; })) {
    const rel = path.relative(von, f); if (/\.glb$/i.test(f)) throw Error('Fahrzeugmodell gehört nicht ins veröffentlichte Spiel: ' + rel);
    if (f.endsWith('.js')) { const t = fs.readFileSync(f, 'utf8'); js += t; lege(rel, t.replaceAll('../../car_driving_common/', '../common/')); } else lege(rel, fs.readFileSync(f));
  }
  // Nur die Module mitnehmen, die das Spiel braucht, auch mittelbar
  const offen = [...js.matchAll(/car_driving_common\/js\/([\w-]+\.js)/g)].map(m => m[1]), da = new Set();
  while (offen.length) { const n = offen.pop(); if (da.has(n)) continue; da.add(n); const t = fs.readFileSync(path.join(CO, 'js', n), 'utf8'); lege('common/js/' + n, t); offen.push(...[...t.matchAll(/from '\.\/([\w-]+\.js)'/g)].map(m => m[1])); }
  // Gemeinsame Bilder laut Liste GEMEINSAM im Spiel; die kleinen Fassungen nur, wenn das Spiel eigene kleine Bilder hat
  const liste = js.match(/const GEMEINSAM = \[([^\]]*)\]/), bilder = liste ? [...liste[1].matchAll(/'([^']+)'/g)].map(m => m[1]) : [], klein = fs.existsSync(path.join(von, 'assets/klein'));
  for (const n of bilder) for (const k of klein ? ['', 'klein/'] : ['']) lege(`common/assets/${k}${n}.webp`, fs.readFileSync(path.join(CO, 'assets', k + n + '.webp')));
  const L = alleDateien(nach); console.log(`dist/${spiel}: ${L.length} Dateien, ${(L.reduce((s, f) => s + fs.statSync(f).size, 0) / 1e6).toFixed(1)} MB, Module: ${[...da].sort().join(', ')}`);
}
