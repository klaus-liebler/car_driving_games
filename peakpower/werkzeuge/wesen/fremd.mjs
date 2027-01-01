// Freie Dinosaurier-Modelle aus dem Netz ins Spielformat bringen: Ausrichtung, Größe, Gelenkgewichte, zwei Detailstufen, Bilder.
// Aufruf: node fremd.mjs <Ordner mit den GLB>   (braucht @gltf-transform/core, /extensions, draco3dgltf, meshoptimizer, sharp)
// Ergebnis: assets/dinos.json, assets/dino_*.webp, assets/klein/dino_*.webp. Quellen stehen in js/dateien.js.
import { createRequire } from 'module'; import { fileURLToPath, pathToFileURL } from 'url'; import zlib from 'zlib'; import fs from 'fs';
const R = createRequire((process.env.MODULE || process.cwd()) + '/x.js'), lad = n => import(pathToFileURL(R.resolve(n)).href);
const { NodeIO } = await lad('@gltf-transform/core'), { ALL_EXTENSIONS } = await lad('@gltf-transform/extensions'), draco = (await lad('draco3dgltf')).default, { MeshoptSimplifier: MS } = await lad('meshoptimizer'), sharp = (await lad('sharp')).default;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() }); await MS.ready;
const D = process.argv[2], Z = fileURLToPath(new URL('../../assets/', import.meta.url)), ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, PI = Math.PI, zu = v => Math.max(0, Math.min(1, v));
// Gelenke: [Name, Gruppe a (erste Kette), Gruppe b (folgt danach), Art, Phase]. Arten siehe js/wesen.js: 1 Oberschenkel, 2 Knie, 3 Hals, 4 Kopf, 10 Schwanz, 11 Unterkiefer
const vier = { beine: [['frontUpper.L', 1, 0], ['frontUpper.R', 1, PI], ['hindUpper.L', 1, PI * 1.45], ['hindUpper.R', 1, PI * 0.45], ['frontLower.L', 2, 0], ['frontLower.R', 2, PI], ['hindLower.L', 2, PI * 1.45], ['hindLower.R', 2, PI * 0.45]] }, zwei = { beine: [['thigh.L', 1, 0], ['thigh.R', 1, PI], ['shin.L', 2, 0], ['shin.R', 2, PI]] };
// farbe: Tönung (im Farbraum der Bilder); h: Höhe in Einheiten, in denen js/leben.js mit s malnimmt
const ARTEN = {
  trike: { f: 'triceratops', farbe: [0.84, 0.79, 0.73], h: 1.42, ...vier, hals: ['neck', 0.5], kiefer: 0.3, schwanz: ['tail1', 'tail2'], dreiecke: 15000 },
  stego: { f: 'stegosaurus', h: 1.42, ...vier, hals: ['neck', 0.35], kiefer: 0.3, schwanz: ['tail1', 'tail3'], dreiecke: 15000 },
  brachio: { f: 'brachiosaurus', h: 1.57, ...vier, hals: ['neck1', 0.3], kopf: ['neck3', 0.5], schwanz: ['tail1', 'tail3'], dreiecke: 15000 },
  raptor: { f: 'velociraptor', h: 1.4, ...zwei, hals: ['neck', 0.55], kiefer: 0.5, schwanz: ['tail1', 'tail3'], dreiecke: 13000 },
  rex: { f: 'rex', maulZu: 0.42, farbe: [1.08, 1.05, 1], h: 1.24, dreiecke: 17000, hand: (x, y, z) => { const bein = ss(0.74, 0.5, y) * ss(0.06, 0.13, Math.abs(x)) * (z < 0.46 || y < 0.43 ? 1 : 0) * (z > -0.35 ? 1 : 0), s = x < 0 ? 0 : 1, hals = ss(0.66, 1.0, z), sw = ss(-0.22, -0.6, z), w = {}; w[s] = bein; w[2 + s] = bein * ss(0.46, 0.34, y); w.hals = hals; w.kiefer = ss(0.655, 0.615, y) * ss(0.98, 1.1, z); w.s1 = sw; w.s2 = ss(-0.65, -1.0, z); return w; }, g: [[0.66, 0.05, 1, 0], [0.66, 0.05, 1, PI], [0.4, 0.22, 2, 0], [0.4, 0.22, 2, PI]], halsG: [0.8, 0.74, 3, 0.55], kieferG: [0.66, 1.03, 11, 0.5], s1G: [0.82, -0.3], s2G: [0.87, -0.75] },
  para: { f: 'para', farbe: [0.74, 0.7, 0.6], h: 1.5, dreiecke: 12400, hand: (x, y, z) => { const bein = ss(0.52, 0.34, y) * ss(0.02, 0.07, Math.abs(x)) * (z < 0.36 && z > -0.06 ? 1 : 0), s = x < 0 ? 0 : 1, w = {}; w[s] = bein; w[2 + s] = bein * ss(0.33, 0.22, y); w.hals = ss(0.36, 0.52, z) * ss(0.5, 0.62, y); w.s1 = ss(0.04, -0.3, z) * (1 - bein); w.s2 = ss(-0.35, -0.65, z); return w; }, g: [[0.47, 0.17, 1, 0], [0.47, 0.17, 1, PI], [0.28, 0.22, 2, 0], [0.28, 0.22, 2, PI]], halsG: [0.62, 0.42, 3, 0.75], s1G: [0.5, -0.05], s2G: [0.41, -0.45] }
};
const J = {};
for (const [name, S] of Object.entries(ARTEN)) {
  const doc = await io.read(`${D}/${S.f}.glb`), pos = [], nor = [], uv = [], far = [], jw = [], I = []; let bild = null, nbild = null, skin = null; const prims = [];
  for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; for (const p of m.listPrimitives()) prims.push([n, p]); if (n.getSkin()) skin = n.getSkin(); }
  const haupt = prims.reduce((a, b) => b[1].getAttribute('POSITION').getCount() > a[1].getAttribute('POSITION').getCount() ? b : a)[1];
  for (const [n, p] of prims) {
    const M = skin ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] : n.getWorldMatrix(), A = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), T = p.getAttribute('TEXCOORD_0'), Jo = p.getAttribute('JOINTS_0'), We = p.getAttribute('WEIGHTS_0'), mat = p.getMaterial(), B = pos.length / 3, v = []; let c = [255, 255, 255];
    if (p === haupt) { bild = mat.getBaseColorTexture()?.getImage(); nbild = mat.getNormalTexture()?.getImage(); } else { const f = mat.getBaseColorFactor(); if (mat.getBaseColorTexture()) { const q = await sharp(Buffer.from(mat.getBaseColorTexture().getImage())).stats(); c = q.channels.slice(0, 3).map(k => k.mean); } else c = f.slice(0, 3).map(k => 255 * k ** (1 / 2.2)); console.log(name, mat.getName(), c.map(Math.round)); }
    for (let i = 0; i < A.getCount(); i++) { A.getElement(i, v); pos.push(...[0, 1, 2].map(k => M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k])); N.getElement(i, v); const q = [0, 1, 2].map(k => M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2]), l = Math.hypot(...q) || 1; nor.push(...q.map(e => e / l)); if (p === haupt) { T.getElement(i, v); uv.push(v[0] - Math.floor(v[0] - 1e-6), v[1] - Math.floor(v[1] - 1e-6)); } else uv.push(-1, -1); far.push(...c);
      if (Jo) { const a = [], b = []; Jo.getElement(i, a); We.getElement(i, b); const o = {}; a.forEach((j, k) => { if (b[k]) { const nm = skin.listJoints()[j].getName(); o[nm] = (o[nm] || 0) + b[k]; } }); jw.push(o); } }
    const X = p.getIndices(); for (let i = 0; i < (X ? X.getCount() : A.getCount()); i++) I.push(B + (X ? X.getScalar(i) : i));
  }
  const nv = pos.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], pos[i]); hi[i % 3] = Math.max(hi[i % 3], pos[i]); }
  const k = S.h / (hi[1] - lo[1]), ori = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2], norm = p => p.map((v, a) => (v - ori[a]) * k); for (let i = 0; i < pos.length; i++) pos[i] = (pos[i] - ori[i % 3]) * k;
  // Gelenke
  const g = [], id = {}, neu = (n, yz, art, ph) => { id[n] = g.length; g.push([yz[0], yz[1], art, ph]); }, wer = [];
  if (S.hand) { const h = S.h; S.g.forEach((q, i) => neu(i, [q[0] * h, q[1] * h], q[2], q[3])); neu('hals', S.halsG.slice(0, 2).map(v => v * h), 3, S.halsG[3]); if (S.kieferG) neu('kiefer', S.kieferG.slice(0, 2).map(v => v * h), 11, S.kieferG[3]); neu('s1', S.s1G.map(v => v * h), 10, 0); neu('s2', S.s2G.map(v => v * h), 10, -1.1);
    for (let i = 0; i < nv; i++) { const w = S.hand(pos[i * 3] / h, pos[i * 3 + 1] / h, pos[i * 3 + 2] / h), a = ['hals', 's1', 0, 1].reduce((m, n) => (w[n] || 0) > (w[m] || 0) ? n : m, 'hals'), b = a === 'hals' ? 'kiefer' : a === 's1' ? 's2' : a + 2; wer.push([id[a], w[a] || 0, id[b] ?? 0, id[b] === undefined ? 0 : w[b] || 0]); } }
  else {
    const Kn = skin.listJoints(), ort = {}, kind = {}, B = skin.getInverseBindMatrices(), m = []; Kn.forEach((q, i) => { const W = q.getWorldMatrix(); ort[q.getName()] = norm([W[12], W[13], W[14]]); kind[q.getName()] = q.listChildren().map(c => c.getName()); });
    const alle = n => [n, ...(kind[n] || []).flatMap(alle)], yz = n => [ort[n][1], ort[n][2]], G = []; const dazu = (n, art, ph, st) => { neu(n, yz(n), art, ph); G.push([n, new Set(alle(n)), st]); };
    for (const [n, art, ph] of S.beine) dazu(n, art, ph, art === 2 ? 1 : 0); dazu(S.hals[0], 3, S.hals[1], 0); if (S.kopf) dazu(S.kopf[0], 4, S.kopf[1], 1); else if (S.kiefer) dazu('jaw', 11, S.kiefer, 1); dazu(S.schwanz[0], 10, 0, 0); dazu(S.schwanz[1], 10, -1.1, 1);
    for (const o of jw) { const best = [[0, 0], [0, 0]]; for (const [n, M, st] of G) { let w = 0; for (const q in o) if (M.has(q)) w += o[q]; if (w > best[st][1]) best[st] = [id[n], w]; } wer.push([...best[0], ...best[1]]); }
  }
  if (g.length > 12) throw Error('zu viele Gelenke');
  // Im Original steht das Maul weit offen: Unterkiefer in Ruhe fast schließen, zum Brüllen öffnet ihn das Gelenk
  if (S.maulZu) { const [Y, Z0] = g[id.kiefer]; for (let i = 0; i < nv; i++) { const a = -S.maulZu * (wer[i][2] === id.kiefer ? wer[i][3] : 0), c = Math.cos(a), q = Math.sin(a); if (!a) continue; for (const [P, y0, z0] of [[pos, Y, Z0], [nor, 0, 0]]) { const y = P[i * 3 + 1] - y0, z = P[i * 3 + 2] - z0; P[i * 3 + 1] = y * c - z * q + y0; P[i * 3 + 2] = y * q + z * c + z0; } } }
  // Bilder; ungenutzte Ecke bekommt einen weißen Fleck für Teile ohne Bild (Augen, Zähne)
  const meta = await sharp(Buffer.from(bild)).metadata(); let eck = [0, 0], frei = -1; for (const e of [[0, 0], [1, 0], [0, 1], [1, 1]]) { let m = 9; for (let i = 0; i < nv; i++) if (uv[i * 2] >= 0) m = Math.min(m, Math.hypot(uv[i * 2] - e[0], uv[i * 2 + 1] - e[1])); if (m > frei) { frei = m; eck = e; } }
  const W = Math.min(1024, meta.width), H = Math.min(1024, meta.height), fl = 12, ez = [eck[0] ? 1 - 4 / W : 4 / W, eck[1] ? 1 - 4 / H : 4 / H]; for (let i = 0; i < nv; i++) if (uv[i * 2] < 0) { uv[i * 2] = ez[0]; uv[i * 2 + 1] = ez[1]; }
  let b0 = sharp(Buffer.from(bild)).resize(W, H).removeAlpha(); if (prims.length > 1) b0 = b0.composite([{ input: { create: { width: fl, height: fl, channels: 3, background: '#fff' } }, left: eck[0] ? W - fl : 0, top: eck[1] ? H - fl : 0 }]); const B0 = await b0.png().toBuffer(); await sharp(B0).webp({ quality: 82 }).toFile(`${Z}dino_${name}.webp`); await sharp(B0).resize(W >> 1, H >> 1).webp({ quality: 80 }).toFile(`${Z}klein/dino_${name}.webp`);
  if (nbild) { const N = sharp(Buffer.from(nbild)).resize(W, H).removeAlpha(); await N.clone().webp({ quality: 84 }).toFile(`${Z}dino_${name}_n.webp`); }
  // Selbstschatten: Strahlen sind hier zu teuer, Unterseiten werden sanft dunkler
  const lod = []; for (const ziel of [S.dreiecke, 2600]) {
    let X = new Uint32Array(I); const att = new Float32Array(nv * 5); for (let i = 0; i < nv; i++) { for (let a = 0; a < 3; a++) att[i * 5 + a] = nor[i * 3 + a]; att[i * 5 + 3] = uv[i * 2]; att[i * 5 + 4] = uv[i * 2 + 1]; }
    if (X.length / 3 > ziel) { let [Y, e] = MS.simplifyWithAttributes(X, new Float32Array(pos), 3, att, 5, [0.25, 0.25, 0.25, 0.6, 0.6], null, ziel * 3, 0.06, []); if (Y.length / 3 > ziel * 1.5) [Y, e] = MS.simplifySloppy(X, new Float32Array(pos), 3, null, ziel * 3, 0.03); X = Y; }
    const um = new Map(), al = []; for (const i of X) if (!um.has(i)) { um.set(i, al.length); al.push(i); } const n = al.length; if (n > 65535) throw Error('zu groß');
    const cat = [Int16Array.from(al.flatMap(i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]), v => Math.round(v * 4000)), Int8Array.from(al.flatMap(i => [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]]), v => Math.round(v * 127)), Uint8Array.from(al.flatMap(i => [...[0, 1, 2].map(a => Math.min(255, far[i * 3 + a] * (S.farbe || [1, 1, 1])[a]) * (0.8 + 0.2 * zu((nor[i * 3 + 1] + 1) * 0.8))), 255])), Uint8Array.from(al.flatMap(i => { const w = wer[i]; return [w[0], Math.round(zu(w[1]) * 255), w[2], Math.round(zu(w[3]) * 255)]; })), new Uint8Array(Uint16Array.from(X, i => um.get(i)).buffer), new Uint8Array(Uint16Array.from(al.flatMap(i => [uv[i * 2], uv[i * 2 + 1]]), v => Math.round(zu(v) * 65535)).buffer)];
    const buf = Buffer.concat(cat.map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength))); lod.push({ nv: n, ni: X.length, d: zlib.deflateRawSync(buf, { level: 9 }).toString('base64') }); console.log(name, 'Punkte', n, 'Dreiecke', X.length / 3, 'KB', lod.at(-1).d.length >> 10);
  }
  J[name] = { nf: 1, hoch: S.h, bild: nbild ? 2 : 1, g: g.map(q => q.map(v => +v.toFixed(4))), lod }; console.log(name, 'Länge', ((hi[2] - lo[2]) * k).toFixed(2), 'z', ((lo[2] - ori[2]) * k).toFixed(2), 'Breite', ((hi[0] - lo[0]) * k).toFixed(2));
}
fs.writeFileSync(Z + 'dinos.json', JSON.stringify(J)); console.log((fs.statSync(Z + 'dinos.json').size >> 10) + ' KB');
