# Zwei Tannenäste aus den gescannten Zweigen zusammensetzen
import numpy as np,random,math
from PIL import Image
d=Image.open('/root/ph/twig/diff.jpg').convert('RGB');a=Image.open('/root/ph/twig/alpha.jpg').convert('L');d.putalpha(a)
S=[]
for x0,y0,x1,y1,bx in ((315,405,665,795,490),(645,460,985,852,808),(668,40,962,376,828),(192,45,430,320,315)):
    c=d.crop((x0*2,y0*2,x1*2,y1*2));w=max(bx-x0,x1-bx)*2;q=Image.new('RGBA',(w*2,(y1-y0)*2));q.paste(c,(w-(bx-x0)*2,0));S.append(q)
W,H=2048,1024;rnd=random.Random(4)
def zweig(im,x,y,win,l,hell):
    s=rnd.choice(S);k=l/s.height;s=s.resize((max(4,int(s.width*k*rnd.uniform(.8,1.0))),int(l)),Image.LANCZOS)
    if rnd.random()<.5:s=s.transpose(Image.FLIP_LEFT_RIGHT)
    r=int(math.hypot(*s.size))+2;c=Image.new('RGBA',(2*r,2*r));c.paste(s,(r-s.width//2,r-s.height));c=c.rotate(-math.degrees(win)-0,Image.BICUBIC)
    A=np.asarray(c).astype(np.float32);A[...,:3]*=np.array([1.0,1.02,.92])*hell;im.alpha_composite(Image.fromarray(A.clip(0,255).astype(np.uint8)),(0,0)) if 0 else None
    c=Image.fromarray(A.clip(0,255).astype(np.uint8));X,Y=int(x-r),int(y-r);cx,cy=max(0,-X),max(0,-Y);c=c.crop((cx,cy,min(c.width,W-X),min(c.height,H-Y)))
    if c.width>0 and c.height>0:im.alpha_composite(c,(max(0,X),max(0,Y)))
out=Image.new('RGBA',(W,H*2))
from PIL import ImageDraw
for v in range(2):
    im=Image.new('RGBA',(W,H));D=ImageDraw.Draw(im);wob=rnd.uniform(-.5,.5)
    ax=lambda t:(20+t*1700,H/2+math.sin(t*3+wob)*26)
    for lay in range(2):
        for i in range(17):
            t=.1+.86*i/16+rnd.uniform(-.02,.02);hb=(1-t)**.6*430*min(1,.35+t*2.6)*(.85 if v else 1)
            for sgn in (-1,1):
                x,y=ax(t);win=math.pi/2+sgn*(math.pi/2-rnd.uniform(.55,.8));L=hb*rnd.uniform(.75,1.05);n=max(1,int(L/110))
                if lay==0:D.line([(x,y),(x+math.sin(win)*L*.8,y-math.cos(win)*L*.8)],fill=(58,46,34,255),width=5)
                for j in range(n+1):
                    q=(j)/(n+1);px,py=x+math.sin(win)*L*q,y-math.cos(win)*L*q
                    if lay==0:
                        for s2 in(-1,1):zweig(im,px,py,win+s2*rnd.uniform(.4,.8),rnd.uniform(130,190),.6)
                    else:zweig(im,px,py,win+rnd.uniform(-.25,.25),rnd.uniform(170,240),.8+.35*q)
        D.line([ax(k/20) for k in range(20)],fill=(66,52,38,255),width=11 if lay==0 else 7)
    x,y=ax(.97);zweig(im,x,y,math.pi/2,300,1.1);zweig(im,x-160,y,math.pi/2,300,1.);out.paste(im,(0,v*H))
A=np.asarray(out);print('Deckung',(A[...,3]>100).mean());out.save('/root/ph/ast.png')
out=out.resize((1024,1024),Image.LANCZOS)
src=open('/root/test/pack.py').read();i=src.index('def bleed');j=src.index("for n,o,k in (('tn'");from PIL import ImageFilter;exec(src[i:j])
c=bleed(out,np.array([48,60,34]));Image.fromarray(np.dstack([c,np.asarray(out)[...,3]]).clip(0,255).astype(np.uint8)).save('/root/spiel/assets/ast.webp',quality=84,method=6,exact=True)
bg=Image.new('RGB',out.size,(150,180,215));bg.paste(out,(0,0),out);bg.save('/tmp/w/ast.jpg')
