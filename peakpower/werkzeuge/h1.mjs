import {start} from './spiel.mjs';
for (const [n,w,h,berg,touch] of [['quer',844,390,'region',1],['querzeit',740,360,'',1],['pc',1440,810,'region',0],['pczeit',1366,768,'',0],['hoch',390,844,'region',1]]) {
 const x=await start(w,h,{...(berg?{berg}:{}),stufe:0}),p=x.p;p.on('pageerror',e=>console.log(n,'FEHLER',e.message));
 if(touch)await p.evaluate(()=>document.body.classList.add('touch'));
 const S=k=>p.screenshot({path:`/tmp/w/h_${n}_${k}.jpg`,type:'jpeg',quality:84});
 await S('start');await p.click('#mMehr',{noWaitAfter:true});await p.waitForTimeout(200);await S('startauf');
 await p.click('#start',{noWaitAfter:true});await p.evaluate(()=>{pp.T.gas=.5;vor(3);schritt(1);pp.T.gas=0});await p.waitForTimeout(400);await S('fahrt');
 console.log(n,JSON.stringify(await p.evaluate(()=>{const r=i=>{const b=document.getElementById(i).getBoundingClientRect();return [b.left,b.top,b.right,b.bottom].map(Math.round)};return {navi:r('navi'),meld:r('meldung'),menue:r('bMenue'),oben:r('oben')}})));
 await p.click('#bMenue',{noWaitAfter:true});await p.waitForTimeout(300);await S('menue');
 const T=()=>p.evaluate(()=>[...document.querySelectorAll('#pause button')].filter(b=>b.offsetParent).map(b=>b.textContent).join('|')+' '+pp.modus);
 console.log(n,await T());for(const b of ['pKam','pNavi','pTon','pHilfe'])await p.click('#'+b,{noWaitAfter:true});await p.waitForTimeout(200);console.log(n,await T());await S('hilfe');
 await p.click('#pDrohne',{noWaitAfter:true});console.log(n,'Drohne',await p.evaluate(()=>{schritt(1);return pp.modus}));await p.click('#bMenue',{noWaitAfter:true});console.log(n,await T());
 await p.click('#pReset',{noWaitAfter:true});console.log(n,'Reset',await p.evaluate(()=>pp.modus+pp.auto.ev.length));
 await p.click('#bMenue',{noWaitAfter:true});await p.keyboard.press('Escape');await p.click('#bMenue',{noWaitAfter:true});await p.click('#pEnde',{noWaitAfter:true});console.log(n,'Ende',await p.evaluate(()=>pp.modus));console.log(n,'Esc',await p.evaluate(()=>pp.modus));await x.close();
}
process.exit()
