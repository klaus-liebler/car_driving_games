import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptSimplifier as S} from 'meshoptimizer';import fs from 'fs';
await S.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read('/root/ph/car/CarConcept.gltf');const mats=d.getRoot().listMaterials();
const cls={11:'paint',10:'paint2',1:'glass',2:'dark',3:'inner',7:'inner',28:'inner',0:'dark',6:'seat',5:'metal',15:'chrome',12:'signal',13:'rear',14:'front',20:'rim',21:'rimD',16:'brake',17:'disc',18:'tyre',19:'tyre',8:'dark',4:'dark'};
const skip=/License|Emblem|WipersBase|Pedal|Floormat|Engine|Axles|RearPanels$|Hinge/;
const ratio=n=>/Wipers$/.test(n)?.03:/Rim/.test(n)?.28:/BrakePad/.test(n)?.08:/Seats/.test(n)?.2:/HoodInterior|Gasket/.test(n)?.4:/InteriorSteering/.test(n)?.7:/InteriorDash/.test(n)?.75:/Interior/.test(n)?.45:.62;
const parts={body:{},wheel:{},steer:{}};let SM=null;const bb=[[1e9,1e9,1e9],[-1e9,-1e9,-1e9]],wh={};
SM=d.getRoot().listNodes().find(n=>n.getName()==='InteriorSteeringWheel01').getWorldMatrix();
for(const n of d.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;let par=n,name=n.getName();let wheel=null;for(let q=n;q;q=q.getParentNode())if(/^Wheel(Front|Rear)[LR]$/.test(q.getName()))wheel=q.getName();
 if(skip.test(name))continue;const W0=n.getWorldMatrix(),st=/^InteriorSteering(Wheel0|Handle)/.test(name);if(name==='InteriorSteeringWheel01'){SM=W0;console.log('steer',W0.map(v=>+v.toFixed(3)).join(' '),'eltern',n.getParentNode()?.getName())}if(/Steering/.test(name))console.log(name,W0.slice(12,15).map(v=>+v.toFixed(3)));const M=W0.slice();if(st){const Q=n.getName().includes('Handle')?W0:SM;const R=SM;M.fill(0);M[15]=1;for(let k=0;k<4;k++){const v=[0,1,2].map(j=>W0[k*4+j]-(k==3?SM[12+j]:0));const l=[0,1,2].map(c=>v[0]*SM[c*4]+v[1]*SM[c*4+1]+v[2]*SM[c*4+2]);M[k*4]=l[0];M[k*4+1]=l[2];M[k*4+2]=-l[1]}}
 for(const p of m.listPrimitives()){const mi=mats.indexOf(p.getMaterial()),c=/InteriorDashSides|InteriorMid$/.test(name)&&['seat','paint'].includes(cls[mi])?'cloth':cls[mi]||'dark';const P=p.getAttribute('POSITION').getArray(),N=p.getAttribute('NORMAL').getArray(),nv=P.length/3;const W=new Float32Array(P.length),R=new Float32Array(P.length);
  for(let i=0;i<nv;i++)for(let j=0;j<3;j++){W[i*3+j]=M[j]*P[i*3]+M[4+j]*P[i*3+1]+M[8+j]*P[i*3+2]+M[12+j];R[i*3+j]=M[j]*N[i*3]+M[4+j]*N[i*3+1]+M[8+j]*N[i*3+2]}
  const B=wheel?(wh[wheel]??=[[1e9,1e9,1e9],[-1e9,-1e9,-1e9]]):bb;for(let i=0;i<W.length;i++){B[0][i%3]=Math.min(B[0][i%3],W[i]);B[1][i%3]=Math.max(B[1][i%3],W[i])}
  if(wheel&&wheel!=='WheelRearL')continue;
  const I=new Uint32Array(p.getIndices().getArray());const t=Math.max(30,Math.floor(I.length*ratio(name)/3)*3);const [ix]=S.simplifyWithAttributes(I,W,3,R,3,[.6,.6,.6],null,t,.02);
  const o=(parts[wheel?'wheel':st?'steer':'body'][c]??={p:[],n:[],i:[]}),mp=new Map(),b=o.p.length/3;for(const v of ix){if(!mp.has(v)){mp.set(v,b+mp.size);for(let j=0;j<3;j++){o.p.push(W[v*3+j]);o.n.push(R[v*3+j])}}o.i.push(mp.get(v))}}}
console.log('body',bb.map(a=>a.map(v=>+v.toFixed(2))));for(const k in wh)console.log(k,wh[k].map(a=>a.map(v=>+v.toFixed(2))));
const w=wh.WheelRearL,ctr=[0,1,2].map(j=>(w[0][j]+w[1][j])/2),out={wheels:Object.fromEntries(Object.entries(wh).map(([k,b])=>[k,[0,1,2].map(j=>(b[0][j]+b[1][j])/2)])),r:(w[1][1]-w[0][1])/2,box:bb,steer:{c:SM.slice(12,15),},parts:{}};let tri=0;
const b64=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
for(const g in parts)for(const c in parts[g]){const o=parts[g][c],P=new Int16Array(o.p.length),N=new Int8Array(o.p.length);for(let i=0;i<P.length;i++){P[i]=Math.round((o.p[i]-(g=='wheel'?ctr[i%3]:0))*8000);N[i]=Math.max(-127,Math.min(127,Math.round(o.n[i]*127)))}
 const big=P.length/3>65535;tri+=o.i.length/3;out.parts[g+'.'+c]={p:b64(P),n:b64(N),i:b64(big?new Uint32Array(o.i):new Uint16Array(o.i)),b:big?1:0};console.log(g,c,o.i.length/3)}
fs.writeFileSync('/root/game/assets/auto_habicht.json',JSON.stringify(out));console.log('tri',tri,fs.statSync('/root/game/assets/auto_habicht.json').size);
