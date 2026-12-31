// Fahrzeug als GLB ausgeben, zum Nachrechnen mit Raytracing: node ausgabe.mjs <id> <ziel.glb>
import { start } from './spiel.mjs'; import fs from 'fs';
const [id, ziel] = process.argv.slice(2), x = await start(640, 400, { stufe: 2, berg: 'alm' });
const b = await x.p.evaluate(async id => { const { baue } = await import('/js/fahrzeuge.js'), { AUTOS } = await import('/js/sim.js'), { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js'), T = await import('three'), s = AUTOS.find(a => a.id === id), m = baue(s), len = s.hub * 0.58;
  m.userData.stelle([0, 0, 0], [0, 1, 0], [0, 0, 1], s.xs.flatMap(z => [0, 1].map(() => ({ len: z < 0 && s.starr ? (s.hub - s.starr) * 0.58 : len, w: z > 0 ? -0.3 : 0, dreh: 0.4 }))));
  m.traverse(o => { o.userData = {}; if (o.material) { const a = o.material; const n = new T.MeshPhysicalMaterial({ name: a.userData.key, color: a.color, map: a.map || null, roughness: a.roughness, metalness: a.metalness ?? 0, transparent: a.transparent, opacity: a.opacity, clearcoat: a.clearcoat || 0, clearcoatRoughness: a.clearcoatRoughness || 0, side: a.side }); if (a.emissive) { n.emissive = a.emissive; n.emissiveIntensity = a.emissiveIntensity; } o.material = n; } });
  const r = await new GLTFExporter().parseAsync(m, { binary: true, onlyVisible: false }), u = new Uint8Array(r); let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t); }, id);
fs.writeFileSync(ziel, Buffer.from(b, 'base64')); console.log(ziel, fs.statSync(ziel).size); await x.close();
