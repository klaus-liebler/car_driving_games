import {Berg,BERGE} from '../js/berg.js';import fs from 'fs';const F=JSON.parse(fs.readFileSync(new URL('../assets/felsen.json',import.meta.url)));
Berg.prototype.suche0=Berg.prototype.suche;
import {createRequire} from 'module';
for(const d of BERGE){const b=Object.create(Berg.prototype);b.def=d;b.felsen=F;
 // Diagnose: G und zu ausleiten
 const src=Berg.prototype.suche.toString().replace('if (von[ziel] < 0) return null;','globalThis.D={G,zu,w,h,Y,X,Z,ziel};if (von[ziel] < 0) return null;');
 const mod=fs.readFileSync(new URL('../js/berg.js',import.meta.url),'utf8').replace('if (von[ziel] < 0) return null;','globalThis.D={G,zu,w,h,Y,X,Z,ziel};if (von[ziel] < 0) return null;');fs.writeFileSync('/root/test/berg_d.mjs',mod);
 const M=await import('/root/test/berg_d.mjs');const c=Object.create(M.Berg.prototype);c.def=d;c.felsen=F;c.bau(d.seed);
 const {G,zu,w,h,Y,X,Z,ziel}=globalThis.D;let line='';console.log(d.name,'k',c.steil.toFixed(2),'baeche',c.baeche.map(b=>b.u|0+(b.tief?' tief':'')),'ziel zu',zu[ziel]);
 for(let j=0;j<h;j+=Math.round(h/24)){let r=0,z=0,s=0,m=0;for(let i=1;i<w-1;i++){const o=j*w+i;r+=G[o]<1e8;z+=zu[o];if(Math.abs(X(i))<170&&j+1<h){s+=(Y[o+w]-Y[o])/3;m++}}line+=`z${Z(j)}: err ${(r/w*100)|0}% zu ${(z/w*100)|0}% st ${(s/m).toFixed(2)} | `}console.log(line)}
