// Himmel aus Panoramabild mit Sonne sowie Dunst in der Ferne (Luftperspektive mit Höhenabnahme und Sonnenglut)
import * as THREE from 'three';
// Dunst für jedes Material der Welt. Ergebnis: luft(material, extra, schluessel); extra(shader) ergänzt eigene Stellen.
// U: gemeinsame Uniforms, mindestens sunD, luft, glut, dichte. kopf: weitere GLSL-Deklarationen
// tal: Höhe des Talbodens als GLSL-Ausdruck, abnahme: Höhenabnahme je Meter, glut: Stärke der Sonnenglut, blau: Streuung im Blau
// extraZuerst: extra läuft vor dem Dunst, seine Zeilen stehen dann hinter den Deklarationen aus kopf
export function luftperspektive({ U, kopf = '', tal, abnahme, glut, blau, extraZuerst = false, schluessel }) {
  const g = v => String(v).replace(/^0\./, '.'), dunst = `vec3 dunst(vec3 c,vec3 w){vec3 r=w-cameraPosition;float l=length(r);r/=max(l,.001);float a=cameraPosition.y-${tal},k=${g(abnahme)},d=r.y*l*k;float t=dichte*exp(-max(a,0.)*k)*l*(abs(d)<.001?1.:(1.-exp(-d))/d);float s=max(dot(r,sunD),0.);vec3 f=luft+glut*(pow(s,6.)*${g(glut)}+pow(s,48.)*${g(glut)});vec3 e=exp(-t*vec3(.75,1.,${g(blau)}));return c*e+f*(1.-e);}`;
  return function luft(m, extra, key) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U); if (extraZuerst) extra?.(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWelt;').replace('#include <fog_vertex>', 'vWelt=cameraPosition+transpose(mat3(viewMatrix))*mvPosition.xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', () => `#include <common>\nvarying vec3 vWelt;${kopf}\n${dunst}`).replace('#include <opaque_fragment>', 'outgoingLight=dunst(outgoingLight,vWelt);\n#include <opaque_fragment>').replace('#include <fog_fragment>', '');
      if (!extraZuerst) extra?.(s);
    };
    m.fog = false; const nr = m.id; m.customProgramCacheKey = () => schluessel(m, key, nr); return m;
  };
}
// Himmelskugel und dieselbe Kugel als Umgebungslicht (envS, mit PMREM zu verrechnen).
// u: Uniforms map, w (Stauchung), k (Helligkeit), dreh, luft, glut, sunD, boden. glut: Stärke der Sonnenglut, saum: Höhe des Dunstsaums, dicht: seine Deckung
export function himmelskugel(renderer, u, { glut, saum, dicht }) {
  const g = v => String(v).replace(/^0\./, '.'), frag = `varying vec3 vD;uniform sampler2D map;uniform float w,k,dreh;uniform vec3 luft,glut,sunD,boden;uniform float env;
void main(){vec3 d=normalize(vD);float u=.5+(atan(d.x,d.z)-dreh)/6.2831853;vec2 q=vec2(u,1.-acos(clamp(d.y,-.09,1.))/3.14159265*1.88235);
vec3 s=textureGrad(map,q,vec2(0.),vec2(0.)).rgb;s*=s;vec3 c=min(w*s/(1.004-s),vec3(14.))*k;float m=max(dot(d,sunD),0.);
if(env<.5){c+=glut*(pow(m,900.)*2.+smoothstep(.99994,.99997,m)*60.);}
c=mix(c,luft+glut*(pow(m,6.)*${g(glut)}+pow(m,48.)*${g(glut)}),smoothstep(${g(saum)},-.03,d.y)*${g(dicht)});
if(env>.5)c=mix(c,boden*(1.+2.*max(sunD.y,0.)),smoothstep(.02,-.12,d.y));
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
  const stoff = e => new THREE.ShaderMaterial({ uniforms: { ...u, env: { value: e } }, side: THREE.BackSide, depthWrite: false, toneMapped: !e, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: frag });
  const himmel = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), stoff(0)); himmel.frustumCulled = false; himmel.renderOrder = 5;
  const envS = new THREE.Scene(), eh = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), stoff(1)); eh.frustumCulled = false; envS.add(eh);
  return { himmel, envS, pm: new THREE.PMREMGenerator(renderer) };
}
