import fs from 'fs';
export const K = { // Kamera: Auto (x,z,Richtung), Kamera relativ
  quer: { W: 2560, H: 1440, w: 4.33, r: 10, h: 1.35, off: 0.1, auf: 1.0, fov: 34, tiere: [[15, 4.6, 0.9, 'gams', 1.05, 0, 0], [17, 6.6, 2.4, 'gams', 1, 0.5, 1]] }, hoch: { W: 1440, H: 2560, w: 4.33, r: 11, h: 1.3, off: 0.02, auf: 10, fov: 62, tiere: [[15, 2.6, 0.9, 'gams', 1.05, 0, 0], [17.5, 4.2, 2.4, 'gams', 1, 0.5, 1]] } };
export default async (p, [art = 'quer', voll = '0']) => {
  const k = K[art], out = `/root/w/r/pp_${art}/`; fs.mkdirSync(out, { recursive: true }); const f = +voll ? 1 : 0.25; await p.setViewportSize({ width: Math.round(k.W * 0.25), height: Math.round(k.H * 0.25) });
  try { await p.exposeFunction('senden_' + art, (n, b) => fs.writeFileSync(out + n, Buffer.from(b, 'base64'))); } catch { }
  console.log(JSON.stringify(await p.evaluate(async ([k, art, W, H, voll]) => {
    const THREE = await import('three'), A = await import('/x/aus.js?' + Date.now()), w = pp.welt, b = pp.berg, a = pp.auto, q = b.aus[4], senden = window['senden_' + art];
    a.setze(q.x + 0.5, q.z + 1.5, k.w + 1.15 + Math.PI - 0.35); for (let i = 0; i < 260; i++) a.schritt({ hand: true, lenk: 0.6 }); pp.hud.start && (pp.hud.ziel = 'aus'); schritt(1); const [X, Y, Z] = a.p, x = X - Math.sin(k.w) * k.r, z = Z - Math.cos(k.w) * k.r, o = k.w + k.off, y = b.hoehe(x, z) + k.h; w.kam.near = 0.2; sicht(x, y, z, x + Math.sin(o) * 50, y + k.auf, z + Math.cos(o) * 50, k.fov);
    { const W0 = [], ri = [Math.cos(k.w), -Math.sin(k.w)], vo = [Math.sin(k.w), Math.cos(k.w)], setz = (v, r, a, netz, s, kopf, nr) => { const px = x + vo[0] * v + ri[0] * r, pz = z + vo[1] * v + ri[1] * r; W0.push({ netz, f: nr, x: px, y: b.hoehe(px, pz) - 0.02, z: pz, s, a, ph: 0, gang: 0, kopf, blick: 0, wink: 0, neig: 0, ton: [1, 1, 1], li: 1, nr }); }; for (const t of k.tiere) setz(...t); w.wes.stelle(W0, { x, y, z }, 2); w.fig.g.visible = false; w.r.setRenderTarget(null); w.comp.render(); }
    if (!voll) return [x, y, z, a.p];
    const veg = new Set([w.tFern, w.tNah, w.rinde, w.km, w.hm, w.tLeer]); const art2 = o => { const m = [o.material].flat()[0]; if (o === w.himmel || veg.has(m) || !m.isMeshStandardMaterial) return 'skip'; if (m === w.gm) return 'gel'; return 'obj'; };
    const t = performance.now(); await A.puffer(w.r, w.szene, w.kam, W, H, art2, senden); const n = await A.netze(w.szene, w.kam, art2, senden);
    const T = (await import('/js/dateien.js')).A, far = w.land.children.find(m => m.material === w.tFern).geometry.attributes, F = async (n, arr) => { const f = Float32Array.from(arr); await senden(n, (() => { const u = new Uint8Array(f.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); })()); };
    await F('baum_ort.bin', far.ort.array); await F('baum_art.bin', far.art.array);
    for (const [i, g] of w.tg.entries()) for (const t of ['nadel', 'stamm']) for (const k of ['position', 'normal', 'uv', 'color', 'index']) { const s = k === 'index' ? g[t].index : g[t].attributes[k]; if (s) await F(`tanne${i}_${t}_${k}.bin`, s.array); }
    const KR = [], HA = [], ci = Math.floor(x / 6), cj = Math.floor(z / 6); for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) { KR.push(...w.krautZelle(ci + i, cj + j)); HA.push(...w.halmZelle(ci + i, cj + j)); } await F('kraut.bin', KR); await F('halme.bin', HA);
    return { n, t: performance.now() - t, sun: b.sun, kr: KR.length / 8, ha: HA.length / 8, kam: [x, y, z] };
  }, [k, art, k.W, k.H, +voll])));
  await p.screenshot({ path: `/root/w/o/pp_${art}.jpg`, type: 'jpeg' });
};
