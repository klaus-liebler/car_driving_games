# Flächen entlang von Umrissen schneiden (Abstandsfunktionen), Fugen mit Fase, Mulden
import numpy as np
def rund(P,r=.02,n=7):
    "Vieleck mit ausgerundeten Ecken; Punkt darf eigenen Halbmesser haben"
    Q=[];m=len(P)
    for i in range(m):
        a,b,c=[np.array(P[(i+k)%m][:2],float) for k in(-1,0,1)]; R=P[i][2] if len(P[i])>2 else r; u=a-b;v=c-b;lu=np.linalg.norm(u);lv=np.linalg.norm(v);u/=lu;v/=lv
        w=np.arccos(np.clip(u@v,-1,1)); l=min(R/np.tan(w/2) if w<3.1 else 0,lu*.48,lv*.48)
        if l<1e-4: Q.append(b); continue
        for t in np.linspace(0,1,n): Q.append((b+u*l)*(1-t)**2+2*b*t*(1-t)+(b+v*l)*t*t)
    return np.array(Q)
def sdf(P,x,y):
    "Abstand zum Vieleck, innen negativ"
    d=np.full(x.shape,1e9); s=np.ones(x.shape); n=len(P)
    for i in range(n):
        ax,ay=P[i];bx,by=P[i-1]; ex,ey=bx-ax,by-ay; wx,wy=x-ax,y-ay; t=np.clip((wx*ex+wy*ey)/(ex*ex+ey*ey+1e-12),0,1); d=np.minimum(d,(wx-ex*t)**2+(wy-ey*t)**2)
        a=y>=ay;b=y<by;c=ex*wy>ey*wx; f=(a&b&c)|(~a&~b&~c); s=np.where(f,-s,s)
    return s*np.sqrt(d)
class Netz:
    def __init__(o,P,n,T,A): o.P,o.n,o.T,o.A=P.astype(float),n.astype(float),T.astype(np.int64),{k:np.asarray(v) for k,v in A.items()}; o.fix=np.zeros(len(P),bool)   # A: Werte je Dreieck
    def schneide(o,fn,wo=None):
        "trennt Dreiecke entlang fn = 0; wo: Maske je Punkt"
        m=np.ones(len(o.P),bool) if wo is None else wo(o.P); f=np.ones(len(o.P)); f[m]=fn(o.P[m]); nah=m[o.T].all(1)|(m[o.T].sum(1)==2); Tn=o.T[nah]; rest=np.where(~nah)[0]; E=np.concatenate([Tn[:,[0,1]],Tn[:,[1,2]],Tn[:,[2,0]]]); E.sort(1); a,b=E.T; k=m[a]&m[b]&(f[a]*f[b]<0); E=E[k]; E=E[np.unique(E[:,0]*(len(o.P)+1)+E[:,1],return_index=True)[1]]; a,b=E.T; t=f[a]/(f[a]-f[b])
        for i,q in((a,t),(b,1-t)):    # dicht neben einem Punkt: Punkt auf die Linie ziehen
            z=(q<.2)&~o.fix[i]
            if z.any():
                j=i[z]; c=o.P[a[z]]+(o.P[b[z]]-o.P[a[z]])*t[z,None]; fest=f[j]!=0; o.P[j[fest]]=c[fest]; f[j]=0
        o.fix|=m&(f==0); k=f[a]*f[b]<0; a,b=a[k],b[k]; o.fix=np.concatenate([o.fix,np.ones(len(a),bool)]); t=(f[a]/(f[a]-f[b]))[:,None]; n0=len(o.P); o.P=np.concatenate([o.P,o.P[a]*(1-t)+o.P[b]*t]); n=o.n[a]*(1-t)+o.n[b]*t; o.n=np.concatenate([o.n,n/np.linalg.norm(n,axis=1)[:,None]])
        M=n0+1; ek=a*M+b; od=np.argsort(ek); ek=ek[od]; neu=n0+od
        def mitte(p,q):
            key=np.minimum(p,q)*M+np.maximum(p,q); i=np.searchsorted(ek,key); i=np.minimum(i,max(len(ek)-1,0)); return np.where(ek[i]==key,neu[i],-1) if len(ek) else np.full(len(p),-1)
        T=Tn; nr=np.where(nah)[0]; e=np.stack([mitte(T[:,i],T[:,(i+1)%3]) for i in range(3)],1); z=(e>=0).sum(1); aus=[o.T[rest],T[z==0]];wer=[rest,nr[z==0]]
        for i in range(3):
            j=np.where((z==1)&(e[:,i]>=0))[0]; A,B,C=T[j,i],T[j,(i+1)%3],T[j,(i+2)%3];X=e[j,i]; aus+=[np.stack([A,X,C],1),np.stack([X,B,C],1)];wer+=[nr[j]]*2
            j=np.where((z==2)&(e[:,i]<0))[0]; A,B,C=T[j,i],T[j,(i+1)%3],T[j,(i+2)%3];Y=e[j,(i+1)%3];Z=e[j,(i+2)%3]; aus+=[np.stack([C,Z,Y],1),np.stack([A,B,Y],1),np.stack([A,Y,Z],1)];wer+=[nr[j]]*3
        assert not (z==3).any(); o.T=np.concatenate(aus); w=np.concatenate(wer); o.A={k:v[w] for k,v in o.A.items()}; return o
    def teile(o,wo):
        "Kanten im Bereich wo halbieren (feiner machen)"
        m=wo(o.P); T=o.T; E=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); E.sort(1); M=len(o.P)+1; E=E[m[E[:,0]]&m[E[:,1]]]; E=E[np.unique(E[:,0]*M+E[:,1],return_index=True)[1]]; ek=E[:,0]*M+E[:,1]; n0=len(o.P); a,b=E.T; o.P=np.concatenate([o.P,(o.P[a]+o.P[b])/2]); n=o.n[a]+o.n[b]; o.n=np.concatenate([o.n,n/np.linalg.norm(n,axis=1)[:,None]]); o.fix=np.zeros(len(o.P),bool)
        def mi(p,q): k=np.minimum(p,q)*M+np.maximum(p,q); i=np.minimum(np.searchsorted(ek,k),len(ek)-1); return np.where(ek[i]==k,n0+i,-1)
        e=np.stack([mi(T[:,i],T[:,(i+1)%3]) for i in range(3)],1); z=(e>=0).sum(1); aus=[T[z==0]];wer=[np.where(z==0)[0]]
        j=np.where(z==3)[0]; A,B,C=T[j].T; X,Y,Z=e[j].T; aus+=[np.stack(q,1) for q in((A,X,Z),(X,B,Y),(Z,Y,C),(X,Y,Z))]; wer+=[j]*4
        for i in range(3):
            j=np.where((z==1)&(e[:,i]>=0))[0]; A,B,C=T[j,i],T[j,(i+1)%3],T[j,(i+2)%3];X=e[j,i]; aus+=[np.stack([A,X,C],1),np.stack([X,B,C],1)];wer+=[j,j]
            j=np.where((z==2)&(e[:,i]<0))[0]; A,B,C=T[j,i],T[j,(i+1)%3],T[j,(i+2)%3];Y=e[j,(i+1)%3];Z=e[j,(i+2)%3]; aus+=[np.stack([C,Z,Y],1),np.stack([A,B,Y],1),np.stack([A,Y,Z],1)];wer+=[j]*3
        o.T=np.concatenate(aus); w=np.concatenate(wer); o.A={k:v[w] for k,v in o.A.items()}; return o
    def mitte(o): return o.P[o.T].mean(1)
    def teil(o,k):
        T=o.T[k]; u,i=np.unique(T,return_inverse=True); return Netz(o.P[u],o.n[u],i.reshape(-1,3),{a:v[k] for a,v in o.A.items()})
    def rand(o):
        "gerichtete Randkanten"
        E=np.concatenate([o.T[:,[0,1]],o.T[:,[1,2]],o.T[:,[2,0]]]); M=len(o.P)+1; k=E[:,0]*M+E[:,1]; r=E[:,1]*M+E[:,0]; return E[~np.isin(k,r)]
def kranz(N,E,tief,richt=None):
    "Wand vom Rand E nach innen; gibt Punkte, Dreiecke"
    u,i=np.unique(E,return_inverse=True); i=i.reshape(-1,2); P=N.P[u]; d=-N.n[u] if richt is None else np.broadcast_to(richt,P.shape); Q=P+d*tief; m=len(u); a,b=i.T; return np.concatenate([P,Q]),np.concatenate([np.stack([b,a,a+m],1),np.stack([b,a+m,b+m],1)])
