// Prüfungen aller Spiele ohne Browser: npm test
import { spawnSync } from 'child_process'; import path from 'path'; import { fileURLToPath } from 'url'; import { glatt, rand } from '../js/mathe.js';
const W = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); let schlecht = 0; const melde = (n, gut, info = '') => { console.log(gut ? 'ok  ' : 'FAIL', n, info); if (!gut) schlecht++; };
const lauf = (datei, ...arg) => { const r = spawnSync(process.execPath, [path.join(W, datei), ...arg], { encoding: 'utf8', maxBuffer: 1e8 }); return { gut: r.status === 0, t: r.stdout || '', f: r.stderr }; };
const z = rand(7); melde('Zufallsfolge unverändert', [z(), z(), z()].map(v => v.toFixed(6)).join() === '0.011705,0.061958,0.976908');
melde('Weiche Stufe steigend und fallend', glatt(0, 1, 0.5) === 0.5 && glatt(1, 0, 0.25) === 0.84375 && glatt(1, 0, 2) === 0);
{ const r = lauf('ueberschlag/test-strecken.mjs'), n = (r.t.match(/ true .*resets 0 /g) || []).length; melde('Überschlag: Testfahrten', r.gut && n >= 130 && !/ false |ERR/.test(r.t), n + ' ohne Zurücksetzen'); }
{ const r = lauf('ueberschlag/test-gelaende.mjs'); melde('Überschlag: Gelände', r.gut && !/FAIL/.test(r.t)); }
for (const i of ['0', '1', '2']) { const r = lauf('peakpower/werkzeuge/t3.mjs', i), n = (r.t.match(/\| gipfel /g) || []).length; melde('Peak Power: ' + (r.t.split(' ')[0] || i), r.gut && n >= 5, n + ' Fahrzeuge am Gipfel (mindestens 5)'); }
for (const t of ['energie', 'fahrt', 'gel', 'netz', 'rampe', 'ruck']) { const r = lauf(`weitblick/werkzeuge/${t}.test.mjs`); melde('Weitblick: ' + t, r.gut, r.gut ? '' : r.f.slice(-300)); }
process.exit(schlecht ? 1 : 0);
