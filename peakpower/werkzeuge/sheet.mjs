import {open} from './lib.mjs';import fs from 'fs';
const x=await open('/root/test/sheet.html','/root/ph');await x.p.goto('http://localhost:'+x.port+'/');await x.p.waitForFunction('window.ready');
for(const [a,n] of JSON.parse(process.argv[2])){const o=await x.p.evaluate(a=>shot(...a),[a,n]);fs.writeFileSync(`/tmp/w/m_${n||a}.jpg`,Buffer.from(o[0].split(',')[1],'base64'));console.log(a,o[1].join(' | '))}
await x.close();
