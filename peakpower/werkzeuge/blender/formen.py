# Bausteine: gefaste Kästen, Rohre, Drehteile, ausgeschnittene Platten. Alles in Spielachsen, gesammelt je Material.
import bpy,bmesh,numpy as np,math
from mathutils import Matrix,Vector
from mathutils.geometry import delaunay_2d_cdt
SAMMEL={}   # Material -> Liste (P,n) je Dreiecksecke
def rot(rx=0,ry=0,rz=0):
    c,s=math.cos,math.sin; X=np.array([[1,0,0],[0,c(rx),-s(rx)],[0,s(rx),c(rx)]]);Y=np.array([[c(ry),0,s(ry)],[0,1,0],[-s(ry),0,c(ry)]]);Z=np.array([[c(rz),-s(rz),0],[s(rz),c(rz),0],[0,0,1]]); return Z@Y@X
def normalen(P,T,winkel=38):
    "flächengewichtete Eckennormalen mit harten Kanten ab winkel"
    P=np.asarray(P,float);T=np.asarray(T,int); A=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); l=np.linalg.norm(A,axis=1); k=l>1e-12; T,A,l=T[k],A[k],l[k]; N=A/l[:,None]; _,w=np.unique(np.round(P,6),axis=0,return_inverse=True); w=w.ravel()
    v=w[T].ravel(); f=np.repeat(np.arange(len(T)),3); o=np.argsort(v,kind='stable'); v2=v[o];f2=f[o]; st=np.searchsorted(v2,np.arange(v2[-1]+2)); aus=np.zeros((len(v),3)); c=math.cos(math.radians(winkel))
    gr=np.diff(st)
    for g in np.unique(gr):
        if g==0: continue
        vs=np.where(gr==g)[0]; idx=st[vs][:,None]+np.arange(g); F=f2[idx]; n=N[F]; d=np.einsum('aic,ajc->aij',n,n)>c; s=np.einsum('aij,ajc->aic',d.astype(float),A[F]); aus[o[idx.ravel()]]=s.reshape(-1,3)
    aus/=np.linalg.norm(aus,axis=1)[:,None]+1e-12; return P[T].reshape(-1,3),aus
def lege(m,P,T,R=None,t=None,sp=False,winkel=38,n=None,innen=False):
    P=np.asarray(P,float); T=np.asarray(T); q=P-(P.min(0)+P.max(0))/2; v=(q[T[:,0]]*np.cross(q[T[:,1]],q[T[:,2]])).sum()   # Umlauf: außen ist, was vom Mittelpunkt weg zeigt
    if (v<0)!=innen: T=T[:,::-1]
    if R is not None: P=P@R.T
    if t is not None: P=P+np.asarray(t,float)
    for s in((1,-1) if sp else (1,)):
        Q=P*[s,1,1];U=np.asarray(T)[:,::-1] if s<0 else np.asarray(T)
        SAMMEL.setdefault(m,[]).append(normalen(Q,U,winkel))
def bm_aus(bm):
    bmesh.ops.triangulate(bm,faces=bm.faces[:]); bm.verts.index_update(); P=np.array([v.co[:] for v in bm.verts]);T=np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); return P,T
def kasten(m,w,h,d,pos,r=(0,0,0),fase=.008,seg=1,sp=False,ver=None):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); 
    for v in bm.verts:
        q=np.array(v.co)*[w,h,d]
        if ver: q=np.array(ver(*q))
        v.co=q
    f=min(fase,w/2.2,h/2.2,d/2.2)
    if f>0: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=f,segments=seg,profile=.5,affect='EDGES',clamp_overlap=True)
    P,T=bm_aus(bm); lege(m,P,T,rot(*r),pos,sp,50 if seg>1 else 38)
def bahn(L,n):
    "glatte Kurve (zentripetal nicht nötig) durch Punkte"
    L=np.array(L,float); m=len(L); Q=np.vstack([2*L[0]-L[1],L,2*L[-1]-L[-2]]); t=np.linspace(0,m-1,n); i=np.minimum(t.astype(int),m-2); u=(t-i)[:,None]; a,b,c,d=Q[i],Q[i+1],Q[i+2],Q[i+3]; return .5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3)
def rohr(m,L,r,n=None,k=10,sp=False,glatt=True,deckel=True,breit=1,hoch=1):
    L=bahn(L,n or len(L)*4) if glatt and len(L)>2 else np.array(L,float); d=np.gradient(L,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]; u=np.array([0,1,0.]) if abs(d[0][1])<.9 else np.array([0,0,1.]); P=[]
    for i,(p,q) in enumerate(zip(L,d)):
        u=u-q*(u@q); u/=np.linalg.norm(u); v=np.cross(q,u); R=r if np.isscalar(r) else r[i]
        for a in range(k): P.append(p+R*(math.cos(a*2*math.pi/k)*u*hoch+math.sin(a*2*math.pi/k)*v*breit))
    T=[]
    for i in range(len(L)-1):
        for a in range(k): b=(a+1)%k; o=i*k; T+=[[o+a,o+b,o+b+k],[o+a,o+b+k,o+a+k]]
    if deckel:
        e=(len(L)-1)*k
        for a in range(1,k-1): T+=[[0,a+1,a],[e,e+a,e+a+1]]
    lege(m,P,T,sp=sp)
def dreh(m,prof,n,pos=(0,0,0),r=(0,0,0),sp=False,winkel=38,achse='x',winkel0=0,innen=False):
    "Drehteil um die x-Achse, prof = [(x, r)]; Außenseite links der Laufrichtung"
    P=[];T=[];k=len(prof)
    for i in range(n):
        a=i*2*math.pi/n+winkel0
        for x,q in prof: P.append((x,q*math.cos(a),q*math.sin(a)))
    for i in range(n):
        j=(i+1)%n
        for a in range(k-1): A,B,C,D=i*k+a,i*k+a+1,j*k+a+1,j*k+a; T+=[[A,B,C],[A,C,D]]
    P=np.array(P); w=P[np.array(T)]; n0=np.cross(w[:,1]-w[:,0],w[:,2]-w[:,0]); ok=np.linalg.norm(n0,axis=1)>1e-10; T=np.array(T)[ok]
    R=rot(*r); 
    if achse=='z': R=R@rot(0,-math.pi/2,0)
    if achse=='y': R=R@rot(0,0,math.pi/2)
    lege(m,P,T,R,pos,sp,winkel,innen=innen)
def platte(m,P,tief,pos=(0,0,0),r=(0,0,0),loecher=(),sp=False,fase=0,innen=None,ruecken=True):
    "Vieleck (x,y) mit Löchern, Dicke nach -z"
    P=np.array(P,float)
    if sum(P[i-1][0]*P[i][1]-P[i][0]*P[i-1][1] for i in range(len(P)))<0: P=P[::-1]
    R=[P]+[np.array(l,float) for l in loecher]; V=np.concatenate(R); F=[];o=0
    for q in R: F.append(list(range(o,o+len(q)))); o+=len(q)
    H=[Vector(v) for v in V]; E=[(f[i],f[(i+1)%len(f)]) for f in F for i in range(len(f))]
    v,e,t,*_=delaunay_2d_cdt(H,E,[],1,1e-7); v=np.array([tuple(x) for x in v]); t=np.array([f for f in t]); M=v[t].mean(1); k=np.ones(len(t),bool)
    from schnitt import sdf
    k&=sdf(P,M[:,0],M[:,1])<0
    for l in R[1:]: k&=sdf(l,M[:,0],M[:,1])>0
    t=t[k]; e1=v[t[:,1]]-v[t[:,0]]; e2=v[t[:,2]]-v[t[:,0]]; A=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]; t[A<0]=t[A<0][:,::-1]; n=len(v); Q=[np.c_[v,0*v[:,0]]];T=[t]
    if ruecken: Q.append(np.c_[v,0*v[:,0]-tief]);T.append(t[:,::-1]+n)
    o=sum(map(len,Q))
    for i,q in enumerate(R):
        s=sum(q[j-1][0]*q[j][1]-q[j][0]*q[j-1][1] for j in range(len(q)))
        if (s<0)==(i==0): q=q[::-1]
        m2=len(q); W=np.r_[np.c_[q,np.zeros(m2)],np.c_[q,np.full(m2,-tief)]]; Q.append(W); T.append(np.array([x for a in range(m2) for b in [(a+1)%m2] for x in([o+a,o+a+m2,o+b+m2],[o+a,o+b+m2,o+b])])); o+=2*m2
    lege(m,np.concatenate(Q),np.concatenate(T),rot(*r),pos,sp)
def kugel(m,rad,pos,a=18,b=10,r=(0,0,0),von=0,bis=math.pi,sp=False):
    P=[];T=[]
    for i in range(b+1):
        t=von+(bis-von)*i/b
        for j in range(a): q=j*2*math.pi/a; P.append((math.sin(t)*math.cos(q)*rad[0],math.cos(t)*rad[1],math.sin(t)*math.sin(q)*rad[2]))
    for i in range(b):
        for j in range(a): k=(j+1)%a; A,B,C,D=i*a+j,i*a+k,i*a+a+k,i*a+a+j; T+=[[A,B,C],[A,C,D]]
    P=np.array(P);T=np.array(T); w=P[T]; T=T[np.linalg.norm(np.cross(w[:,1]-w[:,0],w[:,2]-w[:,0]),axis=1)>1e-12]; lege(m,P,T,rot(*r),pos,sp,80)
kreis=lambda x,y,r,n=10,f=1: [(x+r*math.cos(i*2*math.pi/n),y+r*f*math.sin(i*2*math.pi/n)) for i in range(n)]
