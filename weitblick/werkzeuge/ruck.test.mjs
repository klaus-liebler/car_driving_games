import {Welt} from '../js/netz.js';import {Fahrer} from '../js/fahrer.js';import {AUTOS} from '../js/energie.js';
// größter Richtungssprung und Positionsfehler je Bild bei gleichmäßiger Fahrt über viele Zufallsabzweige
const w=new Welt(),f=new Fahrer(w,AUTOS[0],{tour:{id:'frei',von:['A02','A12'],akku:80}});let mw=0,mp=0,ab=0,mt=0,alt=null,W=[];let r=7;const z=()=>(r=r*16807%2147483647)/2147483647;
for(let i=0;i<60*1500;i++){const k=f.p.kv,ziel=Math.min(22,Math.min(k,f.spur.len-f.s<40&&f.spur.weg?3:99)*1.5);const dt=[1/120,1/60,1/50][i%3];if(f.spur.weg&&f.spur.len-f.s<40&&!f.gew){f.blink=[-1,0,1][z()*3|0];f.gew=1}if(!f.spur.weg){if(f.gew)ab++;f.gew=0}
 const p={x:f.x,z:f.z,h:f.h};const a=performance.now();f.schritt(dt,{gas:f.v<ziel?.5:0,bremse:f.v>ziel+1?.4:0,lenk:0},i/60,null);mt=Math.max(mt,performance.now()-a);
 const d=Math.hypot(f.x-p.x,f.z-p.z),fe=Math.abs(d-f.v*dt);let dh=Math.abs(Math.atan2(Math.sin(f.h-p.h),Math.cos(f.h-p.h)))*57.3;W.push(dh/dt);mw=Math.max(mw,dh);mp=Math.max(mp,fe)}
W.sort((a,b)=>a-b);console.log('Kreuzungen',ab,'max Grad/Bild',mw.toFixed(2),'max Grad/s',W.at(-1).toFixed(0),'max Ortsfehler m',mp.toFixed(3),'max ms',mt.toFixed(1),'km',f.m.km.toFixed(1));
