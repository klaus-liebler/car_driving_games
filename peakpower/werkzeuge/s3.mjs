// Handy, Kindermodus, Anzeigeknöpfe, Ansichten
import {start} from './spiel.mjs';const x=await start(390,844,{kind:true,auto:'bock'}),p=x.p;const S=n=>p.screenshot({path:`/tmp/w/${n}.jpg`,type:'jpeg',quality:85});await S('h0');console.log('Querscrollen',await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
await p.evaluate(()=>document.body.classList.add('touch'));await p.locator('#start').scrollIntoViewIfNeeded();await p.click('#start',{noWaitAfter:true});await p.evaluate(()=>{vor(25);schritt(2)});await S('h1');console.log('Kind',await p.evaluate(()=>[pp.auto.hm|0,pp.auto.zeit|0,pp.lotse.ab,pp.auto.ruecks]));
await p.evaluate(()=>{pp.T.li=1;vor(12);pp.T.li=0;vor(75);schritt(1)});console.log('Kind nach Lenken',await p.evaluate(()=>[pp.auto.hm|0,pp.auto.zeit|0,pp.modus,pp.auto.ruecks]));
await p.setViewportSize({width:1280,height:720});if(await p.isVisible('#eMenue')){}else{await p.click('#bKam');await p.click('#bKam');await p.evaluate(()=>schritt(3));await S('h2');await p.click('#bPause');await p.evaluate(()=>schritt(2));await S('h3');await p.click('#pEnde');await p.waitForTimeout(1500);await S('h4');console.log(await p.innerText('#ende'))}
await x.close();
