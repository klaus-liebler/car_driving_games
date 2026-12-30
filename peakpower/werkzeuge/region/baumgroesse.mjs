// Baumgröße in region.json nachrechnen (gleiche Formel wie werkzeuge/region/fein.mjs) und zu dicht stehende auslichten
import fs from 'fs';import zlib from 'zlib';import {pathToFileURL} from 'url';import path from 'path';
const wurzel=path.resolve(process.argv[2]),js=n=>import(pathToFileURL(path.join(wurzel,'js',n)));
const {Region,RHX,REGION}=await js('region.js'),{ss,mix,key}=await js('berg.js');
const P=path.join(wurzel,'assets/region.json'),J=JSON.parse(fs.readFileSync(P)),F=JSON.parse(fs.readFileSync(path.join(wurzel,'assets/felsen.json')));
const lj=JSON.parse(fs.readFileSync(path.join(wurzel,'assets/region_leben.json')));
const b=await Region.lade({...J},F);const [,wb]=REGION.wald,N=b.N;
const u=zlib.inflateRawSync(Buffer.from(J.t,'base64')),m=J.nt,w=6,f=Array.from({length:w},(_,k)=>{const a=new Uint16Array(m);for(let i=0;i<m;i++)a[i]=u[k*m+i]|u[m*w+k*m+i]<<8;return a});
const T=[];let klein=0;for(let i=0;i<m;i++){const x=f[0][i]/30-RHX,z=f[1][i]/30,s=f[2][i]/1000,t=b.hoehe(x,z)/J.rise+N.fbm(x/70+5,z/70,3)*.11,alt=mix(.3,1,ss(wb+.08,wb-.14,t)),v=s/alt;if(v<.6||v>1.26)klein++;T.push({i,x,z,s:mix(.3,1,1-ss(wb-.14,wb+.08,t))*Math.min(1.24,Math.max(.62,v))})}
console.log('Bäume',m,'außerhalb der erwarteten Streuung',klein);
const g=new Map(),ok=[];for(const t of T){let nah=false;for(let i=-1;i<=1&&!nah;i++)for(let j=-1;j<=1&&!nah;j++)for(const q of g.get(key(t.x+i*8,t.z+j*8))||[])if(Math.hypot(q.x-t.x,q.z-t.z)<2.6+Math.min(t.s,q.s)*2.2){nah=true;break}if(nah)continue;ok.push(t);const k=key(t.x,t.z);g.has(k)?g.get(k).push(t):g.set(k,[t])}
const n=ok.length,o=new Uint16Array(n*w);ok.forEach((t,i)=>{for(let k=0;k<w;k++)o[k*n+i]=k===2?Math.round(t.s*1000):f[k][t.i]});
const c=new Uint8Array(o.length*2);o.forEach((v,i)=>{c[i]=v&255;c[o.length+i]=v>>8});J.t=zlib.deflateRawSync(c,{level:9}).toString('base64');J.nt=n;
const h=ok.map(t=>t.s*14).sort((a,b)=>a-b);console.log('bleiben',n,'Höhe Median',h[n>>1].toFixed(1),'max',h.at(-1).toFixed(1));
if(process.argv[3]==='schreiben')fs.writeFileSync(P,JSON.stringify(J));
