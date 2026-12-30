import numpy as np,sys
from PIL import Image,ImageFilter
sys.path.insert(0,'/root/test')
O='/root/spiel/assets/';T='/root/ph/t/'
def F(p,s=1024): return np.asarray(Image.open(p).convert('RGB').resize((s,s),Image.LANCZOS)).astype(np.float32)
def blur(a,r): 
    b=np.tile(a,(3,3,1)) if a.ndim==3 else np.tile(a,(3,3));h=a.shape[0]
    im=Image.fromarray(b.clip(0,255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r));return np.asarray(im).astype(np.float32)[h:2*h,h:2*h]
def flat(a,r=90,k=.8): # große Helligkeitsflecken herausnehmen, damit Kacheln nicht auffallen
    return a-(blur(a,r)-a.mean((0,1)))*k
def sat(a,s,m=(1,1,1),g=1): l=a.mean(2,keepdims=True);return (l+(a-l)*s)*np.array(m)*g
L={'wiese':('forrest_ground_01',lambda a:sat(flat(a),1.15,(.86,.98,.62),.86)),'wald':('forest_leaves_03',lambda a:sat(flat(a),.6,(1.02,.96,.86),1.15)),'geroell':('rock_ground',lambda a:sat(flat(a),.7,(1.02,1,.97),1.25)),
 'fels':('rock_face_03',lambda a:sat(flat(a,120,.6),.28,(1.,1.,1.),1.12)),'schnee':('snow_02',None),'eis':(None,None),'kies':('clean_pebbles',lambda a:sat(flat(a),.6,(.95,.97,.95),.72)),'schrofen':('aerial_rocks_02',lambda a:sat(flat(a,150,.5),.75,(1.,.98,.9),1.0))}
for o,(n,f) in L.items():
    if n:
        d=F(T+n+'_Diffuse.jpg');nm=F(T+n+'_nor_gl.jpg');h=F(T+n+'_Displacement.jpg')[...,0]
    if o=='schnee':
        g=d.mean(2);b=blur(d,40);d=np.maximum(d,b-6);d=d*0+ (d.mean(2,keepdims=True)-d.mean())*.9+np.array([232,236,241]);k=.6;nm=(nm-128)*k+128;h=blur(h,3)
    if o=='eis':
        rng=np.random.default_rng(4);S=1024;yy,xx=np.mgrid[0:S,0:S]
        def wor(n,seed):
            r=np.random.default_rng(seed);p=r.random((n,2))*S;d1=np.full((S,S),1e9,np.float32);d2=d1.copy()
            for q in p:
                dx=np.abs(xx-q[0]);dx=np.minimum(dx,S-dx);dy=np.abs(yy-q[1]);dy=np.minimum(dy,S-dy);D=np.hypot(dx,dy);d2=np.where(D<d1,d1,np.minimum(d2,D));d1=np.minimum(d1,D)
            return d2-d1,d1
        def fn(o,seed):
            r=np.random.default_rng(seed);a=r.normal(size=(S,S));f=np.fft.fft2(a);k=np.hypot(np.fft.fftfreq(S)[:,None],np.fft.fftfreq(S)[None])*S;k[0,0]=1;f*=k**-o;a=np.real(np.fft.ifft2(f));return (a-a.mean())/a.std()
        w=fn(1.9,1)*9;wx=lambda a:a[(yy+w.astype(int))%S,(xx+fn(1.9,2)*9).astype(int)%S]
        c1=wx(wor(26,3)[0]);c2=wx(wor(140,5)[0]);cl=fn(1.6,7);cr=np.exp(-c1/2.2)*.9+np.exp(-c2/1.1)*.4
        v=.52+.09*cl+cr*.5+np.clip(fn(1.1,9),0,3)*.03
        d=np.stack([70+150*v,138+100*v,172+76*v],-1).clip(0,250);h=128+18*cl-60*cr+fn(1.4,11)*6
        gx=np.roll(h,-1,1)-np.roll(h,1,1);gy=np.roll(h,-1,0)-np.roll(h,1,0);nm=np.stack([128-gx*1.1,128+gy*1.1,h],-1)
    elif f: d=f(d)
    h=(h-np.percentile(h,2))/(np.percentile(h,98)-np.percentile(h,2)+1e-3)*255
    print(o,d.mean((0,1)).round());Image.fromarray(d.clip(0,255).astype(np.uint8)).save(O+o+'.webp',quality=80,method=6)
    Image.fromarray(np.dstack([nm[...,0],nm[...,1],h]).clip(0,255).astype(np.uint8)).save(O+o+'_n.webp',quality=78,method=6)
def bleed(im,bg):
    a=np.asarray(im).astype(np.float32);al=a[...,3:]/255;rgb=a[...,:3];acc=rgb*(al>.5);w=(al>.5).astype(np.float32);out=acc.copy();ow=w.copy()
    for r in (2,6,18,50):
        f=lambda x:np.stack([np.asarray(Image.fromarray(x[...,i].clip(0,255).astype(np.uint8)).filter(ImageFilter.BoxBlur(r))) for i in range(x.shape[2])],-1).astype(np.float32)
        bw=f(w*255)/255;b=f(acc)/np.maximum(bw,1e-4);m=(ow<.5)&(bw>.02);out=np.where(m,b,out);ow=np.where(m,1,ow)
    return np.where(ow>.5,out,bg)
for n,o,k in (('tn','tanne_nah',(1,1,1)),('tf','tanne_fern',(1,1,1)),('kraut','kraut',(1.35,1.4,1.1))):
    i=Image.open('/root/ph/'+n+'.png').convert('RGBA');c=bleed(i,np.array([60,70,45]))
    if n=='kraut': c[:512]*=np.array(k)
    Image.fromarray(np.dstack([c,np.asarray(i)[...,3]]).clip(0,255).astype(np.uint8)).save(O+o+'.webp',quality=82,method=6,exact=True)
for n,o,s in (('rock_moss_set_01','moos',.75),('rock_moss_set_02','grau',.7),('namaqualand_boulder_03','block',.3),('dead_tree_trunk_02','stamm',.8),('tree_stump_01','stumpf',.8)):
    d=F(f'/root/ph/m/{n}/textures/{n}_diff_1k.jpg');Image.fromarray(sat(d,s).clip(0,255).astype(np.uint8)).save(O+o+'.webp',quality=80,method=6)
    Image.open(f'/root/ph/m/{n}/textures/{n}_nor_gl_1k.jpg').convert('RGB').save(O+o+'_n.webp',quality=76,method=6)
Image.fromarray(sat(F(T+'bark_brown_02_Diffuse.jpg',512),.6).clip(0,255).astype(np.uint8)).save(O+'rinde.webp',quality=80);Image.open(T+'bark_brown_02_nor_gl.jpg').convert('RGB').resize((512,512)).save(O+'rinde_n.webp',quality=78)
Image.fromarray(sat(F(T+'wooden_rough_planks_Diffuse.jpg',1024),.35,(1.05,.97,.88),1.05).clip(0,255).astype(np.uint8)).save(O+'bohlen.webp',quality=80);Image.open(T+'wooden_rough_planks_nor_gl.jpg').convert('RGB').save(O+'bohlen_n.webp',quality=76)
src=open('/mnt/project-files/ueberschlag/werkzeuge/hdr.py').read().split('n=sys.argv')[0];exec(src)
for n,o,w in (('kloofendal_48d_partly_cloudy_puresky','himmel_wolken',.6),('syferfontein_18d_clear_puresky','himmel_abend',.6),('autumn_field_puresky','himmel_klar',.6)):
    a=np.nan_to_num(load(f'/root/ph/h/{n}.hdr'),posinf=6e4);H,W,_=a.shape;l=a.mean(2);y,x=np.unravel_index(l.argmax(),l.shape);med=np.median(a[:H//2],axis=(0,1));w=float(med.mean())*1.5
    print(o,'Sonne u',x/W,'Höhe',90-y/H*180,'W',w,'Horizont',np.minimum(a[H//2-30:H//2],50).mean((0,1)),'med',med)
    a=a[:1088];s=np.sqrt(a/(a+w));Image.fromarray((s*255+.5).clip(0,255).astype(np.uint8)).save(O+o+'.webp',quality=86,method=6)
