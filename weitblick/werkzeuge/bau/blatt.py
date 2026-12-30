import json,base64,random
import numpy as np
from PIL import Image,ImageEnhance
A='/root/spiel/assets/'
# Fassaden: Putz hell und farblos, Fenster behalten ihre Farbe
F=Image.new('RGB',(2048,512))
for i in range(4):
    a=np.asarray(Image.open(f'f_{i}.png').convert('RGB')).astype(float); mx=a.max(2);mn=a.min(2);sat=(mx-mn)/(mx+1); w=np.clip((sat-.18)/.12,0,1)[...,None]; wall=mx[w[...,0]>.9].mean(); put=np.repeat((mx/wall*222)[...,None],3,2)
    fen=a*np.array([1.05,1.08,1.12]); b=fen*(1-w)+put*w; F.paste(Image.fromarray(np.clip(b,0,255).astype('uint8')),(i*512,0))
F.save(A+'fassade.webp',quality=86)
# Laubbäume: Kronen dichter gesetzt, vier Ansichten
def krone(f,top): im=Image.open(f).convert('RGBA'); return im.crop((0,0,768,int(768*top)))
random.seed(4); S=Image.new('RGBA',(3072,768))
cfg=[('b_tree_small_02_0.png',.66,(.80,1.10,.62),9),('b_island_tree_01_0.png',.78,(.78,1.12,.66),8),('b_tree_small_02_1.png',.66,(.95,1.12,.55),9),('b_island_tree_02_0.png',.80,(.72,1.02,.70),8)]
for i,(f,t,c,n) in enumerate(cfg):
    im=Image.open(f).convert('RGBA'); bb=im.getbbox(); im=im.crop(bb); k=min(700/im.size[0],560/im.size[1]); im=im.resize((int(im.size[0]*k),int(im.size[1]*k))); W,H=im.size; Z=Image.new('RGBA',(768,768)); ox,oy=384-W//2,768-H; kr=im.crop((0,0,W,int(H*(.55 if 'small' in f else .6)))); ka=np.asarray(kr).astype(float); ka[...,3]*=np.clip((1-np.arange(ka.shape[0])/ka.shape[0])/.3+np.random.default_rng(3).normal(0,.25,ka.shape[:2]).T*0 if False else np.clip((1-np.arange(ka.shape[0])/ka.shape[0])/.35,0,1),0,1)[:,None]; ka[...,3]=np.where(ka[...,3]>np.random.default_rng(3).uniform(20,200,ka.shape[:2]),ka[...,3],0); kr=Image.fromarray(ka.astype('uint8'))
    for j in range(n):
        s=random.uniform(.5,.85); q=kr.resize((int(kr.size[0]*s),int(kr.size[1]*s))); q=q.transpose(0) if random.random()<.5 else q; q=q.rotate(random.uniform(-25,25),expand=True); a=random.uniform(0,6.28); r=random.uniform(0,1)**.5; x=384+np.cos(a)*r*170-q.size[0]/2; y=oy+kr.size[1]*.42+np.sin(a)*r*105-q.size[1]/2-20; d=.62+.45*j/n; q=Image.fromarray(np.clip(np.asarray(q).astype(float)*[d,d,d,1],0,255).astype('uint8')); Z.alpha_composite(q,(int(max(0,min(767-q.size[0],x))) if q.size[0]<767 else 0,int(max(0,y)))) if q.size[0]<767 else None
        if j==n//2: Z.alpha_composite(im,(ox,oy))
    z=np.asarray(Z).astype(float); z[...,:3]*=c; S.paste(Image.fromarray(np.clip(z*[1.25,1.25,1.25,1],0,255).astype('uint8')),(i*768,0))
S.save('laub.png')
# Farbe unter durchsichtigen Stellen auffüllen
a=np.asarray(S).astype(float); m=a[...,3:]/255; g=a[...,:3]*m; from PIL import ImageFilter
b=np.asarray(Image.fromarray(np.clip(g,0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(14))).astype(float); w=np.asarray(Image.fromarray((m[...,0]*255).astype('uint8')).filter(ImageFilter.GaussianBlur(14))).astype(float)[...,None]/255
fill=b/np.maximum(w,.02); fill=np.where(w>.02,fill,[52,66,30]); r=a[...,:3]*m+fill*(1-m); Image.fromarray(np.dstack([np.clip(r,0,255),a[...,3]]).astype('uint8')).save(A+'laub.webp',quality=84,exact=True)
# Verkehrsmodelle
R=json.load(open('verkehr_roh.json')); 
json.dump(R,open(A+'verkehr.json','w'),separators=(',',':'))
B=Image.new('RGB',(1280,512)); 
for i,n in enumerate(['brigadeiro','lampejo','rapadura','pudim','tractor']):
    im=Image.open(f'v_{n}.png').convert('RGB'); print(n,im.size); 
    im.save(A+f'v_{n}.webp',quality=90)
T=Image.new('RGB',(1536,700),(120,150,190)); s=S.resize((1536,384)); T.paste(s,(0,0),s); T.paste(F.resize((1200,300)),(0,390)); T.save('/tmp/b.png')
