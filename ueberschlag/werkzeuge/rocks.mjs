import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptSimplifier as S} from 'meshoptimizer';import fs from 'fs';
await S.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const out={a:[],b:[]};
for(const [k,f,names] of [['a','rock_moss_set_01',['rock01','rock03','rock04','rock06']],['b','namaqualand_boulder_02',['boulder_02']]]){
 const d=await io.read(`/root/ph/m/${f}/${f}.gltf`);
 for(const n of d.getRoot().listNodes()){if(!n.getMesh()||!names.some(q=>n.getName().endsWith(q)))continue;const p=n.getMesh().listPrimitives()[0];
  const P=p.getAttribute('POSITION').getArray(),N=p.getAttribute('NORMAL').getArray(),U=p.getAttribute('TEXCOORD_0').getArray(),I=new Uint32Array(p.getIndices().getArray());
  let [ix]=S.simplifyWithAttributes(I,P,3,new Float32Array([...U]),2,[.4,.4],null,3300,.2);
  const m=new Map(),o={p:[],n:[],u:[],i:[]};for(const v of ix){if(!m.has(v)){m.set(v,m.size);for(let j=0;j<3;j++){o.p.push(+P[v*3+j].toFixed(3));o.n.push(Math.round(N[v*3+j]*100))}o.u.push(+U[v*2].toFixed(4),+U[v*2+1].toFixed(4))}o.i.push(m.get(v))}
  out[k].push(o);console.log(n.getName(),ix.length/3)}}
fs.writeFileSync('/root/game/assets/steine.json',JSON.stringify(out));
