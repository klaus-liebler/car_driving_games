import {start} from './spiel.mjs';const x=await start(1100,660,{stufe:2,auto:'murmel'}),p=x.p;p.on('pageerror',e=>console.log('FEHLER',e.message));const S=n=>p.screenshot({path:`/tmp/w/k_${n}.jpg`,type:'jpeg',quality:88});
await S('menue');await p.click('#start',{noWaitAfter:true});
const foto=(n,w,ab,ho)=>p.evaluate(([w,ab,ho])=>{const k=pp.welt.kam,a=pp.auto,q=a.p,d=Math.atan2(a.f[0],a.f[2])+w;const X=q[0]+Math.sin(d)*ab,Z=q[2]+Math.cos(d)*ab;k.position.set(X,Math.max(q[1]+ho,pp.berg.flaeche(X,Z)+.35),Z);k.lookAt(q[0],q[1]+.35,q[2]);k.fov=42;k.updateProjectionMatrix();pp.welt.bild(0,k.position)},[w,ab,ho]).then(()=>S(n));
await p.evaluate(()=>{document.getElementById('hud').style.opacity=0;vor(.5);schritt(1)});await foto('seite',1.571,5,.4);await foto('vorn',.65,5.5,1.2);await foto('hinten',2.5,5.5,1.8);
await p.evaluate(()=>{document.getElementById('hud').style.opacity=1;pp.T.gas=1;vor(2.5);pp.T.re=1;vor(1);schritt(1);pp.T.re=pp.T.gas=0});await S('fahrt');await foto('nah',1.2,3.4,.5);
await x.close();process.exit()
