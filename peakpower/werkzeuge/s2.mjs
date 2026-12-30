import {start} from './spiel.mjs';const [,,berg,auto,ts,name,extra]=process.argv;const x=await start(1280,720,{berg,auto,...(extra?JSON.parse(extra):{})}),p=x.p;const S=n=>p.screenshot({path:`/tmp/w/${n}.jpg`,type:'jpeg',quality:88});
await S(name+'m');await p.click('#start',{noWaitAfter:true});await p.evaluate(()=>{const a=pp.auto,l=pp.lotse,o=a.schritt.bind(a);l.t=1;a.schritt=()=>a.fertig?o({hand:1}):o(l.eingabe())});let i=0;
for(const t of JSON.parse(ts)){await p.evaluate(t=>{vor(t);schritt(2)},t);await S(name+i++);console.log(name,JSON.stringify(await p.evaluate(()=>[pp.auto.hm|0,pp.auto.zeit|0,pp.modus,pp.auto.akku.toFixed(2),pp.auto.ruecks,pp.auto.p.map(v=>v|0)])))}
await x.close();
