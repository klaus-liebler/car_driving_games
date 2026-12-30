// Fotos der Wasserläufe: node w1.mjs name stufe [berg]
import {start} from './spiel.mjs';const [,,n,st,nur]=process.argv;
const SZ={alm:[['furt',0,0,9,1.6,0],['nah',0,20,5,1.7,0],['tief',1,30,12,4,0],['laengs',2,10,3,1.6,1]],region:[['a',0,.25,9,2.2,1],['b',1,.4,8,2,1],['c',3,.5,10,3,0],['fern',0,.55,38,16,1],['quer',2,.6,8,2,0]]};
for(const berg of ['alm','region']){if(nur&&nur!==berg)continue;const x=await start(960,540,{stufe:+st,berg}),p=x.p;p.on('pageerror',e=>console.log('FEHLER',e.message));p.on('console',m=>m.type()==='error'&&console.log(m.text().slice(0,900)));await p.click('#start',{noWaitAfter:true});await p.evaluate(()=>{document.getElementById('hud').style.opacity=0;schritt(2)});
for(const [k,bn,wo,ab,ho,laengs] of SZ[berg]){const i=await p.evaluate(([bn,wo,ab,ho,laengs])=>{const b=pp.berg,q=b.baeche[bn];let x,z,tx,tz,y;if(b.region){const i=Math.floor(q.n*wo)*5,P=q.P;x=P[i];z=P[i+1];y=P[i+2];tx=P[i+5]-x;tz=P[i+6]-z}else{x=wo;z=q.zc(x);y=b.wasser(q,x);tx=1;tz=q.zc(x+1)-z}const l=Math.hypot(tx,tz);tx/=l;tz/=l;
 const kx=laengs?x+tx*ab+tz*1.5:x+tz*ab-tx*2,kz=laengs?z+tz*ab-tx*1.5:z-tx*ab-tz*2;if(b.region){pp.auto.setze(kx-tz*9,kz+tx*9,0);pp.welt.sofort=true;for(let i=0;i<4;i++){pp.welt.sofort=true;schritt(1)}}
 const c=pp.welt.kam;c.position.set(kx,Math.max(y,b.flaeche(kx,kz))+ho,kz);c.lookAt(x,y,z);c.fov=50;c.updateProjectionMatrix();c.updateMatrixWorld();pp.welt.sofort=true;pp.welt.bild(.3,c.position);return [q.tief,x|0,z|0]},[bn,wo,ab,ho,laengs]);await p.screenshot({path:`/tmp/w/${n}_${berg}_${k}.jpg`,type:'jpeg',quality:88})}
await x.close()}process.exit()
