import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptSimplifier as S} from 'meshoptimizer';import fs from 'fs';
await S.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS),out=[];
const L=[['rock_moss_set_01',/rock0[1346]$/,'moos',1800,1],['rock_moss_set_02',/rock(08|10|11|13)$/,'grau',1800,1],['namaqualand_boulder_03',/./,'block',2600,1],['dead_tree_trunk_02',/./,'stamm',1500,1],['tree_stump_01',/./,'stumpf',1300,1]];
const G=30;
for(const [f,re,tex,tri] of L){const d=await io.read(`/root/ph/m/${f}/${f}.gltf`);
 for(const n of d.getRoot().listNodes()){if(!n.getMesh()||!re.test(n.getName()))continue;const p=n.getMesh().listPrimitives()[0];
  const P=new Float32Array(p.getAttribute('POSITION').getArray()),N=p.getAttribute('NORMAL').getArray(),U=p.getAttribute('TEXCOORD_0').getArray(),I=new Uint32Array(p.getIndices().getArray());
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<P.length;i++){lo[i%3]=Math.min(lo[i%3],P[i]);hi[i%3]=Math.max(hi[i%3],P[i])}
  // auf Ursprung setzen: Mitte in x/z, Unterkante bei 0
  for(let i=0;i<P.length;i+=3){P[i]-=(lo[0]+hi[0])/2;P[i+1]-=lo[1];P[i+2]-=(lo[2]+hi[2])/2}
  const hx=(hi[0]-lo[0])/2,hz=(hi[2]-lo[2])/2,H=hi[1]-lo[1],o={n:n.getName(),tex,hx:+hx.toFixed(3),hz:+hz.toFixed(3),H:+H.toFixed(3),lod:[]};
  for(const T of [tri,260]){let [ix,err]=S.simplifyWithAttributes(I,P,3,new Float32Array(U),2,[.3,.3],null,T*3,.4);if(ix.length>T*3.6)[ix]=S.simplifySloppy(I,P,3,null,T*3,.5);
   const m=new Map(),q={p:[],n:[],u:[],i:[]};for(const v of ix){if(!m.has(v)){m.set(v,m.size);for(let j=0;j<3;j++){q.p.push(Math.round(P[v*3+j]*1000));q.n.push(Math.round(N[v*3+j]*100))}q.u.push(Math.round(U[v*2]*8192),Math.round(U[v*2+1]*8192))}q.i.push(m.get(v))}o.lod.push(q)}
  // Höhenbild von oben: daran rollen die Räder, genau wie der Fels aussieht
  const top=new Float32Array(G*G).fill(-1);for(let t=0;t<I.length;t+=3){const [a,b,c]=[I[t],I[t+1],I[t+2]].map(v=>[(P[v*3]/hx*.5+.5)*(G-1),P[v*3+1],(P[v*3+2]/hz*.5+.5)*(G-1)]);
   const D=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]);const put=(x,z,y)=>{if(x>=0&&z>=0&&x<G&&z<G)top[z*G+x]=Math.max(top[z*G+x],y)};
   for(const v of[a,b,c])put(Math.round(v[0]),Math.round(v[2]),v[1]);if(Math.abs(D)<1e-9)continue;
   for(let z=Math.ceil(Math.min(a[2],b[2],c[2]));z<=Math.max(a[2],b[2],c[2]);z++)for(let x=Math.ceil(Math.min(a[0],b[0],c[0]));x<=Math.max(a[0],b[0],c[0]);x++){const u=((x-a[0])*(c[2]-a[2])-(c[0]-a[0])*(z-a[2]))/D,w=((b[0]-a[0])*(z-a[2])-(x-a[0])*(b[2]-a[2]))/D;if(u>=0&&w>=0&&u+w<=1)put(x,z,a[1]+u*(b[1]-a[1])+w*(c[1]-a[1]))}}
  o.top=[...top].map(v=>v<0?-1:Math.round(v*100)/100);o.G=G;out.push(o);console.log(o.n,o.hx,o.hz,o.H,o.lod.map(l=>l.i.length/3))}}
fs.mkdirSync('/root/spiel/assets',{recursive:true});fs.mkdirSync('/root/spiel/js',{recursive:true});fs.writeFileSync('/root/spiel/assets/felsen.json',JSON.stringify(out));
