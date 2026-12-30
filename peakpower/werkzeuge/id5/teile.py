# USD in Einzelteile zerlegen: Meter, Achsen wie im Spiel, Räder und Bremsen getrennt
from pxr import Usd,UsdGeom,UsdShade
import numpy as np,json
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
s=Usd.Stage.Open('/root/id5/x/scene.usdc');xc=UsdGeom.XformCache();K=1/183.2;CX=7.101
ZV,ZH,YR=151.8,-354.6,68.8;R=70.6
G={}
for p in s.Traverse():
    if not p.IsA(UsdGeom.Mesh): continue
    m=UsdGeom.Mesh(p);P=np.array(m.GetPointsAttr().Get(),float);M=np.array(xc.GetLocalToWorldTransform(p));W=(np.c_[P,np.ones(len(P))]@M)[:,:3]
    c=np.array(m.GetFaceVertexCountsAttr().Get());I=np.array(m.GetFaceVertexIndicesAttr().Get());assert (c==3).all();T=I.reshape(-1,3)
    n=m.GetNormalsAttr().Get()
    if n is None: n=UsdGeom.PrimvarsAPI(p).GetPrimvar('normals').Get()
    ip=m.GetNormalsInterpolation();N=np.array(n,float)@np.linalg.inv(M[:3,:3]).T;N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    if len(N)!=len(P): print(p.GetName(),ip,len(N),len(P));
    if np.linalg.det(M[:3,:3])<0: T=T[:,::-1]
    b=UsdShade.MaterialBindingAPI(p).ComputeBoundMaterial()[0].GetPrim().GetName();o=p.GetPath().pathString.split('/')[-3]
    # Zusammenhang über gleiche Punktlagen
    _,u=np.unique(W.round(3),axis=0,return_inverse=True);u=u.ravel();q=u[T];k=u.max()+1
    A=coo_matrix((np.ones(2*len(q)),(np.r_[q[:,0],q[:,1]],np.r_[q[:,1],q[:,2]])),(k,k));nc,l=connected_components(A,False);tl=l[q[:,0]]
    lv=l[u];teil=np.zeros(nc,int)
    r=np.full(len(W),9e9);
    for a,z in((1,ZV),(2,ZH)):
        d=np.hypot(W[:,2]-z,W[:,1]-YR);mx=np.zeros(nc);np.maximum.at(mx,lv,d);ax=np.full(nc,9e9);np.minimum.at(ax,lv,np.abs(W[:,0]-CX));sg=np.zeros(nc);np.add.at(sg,lv,np.sign(W[:,0]-CX));teil=np.where((mx<R)&(ax>105),a*10+(sg>0),teil)
    for t in np.unique(teil):
        f=T[teil[tl]==t]
        if not len(f): continue
        n0=b
        if b=='brake' and t: t=t+100
        G.setdefault((int(t),n0,o),[]).append((W,N,f))
out=[];B=open('/root/id5/roh.bin','wb');off=0;stat={}
for (t,b,o),L in G.items():
    for W,N,f in L:
        u,i=np.unique(f,return_inverse=True);P=((W[u]-[CX,0,0])*K).astype('<f4');n=N[u].astype('<f4');i=i.astype('<u4').ravel();B.write(P.tobytes()+n.tobytes()+i.tobytes());out.append(dict(t=t,m=b,o=o,nv=len(u),ni=len(i),off=off));off+=len(u)*24+len(i)*4;stat[(t,b)]=stat.get((t,b),0)+len(i)//3
json.dump(out,open('/root/id5/roh.json','w'));print(sorted(stat.items()))
