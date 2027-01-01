// Kapriole: großer Viertürer von 1978 als Elektro-Umbau. Eigener Bau nach Maßen, Netz aus werkzeuge/kapriole/.
// Am Umbau zu erkennen: geschlossener Grill mit Lichtleiste, Tagfahrlicht in der Stoßstange, Akku zwischen den Achsen,
// kein Auspuff. Der Ladeanschluss sitzt hinter dem Kennzeichen, wo früher der Tankstutzen war; der Rahmen leuchtet.
import * as THREE from 'three';
const roh = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
function bild(art) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), mitte = () => { g.textAlign = 'center'; g.textBaseline = 'middle'; };
  if (art === 'schild') {
    c.width = 496; c.height = 128; mitte(); g.fillStyle = '#f4f3ee'; g.fillRect(0, 0, 496, 128); g.fillStyle = '#1c3f94'; g.fillRect(0, 0, 44, 128); g.strokeStyle = '#15171a'; g.lineWidth = 6; g.strokeRect(3, 3, 490, 122);
    g.fillStyle = '#15171a'; g.font = '700 92px Archivo, system-ui, sans-serif'; g.fillText('ÜS CH 78E', 270, 70, 420);
  } else { c.width = 512; c.height = 128; mitte(); g.fillStyle = '#fff'; g.font = 'italic 700 92px Georgia, "Times New Roman", serif'; g.fillText('Kapriole', 256, 62, 480); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function netze(D) {
  const G = Object.fromEntries(Object.entries(D.parts).map(([k, o]) => {
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(roh(o.p, Int16Array), v => v / 8000), 3)); q.setAttribute('normal', new THREE.BufferAttribute(roh(o.n, Int8Array), 3, true));
    q.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(roh(o.c, Uint8Array), v => lin[v]), 3)); q.setIndex(new THREE.BufferAttribute(roh(o.i, o.b ? Uint32Array : Uint16Array), 1)); return [k, q];
  }));
  // Was der Fahrer durch die Scheibe sieht: Haube und Zierfigur
  const vorn = k => { const q = G[k], p = q.attributes.position, ix = q.index.array, aus = []; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]]; if (Math.min(p.getZ(a), p.getZ(b), p.getZ(c)) > .93 && Math.min(p.getY(a), p.getY(b), p.getY(c)) > .76) aus.push(a, b, c); } const h = q.clone(); h.setIndex(aus); return h; };
  return { G, haube: [vorn('body.lack'), vorn('body.chrom')] };
}
export function kapriole(spec, D, M, ghost) {
  const g = new THREE.Group(), body = new THREE.Group(), { G, haube } = D.geo ||= netze(D); g.add(body);
  const T = D.tex ||= { schild: bild('schild'), schrift: bild('schrift') };
  const P = (color, roughness, metalness = 0, x = {}) => M({ color, roughness, metalness, vertexColors: true, ...x }), licht = (c, n, x) => P(0x111111, .35, 0, { emissive: c, emissiveIntensity: n, vertexColors: false, ...x });
  const lack = P(spec.color, .3, .45, { clearcoat: 1, clearcoatRoughness: .05 }), chrom = P(0xffffff, .09, 1);
  const mats = {
    lack, chrom, grill: P(spec.color, .5, .4), dach: P(0xe2d6bb, .72), metall: P(0xffffff, .34, .95), matt: P(0xffffff, .72),
    scheibe: P(0x1c2622, .03, 0, { transparent: true, opacity: .34, clearcoat: 1, depthWrite: false, vertexColors: false }), licht: P(0xeaf2f6, .05, 0, { transparent: true, opacity: .5, emissive: 0xdfeaff, emissiveIntensity: .5, vertexColors: false }),
    rueck: P(0x7a0608, .18, 0, { emissive: 0xff1414, emissiveIntensity: 1.2, clearcoat: 1 }), blinker: P(0xd9640a, .2, 0, { emissive: 0xff7a10, emissiveIntensity: .25, clearcoat: 1 }),
    weissl: licht(0xdcecff, 3.5), lade: licht(0x1cff9a, 1.6), schirm: licht(0x2ad0d8, .8)
  };
  const put = (k, p) => { const m = k.split('.')[1], o = new THREE.Mesh(G[k], mats[m]); o.castShadow = !ghost && !['scheibe', 'licht', 'weissl', 'lade', 'schirm'].includes(m); o.receiveShadow = !ghost; o.userData.keep = true; if (m === 'scheibe') o.renderOrder = 1; p.add(o); return o; };
  const shell = []; for (const k in G) if (k.startsWith('body.')) shell.push(put(k, body));
  if (!ghost) for (const [i, [art, p]] of D.bilder.entries()) {
    const q = (D.bildnetz ||= [])[i] ||= new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)).setIndex([0, 1, 2, 0, 2, 3]); if (!q.attributes.normal) q.computeVertexNormals();
    const o = new THREE.Mesh(q, art === 'schild' ? M({ map: T.schild, roughness: .5 }) : M({ map: T.schrift, color: 0x3a2c1c, metalness: .3, roughness: .35, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); o.userData.keep = true; body.add(o); shell.push(o);
  }
  const wheels = ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'].map(n => {
    const c = D.wheels[n], h = new THREE.Group(), s = new THREE.Group(), a = new THREE.Group(); h.position.set(...c); a.rotation.y = c[0] > 0 ? 0 : Math.PI; h.add(s); s.add(a); for (const k in G) if (k.startsWith('wheel.')) put(k, a); g.add(h); return { h, s, front: n.includes('Front') };
  });
  const hood = new THREE.Group(); haube.forEach((q, i) => { const o = new THREE.Mesh(q, i ? chrom : lack); o.userData.keep = true; hood.add(o); }); // Ablage unter der Scheibe, schließt die Lücke zwischen Armaturenbrett und Haube
  const ablage = new THREE.Mesh(new THREE.PlaneGeometry(1.56, .52).rotateX(-Math.PI / 2 - .13), M({ color: 0x1a120b, roughness: .95 })); ablage.position.set(0, .918, .79); ablage.userData.keep = true; hood.add(ablage);
  hood.visible = false; body.add(hood);
  g.userData = { body, wheels, r: D.r, rear: mats.rueck, shell, hood, lenk: .42, base: .9 }; return g;
}
