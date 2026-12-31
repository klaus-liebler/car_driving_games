# 1-m-Höhen für die ganze Strecke in Streifen, parallel
import sys,os,numpy as np,rasterio
from concurrent.futures import ProcessPoolExecutor as P
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_origin
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MULTIRANGE='YES',GDAL_HTTP_MAX_RETRY='4',GDAL_CACHEMAX='256')
d=np.load('/root/pass/strasse.npz');X,Y=d['X'],d['Y'];i0=len(X)-1-3998;X,Y=X[i0-60:],Y[i0-60:]
E0=int(X.min())-1100;E1=int(X.max())+1100;N0=int(Y.min())-1100;N1=int(Y.max())+1100;W=E1-E0;H=N1-N0
U='/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/CO_ArapahoRooseveltPikeNF_D23/TIFF/USGS_1M_13_%s_CO_ArapahoRooseveltPikeNF_D23.tif'
def f(q):
    a,h=q;out=np.full((h,W),np.nan,'f4')
    for t in('x49y431','x49y430','x50y431','x50y430','x48y431','x48y430'):
        try:
            with rasterio.open(U%t) as s:
                b=s.bounds
                if b.top<N1-a-h or b.bottom>N1-a or b.right<E0 or b.left>E1: continue
                o=np.full((h,W),np.nan,'f4');reproject(rasterio.band(s,1),o,dst_transform=from_origin(E0,N1-a,1,1),dst_crs='EPSG:26913',dst_nodata=np.nan,resampling=Resampling.bilinear);out=np.where(np.isnan(out),o,out)
        except rasterio.errors.RasterioIOError as e: print(t,str(e)[:80],flush=True)
    print(a,np.isnan(out).sum(),flush=True);return a,out
if __name__=='__main__':
    print(W,H,E0,N1,flush=True);Z=np.lib.format.open_memmap('/root/pass20/dem.npy','w+','f4',(H,W))
    with P(4) as p:
        for a,o in p.map(f,[(a,min(1000,H-a)) for a in range(0,H,1000)]): Z[a:a+len(o)]=o
    Z.flush();np.savez('/root/pass20/ref.npz',E0=E0,N1=N1);print('fertig',np.nanmin(Z),np.nanmax(Z),np.isnan(Z).sum())
