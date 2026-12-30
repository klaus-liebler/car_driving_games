import {createRequire} from 'module';import http from 'http';import fs from 'fs';import {open} from '../../werkzeuge/lib.mjs';
// Wurzelordner mit Verweisen
if(!fs.existsSync('/root/wurz')){fs.mkdirSync('/root/wurz');fs.symlinkSync('/root/bau','/root/wurz/bau');fs.symlinkSync('/root/ph','/root/wurz/ph')}
const x=await open('/root/bau/bake.html','/root/wurz');await x.p.goto('http://localhost:'+x.port+'/');await x.p.waitForFunction('window.fertig');const sp=(n,u)=>fs.writeFileSync(n,Buffer.from(u.split(',')[1],'base64'));const was=process.argv[2];
if(was==='autos'){const A={};for(const [n,z] of [['street_hatchback_brigadeiro',1],['street_hatchback_lampejo',1],['street_wagon_rapadura',1],['street_minivan_pudim',1],['tractor',0]]){const r=await x.p.evaluate(([n,z])=>auto(n,z),[n,z]);console.log(n,r.nv,JSON.stringify(r.box),r.namen.length);sp(`/root/bau/v_${n.split('_').pop()}.png`,r.png);const {png,namen,...q}=r;A[n.split('_').pop()]=q}fs.writeFileSync('/root/bau/verkehr_roh.json',JSON.stringify(A))}
if(was==='baum'){for(const [n,w] of [['tree_small_02',[0,1.6]],['island_tree_01',[.4]],['island_tree_02',[0,1.5]]]){const r=await x.p.evaluate(([n,w])=>baum(n,768,w),[n,w]);console.log(n,r.d);r.O.forEach((u,i)=>sp(`/root/bau/b_${n}_${i}.png`,u))}}
if(was==='wand'){const r=await x.p.evaluate(()=>wand());for(const t of r.T)console.log(t.join(' '));console.log(r.b);sp('/root/bau/wand.png',r.png)}
if(was==='fassade')(await x.p.evaluate(()=>fassade())).forEach((u,i)=>sp(`/root/bau/f_${i}.png`,u));
await x.close();process.exit()
