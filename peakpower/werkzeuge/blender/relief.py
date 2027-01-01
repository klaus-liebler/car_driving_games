# Feine Formen auf der Unterteilungsfläche: Haubendom, Falze und Absätze an Front und Heck (Verschiebung entlang der Normalen)
import numpy as np
from schnitt import *
from teile import HAUBE,SCHLITZ,MASKE,GITTER,LEUCHTE,RUECK,NUMMER,q_v
st=lambda d,w: (lambda t:t*t*(3-2*t))(np.clip(d/w+.5,0,1))
YK=lambda x:np.interp(x,[0,.40,.58,.70,.80,.92],[.222,.222,.245,.342,.375,.40]); DOM=lambda z:np.interp(z,[1.0,1.5,2.0,2.25],[.47,.40,.30,.24])
# Linien, an denen das Netz geschnitten wird, damit die Kanten beim Vereinfachen gerade bleiben: (Abstand, Bereich, halbe Breite)
KANTEN=[(lambda P:sdf(MASKE,P[:,0],P[:,1]),lambda P:(P[:,2]>1.96)&(P[:,1]>.20)&(P[:,1]<.47)&(P[:,0]<.6),.024),(lambda P:P[:,1]-YK(P[:,0]),lambda P:(P[:,2]>1.94)&(P[:,1]>.18)&(P[:,1]<.44),.014),
 (lambda P:P[:,0]-DOM(P[:,2]),lambda P:(P[:,1]>.5)&(P[:,2]>.95)&(P[:,2]<2.24)&(P[:,0]<.6),.023),
 (lambda P:P[:,1]-.667,lambda P:(P[:,2]<-1.95)&(P[:,1]>.645)&(P[:,1]<.69),.014),(lambda P:P[:,1]-.600,lambda P:(P[:,2]<-1.95)&(P[:,1]>.57)&(P[:,1]<.63),.015),(lambda P:P[:,1]-np.interp(P[:,0],[0,.45,.80],[.262,.262,.33]),lambda P:(P[:,2]<-1.95)&(P[:,1]>.23)&(P[:,1]<.37),.014)]
def relief(P):
    x,y,z=abs(P[:,0]),P[:,1],P[:,2]; h=np.zeros(len(P))
    vorn=st(z-1.99,.10)*st(.60-y,.12); heck=st(-z-2.02,.14)
    ob=st(y-.50,.03)*st(z-.80,.10)
    # Haube: liegt 5 mm höher als der Rand, Dom in der Mitte mit klaren Kanten, Kehle daneben
    hb=sdf(HAUBE,x,z); h+=.006*(1-st(hb,.008))*ob
    dom=np.interp(z,[1.0,1.5,2.0,2.25],[.47,.40,.30,.24]); d=x-dom; lang=st(2.16-z,.20)*st(z-1.0,.16)*ob; h+=.016*(1-st(d,.030))*lang; h-=.007*np.exp(-((d-.035)/.022)**2)*lang
    # Stoßstange: Kante über der ganzen Breite, darunter deutlich zurückgesetzt
    yk=np.interp(x,[0,.40,.58,.70,.80,.92],[.222,.222,.245,.342,.375,.40]); d=y-yk; h-=.024*(1-st(d,.014))*vorn
    # Nase: geschlossenes, flach eingelassenes Feld hinter den Zusatzscheinwerfern
    h-=.011*(1-st(sdf(MASKE,x,y),.016))*vorn
    # Scheinwerfer: die Umgebung wölbt sich weich vor; die Blechkante selbst entsteht in wagen.py
    q=sdf(LEUCHTE,q_v(np.c_[x,y,z]),y); h+=.010*(1-st(q-.045,.09))*(z>1.45)*st(x-.42,.10)*st(y-.35,.05)
    # Heck: Leuchtenband liegt unter einer überstehenden Kante, Fläche darunter zurückgesetzt, Falz an der Kennzeichenmulde
    d=y-.667; h+=.014*np.exp(-np.maximum(d,0)/.05)*st(d,.014)*heck; h-=.012*(1-st(y-.600,.016))*st(y-.30,.02)*heck; d=y-np.interp(x,[0,.45,.80],[.262,.262,.33]); h+=.014*(1-st(d,.014))*heck*st(y-.12,.08)
    return h
def anwenden(N):
    "Front und Heck feiner teilen, verschieben, Normalen neu"
    f=lambda P:((P[:,2]>1.50)&(P[:,1]>-.03))|((P[:,2]>.85)&(P[:,1]>.5)&(P[:,0]<.72))|((P[:,2]<-1.86)&(P[:,1]>.1)&(P[:,1]<.78))
    g=lambda P:((P[:,2]>1.86)&(P[:,1]>.15)&(P[:,1]<.50))|((P[:,2]>1.5)&(P[:,1]>.36)&(P[:,1]<.66)&(P[:,0]>.5))|((P[:,2]<-1.9)&(P[:,1]>.55)&(P[:,1]<.73))
    N.teile(f); N.teile(g)
    for f_,wo,b in KANTEN:
        for d in(-b,b): N.schneide(lambda P:f_(P)-d,wo)
    M=N.mitte(); N.A['grat']=np.zeros(len(M),int)
    for f_,wo,b in KANTEN: N.A['grat'][wo(M)&(abs(f_(M))<b)]=2
    h=relief(N.P); m=abs(h)>1e-7; N.P=N.P+N.n*h[:,None]; N.P[abs(N.P[:,0])<1e-5,0]=0
    w=np.cross(N.P[N.T[:,1]]-N.P[N.T[:,0]],N.P[N.T[:,2]]-N.P[N.T[:,0]]); n=np.zeros_like(N.P)
    for i in range(3): np.add.at(n,N.T[:,i],w)
    n[N.P[:,0]==0,0]=0; n/=np.linalg.norm(n,axis=1)[:,None]+1e-15
    for _ in range(3):    # Normalen glätten: ruhige Spiegelungen an den Kanten
        q=n.copy()
        for i in range(3): np.add.at(q,N.T[:,i],(n[N.T[:,(i+1)%3]]+n[N.T[:,(i+2)%3]])*.25)
        q[N.P[:,0]==0,0]=0; n=q/(np.linalg.norm(q,axis=1)[:,None]+1e-15)
    n*=np.sign((n*N.n).sum(1))[:,None]; k=f(N.P); N.n[k]=n[k]; return N
