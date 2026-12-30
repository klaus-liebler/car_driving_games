import numpy as np,sys
from PIL import Image
f,n,o=sys.argv[1],int(sys.argv[2]),sys.argv[3];d=float(sys.argv[4]);h=np.fromfile(f,np.float32).reshape(n,n)[::-1]
gy,gx=np.gradient(h,d);gy=-gy;s=np.hypot(gx,gy);L=np.array([-.6,.6,.55]);L=L/np.linalg.norm(L);nz=1/np.sqrt(1+s*s);sh=np.clip((-gx*L[0]-gy*L[1]+L[2])*nz,0,1)
c=np.stack([sh*200+30]*3,-1);t=(h-h.min())/(h.max()-h.min());c*=np.stack([.75+.25*t,.9-.05*t,.6+.4*t],-1);c[s>.62]*=[1.15,.7,.7]
if len(sys.argv)>5:
  a=np.fromfile(sys.argv[5],np.float32).reshape(n,n)[::-1];c[a>700]=[40,120,220]
print('Neigung Median',np.median(s),'p90',np.percentile(s,90),'>0.62',(s>.62).mean());Image.fromarray(np.clip(c,0,255).astype(np.uint8)).resize((1050,1050)).save(o,quality=88)
