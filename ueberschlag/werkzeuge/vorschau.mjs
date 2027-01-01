// Vorschaubilder der Autos für die Auswahlliste: assets/vorschau_<id>.webp, freigestellt. Nach jeder Änderung an Modell, Farbe oder Autoliste neu laufen lassen.
// Aufruf: node werkzeuge/vorschau.mjs   (braucht Playwright; THREE_DIR = Ordner mit three@0.180.0, sonst lädt es vom CDN)
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const hier = path.dirname(fileURLToPath(import.meta.url)), wurzel = path.join(hier, '../..'); let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const art = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(wurzel, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': art[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f)); }).listen(0);
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
if (process.env.THREE_DIR) await p.route('https://cdn.jsdelivr.net/**', r => r.fulfill({ path: path.join(process.env.THREE_DIR, r.request().url().split('three@0.180.0/')[1]), contentType: 'text/javascript' }));
await p.addInitScript(() => { window.__stop = true; }); await p.route('https://fonts.*/**', r => r.abort());
await p.goto(`http://localhost:${srv.address().port}/ueberschlag/`); await p.waitForFunction('window.__game', null, { timeout: 40000 });
const bilder = await p.evaluate(async () => {
  const T = await import('three'), { CARS } = await import('/ueberschlag/js/sim.js'), { buildCar } = await import('/ueberschlag/js/carmodel.js'), { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  const B = 288, H = 162, R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(B * 2, H * 2); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  const env = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture, aus = {};
  for (const c of CARS) {
    const S = new T.Scene(); S.environment = env; S.environmentIntensity = .65; const l = new T.DirectionalLight(0xffffff, 2.2); l.position.set(4, 6, 5); S.add(l);
    const g = buildCar(c); for (const w of g.userData.wheels) if (w.front) w.h.rotation.y = .25; S.add(g); g.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(g), m = box.getCenter(new T.Vector3()), a = .95, cam = new T.PerspectiveCamera(20, B / H, .1, 60), dir = new T.Vector3(Math.sin(a), .26, Math.cos(a)).normalize();
    // so nah heran, dass das Auto das Bild füllt
    let d = 30; for (let i = 0; i < 8; i++) { cam.position.copy(m).addScaledVector(dir, d); cam.lookAt(m); cam.updateMatrixWorld(); let k = 0; g.traverse(o => { if (!o.isMesh || !o.visible) return; const q = o.geometry.attributes.position, v = new T.Vector3(); for (let j = 0; j < q.count; j += 7) { v.fromBufferAttribute(q, j).applyMatrix4(o.matrixWorld).project(cam); k = Math.max(k, Math.abs(v.x), Math.abs(v.y)); } }); d *= k / .95; }
    R.render(S, cam); const k = document.createElement('canvas'); k.width = B; k.height = H; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(R.domElement, 0, 0, B, H); aus[c.id] = k.toDataURL('image/webp', .86).split(',')[1];
  }
  return aus;
});
for (const [id, d] of Object.entries(bilder)) { const f = path.join(hier, `../assets/vorschau_${id}.webp`); fs.writeFileSync(f, Buffer.from(d, 'base64')); console.log(path.basename(f), fs.statSync(f).size); }
await b.close(); srv.close();
