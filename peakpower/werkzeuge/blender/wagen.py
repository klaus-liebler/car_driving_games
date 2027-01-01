import sys,time,json; sys.path.insert(0,'.'); import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
from bau import *; from bild import *; from teile import *; import formen as F; from formen import *; from rad import rad,bremse
import pyfqmr; from mathutils.bvhtree import BVHTree
T0=time.time(); d=np.load('/tmp/w/bl/halb.npz'); BV=BVHTree.FromPolygons(d['P'].tolist(),d['T'].tolist()); treff=lambda o,r:(lambda q:np.array(q[0]) if q[0] else None)(BV.ray_cast(o,r))
sx=lambda z,y:treff((2,y,z),(-1,0,0))[0]; sy=lambda x,z:treff((abs(x)+1e-5,3,z),(0,-1,0))[1]
def szv(x,y): return treff((abs(x)+1e-5,y,4),(0,0,-1))[2]
def szh(x,y): return treff((abs(x)+1e-5,y,-4),(0,0,1))[2]
def sn(x,z): a,b,c,e=BV.ray_cast((abs(x)+1e-5,3,z),(0,-1,0)); return np.array(b)*[1,1,1]
t=np.load('/tmp/w/bl/teile.npz',allow_pickle=False); N=Netz(t['P'],t['n'],t['T'],{'oben':t['oben'],'art':t['art'],'saum':t['saum']})
# Länge entlang des Umrisses für die Wandtextur
UL=np.array([p for p in bahn([(x,0,z) for x,z in UM],900)])[:,[0,2]]; US=np.r_[0,np.cumsum(np.linalg.norm(np.diff(UL,axis=0),axis=1))]; SL=US[-1]
def bogen(P):
    aus=np.zeros(len(P)); 
    for i in range(0,len(P),4000): D=((P[i:i+4000,None,[0,2]]-UL[None])**2).sum(2); aus[i:i+4000]=US[D.argmin(1)]
    return aus
def uv_lack(P,oben): return np.stack([(P[:,2]+2.5)*820/4096,1-(1040+abs(P[:,0])*1000)/2048],1) if oben else np.stack([bogen(P)*4000/SL/4096,1-(.95-P[:,1])*1000/2048],1)
GUT=.8
def leicht(M,fehler=8,ziel=.02):
    "Dreiecke zusammenfassen, Ränder bleiben stehen; Normalen aus der feinen Fläche"
    if len(M.T)<60: return M
    from mathutils.kdtree import KDTree
    k=KDTree(len(M.P)); [k.insert(p,i) for i,p in enumerate(M.P.tolist())]; k.balance()
    g=np.cross(M.P[M.T[:,1]]-M.P[M.T[:,0]],M.P[M.T[:,2]]-M.P[M.T[:,0]]); l=np.linalg.norm(g,axis=1); alt=(~((g*M.n[M.T].mean(1)).sum(1)>GUT*l)&(l>1.5e-6)).sum()
    for v in range(7):
        s=pyfqmr.Simplify(); s.setMesh(M.P,M.T.astype(np.int32)); s.simplify_mesh(target_count=int(len(M.T)*ziel),aggressiveness=fehler,preserve_border=True,verbose=False); P,T,_=s.getMesh(); n=[]
        for p in P: q=k.find_n(p,4); w=np.array([1/(x[2]+1e-6) for x in q]); n.append((M.n[[x[1] for x in q]]*w[:,None]).sum(0))
        n=np.array(n); n/=np.linalg.norm(n,axis=1)[:,None]; g=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); l=np.linalg.norm(g,axis=1); ok=(g*n[T].mean(1)).sum(1)>GUT*l; schlecht=(~ok&(l>1.5e-6)).sum()
        if schlecht<=alt+len(T)//1500: break
        if v==6: break
        ziel=max(ziel,len(T)/len(M.T))*1.2; fehler=max(4,fehler-1)
    if schlecht: print('krumm',schlecht,len(T),'von',len(M.T))
    return Netz(P,n,T,{})
FLAECHEN=[]   # (Material, P, n, T, uv oder None) linke Hälfte, wird gespiegelt
def flaeche(m,M,uv=None): FLAECHEN.append((m,M.P,M.n,M.T,uv))
art=N.A['art']; ob=N.A['oben']
def kante_neigen(M,stark=.75):
    "Fase an Fugen: Normalen der Randpunkte zur Fuge kippen"
    E=M.rand(); F_=FUGE; 
    if not len(E): return M
    u=np.unique(E); k=u[np.isin(np.round(M.P[u],5).view([('',float)]*3).ravel(),F_)] if len(u) else u
    if not len(k): return M
    zug=np.zeros_like(M.P); T=M.T; c=M.P[T].mean(1)
    for i in range(3): np.add.at(zug,T[:,i],M.P[T[:,i]]-c)
    g=zug[k]; g-=M.n[k]*(g*M.n[k]).sum(1)[:,None]; g/=np.linalg.norm(g,axis=1)[:,None]+1e-9; n=M.n.copy(); q=n[k]+g*stark; n[k]=q/np.linalg.norm(q,axis=1)[:,None]; M.n=n; M.P=M.P.copy(); M.P[k]-=M.n[k]*.0008; return M
f=N.teil(art=='fuge'); FUGE=np.unique(np.round(f.P,5).view([('',float)]*3).ravel()); flaeche('fuge',leicht(f,5,.35))
print('Saum',(N.A['saum']==1).sum())
MZ=N.mitte()[:,2]
for n,z in(('lack',.03),('dunkel',.03),('griff',.1),('glas',.03),('dachglas',.03),('rand',.3)):
    for o,sm,wo in((0,0,1),(0,0,-1),(0,0,0),(1,0,1),(1,0,0),(0,1,0),(1,1,0),(0,2,0),(1,2,0)):
        k=(art==n)&(ob==o)&(N.A['saum']==sm)
        if n!='lack' and wo: continue
        if n=='lack' and not sm: k&={1:MZ>(1.47 if o==0 else .86),-1:MZ<-1.47,0:(MZ<=(1.47 if o==0 else .86))&((MZ>=-1.47)|(o==1))}[wo]
        if k.sum()<4: continue
        M=leicht(N.teil(k),5,.4) if sm==1 else leicht(N.teil(k),5,.22) if sm else leicht(N.teil(k),*((5,.03 if wo>0 else .025) if wo else (8,z))); uv=uv_lack(M.P,o) if n in('lack','griff') else None
        if sm==1: M=kante_neigen(M)
        flaeche({'griff':'lack','dachglas':'dach'}.get(n,n),M,uv)
def mulde(name,richt,tief,schrumpf=.94,wand='mulde',boden='mulde',fein_=.01):
    M=N.teil(art==name); E=M.rand(); c=M.P.mean(0); ri=np.array(richt,float); ri/=np.linalg.norm(ri); mitte=E[(abs(M.P[E[:,0],0])>1e-4)|(abs(M.P[E[:,1],0])>1e-4)]
    def tu(P): q=c+(P-c)*schrumpf; q[:,0]=np.where(abs(P[:,0])<1e-4,0,q[:,0]); return q+ri*tief
    u,i=np.unique(mitte,return_inverse=True);i=i.reshape(-1,2);P=M.P[u];Q=tu(P);m=len(u);a,b=i.T; W=np.r_[P,Q];T=np.r_[np.c_[a,b,a+m],np.c_[a+m,b,b+m]]; p,n=normalen(W,T); FLAECHEN.append((wand,p,n,np.arange(len(p)).reshape(-1,3),None))
    B=leicht(M,9,fein_); flaeche(boden,Netz(tu(B.P),B.n,B.T,{})); return M,tu
# ---- Scheinwerfer: tiefes Gehäuse, zwei Linsenmodule in Tuben, drei gestaffelte Schwungfedern als Lichtleiter auf eigenen Trägern
_r=np.array([S,0,C]); ri=np.array([-S,-.42,-C]); ri/=np.linalg.norm(ri); 
TL=.014; RA=N.teil(np.isin(art,['leuchte','rahmen'])); k_=(art=='leuchte')
# Blechkante: rollt sich vom Ausschnitt rundum 10 mm nach innen und 14 mm in die Tiefe
E_=RA.rand(); u_,i_=np.unique(E_,return_inverse=True); i_=i_.reshape(-1,2); P_=RA.P[u_]; n_=RA.n[u_]; sl=lambda P:sdf(LEUCHTE,q_v(P),P[:,1]); EQ=np.array([C,0,-S]); g_=np.stack([(sl(P_+np.array(v)*.002)-sl(P_-np.array(v)*.002)) for v in((1,0,0),(0,1,0),(0,0,1))],1); g_-=n_*(g_*n_).sum(1)[:,None]; g_/=np.linalg.norm(g_,axis=1)[:,None]+1e-9
for _ in range(6):    # Richtung entlang des Randes glätten
    q=g_.copy(); np.add.at(q,i_[:,0],g_[i_[:,1]]); np.add.at(q,i_[:,1],g_[i_[:,0]]); g_=q/np.linalg.norm(q,axis=1)[:,None]
def ring(W,m,uv=False):
    m0=len(P_); P=np.concatenate([w[0] for w in W]); n=np.concatenate([w[1] for w in W]); n/=np.linalg.norm(n,axis=1)[:,None]; a,b=i_.T; T=np.concatenate([np.r_[np.c_[a+j*m0,b+j*m0,a+(j+1)*m0],np.c_[a+(j+1)*m0,b+j*m0,b+(j+1)*m0]] for j in range(len(W)-1)]); g=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); T=T if (g*n[T].mean(1)).sum()>0 else T[:,::-1]; FLAECHEN.append((m,P,n,T,uv_lack(np.tile(P_,(len(W),1)),0) if uv else None))
W_=[]; 
for t_ in np.linspace(0,math.pi/2,7): W_.append((P_-g_*.010*math.sin(t_)+ri*TL*(1-math.cos(t_)),n_*math.cos(t_)/TL-g_*math.sin(t_)/.010))
ring(W_,'lack',True); ring([(W_[-1][0],-g_),(W_[-1][0]+ri*.012,-g_)],'fuge'); ring([(W_[-1][0]+ri*.004,n_),(W_[-1][0]+ri*.004-g_*.006,n_)],'rand')
_M=N.teil(k_); N_alt=N; N=Netz(_M.P+ri*TL,_M.n,_M.T,{}); art_alt=art; art=np.array(['leuchte']*len(N.T)); LM,_=mulde('leuchte',ri,.085,.84,'gehaeuse','gehaeuse',.02); N=N_alt; art=art_alt
DK=leicht(LM,5,.03); _w=np.clip(-sl(DK.P-ri*TL)/.022,0,1); _w=np.sqrt(1-(1-_w)**2); flaeche('klar',Netz(DK.P+ri*.001+DK.n*(.012*_w)[:,None],DK.n,DK.T,{})); KL=FLAECHEN[-1]
def o_v(q,y): return treff(tuple(np.array([q*C,y,2.1-q*S])+_r*2),tuple(-_r))+ri*TL
EQ=np.array([C,0,-S]); EY=np.array([0,1.,0])-ri*ri[1]; EY/=np.linalg.norm(EY)
o_h=lambda x,y:np.array([x,y,szh(x,y)])
def zug(m,G):
    "Querschnitte G[i][k] zu einer Haut verbinden, beide Seiten"
    G=np.array(G); a,b=G.shape[:2]; T=np.array([x for i in range(a-1) for k in range(b-1) for o in[i*b+k] for x in([o,o+1,o+b+1],[o,o+b+1,o+b])]); P=G.reshape(-1,3); return P,T
def klinge(a,b,w0,w1,ort,e1,e2,ri,t0,tief,licht,traeger,n=20,boden=True):
    "Lichtleiter: gewölbte Leuchtkante vorn, schräger Glaskörper, dunkler Träger nach hinten; spitz an beiden Enden"
    a,b=np.array(a,float),np.array(b,float); e=b-a; L=np.linalg.norm(e); e/=L; u=e1*e[0]+e2*e[1]; v=e2*e[0]-e1*e[1]; ri=np.asarray(ri)
    PR=[('L',[(-.55,0),(-.25,-.0022),(.25,-.0022),(.55,0)]),('G',[(.55,0),(1,.007),(1,.016)]),('G',[(-1,.016),(-1,.007),(-.55,0)]),('T',[(1.25,.016),(1.25,tief)]),('T',[(-1.25,tief),(-1.25,.016)]),('T',[(1,.016),(1.25,.016)]),('T',[(-1.25,.016),(-1,.016)])]
    for art_,Q in PR:
        G=[]
        for i in range(n+1):
            s=i/n; w=(w0+(w1-w0)*s**.8)*min(1,.2+s*L/.012); z=a+e*L*s; p=ort(*z)+ri*t0; kipp=0 if s<.5 else -.9*w*(s-.5)*2; G.append([p+v*k*w+ri*t+u*kipp*k for k,t in Q])
        P,T=zug(None,G); g=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); so=sum(k for k,_ in Q); nach=-ri if art_=='L' or abs(Q[0][1]-Q[-1][1])<1e-6 else v*np.sign(so); T=T if (g@nach).sum()>0 else T[:,::-1]
        m=licht if art_=='L' else {'led':'linse','rueck':'rotkante'}[licht] if art_=='G' else traeger; SAMMEL.setdefault(m,[]).extend([normalen(P,T,40),normalen(P*[-1,1,1],T[:,::-1],40)])
    # Stirnseite außen
    z=b; w=w1; p=ort(*z)+ri*t0; K=[p+v*k*w+ri*t+u*(-.9*w*k) for k,t in((-1.25,.016),(1.25,.016),(1.25,tief),(-1.25,tief))]; P=np.array(K); T=np.array([[0,1,2],[0,2,3]]); g=np.cross(P[1]-P[0],P[2]-P[0]); T=T if g@u>0 else T[:,::-1]; SAMMEL.setdefault(traeger,[]).extend([normalen(P,T),normalen(P*[-1,1,1],T[:,::-1])])
for k,(a,b,w0,w1) in enumerate((((.545,.4845),(1.030,.5875),.0032,.0072),((.735,.4900),(.972,.5470),.0032,.0068),((.745,.4560),(.915,.5060),.0030,.0062))): klinge(a,b,w0,w1,o_v,EQ,EY,ri,.014+.011*k,.10,'led','gehaeuse')
# Terrassen: gerillte Flächen, die von jeder Feder schräg nach hinten laufen
def terrasse(qs,unten,oben,t0,t1,rillen=5):
    G=[]
    for q in qs:
        r=[]
        for k in range(rillen*2+1):
            s=k/(rillen*2); r.append(o_v(q,unten(q)+(oben(q)-unten(q))*s)+ri*(t0+(t1-t0)*s+(.0045 if k%2 else 0)))
        G.append(r)
    P,T=zug(None,G); g=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); T=T if (g@ri).sum()<0 else T[:,::-1]; SAMMEL.setdefault('gehaeuse',[]).extend([normalen(P,T,25),normalen(P*[-1,1,1],T[:,::-1],25)])
lin=lambda *p:(lambda q:np.interp(q,p[::2],p[1::2])); F1=lin(.545,.4845,1.03,.5875)
terrasse(np.linspace(.512,1.035,24),lambda q:F1(q)+.007,lin(.505,.486,.70,.558,.90,.601,1.04,.599),.032,.060)
terrasse(np.linspace(.69,1.0,16),lin(.69,.492,.735,.497,.972,.554,1.0,.560),lambda q:F1(q)-.007,.040,.075,3)
AX=(-.06,.30,0)   # Linsen schauen nach vorn und etwas nach außen
RL=rot(*AX); AXV=RL@np.array([0,0,1.]); EX=RL@np.array([1.,0,0]); EYL=RL@np.array([0,1.,0]); frei=lambda p,r_:(lambda h:h[3] if h[0] else 9)(BV.ray_cast(tuple(p-ri*TL),tuple(r_),.5))
LINSEN=[]
for q,y,rr in((.572,.4480,.0225),(.664,.4510,.0250)):
    # so weit nach vorn wie möglich: Ring überall mindestens 6 mm hinter dem Klarglas
    p0=o_v(q,y); ring=[EX*math.cos(a)*rr*1.24+EYL*math.sin(a)*rr*1.24+AXV*.006 for a in np.linspace(0,2*math.pi,24,endpoint=False)]+[AXV*.014]; tz=next(t for t in np.arange(0,.09,.001) if all(0<frei(p0-AXV*t+k,AXV)<9 and frei(p0-AXV*t+k,AXV)>.010 for k in ring)); p=p0-AXV*tz; LINSEN.append((p,rr)); print('Linse',q,'Tiefe',round(tz,3))
    dreh('alu',[(-.004,rr*.99),(.006,rr*1.06),(.006,rr*1.20),(-.004,rr*1.24),(-.006,rr*1.24)],28,p,AX,achse='z',sp=True,winkel=30); dreh('gehaeuse',[(-.006,rr*1.24),(-.018,rr*1.24),(-.018,rr*1.34),(-.024,rr*1.34),(-.07,rr*1.15)],28,p,AX,achse='z',sp=True,winkel=30)
    dreh('linse',[(-.004,rr*.99),(.002,rr*.92),(.008,rr*.74),(.012,rr*.48),(.0135,rr*.22),(.014,0)],28,p,AX,achse='z',sp=True,winkel=80); dreh('led',[(.0066,rr*1.10),(.0074,rr*1.13),(.0066,rr*1.16)],28,p,AX,achse='z',sp=True)
# Kühlrippen und Zierblende unter den Federn
for i in range(7): q=.745+.024*i; y0_=np.interp(q,[.74,.955],[.420,.508]); p=o_v(q,y0_+.014)+ri*.050; kasten('gehaeuse',.006,.030,.06,tuple(p),(.35,math.atan2(S,C),.25),.0015,sp=True)
# ---- Rückleuchten: vertieftes Band mit einzelnen Lichtkörpern, außen dieselben drei Federn hintereinander gestaffelt
rh=np.array([0,0,1.]); RM,_=mulde('rueck',rh,.050,.965,'gehaeuse','gehaeuse',.02); DR=leicht(RM,8,.05); flaeche('rotglas',Netz(DR.P+rh*.003,DR.n,DR.T,{}))
E1,E2=np.array([1.,0,0]),np.array([0,1.,0])
for k,(a,b) in enumerate((((.560,.6430),(.893,.6790)),((.605,.6285),(.893,.6535)),((.660,.6155),(.880,.6270)))): klinge(a,b,.0022,.0058,o_h,E1,E2,rh,.007+.007*k,.045,'rueck','gehaeuse',16)
for i in range(13):    # Lichtkörper: geschliffene Blöcke mit Fase
    x=.0+.0405*i; p=o_h(max(x,.001),.632)+rh*.016; kasten('rueck',.030,.0085,.010,(x,.6375,p[2]),(0,-.09*x,0),.003,sp=i>0); kasten('rotkante',.034,.013,.014,(x,.6375,p[2]+.008),(0,-.09*x,0),.002,sp=i>0)
L_=[o_h(max(x,.001),.618)+rh*.022 for x in np.linspace(0,.60,10)]; rohr('rotkante',[tuple(p) for p in L_],.004,k=6,sp=True,glatt=False,deckel=False)
def schild(m,zc,yc,w,h,nx=8,ny=5):
    for s in(1,-1):
        P=[];U=[];n=[]
        for i in range(nx+1):
            for j in range(ny+1): u,v=i/nx,j/ny; z=zc+(.5-u)*w; y=yc+(v-.5)*h; a,b,_,_=BV.ray_cast((2,y,z),(-1,0,0)); P.append((s*(a[0]+.0022),y,z)); q=np.array(b); q*=np.sign(q[0]); n.append((s*q[0],q[1],q[2])); U.append((u if s>0 else 1-u,v))
        T=[x for i in range(nx) for j in range(ny) for o in[i*(ny+1)+j] for x in([o,o+ny+1,o+ny+2],[o,o+ny+2,o+1])]; T=np.array(T); SCHILD.append((m,np.array(P),np.array(n),np.array(U),(T if s>0 else T[:,::-1]).ravel()))
SCHILD=[]; schild('schildnr',.585,.475,.30,.30); schild('schildname',.50,.155,.50,.085); z=szh(0,.42)+.018-.003; SCHILD.append(('schildheck',np.array([(.25,.345,z),(-.25,.345,z),(-.25,.485,z),(.25,.485,z)]),np.array([(0,0,-1.)]*4),np.array([(0,0),(1,0),(1,1),(0,1)]),np.array([0,1,2,0,2,3])))
# Einparksensoren, Abdeckung der Abschleppöse
for x,y in((.60,.300),(.30,.455)): z=szv(x,y); n_=BV.ray_cast((x,y,4),(0,0,-1))[1]; dreh('dunkel',[(-.002,.0105),(.0012,.0100),(.0016,.0085),(.0006,.0078),(.0010,.006),(.0010,0)],18,(x,y,z),(0,math.atan2(abs(n_[0]),abs(n_[2])),0),achse='z',sp=True)
# ---- Gitter, Luftschlitze, Kennzeichenmulde
mulde('gitter',(0,0,-1),.013,.985,'dunkel','dunkel'); mulde('schlitz',(0,0,-1),.07); mulde('nummer',(0,0,1),.018,.98,'dunkel','dunkel')
for i in range(4): y=.07+i*.055; x0=np.interp(y,[.02,.11,.20,.32],[.61,.61,.70,.75])+.004; x1=np.interp(y,[.055,.30],[.735,.80])-.004; z=szv((x0+x1)/2,y); kasten('tief',x1-x0,.007,.04,((x0+x1)/2,y,z-.032),(0,.55,0),.002,sp=True)
# ---- Radlaufverbreiterungen und Radhäuser
def bogenpunkt(t,dr=0): w=math.pi*t; c,s_=math.cos(w),math.sin(w); e=2/2.5; return np.array([(.487+dr)*np.sign(c)*abs(c)**e,(.498+dr)*abs(s_)**e])
SP=[(-.012,-.10),(-.014,.030),(-.006,.046),(.022,.056),(.055,.050),(.075,.030),(.082,.006),(.083,-.012)]; NT=23
for m in(RAD,-RAD):
    G=[]
    for i in range(-2,NT+2):
        t_=min(max(i/(NT-1),0),1); ab=max(0,-i,i-(NT-1))*.045
        R_=[]
        for dr,dx in SP:
            k=1+.25*(1-math.sin(math.pi*t_))*(dr>.03); z,y=bogenpunkt(t_,max(dr*k,0) if dr>0 else dr); y-=ab; y0=max(y,.075); zz=m+z; x=sx(np.clip(zz,-2.35,2.3),y0); 
            x=max(x,sx(np.clip(m+bogenpunkt(t_,.002)[0],-2.3,2.3),max(.1,bogenpunkt(t_,.002)[1])) - .03); R_.append((x+dx,y,zz))
        G.append(R_)
    G=np.array(G); a,b=G.shape[:2]; I=lambda i,j:i*b+j; Fl=[(I(i,j),I(i,j+1),I(i+1,j+1),I(i+1,j)) for i in range(a-1) for j in range(b-1)]; P=G.reshape(-1,3); o=netz('fl',P,Fl); cr=o.data.attributes.new('crease_edge','FLOAT','EDGE') if 'crease_edge' not in o.data.attributes else o.data.attributes['crease_edge']
    for e in o.data.edges:
        j0,j1=e.vertices[0]%b,e.vertices[1]%b
        if j0==j1 and j0 in(1,5): cr.data[e.index].value=.55
    s=o.modifiers.new('s','SUBSURF'); s.levels=2; Q,n,L=auswerten(o); bpy.data.objects.remove(o); T=np.r_[L[:,[0,1,2]],L[:,[0,2,3]]]; w=np.cross(Q[T[:,1]]-Q[T[:,0]],Q[T[:,2]]-Q[T[:,0]]); au=(w[:,0]*(Q[T].mean(1)[:,0]>.9)).sum()
    if au<0: T=T[:,::-1]; n=-n
    M=Netz(Q,n if (n[:,0].sum()>0) else -n,T,{}); flaeche('karbon',leicht(M,6,.5))
    for i in range(9):   # Schrauben
        t_=.06+.88*i/8; z,y=bogenpunkt(t_,.045); x=treff; p=None
        bv=BVHTree.FromPolygons(Q.tolist(),T.tolist()) if i==0 else bv; h=bv.ray_cast((2,y,m+z),(-1,0,0))
        if h[0]: dreh('tief',[(-.002,.0125),(.003,.0125),(.004,.010),(.004,0)],12,pos=h[0],sp=True); dreh('stahl',[(0,.0062),(.009,.0062),(.010,.004),(.010,0)],6,pos=h[0],sp=True)
    K=[bogenpunkt(i/20,-.006) for i in range(21)]; K=[(K[0][0],-.12)]+[tuple(k) for k in K]+[(K[-1][0],-.12)]; P=[(x,y,m+z) for z,y in K for x in(.985,.50)]; T=[]
    for i in range(len(K)-1): a=i*2; T+=[[a,a+1,a+3],[a,a+3,a+2]]
    P=np.array(P); q=np.cross(P[T[20][1]]-P[T[20][0]],P[T[20][2]]-P[T[20][0]]); T=np.array(T); T=T if q[1]<0 else T[:,::-1]; lege('mulde',P,T,sp=True,winkel=70,innen=True); c=len(K); P2=np.array([(.50,0,m)]+[(.50,y,m+z) for z,y in K]); T2=np.array([[0,i+1,i+2] for i in range(c-1)]); q=np.cross(P2[T2[5][1]]-P2[0],P2[T2[5][2]]-P2[0]); lege('mulde',P2,T2 if q[0]>0 else T2[:,::-1],sp=True)
    v=1 if m>0 else -1; kasten('rotmatt',.235,.33,.007,(.885,-.125,m-.535),(.10,0,0),.002,sp=True); kasten('tief',.22,.03,.016,(.885,.03,m-.525),(0,0,0),.003,sp=True)
# ---- Unterboden, Schweller, Trittrohr
kasten('tief',1.5,.05,1.95,(0,-.035,0),fase=.01); kasten('tief',.98,.05,4.3,(0,-.02,-.05),fase=.02); kasten('stahl',.85,.01,1.7,(0,-.066,0),fase=.003); kasten('tief',1.1,.04,.5,(0,.04,-2.12),(.25,0,0))
kasten('karbon',.10,.055,1.86,(.925,-.045,0),(0,0,.12),.018,2,sp=True); kasten('tief',.05,.006,1.72,(.945,-.0145,0),(0,0,.12),.002,sp=True)
for z in np.linspace(-.82,.82,18): kasten('stahl',.044,.004,.012,(.945,-.011,z),(0,.5,.12),.001,sp=True)
# ---- Frontbügel, Zusatzscheinwerfer, Unterfahrschutz, Abschleppösen
rohr('rohr',[(0,.195,2.545),(.33,.195,2.54),(.47,.185,2.52),(.55,.10,2.505),(.615,-.03,2.475),(.68,-.06,2.40)],.026,26,12,sp=True,deckel=False); rohr('rohr',[(0,-.045,2.535),(.40,-.045,2.52),(.68,-.045,2.40),(.86,-.03,2.20),(.955,-.01,2.03)],.030,24,12,sp=True)
for x in(.17,.42): rohr('rohr',[(x,.195,2.54),(x,.13,2.46),(x,.10,2.34)],.017,8,8,sp=True)
P=rund([(-.52,0),(.52,0),(.46,-.20),(-.46,-.20)],.03,4); L=[kreis(x,-.065,.021,12) for x in np.linspace(-.40,.40,7)]+[rund([(x-.045,-.135),(x+.045,-.135),(x+.045,-.155),(x-.045,-.155)],.009,3) for x in(-.27,0,.27)]; platte('stahl',P,.008,(0,-.02,2.52),(.85,0,0),L)
for x in(.13,.385):
    z=2.560-.03*(x>.2); y=.318; dreh('rohr',[(-.070,0),(-.070,.045),(-.055,.066),(-.01,.084),(.024,.088),(.030,.085),(.030,.078)],28,(x,y,z),achse='z',sp=True,winkel=45); dreh('linse',[(.012,.079),(.016,.05),(.017,0)],28,(x,y,z),achse='z',sp=True,winkel=80)
    for i in range(7):    # sieben Reflektoren je Lampe
        a=i*math.pi/3; q=0 if i==6 else .047; dreh('alu',[(.008,.0225),(.0255,.0215),(.0255,.018),(.017,.006),(.017,0)],12,(x+q*math.cos(a),y+q*math.sin(a),z),achse='z',sp=True,winkel=60); dreh('led',[(.018,.006),(.021,.004),(.021,0)],8,(x+q*math.cos(a),y+q*math.sin(a),z),achse='z',sp=True)
    for i in range(10): a=i*math.pi/5; kasten('rohr',.004,.016,.05,(x+.060*math.cos(a),y+.060*math.sin(a),z-.045),(0,0,a-math.pi/2),0,sp=True)
    kasten('tief',.03,.07,.02,(x,.235,z+.01),fase=.004,sp=True)
def schaekel(x,y,z,s): L=[(x+.026*math.sin(a),y-.030-.034*math.cos(a)*1.0,z) for a in np.linspace(-2.5,2.5,13)]; rohr('rotmatt',L,.0085,16,8); rohr('stahl',[(x-.032,y-.004,z),(x+.032,y-.004,z)],.008,k=8,glatt=False)
for s in(1,-1): schaekel(s*.33,.095,2.50,s); kasten('tief',.02,.05,.10,(s*.33,.10,2.46),fase=.004)
# ---- Haube: Lüftungslamellen, zwei Einlässe, Haubenhalter
def auf(x,z,h=0): p=treff((x,3,z),(0,-1,0)); return p+np.array([0,h,0])
def lage(x,z): n=sn(x,z); return (math.atan2(n[2],n[1]),0,-math.asin(np.clip(n[0],-1,1)))
for i in range(6): x=.665+.012*i*0+.0; z=1.30-.036*i; x=.60; kasten('tief',.13,.010,.020,auf(x,z,.003),(lage(x,z)[0]-.45,0,lage(x,z)[2]),.003,sp=True)
platte('karbon',rund([(-.085,-.125),(.085,-.125),(.075,.125),(-.07,.125)],.02,4),.004,auf(.60,1.21,.0045),(lage(.60,1.21)[0]-math.pi/2,0,lage(.6,1.21)[2]),sp=True)
for i in range(5): z=1.285-.038*i; p=auf(.60,z,.010); kasten('tief',.125,.005,.024,p,(lage(.60,z)[0]+.38,0,lage(.60,z)[2]),.0015,sp=True)
for x,z in((.30,1.62),): platte('tief',rund([(-.085,-.03),(.085,-.055),(.075,.055),(-.06,.045)],.018,5),.003,auf(x,z,.0025),(lage(x,z)[0]-math.pi/2,0,lage(x,z)[2]),sp=True); kasten('karbon',.17,.010,.05,auf(x,z-.045,.012),(lage(x,z)[0]+.22,-.14,lage(x,z)[2]),.004,sp=True)
for x,z in((.44,2.02),): p=auf(x,z,.002); dreh('tief',[(0,.021),(.004,.021),(.005,.018),(.005,0)],18,p,(0,0,0),achse='y',sp=True); dreh('stahl',[(0,.009),(.012,.009),(.014,.006),(.014,0)],12,p,achse='y',sp=True)
# ---- Wischer, Spiegel, Dachspoiler, Antenne
for a,b in((.60,-.02),(.02,-.56)): rohr('tief',[(x,sy(x,z)+.012,z) for x,z in[(a+(b-a)*k,1.0-.36*(a+(b-a)*k)**2-.045-.02*k) for k in np.linspace(0,1,9)]],.007,20,6)
def mirror(s):
    c=np.array([s*1.015,.865,.60]); bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=1,use_grid_fill=True)
    for v in bm.verts: x,y,z=v.co; x*=2;y*=2;z*=2; v.co=(x*.112*(1-.10*(z>0)),y*(.066-.012*(x>0))*(1-.28*(z>0)),z*.062+(.0 if z>0 else 0)-.02*x*(z>0))
    me=bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('m',me); bpy.context.scene.collection.objects.link(o); md=o.modifiers.new('s','SUBSURF'); md.levels=3; dg=bpy.context.evaluated_depsgraph_get(); m2=o.evaluated_get(dg).to_mesh(); P=np.array([v.co[:] for v in m2.vertices]); T=np.array([p.vertices[:] for p in m2.polygons]); T=np.r_[T[:,[0,1,2]],T[:,[0,2,3]]]; bpy.data.objects.remove(o); return P,T,c
P,T,c=mirror(1); u=P[T].mean(1)[:,1]>-.012; lege('karbon',P,T[u],rot(0,-.16,.06),c,True,80); lege('rand',P,T[~u],rot(0,-.16,.06),c,True,80)
platte('alu',rund([(-.085,-.038),(.09,-.034),(.09,.034),(-.08,.040)],.025,5),.002,c+np.array([0,0,-.0635]),(0,math.pi-.16,0),sp=True); rohr('rand',[(.80,.79,.615),(.87,.805,.61),(.95,.835,.605)],[.030,.024,.022,.022,.022,.022],6,10,sp=True)
X=np.linspace(-.56,.56,25); ob_=[];un_=[]
for x in X: a=abs(x)/.56; z=-1.47-.03*a; y=sy(x,z); ob_.append([(x,y+.004,z),(x,y+.022-.006*a**4,z-.12),(x,y+.030-.016*a**4,z-.215+.05*a**3),(x,y+.018-.016*a**4,z-.218+.05*a**3),(x,y-.012,z-.14),(x,y-.02,z-.01)])
G=np.array(ob_); a,b=G.shape[:2]; T=[q for i in range(a-1) for j in range(b) for A,B,CC,D in[(i*b+j,i*b+(j+1)%b,(i+1)*b+(j+1)%b,(i+1)*b+j)] for q in([A,B,CC],[A,CC,D])]; T=np.array(T+[[0,j+1,j] for j in range(1,b-1)]+[[(a-1)*b,(a-1)*b+j,(a-1)*b+j+1] for j in range(1,b-1)]); P=G.reshape(-1,3); q=np.cross(P[T[0][1]]-P[T[0][0]],P[T[0][2]]-P[T[0][0]]); lege('karbon',P,T if q[1]>0 else T[:,::-1],winkel=40)
kugel('rand',(.022,.05,.07),(0,sy(0,-1.25)-.004,-1.25),14,6,bis=math.pi/2)
# ---- Dachträger mit Lichtleiste, Ersatzrad, Sandblechen
y0=1.243; z1,z0=.20,-1.16; w=.60
for z in(.02,-.90):
    x=.505; p=auf(x,z); platte('karbon',rund([(-.075,0),(.075,0),(.045,y0-p[1]+.014),(-.045,y0-p[1]+.014)],.012,4),.035,(x+.045,p[1]-.004,z),(0,math.pi/2,-.12),sp=True); dreh('stahl',[(0,.008),(.006,.008),(.007,0)],6,(x+.052,y0-.035,z),sp=True)
rohr('rand',[(.515,sy(.515,z)+(.0 if k in(0,5) else .016),z) for k,z in enumerate((.10,.02,-.3,-.65,-1.0,-1.12))],.012,24,8,sp=True)
SEI=rund([(z1+.02,y0+.01),(z1-.10,y0+.075),(z0+.10,y0+.075),(z0-.03,y0+.035),(z0+.02,y0),(z1-.02,y0)],.012,4); LO=[rund([(a,y0+.022),(a+.15,y0+.022),(a+.15,y0+.052),(a,y0+.052)],.010,3) for a in np.arange(z0+.13,z1-.28,.20)]
platte('dunkel',[(-z,y) for z,y in SEI],.016,(w+.012,0,0),(0,math.pi/2,.0),[[(-z,y) for z,y in l] for l in LO],sp=True)
for z in np.linspace(z1-.10,z0+.06,9): kasten('dunkel',2*w,.020,.062,(0,y0+.020,z),fase=.005); kasten('tief',2*w-.06,.003,.012,(0,y0+.0305,z),fase=0)
for s in(1,-1): kasten('dunkel',.03,.03,z1-z0-.05,(s*(w-.015),y0+.018,(z0+z1)/2),fase=.006)
kasten('dunkel',2*w,.012,.10,(0,y0+.046,z1-.045),(.62,0,0),.004); kasten('dunkel',2*w,.045,.014,(0,y0+.035,z0+.0),fase=.004)
kasten('rohr',1.02,.062,.050,(0,y0+.098,z1-.03),fase=.008,seg=2); kasten('linse',.98,.044,.004,(0,y0+.098,z1-.004),fase=.001)
for i in range(30):
    for j in(0,1): dreh('led',[(0,.0075),(.003,.006),(.003,0)],8,(-.4712+i*.0325,y0+.0885+j*.019,z1-.001),achse='z')
for s in(1,-1): kasten('tief',.02,.09,.03,(s*.46,y0+.06,z1-.05),fase=.004)
ERSATZ=[-.06,y0+.030+.1325,-.66]
for s in(1,-1): rohr('rotmatt',[(s*.34-.06,y0+.03,-.30),(s*.20-.06,y0+.298,-.50),(-.06,y0+.300,-.66),(-s*.20-.06,y0+.298,-.82),(-s*.34-.06,y0+.03,-1.02)],.012,18,6,breit=1.3,hoch=.25)
LH=[rund([(a-.030,b-.014),(a+.030,b-.014),(a+.030,b+.014),(a-.030,b+.014)],.0135,3) for a in np.linspace(-.38,.38,8) for b in(-.088,-.03,.03,.088)]; BL=rund([(-.47,-.10),(-.43,-.135),(.43,-.135),(.47,-.10),(.47,.10),(.43,.135),(-.43,.135),(-.47,.10)],.02,3)
for k in(0,1): platte('blech',BL,.010,(w+.055+.028*k,y0+.155,-.52),(0,math.pi/2,-.10),LH)
for z in(-.25,-.80): dreh('tief',[(0,.028),(.014,.028),(.018,.022),(.018,0)],12,(w+.096,y0+.155,z)); rohr('tief',[(w,y0+.155,z),(w+.10,y0+.155,z)],.009,k=6,glatt=False); kasten('dunkel',.02,.15,.03,(w+.022,y0+.10,z),fase=.004)
# ---- Heck: Schutzrohr, Abschlepphaken
rohr('rohr',[(0,.13,-2.50),(.45,.13,-2.475),(.66,.13,-2.40),(.76,.10,-2.28)],.024,18,10,sp=True); kasten('tief',.05,.05,.14,(.30,.13,-2.42),fase=.006,sp=True); schaekel(0,.105,-2.515,1); P=rund([(-.44,0),(.44,0),(.38,-.15),(-.38,-.15)],.02,4); platte('stahl',P,.008,(0,.07,-2.43),(-.9+math.pi,0,0),[kreis(x,-.07,.02,10) for x in np.linspace(-.27,.27,5)])
# ---- Innenraum
M=N.teil(np.isin(art,['lack','rand'])&(ob==1)&(N.P[N.T].mean(1)[:,1]>.79)&(N.P[N.T].mean(1)[:,0]<.83)&(N.P[N.T].mean(1)[:,2]<.85)&(N.P[N.T].mean(1)[:,2]>-2.05)); q=pyfqmr.Simplify(); q.setMesh(M.P-M.n*.018,M.T[:,::-1].astype(np.int32)); q.simplify_mesh(target_count=900,aggressiveness=9,preserve_border=True,verbose=False); P,T,_=q.getMesh(); p,n=normalen(P,T,80); FLAECHEN.append(('innen',p,n,np.arange(len(p)).reshape(-1,3),None))
kasten('innen',1.55,.04,2.9,(0,.06,-.35),fase=0); kasten('innen',.05,.72,2.55,(.80,.42,-.50),fase=0,sp=True); kasten('innen',1.55,.66,.05,(0,.40,.93),fase=0); kasten('innen',1.56,.16,.44,(0,.685,.72),(.10,0,0),.05,2); kasten('innen',1.5,.14,.14,(0,.70,.50),(0,0,0),.05,2); kasten('schirm',.30,.11,.012,(.38,.795,.505),(-.25,0,0),.003); kasten('schirm',.36,.13,.012,(-.05,.775,.475),(-.25,0,0),.003); kasten('innen',.24,.30,1.2,(0,.25,-.05),fase=.05,seg=2)
for x in(.38,-.38):
    kasten('innen',.50,.14,.52,(x,.34,-.08),(.1,0,0),.05,2); kasten('innen',.48,.62,.12,(x,.64,-.39),(-.24,0,0),.05,2); kasten('innen',.27,.17,.09,(x,.965,-.475),(-.2,0,0),.035,2)
    for s in(1,-1): kasten('innen',.07,.40,.18,(x+s*.215,.62,-.31),(-.24,0,0),.03,2); kasten('rotmatt',.045,.42,.010,(x+s*.09,.69,-.292),(-.24,0,0),0)
kasten('innen',1.45,.50,.14,(0,.58,-1.22),(-.35,0,0),.05,2); kasten('innen',1.45,.14,.5,(0,.36,-.98),fase=.05); kasten('innen',1.30,.03,.75,(0,.80,-1.72),fase=0)
x,z=.38,-.21; kasten('overall',.42,.42,.24,(x,.60,z),(-.18,0,0),.09,3); kugel('weiss',(.125,.138,.145),(x,.945,z+.01),20,12); kugel('rand',(.130,.142,.150),(x,.945,z+.016),20,6,von=1.18,bis=1.72); rohr('rand',[(x+.165*math.cos(a),.735+.165*math.sin(a)*.94,z+.56+.165*math.sin(a)*.34) for a in np.linspace(0,2*math.pi,25)],.015,k=7,glatt=False)
for s in(1,-1): rohr('overall',[(x+s*.20,.73,z),(x+s*.25,.57,z+.24),(x+s*.15,.755,z+.52)],.046,9,8)
rohr('stahl',[(.72,.15,-.56),(.70,.78,-.56),(.55,1.085,-.56),(0,1.125,-.56),(-.55,1.085,-.56),(-.70,.78,-.56),(-.72,.15,-.56)],.020,30,8)
for s in(1,-1): rohr('stahl',[(s*.54,1.08,-.57),(s*.56,.93,-1.15),(s*.60,.55,-1.70)],.018,10,7); rohr('stahl',[(s*.52,1.08,-.55),(-s*.62,.45,-.60)],.016,k=7,glatt=False)
KORB={k:v for k,v in F.SAMMEL.items()}; F.SAMMEL.clear(); rad(); RADT=dict(F.SAMMEL); F.SAMMEL.clear(); bremse(); BR=dict(F.SAMMEL); F.SAMMEL.clear()
def schweisse(p,n,uv=None):
    K=np.c_[np.round(p,5),np.round(n,2)] if uv is None else np.c_[np.round(p,5),np.round(n,2),np.round(uv,5)]; _,i,v=np.unique(K,axis=0,return_index=True,return_inverse=True); return p[i],n[i],(None if uv is None else uv[i]),v.ravel()
AUS={'halb':{},'ganz':{},'rad':{},'bremse':{},'ersatz':ERSATZ}
for m in dict.fromkeys(x[0] for x in FLAECHEN):
    L=[x for x in FLAECHEN if x[0]==m]; o=0;P=[];n=[];T=[];U=[]
    for _,p,q,t,uv in L: P.append(p);n.append(q);T.append(np.asarray(t)+o);o+=len(p); U.append(uv if uv is not None else np.zeros((len(p),2)))
    AUS['halb'][m]=(np.concatenate(P),np.concatenate(n),np.concatenate(U) if m=='lack' else None,np.concatenate(T).ravel())
for ziel,S_ in(('ganz',KORB),('rad',RADT),('bremse',BR)):
    for m,L in S_.items(): AUS[ziel][m]=schweisse(np.concatenate([x[0] for x in L]),np.concatenate([x[1] for x in L]))
AUS['schild']={}
for m in dict.fromkeys(x[0] for x in SCHILD):
    L=[x for x in SCHILD if x[0]==m]; o=0;I=[]
    for x in L: I.append(x[4]+o);o+=len(x[1])
    AUS['schild'][m]=tuple(np.concatenate([x[k] for x in L]) for k in(1,2,3))+(np.concatenate(I),)
LP=[];LT=[];LM_=[];o=0
for z in('halb','ganz'):
    for m,(P,n,U,T) in AUS[z].items():
        if m in('klar','linse','led','alu'): continue
        T=np.asarray(T).reshape(-1,3); LP.append(P);LT.append(T+o);LM_+=[m]*len(T);o+=len(P)
BL_=BVHTree.FromPolygons(np.concatenate(LP).tolist(),np.concatenate(LT).tolist())
for p,rr in LINSEN:
    for name,wi in(('geradeaus',(0,0)),('5° runter',(0,-5)),('20° links',(20,0)),('20° rechts',(-20,0)),('10° hoch',(0,10))):
        v=np.array([math.sin(math.radians(wi[0])),math.sin(math.radians(wi[1])),1.]); v/=np.linalg.norm(v); tr=[BL_.ray_cast(tuple(p+EX*r*rr*math.cos(a)+EYL*r*rr*math.sin(a)+AXV*.0145),tuple(v),3) for r in(.2,.5,.85) for a in np.linspace(0,2*math.pi,16,endpoint=False)]; w=[LM_[h[2]]+('' if h[3]>.15 else ' nah') for h in tr if h[0]]; print('Strahl',name,'frei',48-len(w),'von 48',dict((k,w.count(k)) for k in set(w)))
# Eckenschatten im Inneren der Leuchten: je Punkt 48 Strahlen, steht im Spiel als Helligkeit am Punkt
RI=[]; 
for i in range(48): zc=1-(i+.5)/48*.96; f_=i*2.39996; r_=math.sqrt(1-zc*zc); RI.append((r_*math.cos(f_),r_*math.sin(f_),zc))
RI=np.array(RI)
for z in('halb','ganz'):
    P,n,U,T=AUS[z]['gehaeuse']; ao=np.zeros(len(P))
    for i,(p,m_) in enumerate(zip(P,n)):
        u_=np.cross(m_,(0,1,0) if abs(m_[1])<.9 else (1,0,0)); u_/=np.linalg.norm(u_); D=RI@np.stack([u_,np.cross(m_,u_),m_]); ao[i]=sum(1-h[3]/.16 if h[0] else 0 for h in(BL_.ray_cast(tuple(p+m_*.0012),tuple(d_),.16) for d_ in D))/48
    ao=np.clip(1-ao*1.15,.04,1)**1.5; AUS[z]['gehaeuse']=(P,n,np.stack([ao,ao],1),T); print('Schatten',z,len(P),ao.mean().round(2),ao.max().round(2))
import pickle; pickle.dump(AUS,open('/tmp/w/bl/wagen.pkl','wb')); su=0
for z in('halb','ganz','rad','bremse'): q={m:len(v[3])//3 for m,v in AUS[z].items()}; print(z,sum(q.values()),q); su+=sum(q.values())*{'halb':2,'ganz':1,'rad':5,'bremse':4}[z]
print('Dreiecke gesamt',su,'Zeit',time.time()-T0)
