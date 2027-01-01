// Darstellung der Bergwelt: Licht, Himmel, Luft, Gelände, Wald, Felsen, Kräuter, Wasser
import * as THREE from 'three';
import { asche } from './schau.js';
import { Arenabau } from './arenabau.js';
import { himmelskugel, luftperspektive } from '../../car_driving_common/js/himmel.js';
import { tannenGeo } from './baum.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { A } from './dateien.js';
import { C, rand } from './berg.js';
import { Kiesel, wasserMaterial, wasserNetze } from './wasser.js';
import { Wasserfaelle, talNetze } from './wasserfall.js';
import { talTuck } from './taeler.js';
import { Wesen3D } from './wesen.js';
import { Figuren3D } from './figuren.js';
import { Bauten3D } from './gebaeude.js';
import { FUGEN, lavaMaterial, steinbruecke, Vulkanwelt } from './lava.js';
import { Urwald } from './urwald.js';

// w: Stauchung des Himmelsbilds, k: Helligkeit; sonne/luft/dunst: Farben von Licht und Ferne
const HIMMEL = {
  wolken: { w: 0.568, k: 1.15, sonne: 0xfff1de, si: 5.2, luft: [0.42, 0.56, 0.78], glut: [0.95, 0.9, 0.8], dichte: 0.00021, exp: 0.86, boden: [0.13, 0.14, 0.08], bild: 0.5949 },
  klar: { w: 0.331, k: 1.55, sonne: 0xffe6c4, si: 5.4, luft: [0.42, 0.55, 0.74], glut: [1.05, 0.88, 0.68], dichte: 0.00028, exp: 0.86, boden: [0.13, 0.13, 0.08], bild: 0.6005 },
  abend: { w: 0.195, k: 2.5, sonne: 0xffd2a0, si: 5.6, luft: [0.40, 0.50, 0.70], glut: [1.25, 0.86, 0.55], dichte: 0.00026, exp: 0.84, boden: [0.15, 0.14, 0.12], bild: 0.5996 },
  // Vulkanregion: Abendhimmel, rötlich und dunstig von Rauch und Asche
  vulkan: { karte: 'abend', w: 0.195, k: 3.1, sonne: 0xffc793, si: 5.2, luft: [0.44, 0.38, 0.38], glut: [1.3, 0.72, 0.38], dichte: 0.00046, exp: 0.98, boden: [0.26, 0.19, 0.15], bild: 0.5996 }
};
const U = { sunD: { value: new THREE.Vector3(0, 1, 0) }, luft: { value: new THREE.Vector3() }, glut: { value: new THREE.Vector3() }, dichte: { value: 0.0002 }, tal: { value: 0 }, zeit: { value: 0 }, auge: { value: new THREE.Vector3() }, mitte: { value: new THREE.Vector3() }, sunC: { value: new THREE.Color() }, nahD: { value: 36 }, halmB: { value: 0.0011 }, kiesT: { value: new THREE.Vector4(1, 1, 1, 1) }, steinT: { value: new THREE.Vector3(1, 1, 1) }, schM: { value: new THREE.Vector4(0, 0, 40, 55) } }; // schM: Mitte der Schattenkarte und Übergang zu den vorberechneten Schatten
// kiesT: Schotter,: Farbton und Anteil der groben Flecken


// Luftperspektive mit Höhenabnahme und Sonnenglut. Jedes Material der Welt läuft hier durch.
export const luft = luftperspektive({ U, tal: 'tal', abnahme: 0.0022, glut: 0.35, blau: 1.45, extraZuerst: true, schluessel: (m, _, nr) => 'w' + (m.userData.key || nr), kopf: 'uniform vec3 sunD,luft,glut,mitte,sunC;uniform float dichte,tal,zeit;' });
// Direktes Licht mit vorberechnetem Hangschatten multiplizieren, Umgebungslicht mit Verschattung
// glanz: Anteil des Sonnenglanzes. Nadeln und Blätter bekommen wenig, sonst werden sie im Gegenlicht zu beigen Flächen
const lichtChunk = (sonne, ao, glanz) => [['#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );directLight.color*=${sonne};`)], ['#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=${ao};reflectedLight.indirectSpecular*=${ao};${glanz ? `reflectedLight.directSpecular*=${glanz};` : ''}`]];
const patch = (src, list) => list.reduce((s, [a, b]) => { if (!s.includes(a)) console.warn('Shader-Stelle fehlt', a.slice(0, 60)); return s.replace(a, () => b); }, src);

const VV = 48; // Zellen je Geländekachel
export class Welt {
  // kanten: Kantenglättung im Bild selbst, für die Stufen ohne Nachbearbeitung
  constructor(canvas, kanten = false) {
    this.kanten = kanten; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: kanten, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.szene = new THREE.Scene(); this.kam = new THREE.PerspectiveCamera(60, 1, 0.2, 16000); this.nahU = U.nahD; this.stufe = 2; this.fein = 1;
    const u = this.hu = { map: { value: null }, w: { value: 1 }, k: { value: 1 }, dreh: { value: 0 }, luft: U.luft, glut: U.glut, sunD: U.sunD, boden: { value: new THREE.Vector3() }, env: { value: 0 } };
    const h = himmelskugel(r, u, { glut: 0.35, saum: 0.16, dicht: 0.72 }); this.himmel = h.himmel; this.envS = h.envS; this.pm = h.pm; this.szene.add(h.himmel);
    this.sonne = new THREE.DirectionalLight(0xffffff, 5); this.sonne.castShadow = true; this.sonne.shadow.mapSize.set(2048, 2048); this.sonne.shadow.bias = -0.0005; this.sonne.shadow.normalBias = 0.05; this.szene.add(this.sonne, this.sonne.target);
    this.comp = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); this.comp.addPass(new RenderPass(this.szene, this.kam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.12, 0.7, 1.4); this.comp.addPass(this.bloom); const aus = new OutputPass(); this.comp.addPass(aus);
    // Ein einziger ungültiger Bildpunkt (NaN, unendlich, negativ) würde beim Überstrahlen zu einem großen schwarzen Quadrat: vorher aussortieren
    { const px = this.heilP = { value: new THREE.Vector2() }, heil = krank => `uniform vec2 heilP;bool krank(vec3 c){${krank}}vec4 heil(sampler2D t,vec2 u){vec4 c=texture2D(t,u);if(krank(c.rgb)){c=vec4(0.);float n=0.;for(int i=0;i<4;i++){vec4 q=texture2D(t,u+heilP*vec2(i<2?1.:-1.,i==0||i==2?1.:-1.));if(!krank(q.rgb)){c+=q;n+=1.;}}c=n>0.?c/n:vec4(0.,0.,0.,1.);}return vec4(clamp(c.rgb,0.,200.),c.a);}\nvoid main()`;
      for (const [m, k] of [[this.bloom.materialHighPassFilter, 'uvec3 b=floatBitsToUint(c)&0x7f800000u;return b.x==0x7f800000u||b.y==0x7f800000u||b.z==0x7f800000u;'], [aus.material, 'return !(c.r>-1e6&&c.r<1e6&&c.g>-1e6&&c.g<1e6&&c.b>-1e6&&c.b<1e6);']]) { m.uniforms.heilP = px; m.fragmentShader = patch(m.fragmentShader, [['void main()', heil(k)], ['texture2D( tDiffuse, vUv )', 'heil(tDiffuse,vUv)']]); m.needsUpdate = true; } }
    this.himmelL = new THREE.HemisphereLight(0xffffff, 0x445533, 3); this.himmelL.visible = false; this.szene.add(this.himmelL); this.land = new THREE.Group(); this.szene.add(this.land); this.material(); this.groesse(); addEventListener('resize', () => this.groesse());
  }
  groesse() {
    const w = innerWidth, h = innerHeight, S = this.stufe; let d = Math.min(devicePixelRatio || 1, [1, 1, 1.6][S]); if (!S) d = Math.min(d, 1000 / Math.max(w, h)) * this.fein; else if (this.grenze) d = Math.min(d, this.grenze / Math.max(w, h));
    this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.comp.setPixelRatio(S > 1 ? d : 1); this.comp.setSize(S > 1 ? w : 4, S > 1 ? h : 4); this.heilP.value.set(1.5 / (w * d), 1.5 / (h * d)); this.kam.aspect = w / h; this.kam.updateProjectionMatrix();
  }
  // 2 hoch, 1 mittel, 0 einfach: kein Schattenwurf, keine Umgebungsspiegelung im Gelände, weniger Pflanzen und Auflösung
  guete(S) {
    if (this.stufe === S) return; this.stufe = S; this.fein = 1; const s = this.sonne.shadow; s.map?.dispose(); s.map = null; s.mapSize.setScalar(S > 1 ? 4096 : 2048); this.sonne.castShadow = S > 0; U.nahD.value = [13, 26, 36][S]; U.halmB.value = [0.0023, 0.0015, 0.0011][S]; // Halme nie schmaler als ein Bildpunkt, sonst flimmern sie
    if (S) delete this.gm.defines.EINFACH; else this.gm.defines.EINFACH = ''; this.gm.needsUpdate = true; for (const m of [this.tFern, this.tNah, this.km]) { m.alphaToCoverage = S > 1 || this.kanten; m.needsUpdate = true; } this.wo = null; this.fernNetz(); this.licht(); this.groesse();
  }
  // Nach dem Umstellen alle Shader im Hintergrund übersetzen, damit das Bild danach nicht stockt (höchstens 20 s warten)
  async vorbereiten() { this.wo = null; const k = this.kam.position; this.umgebung(k.x, k.z); await Promise.race([this.r.compileAsync(this.szene, this.kam), new Promise(f => setTimeout(f, 20000))]); }
  // Umgebungslicht: volle Himmelsspiegelung oder ein einfaches Himmel-Boden-Licht; Wasser und Metall spiegeln immer
  licht() { const e = this.env?.texture, arm = !this.stufe; if (!e) return; this.szene.environment = arm ? null : e; this.himmelL.visible = arm; for (const m of [this.wm, this.stahl, ...this.baut.glanz]) { m.envMap = arm ? e : null; m.needsUpdate = true; } if (this.auto) this.spiegel(this.auto); }
  spiegel(g) { this.auto = g; const e = this.stufe ? null : this.env.texture; g.traverse(o => { if (o.material?.isMeshStandardMaterial && o.material.envMap !== e) { o.material.envMap = e; o.material.needsUpdate = true; } }); }

  material() {
    // Gelände: 8 Lagen, nach Höhenbild ineinander verzahnt, zwei Kachelgrößen, Fels von drei Seiten projiziert
    const gel = this.gm = new THREE.MeshStandardMaterial({ roughness: 1 });
    luft(gel, s => {
      s.uniforms.tF = { value: A.boden }; s.uniforms.tN = { value: A.bodenN }; s.uniforms.kiesT = U.kiesT; s.uniforms.schM = U.schM;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wa,wb,li;varying vec4 vA,vB,vL;varying vec3 vGN,vGP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=wa;vB=wb;vL=li;vGN=normal;vGP=position;');
      s.fragmentShader = patch(s.fragmentShader, [['#include <common>', `#include <common>
        precision highp sampler2DArray;uniform sampler2DArray tF,tN;uniform vec4 kiesT,schM;varying vec4 vA,vB,vL;varying vec3 vGN,vGP;vec3 gNo;float gRa,gSu;
        void lage(float k,vec2 p,float sk,float fern,out vec3 c,out vec3 n){vec2 a=p*sk,b=mat2(.8,.6,-.6,.8)*p*sk*.17;c=mix(texture(tF,vec3(a,k)).rgb,texture(tF,vec3(b,k)).rgb,fern);n=mix(texture(tN,vec3(a,k)).rgb,texture(tN,vec3(b,k)).rgb,fern*.7);n.xy=n.xy*2.-1.;}
        #ifdef VULKAN
        // Dieselben Lagen, hier als Basalt, Asche, Lavakruste, schwarzer Sand und Tuff
        vec3 gGl=vec3(0.);${FUGEN}
        vec3 vul(int i,vec3 c,float gm){float l=dot(c,vec3(.333));if(i==0)return mix(c,vec3(.55,1.,.35)*l,.45)*.92;if(i==1)return mix(c,vec3(.8,.85,.5)*l,.4)*.8;if(i==2)return l*mix(vec3(.34,.305,.29),vec3(.48,.41,.37),gm);if(i==3)return l*mix(vec3(.29,.27,.27),vec3(.46,.41,.38),smoothstep(.3,.7,gm));if(i==4)return l*mix(vec3(.27,.252,.245),vec3(.43,.385,.355),gm);if(i==5)return l*vec3(.17,.148,.138);if(i==6)return l*vec3(.34,.31,.29);return l*mix(vec3(.5,.36,.29),vec3(.74,.55,.38),smoothstep(.35,.65,gm));}
        // Risse, in denen es noch glüht
        void glimmen(float w,vec2 P,float ent,vec3 n){if(w<.3)return;vec2 q=P*.8+n.xz*.5+vec2(sin(P.y*.9),cos(P.x*.8))*.35;vec2 f=fugen(q);float fe=fwidth(q.x)+fwidth(q.y),k=smoothstep(.3,.95,w),r=smoothstep(.02+.07*k+fe*.6,.0,f.x)*(1.-smoothstep(.5,1.5,fe)*.75);gGl=glutfarbe(r*k*(.5+.42*fract(f.y*5.3))*(.85+.15*sin(zeit*1.1+f.y*20.)))+vec3(.1,.014,.002)*k*k;}
        #endif`],
      ['#include <map_fragment>', `
        #ifdef EINFACH
        // Ältere Geräte: nur die zwei stärksten Lagen, ein Bild je Lage, Fels von der Hauptseite, keine Feinstruktur im Licht
        vec3 N0=normalize(vGN);float ent=length(vViewPosition);vec2 P=vGP.xz;vec3 an=abs(N0);float vk=1.;
        #ifdef SCHAU
        vk=1.-smoothstep(118.,158.,length(P-vec2(176.,352.))+13.*sin(P.x*.045+1.)*sin(P.y*.038));
        #endif

        float w[8];w[0]=vA.x;w[1]=vA.y;w[2]=vA.z;w[3]=vA.w;w[4]=vB.x;w[5]=vB.y;w[6]=vB.z;w[7]=vB.w;int i1=0,i2=0;float w1=-1.,w2=-1.;
        for(int i=0;i<8;i++){if(w[i]>w1){w2=w1;i2=i1;w1=w[i];i1=i;}else if(w[i]>w2){w2=w[i];i2=i;}}
        vec2 pf=an.y>.6?P:an.x>an.z?vGP.zy:vGP.xy;vec3 gx=dFdx(vGP),gy=dFdy(vGP);vec2 fx=an.y>.6?gx.xz:an.x>an.z?gx.zy:gx.xy,fy=an.y>.6?gy.xz:an.x>an.z?gy.zy:gy.xy;
        float gm=texture(tN,vec3(P*.0083,2.)).b,g3=textureGrad(tN,vec3(pf*.011,3.),fx*.011,fy*.011).b;vec3 col=vec3(0.);float sm=0.;gRa=.95;
        for(int j=0;j<2;j++){int i=j==0?i1:i2;float b=j==0?w1:w2;if(b<.06)continue;bool f=i==3||i==7;float sk=i==3?.19:i==7?.1:i==4?.16:i==5?.075:i==6?.42:i==1?.46:.3;sk*=ent>45.?.4:1.;
          // Waldboden ist sehr feinkörnig: größere Kachel und weichere Bildstufe, sonst krabbeln die Punkte beim Fahren
          float we=i==1?2.:i==0||i==6||i==2?1.7:1.25;if(i==1)sk*=.62;
          vec3 c=f?textureGrad(tF,vec3(pf*sk,i),fx*sk*we,fy*sk*we).rgb:textureGrad(tF,vec3(P*sk,i),gx.xz*sk*we,gy.xz*sk*we).rgb;
          if(i==0)c=mix(vec3(dot(c,vec3(.33))),c,.72)*mix(vec3(.5,.62,.5),vec3(.92,.86,.7),smoothstep(.35,.65,gm));else if(i==1)c=mix(textureLod(tF,vec3(P*sk,1.),5.).rgb,c,.55),c=mix(vec3(dot(c,vec3(.33))),c,.7)*mix(vec3(.62,.78,.55),vec3(1.2,1.1,.95),smoothstep(.36,.62,gm));else if(i==2)c*=mix(.75,1.2,gm);else if(i==4)c*=.89;else if(i==5){c*=.9;if(j==0)gRa=.3;}else if(i==6)c=mix(c*vec3(1.2,1.12,.98),textureGrad(tF,vec3(P*.31,2.),gx.xz*.5,gy.xz*.5).rgb*vec3(1.02,.98,.9),kiesT.w*smoothstep(.42,.6,textureGrad(tN,vec3(P*.047,2.),gx.xz*.047,gy.xz*.047).b));
          #ifdef VULKAN
          c=mix(c,vul(i,i==4?textureGrad(tF,vec3(P*.3,6.),gx.xz*.4,gy.xz*.4).rgb*1.2:i==5?textureGrad(tF,vec3(P*.2,3.),gx.xz*.3,gy.xz*.3).rgb:c,gm),vk);if(i==5&&j==0&&vk>.5)gRa=.95;
          #endif
          if(i==6)c*=kiesT.rgb;col+=c*b;sm+=b;}
        col/=max(sm,.01);float na=vL.w;col*=mix(1.,.45,na);float fel=w[3]+w[7]+w[2]*.6+.25*w[4];col*=mix(1.,mix(.5,1.35,g3),fel*.8);diffuseColor.rgb=col;gNo=N0;gSu=vL.x*(1.-vL.y);
        #ifdef VULKAN
        glimmen(w[5],P,ent,N0);gGl*=vk;
        #endif
        #else
        vec3 N0=normalize(vGN);float ent=length(vViewPosition);float fe=mix(.22,.8,smoothstep(12.,110.,ent));vec2 P=vGP.xz;float vk=1.;
        #ifdef SCHAU
        vk=1.-smoothstep(118.,158.,length(P-vec2(176.,352.))+13.*sin(P.x*.045+1.)*sin(P.y*.038));
        #endif
        float w[8];w[0]=vA.x;w[1]=vA.y;w[2]=vA.z;w[3]=vA.w;w[4]=vB.x;w[5]=vB.y;w[6]=vB.z;w[7]=vB.w;
        float g1=texture(tN,vec3(P*.0083,2.)).b,g2=texture(tN,vec3(P.yx*.0021+.3,3.)).b,gm=g1*.55+g2*.45;
        vec3 ax=pow(abs(N0),vec3(5.));ax/=ax.x+ax.y+ax.z;
        vec3 C[8];vec3 D[8];float H[8];float top=0.;
        for(int i=0;i<8;i++){H[i]=0.;if(w[i]<.012)continue;vec3 c,n,d;float k=float(i);
          if(i==3||i==7){float sk=i==3?.19:.1;vec3 c1,n1,c2,n2;lage(k,P,sk,fe,c,n);d=vec3(n.x,0.,n.y)*ax.y;float h=n.z*ax.y;c*=ax.y;
            if(ax.x>.02){lage(k,vGP.zy,sk,fe,c1,n1);c+=c1*ax.x;d+=vec3(0.,n1.y,n1.x)*ax.x;h+=n1.z*ax.x;}if(ax.z>.02){lage(k,vGP.xy,sk,fe,c2,n2);c+=c2*ax.z;d+=vec3(n2.x,n2.y,0.)*ax.z;h+=n2.z*ax.z;}n.z=h;d*=1.5;}
          else{lage(k,P,i==4?.16:i==5?.075:i==6?.42:i==1?.46:.3,i==5?fe*.3:fe,c,n);d=vec3(n.x,0.,n.y)*(i==4?.55:i==5?.6:1.);}
          C[i]=c;D[i]=d;H[i]=w[i]+(n.z-.5)*.55*min(1.,w[i]*4.);top=max(top,H[i]);}
        vec3 col=vec3(0.);vec3 dn=vec3(0.);float sm=0.,ra=0.;
        for(int i=0;i<8;i++){if(w[i]<.012)continue;float b=max(H[i]-top+.2,0.);if(b<=0.)continue;vec3 c=C[i];float r=.95;
          if(i==0){c=mix(vec3(dot(c,vec3(.33))),c,.72)*mix(vec3(.5,.62,.5),vec3(.92,.86,.7),smoothstep(.35,.65,gm));}else if(i==1){c=mix(vec3(dot(c,vec3(.33))),c,.7)*mix(vec3(.62,.78,.55),vec3(1.2,1.1,.95),smoothstep(.36,.62,gm));}else if(i==2)c*=mix(.75,1.2,gm);else if(i==3)c*=mix(vec3(.62,.62,.64),vec3(1.12,1.08,1.02),smoothstep(.3,.7,gm));
          else if(i==4){c*=mix(.84,.94,gm)*vec3(.97,.985,1.);r=.6;}else if(i==5){c*=.9;r=.16;}else if(i==6){c=mix(c*vec3(1.2,1.12,.98),texture(tF,vec3(P*.31,2.)).rgb*vec3(1.02,.98,.9),kiesT.w*smoothstep(.42,.6,texture(tN,vec3(P*.047,2.)).b));r=.8;c*=kiesT.rgb;}
          #ifdef VULKAN
          {vec3 cv=c;if(i==4)cv=texture(tF,vec3(P*.3,6.)).rgb*.55+texture(tF,vec3(P*.085,6.)).rgb*.6;else if(i==5)cv=texture(tF,vec3(P*.2,3.)).rgb;c=mix(c,vul(i,cv,gm),vk);r=mix(r,.93,vk);}
          #endif
          col+=c*b;dn+=D[i]*b;ra+=r*b;sm+=b;}
        col/=sm;dn/=sm;gRa=ra/sm;float na=vL.w;col*=mix(1.,.45,na);gRa=mix(gRa,.42,na);
        float wf=smoothstep(60.,420.,ent),fel=w[3]+w[7]+w[2]*.6+.25*w[4];vec3 g3=texture(tN,vec3(vGP.zy*.011,3.)).rgb*ax.x+texture(tN,vec3(P*.011,3.)).rgb*ax.y+texture(tN,vec3(vGP.xy*.011,3.)).rgb*ax.z,g4=texture(tN,vec3(vGP.zy*.0024,7.)).rgb*ax.x+texture(tN,vec3(P*.0024,7.)).rgb*ax.y+texture(tN,vec3(vGP.xy*.0024,7.)).rgb*ax.z;
        col*=mix(1.,mix(.55,1.3,g3.b*.6+g4.b*.4),fel*(.35+.65*wf));vec2 gg=((g3.xy-.5)*2.6+(g4.xy-.5)*3.)*fel*(.3+.7*wf);
        diffuseColor.rgb=col;gNo=normalize(N0+dn*mix(1.,.45,smoothstep(20.,200.,ent))+vec3(gg.x*(1.-ax.x),gg.y*.5,gg.x*ax.x+gg.y*ax.y));
        float rand0=smoothstep(schM.z,schM.w,length(vGP.xz-schM.xy));gSu=vL.x*mix(1.,1.-vL.y,rand0);
        #ifdef VULKAN
        glimmen(w[5],P,ent,gNo);gGl*=vk;
        #endif
        #endif`],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=gRa;'], ['#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gNo,0.)).xyz);'], ['#include <emissivemap_fragment>', `#ifdef VULKAN
// Dunst und helle Hänge gegenüber hellen die Schatten auf, sonst verschwindet das Gelände auf dunkler Asche
totalEmissiveRadiance+=gGl+vk*diffuseColor.rgb*vec3(1.02,.92,.86)*(.55+.45*gNo.y)*(.6+.4*vL.z)*(.3+1.05*dot(gNo,normalize(vec3(-.5,.5,.6))));
#endif`], ...lichtChunk('gSu', 'vL.z')]);
    });
    // Felsen: Fotoscan, in Schneelagen oben zugeschneit
    this.fm = {}; for (const n of ['moos', 'grau', 'block', 'stamm', 'stumpf']) { const m = this.fm[n] = new THREE.MeshStandardMaterial({ map: A[n], normalMap: A[n + '_n'], roughness: 0.92 }); m.userData.key = 'fels'; luft(m, s => { s.uniforms.steinT = U.steinT;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 inf;varying vec3 vI,vWN;varying float vHo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvI=inf;vWN=normalize(mat3(instanceMatrix)*normal);vHo=position.y;');
      s.fragmentShader = patch(s.fragmentShader, [['#include <common>', '#include <common>\nvarying vec3 vI,vWN;varying float vHo;uniform vec3 steinT;'], ['#include <color_fragment>', 'diffuseColor.rgb*=steinT;float sn=smoothstep(.35,.7,normalize(vWN).y+(diffuseColor.g-.3)*.4)*vI.z;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.85,.9),sn);float fus=mix(.45,1.,smoothstep(0.,.55,vHo));'], ...lichtChunk('vI.x', '(vI.y*fus)')]);
    }); }
    // Tannen nah: Äste aus Karten (baum.js). Fern: acht Ansichten derselben Bäume.
    // Übergang vom Fernbild zum echten Baum: auf den letzten Metern lösen sich beide Punkt für Punkt ab
    const UEB = 'uniform float nahD;varying float vUb;\n#define UEBER (nahD*.25)\n', WEG = nah => `{float g=clamp(-vUb/UEBER,0.,1.),n=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(${nah ? 'n>=g' : 'n<g'})discard;}`;
    const laub = (map, fern) => { const m = new THREE.MeshStandardMaterial({ map, roughness: 1, side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true }); m.envMapIntensity = 0.9; luft(m, s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 ort,art;varying float vLi,vHo;varying vec3 vAu;uniform vec3 auge;${UEB}${fern ? 'flat varying vec4 vZ;varying vec2 vKa;' : ''}`)
        .replace('#include <beginnormal_vertex>', FERN_KOPF(fern)).replace('#include <begin_vertex>', FERN_POS(fern));
      s.fragmentShader = patch(s.fragmentShader, [['#include <common>', `#include <common>\nvarying float vLi,vHo;varying vec3 vAu;${UEB}`], ...(fern ? [['#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + FERN_BILD]] : []),
        ['#include <map_fragment>', `${WEG(!fern)}${fern ? 'vec4 tx=fernbild();vec2 gs=vKa*vec2(textureSize(map,0))/vec2(12.,9.);' : 'vec4 tx=texture2D(map,vMapUv);vec2 gs=vMapUv*vec2(textureSize(map,0));'}float l0=.5*log2(max(dot(dFdx(gs),dFdx(gs)),dot(dFdy(gs),dFdy(gs)))),lod=max(0.,l0);{float k=clamp(-l0*.5,0.,1.),na=sin(dot(vWelt,vec3(83.,41.,67.)))*sin(dot(vWelt,vec3(-47.,109.,59.)));${fern?'tx.a-=k*.42*(na*.5+.5);tx.rgb*=1.+k*.35*na;':''}}tx.a*=1.+min(lod,4.)*.25;${fern?'':'vec3 fl=normalize(cross(dFdx(vWelt),dFdy(vWelt)));tx.a*=smoothstep(.02,.16,abs(dot(fl,normalize(vWelt-cameraPosition))));'}diffuseColor*=tx;diffuseColor.rgb*=mix(vec3(.8,.86,.9),vec3(1.12,1.1,.95),fract(vLi*7.3));`],
        ['#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(normalize(vAu),0.)).xyz);vec3 nonPerturbedNormal=normal;'],
        ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*sunC*vHo*(.05+.35*pow(max(dot(normalize(vWelt-cameraPosition),sunD),0.),3.));'], ...lichtChunk('vHo', '1.', '.1')]);
    }); return m; };
    const FERN_BILD = `flat varying vec4 vZ;varying vec2 vKa;
      vec4 zelle(float e,float h,vec2 a,vec2 b){vec4 c=textureGrad(map,vec2((vKa.x+mod(e,12.))/12.,1.-(h+1.-vKa.y)/9.),a,b);return vec4(c.rgb*c.a,c.a);}
      vec4 reihe(float h,vec2 a,vec2 b){vec4 c=vec4(0.);if(vZ.y<.99)c+=zelle(vZ.x,h,a,b)*(1.-vZ.y);if(vZ.y>.01)c+=zelle(vZ.x+1.,h,a,b)*vZ.y;return c;}
      vec4 fernbild(){vec2 a=dFdx(vKa)/vec2(12.,9.),b=dFdy(vKa)/vec2(12.,9.);vec4 c=vec4(0.);if(vZ.w<.99)c+=reihe(vZ.z,a,b)*(1.-vZ.w);if(vZ.w>.01)c+=reihe(vZ.z+1.,a,b)*vZ.w;return vec4(c.rgb/max(c.a,.001),c.a);}`;
    const FERN_KOPF = f => f ? 'vec3 objectNormal=vec3(0.,1.,0.);' : 'vec3 objectNormal=vec3(0.,1.,0.);', FERN_POS = f => f ? `
        // Fernbild: 12 Richtungen, 3 Blickhöhen (tannen_fern.webp, werkzeuge/fern.html). Zwischen Nachbarbildern wird übergeblendet, damit nichts umspringt.
        vec3 zu=auge-ort.xyz;float di=length(zu);float th=atan(zu.x,zu.z);vec3 re=normalize(vec3(zu.z,0.,-zu.x));
        vec2 gr=art.z<.5?vec2(3.59,18.93):art.z<1.5?vec2(3.28,14.07):vec2(3.61,14.52);float gz=nahD*(1.+fract(art.y*13.7)*.25);vUb=di-gz;float s=ort.w*step(gz-UEBER,di);
        float ez=mod(-(th-art.x)/.5235988,12.),eh=clamp((zu.y-gr.y*ort.w*.42)/max(length(zu.xz),1.)*2.+1.,0.,1.9999);
        vZ=vec4(floor(ez),smoothstep(.2,.8,fract(ez)),floor(eh)+art.z*3.,smoothstep(.2,.8,fract(eh)));vKa=vec2(position.x*.5+.5,position.y);
        vec3 transformed=ort.xyz+(re*position.x*gr.x+vec3(0.,mix(-1.2,gr.y+.8,position.y),0.))*s;
        vAu=normalize(vec3(zu.x,0.,zu.z)/max(di,.1)*.5+re*position.x*.9+vec3(0.,.45,0.));vLi=art.y;vHo=art.w;` : `
        vec3 ax0=instanceMatrix[3].xyz;float dn=length(auge-ax0);float gz=nahD*(1.+fract(art.y*13.7)*.25);vUb=dn-gz;vec3 transformed=position*step(dn,gz);vAu=normalize(mat3(instanceMatrix)*normal+normalize(auge-instanceMatrix[3].xyz)*.35);vLi=art.y;vHo=art.w;`;
    // Schattenwurf der Fernbilder: ein Blatt je Baum, zur Sonne gedreht, nur in der Schattenkarte sichtbar
    this.tWurf = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: A.tannen_fern, alphaTest: 0.4, side: THREE.DoubleSide }); this.tWurf.onBeforeCompile = s => { s.uniforms.sunD = U.sunD; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ort,art;uniform vec3 sunD;').replace('#include <begin_vertex>', `vec2 gr=art.z<.5?vec2(3.59,18.93):art.z<1.5?vec2(3.28,14.07):vec2(3.61,14.52);float th=atan(sunD.x,sunD.z),e=floor(mod(-(th-art.x)/.5235988+.5,12.)),h=floor(clamp(sunD.y/max(length(sunD.xz),.1)*2.+1.5,0.,2.))+art.z*3.;
        vec3 transformed=ort.xyz+(normalize(vec3(sunD.z,0.,-sunD.x))*position.x*gr.x+vec3(0.,mix(-1.2,gr.y+.8,position.y),0.))*ort.w;vMapUv=vec2((position.x*.5+.5+e)/12.,1.-(h+1.-position.y)/9.);`); };
    this.tFern = laub(A.tannen_fern, true); this.tNah = laub(A.ast, false); this.tNah.vertexColors = true;
    this.rinde = luft(new THREE.MeshStandardMaterial({ map: A.rinde, normalMap: A.rinde_n, roughness: 0.95 }), s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 art;varying float vHo;uniform vec3 auge;' + UEB).replace('#include <begin_vertex>', '#include <begin_vertex>\nvHo=art.w;vUb=length(auge-instanceMatrix[3].xyz)-nahD*(1.+fract(art.y*13.7)*.25);transformed*=step(vUb,0.);'); s.fragmentShader = patch(s.fragmentShader, [['#include <common>', '#include <common>\nvarying float vHo;' + UEB], ['#include <map_fragment>', WEG(true) + '\n#include <map_fragment>'], ...lichtChunk('vHo', '.8')]); });
    // Kräuter und Gras
    this.km = new THREE.MeshStandardMaterial({ map: A.kraut, roughness: 1, side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true }); this.km.envMapIntensity = 0.9;
    luft(this.km, s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ort,art;varying vec4 vK;uniform vec3 auge;uniform float zeit;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(sin(art.x)*.2,1.,cos(art.x)*.2));')
        .replace('#include <begin_vertex>', 'float di=length(auge-ort.xyz);float gs=ort.w*(1.-smoothstep(34.,52.,di));float ca=cos(art.x),sa=sin(art.x);bool gras=art.y<3.5;vec3 lp=vec3(position.x*ca+position.z*sa,position.y,position.z*ca-position.x*sa)*gs*(gras?vec3(.62,1.35,.62):vec3(1.));float wi=sin(zeit*1.7+ort.x*.35+ort.z*.2)+.5*sin(zeit*4.1+ort.x*1.3);lp.xz+=vec2(.05,.03)*wi*position.y*position.y*gs;vec3 transformed=ort.xyz+lp;float ce=art.y;vMapUv=vec2((uv.x+mod(ce,4.))/4.,uv.y*.5+(ce<3.5?.5:0.));vK=vec4(art.zw,position.y,fract(ort.x*3.7));');
      s.fragmentShader = patch(s.fragmentShader, [['#include <common>', '#include <common>\nvarying vec4 vK;'], ['#include <map_fragment>', 'vec4 tx=texture2D(map,vMapUv);tx.a*=1.25;diffuseColor*=tx;diffuseColor.rgb*=mix(vec3(1.25,1.3,1.),vec3(1.9,1.6,1.05),vK.w)*mix(.62,1.25,vK.z*2.);'], ['#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection=1.;')], ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*sunC*vK.x*.09;'], ...lichtChunk('vK.x', 'vK.y', '.3')]); });
    // Grashalme: Farbe kommt aus derselben Bodentextur, darum gehen Wiese und Halme ineinander über
    this.hm = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }); this.hm.envMapIntensity = 0.9;
    luft(this.hm, s => { s.uniforms.tF = { value: A.boden }; s.uniforms.tN = { value: A.bodenN };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;attribute vec4 ort,art;attribute vec4 hl;varying vec3 vF;varying vec2 vS;uniform vec3 auge;uniform float zeit,halmB;uniform sampler2DArray tF,tN;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(sin(hl.x+art.x)*.35,1.,cos(hl.x+art.x)*.35));')
        .replace('#include <begin_vertex>', `float di=length(auge-ort.xyz),nah=1.-smoothstep(25.,38.,di);float a=hl.x+art.x,ca=cos(a),sa=sin(a),t=hl.w,h=ort.w*(.6+hl.z*.8)*nah;vec2 fu=vec2(cos(hl.x*5.+art.x),sin(hl.x*5.+art.x))*hl.y*.34;
          float wi=(sin(zeit*1.6+ort.x*.3+ort.z*.22)+.5*sin(zeit*3.7+ort.x*1.1+hl.x))*.06;float bg=t*t*(.3+hl.z*.45)*h;vec3 transformed=ort.xyz+vec3(fu.x+sa*bg+wi*t*t*h*3.,t*h,fu.y+ca*bg+wi*t*t*h*2.);bool blu=art.y<.05&&hl.z>.62;float bg2=.017+halmB*di;if(blu){transformed=ort.xyz+vec3(fu.x,h*.75+.05+(t-.5)*bg2*2.4,fu.y);}transformed.xz+=vec2(ca,-sa)*position.x*(blu?(t>.2&&t<.8?bg2:0.):(.006+halmB*di)*(1.-t*.75));
          vec2 P=ort.xz;float gm=texture(tN,vec3(P*.0083,2.)).b*.55+texture(tN,vec3(P.yx*.0021+.3,3.)).b*.45;vec3 c=textureLod(tF,vec3((P+fu)*.3,0.),4.).rgb;c=mix(vec3(dot(c,vec3(.33))),c,.72)*mix(vec3(.5,.62,.5),vec3(.92,.86,.7),smoothstep(.35,.65,gm));vF=c*mix(.6,1.75,t)*mix(vec3(.85,1.,.85),vec3(1.25,1.08,.8),fract(hl.x*3.7+art.y));vF=mix(vF,c,smoothstep(6.,26.,di)*clamp(halmB*350.-.38,0.,.55));if(blu){float q=fract(art.y*311.);vF=q<.4?vec3(.85,.62,.04):q<.7?vec3(.8,.8,.76):vec3(.32,.12,.55);}vS=art.zw;`);
      s.fragmentShader = patch(s.fragmentShader, [['#include <common>', '#include <common>\nvarying vec3 vF;varying vec2 vS;'], ['#include <map_fragment>', 'diffuseColor.rgb=vF;'], ['#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection=1.;')], ['#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vF*sunC*vS.x*(.05+.3*pow(max(dot(normalize(vWelt-cameraPosition),sunD),0.),4.));'], ...lichtChunk('vS.x', 'vS.y')]); });
    // Wasser: siehe wasser.js
    this.wm = wasserMaterial(luft, patch, lichtChunk); this.lm = lavaMaterial(luft, patch, lichtChunk);
    this.baut = new Bauten3D(luft, patch, lichtChunk); this.wes = new Wesen3D(luft, patch, lichtChunk); this.fig = new Figuren3D(luft, patch, lichtChunk); this.szene.add(this.wes.g, this.fig.g);
    this.holz = luft(new THREE.MeshStandardMaterial({ map: A.bohlen, normalMap: A.bohlen_n, roughness: 0.9 }));
    this.stahl = luft(new THREE.MeshStandardMaterial({ color: 0x5b6168, roughness: 0.45, metalness: 0.8 }));
  }

  // Eine neue Bergwelt aufbauen
  setze(b) {
    this.b = b; this.wo = null; const T = HIMMEL[b.def.himmel], g = this.land; g.traverse(o => { if (o.geometry && !o.userData.teil) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); g.clear();
    U.sunD.value.set(...b.sun); U.luft.value.set(...T.luft); U.glut.value.set(...T.glut); U.dichte.value = T.dichte; U.kiesT.value.set(...(b.def.kies || [1, 1, 1, 1])); U.tal.value = -30; U.steinT.value.set(...(b.schau ? [0.82, 0.8, 0.78] : b.vulkan ? [0.42, 0.39, 0.38] : [1, 1, 1])); for (const [k, an] of [['VULKAN', b.vulkan], ['SCHAU', b.schau]]) if (!!an !== k in this.gm.defines) { if (an) this.gm.defines[k] = ''; else delete this.gm.defines[k]; this.gm.needsUpdate = true; } U.sunC.value.set(T.sonne).multiplyScalar(T.si / 5);
    const u = this.hu; u.map.value = A['himmel_' + (T.karte || b.def.himmel)]; u.w.value = T.w; u.k.value = T.k; u.dreh.value = b.def.sonne[0] * Math.PI / 180 - (T.bild - 0.5) * 2 * Math.PI; u.boden.value.set(...T.boden); if (b.def.schnee < 0.6 && !b.vulkan) u.boden.value.set(0.22, 0.23, 0.25);
    this.sonne.color.set(T.sonne); this.sonne.intensity = T.si; this.r.toneMappingExposure = T.exp;
    this.env?.dispose(); this.env = this.pm.fromScene(this.envS, 0, 0.1, 100); this.szene.environmentIntensity = 1; this.himmelL.color.setRGB(T.luft[0], T.luft[1], T.luft[2]).multiply(new THREE.Color(0.9, 1, 1.18)); this.himmelL.groundColor.setRGB(...u.boden.value.toArray()); this.licht();
    this.gelaende(); this.fern(); this.wald(); this.felsen(); this.kraut(); this.halme(); this.wasser(); this.bauten(); this.baut.setze(b, this.land);
  }
  // Dreieckslisten für eine Kachel mit VV x VV Feldern in Schrittweite st, samt Schürze gegen Spalten zwischen den Stufen
  listen() {
    const n1 = VV + 1; return this.lod ||= [1, 2, 4].map(st => { const I = [], o = (i, j) => j * n1 + i; for (let j = 0; j < VV; j += st) for (let i = 0; i < VV; i += st) { const a = o(i, j), q = o(i + st, j), c = o(i, j + st), d = o(i + st, j + st); I.push(a, c, q, d, q, c); }
      const R = [[k => o(k, 0), 0, 1], [k => o(k, VV), 1, 0], [k => o(0, k), 2, 0], [k => o(VV, k), 3, 1]]; for (const [f, s, dr] of R) for (let k = 0; k < VV; k += st) { const a = f(k), q = f(k + st), c = n1 * n1 + s * n1 + k, d = c + st; dr ? I.push(a, q, c, q, d, c) : I.push(a, c, q, q, c, d); } return new THREE.BufferAttribute(new Uint16Array(I), 1); });
  }
  // Kachel ab Rasterpunkt i0, j0; g: Abstand der Stützpunkte in Rasterfeldern. Liefert ein Netz je Auflösung.
  kachel(i0, j0, g, unten) {
    const b = this.b, { nx, nz, H, W } = b, n1 = VV + 1, nr = n1 * n1 + 4 * n1, p = new Float32Array(nr * 3), n = new Float32Array(nr * 3), a = new Uint8Array(nr * 4), c = new Uint8Array(nr * 4), l = new Uint8Array(nr * 4); let mn = 1e9, mx = -1e9;
    const setz = (v, i, j, tief) => { i = Math.min(nx - 1, i); j = Math.min(nz - 1, j); const o = j * nx + i, h = H[o], x = i * C - b.hx, z = j * C + b.z0; p[v * 3] = x; p[v * 3 + 1] = h - tief; p[v * 3 + 2] = z; mn = Math.min(mn, h); mx = Math.max(mx, h);
      const dx = (H[j * nx + Math.min(nx - 1, i + 1)] - H[j * nx + Math.max(0, i - 1)]) / (2 * C), dz = (H[Math.min(nz - 1, j + 1) * nx + i] - H[Math.max(0, j - 1) * nx + i]) / (2 * C), q = 1 / Math.hypot(dx, 1, dz); n[v * 3] = -dx * q; n[v * 3 + 1] = q; n[v * 3 + 2] = -dz * q;
      for (let k = 0; k < 4; k++) { a[v * 4 + k] = W[o * 8 + k]; c[v * 4 + k] = W[o * 8 + 4 + k]; } l[v * 4] = b.sonne[o] * 255; l[v * 4 + 1] = b.schatten[o] * 255; l[v * 4 + 2] = b.ao[o] * 255; const t = W[o * 8 + 6] > 20 ? b.tiefe(x, z) : null; l[v * 4 + 3] = t && !t.b.lava ? 255 * Math.min(1, Math.max(0, (t.d + 0.28) / 0.28)) : 0; };
    for (let j = 0; j < n1; j++) for (let i = 0; i < n1; i++) setz(j * n1 + i, i0 + i * g, j0 + j * g, 0);
    const e = VV * g, re = i0 + e >= nx - 1, ob = j0 + e >= nz - 1; for (let k = 0; k < n1; k++) { const v = n1 * n1; setz(v + k, i0 + k * g, j0, j0 ? unten : 60); setz(v + n1 + k, i0 + k * g, j0 + e, ob ? 60 : unten); setz(v + 2 * n1 + k, i0, j0 + k * g, i0 ? unten : 60); setz(v + 3 * n1 + k, i0 + e, j0 + k * g, re ? 60 : unten); }
    const s = VV * C * g / 2, x = i0 * C - b.hx + s, z = j0 * C + b.z0 + s, at = { position: new THREE.BufferAttribute(p, 3), normal: new THREE.BufferAttribute(n, 3), wa: new THREE.BufferAttribute(a, 4, true), wb: new THREE.BufferAttribute(c, 4, true), li: new THREE.BufferAttribute(l, 4, true) };
    const bs = new THREE.Sphere(new THREE.Vector3(x, (mn + mx) / 2, z), Math.hypot(s * 1.42, (mx - mn) / 2 + unten)), geo = this.listen().map(ix => { const q = new THREE.BufferGeometry(); q.setIndex(ix); for (const k in at) q.setAttribute(k, at[k]); q.boundingSphere = bs; return q; });
    const m = new THREE.Mesh(geo[2], this.gm); m.receiveShadow = true; this.land.add(m); return { m, geo, x, z };
  }
  gelaende() {
    const b = this.b, { nx, nz } = b; this.kacheln = []; this.felder = null;
    if (!b.region) { for (let j = 0; j < nz - 1; j += VV) for (let i = 0; i < nx - 1; i += VV) this.kacheln.push(this.kachel(i, j, 1, 3)); return; }
    // Große Region: 64 grobe Felder (288 m) liegen immer bereit. Um das Auto herum werden sie Stück für Stück durch 16 feine Kacheln ersetzt.
    this.felder = []; for (let j = 0; j < nz - 1; j += VV * 4) for (let i = 0; i < nx - 1; i += VV * 4) this.felder.push({ ...this.kachel(i, j, 4, 14), i, j, fein: null });
  }
  // Feine Kacheln in Reichweite anlegen, entfernte wieder freigeben. ms: Zeit, die dafür in diesem Bild da ist
  nachladen(x, z, ms) {
    const bis = performance.now() + ms, weit = [150, 230, 330][this.stufe], nx = this.b.nx; let offen = 0;
    const L = this.felder.map(f => ({ f, d: Math.hypot(Math.max(0, Math.abs(f.x - x) - 144), Math.max(0, Math.abs(f.z - z) - 144)) })).sort((p, q) => p.d - q.d);
    for (const { f, d } of L) {
      if (d < weit) { f.neu ||= []; f.nr ||= 0; while (!f.fein && f.nr < 16) { if (performance.now() > bis) { offen = 1; break; } const i = f.i + (f.nr & 3) * VV, j = f.j + (f.nr >> 2) * VV; f.nr++; if (i >= nx - 1 || j >= nx - 1) continue; const k = this.kachel(i, j, 1, 5); k.m.visible = false; f.neu.push(k); } if (!f.fein && f.nr === 16) { f.fein = f.neu; f.neu = null; for (const k of f.fein) k.m.visible = true; f.m.visible = false; this.stufen(x, z, f.fein); } if (offen) break; }
      else if (d > weit + 70 && (f.fein || f.neu)) { for (const k of f.fein || f.neu) { this.land.remove(k.m); for (const g of k.geo) g.dispose(); } f.fein = f.neu = null; f.nr = 0; f.m.visible = true; }
      const l = d < 420 ? 0 : d < 1000 || this.stufe ? 1 : 2; if (f.l !== l) { f.l = l; f.m.geometry = f.geo[l]; }
    }
    this.fehlt = offen;
  }
  stufen(x, z, L) { for (const k of L) { const d = Math.max(0, Math.hypot(k.x - x, k.z - z) - 50), l = d < [30, 60, 110][this.stufe] ? 0 : d < [130, 300, 300][this.stufe] ? 1 : 2; if (k.l !== l) { k.l = l; k.m.geometry = k.geo[l]; } } }
  // Umland der Region: Quadratringe, die am Kartenrand beginnen und nach außen gröber werden
  ringe() {
    const b = this.b, m = 58, K = b.strasse ? 70 : 62, U0 = 4 * m, p = [], I = [], R = [0]; for (let k = 1, d = 8; k < K; k++, d *= 1.072) R.push(R[k - 1] + d);
    for (let k = 0; k < K; k++) for (let i = 0; i < U0; i++) { const s = (i / m) | 0, t = (i % m) / m * 2 - 1, f = 1 + R[k] / b.hx, e = [[t, -1], [1, t], [-t, 1], [-1, -t]][s], x = e[0] * b.hx * f, z = b.hx + e[1] * b.hx * f; let y; if (k) y = b.fern(x, z); else { y = 1e9; const q = s & 1; for (let a = -36; a <= 36; a += 3) y = Math.min(y, b.hoehe(q ? x : x + a, q ? z + a : z)); y -= 0.3; } p.push(x, y, z); if (k) { const a = (k - 1) * U0 + i, c = (k - 1) * U0 + (i + 1) % U0; I.push(a, c, a + U0, c, c + U0, a + U0); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(I); return g;
  }
  fern() {
    if (this.b.region) return this.fernKleid(this.ringe(), this.b.hx);
    const b = this.b, n = 300, G = 7600, mz = b.L / 2, g = new THREE.PlaneGeometry(2, 2, n, n); g.rotateX(-Math.PI / 2); g.deleteAttribute('uv'); const P = g.attributes.position, wz = v => Math.sign(v) * (Math.abs(v) * 0.14 + Math.abs(v) ** 2.4 * 0.86) * G;
    for (let i = 0; i < P.count; i++) { const x = wz(P.getX(i)), z = wz(P.getZ(i)) + mz; let y = b.fern(x, z) - (b.taeler ? talTuck(b, x, z) : 0); const i1 = Math.min(b.hx - Math.abs(x), z - b.z0, b.Z1 - z); if (i1 > -2) y = i1 > 12 ? Math.min(y, b.hoehe(x, z) - 40) : Math.min(y, b.hoehe(x, z) - 1); P.setXYZ(i, x, y, z); }
    this.fernKleid(g, mz); if (b.taeler) for (const q of talNetze(b, this.wm)) this.land.add(q.wasser || this.kleid(q.land, mz));
  }
  fernKleid(g, mz) { const b = this.b, m = this.fernM = this.kleid(g, mz); this.land.add(m); this.fernI = b.region ? [g.index, g.index] : [null, g.index]; this.fernNetz(); }
  kleid(g, mz) {
    const b = this.b, P = g.attributes.position; g.computeVertexNormals(); const N = g.attributes.normal, a = new Uint8Array(P.count * 4), c = new Uint8Array(P.count * 4), l = new Uint8Array(P.count * 4), sg = b.rise * b.def.schnee, wg = b.rise * b.def.wald[1], st = (p, q, x) => { const t = Math.min(1, Math.max(0, (x - p) / (q - p))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ny = N.getY(i), r = b.N.fbm(x / 260, z / 260, 4), nw = 40 * r; let rest = 1; const nimm = v => { const w = rest * v; rest -= w; return w * 255; }; const s = nimm(st(sg - 30, sg + 60, y + nw * 2) * st(0.55, 0.78, ny)), f = nimm(st(0.86, 0.7, ny)), ge = nimm(st(wg - 10, wg + 90, y + nw)), sc = nimm(st(0.95, 0.86, ny) * 0.8), wa = nimm(st(-0.05, 0.12, r)); c[i * 4] = s; a[i * 4 + 3] = f; a[i * 4 + 2] = ge; c[i * 4 + 3] = sc; a[i * 4 + 1] = wa; a[i * 4] = rest * 255;
      let v = 1; const S = b.sun; if (Math.hypot(x, z - mz) < 4200) for (let t = 50; t < 1500; t *= 1.5) { const e = (y + 6 + S[1] * t - b.fern(x + S[0] * t, z + S[2] * t)) / (t * 0.06 + 6); if (e < v) v = e; } l[i * 4] = 255 * Math.max(0, Math.min(1, v)); l[i * 4 + 2] = 235; }
    g.setAttribute('wa', new THREE.BufferAttribute(a, 4, true)); g.setAttribute('wb', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('li', new THREE.BufferAttribute(l, 4, true)); const m = new THREE.Mesh(g, this.gm); m.frustumCulled = false; return m;
  }
  // Fernberge auf einfachen Geräten mit einem Viertel der Dreiecke
  fernNetz() { const m = this.fernM; if (!m) return; if (!this.stufe && !this.fernI[0]) { const n = 301, I = []; for (let j = 0; j < n - 1; j += 2) for (let i = 0; i < n - 1; i += 2) { const a = j * n + i, c = a + 2 * n; I.push(a, c, a + 2, c, c + 2, a + 2); } this.fernI[0] = new THREE.BufferAttribute(new Uint32Array(I), 1); } m.geometry.setIndex(this.fernI[this.stufe ? 1 : 0]); }
  wald() {
    const b = this.b, r = rand(5), L = b.baeume.filter(t => t.art < 3).map(t => [t.x, t.y, t.z, t.s, t.a, t.f, t.art, b.bilin(t.x, t.z, b.sonne)]), wg = b.rise * b.def.wald[1];
    this.urwald = b.vulkan ? new Urwald(b, luft, patch, lichtChunk) : null; if (this.urwald) this.land.add(this.urwald.g);
    // Wald auch außerhalb des Fahrgebiets, damit die Landschaft weitergeht
    for (let i = 0; i < 26000 && L.length < b.baeume.length + 7000; i++) { const q = 1 - r() ** 0.6, x = (r() < 0.5 ? -1 : 1) * (b.hx + 4 + q * 1150), z = -700 + r() * (b.L + 900); let xx = r() < 0.3 ? (r() - 0.5) * 2 * b.hx : x, zz = xx === x ? z : b.z0 - 6 - r() * 900; if (b.region) { const w = Math.floor(r() * 4), q = b.hx + 5 + (1 - r() ** 0.55) * 1000, t = (r() - 0.5) * 2 * q; xx = [t, q, t, -q][w]; zz = b.hx + [-q, t, q, t][w]; } const y = b.fern(xx, zz); if (b.taeler && Math.abs(b.bachAbstand(xx, zz)[0]) < 12 || y > wg || b.N.fbm(xx / 260, zz / 260, 4) + b.N.fbm(xx / 60, zz / 60, 2) * 0.5 < -0.02) continue; const e = Math.abs(b.fern(xx + 6, zz) - y) + Math.abs(b.fern(xx, zz + 6) - y); if (e > 8.5) continue; L.push([xx, y - 0.6, zz, 0.75 + r() * 0.6, r() * 6.28, r(), Math.floor(r() * 2.3), 1]); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    L.sort((p, q) => p[2] - q[2]); g.setAttribute('ort', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(t => [t[0], t[1], t[2], t[3]])), 4)); g.setAttribute('art', new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(t => [t[4], t[5], t[6], t[7]])), 4)); g.instanceCount = L.length;
    const m = new THREE.Mesh(g, this.tFern); m.frustumCulled = false; this.land.add(m);
    this.tg ||= A.tannen.map((T, k) => tannenGeo(T, k)); this.nah = this.tg.map(t => { const mk = (geo, mat, cast) => { const q = geo.clone(); q.setAttribute('art', new THREE.InstancedBufferAttribute(new Float32Array(200 * 4), 4)); const im = new THREE.InstancedMesh(q, mat, 200); im.count = 0; im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = true; this.land.add(im); return im; }; const a = mk(t.nadel, this.tNah, true), c = mk(t.stamm, this.rinde, true); a.customDepthMaterial = this.tTiefe ||= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: A.ast, alphaTest: 0.35, side: THREE.DoubleSide }); return [a, c]; });
    { const N = 1500, w = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'uv', 'normal']) w.setAttribute(k, g.attributes[k]); w.setIndex(g.index); for (const k of ['ort', 'art']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); w.setAttribute(k, a); } w.instanceCount = 0; const m = this.wurf = new THREE.Mesh(w, this.tLeer ||= new THREE.MeshBasicMaterial({ map: A.tannen_fern, alphaTest: 0.4, side: THREE.DoubleSide, colorWrite: false, depthWrite: false })); m.userData.n = 0; m.frustumCulled = false; m.castShadow = true; m.customDepthMaterial = this.tWurf; m.onBeforeShadow = () => { w.instanceCount = m.userData.n; }; m.onAfterShadow = () => { w.instanceCount = 0; }; this.land.add(m); }
  }
  // Ferne Bäume, deren Schatten in die Schattenkarte fallen. Die nahen werfen ihn mit ihrem Netz
  wuerfe(cx, cz, S) { const m = this.wurf; if (!m) return; const O = m.geometry.attributes.ort, E = m.geometry.attributes.art, nah = this.nahB || new Set(); let n = 0; for (const t of this.b.baeume) { if (Math.abs(t.x - cx) > S || Math.abs(t.z - cz) > S || n >= O.count || t.art > 2 || nah.has(t)) continue; O.setXYZW(n, t.x, t.y, t.z, t.s); E.setXYZW(n++, t.a, t.f, t.art, 1); } m.userData.n = n; O.needsUpdate = E.needsUpdate = true; }
  felsen() {
    this.fg ||= A.felsen.map(f => f.lod.map(l => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.p.map(v => v / 1000), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(l.n.map(v => v / 100), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(l.u.map(v => v / 8192), 2)); g.setIndex(l.i); return g; }));
    const b = this.b; for (const s of b.steine) { const o = b.boden(s.x, s.z); s.sn = (b.schau ? asche(s.x, s.z) < 0.3 : !b.vulkan) && (o.lage === 4 || o.lage === 5) ? 1 : 0; s.li = b.sonneBei(s.x, s.z); s.lo = b.bilin(s.x, s.z, b.sonne); s.ao = b.bilin(s.x, s.z, b.ao); }
    this.fi = A.felsen.map((f, k) => { const n = b.steine.filter(s => s.k === k).length; return this.fg[k].map((geo, l) => { const q = geo.clone(), m = Math.max(1, n); q.setAttribute('inf', new THREE.InstancedBufferAttribute(new Float32Array(m * 3), 3)); const im = new THREE.InstancedMesh(q, this.fm[f.tex], m); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; if (l) im.castShadow = false; this.land.add(im); return im; }); });
  }
  kraut() {
    const g = new THREE.InstancedBufferGeometry(), p = [], uv = [], ix = [], n = []; for (let k = 0; k < 2; k++) { const a = k * Math.PI / 2, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, o = p.length / 3; p.push(-c, 0, -s, c, 0, s, c, 0.5, s, -c, 0.5, -s); uv.push(0, 0, 1, 0, 1, 1, 0, 1); n.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    // Bild ist 1 m breit und 0,5 m hoch, y wird im Shader mit skaliert
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); this.kN = 5000; for (const k of ['ort', 'art']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.kN * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; this.kg = g; const m = new THREE.Mesh(g, this.km); m.frustumCulled = false; m.receiveShadow = true; this.land.add(m); this.kz = new Map();
  }
  halme() {
    const g = new THREE.InstancedBufferGeometry(), p = [], q = [], I = [], r = rand(8); for (let k = 0; k < 9; k++) { const a = r() * 6.28, d = Math.sqrt(r()), h = r(), o = p.length / 3; for (const [x, t] of [[-1, 0], [1, 0], [-1, 0.5], [1, 0.5], [0, 1]]) { p.push(x, t, 0); q.push(a, d, h, t); } I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('hl', new THREE.Float32BufferAttribute(q, 4)); g.setIndex(I); this.hN = 26000; for (const k of ['ort', 'art']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.hN * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0; this.hg = g; const m = new THREE.Mesh(g, this.hm); m.frustumCulled = false; m.receiveShadow = true; this.land.add(m); this.hz = new Map();
  }
  halmZelle(i, j) {
    const k = i * 4096 + j; let L = this.hz.get(k); if (L) return L; L = []; const b = this.b, r = rand(i * 5381 + j * 1777 + 3), Q = 6;
    for (let n = 0; n < 270; n++) { const x = (i + r()) * Q, z = (j + r()) * Q, q = r(), s = r(), a = r(), f = r(); if (Math.abs(x) > b.hx - 2 || z < b.z0 + 2 || z > b.Z1 - 2) continue; const w = (Math.round((z - b.z0) / C) * b.nx + Math.round((x + b.hx) / C)) * 8, wi = (b.W[w] + b.W[w + 1] * 0.13 + b.W[w + 7] * 0.35 + b.W[w + 6] * 0.1 + b.W[w + 2] * 0.05 - (b.W[w + 4] + b.W[w + 5]) * 0.6) / 255, t = b.tiefe(x, z), uf = t && !t.b.lava && t.d > -0.75 && b.W[w + 4] < 60 ? Math.max(0, b.N.n(x / 4.1 + 7, z / 4.1) + 0.25) : 0; if (q > wi + uf || (t && t.d > -0.07)) continue; if (b.brueckeBei(x, z, 0.4) || b.strAb?.(x, z) < 5) continue; L.push(x, b.hoehe(x, z) - 0.02, z, 0.1 + 0.2 * s * s + uf * 0.3 + 0.09 * Math.max(0, b.N.n(x / 7, z / 7)), a * 6.28, f, b.sonneBei(x, z) * 0.35 + b.bilin(x, z, b.sonne) * 0.65, b.bilin(x, z, b.ao)); }
    if (this.hz.size > 500) this.hz.clear(); L = new Float32Array(L); this.hz.set(k, L); return L;
  }
  krautZelle(i, j) {
    const k = i * 4096 + j; let L = this.kz.get(k); if (L) return L; L = []; const b = this.b, r = rand(i * 7349 + j * 913 + 17), Q = 6;
    for (let n = 0; n < 30; n++) { const x = (i + r()) * Q, z = (j + r()) * Q, a = r(), s = r(), q = r(), f = r(); if (Math.abs(x) > b.hx - 2 || z < b.z0 + 2 || z > b.Z1 - 2) continue; const o = (Math.round((z - b.z0) / C) * b.nx + Math.round((x + b.hx) / C)), w = o * 8, wi = b.W[w] / 255, wa = b.W[w + 1] / 255, sc = b.W[w + 7] / 255, ks = b.W[w + 6] / 255; if (q > wi + wa * 0.4 + sc * 0.6 + ks * 0.12) continue; const t = b.tiefe(x, z); if (t && t.d > -0.08) continue; if (b.brueckeBei(x, z, 0.3) || b.strAb?.(x, z) < 5.5) continue;
      let c, g; if (wa > wi) { c = f < 0.6 ? 6 + (f < 0.3 ? 1 : 0) : f < 0.7 ? 4 : 0; g = c > 5 ? 0.5 + s * 0.5 : 0.6 + s * 0.5; } else { if (f > 0.55) continue; c = f < 0.07 ? 5 : f < 0.14 ? 4 : f < 0.4 ? 0 : 3; g = 0.45 + s * 0.45; } L.push(x, b.hoehe(x, z) - 0.05, z, g, a * 6.28, c, b.sonneBei(x, z) * 0.35 + b.bilin(x, z, b.sonne) * 0.65, b.bilin(x, z, b.ao)); }
    if (this.kz.size > 900) this.kz.clear(); this.kz.set(k, L); return L;
  }
  wasser() { for (const m of wasserNetze(this.b, this.wm)) this.land.add(m); this.vulkan = this.b.vulkan ? new Vulkanwelt(this.b, U, luft) : null; if (this.vulkan) { for (const m of wasserNetze(this.b, this.lm, true)) { m.renderOrder = 0; this.land.add(m); } this.land.add(this.vulkan.g); } this.faelle = this.b.taeler ? new Wasserfaelle(this.b, luft, patch, lichtChunk, this.stufe) : null; if (this.faelle) this.land.add(this.faelle.g); this.kiesel = new Kiesel(this.b, this.fm.grau); this.land.add(this.kiesel.m); }
  bauten() {
    const b = this.b, box = (w, h, d, x, y, z, uv = 1) => { const g = new THREE.BoxGeometry(w, h, d), U0 = g.attributes.uv, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < U0.count; i++) { const a = Math.abs(N.getX(i)), c = Math.abs(N.getY(i)), L = [P.getX(i), P.getY(i), P.getZ(i)], lang = w >= d && w >= h ? 0 : d >= h ? 2 : 1, q = a > 0.5 ? [2, 1] : c > 0.5 ? [0, 2] : [0, 1], o = q[0] === lang ? q[1] : q[0]; U0.setXY(i, (L[lang] + x * 0.37 + z * 0.61) * 0.5 * uv, (L[o] + z * 1.37 + x) * 0.42 * uv); } g.translate(x, y, z); return g; };
    for (const q of b.bruecken) { if (q.stein) { this.land.add(steinbruecke(q, b, this.gm)); continue; } const T = [], L = 2 * q.hl; for (let i = 0; i < L / 0.3; i++) T.push(box(2 * q.hw + (i % 3) * 0.05, 0.09, 0.27, (i * 7 % 5 - 2) * 0.012, -0.005 + (i * 13 % 4) * 0.004, -q.hl + 0.15 + i * 0.3)); for (const s of [-1, 1]) { T.push(box(0.24, 0.24, L, s * (q.hw - 0.12), 0.14, 0)); T.push(box(0.4, 0.5, L, s * 1.5, -0.3, 0)); for (let k = -1; k <= 1; k += 0.5) T.push(box(0.14, 1.15, 0.14, s * (q.hw + 0.05), 0.5, k * (q.hl - 0.3))); T.push(box(0.1, 0.12, L, s * (q.hw + 0.05), 1.02, 0)); T.push(box(0.09, 0.1, L, s * (q.hw + 0.05), 0.6, 0)); T.push(box(2 * q.hw + 0.9, 1.6, 0.7, 0, -0.92, s * (q.hl - 0.9))); }
      const m = new THREE.Mesh(mergeGeometries(T), this.holz); m.position.set(q.x, q.y, q.z); m.rotation.y = Math.atan2(-q.tz, q.tx); m.castShadow = m.receiveShadow = true; this.land.add(m); }
    this.arena = b.arena ? new Arenabau(b, this.baut, this.land, luft, this.stufe) : null;
    if (b.strasse) { this.fahnen = []; return this.tore(box); }
    this.fahnen = (b.gip || [b.gipfel]).map(G => this.fahne(G, box)); if (!b.region) return;
    // Aussichtspunkte: Bank und Wegweiser
    for (const q of b.aus) { const T = [box(1.9, 0.07, 0.46, 0, 0.47, 0), box(1.9, 0.34, 0.06, 0, 0.8, -0.24), box(0.1, 0.96, 0.1, -0.75, 0.42, -0.22), box(0.1, 0.96, 0.1, 0.75, 0.42, -0.22), box(0.1, 0.46, 0.1, -0.75, 0.2, 0.17), box(0.1, 0.46, 0.1, 0.75, 0.2, 0.17), box(0.12, 2.7, 0.12, 1.75, 1.3, -0.2), box(1.15, 0.27, 0.05, 2.15, 2.35, -0.11), box(0.95, 0.24, 0.05, 1.4, 2.0, -0.11)], m = new THREE.Mesh(mergeGeometries(T), this.holz), x = q.x - 2.6, z = q.z - 1.2; m.position.set(x, b.hoehe(x, z), z); m.rotation.y = 0.5; m.castShadow = m.receiveShadow = true; this.land.add(m); }
  }
  // Start- und Zieltor über der Straße, rot-weiße Leitpfosten an den Kehren
  tore(box) {
    const b = this.b, neu = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; this.land.add(o); return o; };
    for (const t of b.tore) {
      const T = []; for (const e of [0, 1]) { const f = t.f[e], h = 5.6 + t.y - f.y, g = box(0.26, h + 0.6, 0.26, 0, h / 2 - 0.3, 0), q = box(0.7, 0.35, 1.5, 0, 0.1, 0); for (const k of [g, q]) k.rotateY(t.a).translate(f.x, f.y, f.z); T.push(g, q); } for (const y of [4.2, 5.55]) T.push(box(t.breit ? 2 * t.breit + 0.2 : 12.2, 0.16, 0.16, 0, y, 0).rotateY(t.a).translate(t.x, t.y, t.z)); neu(mergeGeometries(T), this.stahl);
      const c = document.createElement('canvas'); c.width = 1024; c.height = 112; const g = c.getContext('2d'); g.fillStyle = '#f2c414'; g.fillRect(0, 0, 1024, 112); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) for (const x of [0, 800]) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(x + i * 28, j * 28, 28, 28); } g.fillStyle = '#12191b'; g.font = '700 96px "Barlow Condensed", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t.t, 512, 60);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; for (const s of [0, Math.PI]) neu(new THREE.PlaneGeometry(t.breit ? 2 * t.breit - 0.3 : 11.6, 1.24).translate(0, 4.88, 0.1).rotateY(t.a + s).translate(t.x, t.y, t.z), luft(new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7 })));
    }
    const P = [], F = []; for (const [y, h, f] of [[0.35, 1, [0.85, 0.85, 0.82]], [0.72, 0.22, [0.62, 0.05, 0.04]]]) { const g = new THREE.CylinderGeometry(f[1] < 0.2 ? 0.056 : 0.05, f[1] < 0.2 ? 0.056 : 0.05, h, 8).translate(0, y, 0); g.setAttribute('color', new THREE.Float32BufferAttribute(Array(g.attributes.position.count).fill(f).flat(), 3)); P.push(g); }
    const im = new THREE.InstancedMesh(mergeGeometries(P), luft(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })), b.leit.length); im.frustumCulled = false; im.castShadow = true; const m = new THREE.Matrix4(); b.leit.forEach((q, i) => im.setMatrixAt(i, m.makeTranslation(q.x, q.y, q.z))); this.land.add(im);
  }
  // Steinmann mit Mast und Fahne
  fahne(G, box) {
    const b = this.b, y = b.hoehe(G.x, G.z + 5), f = new THREE.Group(); f.position.set(G.x, y, G.z + 5); const mast = new THREE.Mesh(box(0.13, 5.6, 0.13, 0, 2.8, 0), this.holz); mast.castShadow = true; const tuch = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.05, 14, 6).translate(0.98, 4.95, 0), luft(new THREE.MeshStandardMaterial({ color: 0xd8261c, side: THREE.DoubleSide, roughness: 0.8 }))); tuch.castShadow = true; f.add(mast, tuch);
    const r = rand(3), sn = b.vulkan ? 0 : b.region ? b.boden(G.x, G.z).lage === 4 : b.def.schnee < 0.8; for (let i = 0; i < 26; i++) { const h = Math.floor(i / 9), k = 3 + Math.floor(r() * 5), g = this.fg[k][1], s = (0.42 - h * 0.09) * (0.8 + r() * 0.4), m = new THREE.InstancedMesh(g.clone().setAttribute('inf', new THREE.InstancedBufferAttribute(new Float32Array([1, 1, sn && h > 1 ? 0.6 : 0]), 3)), this.fm.grau, 1); const a = i * 2.4, R = 0.62 - h * 0.18; m.setMatrixAt(0, new THREE.Matrix4().makeRotationY(r() * 6).scale(new THREE.Vector3(s, s, s)).setPosition(Math.cos(a) * R, h * 0.34 - 0.05, Math.sin(a) * R)); m.castShadow = true; f.add(m); } this.land.add(f); return { x: G.x, z: G.z, g: f, tuch };
  }

  // Nahbereich um die Kamera neu bestücken
  umgebung(x, z) {
    const b = this.b, M = this.M4 ||= new THREE.Matrix4(), q = this.Q ||= new THREE.Quaternion(), up = this.Y ||= new THREE.Vector3(0, 1, 0), v = this.V1 ||= new THREE.Vector3(), sc = this.V2 ||= new THREE.Vector3();
    if (this.felder) { for (const f of this.felder) if (f.fein) this.stufen(x, z, f.fein); this.fehlt = 1; } else this.stufen(x, z, this.kacheln);
    const n = [0, 0, 0]; this.nahB = new Set(); this.wo2 = null; this.urwald?.stelle(x, z, this.stufe); for (const t of b.baeume) { if (t.art > 2) continue; const d = Math.hypot(t.x - x, t.z - z); if (d > U.nahD.value * 1.25 + 21 || n[t.art] >= 200) continue; this.nahB.add(t); M.compose(v.set(t.x, t.y, t.z), q.setFromAxisAngle(up, t.a), sc.set(t.s, t.s, t.s)); for (const m of this.nah[t.art]) { m.setMatrixAt(n[t.art], M); m.geometry.attributes.art.setXYZW(n[t.art], t.a, t.f, t.art, b.bilin(t.x, t.z, b.sonne)); } n[t.art]++; } this.nah.forEach((p, k) => p.forEach(m => { m.count = n[k]; m.instanceMatrix.needsUpdate = m.geometry.attributes.art.needsUpdate = true; }));
    const c = this.fi.map(() => [0, 0]); for (const s of b.steine) { const d = Math.hypot(s.x - x, s.z - z); if (d > (90 + s.R * 420) * (this.stufe ? 1 : 0.38)) continue; const l = d < (28 + s.R * 22) * [0.35, 0.7, 1][this.stufe] ? 0 : 1, m = this.fi[s.k][l], i = c[s.k][l]++; M.compose(v.set(s.x, s.y, s.z), q.setFromAxisAngle(up, s.a), sc.set(s.s, s.s, s.s)); m.setMatrixAt(i, M); m.geometry.attributes.inf.setXYZ(i, this.stufe && Math.hypot(s.x - U.schM.value.x, s.z - U.schM.value.y) < U.schM.value.z ? s.lo : s.li, s.ao, s.sn); } this.fi.forEach((p, k) => p.forEach((m, l) => { m.count = c[k][l]; for (const a of [m.instanceMatrix, m.geometry.attributes.inf]) { a.clearUpdateRanges(); if (m.count) { a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; } } }));
    this.kiesel.stelle(x, z, this.stufe);
    const g = this.kg, O = g.attributes.ort.array, E = g.attributes.art.array, R = [3, 5, 9][this.stufe], i0 = Math.floor(x / 6), j0 = Math.floor(z / 6); let o = 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const e = i * i + j * j; if (e > R * R) continue; const L = this.krautZelle(i0 + i, j0 + j), st = e > 30 ? 2 : 1; for (let k = 0; k < L.length && o < this.kN; k += 8 * st) { for (let y = 0; y < 4; y++) { O[o * 4 + y] = L[k + y]; E[o * 4 + y] = L[k + 4 + y]; } o++; } } g.instanceCount = o; g.attributes.ort.needsUpdate = g.attributes.art.needsUpdate = true;
    { const g = this.hg, O = g.attributes.ort.array, E = g.attributes.art.array, R = [2, 3, 6][this.stufe], sp = this.stufe ? 1 : 2; let o = 0; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { if (i * i + j * j > R * R + 1) continue; const L = this.halmZelle(i0 + i, j0 + j), n = L.length / 8; for (let k = 0; k < n && o < this.hN; k += sp, o++) for (let y = 0; y < 4; y++) { O[o * 4 + y] = L[k * 8 + y]; E[o * 4 + y] = L[k * 8 + 4 + y]; } } g.instanceCount = o; g.attributes.ort.needsUpdate = g.attributes.art.needsUpdate = true; }
  }
  bild(dt, ziel) {
    const k = this.kam, z = ziel || k.position; U.zeit.value += dt; k.updateMatrixWorld(); U.auge.value.copy(k.position); U.mitte.value.copy(z);
    // Schattenkarte: reicht hinter das Auto und weit voraus, damit Baumschatten nicht erst kurz vor dem Wagen entstehen
    const s = this.sonne, S = this.stufe > 1 ? 92 : 74, st = 2 * S / s.shadow.mapSize.x, c = s.shadow.camera, bl = k.getWorldDirection(this.V7 ||= new THREE.Vector3()), bh = Math.hypot(bl.x, bl.z) || 1, vor = S * 0.62 * Math.min(1, bh * 1.6), mx = z.x + bl.x / bh * vor, mz = z.z + bl.z / bh * vor; U.schM.value.set(mx, mz, S * 0.74, S * 0.95); if (c.right !== S) { c.left = c.bottom = -S; c.right = c.top = S; c.near = 1; c.far = 520; c.updateProjectionMatrix(); }
    if (!this.wo || Math.hypot(this.wo[0] - z.x, this.wo[1] - z.z) > 5) { this.wo = [z.x, z.z]; this.umgebung(z.x, z.z); } if (this.felder && this.fehlt) this.nachladen(z.x, z.z, this.sofort ? 1e4 : this.stufe ? 5 : 3);
    if (this.stufe && (!this.wo2 || Math.hypot(this.wo2[0] - mx, this.wo2[1] - mz) > 10)) { this.wo2 = [mx, mz]; this.wuerfe(mx, mz, S + 45); }
    // Schattenkarte in ganzen Bildpunkten verschieben, sonst flimmern die Kanten
    const sm = (this.V8 ||= new THREE.Vector3()).set(mx, this.b.fern(mx, mz), mz), d = U.sunD.value, r = this.V3 ||= new THREE.Vector3(), u = this.V4 ||= new THREE.Vector3(), p = this.V5 ||= new THREE.Vector3(); r.set(d.z, 0, -d.x).normalize(); u.crossVectors(d, r); const a = Math.round(sm.dot(r) / st) * st, b = Math.round(sm.dot(u) / st) * st, e = sm.dot(d); p.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, b).addScaledVector(d, e); s.target.position.copy(p); s.position.copy(p).addScaledVector(d, 260);
    for (const f of this.fahnen || []) { const nah = Math.hypot(f.x - z.x, f.z - z.z); f.g.visible = nah < 700; if (nah > 150 && f.weht) continue; f.weht = true; const P = f.tuch.geometry.attributes.position, t = U.zeit.value; for (let i = 0; i < P.count; i++) { const x = P.getX(i); P.setZ(i, Math.sin(x * 3.4 - t * 7) * 0.13 * x); } P.needsUpdate = true; f.tuch.geometry.computeVertexNormals(); }
    if (this.faelle) this.faelle.bild(U.zeit.value, (this.V6 ||= new THREE.Vector3()).setFromColor(U.sunC.value).multiplyScalar(0.7).addScalar(0.4), innerHeight * this.r.getPixelRatio() * 0.9);
    this.vulkan?.bild(z, innerHeight * this.r.getPixelRatio() * 0.9, this.stufe);
    this.arena?.bild(dt, k.position, this.stufe); this.baut.bild(dt, k.position); if (this.b.leben) for (const g of [this.wes, this.fig]) g.stelle(this.b.leben.W, k.position, this.stufe);
    if (this.stufe > 1) this.comp.render(dt); else this.r.render(this.szene, k);
  }
}
