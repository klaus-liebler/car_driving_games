# Echtes Gelände für die Passstraße: USGS 3DEP (gemeinfrei), 1 m nah, 1/3 Bogensekunde fern. Straßenmitte aus OpenStreetMap, auf die Fahrbahn im Laserscan gerückt.
# Aufruf: python3 -I hoehen.py /root/pass     (braucht strasse.npz mit X, Y in EPSG:26913, je 5 m)
import sys,os,json,numpy as np,rasterio
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_origin
from scipy.ndimage import gaussian_filter1d,map_coordinates
O=sys.argv[1];os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR')
d=np.load(O+'/strasse.npz');X,Y=d['X'],d['Y'];i0=len(X)-1-3998;A,B=int(9.2*200),int(14.2*200);X,Y=X[i0+A-30:i0+B+40],Y[i0+A-30:i0+B+40]
XC=round((X.min()+X.max())/2);YN=round((Y.min()+Y.max())/2)+1044  # Welt: x = Ost - XC, z = YN - Nord, z läuft 0..2088 nach Süden
S='/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/';U=S+'1m/Projects/CO_ArapahoRooseveltPikeNF_D23/TIFF/USGS_1M_13_%s_CO_ArapahoRooseveltPikeNF_D23.tif'
def hol(src,x0,y1,r,w,h,crs='EPSG:26913',art=Resampling.bilinear):
    out=np.full((h,w),np.nan,'f4');tr=from_origin(x0,y1,r,r)
    for u in src:
        with rasterio.open(u) as q:
            a=np.full((h,w),np.nan,'f4');reproject(rasterio.band(q,1),a,dst_transform=tr,dst_crs=crs,dst_nodata=np.nan,resampling=art);out=np.where(np.isnan(out),a,out)
    return out
R=1.0;nah=hol([U%'x49y431',U%'x49y430',U%'x50y431',U%'x50y430'],XC-1064,YN+20,R,2128,2128);print('nah',nah.shape,np.isnan(nah).sum(),nah.min(),nah.max())
def H(x,z): return map_coordinates(nah,[(z+20)/R-.5,(x+1064)/R-.5],order=1,mode='nearest')
x,z=X-XC,YN-Y
def gl(x,z,s=2.):
    L=np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(z)))];t=np.arange(0,L[-1],s);return np.interp(t,L,x),np.interp(t,L,z)
x,z=gl(x,z)
for runde in range(2): # Fahrbahnmitte: ebenster Streifen quer zur Straße, entlang der Strecke stetig (dynamische Programmierung)
    tx,tz=np.gradient(x),np.gradient(z);l=np.hypot(tx,tz);nx,nz=-tz/l,tx/l;of=np.arange(-7,7.01,.5);q=np.arange(-14,14.01,.5)
    P=np.array([H(x+nx*o,z+nz*o) for o in q]);G=np.abs(np.gradient(P,.5,axis=0));K=np.array([[G[np.abs(q-(o))<=3.2].mean(0)] for o in of])[:,0,:]+.004*np.abs(of)[:,None]
    n=len(x);C=K[:,0].copy();V=np.zeros((len(of),n),int);M=.12*np.abs(of[:,None]-of[None,:])**1.5
    for i in range(1,n): t=C[:,None]+M;V[:,i]=t.argmin(0);C=t.min(0)+K[:,i]
    k=C.argmin();o=np.zeros(n)
    for i in range(n-1,-1,-1): o[i]=of[k];k=V[k,i]
    o=gaussian_filter1d(o,3);print('Versatz Mittel %.2f Max %.2f'%(np.abs(o).mean(),np.abs(o).max()));x,z=x+nx*o,z+nz*o;x,z=gl(gaussian_filter1d(x,1.2,mode='nearest'),gaussian_filter1d(z,1.2,mode='nearest'))
tx,tz=np.gradient(x),np.gradient(z);l=np.hypot(tx,tz);nx,nz=-tz/l,tx/l;P=np.array([H(x+nx*o,z+nz*o) for o in np.arange(-10,10.01,1)]);G=np.abs(np.diff(P,axis=0));br=np.array([sum(1 for _ in range(0)) for _ in x])
b=[]
for i in range(len(x)):
    r=[0,0]
    for s,e in((0,1),(1,-1)):
        k=0
        while k<9 and abs(P[10+e*(k+1),i]-P[10+e*k,i])<.16:k+=1
        r[s]=k
    b.append(sum(r))
print('Breite Median',np.median(b),'Quartile',np.percentile(b,[25,75]))
n=1393;g=np.arange(n)*1.5;gx,gz=np.meshgrid(g-1044,g);h=sum(H(gx+a,gz+c) for a in(-.4,.4) for c in(-.4,.4))/4
hz=gaussian_filter1d(H(x,z),4,mode='nearest');print('Straße',len(x)*2,'m, Höhen',hz[0],hz[-1],'Gelände',h.min(),h.max(),'x',x.min(),x.max(),'z',z.min(),z.max())
basis=float(np.floor(hz[int(150/2)]));(h-basis).astype('<f4').tofile(O+'/h.f32')
F=[S+'13/TIFF/current/%s/USGS_13_%s.tif'%(t,t) for t in('n39w106','n39w105','n40w106','n40w105')]
fern={}
for name,r,m in(('mitte',40,250),('weit',300,140)): # Kästen um die Kartenmitte
    a=hol(F,XC-r*m/2,YN-1044+r*m/2,r,m,m,art=Resampling.average);print(name,a.shape,np.isnan(a).sum(),np.nanmin(a),np.nanmax(a));a=np.nan_to_num(a,nan=float(np.nanmin(a)));(a-basis).astype('<f4').tofile(O+'/%s.f32'%name);fern[name]=[r,m]
json.dump(dict(basis=basis,xc=XC,yn=YN,fern=fern,weg=[[round(float(a),2),round(float(b),2),round(float(c)-basis,2)] for a,b,c in zip(x,z,hz)]),open(O+'/weg.json','w'))
