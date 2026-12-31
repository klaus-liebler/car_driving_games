// Fertige Region platzsparend ablegen: Zahlenreihen als Differenzen, gepackt (deflate) und als Text in einer JSON-Datei
import zlib from 'zlib';import fs from 'fs';
const z=u=>zlib.deflateRawSync(Buffer.from(u.buffer,u.byteOffset,u.byteLength),{level:9}).toString('base64');
const trenne=a=>{const n=a.length,o=new Uint8Array(n*2);for(let i=0;i<n;i++){o[i]=a[i]&255;o[n+i]=(a[i]>>8)&255}return o};
const zick=v=>v<0?-2*v-1:2*v;
export function packe(b,datei='/root/spiel/assets/region.json',extra={}){const n=b.nx,q=new Int32Array(n*n);for(let i=0;i<q.length;i++)q[i]=Math.round(b.H[i]*50);const d=new Uint16Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const o=j*n+i,p=i&&j?q[o-1]+q[o-n]-q[o-n-1]:i?q[o-1]:j?q[o-n]:0;d[o]=zick(q[o]-p)}
 const m=(n+1)/2,halb=(f,k)=>{const u=new Uint8Array(m*m);let v=0;for(let j=0;j<m;j++)for(let i=0;i<m;i++){const w=Math.round(f(j*2*n+i*2)*k);u[j*m+i]=(w-(i?v:0))&255;v=w}return u},lagen=[];for(let k=0;k<8;k++)lagen.push(halb(o=>b.W[o*8+k]/255,15));const L=new Uint8Array(m*m*8);lagen.forEach((l,k)=>L.set(l,k*m*m));
 const T=[...b.baeume].sort((a,c)=>(a.x>>5)-(c.x>>5)||a.z-c.z),St=[...b.steine].sort((a,c)=>(a.x>>5)-(c.x>>5)||a.z-c.z),felder=(L,f)=>{if(!L.length)return new Uint8Array(0);const w=f(L[0]).length,u=new Uint16Array(L.length*w);L.forEach((t,i)=>f(t).forEach((v,k)=>u[k*L.length+i]=Math.round(v)));return trenne(u)};
 const p3=v=>+v.toFixed(2),ort=(q,x={})=>({n:q.n,x:p3(q.x),z:p3(q.z),y:p3(q.y),...x});
 const J={v:1,n,rise:b.rise,start:{...ort(b.start),dir:b.start.dir},gip:b.gip.map(q=>ort(q)),aus:b.aus.map(q=>ort(q)),lader:b.lader.map(q=>ort(q)),fund:b.fund.map(q=>ort(q,{a:q.a})),see:b.see&&{x:b.see.x,z:b.see.z,r:b.see.r,y:b.see.y},bruecken:b.bruecken.map(q=>Object.fromEntries(Object.entries(q).map(([k,v])=>[k,+v.toFixed(4)]))),baeche:b.baeche.map(c=>c.n),
  h:z(trenne(d)),w:z(L),s:z(halb(o=>b.sonne[o],63)),a:z(halb(o=>b.ao[o],63)),
  t:z(felder(T,t=>[(t.x+1044)*30,t.z*30,t.s*1000,t.a*10000,t.f*65535,t.art])),st:z(felder(St,t=>[(t.x+1044)*30,t.z*30,t.y*100+2000,t.s*1000,t.a*10000,t.k])),nt:T.length,ns:St.length,
  b:z(felder(b.baeche.flatMap(c=>Array.from({length:c.n},(_,i)=>c.P.subarray(i*5,i*5+5))),([x,z,y,w,t])=>[(x+1100)*28,(z+300)*25,y*120+2000,w*1000,t*1000]))};
 Object.assign(J,extra);fs.mkdirSync(datei.replace(/\/[^/]*$/,''),{recursive:true});fs.writeFileSync(datei,JSON.stringify(J));console.log('Datei',(JSON.stringify(J).length/1e6).toFixed(2)+' MB',Object.entries(J).filter(([k,v])=>typeof v==='string').map(([k,v])=>k+' '+(v.length/1e3|0)+'k').join(' '));}
