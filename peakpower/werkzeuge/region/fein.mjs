// Bergregion, Schritt 2: feines Gelände, Bäche, See, Brücken, Ziele, fahrbare Linien, Wald, Felsen, Licht
import {Berg,C,ss,mix,clamp,rand,key,key2} from '../../js/berg.js';import {Region,REGION,RW,RHX,RS} from '../../js/region.js';import fs from 'fs';
const F=JSON.parse(fs.readFileSync(new URL('../../assets/felsen.json',import.meta.url))),t0=Date.now(),log=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(1)+' s',...a);
const M=349,G0=new Float32Array(fs.readFileSync('/tmp/r/h.f32').buffer.slice(0)),BP=JSON.parse(fs.readFileSync('/tmp/r/bach.json'));
class Bau extends Region{constructor(){super({seed:1},F);}bau(){this.weg=1}
 los(){this.felsen=F;this.grund();const r=this.r=rand(4711);this.grob();this.linien(r);log('Bäche');this.orte0();this.hoehen();log('Höhen');this.erosion(5);log('Erosion');this.schneiden(r);log('Schnitt');this.orte1();this.untergrund();this.linieFahr();log('Fahrlinien');this.untergrund();this.hindernisse(r);log('Bäume',this.baeume.length,'Felsen',this.steine.length);this.licht();log('Licht')}
 g(x,z){const a=clamp((x+RHX)/6,1,M-3.001),b=clamp(z/6,1,M-3.001),i=a|0,j=b|0,u=a-i,v=b-j,w=t=>[(-t+2*t*t-t*t*t)/2,(2-5*t*t+3*t*t*t)/2,(t+4*t*t-3*t*t*t)/2,(-t*t+t*t*t)/2],p=w(u),q=w(v);let s=0;for(let n=0;n<4;n++)for(let m=0;m<4;m++)s+=G0[(j+n-1)*M+i+m-1]*p[m]*q[n];return s}
 grob(){}
 linien(r){this.baeche=BP.map((L,k)=>{L=L.slice().reverse();// bachab
   let P=L.map(q=>[q[0],q[1],q[3]]);if(!k)for(let i=1;i<=30;i++){const e=L[L.length-1];P.push([e[0]-i*2,e[1]-i*6,e[3]])}for(let n=0;n<9;n++)P=P.map((p,i)=>i&&i<P.length-1?[(P[i-1][0]+2*p[0]+P[i+1][0])/4,(P[i-1][1]+2*p[1]+P[i+1][1])/4,p[2]]:p);
   P=P.map((p,i)=>{const e=Math.min(1,i/8,(P.length-1-i)/8),q=P[Math.min(P.length-1,i+1)],o=P[Math.max(0,i-1)],dx=q[0]-o[0],dz=q[1]-o[1],l=Math.hypot(dx,dz)||1,a=7*this.N.n(i/7,k*9.3)*e;return[p[0]-dz/l*a,p[1]+dx/l*a,p[2]]});
   const Q=[];let s=0;for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);while(s<l){const t=s/l;Q.push([mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]);s+=1.5}s-=l}
   return{k,n:Q.length,Q,P:new Float32Array(Q.length*5)}});
  // Lage in Feldern, damit Abstände schon feststehen
  for(const b of this.baeche)b.Q.forEach((q,i)=>{b.P[i*5]=q[0];b.P[i*5+1]=q[1]});this.ordne();
  this.bd=new Float32Array(RW*RW).fill(1e9);this.bb=new Uint8Array(RW*RW);this.bi=new Float32Array(RW*RW);
  for(const b of this.baeche)for(let i=0;i<b.n;i++){const x=b.P[i*5],z=b.P[i*5+1];this.gebiet(x,z,60,(a,c,o)=>{const d=Math.hypot(a-x,c-z);if(d<this.bd[o]){this.bd[o]=d;this.bb[o]=b.k;this.bi[o]=i}})}
 }
 bachAbstand(x,z){const i=clamp(Math.round((x+RHX)/C),0,RW-1),j=clamp(Math.round(z/C),0,RW-1),o=j*RW+i;return[this.bd[o],this.bd[o]<1e8?this.baeche[this.bb[o]]:null,this.bi[o]]}
 bw(b,i){return this.wert(b,i,3)}wasser(b,i){return this.wert(b,i,2)}
 orte0(){this.gip=[['Heukuppe',444,480],['Rabenstein',-768,828],['Sonnwendkogel',685,1200],['Schartenkopf',-426,1710],['Firnspitz',420,1836]].map(([n,x,z])=>{let b=-1,p;for(let j=-60;j<=60;j+=3)for(let i=-60;i<=60;i+=3){const h=this.g(x+i,z+j);if(h>b){b=h;p=[x+i,z+j]}}return{n,x:p[0],z:p[1]}});this.start={x:-420,z:190,dir:.5};
  const u=this.baeche[0],R=56;let k=0,m=1e9;for(let i=130;i<u.n-200;i++){const x=u.P[i*5],z=u.P[i*5+1];if(z<350||z>1250)continue;const h=q=>this.g(u.P[q*5],u.P[q*5+1]);let s=0;for(let w=0;w<12;w++)s+=Math.max(0,this.g(x+Math.sin(w*.52)*R*1.25,z+Math.cos(w*.52)*R*1.25)-h(i));const e=h(i-45)-h(i+45)+s/12*.8;if(e<m){m=e;k=i}}log('See: Gefälle',m.toFixed(1),u.P[k*5]|0,u.P[k*5+1]|0);this.see={x:u.P[k*5],z:u.P[k*5+1],r:R,dir:0};this.plaetze=[...this.gip,this.start]}
 hoehen(){const N=this.N,H=this.H=new Float32Array(RW*RW);this.ruhe=new Float32Array(RW*RW);const gl0=REGION.schnee*470;
  for(let j=0;j<RW;j++)for(let i=0;i<RW;i++){const o=j*RW+i,x=i*C-RHX,z=j*C;let h=this.g(x,z);let f=ss(12,46,this.bd[o]);for(const p of this.plaetze)f*=ss(8,45,Math.hypot(x-p.x,z-p.z));f*=ss(4,40,this.imSee(x,z));const gl=ss(gl0,gl0+40,h);
   const st=ss(-.1,.22,N.fbm(x/120+3,z/105,2)),ph=N.n(x/90+40,z/140)*3.5;h+=f*st*mix(4.2,2.5,gl)*Math.sin(h/5.2+ph);h+=(N.grat(x/74,z/88,4)-.52)*mix(8.5,4,gl)*mix(.1,1,f);h+=N.fbm(x/26+9,z/26,3)*mix(2.8,1.6,gl)*mix(.15,1,f);H[o]=h;this.ruhe[o]=f}}
 schneiden(r){const{nx,nz,H,N}=this;this.bruecken=[];
  for(const b of this.baeche){const P=b.P,n=b.n;let w=1e9;
   for(let i=0;i<n;i++){const A=b.Q[i][2],x=P[i*5],z=P[i*5+1];let td=0;if(b.k===0){td=ss(4500,8000,A)*1}else if(b.k===1)td=ss(.35,.5,i/n)*(1-ss(.8,.9,i/n));b.Q[i][3]=td;P[i*5+3]=clamp(.95+Math.sqrt(A)/52,1.25,4.6)*(1+.3*N.n(i/16,b.k*7+2))}
   // Furten: seichte, breite Stellen im tiefen Hauptbach
   if(b.k===0)for(const f of[.63,.9])for(let i=0;i<n;i++){const d=Math.abs(i-f*n)*1.5,e=1-ss(16,34,d);b.Q[i][3]*=1-e;P[i*5+3]*=1+.35*e}
   for(let i=0;i<n;i++){const td=b.Q[i][3],h=this.bilin(clamp(P[i*5],-RHX+3,RHX-3),Math.max(3,P[i*5+1]));w=Math.min(w-.008,h-mix(.5,1.6,td));P[i*5+2]=w;P[i*5+4]=mix(.34,2.3,td)}
   for(let p=0;p<14;p++)for(let i=1;i<n-1;i++)P[i*5+2]=(P[i*5-3]+2*P[i*5+2]+P[i*5+7])/4}
  // Mündungen an den Zielbach angleichen, See als ebene Fläche
  const u=this.baeche[0],sp=(b)=>{for(let i=1;i<b.n;i++)b.P[i*5+2]=Math.min(b.P[i*5+2],b.P[i*5-3]-.002)};
  {let y=null,y0=null;for(let i=0;i<u.n;i++)if(this.imSee(u.P[i*5],u.P[i*5+1])<0){y=u.P[i*5+2];y0??=y}this.see.y=y+(y0-y)*.3;log('Seespiegel',y,y0)}
  const s=this.see;const klemm=b=>{let drin=0;for(let i=0;i<b.n;i++){if(this.imSee(b.P[i*5],b.P[i*5+1])<2){b.P[i*5+2]=s.y;b.Q[i][4]=1;drin=1}else if(drin)b.P[i*5+2]=Math.min(b.P[i*5+2],s.y);else b.P[i*5+2]=Math.max(b.P[i*5+2],s.y+.02)}};
  const inSee=b=>{for(let i=0;i<b.n;i++)if(this.imSee(b.P[i*5],b.P[i*5+1])<0)return 1;return 0};klemm(u);sp(u);const sanft=b=>{for(let i=b.n-2;i>=0;i--)b.P[i*5+2]=Math.min(b.P[i*5+2],b.P[i*5+7]+.42)};sanft(u);{let d=0;for(let i=1;i<u.n;i++){if(u.Q[i][4]){d=1;continue}if(d&&!u.Q[i][4])u.P[i*5+2]=Math.max(u.P[i*5+2],u.P[i*5-3]-.3)}}
  for(const b of this.baeche.slice(1)){const e=b.n-1;if(inSee(b))klemm(b);else{let q=null,m=1e9;for(const c of this.baeche)if(c.k<b.k)for(let i=0;i<c.n;i++){const d=Math.hypot(c.P[i*5]-b.P[e*5],c.P[i*5+1]-b.P[e*5+1]);if(d<m){m=d;q=c.P[i*5+2]}}const y=b.P[e*5+2];for(let i=0;i<b.n;i++){b.P[i*5+2]=Math.max(b.P[i*5+2],q);if(e-i<30)b.P[i*5+2]=mix(q,b.P[i*5+2],(e-i)/30)}}
   sp(b);sanft(b)}
  // Stufen, damit Wasser sichtbar fällt; im See bleibt es eben
  for(const b of this.baeche){const Y=[];for(let i=0;i<b.n;i++){const y=b.P[i*5+2],q=y/.55,f=Math.floor(q);Y.push(b.Q[i][4]?y:.55*(f+ss(.62,1,q-f)))}for(let i=0;i<b.n;i++)b.P[i*5+2]=Y[i];for(let i=1;i<b.n;i++)b.P[i*5+2]=Math.min(b.P[i*5+2],b.P[i*5-3])}
  this.uferH=new Float32Array(RW*RW).fill(1e9);
  for(const b of this.baeche)for(let i=0;i<b.n;i++){const x=b.P[i*5],z=b.P[i*5+1];if(Math.abs(x)>RHX+60||z<-60)continue}
  for(let o=0;o<RW*RW;o++){if(this.bd[o]>48)continue;const b=this.baeche[this.bb[o]],i=this.bi[o],x=(o%RW)*C-RHX,z=((o/RW)|0)*C;const q=this.bach(x,z,this.bd[o]<9?1:7);const a=q?Math.abs(q.d):this.bd[o],B=q?q.b:b,I=q?q.i:i,w=this.wert(B,I,3),wl=this.wert(B,I,2),ti=this.wert(B,I,4),td=clamp((ti-.34)/1.96,0,1),t=a-w,bw=mix(5,2.4,td);
   if(t<0)H[o]=wl-ti*(1-(a/w)**(2+2*td))*(1+.35*N.n(x/4,z/4))-.02;else{const ufer=wl+mix(.42,1.65,td)*ss(0,bw,t)+t*.05+.25*N.n(x/7,z/7)*ss(1,5,t);H[o]=mix(ufer,H[o],ss(bw+1,bw+26,t))}}
  // See: flaches Ufer, dann bis 4 m tief
  this.gebiet(s.x,s.z,s.r*1.7,(x,z,o)=>{const e=this.imSee(x,z);if(e>45)return;if(e<0)H[o]=s.y-.05-Math.min(4,.09*-e+.0045*e*e)+.12*N.n(x/6,z/6)*ss(0,-6,e)*-1;else if(this.bd[o]>this.wert(this.baeche[this.bb[o]],this.bi[o],3)+1||1){const nahB=this.bach(x,z);if(nahB&&Math.abs(nahB.d)<this.wert(nahB.b,nahB.i,3)+2)return;H[o]=mix(s.y+.05+e*.09+.15*N.n(x/8,z/8),H[o],ss(6,44,e))}});
  // Brücken an tiefen Stellen des Hauptbachs und der Nordschlucht
  const setz=(b,f)=>{let k=Math.round(f*b.n),best=null,m=1e9;for(let i=k-60;i<k+60;i++){if(i<5||i>b.n-6||b.Q[i][3]<.95||b.Q[i][4])continue;const x=b.P[i*5],z=b.P[i*5+1];if(this.imSee(x,z)<25)continue;let kr=0,dx=b.P[i*5+20]-b.P[i*5-20],dz=b.P[i*5+21]-b.P[i*5-19];const l=Math.hypot(dx,dz);dx/=l;dz/=l;for(const e of[16,28])kr+=Math.abs(this.bilin(x-dz*e,z+dx*e)-this.bilin(x+dz*e,z-dx*e))+Math.abs(this.bilin(x-dz*e,z+dx*e)-b.P[i*5+2]-2)+Math.abs(this.bilin(x+dz*e,z-dx*e)-b.P[i*5+2]-2);kr+=Math.abs(i-k)*.03;if(kr<m){m=kr;best={x,z,tx:dx,tz:dz,hw:2.5,w:b.P[i*5+3],hl:b.P[i*5+3]+3.6,y:b.P[i*5+2]+1.85}}}
   if(best&&!this.bruecken.some(q=>Math.hypot(q.x-best.x,q.z-best.z)<120)){this.bruecken.push(best)}};
  for(const f of[.35,.5,.72,.82,.96])setz(this.baeche[0],f);setz(this.baeche[1],.65);
  for(const q of this.bruecken)this.gebiet(q.x,q.z,40,(x,z,o)=>{const dx=x-q.x,dz=z-q.z,a=Math.abs(dx*q.tx+dz*q.tz),b=Math.abs(-dx*q.tz+dz*q.tx);if(b<q.w+.9)return;const k=(1-ss(4,11,a))*(1-ss(q.hl+5,q.hl+24,b));H[o]=mix(H[o],q.y,k)});
  // Gletscherspalten auf der Firnspitz
  this.spalten=[];const g=this.gip[4];for(let k=0,v=0;k<9&&v<400;v++){const w=r()*6.28,d=70+r()*170,x=g.x+Math.sin(w)*d,z=g.z+Math.cos(w)*d,h=this.bilin(x,z);if(h<345||this.spalten.some(s=>Math.hypot(s.x-x,s.z-z)<62))continue;const e=4,gx=this.bilin(x+e,z)-this.bilin(x-e,z),gz=this.bilin(x,z+e)-this.bilin(x,z-e),a=Math.atan2(gx,-gz)+(r()-.5)*.5,l=16+r()*20;if(!Number.isFinite(a))continue;this.spalten.push({x,z,l,c:Math.cos(a+0),s:Math.sin(a+0),b:1.8+r()*.8});k++}
  this.spalt=new Float32Array(RW*RW);for(const q of this.spalten)this.gebiet(q.x,q.z,q.l+6,(x,z,o)=>{const dx=x-q.x,dz=z-q.z,a=dx*q.c+dz*q.s,b=-dx*q.s+dz*q.c+2.5*N.n(a/9,q.z),e=1-(a/q.l)**2;if(e<=0)return;const hw=q.b*Math.sqrt(e)+.5,t=Math.abs(b)/hw;if(t>1.7)return;this.spalt[o]=1-ss(.9,1.7,t);H[o]-=6.5*e**.5*(1-ss(.45,1.15,t))});
 }
 eben(x,z,R,m=.04){const h=this.bilin(x,z);this.gebiet(x,z,R*2.4,(a,b,o)=>{if(this.bd[o]<9)return;const d=Math.hypot(a-x,b-z);this.H[o]=mix(h+m*this.N.n(a/5,b/5),this.H[o],ss(R,R*2.4,d))});return h}
 orte1(){const H=(x,z)=>this.bilin(x,z);let mx=0;for(const g of this.gip){let b=-1,p;for(let j=-36;j<=36;j+=3)for(let i=-36;i<=36;i+=3){const h=H(g.x+i,g.z+j);if(h>b){b=h;p=[g.x+i,g.z+j]}}[g.x,g.z]=p;g.y=this.eben(...p,7);mx=Math.max(mx,g.y)}this.rise=mx;this.gipfel=this.gip[4];
  const flach=(x,z,R,kuppe)=>{let b=1e9,p;for(let j=-R;j<=R;j+=4)for(let i=-R;i<=R;i+=4){if(i*i+j*j>R*R)continue;const a=x+i,c=z+j,h=H(a,c);if(this.bachAbstand(a,c)[0]<22||this.imSee(a,c)<14||this.bruecken.some(q=>Math.hypot(q.x-a,q.z-c)<40))continue;const e=9;let k=(Math.abs(H(a+e,c)-H(a-e,c))+Math.abs(H(a,c+e)-H(a,c-e)))/(4*e)*3;if(kuppe){let s=0;for(let w=0;w<8;w++)s+=H(a+Math.sin(w*.785)*70,c+Math.cos(w*.785)*70);k-=(h-s/8)*.12}k+=Math.hypot(i,j)*.004;if(k<b){b=k;p=[a,c]}}if(!p)throw Error('kein Platz '+x+' '+z);return p};
  const st=flach(-420,190,70);this.start={x:st[0],z:st[1],dir:.5};this.start.y=this.eben(...st,16);
  this.aus=[['Talblick',-120,360],['Seeblick',this.see.x+190,this.see.z+60],['Adlernest',-900,1230],['Kanzel',790,900],['Gletscherschau',110,1660],['Silberrast',-150,1480],['Fernsicht',820,1620]].map(([n,x,z])=>{const p=flach(x,z,85,1);return{n,x:p[0],z:p[1],y:this.eben(...p,5)}});
  this.fund=[['bock',-800,1420],['firn',560,1560],['sonne',760,560]].map(([a,x,z])=>{const p=flach(x,z,70);return{a,x:p[0],z:p[1],y:this.eben(...p,6)}});
  this.lader=[['Basislager',st[0]+26,st[1]+14],['Seehütte',this.see.x+95,this.see.z+20],['Rabenalm',-560,640],['Kogelalm',560,850],['Hochkar',-640,1540],['Gletschertor',250,1560]].map(([n,x,z],i)=>{const p=i?flach(x,z,80):[x,z];return{n,x:p[0],z:p[1],y:this.eben(...p,7)}});
  this.plaetze=[...this.gip,this.start,...this.aus,...this.fund,...this.lader]}
 linieFahr(){this.baeume=[];this.steine=[];this.bk=new Map();this.sk=new Map();this.spurN=new Set();this.linienL=[];const S=this.start;const ziele=[...this.lader,...this.gip,...this.fund,...this.aus];
  for(const q of ziele){const ra=this.raster();let von=S,m=Math.hypot(q.x-S.x,q.z-S.z);const W=this.suche(S.x,S.z,true,q.x,q.z,ra);if(!W){log('KEIN WEG',q.n||q.a);continue}this.glatt(W);this.linienL.push(W)}}
 glatt(W){const n=W.length,h=W.map(p=>this.hoehe(p[0],p[1])),l=W.map((p,i)=>i?Math.hypot(p[0]-W[i-1][0],p[1]-W[i-1][1]):0),H=this.H;
  const fest=W.map((p,i)=>{const t=this.tiefe(p[0],p[1]),b=this.brueckeBei(p[0],p[1],4);if(b)h[i]=b.q.y;return!!(b||(t&&t.d>-.4))}),lim=W.map(p=>Math.min(.42,this.boden(p[0],p[1]).grip*.78-.13));fest[0]=fest[n-1]=true;
  for(let k=0;k<500;k++){let m=0;for(let i=1;i<n;i++){const g=Math.max(.28,Math.min(lim[i],lim[i-1]))*l[i],d=h[i]-h[i-1],e=Math.abs(d)-g;if(e<=.01)continue;m=Math.max(m,e);const q=e*Math.sign(d);if(fest[i]&&fest[i-1])continue;if(fest[i])h[i-1]+=q;else if(fest[i-1])h[i]-=q;else{h[i-1]+=q/2;h[i]-=q/2}}if(m<.03)break}
  const G=new Map(),S=new Map(),E=new Map();for(let i=1;i<n;i++)for(let k=0;k<2;k++){const t=k/2,x=mix(W[i-1][0],W[i][0],t),z=mix(W[i-1][1],W[i][1],t),y=mix(h[i-1],h[i],t);if(this.brueckeBei(x,z,3))continue;this.gebiet(x,z,13,(a,b,o)=>{const d=Math.hypot(a-x,b-z),w=Math.exp(-d*d/7)+1e-6;G.set(o,(G.get(o)||0)+w);S.set(o,(S.get(o)||0)+w*y);E.set(o,Math.max(E.get(o)||0,1-ss(3,13,d)))})}
  for(const[o,g]of G){const x=(o%RW)*C-RHX,z=((o/RW)|0)*C,t=this.tiefe(x,z);if(t&&t.d>-.3)continue;if(this.brueckeBei(x,z,2))continue;H[o]=mix(H[o],S.get(o)/g+.2*this.N.n(x/5,z/5),E.get(o))}
  for(const[x,z]of W)for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if(Math.hypot(i,j)<2.6)this.spurN.add(key2(x+i*1.5,z+j*1.5))}
 untergrund(){const{nx,nz,H,N}=this,d=REGION,W=this.W=new Uint8Array(nx*nz*8),T=this.tan=new Float32Array(nx*nz),w=new Float32Array(8),R=this.rise;
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const o=j*nx+i,x=i*C-RHX,z=j*C,i0=Math.max(0,i-1),i1=Math.min(nx-1,i+1),j0=Math.max(0,j-1),j1=Math.min(nz-1,j+1),tan=T[o]=Math.hypot((H[j*nx+i1]-H[j*nx+i0])/((i1-i0)*C),(H[j1*nx+i]-H[j0*nx+i])/((j1-j0)*C));
   const t=H[o]/R+N.fbm(x/70+5,z/70,3)*.11,fein=N.fbm(x/9,z/9,3),[wa,wb]=d.wald;let schnee=ss(d.schnee-.02,d.schnee+.05,t)*(1-ss(.85,1.25,tan+fein*.3));const alt=ss(.3,.42,N.fbm(x/30+70,z/22,3))*ss(d.schnee-.24,d.schnee-.03,t)*(1-ss(.6,.9,tan));schnee=Math.max(schnee,alt);
   const eis=schnee*Math.max(ss(.12,.2,N.fbm(x/46+31,z/62,3)+fein*.05)*ss(d.schnee+.05,d.schnee+.1,t),this.spalt[o]),fels=ss(.72,1.02,tan+fein*.35)*(1-schnee*.75),wald=ss(wa-.02,wa+.05,t)*(1-ss(wb-.05,wb+.03,t))*ss(-.1,.12,N.fbm(x/110+11,z/110,3)+N.fbm(x/40,z/40,2)*.3),ger=Math.max(ss(wb,wb+.13,t+fein*.1),.85*ss(.14,.26,N.fbm(x/34+90,z/40,3))*ss(.12,.4,t)),schr=ss(.5,.68,tan+fein*.25)*(1-ger*.7);
   const b=this.bd[o]<20?this.baeche[this.bb[o]]:null,bw=b?this.wert(b,this.bi[o],3):0,td=b?clamp((this.wert(b,this.bi[o],4)-.34)/1.96,0,1):0;let ks=b?1-ss(bw+.6,bw+mix(4,2.6,td),this.bd[o]+fein*2):0;ks=Math.max(ks,1-ss(1,8,this.imSee(x,z)+fein*4));let pl=0;for(const p of this.plaetze){const e=Math.hypot(x-p.x,z-p.z);if(e<14&&(p.a||this.lader.includes(p)||p===this.start))pl=Math.max(pl,1-ss(4,9,e+fein*3))}ks=Math.max(ks,pl*.8);
   let rest=1;const nimm=(k,v)=>{w[k]=rest*v;rest-=w[k]};nimm(6,ks*(1-schnee*.6));nimm(5,eis);nimm(4,schnee);nimm(3,fels);nimm(7,schr);nimm(2,ger);nimm(1,wald);w[0]=rest;for(let k=0;k<8;k++)W[o*8+k]=Math.round(w[k]*255)}}
 frei(x,z,m=0){const[bd,b,i]=this.bachAbstand(x,z);if(b&&bd<this.wert(b,i,3)+1.5+m)return false;if(this.imSee(x,z)<2+m)return false;for(const q of this.bruecken)if(Math.hypot(x-q.x,z-q.z)<q.hl+11)return false;for(const p of this.plaetze)if(Math.hypot(x-p.x,z-p.z)<(p===this.start?17:10)+m)return false;return true}
 hindernisse(r){const{N,W,nx}=this,R=this.rise,d=REGION,[wa,wb]=d.wald,B=RHX;this.baeume=[];this.steine=[];this.bk=new Map();this.sk=new Map();
  const nah=(x,z,R)=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const t of this.bk.get(key(x+i*8,z+j*8))||[])if(Math.hypot(t.x-x,t.z-z)<R)return true;return false},wo=(x,z)=>clamp(Math.round(z/C),0,nx-1)*nx+clamp(Math.round((x+B)/C),0,nx-1);
  for(let i=0;i<260000&&this.baeume.length<15500;i++){const x=(r()-.5)*2*(B-3),z=3+r()*(RS-6),o=wo(x,z),t=this.H[o]/R+N.fbm(x/70+5,z/70,3)*.11,wald=W[o*8+1]/255;if(this.spurN.has(key2(x,z))||this.tan[o]>.95||r()>.012+wald*1.1+(W[o*8]/255)*.022||W[o*8+2]>200||t>wb+.1||!this.frei(x,z,1))continue;
   const rn=1-ss(wb-.14,wb+.08,t),s=mix(.3,1,rn)*(.62+r()*.62);if(nah(x,z,2.6+s*2.2))continue;const q={x,z,y:this.hoehe(x,z)-.15,s,art:wald>.5?Math.floor(r()*2.5):Math.floor(r()*1.9),a:r()*6.283,r:.04+.15*s,h:14*s,f:r()};this.baeume.push(q);const k=key(x,z);this.bk.has(k)?this.bk.get(k).push(q):this.bk.set(k,[q])}
  const idx=n=>F.map((f,i)=>f.tex===n?i:-1).filter(i=>i>=0),art={moos:idx('moos'),grau:idx('grau'),block:idx('block'),stamm:idx('stamm'),stumpf:idx('stumpf')};
  const setz=(x,z,tex,s)=>{const l=art[tex],k=l[Math.floor(r()*l.length)],f=F[k],a=r()*6.283,Q=Math.max(f.hx,f.hz)*s;if(nah(x,z,Q+.7)||(f.H*s>.42&&this.anSpur(x,z,Q)))return;for(const q of this.sk.get(key(x,z))||[])if(Math.hypot(q.x-x,q.z-z)<(q.R+Q)*.8)return;let y=1e9;for(let q=0;q<6;q++)y=Math.min(y,this.hoehe(x+Math.cos(q)*Q*.7,z+Math.sin(q)*Q*.7));y=Math.max(y,this.hoehe(x,z)-f.H*s*.45)-f.H*s*(tex==='stamm'||tex==='stumpf'?.08:.14);this.stein({x,z,y,s,k,a})};
  for(let i=0;i<90000&&this.steine.length<12500;i++){const x=(r()-.5)*2*(B-5),z=5+r()*(RS-10),o=wo(x,z)*8,w=W[o+1]/255,g=W[o+2]/255,f=W[o+3]/255,sn=(W[o+4]+W[o+5])/255;if(r()>.03+w*.12+g*.5+f*.35-sn*.02||!this.frei(x,z,1))continue;const q=r(),big=q>.965?1.7+r()*1.5:q>.8?.8+r()*.8:.2+r()*.5;if(w>.5&&r()<.16)setz(x,z,r()<.5?'stamm':'stumpf',.8+r()*.5);else setz(x,z,big>1.5&&r()<.4?'block':w>.4||(this.H[o/8]/R<wb&&r()<.6)?'moos':'grau',big)}
  for(const b of this.baeche)for(let i=0;i<b.n*.55;i++){const k=Math.floor(r()*(b.n-3))+1,w=b.P[k*5+3],off=(r()-.5)*2*(w+2.5),dx=b.P[k*5+5]-b.P[k*5-5],dz=b.P[k*5+6]-b.P[k*5-4],l=Math.hypot(dx,dz)||1,x=b.P[k*5]-dz/l*off,z=b.P[k*5+1]+dx/l*off;if(Math.abs(x)>B-5||z<5||b.Q[k][4]||this.bruecken.some(q=>Math.hypot(x-q.x,z-q.z)<q.hl+3))continue;setz(x,z,r()<.5?'grau':'moos',b.Q[k][3]>.6&&Math.abs(off)<w?.8+r()*1.2:.2+r()**2*.6)}
  for(let i=0;i<120;i++){const a=r()*6.28,x=this.see.x+Math.sin(a)*this.see.r*1.3,z=this.see.z+Math.cos(a)*this.see.r*1.3;for(let t=0;t<1;t+=.02){const p=mix(x,this.see.x,t),q=mix(z,this.see.z,t);if(this.imSee(p,q)<r()*4){setz(p,q,r()<.5?'grau':'moos',.25+r()**2*1.1);break}}}}
}
const b=new Bau();b.los();
// ---- Prüfen: ist jedes Ziel vom Start aus und zurück erreichbar? ----
import {Navi} from '../../js/navi.js';const n=new Navi(b);let err=0,ges=0,frei=0;const fs0=n.feld(b.start.x,b.start.z);for(const q of[...b.gip,...b.aus,...b.fund,...b.lader]){const f=n.feld(q.x,q.z),w=n.route({...f,x:q.x,z:q.z},b.start.x,b.start.z),z=fs0.K[n.zelle(q.x,q.z)]<1e8;let ab=0;for(let i=0;i<f.K.length;i++)ab+=f.K[i]<1e8;console.log((q.n||q.a).padEnd(15),'Höhe',q.y.toFixed(0),'Route',w?w[0][3].toFixed(0)+' m':'FEHLT','zurück',z,'erreichbar von',(ab/f.K.length*100).toFixed(0)+' %')}
log('fertig');
{const w=fs.openSync('/tmp/r/f.f32','w');fs.writeSync(w,Buffer.from(b.H.buffer));fs.closeSync(w)}
import {packe} from './pack.mjs';packe(b);log('gepackt');
