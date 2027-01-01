# Lackbild: obere Hälfte Wand (Weg am Umriss, Höhe), untere Hälfte Draufsicht
import numpy as np; from PIL import Image,ImageDraw,ImageFilter; import sys; sys.path.insert(0,'.')
from form import UM; from formen import bahn
UL=bahn([(x,0,z) for x,z in UM],900)[:,[0,2]]; US=np.r_[0,np.cumsum(np.linalg.norm(np.diff(UL,axis=0),axis=1))]; SL=US[-1]; iv=np.argmax(UL[:,1]<1.9); ih=np.argmax(UL[:,1]<-2.0)
s=lambda z:float(np.interp(-z,-UL[:,1],US)); X=lambda z:s(z)*4000/SL; XS=lambda q:q*4000/SL; Y=lambda y:(.95-y)*1000
W,H=4096,2048; Q=2; im=Image.new('RGB',(W*Q,H*Q),(172,175,180)); d=ImageDraw.Draw(im); SCH=Image.new('L',(W*Q,H*Q),0); ds=ImageDraw.Draw(SCH)
ROT=(176,20,26); HELL=(226,227,229)
w=lambda P:[(X(z)*Q,Y(y)*Q) for z,y in P]; o=lambda P:[((z+2.5)*820*Q,(1040+x*1000)*Q) for x,z in P]
def schwarz(P): ds.polygon(P,fill=255)
def farbe(c,P): d.polygon(P,fill=c); ds.polygon(P,fill=0)
# Seite: dunkler Keil von der Tür zum Heck, rote Kanten, Schraffur
schwarz(w([(.30,.06),(-.02,.27),(-.60,.27),(-.86,.50),(-1.10,.87),(-2.2,.87),(-2.2,.34),(-1.9,.28),(-1.9,0),(.30,0)]))
schwarz([(XS(q)*Q,Y(y)*Q) for q,y in[(s(-2.19),.88),(SL+.1,.88),(SL+.1,.47),(SL-.42,.47),(SL-.78,.37),(s(-2.19),.34)]])
farbe(ROT,w([(.37,.06),(.045,.275),(.0,.275),(.32,.06)])); farbe(HELL,w([(.405,.06),(.07,.29),(.045,.29),(.38,.06)]))
farbe(ROT,w([(-.45,.06),(-.72,.20),(-.98,.53),(-.98,.44),(-.80,.17),(-.62,.06)])); farbe(ROT,w([(-.34,.06),(-.66,.225),(-.98,.60),(-.98,.57),(-.67,.205),(-.39,.06)]))
farbe(HELL,w([(-.57,.285),(-.845,.515),(-1.085,.88),(-1.10,.88),(-.86,.505),(-.60,.285)]))
for i in range(11): z=.02-.048*i; schwarz(w([(z,.30),(z-.016,.30),(z-.050,.355),(z-.034,.355)]))
farbe(ROT,w([(-1.50,.87),(-1.66,.87),(-2.05,.70),(-2.25,.665),(-2.25,.685),(-2.0,.745)]))
for i in range(5): z=-1.48+.05*i; farbe(ROT,w([(z,.9),(z-.022,.9),(z-.14,.72),(z-.118,.72)]))
# Bug: rote Ecke unten, dunkle Ecke an der Leuchte
farbe(ROT,[(XS(q)*Q,Y(y)*Q) for q,y in[(.78,.03),(s(1.80),.03),(s(1.80),.215),(1.02,.155)]]); farbe(HELL,[(XS(q)*Q,Y(y)*Q) for q,y in[(.735,.03),(.765,.03),(1.01,.165),(s(1.80),.226),(s(1.80),.237),(1.0,.178)]])
# Heck: rote Linie unter dem Leuchtenband
farbe(ROT,[(XS(q)*Q,Y(y)*Q) for q,y in[(SL-.9,.575),(SL,.56),(SL,.572),(SL-.9,.588)]])
# Oben: Haube mit breitem Kohlefaserfeld, rote Kante; Dachkante dunkel
schwarz(o([(-.1,2.6),(.36,2.6),(.40,2.16),(.47,1.75),(.60,1.02),(.60,.80),(-.1,.80)])); farbe(ROT,o([(.415,2.16),(.50,1.72),(.615,1.16),(.655,1.16),(.55,1.72),(.44,2.16)])); farbe(HELL,o([(.452,2.16),(.565,1.72),(.668,1.18),(.677,1.18),(.58,1.72),(.463,2.16)]))
farbe(ROT,o([(.70,1.92),(1,1.92),(1,1.80),(.70,1.78)])); farbe(HELL,o([(.70,1.755),(1,1.775),(1,1.762),(.70,1.742)]))
schwarz(o([(-.1,.30),(1,.30),(1,-3),(-.1,-3)]))
K=np.asarray(im.resize((W,H),Image.LANCZOS)).astype(float); m=np.asarray(SCH.resize((W,H),Image.LANCZOS)).astype(float)[...,None]/255
yy,xx=np.mgrid[:H,:W]; z=8; a=(xx//z+yy//z)%4; koeper=np.where(a<2,1.0,.84)*(1+.10*np.sin((np.where(a<2,xx,yy)%z)/z*np.pi)); C=np.stack([25*koeper,26*koeper,28*koeper],2)
K=K*(1-m)+C*m; r=np.random.default_rng(5)
B=Image.fromarray(np.clip(K,0,255).astype('uint8')); t=ImageDraw.Draw(B,'RGBA')
# Steinschlag unten und an der Haubenkante, feine Kratzer
for _ in range(5200):
    q=r.random()*SL; y=.02+.55*r.random()**2.6; g=1+2.2*r.random()**3; t.ellipse([XS(q)-g,Y(y)-g,XS(q)+g,Y(y)+g],fill=(*[int(v) for v in((96,88,78) if r.random()<.6 else (210,210,210))],int(40+90*r.random())))
for _ in range(900): x_=.55*r.random();z_=2.3-.5*r.random()**2;g=1+1.6*r.random()**3; a,b=(z_+2.5)*820,1040+x_*1000; t.ellipse([a-g,b-g,a+g,b+g],fill=(150,148,145,int(40+80*r.random())))
B.save('/tmp/w/bl/lack.png'); m8=Image.fromarray((m[...,0]*255).astype('uint8'))
B.save('/tmp/w/bl/sperber.webp',quality=86,method=5); B.resize((2048,1024),Image.LANCZOS).save('/tmp/w/bl/sperber_klein.webp',quality=82,method=5)
