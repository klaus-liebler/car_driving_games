import {TRACKS} from './js/tracks.js';import * as P from './js/pieces.js';
const ok=(n,c)=>console.log(c?'ok  ':'FAIL',n);
for(const t of TRACKS.filter(t=>t.land)){ok(t.name+' land gültig',P.cleanLand(t.land)===t.land);const r=P.decodeTrack(P.encodeTrack(t));ok('code',r.land===t.land&&r.pieces.length===t.pieces.length);
 // Rampen bündig
 let m=0;for(const p of t.pieces)if(p.t==='ramp'&&!P.blockAt(t.land,p.x,p.z).flat)for(const st of P.samplePiece(p)[0])st.P.forEach((q,i)=>{for(const w of [-6,0,6])m=Math.max(m,Math.abs(q[1]+st.R[i][1]*w-.12-P.groundAt(t.land,q[0]+st.R[i][0]*w,q[2]+st.R[i][2]*w)))});ok('Rampe bündig '+m.toFixed(4),m<.01);
 let lo=9;for(const p of t.pieces)for(const st of P.samplePiece(p).flat())st.P.forEach((q,i)=>{for(const w of [-6,6])lo=Math.min(lo,q[1]+st.R[i][1]*w-P.groundAt(t.land,q[0]+st.R[i][0]*w,q[2]+st.R[i][2]*w))});ok('nichts vergraben '+lo.toFixed(3),lo>.05)}
ok('alte Strecken ohne Gelände im Code',!('land' in P.decodeTrack(P.encodeTrack(TRACKS[0]))));
let L=P.shapeLand(undefined,'up',5,5);ok('ein Feld',P.blockAt(L,10,10).flat&&P.blockAt(L,10,10).lo===1&&P.blockAt(L,10,8).d===0);
const fit=(x,z,d,l,land=L)=>P.PALETTE.filter(e=>!P.TYPES[e.t].deco&&!P.whyNot([],P.placeAt(e.t,e.p,{x,z,d,l}),land)).map(e=>e.id).join(' ');
console.log('Fuß hangauf:',fit(10,8,0,0));console.log('quer am Hang:',fit(8,10,0,0));console.log('Ecke:',fit(8,8,0,0));console.log('Oberkante hinaus:',fit(10,12,0,1));console.log('auf der Hochebene:',fit(10,10,0,1));console.log('Halb versetzt:',fit(10,7,0,0));console.log('eben:',fit(20,20,0,0).split(' ').length,P.PALETTE.length);
ok('Rand',P.shapeLand(undefined,'up',0,5)===null);let q=L;for(let i=0;i<2;i++)q=P.shapeLand(q,'up',5,5);ok('drei Etagen',P.blockAt(q,10,10).lo===3&&P.cleanLand(q)===q&&P.shapeLand(q,'up',5,5)===null);for(let i=0;i<3;i++)q=P.shapeLand(q,'down',5,5);ok('wieder runter',P.blockAt(q,10,10).lo===0);
// zufällig formen
let r,bad=0;for(let i=0;i<20000;i++){const n=P.shapeLand(r,['up','down','hill'][Math.random()*3|0],Math.random()*15|0,Math.random()*15|0);if(n!==null){if(n&&P.cleanLand(n)!==n)bad++;r=n}}ok('Zufall',!bad);
