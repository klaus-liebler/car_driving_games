// Bergregion, Schritt 1: grobes Relief aus Hebung und Flusserosion (6-m-Raster). Ergebnis: Höhen und Einzugsgebiete
import {rauschen} from '../../js/berg.js';import fs from 'fs';
export const M=349,D=6,S=(M-1)*D;
export const GIPFEL=[{n:'Heukuppe',x:430,z:470,h:205,r:330},{n:'Rabenstein',x:-760,z:820,h:290,r:400},{n:'Sonnwendkogel',x:690,z:1160,h:345,r:400},{n:'Schartenkopf',x:-430,z:1690,h:400,r:430},{n:'Firnspitz',x:430,z:1800,h:480,r:520}];
const N=rauschen(77),n=M*M,h=new Float64Array(n),U=new Float64Array(n),K=new Float64Array(n);
const X=i=>i*D-S/2,Z=j=>j*D;
const PK=1.35;
for(let j=0;j<M;j++)for(let i=0;i<M;i++){const o=j*M+i,x0=X(i),z0=Z(j),w=130,x=x0+w*N.fbm(x0/420,z0/420,3),z=z0+w*N.fbm(x0/420+9,z0/420+4,3);let s=0;const p=3;for(const g of GIPFEL){const d=Math.hypot(x0-g.x+(x-x0)*Math.min(1,Math.hypot(x0-g.x,z0-g.z)/160),z0-g.z+(z-z0)*Math.min(1,Math.hypot(x0-g.x,z0-g.z)/160)),bas=z0*.045;s+=Math.max(0,(g.h-g.z*.045)*Math.exp(-((d/g.r)**PK)))**p}
 // Randkämme: unregelmäßig hoch, an der Talöffnung im Südwesten offen
 const rd=Math.min(S/2-Math.abs(x0),S-z0,z0)+150*N.fbm(x0/230+20,z0/230,3),wi=Math.atan2(x0,z0-S/2),rh=(120+z0*.05)*(1+.9*N.fbm(Math.cos(wi)*2.4+3,Math.sin(wi)*2.4,3)),of=Math.min(1,Math.max(0,(Math.hypot(x0+520,z0)-170)/260));s+=Math.max(0,rh*of*Math.exp(-((Math.max(0,rd)/(150+60*N.fbm(wi*2,3,2)))**1.5)))**p;
const ma=Math.cbrt(s),gk=Math.min(1,ma/160);h[o]=z0*.045+ma*(1+.0*gk)+gk*78*(N.grat(x/330+2,z/330,4)-.5)+14*N.fbm(x0/150,z0/150,4)+5*N.fbm(x0/40,z0/40,3);K[o]=1+.8*N.fbm(x0/160+40,z0/160,3)}
const out=Math.round((-520+S/2)/D);const rec=new Int32Array(n),A=new Float64Array(n),F=new Float64Array(n),ord=new Int32Array(n),off=[1,-1,M,-M,M+1,M-1,-M+1,-M-1];
function route(){const heap=[],hk=[],done=new Uint8Array(n);let c=0;const push=(o,k)=>{let i=heap.length;heap.push(o);hk.push(k);while(i){const p=(i-1)>>1;if(hk[p]<=k)break;heap[i]=heap[p];hk[i]=hk[p];i=p}heap[i]=o;hk[i]=k},pop=()=>{const r=heap[0],o=heap.pop(),k=hk.pop(),m=heap.length;if(m){let i=0;for(;;){let q=2*i+1;if(q>=m)break;if(q+1<m&&hk[q+1]<hk[q])q++;if(hk[q]>=k)break;heap[i]=heap[q];hk[i]=hk[q];i=q}heap[i]=o;hk[i]=k}return r};
 rec.fill(-1);F[out]=h[out];done[out]=1;push(out,h[out]);while(heap.length){const o=pop();ord[c++]=o;const i=o%M,j=(o-i)/M;for(const q of off){const p=o+q;if(p<0||p>=n)continue;const pi=p%M;if(Math.abs(pi-i)>1||done[p])continue;done[p]=1;F[p]=Math.max(h[p],F[o]+1e-4);rec[p]=o;push(p,F[p])}}
 for(let o=0;o<n;o++){if(o===out)continue;const i=o%M;let b=rec[o],s=(F[o]-F[b])/(Math.abs(b-o)===1||Math.abs(b-o)===M?1:1.414);for(const q of off){const p=o+q;if(p<0||p>=n||Math.abs(p%M-i)>1)continue;const t=(F[o]-F[p])/(Math.abs(q)===1||Math.abs(q)===M?1:1.414);if(t>s){s=t;b=p}}rec[o]=b}
 A.fill(1);for(let k=n-1;k>0;k--){}
 // Reihenfolge nach gefüllter Höhe absteigend
 const L=Array.from(ord).sort((a,b)=>F[a]-F[b]);for(let k=0;k<n;k++)ord[k]=L[k];for(let k=n-1;k>=0;k--){const o=ord[k];if(rec[o]>=0)A[rec[o]]+=A[o]}}
const dt=1,k0=+process.argv[2]||.05,T=+process.argv[3]||.62;
for(let it=0;it<(+process.argv[4]||40);it++){route();for(let k=0;k<n;k++){const o=ord[k];if(o===out){continue}const r=rec[o],l=(Math.abs(o-r)===1||Math.abs(o-r)===M)?1:1.414,f=k0*K[o]*Math.sqrt(A[o])*dt/l;h[o]=(h[o]+f*h[r])/(1+f);const m=h[r]+T*D*l;if(h[o]>m)h[o]=m}
 // Hangkriechen
 const t=h.slice();for(let j=1;j<M-1;j++)for(let i=1;i<M-1;i++){const o=j*M+i;h[o]+=(+process.argv[5]||.12)*(t[o-1]+t[o+1]+t[o-M]+t[o+M]-4*t[o])}}
route();let mx=0;for(const v of h)mx=Math.max(mx,v);console.log('max',mx,'Gipfel',GIPFEL.map(g=>{let b=0,p;for(let j=0;j<M;j++)for(let i=0;i<M;i++)if(Math.hypot(X(i)-g.x,Z(j)-g.z)<170&&h[j*M+i]>b){b=h[j*M+i];p=[X(i),Z(j)]}return g.n+' '+b.toFixed(0)+' '+p}).join(' | '));
fs.writeFileSync('/tmp/r/h.f32',Buffer.from(new Float32Array(h).buffer));fs.writeFileSync('/tmp/r/a.f32',Buffer.from(new Float32Array(A).buffer));fs.writeFileSync('/tmp/r/rec.i32',Buffer.from(rec.buffer));

// ---- Bachnetz: Hauptbach vom Auslass bachauf, dann die größten Seitenbäche ----
const kind=Array.from({length:n},()=>[]);for(let o=0;o<n;o++)if(rec[o]>=0)kind[rec[o]].push(o);
const rand0=o=>{const x=X(o%M),z=Z((o/M)|0);return Math.min(S/2-Math.abs(x),S-z,z)};
const belegt=new Set(),B=[];const auf=(o,min)=>{const P=[];while(o>=0){P.push(o);belegt.add(o);const k=kind[o].filter(q=>!belegt.has(q)&&(rand0(q)>(B.length?245:175)||Z((q/M)|0)<300)).sort((a,b)=>A[b]-A[a])[0];if(k===undefined||A[k]<min)break;o=k}return P};
{let o=out;const P=[];while(rand0(o)<115){P.push(o);belegt.add(o);const k=kind[o].slice().sort((a,b)=>A[b]-A[a])[0];if(k===undefined)break;o=k}const R=auf(o,+process.argv[6]||330);B.push([...P,...R])}
for(let t=0;t<14&&B.length<8;t++){let best=-1,b=-1;for(const o of belegt)for(const k of kind[o])if(!belegt.has(k)&&A[k]>b&&rand0(k)>250){b=A[k];best=k}if(b<420)break;const P=auf(best,300);if(P.length>38)B.push([rec[best],...P])}
fs.writeFileSync('/tmp/r/bach.json',JSON.stringify(B.map(P=>P.map(o=>[X(o%M),Z((o/M)|0),+h[o].toFixed(2),A[o]]))));console.log(B.map(P=>P.length*D+' m, von '+h[P[P.length-1]].toFixed(0)+' bis '+h[P[0]].toFixed(0)+' m').join(' | '));
