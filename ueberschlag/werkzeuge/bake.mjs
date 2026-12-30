import {createRequire} from 'module';import fs from 'fs';import http from 'http';
const {chromium}=createRequire('/opt/node22/lib/node_modules/')('playwright');
const srv=http.createServer((q,r)=>{const u=decodeURI(q.url);const f=u=='/'?'/root/test/bake.html':u.startsWith('/three')?'/root/test/node_modules'+u:'/root/ph'+u;if(!fs.existsSync(f)){console.log('404',u);r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('html')?'text/html':'application/octet-stream'});fs.createReadStream(f).pipe(r)}).listen(0);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();p.on('console',m=>/error/i.test(m.type())&&console.log(m.text().slice(0,500)));p.on('pageerror',e=>console.log(e.message));
await p.goto('http://localhost:'+srv.address().port+'/');await p.waitForFunction('window.ready');
const jobs=JSON.parse(process.argv[2]);const J=jobs;
for(const [n,cells,w,h,cols] of J){const o=await p.evaluate(a=>bake(...a),[cells,w,h,cols]);for(const k of 'cn')fs.writeFileSync(`/root/ph/${n}_${k}.png`,Buffer.from(o[k].split(',')[1],'base64'));fs.writeFileSync(`/root/ph/${n}.json`,JSON.stringify(o.sizes));console.log(n,JSON.stringify(o.sizes))}
await b.close();srv.close();
