// Autos aus Stunt Rally (Quellen: assets.js) in das Format von auto_habicht.json bringen. Eingabe: Ausgabe von ogre.py
import {MeshoptSimplifier as S} from 'meshoptimizer';import fs from 'fs';await S.ready;
const W=process.argv[2],OUT=process.argv[3];const F=(s,A)=>{const b=Buffer.from(s,'base64');return new A(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const T={ // s Maßstab, y Anhebung, w Räder [x, vorn z, hinten z], m Zuordnung Teil/Material -> [Klasse, Anteil]
 donnerkeil:{src:'YG',s:1.04,y:.9,w:[.8,1.17,-1.26],r:.35,wheel:['YG','wheel_rear'],m:{'body':['paint',.75],'interior':['tex',.6],'glass':['glass',1],'wheel_rear/YG_interior':['tex',.8],'wheel_rear/YG_tire':['tyre',1]}},
 kiesel:{src:'UV',s:.8,y:1.12,w:[.95,1.13,-1.23],r:.57,wheel:['UV','wheel'],m:{'body':['paint',.7],'interior':['tex',.36],'wheel':['tyre',.8]}},
 brocken:{src:'MO',s:.64,y:1.84,w:[1.33,1.7,-1.86],r:.88,wheel:['MO','wheel_left'],m:{'body':['paint',1],'interior':['tex',.9],'wheel_left':['tyre',1]}},
 zitteraal:{src:'R2',s:1.14,y:.1,w:[.67,1.18,-1.02],r:.275,ws:.9,wheel:['YG','wheel_rear'],m:{'body':['paint',1],'interior/R2_interior':['panel',1],'interior/R_white':['front',1],'interior/R_red':['rear',1],'glass':['glass',1],'wheel_rear/YG_interior':['tex',.6],'wheel_rear/YG_tire':['tyre',1]}}};
const b64=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
for(const id in T){const c=T[id],parts={},bb=[[9,9,9],[-9,-9,-9]];let tri=0,um=0;
 for(const [src,wh] of [[c.src,0],[c.wheel[0],1]])for(const o of JSON.parse(fs.readFileSync(`${W}/${src}.json`))){
  const isW=o.part.startsWith('wheel');if(!!wh!==isW||isW&&o.part!==c.wheel[1])continue;const k=c.m[o.part+'/'+o.mat]||c.m[o.part];if(!k)continue;
  const P=F(o.p,Float32Array),N=F(o.n,Float32Array),U=o.t?F(o.t,Float32Array):new Float32Array(P.length/3*2),I=F(o.i,Uint32Array),s=isW?c.r*c.s/.35*(src==='YG'?1:.35/c.r):c.s;
  for(let i=0;i<P.length;i++){P[i]=P[i]*s+(isW?0:i%3===1?c.y*c.s:0);if(!isW){bb[0][i%3]=Math.min(bb[0][i%3],P[i]);bb[1][i%3]=Math.max(bb[1][i%3],P[i])}}
  const A=new Float32Array(P.length/3*5);for(let i=0;i<P.length/3;i++){A.set(N.subarray(i*3,i*3+3),i*5);U[i*2+1]=1-U[i*2+1];A.set(U.subarray(i*2,i*2+2),i*5+3)}
  const [ix]=k[1]<1?S.simplifyWithAttributes(I,P,3,A,5,[.5,.5,.5,.8,.8],null,Math.floor(I.length*k[1]/3)*3,.02):[I];
  const q=parts[(isW?'wheel.':'body.')+k[0]]??={p:[],n:[],t:[],i:[]},mp=new Map(),b=q.p.length/3;
  for(const v of ix){if(!mp.has(v)){mp.set(v,b+mp.size);for(let j=0;j<3;j++){q.p.push(Math.round(P[v*3+j]*8000));q.n.push(Math.max(-127,Math.min(127,Math.round(N[v*3+j]*127))))}for(let j=0;j<2;j++){um=Math.max(um,Math.abs(U[v*2+j]));q.t.push(Math.max(-32767,Math.min(32767,Math.round(U[v*2+j]*4000))))}}q.i.push(mp.get(v))}}
 const r=c.r*c.s,out={r,box:bb,wx:c.w[0]*c.s,wheels:{},parts:{}};for(const [n,x,z] of [['WheelFrontL',1,1],['WheelFrontR',-1,1],['WheelRearL',1,2],['WheelRearR',-1,2]])out.wheels[n]=[x*c.w[0]*c.s,r,c.w[z]*c.s];
 for(const k in parts){const q=parts[k],big=q.p.length/3>65535;tri+=q.i.length/3*(k.startsWith('wheel')?4:1);out.parts[k]={p:b64(new Int16Array(q.p)),n:b64(new Int8Array(q.n)),t:b64(new Int16Array(q.t)),i:b64(big?new Uint32Array(q.i):new Uint16Array(q.i)),b:big?1:0}}
 const f=`${OUT}/auto_${id}.json`;fs.writeFileSync(f,JSON.stringify(out));console.log(id,'Dreiecke',tri,'MB',(fs.statSync(f).size/1e6).toFixed(2),'uvmax',um.toFixed(2),bb.map(a=>a.map(v=>v.toFixed(2)).join(' ')).join(' | '),'r',r.toFixed(2))}
