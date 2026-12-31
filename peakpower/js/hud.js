// Head-up-Display des Navis: Leuchtspur im Gelände und Anzeige mit Pfeil, nächstem Hinweis und Akkuprognose
import * as THREE from 'three';
const M = 100, SCHRITT = 1.5, FARBE = { gipfel: 0xff2f92, laden: 0x8df04c }, $ = i => document.getElementById(i);
export class Hud {
  constructor(szene) {
    const g = new THREE.BufferGeometry(), I = []; this.P = new Float32Array(M * 6); this.S = new Float32Array(M * 4); for (let i = 0; i < M - 1; i++) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } for (const [n, a, k] of [['position', this.P, 3], ['weg', this.S, 2]]) { const b = new THREE.BufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); } g.setIndex(I);
    this.u = { farbe: { value: new THREE.Color() }, wagen: { value: new THREE.Vector3() }, zeit: { value: 0 }, weit: { value: 70 }, stark: { value: 1 } };
    // Dunkle Bahn mit hellen Winkeln, damit sie auf Wiese, Fels und Schnee gleich gut zu sehen ist
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, vertexShader: 'attribute vec2 weg;varying vec2 v;varying float d;uniform vec3 wagen;void main(){v=weg;d=distance(position.xz,wagen.xz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 v;varying float d;uniform vec3 farbe;uniform float zeit,weit,stark;void main(){float q=abs(v.x),s=fract((v.y+zeit*3.)/3.+q*.33),w=max(fwidth((v.y)/3.+q*.33),.001);float p=smoothstep(.34-w,.34+w,s)*(1.-smoothstep(.78-w,.78+w,s));p=mix(p,.44,smoothstep(.25,.6,w))*(1.-smoothstep(.8,.92,q));float a=smoothstep(3.5,8.,d)*(1.-smoothstep(weit*.6,weit,d))*stark;float bahn=.34*(1.-smoothstep(.85,1.,q));gl_FragColor=vec4(mix(vec3(.012,.02,.03),farbe*1.25,p),a*mix(bahn,.92,p));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    this.m.frustumCulled = false; this.m.renderOrder = 7; this.m.visible = false; szene.add(this.m);
    // Verdeckte Stücke (Kuppen, Bäume, Schatten des Wagens) scheinen schwach durch; vor dem Auto gezeichnet, damit es nie überdeckt wird
    this.durch = new THREE.Mesh(g, this.m.material.clone()); const dm = this.durch.material; dm.uniforms = { ...this.u, stark: { value: 0.35 } }; dm.transparent = false; dm.depthTest = false; dm.blending = THREE.CustomBlending; dm.blendSrc = THREE.SrcAlphaFactor; dm.blendDst = THREE.OneMinusSrcAlphaFactor; this.durch.frustumCulled = false; this.durch.renderOrder = 1; this.durch.visible = false; szene.add(this.durch); this.t = 0;
  }
  start(navi, auto, an) { this.n = navi; this.a = auto; this.ziel = an; this.t = 0; this.gewarnt = this.geladen = false; this.W = null; this.text = {}; $('navi').dataset.ziel = ''; }
  weiter() { const L = ['gipfel', ...(this.a.o.kind || !this.n.laden.length ? [] : ['laden']), 'karte', 'blind', 'aus']; this.wahl(L[(L.indexOf(this.ziel) + 1) % L.length]); return this.ziel; }
  wahl(z) { this.ziel = z; this.t = 0; this.geladen = false; }
  // melde: Funktion für Klartextmeldungen; drohne: Route weit voraus und durch den Berg hindurch zeigen
  bild(dt, fahrt, drohne, melde) {
    const a = this.a, n = this.n; this.u.zeit.value += dt; this.u.wagen.value.set(...a.p); const an = fahrt && this.ziel !== 'aus'; if (!an) { this.m.visible = this.durch.visible = false; if (this.ziel === 'aus') this.zeige('aus'); return; }
    if (this.ziel === 'karte' || this.ziel === 'blind') { this.W = null; this.m.visible = this.durch.visible = false; this.text = { gross: 'Wanderkarte', ziel: this.ziel === 'karte' ? 'Mit Standort' : 'Ohne Standort, nur Kompass', akku: '', gut: 1 }; return this.zeige(this.ziel); }
    this.u.weit.value += ((drohne ? 145 : 70) - this.u.weit.value) * Math.min(1, dt * 3); this.durch.material.uniforms.stark.value = drohne ? 1 : 0.35;
    if ((this.t -= dt) <= 0) { this.t = 0.25; const f = this.ziel === 'laden' ? n.station(a.p[0], a.p[2]) : n.gipfel?.lauf ? null : n.gipfel; this.W = f && n.route(f, a.p[0], a.p[2]); this.netz(); this.rechne(melde); }
    this.m.visible = this.durch.visible = !!this.W; this.u.farbe.value.setHex(FARBE[this.ziel]); this.pfeil(dt); this.zeige(this.ziel);
  }
  netz() {
    const W = this.W, b = this.n.b; if (!W) return; let k = 0, s = 0; const Q = []; for (let i = 0; i < M; i++, s += SCHRITT) { const z = W[0][3] - s; while (k < W.length - 2 && W[k + 1][3] > z) k++; const p = W[k], q = W[k + 1], t = Math.min(1, Math.max(0, (p[3] - z) / (p[3] - q[3] || 1))); Q.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, Math.max(0, z)]); }
    for (let i = 0; i < M; i++) { const p = Q[Math.max(0, i - 1)], q = Q[Math.min(M - 1, i + 1)]; let dx = q[0] - p[0], dz = q[1] - p[1]; const l = Math.hypot(dx, dz); if (l < 0.01) { dx = this.dx || 0; dz = this.dz || 1; } else { this.dx = dx /= l; this.dz = dz /= l; } for (const e of [0, 1]) { const o = (i * 2 + e), c = e ? 1 : -1, x = Q[i][0] + dz * c * 1.05, z = Q[i][1] - dx * c * 1.05; this.P.set([x, this.n.oben(x, z) + 0.28, z], o * 3); this.S[o * 2] = c; this.S[o * 2 + 1] = -Q[i][2]; } } for (const n of ['position', 'weg']) this.m.geometry.attributes[n].needsUpdate = true;
  }
  rechne(melde) {
    const a = this.a, n = this.n, W = this.W, T = this.text; if (!W && n.offen?.length) { T.gross = 'Route wird berechnet'; T.ziel = n.gipfel?.name || ''; T.akku = ''; T.gut = 1; return; } if (!W) { T.gross = 'Keine Route von hier'; T.ziel = 'Setz zurück oder such dir selbst einen Weg'; T.akku = ''; T.gut = 1; return; }
    const rest = W[0][3], h = n.hinweis(W), laden = this.ziel === 'laden', reg = n.b.region, z = reg ? (laden ? 'Laden: ' : '') + (W.ende?.n || n.gipfel?.name || 'Ziel') : laden ? 'Ladestation' : 'Gipfel', m = v => v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(5, Math.round(v / 5) * 5) + ' m';
    const ab = Math.hypot(W[Math.min(2, W.length - 1)][0] - a.p[0], W[Math.min(2, W.length - 1)][1] - a.p[2]); T.gross = a.lader ? (a.akku > 0.98 ? 'Akku voll' : 'Akku lädt') : laden && rest < 45 ? (rest < 8 ? 'Hier anhalten' : 'Gleich anhalten') : ab > 16 ? 'Zurück zur Route' : !h || h.m > rest ? 'Der Spur folgen' : h.m < 9 ? (h.k === 'Links' || h.k === 'Rechts' ? 'Jetzt ' + h.k.toLowerCase() : 'Jetzt ' + (h.k === 'Furt' ? 'durch die Furt' : 'über die Brücke')) : `${h.k} in ${m(h.m)}`;
    T.ziel = `${z} ${m(rest)}`; T.akku = ''; T.gut = 1; if (a.o.kind) return;
    if (a.s.pv) { if (!laden) T.akku = `${Math.round(n.sonne(W) * 100)} % der Route in der Sonne`; return; }
    const nutz = a.s.akku * 3600, need = n.bedarf(W) / nutz, frei = a.akku - need;
    if (a.lader) { const g = n.gipfel && !n.gipfel.lauf && n.route(n.gipfel, a.p[0], a.p[2]), v = g ? n.bedarf(g) / nutz : 1; T.akku = a.akku > v + 0.05 ? (reg ? 'Reicht jetzt bis zum Ziel' : 'Reicht jetzt bis zum Gipfel') : `${reg ? 'Bis zum Ziel' : 'Bis zum Gipfel'} etwa ${Math.min(100, Math.ceil(v * 20 + 1) * 5)} % laden`; T.gut = a.akku > v + 0.05 ? 1 : 0; this.geladen = true; return; }
    if (laden && this.geladen && rest > 9) { this.wahl('gipfel'); melde(reg ? 'Navi führt wieder zu deinem Ziel' : 'Navi führt wieder zum Gipfel', 2.4); return; }
    T.akku = frei > 0 ? `Akku am Ziel etwa ${Math.round(frei * 20) * 5} %` : laden ? 'Akku reicht nicht sicher' : 'Akku reicht nicht'; T.gut = frei > 0 ? 1 : 0;
    if (!laden && frei < -0.03 && a.akku < 0.6 && !this.gewarnt) { this.gewarnt = true; melde((reg ? 'Akku reicht nicht bis zum Ziel.' : 'Akku reicht nicht bis zum Gipfel.') + ' Tippe aufs Navi (Taste N) für die Ladestation.', 5); }
  }
  pfeil(dt) { const W = this.W, a = this.a; if (!W) return; const p = this.n.punkt(W, 13 + a.tempo * 0.6), re = a.re(), dx = p[0] - a.p[0], dz = p[1] - a.p[2], w = Math.atan2(dx * re[0] + dz * re[2], dx * a.f[0] + dz * a.f[2]); let d = w - (this.w || 0); d = Math.atan2(Math.sin(d), Math.cos(d)); this.w = (this.w || 0) + d * Math.min(1, dt * 7); $('naviPfeil').style.transform = `rotate(${(this.w * 57.3).toFixed(1)}deg)`; }
  zeige(z) { const e = $('navi'); if (e.dataset.ziel !== z) { e.dataset.ziel = z; e.setAttribute('aria-label', 'Navi umschalten, aktuell ' + { gipfel: 'Gipfel', laden: 'Ladestation', karte: 'Karte mit Standort', blind: 'Karte ohne Standort', aus: 'aus' }[z]); } const T = z === 'aus' ? { gross: 'Navi aus', ziel: 'Antippen zum Einschalten', akku: '', gut: 1 } : this.text; for (const [i, t] of [['naviGross', T.gross], ['naviZiel', T.ziel], ['naviAkku', T.akku]]) { const q = $(i); if (q.textContent !== (t || '')) q.textContent = t || ''; } if (e.dataset.gut !== String(T.gut)) e.dataset.gut = T.gut; $('naviPfeil').style.visibility = z !== 'aus' && !this.W ? 'hidden' : ''; }
}
