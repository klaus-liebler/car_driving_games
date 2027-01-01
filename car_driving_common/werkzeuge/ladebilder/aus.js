// läuft im Browser: Geometrie und Bildpuffer der stehenden Kamera ausgeben
import * as THREE from 'three';
const V = ['#include <opaque_fragment>'];
if (!THREE.ShaderChunk.dithering_fragment.includes('PASSNR')) THREE.ShaderChunk.dithering_fragment += `
#ifdef PASSNR
#if PASSNR==1
gl_FragColor=vec4(pow(max(diffuseColor.rgb,0.),vec3(1./2.2)),1.);
#elif PASSNR==2
#ifdef STANDARD
gl_FragColor=vec4(roughnessFactor,metalnessFactor,0.,1.);
#else
gl_FragColor=vec4(1.,0.,1.,1.);
#endif
#elif PASSNR==3
#ifdef STANDARD
gl_FragColor=vec4(inverseTransformDirection(normal,viewMatrix)*.5+.5,1.);
#else
gl_FragColor=vec4(.5,1.,.5,1.);
#endif
#elif PASSNR==4
#ifdef STANDARD
gl_FragColor=vec4(pow(max(totalEmissiveRadiance,0.)/8.,vec3(1./2.2)),1.);
#else
gl_FragColor=vec4(pow(max(diffuseColor.rgb,0.)/8.,vec3(1./2.2)),1.);
#endif
#endif
#endif
`;
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
export async function puffer(r, szene, kam, W, H, art, senden) {
  const rt = new THREE.WebGLRenderTarget(W, H, { samples: 0 }), sicht = new Map(), mats = new Set(); szene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { sicht.set(o, o.visible); for (const m of [o.material].flat()) mats.add(m); } });
  const nr = new Map(); const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const bg = szene.background; szene.background = null; const cc = new THREE.Color(); r.getClearColor(cc); const ca = r.getClearAlpha(); r.setClearColor(0, 1); kam.aspect = W / H; kam.updateProjectionMatrix(); kam.updateMatrixWorld();
  const px = new Uint8Array(W * H * 4), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  for (const schicht of ['obj', 'gla', 'gel']) for (const p of [1, 2, 3, 4]) { if ((schicht === 'gel' && p === 4) || (schicht === 'gla' && p > 2)) continue; for (const [o, v] of sicht) { const a = art(o); o.visible = v && (a === 'gel' || (a === 'obj' && (schicht === 'gla' || (schicht === 'obj' && !([o.material].flat()[0].transparent && [o.material].flat()[0].opacity < .97))))); }
    for (const m of mats) { m.defines = { ...m.defines, PASSNR: p }; m.needsUpdate = true; } r.setRenderTarget(rt); r.clear(); r.render(szene, kam); r.readRenderTargetPixels(rt, 0, 0, W, H, px); const im = g.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); g.putImageData(im, 0, 0); await senden(`${schicht}${p}.png`, c.toDataURL('image/png').split(',')[1]); }
  for (const m of mats) { delete m.defines.PASSNR; m.needsUpdate = true; } for (const [o, v] of sicht) o.visible = v; r.setRenderTarget(null); r.shadowMap.autoUpdate = sh; szene.background = bg; r.setClearColor(cc, ca);
}
export async function netze(szene, kam, art, senden, weit = 1e9) {
  const L = [], teile = []; let off = 0; const leg = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), o = off; teile.push(u); off += u.length; return [o, a.length]; }; szene.updateMatrixWorld(true);
  const sichtbar = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; }, B = new THREE.Box3(), e = kam.position;
  szene.traverse(o => { if (!o.isMesh || !sichtbar(o)) return; const a = art(o); if (a !== 'obj' && a !== 'gel') return; const g = o.geometry, P = g.attributes.position; if (!P) return; if (o.isInstancedMesh && !o.count) return;
    if (!o.isInstancedMesh && weit < 1e8) { g.computeBoundingBox(); B.copy(g.boundingBox).applyMatrix4(o.matrixWorld); if (B.distanceToPoint(e) > weit) return; }
    const n = P.count, p = new Float32Array(n * 3), N = g.attributes.normal, q = N ? new Float32Array(n * 3) : null; for (let i = 0; i < n; i++) { p[i * 3] = P.getX(i); p[i * 3 + 1] = P.getY(i); p[i * 3 + 2] = P.getZ(i); if (q) { q[i * 3] = N.getX(i); q[i * 3 + 1] = N.getY(i); q[i * 3 + 2] = N.getZ(i); } }
    if (g.isInstancedBufferGeometry) { if (!g.attributes.ort || !g.attributes.gel || !g.instanceCount) return; const O = g.attributes.ort, R = g.attributes.art; for (let j = 0; j < g.instanceCount; j++) { const c = Math.cos(R.getX(j)), s = Math.sin(R.getX(j)), k = O.getW(j), pp = new Float32Array(n * 3), qq = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const X = p[i * 3], Z = p[i * 3 + 2], u = q[i * 3], v = q[i * 3 + 2]; pp[i * 3] = (X * c + Z * s) * k + O.getX(j); pp[i * 3 + 1] = p[i * 3 + 1] * k + O.getY(j); pp[i * 3 + 2] = (Z * c - X * s) * k + O.getZ(j); qq[i * 3] = u * c + v * s; qq[i * 3 + 1] = q[i * 3 + 1]; qq[i * 3 + 2] = v * c - u * s; } L.push({ a, n: 'tier', p: leg(pp), i: leg(Uint32Array.from(g.index.array)), q: leg(qq), m: new THREE.Matrix4().toArray(), mat: { t: 'x', k: 'tier', c: 0xffffff, r: 0.9, me: 0, cc: 0, tr: false, op: 1, map: false, at: 0, tm: 0 } }); } return; }
    let I = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i); const dr = g.drawRange; if (dr.count !== Infinity) I = I.slice(dr.start, dr.start + dr.count); I = I.slice(0, I.length - I.length % 3); if (!I.length) return;
    const m = [o.material].flat()[0], x = { a, n: o.name, p: leg(p), i: leg(I), q: q && leg(q), m: o.matrixWorld.toArray(), mat: { t: m.type, k: m.userData.key || m.name || '', c: m.color?.getHex?.(THREE.LinearSRGBColorSpace) ?? 0xffffff, r: m.roughness ?? 1, me: m.metalness ?? 0, cc: m.clearcoat || 0, tr: !!m.transparent, op: m.opacity, map: !!m.map, at: m.alphaTest || 0, tm: m.transmission || 0 } };
    if (o.isInstancedMesh) { const M = new Float32Array(o.count * 16); M.set(o.instanceMatrix.array.subarray(0, o.count * 16)); x.inst = leg(M); } L.push(x); });
  const z = new Uint8Array(off); let k = 0; for (const t of teile) { z.set(t, k); k += t.length; } for (let i = 0, s = 0; i < z.length || !s; i += 24e6, s++) await senden('netze.' + s + '.bin', b64(z.subarray(i, i + 24e6)));
  await senden('netze.json', btoa(unescape(encodeURIComponent(JSON.stringify({ L, kam: { p: kam.position.toArray(), m: kam.matrixWorld.toArray(), fov: kam.fov, as: kam.aspect } }))))); return [L.length, off];
}
export const zahlen = async (name, arr, senden) => { const u = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); await senden(name, b64(u)); };
