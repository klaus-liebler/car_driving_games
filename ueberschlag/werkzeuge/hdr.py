import numpy as np,sys
from PIL import Image
def load(p):
    f=open(p,'rb');
    while True:
        l=f.readline()
        if l.strip()==b'': break
    h,w=[int(x) for x in f.readline().split()[1::2]]
    d=np.frombuffer(f.read(),np.uint8);o=np.zeros((h,w,4),np.uint8);i=0
    d=d.tobytes()
    for y in range(h):
        i+=4
        for c in range(4):
            x=0
            while x<w:
                n=d[i];i+=1
                if n>128: o[y,x:x+n-128,c]=d[i];i+=1;x+=n-128
                else: o[y,x:x+n,c]=np.frombuffer(d,np.uint8,n,i);i+=n;x+=n
    e=np.exp2(o[...,3].astype(np.float32)-136)[...,None]
    return o[...,:3].astype(np.float32)*e
n=sys.argv[1];a=load(f'/root/ph/h/{n}.hdr');H,W,_=a.shape
L=a.mean(2);y,x=np.unravel_index(L.argmax(),L.shape);up=a[:H//2]
print(n,a.shape,'sun u,v',x/W,y/H,'max',L.max(),'median',np.median(up),'horizon',a[H//2-20].mean(0))
np.save(f'/root/ph/h/{n}.npy',a.astype(np.float16))
m=np.median(up);Image.fromarray((np.clip(a*(.35/m),0,1)[::4,::4]**(1/2.2)*255).astype(np.uint8)).save(f'/root/ph/h/{n}.png')
