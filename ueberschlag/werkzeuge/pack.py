import numpy as np,os
from PIL import Image,ImageFilter
O='/root/game/assets/';os.makedirs(O,exist_ok=True)
# Bäume/Gras: Farbe in transparente Ränder ausdehnen
for n in ['trees1','trees2','grass']:
    c=Image.open(f'{n}_c.png').convert('RGBA');nm=Image.open(f'{n}_n.png').convert('RGBA')
    def bleed(im,bg):
        a=np.asarray(im).astype(np.float32);al=a[...,3:]/255;rgb=a[...,:3]
        acc=rgb*(al>.5);w=(al>.5).astype(np.float32);out=acc.copy();ow=w.copy()
        for r in (2,6,18,50):
            f=lambda x:np.stack([np.asarray(Image.fromarray(x[...,i].clip(0,255).astype(np.uint8)).filter(ImageFilter.BoxBlur(r))) for i in range(x.shape[2])],-1).astype(np.float32)
            bw=f(w*255)/255;b=f(acc)/np.maximum(bw,1e-4);m=(ow<.5)&(bw>.02);out=np.where(m,b,out);ow=np.where(m,1,ow)
        return np.where(ow>.5,out,bg)
    al=np.asarray(c)[...,3]
    col=np.dstack([bleed(c,np.array([70,80,50])),al]).clip(0,255).astype(np.uint8)
    Image.fromarray(col).save(O+n+'.webp',quality=86,method=6,exact=True)
    Image.fromarray(bleed(nm,np.array([128,128,255])).clip(0,255).astype(np.uint8)).save(O+n+'_n.webp',quality=80)
# Himmel: obere Hälfte plus Rand, umkehrbar gestaucht
W={'belfast_sunset_puresky':('heide',1.6),'table_mountain_2_puresky':('salz',.55),'kloppenheim_02_puresky':('nacht',.5)}
for n,(o,w) in W.items():
    a=np.load(f'h/{n}.npy').astype(np.float32);a=np.nan_to_num(a,posinf=6e4)
    a=a[:1088];s=np.sqrt(a/(a+w));Image.fromarray((s*255+.5).clip(0,255).astype(np.uint8)).save(O+'sky_'+o+'.webp',quality=88)
    H=np.load(f'h/{n}.npy')[980:1015].astype(np.float32);print(o,'Horizont',np.minimum(H,5).mean((0,1)),'Zenit',np.minimum(a[:300],5).mean((0,1)))
T={'asphalt_02':'asphalt','concrete_wall_008':'beton','withered_grass':'wiese_a','sparse_grass':'wiese_c','leafy_grass':'wiese_b','mud_cracked_dry_03':'salz','rock_face_03':'fels'}
for n,o in T.items():
    d=Image.open(f't/{n}_Diffuse.jpg').convert('RGB');print(o,np.asarray(d).reshape(-1,3).mean(0))
    d.save(O+o+'.webp',quality=82);Image.open(f't/{n}_nor_gl.jpg').convert('RGB').save(O+o+'_n.webp',quality=78)
for n in ['rock_moss_set_01','namaqualand_boulder_02']:
    Image.open(f'm/{n}/textures/{n}_diff_1k.jpg').save(O+('stein_a' if 'moss' in n else 'stein_b')+'.webp',quality=82);Image.open(f'm/{n}/textures/{n}_nor_gl_1k.jpg').convert('RGB').save(O+('stein_a' if 'moss' in n else 'stein_b')+'_n.webp',quality=78)
