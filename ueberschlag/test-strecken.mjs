import {TRACKS} from './js/tracks.js';import {GRID,occupancy,encodeTrack,decodeTrack} from './js/pieces.js';
import {World,Car,Bot,CARS,DT} from './js/sim.js';
for(const t of TRACKS){try{const pcs=t.pieces;const w=new World(t);
 const g=[...Array(GRID)].map(()=>Array(GRID).fill('·'));pcs.forEach(p=>occupancy(p).forEach(o=>g[o.z][o.x]=p.t[0]+''));
 if(process.argv[2])console.log(g.reverse().map(r=>r.reverse().join(' ')).join('\n'));
 const rt=decodeTrack(encodeTrack(t));if(rt.pieces.length!==pcs.length)console.log('CODE LOSS');
 console.log(t.name,w.trace.status,'legs',w.trace.legs.length,'/',pcs.length,'len',w.route.total|0,'code',encodeTrack(t).length);
 for(const s of CARS){const c=new Car(w,s),b=new Bot(c);const ev=[];let T=0,ms=performance.now();for(;T<300&&!c.finished;T+=DT){c.step(b.input());for(const e of c.events)if(!['gate','stunt','finish','lap','land','respawn'].includes(e.k))ev.push(e.k+(e.why||'')+'@'+c.gate+pcs[w.trace.legs[Math.min(c.gate,w.trace.legs.length-1)].i].t);const r=c.events.some(e=>e.k=='respawn');c.events=[];if(r)b.seek()}
 console.log('  ',s.name,c.finished,c.time.toFixed(2),'resets',c.resets,'ms/simsec',((performance.now()-ms)/T).toFixed(2),ev.slice(0,8).join(' '))}
}catch(e){console.log(t.name,'ERR',e.message)}}
