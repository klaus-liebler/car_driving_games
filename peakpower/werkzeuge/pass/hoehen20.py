# Ganze Strecke in Abschnitten: python3 -I hoehen20.py <Quelle mit strasse.npz> <Ziel mit dem.npy, ref.npz>   (dem.npy: 1-m-Höhen aus holen20.py)
# Eine Fahrbahnmitte für alles, danach sechs Kartenausschnitte, die sich an den Zwischenzeiten überlappen
import sys,os,json,numpy as np,rasterio
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_origin
from scipy.ndimage import gaussian_filter1d,map_coordinates
Q,O=sys.argv[1:3];os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR')
S='/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/';FQ=[S+'13/TIFF/current/%s/USGS_13_%s.tif'%(t,t) for t in('n39w106','n39w105','n40w106','n40w105')]
def hol(x0,y1,r,w,h,art=Resampling.bilinear):
    out=np.full((h,w),np.nan,'f4');tr=from_origin(x0,y1,r,r)
    for u in FQ:
        with rasterio.open(u) as q:
            a=np.full((h,w),np.nan,'f4');reproject(rasterio.band(q,1),a,dst_transform=tr,dst_crs='EPSG:26913',dst_nodata=np.nan,resampling=art);out=np.where(np.isnan(out),a,out)
    return out
R=np.load(O+'/ref.npz');E0,N1=int(R['E0']),int(R['N1']);D=np.load(O+'/dem.npy');n=np.isnan(D);print('Lücken',n.sum(),flush=True)
if n.any():
    # Lücken aus dem 10-m-Modell, am Rand auf gleiche Höhe gebracht
    G=hol(E0,N1,10,D.shape[1]//10+1,D.shape[0]//10+1);j,i=np.nonzero(n);D[j,i]=map_coordinates(G,[(j+.5)/10-.5,(i+.5)/10-.5],order=1,mode='nearest');print('10-m-Modell gegen Laserscan',np.nanmedian(np.abs(G[300:-300,50:-50][::7,::7]-D[3005:-3000:70,505:-500:70][:G[300:-300,50:-50][::7,::7].shape[0],:G[300:-300,50:-50][::7,::7].shape[1]])) if 0 else '')
def H(e,s): return map_coordinates(D,[s-.5,e-.5],order=1,mode='nearest')   # e: Meter östlich E0, s: Meter südlich N1
d=np.load(Q+'/strasse.npz');X,Y=d['X'],d['Y'];i0=len(X)-1-3998;X,Y=X[i0-34:]-E0,N1-Y[i0-34:]
def gl(x,z,s=2.):
    L=np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(z)))];t=np.arange(0,L[-1],s);return np.interp(t,L,x),np.interp(t,L,z)
x,z=gl(X,Y)
for runde in range(2):
    tx,tz=np.gradient(x),np.gradient(z);l=np.hypot(tx,tz);nx,nz=-tz/l,tx/l;of=np.arange(-7,7.01,.5);q=np.arange(-14,14.01,.5)
    P=np.array([H(x+nx*o,z+nz*o) for o in q]);G=np.abs(np.gradient(P,.5,axis=0));K=np.array([G[np.abs(q-o)<=3.2].mean(0) for o in of])+.004*np.abs(of)[:,None]
    m=len(x);C=K[:,0].copy();V=np.zeros((len(of),m),int);M=.12*np.abs(of[:,None]-of[None,:])**1.5
    for i in range(1,m): t=C[:,None]+M;V[:,i]=t.argmin(0);C=t.min(0)+K[:,i]
    k=C.argmin();o=np.zeros(m)
    for i in range(m-1,-1,-1): o[i]=of[k];k=V[k,i]
    o=gaussian_filter1d(o,3);print('Versatz Mittel %.2f Max %.2f'%(np.abs(o).mean(),np.abs(o).max()));x,z=x+nx*o,z+nz*o;x,z=gl(gaussian_filter1d(x,1.2,mode='nearest'),gaussian_filter1d(z,1.2,mode='nearest'))
hz=gaussian_filter1d(H(x,z),4,mode='nearest');n=len(x);A,B=75,n-26;st=np.diff(hz)/2;print('Punkte',n,'Start',hz[A],'Ziel',hz[B],'letzte 100 m',np.round(hz[-50::10],1),'Steigung max %.3f min %.3f'%(gaussian_filter1d(st,5).max(),gaussian_filter1d(st,5).min()))
# Schnitte so legen, dass die Straße überall möglichst weit vom Kartenrand bleibt
def teile(r):
    c=[A];g=2088-2*r
    while c[-1]<B:
        a=c[-1];b=a+1
        while b<=B and np.ptp(x[a:b+1])<=g and np.ptp(z[a:b+1])<=g: b+=1
        c.append(min(B,b-1))
    return c
r=next(r for r in range(300,60,-2) if len(teile(r))==7);
# Mit diesem Rand gibt es Spielraum: Schnitte per Suche ausgleichen, damit die Abschnitte ähnlich lang sind
g=2088-2*(r-14);c=teile(r)
for _ in range(60):
    for k in range(1,6):
        best=None
        for m in range(c[k-1]+300,c[k+1]-300,10):
            if any(np.ptp(v[a:b+1])>g for a,b in((c[k-1],m),(m,c[k+1])) for v in(x,z)): continue
            w=(m-c[k-1])**2+(c[k+1]-m)**2
            if best is None or w<best[0]: best=(w,m)
        if best: c[k]=best[1]
print('Rand',r-14,'m, Abschnitte km',[round((b-a)*2/1000,2) for a,b in zip(c,c[1:])],'Höhen',[int(hz[i]) for i in c])
rest=np.r_[np.cumsum(np.hypot(np.diff(x),np.diff(z))[::-1])[::-1],0];rest-=rest[B]
for k,(a,b) in enumerate(zip(c,c[1:])):
    P=O+'/%d'%(k+1);os.makedirs(P,exist_ok=True);XC=round((x[a:b+1].min()+x[a:b+1].max())/2);ZN=round((z[a:b+1].min()+z[a:b+1].max())/2)-1044;m=1393;t=np.arange(m)*1.5;gx,gz=np.meshgrid(t-1044+XC,t+ZN)
    h=sum(H((gx+u).ravel(),(gz+v).ravel()) for u in(-.4,.4) for v in(-.4,.4)).reshape(m,m)/4;basis=float(np.floor(hz[a]));(h-basis).astype('<f4').tofile(P+'/h.f32');fern={}
    for name,rr,mm in(('mitte',40,250),('weit',300,140)):
        f=hol(E0+XC-rr*mm/2,N1-ZN-1044+rr*mm/2,rr,mm,mm,Resampling.average);f=np.nan_to_num(f,nan=float(np.nanmin(f)));(f-basis).astype('<f4').tofile(P+'/%s.f32'%name);fern[name]=[rr,mm]
    # Straße auch vor und hinter dem Abschnitt, soweit sie noch auf der Karte liegt
    i0=a-75;i1=min(n,b+26);json.dump(dict(basis=basis,ab=75,bis=int(b-i0),rest=float(rest[b]),ost=E0+XC,nord=N1-ZN,fern=fern,weg=[[round(float(x[i]-XC),2),round(float(z[i]-ZN),2),round(float(hz[i])-basis,2)] for i in range(i0,i1)]),open(P+'/weg.json','w'));print(k+1,'Basis',basis,'Gelände',h.min(),h.max(),'m auf Karte',flush=True)
