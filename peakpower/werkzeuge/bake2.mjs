import {open} from './lib.mjs';import fs from 'fs';
const x=await open('/root/test/bake2.html','/root/ph');await x.p.goto('http://localhost:'+x.port+'/');await x.p.waitForFunction('window.ready');const sv=(n,d)=>fs.writeFileSync('/root/ph/'+n,Buffer.from(d.split(',')[1],'base64'));
const h=await x.p.evaluate(()=>herbs());sv('kraut.png',h[0]);console.log(h[1]);
const o=await x.p.evaluate(()=>trees());sv('tn.png',o.near);sv('tf.png',o.far);fs.writeFileSync('/root/ph/tannen.json',JSON.stringify(o.types));console.log(JSON.stringify(o.types).slice(0,1500));await x.close();
