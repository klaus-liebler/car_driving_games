# Netz -> assets/auto_kapriole.json: harte Kanten, Eckenschatten und Farben je Punkt
import bpy, pickle, json, base64, math, os, numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
T=pickle.load(open(os.environ.get('NETZ','/tmp/kapriole.pkl'),'rb'))
# Werkstoff -> Gruppe im Spiel, Farbe (linear)
W=dict(lack=('lack',1,1,1),dach=('dach',1,1,1),scheibe=('scheibe',1,1,1),chrom=('chrom',.9,.91,.92),spiegel=('chrom',.7,.76,.8),reflektor=('chrom',.85,.87,.9),matt=('metall',.5,.5,.5),alu=('metall',.6,.62,.64),felge=('metall',.66,.67,.69),
 dunkel=('matt',.012,.012,.014),fuge=('matt',.008,.006,.006),gummi=('matt',.022,.022,.024),matt_dunkel=('grill',1,1,1),kabel=('matt',.9,.25,.02),polster=('matt',.42,.29,.17),polster2=('matt',.48,.34,.21),innen=('matt',.25,.16,.09),innen2=('matt',.10,.06,.035),teppich=('matt',.12,.07,.04),reifen=('matt',.022,.022,.023),weiss=('matt',.74,.73,.69),
 licht=('licht',1,1,1),blinker=('blinker',1,1,1),rueck=('rueck',1,1,1),rueck_innen=('rueck',.55,.55,.55),leiste=('weissl',1,1,1),tagfahr=('weissl',1,1,1),ladelicht=('lade',1,1,1),bildschirm=('schirm',1,1,1))
OHNE={'scheibe','licht','weissl','lade','schirm','rueck','blinker'}
V=[];F=[];o=0
for m,P,t,h,g in T:
    if m in('scheibe','licht','schild','schrift','weissl'): continue
    if g=='body': V.append(P);F.append(t+o);o+=len(P)
    else:
        for x in(.79,-.79):
            for z in(1.473,-1.473): V.append(P*[1 if x>0 else -1,1,1]+[x,.345,z]);F.append(t+o);o+=len(P)
V=np.concatenate(V);F=np.concatenate(F); B=BVHTree.FromPolygons(V.tolist(),F.tolist())
n=20; k=np.arange(n)+.5; ph=k*2.39996; r=np.sqrt(k/n); H=np.stack([r*np.cos(ph),r*np.sin(ph),np.sqrt(1-k/n)],1)
def schatten(P,N,off):
    a=np.where(np.abs(N[:,[1]])<.9,[[0,1.,0]],[[1.,0,0]]); u=np.cross(a,N); u/=np.linalg.norm(u,axis=1)[:,None]; v=np.cross(N,u); R=u[:,None]*H[None,:,:1]+v[:,None]*H[None,:,1:2]+N[:,None]*H[None,:,2:]; S=P+off+N*.004; z=np.zeros(len(P))
    for i in range(len(P)):
        s=Vector(S[i])
        for d in R[i].tolist():
            h=B.ray_cast(s,d,.6)
            if h[0]: z[i]+=1-(h[3]/.6)
    return 1-z/n
G={};bilder=[]
for m,P,t,h,g in T:
    if m in('schild','schrift'): bilder.append([m,np.round(P,4).tolist()]); continue
    w=W[m]; me=bpy.data.meshes.new('x'); me.from_pydata(P.tolist(),[],t.tolist()); me.polygons.foreach_set('use_smooth',[True]*len(t)); me.set_sharp_from_angle(angle=math.radians(h)); c=np.zeros(len(me.loops)*3,np.float32); me.corner_normals.foreach_get('vector',c); c=c.reshape(-1,3); li=np.zeros(len(me.loops),int); me.loops.foreach_get('vertex_index',li)
    K=np.concatenate([np.round(P[li],5),np.round(c,2)],1); _,i,j=np.unique(K,axis=0,return_index=True,return_inverse=True); p=P[li][i]; q=c[i]; q=q/np.maximum(np.linalg.norm(q,axis=1)[:,None],1e-9); f=j.reshape(-1,3); f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
    ao=np.ones(len(p)) if w[0] in OHNE else schatten(p,q,np.zeros(3) if g=='body' else np.array([.79,.345,1.473])); ao=.18+.82*np.clip(ao,0,1)**1.3
    farb=np.round(np.clip(np.array(w[1:])[None]*ao[:,None],0,1)**(1/2.2)*255).astype(np.uint8); e=G.setdefault(g+'.'+w[0],[[],[],[],[],0]); e[0].append(p);e[1].append(q);e[2].append(farb);e[3].append(f+e[4]);e[4]+=len(p); bpy.data.meshes.remove(me)
b=lambda a:base64.b64encode(a.tobytes()).decode(); teile={}
for k,(p,q,c,f,nn) in G.items():
    p,q,c,f=map(np.concatenate,(p,q,c,f)); gr=int(nn>65535); teile[k]=dict(p=b(np.round(p*8000).astype('<i2')),n=b(np.round(q*127).astype('i1')),c=b(c),i=b(f.astype('<u4' if gr else '<u2')),b=gr); print(k,nn,len(f))
r=.345; aus=dict(r=r,wheels={a:[x,r,z] for a,x,z in(('WheelFrontL',.79,1.473),('WheelFrontR',-.79,1.473),('WheelRearL',.79,-1.473),('WheelRearR',-.79,-1.473))},parts=teile,bilder=bilder)
z=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/auto_kapriole.json'); json.dump(aus,open(z,'w'),separators=(',',':')); print(os.path.getsize(z))
