# Kapriole: großer Viertürer von 1978 nach Maß und Fotos, als Elektro-Umbau.
# Spielachsen: x links, y oben (0 = Boden), z vorn (0 = Mitte zwischen den Achsen). Aufruf: python bau.py  ->  netz.pkl
import bpy, numpy as np, pickle, os, sys
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from schnitt import Netz, sdf, rund
ZV,ZH,R=1.473,-1.473,.345
TEILE=[]   # (Werkstoff, Punkte, Dreiecke, Winkel für harte Kanten, Gruppe)
def dazu(m,P,T,hart=35,gr='body'):
    P=np.asarray(P,float);T=np.asarray(T,int)
    if len(T): TEILE.append((m,P,T,hart,gr))
def kurve(P,x):
    P=np.array(sorted(P),float); X,Y=P[:,0],P[:,1]; h=np.diff(X); d=np.diff(Y)/h; m=np.zeros_like(Y); a,b=d[:-1],d[1:]; w1=2*h[1:]+h[:-1]; w2=h[1:]+2*h[:-1]; ok=a*b>0
    m[1:-1]=np.where(ok,(w1+w2)/(w1/np.where(ok,a,1)+w2/np.where(ok,b,1)),0); m[0],m[-1]=d[0],d[-1]
    x=np.asarray(x,float); i=np.clip(np.searchsorted(X,x,side='right')-1,0,len(X)-2); H=h[i]; t=np.clip((x-X[i])/H,0,1)
    return (1+2*t)*(1-t)**2*Y[i]+t*(1-t)**2*H*m[i]+t*t*(3-2*t)*Y[i+1]+t*t*(t-1)*H*m[i+1]
def gitter(G,zu=False):
    "Punktgitter -> Punkte, Dreiecke"
    G=np.asarray(G,float); n,m=G.shape[:2]; i,j=np.meshgrid(np.arange(n-1),np.arange(m-(0 if zu else 1)),indexing='ij'); a=i*m+j; b=i*m+(j+1)%m; c=a+m; d=b+m
    return G.reshape(-1,3),np.concatenate([np.stack([a,b,d],-1).reshape(-1,3),np.stack([a,d,c],-1).reshape(-1,3)])
def fn(P,T): return np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
def aussen(P,T,c=lambda q:np.stack([q[:,0]*0,q[:,1]*0+.62,np.clip(q[:,2],-1.9,1.7)],1)):
    "Dreiecke so drehen, dass sie vom Wageninneren weg zeigen"
    q=P[T].mean(1); s=(fn(P,T)*(q-c(q))).sum(1)<0; T=T.copy(); T[s]=T[s][:,::-1]; return T
def voll(P,T):
    "geschlossener Körper: Umlaufsinn nach Rauminhalt"
    return T if np.einsum('ij,ij->i',P[T[:,0]],np.cross(P[T[:,1]],P[T[:,2]])).sum()>0 else T[:,::-1]
bug=lambda x:.05*(1-(np.clip(np.abs(x),0,.95)/.95)**2.)     # Pfeilung vorn
def biege(P):
    P=P.copy(); f=np.clip((P[:,2]-1.9)/.45,0,1); h=np.clip((-P[:,2]-2.2)/.45,0,1); P[:,2]+=f*f*(3-2*f)*bug(P[:,0])-h*h*(3-2*h)*.6*bug(P[:,0]); return P
# ---------- Unterbau: Querschnitte längs z ----------
wz=[(-2.67,.862),(-2.655,.885),(-2.61,.903),(-2.4,.922),(-1.9,.95),(-1.47,.963),(-.5,.958),(.5,.955),(1.47,.955),(2.0,.938),(2.30,.915),(2.345,.90),(2.36,.88)]
yb=[(-2.67,.80),(-2.655,.825),(-2.60,.842),(-2.2,.893),(-1.7,.932),(-1.2,.926),(0,.908),(.7,.902),(1.5,.872),(2.1,.828),(2.30,.808),(2.345,.799),(2.36,.784)]
ym=[(-2.67,.825),(-2.655,.855),(-2.60,.882),(-2.2,.95),(-1.75,1.0),(-1.0,1.0),(0,.99),(.85,.985),(1.2,.966),(1.8,.912),(2.2,.858),(2.30,.842),(2.345,.828),(2.36,.806)]
yu=[(-2.67,.36),(-2.5,.31),(-1.9,.225),(0,.215),(1.9,.225),(2.3,.27),(2.36,.30)]
Z=np.unique(np.round(np.concatenate([np.linspace(-2.6,2.3,84),[-2.67,-2.664,-2.655,-2.64,-2.62,2.32,2.335,2.345,2.354,2.36]]),4))
# Seite: (Anteil der Höhe unten->Gürtel, Einzug)
SEITE=[(0,.11),(.012,.06),(.04,.032),(.10,.026),(.18,.020),(.19,.014),(.30,.007),(.45,.002),(.575,.0),(.595,.0),(.61,.004),(.70,.018),(.80,.034),(.89,.050),(.95,.062),(.985,.073),(1,.088)]
OBEN=[.985,.97,.93,.89,.85,.80,.74,.68,.63,.60,.575,.56,.545,.53,.50,.45,.38,.28,.14,0]
def ring(z):
    w=kurve(wz,z);b=kurve(yb,z);m=kurve(ym,z);u=kurve(yu,z); P=[(w-e,u+(b-u)*h,z) for h,e in SEITE]; W=w-.088
    knick=np.interp(z,[-2.6,-1.75,.85,2.36],[.80,.74,.66,.54])   # Kante auf der Haube / dem Kofferdeckel
    for v in OBEN:
        g=.16*(1-v)/(1-.85)*.85 if v>.85 else .136+(v<.85)*(.85-v)/(.85-knick)*.64 if v>knick else .776+.224*(1-(v/knick)**1.8)
        # Kante ausrunden
        P.append((W*v,b+(m-b)*min(g,1)+.0,z))
    return P
L=np.array([ring(z) for z in Z]); RE=L[:,::-1].copy(); RE[:,:,0]*=-1; G=np.concatenate([L,RE[:,1:]],1)
P,T=gitter(G); P=biege(P); T=aussen(P,T)
# ---------- Dachaufbau ----------
RX=.625
def dach(a,v):
    "a 0 vorn .. 1 hinten, v -1..1"
    zv=.265-.085*np.abs(v)**2.2; zh=-1.235+.075*np.abs(v)**2.4; k=(1-np.abs(v)**3.2)*(1-.5*np.abs(2*a-1)**5); return np.stack([RX*v*(1-.02*np.abs(2*a-1)**3),1.335+.072*k+.006*(1-np.abs(2*a-1)**4),zv*(1-a)+zh*a],-1)
a=np.unique(np.concatenate([np.linspace(0,1,30),[.01,.025,.975,.99]])); v=np.unique(np.concatenate([np.linspace(-1,1,33),[-.985,.985,-.96,.96]]))
D=dach(a[:,None]*np.ones(len(v)),np.ones((len(a),1))*v); Pd,Td=gitter(D); dazu('dach',Pd,aussen(Pd,Td))
def grund(x):   # Fuß der Frontscheibe / Heckscheibe, Höhe aus dem Unterbau
    return x
def ruled(A,B,n,bauch=.018):
    A,B=np.asarray(A,float),np.asarray(B,float); t=np.linspace(0,1,n)[:,None,None]; G=A[None]*(1-t)+B[None]*t; ta=np.gradient(A,axis=0)+np.gradient(B,axis=0); N=np.cross(ta,B-A); N/=np.linalg.norm(N,axis=1)[:,None]+1e-12
    mi=(A+B)/2-np.array([0,1.1,-.45]); s=np.sign((N*mi).sum(1))[:,None]; return G+(N*s)[None]*(4*t*(1-t))*bauch
n=25; v=np.linspace(1,-1,n)
B0=BVHTree.FromPolygons([Vector(x) for x in P],[tuple(map(int,x)) for x in T])
def auf(x,z,d): return np.stack([x,[B0.ray_cast(Vector((a,2,b)),Vector((0,-1,0)),2)[0].y+d for a,b in zip(x,z)],z],-1)
bw=lambda v:auf(.80*v,.93-.215*np.abs(v)**2.3,-.006); tw=dach(np.zeros(n),v*.955)
FS=ruled(bw(v),tw,12,.022)
bh=lambda v:auf(.69*v,-1.80+.075*np.abs(v)**2.3,-.006); th=dach(np.ones(n),v*.93)
HS=ruled(bh(v),th,12,.03)
def seite(u):
    "s. Seitenfläche, unten und oben, u 0 vorn .. 1 hinten"
    zb=.70*(1-u)-1.665*u; zo=.180*(1-u)-1.160*u; A=np.stack([kurve(wz,zb)-.098,kurve(yb,zb)-.006,zb],-1); B=dach(np.clip((.180-zo)/1.34,0,1),np.ones_like(u)); B[:,2]=zo; return A,B
us=np.linspace(0,1,60); SA,SB=seite(us); SF=ruled(SA,SB,16,.016)
for s in(1,-1):
    q=np.array([s,1,1]); 
    PS,TS=gitter(SF*q); TS=aussen(PS,TS); N=Netz(PS,np.zeros_like(PS)+[s,0,0],TS,{})
    fen=[rund([(.605,.930),(.150,1.312),(-.285,1.322),(-.285,.930)],.03),rund([(-.405,.930),(-.395,1.322),(-1.045,1.318),(-1.205,.930)],.035)]
    for f in fen: N.schneide(lambda p,f=f:sdf(f,p[:,2],p[:,1]))
    vg=lambda p:p[:,2]+1.10+(1.335-p[:,1])*.36      # Vinyl beginnt hinter der Tür
    N.schneide(vg); c=N.mitte(); glas=np.zeros(len(c),bool)
    for f in fen: glas|=sdf(f,c[:,2],c[:,1])<0
    vin=vg(c)<0
    for m,k in(('scheibe',glas),('dach',vin&~glas),('lack',~vin&~glas)):
        t=N.teil(k); p=t.P.copy()
        if m=='scheibe': p[:,0]-=s*.014
        dazu(m,p,t.T)
    # Laibung und Zierrahmen der Fenster
    sf=BVHTree.FromPolygons([Vector(x) for x in N.P],[tuple(map(int,x)) for x in N.T])
    def wand(z,y): 
        h=sf.ray_cast(Vector((s*2,y,z)),Vector((-s,0,0)),3); return h[0].x if h[0] else s*.8
    for f in fen:
        rd=np.array([(wand(z,y),y,z) for z,y in f]); cc=rd.mean(0); i2=rd-[s*.02,0,0]; g=np.stack([rd,i2],1); p,t=gitter(np.concatenate([g,g[:1]])); dazu('dunkel',p,t)
    def rahmen(f,br=.011): 
        f=np.array(f); return np.array([(wand(z,y),y,z) for z,y in f])
    for f in fen: TEILE.append(('rahmen',rahmen(f),s,.0085,'zier'))
    st=np.array([(wand(z,y)-s*.006,y,z) for z,y in zip(np.linspace(-.895,-.945,8),np.linspace(1.318,.932,8))]); TEILE.append(('steg',st,s,.011,'zier'))
    zz=[-1.34,-1.60] if s>0 else [-1.60,-1.34]; dazu('schrift',[(wand(z,y)+s*.003,y,z) for z,y in((zz[0],.965),(zz[1],.965),(zz[1],1.03),(zz[0],1.03))],[(0,1,2),(0,2,3)])
    # Dachecken: zwischen Scheiben und Seiten
    for X,Y,m in((FS[:,0 if s>0 else -1],SF[:,0]*q,'lack'),(HS[:,0 if s>0 else -1],SF[:,-1]*q,'dach')):
        k=np.linspace(0,1,16); Xi=np.stack([np.interp(k,np.linspace(0,1,len(X)),X[:,j]) for j in range(3)],1); t=np.linspace(0,1,5)[None,:,None]; M=Xi[:,None]*(1-t)+Y[:,None]*t; no=(Xi+Y)/2-[0,1.05,-.45]; no[:,1]*=.3; no/=np.linalg.norm(no,axis=1)[:,None]; M=M+no[:,None]*(4*t*(1-t))*.012; p,tt=gitter(M); dazu(m,p,aussen(p,tt))
for X in(FS,HS): p,t=gitter(X); dazu('scheibe',p,aussen(p,t))
# ---------- Unterbau schneiden: Kabine offen, Radläufe ----------
N=Netz(P,np.zeros_like(P)+[0,1,0],T,{})
fuss=np.concatenate([bw(np.linspace(1,-1,20))[:,[0,2]],(SA[::-1]*[-1,1,1])[::-1][:,[0,2]],bh(np.linspace(-1,1,20))[:,[0,2]],SA[::-1][:,[0,2]]]); mi=np.array([0,-.5]); fuss=mi+(fuss-mi)*np.array([.965,.992])
N.schneide(lambda p:sdf(fuss,p[:,0],p[:,2]),lambda p:p[:,1]>.8); c=N.mitte(); N=N.teil(~((sdf(fuss,c[:,0],c[:,2])<0)&(c[:,1]>.8)))
def bogen(zm,vorn):
    w=np.linspace(-.35,np.pi+.35,60); r=np.array([.437+.055*np.clip((np.cos(t)*(-1 if vorn else 1)),0,1)**2 if 0 else .437 for t in w]); y=.258+np.sin(w)*.430; z=zm+np.cos(w)*r
    # nach hinten flacher auslaufend wie am Vorbild
    k=np.clip(-np.cos(w),0,1); z-=k**3*.055; return np.stack([z,y],1)
BO=[bogen(ZV,1),bogen(ZH,0)]
for s in(1,-1):
    for b in BO: N.schneide(lambda p,b=b:sdf(b,p[:,2],p[:,1]),lambda p,s=s:(p[:,0]*s>.7)&(p[:,1]<.84))
c=N.mitte(); weg=np.zeros(len(c),bool)
for b in BO: weg|=(sdf(b,c[:,2],c[:,1])<0)&(np.abs(c[:,0])>.7)
N=N.teil(~weg); dazu('lack',N.P,N.T,28)
B=BVHTree.FromPolygons([Vector(x) for x in N.P],[tuple(map(int,x)) for x in N.T])
def flanke(z,y,s=1):
    h=B.ray_cast(Vector((s*2,y,z)),Vector((-s,0,0)),1.6); return h[0].x if h[0] else s*(kurve(wz,z)-.03)
def deckel(x,z):
    h=B.ray_cast(Vector((x,2,z)),Vector((0,-1,0)),1.6); return h[0].y if h[0] else float(kurve(yb,z))
# Stirnflächen
def stirn(z0,vorn):
    g=[[(x*t,y,z) for t in np.linspace(-1,1,25)] for x,y,z in ring(z0)]
    p,t=gitter(g); p=biege(p); q=fn(p,t)[:,2].sum(); dazu('lack',p,t if (q>0)==vorn else t[:,::-1])
stirn(2.36,True); stirn(-2.67,False)
# ---------- Werkzeuge für Anbauteile ----------
def leiste(W,N_,br,ho,m,zu=False,prof=((-1,-.25),(-.92,.55),(-.55,.95),(0,1),(.55,.95),(.92,.55),(1,-.25)),gr='body'):
    "Profil entlang einer Linie W mit Außenrichtung N_"
    W=np.asarray(W,float); N_=np.broadcast_to(np.asarray(N_,float),W.shape); N_=N_/np.linalg.norm(N_,axis=1)[:,None]; t=np.roll(W,-1,0)-np.roll(W,1,0) if zu else np.gradient(W,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; q=np.cross(t,N_); q/=np.linalg.norm(q,axis=1)[:,None]
    G=np.stack([W+q*a*br+N_*b*ho for a,b in prof],1)
    if zu: G=np.concatenate([G,G[:1]])
    p,T_=gitter(G); f=fn(p,T_); ri=np.repeat(N_ if zu else N_[:-1],len(prof)-1,0); ri=np.concatenate([ri,ri]); 
    if (f*ri).sum()<0: T_=T_[:,::-1]
    dazu(m,p,T_,50,gr)
def kasten(m,c,g,r=.006,fein=1,dreh=None,gr='body',bieg=True):
    "Quader mit gerundeten Kanten"
    g=np.array(g)/2; r=min(r,*(g*.95)); F=[]; k=np.linspace(-1,1,2*fein+2) if fein>1 else np.array([-1,1.])
    u=np.array([-1,-1+.3,-1+.7]+[0]); Ps=[];Ts=[];o=0
    w=[0,.5,1]  # Rundung in zwei Stufen
    for ax in range(3):
        b,d=(ax+1)%3,(ax+2)%3
        def raster(h):
            i=h-r
            if r<.0081: return np.concatenate([[-h],np.linspace(-i,i,1+fein),[i,h]]) if fein>1 else np.array([-h,-i,i,h])
            mit=np.linspace(-i,i,1+fein) if i>1e-6 else np.array([0.]); return np.concatenate([[-h],[-i-r*.29],mit,[i+r*.29],[h]])
        for s in(1,-1):
            A,Bb=np.meshgrid(raster(g[b]),raster(g[d]),indexing='ij'); q=np.zeros(A.shape+(3,)); q[...,ax]=s*g[ax]; q[...,b]=A; q[...,d]=Bb
            kern=np.clip(q,-(g-r),g-r); e=q-kern; l=np.linalg.norm(e,axis=-1,keepdims=True); q=kern+e/np.maximum(l,1e-9)*r; p,t=gitter(q); t=t[:,::-1] if s>0 else t; Ps.append(p);Ts.append(t+o);o+=len(p)
    p=np.concatenate(Ps);t=np.concatenate(Ts); _,i,j=np.unique(np.round(p,6),axis=0,return_index=True,return_inverse=True); p=p[i];t=j.reshape(-1)[t]; t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    if dreh is not None: p=p@np.array(dreh).T
    p=p+np.array(c); 
    if bieg: p=biege(p)
    dazu(m,p,t,50,gr); return p
def rx(a): c,s=np.cos(a),np.sin(a); return [[1,0,0],[0,c,-s],[0,s,c]]
def ry(a): c,s=np.cos(a),np.sin(a); return [[c,0,s],[0,1,0],[-s,0,c]]
def zug(m,weg,prof,hart=40):
    "geschlossenes Profil (nach außen, Höhe) entlang eines Grundrissweges (x,z)"
    W=np.asarray(weg,float); t=np.gradient(W,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; n_=np.stack([-t[:,1],t[:,0]],1); c=W.mean(0); n_*=np.sign(((W-np.array([0,0]))*n_).sum()); G=np.stack([np.stack([W[:,0]+n_[:,0]*a,np.full(len(W),b),W[:,1]+n_[:,1]*a],1) for a,b in prof],1)
    p,T_=gitter(G,True); o=len(p)
    for e in(0,len(W)-1):
        k=G[e].mean(0); i=e*len(prof); r=np.arange(len(prof)); p=np.concatenate([p,[k]]); T_=np.concatenate([T_,np.stack([np.full(len(prof),len(p)-1),i+r,i+(r+1)%len(prof)][::1 if e else -1],1)])
    dazu(m,p,voll(p,T_),hart)
def drehen(m,prof,n=40,gr='wheel',zu=False):
    "Drehkörper um x: Profil (x, Radius)"
    w=np.linspace(0,2*np.pi,n+1); G=np.array([[(x,r*np.sin(a),r*np.cos(a)) for x,r in prof] for a in w]); p,t=gitter(G); q=fn(p,t); dazu(m,p,t,32,gr)
# ---------- Zierrat an Fenstern ----------
neu=[]
for e in TEILE:
    if e[4]=='zier':
        m,W,s,br,_=e; neu.append((W,s,br,m=='rahmen'))
TEILE[:]=[e for e in TEILE if e[4]!='zier']
for W,s,br,zu in neu: leiste(W,[s,.42,0],br,.006,'chrom',zu)
def rand(X,br,ho,mitte): X=np.asarray(X); n_=X-np.asarray(mitte); leiste(X,n_,br,ho,'chrom')
def scheibenrand(G,z):
    U=np.concatenate([G[0],G[1:,-1],G[-1,::-1][1:],G[::-1,0][1:-1]]); t1=G[-1,12]-G[0,12]; n_=np.cross([1,0,0],t1); n_=n_/np.linalg.norm(n_); n_*=np.sign(n_[2]*z); q=np.sign(U[:,0])*np.abs(U[:,0]/.7)**4*.5; leiste(U,n_+np.stack([q,0*q,0*q],1),.013,.009,'chrom',True)
scheibenrand(FS,1); scheibenrand(HS,-1)
for s in(1,-1):
    q=np.array([s,1,1]); k=np.linspace(0,1,40); _,B_=seite(k); leiste(np.concatenate([(SF[:,0]*q)[2::3]+[s*.004,0,0],B_*q+[s*.004,0,0]]),[s,.35,0],.009,.009,'chrom')    # Regenleiste
    vz=np.linspace(1.325,.925,10); leiste([(s*abs(np.interp(y,SF[:,0,1],SF[:,-20,0])),y,-1.10-(1.335-y)*.36) for y in vz],[s,.4,0],.004,.004,'chrom')
    zz=np.linspace(-1.215,-1.70,16); leiste([(flanke(z,kurve(yb,z)-.012,s),kurve(yb,z)-.004,z) for z in zz],[s,.8,0],.007,.006,'chrom')
# ---------- Fugen, Zierleisten, Radlaufkanten ----------
def linie(pts,m='fuge',br=.0035,ho=.0012,s=1,n=40):
    p=np.array(pts,float); l=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]); k=np.linspace(0,l[-1],n); z,y=np.interp(k,l,p[:,0]),np.interp(k,l,p[:,1]); leiste([(flanke(a,b,s),b,a) for a,b in zip(z,y)],[s,.0,0],br,ho,m,prof=((-1,.3),(0,1),(1,.3)) if m=='fuge' else ((-1,-.25),(-.8,.7),(0,1),(.8,.7),(1,-.25)))
def oben(pts,m='fuge',br=.0035,ho=.0012,n=40):
    p=np.array(pts,float); l=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]); k=np.linspace(0,l[-1],n); x,z=np.interp(k,l,p[:,0]),np.interp(k,l,p[:,1]); leiste([(a,deckel(a,b),b) for a,b in zip(x,z)],[0,1,0],br,ho,m,prof=((-1,.3),(0,1),(1,.3)))
for s in(1,-1):
    vt=rund([(.70,.90),(.80,.80),(.855,.62),(.862,.35),(.85,.235)],.1,8)[3:-3]; linie([(.735,.895)]+list(map(tuple,rund([(.735,.895,.001),(.83,.78,.12),(.862,.55,.2),(.862,.235,.001)],.1,10))),s=s)
    linie([(-.345,.90),(-.345,.5),(-.325,.235)],s=s)
    linie(list(map(tuple,rund([(-1.225,.915,.001),(-1.245,.80,.10),(-1.02,.50,.12),(-.965,.33,.1),(-.955,.235,.001)],.1,12))),s=s)
    linie([(.84,.243),(-.96,.243)],s=s)
    for b in BO:
        k=(b[:,1]>.235); W=np.array([(flanke(z+np.sign(z-b[:,0].mean())*.012,y+.012,s)+s*.002,y,z) for z,y in b[k]]); leiste(W,[s,0,0],.015,.011,'chrom'); I=np.concatenate([W,W]); g=np.stack([W,W-[s*.05,0,0],np.stack([np.full(len(W),s*.52),W[:,1]+.02,W[:,2]],1)],1); p,t=gitter(g); dazu('dunkel',p,t,60)
        c=np.array([s*.52,.3,b[:,0].mean()]); p=np.concatenate([[c],g[:,2]]); t=np.array([(0,i,i+1) for i in range(1,len(W))]); dazu('dunkel',p,t)
    # Zierleisten: Knickkante, Schweller mit dunkler Nut, unteres Band
    f=lambda z:kurve(yu,z)+(kurve(yb,z)-kurve(yu,z))*.585
    zv=BO[0]; zh=BO[1]
    for a,b in((2.25,1.90),(1.00,.875),(.85,-.332),(-.358,-1.02),(-1.96,-2.56)): linie([(z,f(z)) for z in np.linspace(a,b,12)],'chrom',.0075,.008,s)
    for a,b in((2.27,1.925),(.95,-1.02),(-1.98,-2.58)):
        for y,br,m in((.352,.007,'chrom'),(.332,.010,'gummi'),(.290,.030,'matt')): linie([(z,y+max(0,kurve(yu,z)-.225)*.8) for z in np.linspace(a,b,20)],m,br,.007 if m!='gummi' else .004,s,30)
    # Türgriffe, Seitenleuchten, Spiegel
    for z in(-.215,-1.065): x=flanke(z,.775,s); kasten('chrom',(x+s*.012,.775,z),(.022,.026,.135),.008); kasten('dunkel',(x+s*.002,.768,z),(.006,.034,.12),.002)
    xs=flanke(-2.53,.68,s); kasten('chrom',(xs,.68,-2.545),(.014,.14,.05),.005,1,ry(s*.07)); kasten('rueck',(xs+s*.005,.68,-2.545),(.014,.12,.032),.004,1,ry(s*.07))
    kasten('chrom',(s*.895,.985,.435),(.13,.088,.055),.02,2,ry(-s*.2)); kasten('spiegel',(s*.897,.985,.405),(.112,.07,.006),.003,1,ry(-s*.2)); kasten('chrom',(s*.858,.935,.45),(.05,.05,.05),.012)
# Haube, Kotflügelkanten, Kofferdeckel
for s in(1,-1):
    oben([(s*(kurve(wz,z)-.088)*.875,z) for z in np.linspace(.90,2.325,20)])
    oben([(s*(kurve(wz,z)-.088)*.86,z) for z in np.linspace(-1.74,-2.64,20)])
oben([(x,1.02-.19*abs(x/.75)**2.3) for x in np.linspace(-.75,.75,30)])
oben([(x,-1.875+.075*abs(x/.73)**2.3) for x in np.linspace(-.73,.73,30)])
kasten('dunkel',(0,.962,.975),(1.1,.012,.05),.004,4)
for s in(1,-1): leiste([(s*.05+x,.992+.02*abs(x)-.0*x,.935+.03*k) for k,x in zip(np.linspace(0,1,8),np.linspace(0,.44,8)*1)],[0,1,.6],.006,.008,'dunkel')
# ---------- Front ----------
Y0,Y1=.545,.755; F=2.36
def vorn(x): return F
def lampe(s):
    xm=s*.668; kasten('dunkel',(xm,(Y0+Y1)/2,F+.004),(.43,Y1-Y0,.02),.004,2)
    for y in(Y0,Y1): kasten('chrom',(xm,y,F+.018),(.452,.016,.05),.006,3)
    for x in(s*.446,s*.789): kasten('chrom',(x,(Y0+Y1)/2,F+.018),(.014,Y1-Y0,.05),.005)
    kasten('chrom',(xm-s*.05,Y0+.030,F+.012),(.33,.045,.03),.006,2)
    for x in(.538,.705):
        x*=s; kasten('chrom',(x,.667,F+.018),(.158,.118,.03),.01); kasten('reflektor',(x,.667,F+.031),(.14,.10,.008),.003)
        # geriffelte Streuscheibe
        u=np.linspace(-1,1,43); v_=np.linspace(-1,1,7); g=np.array([[(x+a*.068,.667+b*.048,F+.045-.008*a*a-.006*b*b+.0022*np.cos(a*21*np.pi/1.5)) for a in u] for b in v_]); p,t=gitter(g); p=biege(p); dazu('licht',p,t if fn(p,t)[:,2].sum()>0 else t[:,::-1],80)
    # Blinker um die Ecke
    w=np.array([(s*.803,F+.03),(s*.845,F+.03),(s*.878,F+.022),(s*.905,F-.0),(s*.917,F-.04),(s*.922,F-.085)]); w[:,1]+=bug(.85); zug('blinker',w,[(-.03,Y0+.02),(.004,Y0+.02),(.010,Y0+.03),(.010,Y1-.03),(.004,Y1-.02),(-.03,Y1-.02)])
    for y in(Y0+.006,Y1-.006): zug('chrom',w,[(-.03,y-.011),(.012,y-.011),(.018,y),(.012,y+.011),(-.03,y+.011)])
    k=w[-1]; kasten('chrom',(s*.918,(Y0+Y1)/2,k[1]-.004),(.022,Y1-Y0+.01,.012),.004,bieg=False)
for s in(1,-1): lampe(s)
# geschlossener Grill: glatte Platte in Wagenfarbe, flaches Gitter nur noch als Zier, Lichtleiste in der Kopfleiste
Gx=.425; Y2=.776; kasten('matt_dunkel',(0,(Y0+Y2)/2,F+.012),(2*Gx,Y2-Y0,.03),.004,6)
kasten('chrom',(0,Y2+.002,F+.022),(2*Gx+.03,.034,.06),.012,6); kasten('chrom',(0,Y0,F+.018),(2*Gx+.03,.016,.05),.006,6)
for s in(1,-1): kasten('chrom',(s*(Gx+.004),(Y0+Y2)/2,F+.02),(.016,Y2-Y0,.055),.006)
kasten('leiste',(0,Y2-.024,F+.033),(2*Gx-.03,.008,.014),.003,8)
for y in np.linspace(Y0+.008,Y2-.03,6)[1:-1]: kasten('chrom',(0,y,F+.029),(2*Gx-.02,.0055,.012),.002,6)
for x in np.linspace(-Gx,Gx,16)[1:-1]: kasten('chrom',(x,(Y0+Y2)/2-.012,F+.028),(.0042,Y2-Y0-.032,.010),.0018)
def stange(z0,q,yo,yu_,tief):
    "Stoßstange: Grundriss mit gerundeten Ecken"
    k=np.linspace(0,np.pi/2,9); ec=.07; x1=.955; z1=z0-q*.0; W=[(x1-.004,z1-q*(.34)),(x1,z1-q*.20)]+[(x1-ec+ec*np.cos(a),z1-q*(ec+.03)+q*ec*np.sin(a)) for a in k]+[(x,z1-q*.03+q*(.7 if q<0 else 1)*(bug(x)-bug(x1-ec))) for x in np.linspace(x1-ec-.05,0,12)]
    W=np.array(W); W=np.concatenate([W,(W*[-1,1])[::-1][1:]]); h=yo-yu_
    zug('chrom',W,[(-.06,yu_+.02),(-.02,yu_),(-.006,yu_+.008),(.004,yu_+h*.30),(-.002,yu_+h*.44),(.010,yu_+h*.50),(.016,yu_+h*.60),(.016,yu_+h*.84),(.004,yo-.008),(-.02,yo),(-.10,yo-.004),(-.10,yu_+.05)],30)
    zug('gummi',W,[(.008,yu_+h*.64),(.0205,yu_+h*.655),(.0205,yu_+h*.78),(.008,yu_+h*.795)])
    for s in(1,-1):
        x=s*(.345 if q>0 else .40); z=z1-q*.03+q*(.7 if q<0 else 1)*(bug(x)-bug(x1-ec)); kasten('chrom',(x,yu_+h*.44,z+q*.018),(.062,h*1.02,.07),.016,2,bieg=False); kasten('gummi',(x,yu_+h*.44,z+q*.052),(.034,h*.8,.012),.005,bieg=False)
    return lambda x:z1-q*.03+q*(.7 if q<0 else 1)*(bug(x)-bug(x1-ec))
fv=stange(2.455,1,.525,.305,0); fh=stange(-2.845,-1,.545,.325,0)
for s in(1,-1): kasten('dunkel',(s*.60,.375,fv(.6)+.0),(.25,.040,.02),.006,2,ry(s*.06),bieg=False); kasten('tagfahr',(s*.60,.375,fv(.6)+.006),(.225,.016,.02),.005,2,ry(s*.06),bieg=False)
# ---------- Heck ----------
H=-2.67; T0,T1=.612,.772
for s in(1,-1):
    xm=s*.525; kasten('dunkel',(xm,(T0+T1)/2,H-.004),(.63,T1-T0,.016),.004,3)
    for y in(T0,T1): kasten('chrom',(xm,y,H-.014),(.652,.014,.04),.006,4)
    for x in(.208,.842): kasten('chrom',(s*x,(T0+T1)/2,H-.014),(.014,T1-T0,.04),.005)
    for i in range(3):
        x=s*(.315+i*.208); kasten('chrom',(x,(T0+T1)/2,H-.012),(.19,T1-T0-.03,.016),.005); u=np.linspace(-1,1,5); g=np.array([[(x+a*.086,(T0+T1)/2+b*(T1-T0-.046)/2,H-.026+.006*(a**4+b**4)/2+.0015*np.cos(b*16)) for a in np.linspace(-1,1,9)] for b in np.linspace(-1,1,15)]); p,t=gitter(g); p=biege(p); dazu('rueck' if i!=0 else 'rueck_innen',p,t if fn(p,t)[:,2].sum()<0 else t[:,::-1],60)
# Kennzeichen: dahinter saß früher der Tankstutzen, heute der Ladeanschluss. Leuchtrahmen zeigt es
kasten('chrom',(0,.690,H-.010),(.385,.190,.03),.01,2); kasten('ladelicht',(0,.690,H-.020),(.362,.168,.018),.006,2); kasten('dunkel',(0,.690,H-.024),(.338,.144,.018),.004,2)
kasten('chrom',(0,.776,H-.030),(.09,.014,.026),.005)
p=np.array([(.155,.650,0),(-.155,.650,0),(-.155,.730,0),(.155,.730,0)]); p[:,2]=H-.0345-.03; dazu('schild',p,[(0,3,2),(0,2,1)])
# Zierfigur: kleiner Blitz auf der Haube
bl=np.array([(.000,.060),(-.016,.026),(-.003,.026),(-.008,.000),(.015,.036),(.002,.036),(.010,.060)]); yh=deckel(0,2.27)-.002
g=np.stack([np.stack([np.full(7,x),yh+.008+bl[:,1],2.29+bl[:,0]*1.3],1) for x in(-.004,.004)]); p,t=gitter(g,True); m0=len(p); p=np.concatenate([p,g.mean(1)]); t=np.concatenate([t,[(m0,i,(i+1)%7) for i in range(7)],[(m0+1,7+(i+1)%7,7+i) for i in range(7)]]); t=voll(p-p.mean(0),t); dazu('chrom',p,t,20); kasten('chrom',(0,yh+.004,2.24+.04),(.022,.010,.055),.004,bieg=False)
# ---------- Unterboden: flacher Akku zwischen den Achsen, kein Auspuff ----------
kasten('dunkel',(0,.30,0),(1.60,.10,4.6),.03,3); kasten('alu',(0,.205,-.02),(1.44,.10,1.86),.014,4)
for z in np.linspace(-.86,.82,13): kasten('alu',(0,.158,z),(1.36,.012,.022),.004)
for s in(1,-1):
    kasten('kabel',(s*.30,.185,1.12),(.030,.030,.55),.012)
# ---------- Innenraum ----------
def sitz(x,z,b,mit=True):
    kasten('polster',(x,.52,z),(b,.17,.50),.05,3); kasten('polster',(x,.80,z-.30),(b,.52,.15),.05,3,rx(-.22))
    for i in range(3 if b<1 else 6): u=x+(i-(2.5 if b>1 else 1))*b/(6.6 if b>1 else 3.5); kasten('polster2',(u,.605,z+.01),(b/(8 if b>1 else 4.6),.02,.40),.009,2); kasten('polster2',(u,.80,z-.222),(b/(8 if b>1 else 4.6),.40,.02),.009,2,rx(-.22))
for s in(1,-1): sitz(s*.36,.02,.62); kasten('polster',(s*.36,1.115,-.38),(.26,.14,.09),.035,2,rx(-.15))
sitz(0,-.95,1.36)
kasten('teppich',(0,.37,-.3),(1.60,.03,2.5),.01); kasten('innen',(0,.83,.60),(1.44,.17,.25),.05,4); kasten('innen2',(0,.80,.475),(1.40,.10,.03),.012,3); kasten('teppich',(0,.95,-1.55),(1.46,.02,.42),.008,2); kasten('innen',(0,.60,.86),(1.6,.5,.04),.01,2); kasten('innen',(0,.66,-1.42),(1.6,.5,.04),.01,2)
for s in(1,-1): kasten('innen',(s*.80,.62,-.28),(.05,.56,1.95),.02,3); kasten('innen2',(s*.765,.72,-.02),(.05,.05,.5),.018); kasten('innen2',(s*.765,.72,-.95),(.05,.05,.4),.018)
kasten('bildschirm',(.36,.865,.470),(.34,.075,.012),.004); kasten('bildschirm',(0,.835,.462),(.20,.085,.012),.004)
# Lenkrad
w=np.linspace(0,2*np.pi,37); rr=.195; M=np.array(rx(-.55)); k=np.linspace(0,2*np.pi,9)
g=np.array([[M@np.array([(rr+.013*np.cos(b))*np.cos(a),(rr+.013*np.cos(b))*np.sin(a),.013*np.sin(b)])+[.36,.90,.30] for b in k] for a in w]); p,t=gitter(g); dazu('innen2',p,voll(p,t))
kasten('innen2',(.36,.90,.30),(.38,.045,.025),.01,2,rx(-.55)); kasten('innen2',(.36,.86,.42),(.05,.05,.28),.015,1,rx(-.45))
leiste([(x,1.255,.20) for x in(-.11,-.05,0,.05,.11)],[0,0,-1],.026,.018,'innen2')   # Innenspiegel
# ---------- Rad ----------
b=.105; S=[(-b+.005,.205),(-b-.004,.225),(-b-.008,.27),(-b,.315),(-b+.018,.337),(-b+.035,.3435)]+[(x,.345) for x in(-.05,-.02,.02,.05)]; S=S+[(-x,r) for x,r in S[:6]][::-1]
drehen('reifen',S[:-5]+[(b,.315),(b+.006,.300)],44); drehen('weiss',[(b+.006,.300),(b+.0085,.2975),(b+.0095,.285),(b+.0095,.272),(b+.0085,.262)],44); drehen('reifen',[(b+.0085,.262),(b+.006,.24),(b+.002,.222),(b-.006,.205)],44)
for i in range(4): x=-.063+i*.042; drehen('dunkel',[(x-.003,.3456),(x+.003,.3456)],44)
drehen('chrom',[(b-.008,.208),(b+.008,.205),(b+.010,.198),(b+.004,.190),(b-.004,.186)],44)
drehen('felge',[(b-.004,.186),(b+.002,.165),(b+.010,.125),(b+.014,.085),(b+.012,.070)],44); drehen('chrom',[(b+.012,.070),(b+.020,.066),(b+.026,.055),(b+.030,.035),(b+.031,.0005)],40)
for i in range(30):   # flache Rippen der geschlossenen Radkappe
    a=2*np.pi*i/30; c,s_=np.cos(a),np.sin(a); W=np.array([(b+.002+(.186-r)*.11,r*c,r*s_) for r in np.linspace(.178,.082,5)]); leiste(W,[1,0,0],.0055,.007,'chrom',prof=((-1,-.3),(-.5,.8),(.5,.8),(1,-.3)),gr='wheel')
drehen('dunkel',[(-b+.005,.205),(-.02,.19),(-.02,.001)],32); drehen('ladelicht',[(b+.0315,.016),(b+.0325,.010),(b+.0325,.0005)],20)
pickle.dump(TEILE,open(os.environ.get('NETZ','/tmp/kapriole.pkl'),'wb')); print(len(TEILE),sum(len(t[2]) for t in TEILE),'Dreiecke')
