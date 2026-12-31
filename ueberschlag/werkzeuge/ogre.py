import struct,sys,json,base64,glob,os
import numpy as np
SZ={0:4,1:8,2:12,3:16,4:4,6:4,8:8,9:4,10:4,11:4,30:4,31:4,32:8,33:4,34:8,35:4,36:8}
def parse(fn):
    b=open(fn,'rb').read();u16=lambda p:struct.unpack_from('<H',b,p)[0];u32=lambda p:struct.unpack_from('<I',b,p)[0]
    o=b.index(b'\n',2)+1;o=b.index(b'\n',o+6)+2;subs=[]
    while o<len(b)-6 and u16(o)==0x4000:
        end=o+u32(o+2);r=b.index(b'\n',o+6)+1;mat=b[o+6:r-1].decode();r+=1+2*b[r];r+=1
        assert u16(r)==0x4300;s=r+6;ni=u32(s);w=b[s+4];s+=5
        idx=np.frombuffer(b,'<u4' if w else '<u2',ni,s).astype(np.uint32);s+=ni*(4 if w else 2)
        assert u16(s)==0x4330,hex(u16(s));n=u32(s+6);ns=b[s+10];q=s+11
        assert u16(q)==0x4331;k=q+6;decl=[]
        for _ in range(ns):
            c=b[k];k+=1;decl.append([(b[k+2*j],b[k+2*j+1]) for j in range(c)]);k+=2*c
        g={}
        for _ in range(ns):
            assert u16(k)==0x4332;src,vs=b[k+6],b[k+7];d=k+8;off=0
            for t,sem in decl[src]:
                ar=lambda m,dt:np.ndarray((n,m),dt,b,d+off,(vs,np.dtype(dt).itemsize)).astype('f8')
                if sem==1:g['p']=ar(3,'<f2' if t==36 else '<f4')
                elif sem==7 and 't' not in g:g['t']=ar(2,'<f2' if t in(35,36) else '<f4')
                elif sem==4:
                    if t==32:
                        x,y,z,ww=(ar(4,'<i2')/32767).T;g['n']=np.stack([1-2*y*y-2*z*z,2*x*y+2*ww*z,2*x*z-2*ww*y],1)
                    else:g['n']=ar(3,'<f4')
                off+=SZ[t]
            k+=u32(k+2)
        subs.append((mat,idx,g));o=end
    return subs
if __name__=='__main__':
    enc=lambda a,t:base64.b64encode(a.astype(t).tobytes()).decode()
    for c in sys.argv[1:]:
        out=[]
        for f in sorted(glob.glob(f'../sr/data/cars/{c}/*.mesh')):
            part=os.path.basename(f)[len(c)+1:-5]
            for m,i,g in parse(f):
                p=g['p']; out.append(dict(part=part,mat=m,tri=len(i)//3,p=enc(p,'<f4'),n=enc(g['n'],'<f4') if 'n' in g else None,t=enc(g['t'][:,:2],'<f4') if 't' in g else None,i=enc(i,'<u4')))
                print(c,part,m,len(i)//3,p.min(0).round(2),p.max(0).round(2))
        json.dump(out,open(c+'.json','w'))
