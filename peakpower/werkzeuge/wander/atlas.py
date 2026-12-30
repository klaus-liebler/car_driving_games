# Farbbilder je Figur zu einem Atlas: Körper 1024, Kopf 512, Haare mit Alpha 512x448, darunter Stoffmuster für den Rucksack
from PIL import Image
import numpy as np
F=[('w1','f004',(150,62,34)),('w2','f012',(38,92,104)),('w3','f013',(166,46,40)),('m1','m009',(74,84,52)),('m2','m022' ,(196,98,26)),('m3','m112',(44,66,112))]
import glob,json,os
r=np.random.default_rng(4)
for n,k,sack in F:
    A=Image.new('RGBA',(1536,1024),(90,80,70,255));o=lambda t:Image.open(f'/root/rb/d/{k}_{t}_color.tga')
    A.paste(o('body').convert('RGB').resize((1024,1024),Image.LANCZOS),(0,0));A.paste(o('head').convert('RGB').resize((512,512),Image.LANCZOS),(1024,0))
    if os.path.exists(f'/root/rb/d/{k}_opacity_color.tga'):
        q=o('opacity').convert('RGBA');a=np.array(q).astype(float);w=a[...,3:]/255;c=(a[...,:3]*w).sum((0,1))/max(1,w.sum());a[...,:3]=np.where(w>.02,a[...,:3],c);A.paste(Image.fromarray(a.astype('uint8')).resize((512,448),Image.LANCZOS),(1024,512))
    # acht Stoffe: Sack hell/dunkel, Gurt, Matte, Flasche, Schnalle, Deckel, Naht
    C=[sack,tuple(int(v*.72) for v in sack),(38,40,44),(94,112,78),(168,176,182),(20,20,22),tuple(int(v*.85+14) for v in sack),(200,196,184)]
    for i,c in enumerate(C):
        y,x=np.mgrid[0:64,0:64];m=((x//2+y//2)%2)*7-3+r.normal(0,5,(64,64));A.paste(Image.fromarray(np.clip(np.array(c)[None,None]+m[...,None],0,255).astype('uint8')),(1024+i*64,960))
    A.save(f'/root/spiel/assets/fig_{n}.webp',quality=82,alpha_quality=70,method=6);A.resize((768,512),Image.LANCZOS).save(f'/root/spiel/assets/klein/fig_{n}.webp',quality=78,alpha_quality=60,method=6);A.resize((768,512)).save(f'/tmp/w/atlas_{n}.png')

for n,k in [('kuh1','cow_brown'),('kuh2','cow_black'),('schaf1','sheep_white'),('ziege1','goat_brown'),('ziege2','goat_white'),('hund1','shepherd_dog'),('hund2','beagle')]:
    i=Image.open(f'/root/rb/t/{k}_color.tga').convert('RGB');s=768 if n[0]=='h' else 1024
    i.resize((s,s),Image.LANCZOS).save(f'/root/spiel/assets/fig_{n}.webp',quality=80,method=6);i.resize((384,384),Image.LANCZOS).save(f'/root/spiel/assets/klein/fig_{n}.webp',quality=78,method=6)
