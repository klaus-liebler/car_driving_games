import {open} from './lib.mjs';
const x=await open('/root/spiel/probe.html','/root/spiel');await x.p.setViewportSize({width:+(process.argv[4]||960),height:+(process.argv[5]||540)});await x.p.goto('http://localhost:'+x.port+'/');await x.p.waitForFunction('window.bereit',null,{timeout:90000});
let t=Date.now();await x.p.evaluate(i=>berg(i),+process.argv[2]);console.log('aufbau',Date.now()-t);
for(const [n,...a] of JSON.parse(process.argv[3])){t=Date.now();const q=await x.p.evaluate(a=>{let v=a;if(v[0]==='weg'){const p=b.weg[Math.floor(b.weg.length*v[1])];v=[p[0],p[1],...v.slice(2)]}if(v[0]==='bach'){const q=b.baeche[v[1]],x=0;return foto(x,q.zc(x)-b.bw(q,x)-v[2],v[3],35,-1.2)}if(v[0]==='br'){const q=b.bruecken[v[1]];return foto(q.x+v[2],q.z-v[2],v[3],-45,-1)}return [foto(...v),v]},a);await x.p.screenshot({path:`/tmp/w/${n}.jpg`,type:'jpeg',quality:85});console.log(n,q,Date.now()-t)}
await x.close();
