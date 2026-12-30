import {Berg,BERGE,zufallsBerg} from '../js/berg.js';import {Auto,AUTOS,Lotse,DT} from '../js/sim.js';import fs from 'fs';const F=JSON.parse(fs.readFileSync(new URL('../assets/felsen.json',import.meta.url)));
const d=+process.argv[2]<10?BERGE[+process.argv[2]]:zufallsBerg(+process.argv[2]),b=new Berg(d,F);
for(const s of AUTOS){const t=Date.now(),a=new Auto(b,s),l=new Lotse(a);let n=0,mv=0,ev={},fix=0;
 for(let i=0;i<120*3;i++)a.schritt({}); const ruhe=[a.p[1]-b.hoehe(a.p[0],a.p[2]),a.tempo,a.p[0],a.p[2]].map(v=>+v.toFixed(2)),R=a.r.map(r=>+(r.c/s.hub).toFixed(2));
 while(a.zeit<700&&!a.fertig&&n<120*800&&Date.now()-t<22000){a.schritt(l.eingabe());b.leben?.bewege(DT,a.p);n++;mv=Math.max(mv,a.tempo);for(const e of a.ev){ev[e.k]=(ev[e.k]||0)+1}a.ev.length=0;if(!isFinite(a.p[0])){console.log('NaN');break}if(l.ab>14&&n%240==0){l.neuerWeg();fix++}}
 console.log(d.name,s.name,'ruhe',ruhe,R.join(),'|',a.fertig,'Hm',a.hoch|0,'/',b.rise|0,'Zeit',a.zeit|0,'Akku',a.akku.toFixed(2),'vmax',mv.toFixed(1),'Reset',a.ruecks,JSON.stringify(ev),a.nein?'>>> '+a.nein.n+' '+[a.p[0]|0,a.p[2]|0]:'',Date.now()-t,'ms')}
