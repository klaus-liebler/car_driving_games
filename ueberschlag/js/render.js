// Szene: Himmel, Landschaft, Fahrbahn, Bäume. Alles prozedural erzeugt.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { A } from './assets.js';
import { CELL, GRID, TYPES, V, samplePiece, KERB_H, LEVEL, BLK, LN, groundAt, groundNormal, blockAt, decoAt } from './pieces.js';
import { baueKulisse, flammen } from './kulissen.js';

// sun: [Azimut wie im Himmelsbild, Höhe in Grad]; skyW: Stauchung des Himmelsbilds; skyK: Helligkeit
const az = (u, el) => { const p = (u - 0.5) * 2 * Math.PI, e = el * Math.PI / 180; return [Math.sin(p) * Math.cos(e), Math.sin(e), Math.cos(p) * Math.cos(e)]; };
export const THEMES = {
  heide: {
    name: 'Heide am Abend', sun: az(0.605, 15), sunC: 0xffc48a, sunI: 5.2, hemi: 0.25, skyW: 1.6, skyK: 0.5, sky: 0x9fa6c4, soil: 0x6b5a48,
    ga: 'wiese_a', gb: 'wiese_b', t1: 0xd9bfa6, t2: 0xc2c08e, fog: 0xb09a92, fogD: 0.00042, hills: 105, grass: [0xd8b98a, 0xb9b37a], edge: 0xffffff, glow: 0, bloom: 0.16, exp: 0.95, env: 1
  },
  salz: {
    name: 'Salzebene', sun: az(0.638, 30), sunC: 0xfff0dc, sunI: 5, hemi: 0.2, skyW: 0.55, skyK: 2.1, sky: 0xbfd6ea, soil: 0xb8a890,
    ga: 'salz', gb: 'salz', t1: 0xdfe6f2, t2: 0xcfd6e6, fog: 0xb4c4cc, fogD: 0.0004, hills: 160, grass: null, edge: 0xffffff, glow: 0, bloom: 0.08, exp: 0.8, env: 1.6
  },
  nacht: {
    name: 'Nacht mit Nordlicht', sun: az(0.599, 32), sunC: 0xa9c8ff, sunI: 1.7, hemi: 0.35, skyW: 0.5, skyK: 0.28, sky: 0x2c4a78, soil: 0x1c2a30,
    ga: 'wiese_b', gb: 'wiese_c', t1: 0x8aa0a8, t2: 0x90a6a0, fog: 0x14283c, fogD: 0.0008, hills: 140, grass: [0x8aa68c, 0x7a9a90], edge: 0x2ff3d0, glow: 1.15, bloom: 0.26, exp: 1.3, env: 2.6, night: true
  }
};

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
};
const fbm = (x, y, o = 4) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= 0.5; } return s; };

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function speckle(g, w, h, n, lo, hi, a) {
  for (let i = 0; i < n; i++) { const v = lo + Math.random() * (hi - lo) | 0; g.fillStyle = `rgba(${v},${v},${v + 4},${a})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
}
const roadTex = () => canvasTex(1024, 1366, (g, w, h) => {
  g.fillStyle = '#4b4d55'; g.fillRect(0, 0, w, h);
  if (A.asphalt) for (let x = 0; x < 3; x++) for (let y = 0; y < 4; y++) g.drawImage(A.asphalt.image, x * w / 3, y * h / 4, w / 3 + 1, h / 4 + 1);
  for (const x of [0.33, 0.67]) { const q = g.createLinearGradient((x - 0.1) * w, 0, (x + 0.1) * w, 0); q.addColorStop(0, '#16171a00'); q.addColorStop(0.5, '#16171a70'); q.addColorStop(1, '#16171a00'); g.fillStyle = q; g.fillRect((x - 0.1) * w, 0, 0.2 * w, h); }
  // Markierung mit Abrieb: der Asphalt scheint durch
  const c = document.createElement('canvas'); c.width = w; c.height = h; const m = c.getContext('2d'); m.fillStyle = '#dedbd2';
  m.fillRect(w * 0.016, 0, 14, h); m.fillRect(w * 0.984 - 14, 0, 14, h); for (let i = 0; i < 2; i++) m.fillRect(w / 2 - 9, i * h / 2 + 110, 18, h / 4);
  m.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26000; i++) { m.fillStyle = `rgba(0,0,0,${Math.random() * 0.8})`; m.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 4); }
  g.globalAlpha = 0.9; g.drawImage(c, 0, 0); g.globalAlpha = 1;
});
// Curb: 1 m lange, abgenutzte rot-weiße Felder auf Beton, dazu Querrippen als Höhenbild
const curbTex = () => canvasTex(128, 2048, (g, w, h) => {
  if (A.beton) for (let y = 0; y < 16; y++) g.drawImage(A.beton.image, 0, 0, 256, 256, 0, y * h / 16, w, h / 16 + 1); else { g.fillStyle = '#8d8a80'; g.fillRect(0, 0, w, h); }
  const c = document.createElement('canvas'); c.width = w; c.height = h; const m = c.getContext('2d');
  for (let i = 0; i < 16; i++) { m.fillStyle = i & 1 ? '#d9d5ca' : '#9c1f1a'; m.fillRect(0, i * h / 16, w, h / 16); }
  m.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 9000; i++) { m.fillStyle = `rgba(0,0,0,${Math.random() * 0.7})`; m.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 7); }
  g.globalAlpha = 0.93; g.drawImage(c, 0, 0); g.globalAlpha = 1;
  // Gummiabrieb, zur Fahrbahn hin dunkler (u = 0 innen)
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(18,18,20,${0.05 + Math.random() * 0.16})`; g.fillRect(Math.random() ** 1.7 * w, Math.random() * h, 3 + Math.random() * 9, 60 + Math.random() * 380); }
  g.fillStyle = 'rgba(15,15,17,.5)'; g.fillRect(0, 0, 4, h);
});
const curbBump = () => canvasTex(4, 1024, (g, w, h) => { const n = 40; for (let i = 0; i < n; i++) { const q = g.createLinearGradient(0, i * h / n, 0, (i + 1) * h / n); q.addColorStop(0, '#303030'); q.addColorStop(0.7, '#e8e8e8'); q.addColorStop(1, '#303030'); g.fillStyle = q; g.fillRect(0, i * h / n, w, h / n + 1); } }, false);
const kerbTex = () => canvasTex(64, 1024, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i & 1 ? '#e6e2da' : '#a81f1b'; g.fillRect(0, i * h / 8, w, h / 8); } speckle(g, w, h, 5000, 20, 120, 0.18); });

const skyFrag = `
varying vec3 vD; uniform sampler2D map; uniform float skyW, skyK, night, t; uniform vec3 fogC;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec2(7.1,3.7);a*=.5;}return s;}
void main(){
  vec3 d=normalize(vD);
  vec2 q=vec2(.5+atan(d.x,d.z)/6.2831853,1.-acos(clamp(d.y,-.09,1.))/3.14159265*1.88235);
  vec3 s=texture2D(map,q).rgb; s*=s; vec3 c=min(skyW*s/(1.004-s),vec3(40.))*skyK;
  c=mix(c,fogC,smoothstep(.06,-.03,d.y)*.85);
  if(night>.5){
    float a=atan(d.x,d.z); float w=fb(vec2(a*2.2+t*.02,t*.03))*.35+.13; float b=smoothstep(w-.02,w+.03,d.y)*exp(-max(d.y-w,0.)*5.5);
    float r=.55+.45*n(vec2(a*34.+t*.25,1.)); c+=mix(vec3(.05,.9,.55),vec3(.45,.2,.95),smoothstep(.1,.55,d.y-w+.1))*b*r*.4*smoothstep(-.6,.5,cos(a+2.));
  }
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// Weltkoordinaten-Projektion von drei Seiten: Beton ohne verzerrte Texturkoordinaten
function triplanar(m, scale) {
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp,vTn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 tq=vec4(position,1.);vec3 tn=normal;\n#ifdef USE_INSTANCING\ntq=instanceMatrix*tq;tn=mat3(instanceMatrix)*tn;\n#endif\nvTp=(modelMatrix*tq).xyz;vTn=mat3(modelMatrix)*tn;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTp,vTn;').replace('#include <map_fragment>', `vec3 tw=pow(abs(normalize(vTn)),vec3(4.));tw/=tw.x+tw.y+tw.z;vec3 tp=vTp*${scale.toFixed(3)};diffuseColor.rgb*=texture2D(map,tp.zy).rgb*tw.x+texture2D(map,tp.xz).rgb*tw.y+texture2D(map,tp.xy).rgb*tw.z;`);
  };
  return m;
}
// Pflanzen als Fototafeln, die sich zur Kamera (im Schattenbild: zur Sonne) drehen
function boardShader(mat, u, dir) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uEye = u.eye; sh.uniforms.uSunD = u.sun; sh.uniforms.uThru = u.thru;
    // Durchscheinendes Licht, damit Blätter im Gegenlicht nicht schwarz werden
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uThru;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uThru;');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uEye,uSunD;attribute float cell;')
      .replace('#include <uv_vertex>', 'vec3 bC=instanceMatrix[3].xyz;vec3 bD=' + (dir ? 'uSunD' : 'uEye-bC') + ';bD.y=0.;bD=normalize(bD+vec3(1e-4,0.,0.));vec3 bR=vec3(bD.z,0.,-bD.x);\n#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.x=(vMapUv.x+cell)*.25;\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv.x=(vNormalMapUv.x+cell)*.25;\n#endif\n#ifdef USE_ALPHAMAP\nvAlphaMapUv.x=(vAlphaMapUv.x+cell)*.25;\n#endif')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(bD*.55+vec3(0.,.85,0.)+uSunD*.35);').replace('#include <begin_vertex>', 'vec3 transformed=bR*position.x+vec3(0.,position.y,0.);');
  };
  return mat;
}

// Klötzchenbild mit wenigen Farben und Punktraster, wie man es von früher kennt. edge: Anteil der Bildbreite
const RETRO = { uniforms: { tDiffuse: { value: null }, edge: { value: 1 }, res: { value: new THREE.Vector2(320, 180) } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform sampler2D tDiffuse;uniform float edge;uniform vec2 res;varying vec2 vUv;
  float b2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);} float b4(vec2 a){return b2(.5*a)*.25+b2(a);}
  void main(){vec2 c=floor(vUv*res);if(vUv.x>edge){gl_FragColor=texture2D(tDiffuse,vUv);if(vUv.x<edge+.004)gl_FragColor.rgb+=.5;return;}
  vec2 q=vec2(.25)/res;vec2 u=(c+.5)/res;vec3 k=(texture2D(tDiffuse,u+q).rgb+texture2D(tDiffuse,u-q).rgb+texture2D(tDiffuse,u+q*vec2(1.,-1.)).rgb+texture2D(tDiffuse,u+q*vec2(-1.,1.)).rgb)*.25;
  float l=dot(k,vec3(.3,.59,.11));k=clamp(mix(vec3(l),k,1.45)*1.08,0.,1.);k=floor(k*7.+b4(c)*.75+.13)/7.;gl_FragColor=vec4(k,1.);}` };

export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(62, 1, 0.2, 6000);
    this.time = 0; this.hq = true;
    const u = this.skyU = { map: { value: null }, skyW: { value: 1 }, skyK: { value: 1 }, fogC: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, night: { value: 0 }, t: { value: 0 } };
    this.bu = { eye: { value: new THREE.Vector3() }, sun: u.sun, thru: { value: new THREE.Color() } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 32, 20), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: skyFrag }));
    this.sky.frustumCulled = false; this.scene.add(this.sky);
    this.envScene = new THREE.Scene(); this.envSky = this.sky.clone(); this.envSky.material = this.sky.material.clone(); this.envSky.material.uniforms = u; this.envSky.material.toneMapped = false; this.envSky.scale.setScalar(0.01); this.envScene.add(this.envSky);
    this.pm = new THREE.PMREMGenerator(r);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.scene.fog = new THREE.FogExp2(0xffffff, 0.0005);
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.comp = new EffectComposer(r, rt);
    this.comp.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.6, 0.9); this.comp.addPass(this.bloom);
    this.comp.addPass(new OutputPass());
    this.retro = new ShaderPass(RETRO); this.retro.enabled = false; this.comp.addPass(this.retro); this.edge = 0;
    this.land = new THREE.Group(); this.trackG = new THREE.Group(); this.scene.add(this.land, this.trackG);
    this.roadMap = roadTex(); this.kerb = kerbTex(); if (A.asphalt_n) A.asphalt_n.repeat.set(3, 4);
    this.mat = {
      road: new THREE.MeshStandardMaterial({ map: this.roadMap, normalMap: A.asphalt_n || null, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.82, metalness: 0, side: THREE.DoubleSide }),
      kerb: new THREE.MeshStandardMaterial({ map: curbTex(), bumpMap: curbBump(), bumpScale: 3, roughness: 0.75, side: THREE.DoubleSide }),
      verge: triplanar(new THREE.MeshStandardMaterial({ map: A.wiese_a || null, roughness: 0.95, side: THREE.DoubleSide }), 0.2),
      glow: new THREE.MeshStandardMaterial({ color: 0x0a1a18, emissive: 0x2ff3d0, emissiveIntensity: 1.6 }),
      edge: new THREE.MeshStandardMaterial({ color: 0xff5a3c, roughness: 0.4, emissive: 0xff5a3c, emissiveIntensity: 0.2 }),
      deck: A.beton ? triplanar(new THREE.MeshStandardMaterial({ color: 0xf2efe8, map: A.beton, roughness: 0.85 }), 0.16) : new THREE.MeshStandardMaterial({ color: 0xbdb8ae, roughness: 0.85 }),
      steel: new THREE.MeshStandardMaterial({ color: 0xf2efe9, roughness: 0.4, metalness: 0.25 }),
      sign: new THREE.MeshStandardMaterial({ roughness: 0.5, map: canvasTex(256, 128, (g, w, h) => {
        g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8281c';
        for (let i = -1; i < 5; i++) { g.beginPath(); g.moveTo(i * 64, h); g.lineTo(i * 64 + 32, h); g.lineTo(i * 64 + 96, 0); g.lineTo(i * 64 + 64, 0); g.fill(); }
      }) }),
      lamp: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d0, emissiveIntensity: 2.5 })
    };
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, this.hq ? 1.75 : 1);
    this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.comp.setPixelRatio(d); this.comp.setSize(w, h);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  setQuality(hq) {
    this.hq = hq; const s = hq ? 2048 : 1024;
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.sun.shadow.mapSize.set(s, s); if (this.grass) this.grass.visible = hq; this.resize();
  }
  setTheme(id) {
    if (this.theme === id) return; this.theme = id;
    const T = this.T = THEMES[id], u = this.skyU;
    u.map.value = A['sky_' + id] || null; u.skyW.value = T.skyW; u.skyK.value = T.skyK; u.fogC.value.set(T.fog); u.night.value = T.night ? 1 : 0; u.sun.value.set(...T.sun).normalize();
    this.r.toneMappingExposure = T.exp;
    this.sun.color.set(T.sunC); this.sun.intensity = T.sunI;
    this.bu.thru.value.set(T.sunC).multiplyScalar(T.night ? 0.12 : 0.55); this.hemi.color.set(T.sky); this.hemi.groundColor.set(T.soil); this.hemi.intensity = T.hemi;
    this.scene.fog.color.set(T.fog); this.scene.fog.density = T.fogD;
    this.bloom.strength = T.bloom; this.bloom.threshold = T.night ? 0.75 : 1;
    this.mat.verge.map = A[T.ga] || null; this.mat.verge.color.set(T.t1); this.mat.edge.color.set(T.edge); this.mat.edge.emissive.set(T.edge); this.mat.edge.emissiveIntensity = T.glow; this.mat.edge.map = T.night ? null : this.kerb; this.mat.edge.needsUpdate = true;
    this.mat.lamp.emissiveIntensity = T.night ? 4 : 1.2;
    if (this.env) this.env.dispose();
    this.env = this.pm.fromScene(this.envScene, 0, 0.1, 100); this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = T.env;
    this.buildLand();
  }
  clear(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); g.clear(); }

  height(x, z) {
    const m = GRID * CELL - CELL / 2, d = Math.max(-CELL / 2 - x, x - m, -CELL / 2 - z, z - m, 0);
    if (d < 70) return 0;
    const q = Math.min(1, (d - 70) / 700), T = this.T;
    const ridge = 1 - Math.abs(fbm(x * 0.0021 + 9, z * 0.0021) * 2.1 - 1);
    return q * q * (3 - 2 * q) * T.hills * (0.25 + 2.3 * ridge * ridge) + Math.min(1, (d - 70) / 60) * 5 * fbm(x * 0.012, z * 0.012);
  }
  // Bodenfarbe: a/b des Themas nach Rauschen gemischt; an Hängen etwas dunkler und mehr zweite Textur
  soil(x, z, steep, col, mix, i) {
    const T = this.T, a = this.cA.set(T.t1), b = this.cB.set(T.t2), f = fbm(x * 0.011, z * 0.011, 4), e = fbm(x * 0.03 + 40, z * 0.03, 3);
    const m = Math.min(1, Math.max(0, (f - 0.3) * 4)); mix[i] = m + (1 - m) * steep * 0.8;
    a.lerp(b, mix[i]).multiplyScalar((0.8 + e * 0.5) * (1 - 0.3 * steep)); col.set([a.r, a.g, a.b], i * 3);
  }
  // Hügel und Hochebenen im Baugelände: je Feld ein Netz, ebene Felder grob, Hänge fein
  buildHills(land) {
    const key = this.theme + (land || ''); if (key === this.hillKey) return;
    this.hillKey = key; this.clear(this.hills); if (!land) return;
    const pos = [], nor = [], uv = [], idx = [];
    for (let j = 0; j < LN - 1; j++) for (let i = 0; i < LN - 1; i++) {
      const b = blockAt(land, i * 2, j * 2); if (!b.hi) continue;
      const n = b.flat ? 8 : 20, o = pos.length / 3;
      for (let v = 0; v <= n; v++) for (let u = 0; u <= n; u++) {
        const x = i * BLK - CELL / 2 + u / n * BLK, z = j * BLK - CELL / 2 + v / n * BLK;
        pos.push(x, groundAt(land, x, z), z); nor.push(...groundNormal(land, x, z)); uv.push(x / 5, z / 5);
        if (u < n && v < n) { const a = o + v * (n + 1) + u; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
      }
    }
    const N = pos.length / 3, col = new Float32Array(N * 3), mix = new Float32Array(N), g = new THREE.BufferGeometry();
    for (let i = 0; i < N; i++) this.soil(pos[i * 3], pos[i * 3 + 2], Math.min(1, (1 - nor[i * 3 + 1]) * 16), col, mix, i);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mixA', new THREE.BufferAttribute(mix, 1)); g.setIndex(idx);
    const m = new THREE.Mesh(g, this.ground.material); m.receiveShadow = true; this.hills.add(m);
  }
  buildLand() {
    this.clear(this.land); this.cA ||= new THREE.Color(); this.cB ||= new THREE.Color(); this.hillKey = null; if (!this.hills) { this.hills = new THREE.Group(); this.scene.add(this.hills); } const T = this.T;
    const mid = GRID * CELL / 2 - CELL / 2, n = 190, size = 5200;
    const g = new THREE.PlaneGeometry(2, 2, n, n); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), uv = g.attributes.uv;
    const mix = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const w = v => Math.sign(v) * (Math.abs(v) * 0.42 + Math.abs(v) ** 3 * 0.58) * size / 2;
      const x = w(p.getX(i)) + mid, z = w(p.getZ(i)) + mid, y = this.height(x, z);
      p.setXYZ(i, x, y, z); uv.setXY(i, x / 5, z / 5);
      this.soil(x, z, 0, col, mix, i);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mixA', new THREE.BufferAttribute(mix, 1)); g.computeVertexNormals();
    const gm = new THREE.MeshStandardMaterial({ map: A[T.ga] || null, normalMap: A[T.ga + '_n'] || null, normalScale: new THREE.Vector2(1, 1), vertexColors: true, roughness: 0.95 });
    if (gm.map) gm.onBeforeCompile = sh => {
      sh.uniforms.tB = { value: A[T.gb] }; sh.uniforms.tC = { value: A.fels };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float mixA;varying float vMx;varying vec3 vGp,vGn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMx=mixA;vGp=position;vGn=normal;');
      // Zwei Kachelgrößen gemischt, damit sich nichts sichtbar wiederholt; steile Hänge werden Fels
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tB,tC;varying float vMx;varying vec3 vGp,vGn;').replace('#include <map_fragment>', `vec2 gu=vMapUv;mat2 gr=mat2(.8,.6,-.6,.8);
        vec3 gA=mix(texture2D(map,gu).rgb,texture2D(map,gr*gu*.21).rgb,.45),gB=mix(texture2D(tB,gu*.9).rgb,texture2D(tB,gr*gu*.17).rgb,.45);
        float gf=smoothstep(.35,.65,vMx+(gA.g-gB.g)*.5);vec3 gc=mix(gA,gB,gf)*vColor;
        vec3 gn=pow(abs(normalize(vGn)),vec3(3.));gn/=gn.x+gn.y+gn.z;vec3 gp=vGp*.022;
        vec3 rk=texture2D(tC,gp.zy).rgb*gn.x+texture2D(tC,gp.xz).rgb*gn.y+texture2D(tC,gp.xy).rgb*gn.z;rk*=.6+.8*texture2D(tC,gp.xz*4.7).g;
        float st=smoothstep(.93,.8,normalize(vGn).y)*smoothstep(8.,40.,vGp.y);diffuseColor.rgb*=mix(gc,rk,st);`).replace('#include <color_fragment>', '').replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale*smoothstep(260.,30.,length(vViewPosition));'));
    };
    const m = new THREE.Mesh(g, gm); m.receiveShadow = true; this.ground = m; this.land.add(m);

    // Windräder und Ballons
    this.rotors = []; this.balloons = [];
    for (let i = 0; i < 9; i++) {
      const an = i / 9 * 6.28 + 0.4, R = 700 + (i % 3) * 130, x = mid + Math.cos(an) * R, z = mid + Math.sin(an) * R, y = this.height(x, z);
      const t = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.6, 78, 12).translate(0, 39, 0), this.mat.steel); t.position.set(x, y - 4, z);
      const ro = new THREE.Group(); for (let k = 0; k < 3; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(2.4, 36, 0.5).translate(0, 19, 0), this.mat.steel); bl.rotation.z = k * 2.094; ro.add(bl); }
      ro.add(new THREE.Mesh(new THREE.SphereGeometry(2, 12, 8), this.mat.edge));
      ro.position.set(0, 78, 3); t.add(ro); t.rotation.y = Math.atan2(mid - x, mid - z); this.rotors.push(ro); this.land.add(t);
    }
    const cols = [[0xff5a3c, 0xfff1dc], [0x12909c, 0xfff1dc], [0xf6c62f, 0xd8325a]];
    for (let i = 0; i < 6; i++) {
      const bg = new THREE.SphereGeometry(11, 24, 18), bp = bg.attributes.position, bc = new Float32Array(bp.count * 3), cc = cols[i % 3].map(v => new THREE.Color(v));
      for (let k = 0; k < bp.count; k++) { const y = bp.getY(k); if (y < 0) { const s = 1 + y / 22; bp.setX(k, bp.getX(k) * s); bp.setZ(k, bp.getZ(k) * s); bp.setY(k, y * 1.3); } const w = cc[(k % 25) >> 1 & 1]; bc.set([w.r, w.g, w.b], k * 3); }
      bg.setAttribute('color', new THREE.BufferAttribute(bc, 3)); bg.computeVertexNormals();
      const o = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0xff8844, emissiveIntensity: T.night ? 0.25 : 0 }));
      const bk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2, 2.4), this.mat.deck); bk.position.y = -20; o.add(bk);
      const an = i * 1.17 + 1, R = 330 + i * 60; o.position.set(mid + Math.cos(an) * R, 75 + (i * 37) % 70, mid + Math.sin(an) * R); o.userData.y = o.position.y; this.balloons.push(o); this.land.add(o);
    }
  }

  // ---- Strecke --------------------------------------------------------------
  // Querschnitt der Fahrbahn an Stützpunkt i: d seitlich, h nach oben
  ribbon(st, prof, uvs) {
    const n = st.P.length, m = prof.length, pos = [], uv = [], idx = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) {
      const [e, d, h0, rk = 0] = prof[k], h = typeof h0 === 'function' ? h0(i) : h0, w = e * st.hw[i] + (typeof d === 'function' ? d(i) : d) + rk * st.rim[i], P = st.P[i], R = st.R[i], U = st.U[i];
      pos.push(P[0] + R[0] * w + U[0] * h, P[1] + R[1] * w + U[1] * h, P[2] + R[2] * w + U[2] * h);
      uv.push(uvs ? uvs[k] : 0, st.s[i] / 16);
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < m - 1; k++) { const a = i * m + k, b = a + 1, c = a + m, d = c + 1; idx.push(a, b, c, b, d, c); }
    return this.geo(pos, uv, idx);
  }
  geo(pos, uv, idx) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  caps(st, prof) {
    const out = [];
    for (const i of [0, st.P.length - 1]) {
      const pos = [], idx = [], uv = [], P = st.P[i], R = st.R[i], U = st.U[i];
      prof.forEach(([e, d, h, rk = 0]) => { const w = e * st.hw[i] + d + rk * st.rim[i]; pos.push(P[0] + R[0] * w + U[0] * h, P[1] + R[1] * w + U[1] * h, P[2] + R[2] * w + U[2] * h); uv.push(0, 0); });
      for (let k = 1; k < prof.length - 1; k++) i ? idx.push(0, k, k + 1) : idx.push(0, k + 1, k);
      out.push(this.geo(pos, uv, idx));
    }
    return out;
  }
  pieceGeos(pc, paths, land = this.world?.land) {
    const road = [], edge = [], deck = [], lamp = [], sign = [], kerb = [], verge = [], glow = [], T = TYPES[pc.t];
    if (T.deco) return { road, edge, deck, lamp, sign, kerb, verge, glow };
    const xs = [-1, -0.5, 0, 0.5, 1];
    paths.forEach((strips, pi) => strips.forEach(st => {
      road.push(this.ribbon(pi ? { ...st, P: st.P.map(p => [p[0], p[1] + 0.012, p[2]]) } : st, xs.map(e => [e, 0, 0]), xs.map(e => (e + 1) / 2)));
      const cross = pc.t === 'x';
      if (!cross) for (const q of [-1, 1]) {
        const rib = (pr, uvs) => { const r = q > 0; return this.ribbon(st, r ? pr : [...pr].reverse(), uvs && (r ? uvs : [...uvs].reverse())); };
        // Curbs nur in Kurven: flache Keile, die an beiden Enden sanft aus der Fahrbahn steigen. Sonst bündiger Betonstreifen.
        const L = st.s[st.s.length - 1], up = i => T.kerb ? KERB_H * Math.min(1, Math.min(st.s[i], L - st.s[i]) / 4) : 0, lift = f => i => up(i) * f + 0.004;
        (T.kerb ? kerb : deck).push(rib([[q, 0, 0.002], [q, 0, lift(0.7), q * 0.35], [q, 0, lift(1), q * 0.85], [q, 0, lift(0.8), q]], [0, 0.35, 0.85, 1]));
        // Außenkante: am Boden läuft sie als Böschung ins Gelände, in der Höhe fällt sie gerade ab
        const low = i => { const w = q * (st.hw[i] + st.rim[i]), P = st.P[i], R = st.R[i]; return P[1] + R[1] * w - groundAt(land, P[0] + R[0] * w, P[2] + R[2] * w) < 0.6; };
        const lowUp = i => low(i) && st.U[i][1] > 0.7;
        const flat = st.P.every((_, i) => lowUp(i));
        (flat ? verge : deck).push(rib([[q, 0, lift(0.8), q], [q, flat ? q * 0.9 : 0, flat ? -0.2 : -0.12, q]]));
        if (this.T?.night) glow.push(rib([[q, -q * 0.02, 0.012], [q, 0, i => up(i) * 0.4 + 0.016, q * 0.2]]));
      }
      const body = [[1, 0, -0.1, 1], [1, -0.15, -0.5, 1], [0.55, 0, -0.95], [-0.55, 0, -0.95], [-1, 0.15, -0.5, -1], [-1, 0, -0.1, -1]];
      deck.push(this.ribbon(st, body), ...this.caps(st, body));
      if (T.solid) { // Seitenwände bis zum Boden
        const y0 = pc.l * 8, m = [];
        for (const q of [-1, 1]) {
          const pos = [], uv = [], idx = [];
          st.P.forEach((p, i) => { const w = q * (st.hw[i] + st.rim[i] - 0.03), a = V.mad(V.mad(p, st.R[i], w), st.U[i], -0.3); pos.push(...a, a[0], Math.min(a[1], y0 - 0.3), a[2]); uv.push(0, 0, 0, 0); if (i) { const k = i * 2; q > 0 ? idx.push(k - 2, k - 1, k, k - 1, k + 1, k) : idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
          m.push(this.geo(pos, uv, idx));
        }
        if (T.paths[0].strips) { // Schanzenstirn
          const i = st.P[0][1] > st.P[st.P.length - 1][1] ? 0 : st.P.length - 1, p = st.P[i], R = st.R[i], a = V.mad(p, R, -6.95), b = V.mad(p, R, 6.95);
          const f = [a[0], a[1] - 0.2, a[2], b[0], b[1] - 0.2, b[2], a[0], y0 - 0.3, a[2], b[0], y0 - 0.3, b[2]];
          m.push(this.geo([...f, ...f], new Array(16).fill(0), [0, 1, 2, 1, 3, 2, 4, 6, 5, 5, 6, 7]));
        }
        deck.push(...m);
      }
      if (T.tunnel) {
        const arc = r => [...Array(13)].map((_, k) => { const a = Math.PI * k / 12; return [0, Math.cos(a) * r, Math.sin(a) * r * 0.86 - 0.1]; });
        deck.push(this.ribbon(st, arc(7.3)), this.ribbon(st, arc(6.6).reverse()));
        for (const i of [0, st.P.length - 1]) { const pos = [], uv = [], idx = [], o = arc(7.7), n = arc(6.6); o.forEach((a, k) => { for (const c of [a, n[k]]) pos.push(...V.mad(V.mad(st.P[i], st.R[i], c[1]), st.U[i], c[2])), uv.push(0, 0); if (k) { const j = k * 2; idx.push(j - 2, j - 1, j, j - 1, j + 1, j, j - 2, j, j - 1, j - 1, j, j + 1); } }); edge.push(this.geo(pos, uv, idx)); }
        for (const q of [-3, 3]) lamp.push(this.ribbon(st, [[0, q + 0.2, 4.95], [0, q - 0.2, 4.95]]));
      }
    }));
    const st = paths[0][0], mid = st.P.length >> 1;
    const box = (w, h, d, at, dir) => { const g = new THREE.BoxGeometry(w, h, d); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(...st.R[0]).negate(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...st.T[0]))); g.translate(...at); return g; };
    if (T.gantry) {
      const m = V.mad(st.P[0], st.T[0], 16);
      for (const q of [-8.4, 8.4]) deck.push(box(0.9, 8, 0.9, V.add(V.mad(m, st.R[0], q), [0, 3.9, 0])));
      edge.push(box(18, 0.35, 1.3, V.add(m, [0, 9.6, 0])), box(18, 0.35, 1.3, V.add(m, [0, 7, 0])));
    }
    if (pc.t === 'loop' || pc.t === 'loop2') {
      const big = pc.t === 'loop2' ? 1 : 0, sz = 13.5 + big * 4, hh = 12.2 + big * 5;
      const base = V.mad(st.P[0], st.T[0], 48), y = pc.l * 8, y0 = groundAt(land, base[0], base[2]), h = hh + 0.4 + y - y0;
      for (const q of [-13.2, 13.2]) for (const z of [-sz, sz]) { const p = V.mad(V.mad(base, st.R[0], q), st.T[0], z); deck.push(box(0.8, h, 0.8, [p[0], y0 + h / 2 - 0.3, p[2]])); }
      for (const z of [-sz, sz]) { const p = V.mad(base, st.T[0], z); edge.push(box(27, 0.8, 0.8, [p[0], y + hh, p[2]])); }
      for (const q of [-13.2, 13.2]) { const p = V.mad(base, st.R[0], q); deck.push(box(0.6, 0.6, sz * 2, [p[0], y + hh, p[2]])); }
    }
    if (T.feuer) { // brennender Ring über der Lücke
      const p = V.add(V.mad(st.P[0], st.T[0], 64), [0, 7.6, 0]), at = new THREE.Matrix4().makeBasis(new THREE.Vector3(...st.R[0]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...st.T[0]).negate()).setPosition(...p);
      const g = new THREE.TorusGeometry(8.4, 0.45, 10, 56), f = new THREE.TorusGeometry(8.4, 0.2, 8, 56); g.applyMatrix4(at); f.applyMatrix4(at); deck.push(g); lamp.push(f);
      for (const q of [-9.6, 9.6]) { const b = V.mad(p, st.R[0], q), y0 = groundAt(land, b[0], b[2]); deck.push(box(0.8, b[1] - y0 + 0.6, 0.8, [b[0], (b[1] + y0) / 2, b[2]])); }
    }
    if (T.rings) for (const z of [30, 47, 64, 81, 98]) {
      const p = V.add(V.mad(st.P[0], st.T[0], z), [0, 5.5, 0]);
      const g = new THREE.TorusGeometry(8.6, 0.38, 8, 48); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(...st.R[0]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...st.T[0]).negate())); g.translate(...p); (z === 64 ? edge : deck).push(g);
    }
    // Pfeiltafeln an der Kurvenaußenseite
    if (T.signs) {
      const n = pc.t === 'c1' ? 3 : 6;
      for (let k = 0; k < n; k++) {
        const i = Math.round((k + 0.7) / (n + 0.4) * (st.P.length - 1)), p = V.add(V.mad(st.P[i], st.R[i], 8.4), [0, 1, 0]);
        const nrm = new THREE.Vector3(...st.R[i]).negate(), g = new THREE.BoxGeometry(2.2, 1.3, 0.16); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), nrm), new THREE.Vector3(0, 1, 0), nrm)); g.translate(...p); sign.push(g);
      }
    }
    return { road, edge, deck, lamp, sign, kerb, verge, glow, mid };
  }
  mergeTo(group, parts, mats = this.mat) {
    for (const k of ['road', 'edge', 'deck', 'lamp', 'sign', 'kerb', 'verge', 'glow']) {
      const list = parts.flatMap(p => p[k]).map(g => g.index ? g.toNonIndexed() : g);
      if (!list.length) continue;
      const m = new THREE.Mesh(mergeGeometries(list), mats[k]); m.castShadow = !['lamp', 'glow', 'verge'].includes(k); m.receiveShadow = true; group.add(m);
    }
  }
  banner(txt) {
    this.bt ||= {};
    return this.bt[txt] ||= new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.25, map: canvasTex(1024, 128, (g, w, h) => {
      g.fillStyle = '#101820'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff';
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) & 1) { g.fillRect(i * 32, j * 32, 32, 32); g.fillRect(w - 192 + i * 32, j * 32, 32, 32); }
      g.font = '800 104px Archivo, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 8);
    }) });
  }
  buildTrack(world, plain) {
    this.clear(this.trackG); this.world = world; this.anim = []; this.buildHills(world.land);
    const pcs = world.track.pieces, parts = pcs.map((pc, i) => this.pieceGeos(pc, world.pieceStrips[i]));
    this.mergeTo(this.trackG, parts);
    pcs.forEach((pc, i) => {
      if (TYPES[pc.t].feuer) this.flames(world.pieceStrips[i][0][0]);
      const g = TYPES[pc.t].gantry; if (!g) return;
      const st = world.pieceStrips[i][0][0], m = V.mad(st.P[0], st.T[0], 16), ry = Math.atan2(-st.T[0][0], -st.T[0][2]);
      for (const q of [0, Math.PI]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(17.4, 2.2), this.banner(g)); b.position.set(m[0], m[1] + 8.3, m[2]); b.rotation.y = ry + q; b.translateZ(0.1); b.material.side = THREE.FrontSide; this.trackG.add(b); }
      const line = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.6), this.check ||= new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTex(384, 48, (g, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) & 1 ? '#fff' : '#15181d'; g.fillRect(x * 24, y * 24, 24, 24); } }) }));
      line.rotation.set(-Math.PI / 2, 0, ry, 'YXZ'); line.rotation.order = 'YXZ'; line.rotation.set(-Math.PI / 2, ry, 0); line.position.set(m[0], m[1] + 0.03, m[2]); line.receiveShadow = true; this.trackG.add(line);
    });
    // Stützen
    const q = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3();
    if (world.pillars.length) {
      const a = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 1.1, 1, 14).translate(0, 0.5, 0), this.mat.deck, world.pillars.length), b = new THREE.InstancedMesh(new THREE.BoxGeometry(9, 0.7, 1.6), this.mat.deck, world.pillars.length);
      world.pillars.forEach((p, i) => { q.makeScale(1, p.h + 0.5, 1).setPosition(p.x, p.y - 0.5, p.z); a.setMatrixAt(i, q); X.set(p.r[0], 0, p.r[2]).normalize(); Z.crossVectors(X, Y); q.makeBasis(X, Y, Z).setPosition(p.x, p.y + p.h - 0.1, p.z); b.setMatrixAt(i, q); });
      a.castShadow = b.castShadow = a.receiveShadow = true; this.trackG.add(a, b);
    }
    this.buildTrees(world, plain);
    for (const p of world.decos) this.trackG.add(this.kulisse(p));
  }
  // Kulisse aufstellen; bewegte Teile melden sich in this.anim an
  kulisse(p) {
    const m = decoAt(p), k = baueKulisse(p.t, { night: this.T?.night, theme: this.theme, deck: this.mat.deck, rakete: this.world?.raketen?.get(p), beimStart: () => this.beimStart?.() }); k.g.position.set(m.x, m.y, m.z); k.g.rotation.y = m.ry; if (k.tick) (this.anim ||= []).push({ f: k.tick, p: k.g.position }); return k.g;
  }
  flames(st) {
    const f = flammen(); f.g.position.set(...V.add(V.mad(st.P[0], st.T[0], 64), [0, 7.6, 0])); f.g.rotation.y = Math.atan2(st.T[0][0], st.T[0][2]); this.trackG.add(f.g); this.anim.push({ f: f.tick, p: f.g.position });
  }
  // Eine Gruppe Fototafeln: items = { x, y, z, w, h, cell, c }
  boards(tex, items, shadow) {
    const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), M = new THREE.Matrix4(), cell = new Float32Array(items.length);
    const mat = boardShader(new THREE.MeshStandardMaterial({ map: A[tex], normalMap: A[tex + '_n'], alphaTest: 0.2, alphaToCoverage: true, roughness: 0.95, envMapIntensity: 1.5, normalScale: new THREE.Vector2(0.6, 0.6) }), this.bu, false);
    mat.customProgramCacheKey = () => 'board';
    const im = new THREE.InstancedMesh(g, mat, items.length);
    items.forEach((t, i) => { im.setMatrixAt(i, M.makeScale(t.w, t.h, 1).setPosition(t.x, t.y, t.z)); im.setColorAt(i, t.c); cell[i] = t.cell; });
    g.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 1)); im.frustumCulled = false; im.receiveShadow = true;
    if (shadow) { const d = boardShader(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: A[tex], alphaTest: 0.35, side: THREE.DoubleSide }), this.bu, true); d.customProgramCacheKey = () => 'boardS'; im.customDepthMaterial = d; im.castShadow = true; }
    this.trackG.add(im); return im;
  }
  stones() {
    if (this.sg) return this.sg; const mk = (o, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n.map(v => v / 100), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setIndex(o.i); g.computeBoundingBox(); const b = g.boundingBox, s = 2.4 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z); g.translate(-(b.min.x + b.max.x) / 2, -b.min.y - 0.12, -(b.min.z + b.max.z) / 2); g.scale(s, s, s); return { g, m }; };
    const mat = n => { for (const t of [A[n], A[n + '_n']]) if (t) { t.flipY = false; t.needsUpdate = true; } return new THREE.MeshStandardMaterial({ map: A[n], normalMap: A[n + '_n'], roughness: 0.9 }); }, a = mat('stein_a'), b = mat('stein_b');
    return this.sg = { a: A.steine.a.map(o => mk(o, a)), b: [...A.steine.b.map(o => mk(o, b)), ...A.steine.a.slice(0, 2).map(o => mk(o, b))] };
  }
  buildTrees(world, plain) {
    const T = this.T, salz = this.theme === 'salz', c = f => new THREE.Color(f, f, f), v = t => 0.75 + hash(t.x, t.z) * 0.4, by = k => world.trees.filter(t => t.kind === k), one = t => hash(t.z, t.x) > 0.5 ? 1 : 0;
    const items = salz
      ? [...by('busch').map(t => ({ ...t, h: 6.3 * 1.15 * t.s, cell: one(t) })), ...by('aloe').map(t => ({ ...t, h: 3.4 * t.s, cell: 2 + one(t) }))]
      : [...by('tanne').map(t => ({ ...t, h: (13 + t.k * 8) * t.s, cell: one(t) })), ...by('laub').map(t => ({ ...t, h: (one(t) ? 11.5 : 9) * t.s, cell: 2 + one(t), herbst: !T.night && hash(t.x, 7) > 0.45 }))];
    if (items.length && A.trees1) this.boards(salz ? 'trees2' : 'trees1', items.map(t => ({ x: t.x, y: t.y - 0.1, z: t.z, h: t.h, w: t.h * 2 / 3, cell: t.cell, c: t.herbst ? new THREE.Color(2.3, 1.25, 0.5).multiplyScalar(v(t)) : c(v(t) * 1.25) })), true);
    const M = new THREE.Matrix4(), rocks = by('fels');
    if (rocks.length && A.steine) { const set = this.stones()[salz ? 'b' : 'a']; set.forEach((s, k) => { const l = rocks.filter((_, i) => i % set.length === k); if (!l.length) return; const im = new THREE.InstancedMesh(s.g.clone(), s.m, l.length); l.forEach((t, i) => im.setMatrixAt(i, M.makeRotationY(t.a).scale(new THREE.Vector3(t.s, t.s, t.s)).setPosition(t.x, t.y, t.z))); im.castShadow = im.receiveShadow = true; this.trackG.add(im); }); }
    this.grass = null; if (!T.grass || plain || !A.grass) return;
    const N = 22000, a = new THREE.Color(T.grass[0]), b = new THREE.Color(T.grass[1]), out = [], all = world.strips;
    for (let i = 0; i < N * 1.6 && out.length < N && all.length; i++) {
      const st = all[i % all.length], k = Math.random() * st.P.length | 0, q = (Math.random() < 0.5 ? -1 : 1) * (7.8 + Math.random() ** 1.8 * 20), j = (Math.random() - 0.5) * 5, x = st.P[k][0] + st.R[k][0] * q + st.T[k][0] * j, z = st.P[k][2] + st.R[k][2] * q + st.T[k][2] * j;
      const y = world.ground(x, z);
      if (Math.abs(st.R[k][1]) > 0.3 || all.some(o => x > o.lo[0] - 8 && x < o.hi[0] + 8 && z > o.lo[2] - 8 && z < o.hi[2] + 8 && o.P.some(p => p[1] - y < 3 && Math.hypot(p[0] - x, p[2] - z) < 7.5))) continue;
      if (world.yard && Math.hypot(x - world.yard.x, z - world.yard.z) < world.yard.r) continue;
      const h = 0.6 + Math.random() * 0.75; out.push({ x, y: y - 0.03, z, h, w: h * (Math.random() < 0.5 ? -1 : 1), cell: Math.random() * 4 | 0, c: a.clone().lerp(b, Math.random()).multiplyScalar(1.1 + Math.random() * 0.6) });
    }
    this.grass = this.boards('grass', out, false); this.grass.material.side = THREE.DoubleSide; this.grass.visible = this.hq;
  }
  // Halbtransparente Vorschau eines Teils
  ghostPiece(pc, ok) {
    const g = new THREE.Group(), c = ok === 'sel' ? 0xffd23c : ok ? 0x35e0c0 : 0xff3355;
    const mat = this.gm ||= {}; const k = ok === 'sel' ? 'c' : ok ? 'a' : 'b';
    mat[k] ||= new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.5, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    if (TYPES[pc.t].deco) { const q = this.kulisse(pc); this.anim = this.anim.filter(a => a.p !== q.position); q.traverse(o => { if (o.isMesh) o.material = mat[k]; if (o.isPoints || o.userData.keinGeist) o.visible = false; }); g.add(q); return g; }
    this.mergeTo(g, [this.pieceGeos(pc, samplePiece(pc))], { road: mat[k], edge: mat[k], deck: mat[k], lamp: mat[k], sign: mat[k], kerb: mat[k], verge: mat[k], glow: mat[k] });
    g.traverse(o => { o.castShadow = false; }); return g;
  }
  render(dt, focus, wide = 95) {
    this.time += dt; this.skyU.t.value = this.time; this.sky.position.copy(this.cam.position); this.bu.eye.value.copy(this.cam.position);
    for (const a of this.anim || []) a.f(dt, focus ? Math.hypot(focus.x - a.p.x, focus.z - a.p.z) : 1e9, this.time);
    for (const r of this.rotors || []) r.rotation.z += dt * 0.7;
    (this.balloons || []).forEach((b, i) => { b.position.y = b.userData.y + Math.sin(this.time * 0.25 + i * 2) * 5; });
    if (focus) {
      const c = this.sun.shadow.camera; if (c.right !== wide) { c.left = c.bottom = -wide; c.right = c.top = wide; c.near = 1; c.far = 900; c.updateProjectionMatrix(); }
      const st = wide / 512; const fx = Math.round(focus.x / st) * st, fz = Math.round(focus.z / st) * st;
      this.sun.target.position.set(fx, 0, fz); this.sun.position.copy(this.skyU.sun.value).multiplyScalar(400).add(this.sun.target.position);
    }
    const e = this.retro.enabled = this.edge > 0.001; if (e) { this.retro.uniforms.edge.value = this.edge; const a = this.cam.aspect; this.retro.uniforms.res.value.set(Math.round(a > 1 ? 200 * a : 200), Math.round(a > 1 ? 200 : 200 / a)); }
    if (this.hq || e) this.comp.render(dt); else this.r.render(this.scene, this.cam);
  }
}
