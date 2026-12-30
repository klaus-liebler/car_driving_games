// Testserver mit Browser für die Prüfskripte der Spiele. Braucht einmalig "npm install" und "npx playwright install chromium" im Hauptordner (oder CHROMIUM=Pfad zu einem vorhandenen).
// open(seite, spielordner): liefert die Seite unter / und den Spielordner darunter; Three.js kommt aus node_modules, die Bibliothek von nebenan.
// Bilder der Prüfskripte landen in /tmp, unter Windows also in C:\tmp.
import { createRequire } from 'module'; import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), { chromium } = createRequire(import.meta.url)('playwright');
const T = { js: 'text/javascript', mjs: 'text/javascript', html: 'text/html', css: 'text/css', json: 'application/json', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };
fs.mkdirSync('/tmp', { recursive: true });
// index.html eines Spiels für den Test ohne Internet: Three.js lokal, keine Webschriften
export function testseite(spiel) {
  const z = path.join('/tmp', 'seite_' + path.basename(spiel) + '_' + process.pid + '.html');
  fs.writeFileSync(z, fs.readFileSync(path.join(spiel, 'index.html'), 'utf8').replaceAll('https://cdn.jsdelivr.net/npm/three@0.180.0/', '/three/').replace(/<link rel="stylesheet" href="https[^>]*>/, '')); process.on('exit', () => fs.rmSync(z, { force: true })); return z;
}
export async function open(page, root) {
  const srv = http.createServer((q, r) => {
    const u = decodeURI(q.url).split('?')[0], f = u === '/' ? page : u.startsWith('/three/') ? path.join(WURZEL, 'node_modules', u) : u.startsWith('/car_driving_common/') ? path.join(WURZEL, u) : path.join(root, u);
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0, '127.0.0.1');
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--max-old-space-size=8000'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('console', m => /error|warn/i.test(m.type()) && console.log(m.type(), m.text().slice(0, 600))); p.on('pageerror', e => console.log('PAGEERR', e.stack?.slice(0, 600)));
  return { p, port: srv.address().port, close: async () => { await b.close(); srv.close(); } };
}
