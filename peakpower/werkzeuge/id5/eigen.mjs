import {start} from './spiel.mjs';import fs from 'fs';
// teile parallel: node eigen.mjs a|b|c
const T=process.argv[2],F='/root/id5/ID5_PeakPower.glb',log=(...a)=>console.log(T,...a);
const foto=async(x,n)=>x.p.screenshot({path:`/tmp/w/eig_${n}.png`,timeout:90000,animations:'disabled'});
const laden=async(p,f)=>{await p.evaluate(()=>{document.getElementById('mMehr').click();document.getElementById('eigenK').click()});await p.setInputFiles('#oDatei',f);await p.waitForFunction(()=>!document.getElementById('oWahl').disabled,null,{polling:200,timeout:60000});const t=await p.textContent('#oText');return t};
if(T==='a'){const x=await start(844,390,{stufe:1}),p=x.p;await foto(x,'a0');log(await laden(p,F));await foto(x,'a1');await p.evaluate(()=>{document.getElementById('oZu').click();schritt(5)});await foto(x,'a2');
 log(await p.evaluate(()=>{const r=pp.welt.r;r.info.autoReset=false;r.info.reset();schritt(1);const i={c:r.info.render.calls,t:r.info.render.triangles,auto:pp.auto.s.name};r.info.autoReset=true;return JSON.stringify(i)}));
 await p.evaluate(()=>{pp.los();pp.T.gas=1;vor(4);schritt(3)});await foto(x,'a3');await p.evaluate(()=>{pp.T.gas=0;pp.E.kam=2;schritt(4)});await foto(x,'a4');
 // neu laden: Modell muss wieder da sein
 await p.reload();await p.waitForFunction('window.pp',null,{timeout:70000,polling:400});log('nach Neuladen',await p.evaluate(()=>{schritt(3);return pp.auto.s.name+' '+pp.E.auto+' '+document.getElementById('autos').dataset.n+' '+document.getElementById('qEigen').textContent}));
 await p.evaluate(()=>{document.getElementById('eigenK').click();document.getElementById('oWeg').click()});await p.waitForTimeout(500);log('entfernt',await p.evaluate(()=>pp.auto.s.name+' '+document.getElementById('autos').dataset.n));await x.close()}
if(T==='b'){const x=await start(412,860,{stufe:0}),p=x.p;log(await laden(p,F));await foto(x,'b1');await p.evaluate(()=>{document.getElementById('oZu').click();schritt(5)});await foto(x,'b2');
 fs.writeFileSync('/tmp/w/muell.glb','kein modell, nur text zum pruefen');log(await laden(p,'/tmp/w/muell.glb'));log('danach',await p.evaluate(()=>pp.auto.s.name));
 // fremdes Modell ohne Angaben: gleiche Datei ohne extras
 const b=fs.readFileSync(F),l=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+l));delete j.extras;j.nodes.forEach(n=>n.name='teil');let s=Buffer.from(JSON.stringify(j));s=Buffer.concat([s,Buffer.alloc(l-s.length,32)]);fs.writeFileSync('/tmp/w/Mein_Auto.glb',Buffer.concat([b.subarray(0,20),s,b.subarray(20+l)]));log(await laden(p,'/tmp/w/Mein_Auto.glb'));log(await p.evaluate(()=>JSON.stringify({...pp.auto.s,modell:0})));await x.close()}
if(T==='c'){const x=await start(1280,720,{stufe:2,berg:'region'}),p=x.p;log(await laden(p,F));await p.evaluate(()=>{document.getElementById('oZu').click();schritt(4)});await foto(x,'c1');await p.evaluate(()=>{pp.los();pp.T.gas=1;vor(3);pp.T.li=1;vor(.6);schritt(2)});await foto(x,'c2');log(await p.evaluate(()=>pp.auto.s.name+' '+pp.Z.auto+' '+document.getElementById('diff').textContent));await x.close()}
process.exit()
