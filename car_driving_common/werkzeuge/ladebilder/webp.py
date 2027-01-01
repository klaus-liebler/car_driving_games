# Ladebilder als webp in zwei Groessen: python webp.py <render.png> <ziel gross> <ziel klein> <breite gross> <breite klein>
import sys; from PIL import Image
q,g,k,bg,bk=sys.argv[1:];i=Image.open(q).convert('RGB')
for z,b,s in((g,int(bg),80),(k,int(bk),76)):
    i.resize((b,round(i.height*b/i.width)),Image.LANCZOS).save(z,quality=s,method=6)
