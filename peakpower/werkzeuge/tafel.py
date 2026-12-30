import sys
from PIL import Image
o,w,c,*f=sys.argv[1:];w=int(w);c=int(c);I=[Image.open(a) for a in f];h=max(i.height*w//i.width for i in I);R=Image.new('RGB',(w*c,h*(-(-len(I)//c))))
for k,i in enumerate(I): R.paste(i.resize((w,i.height*w//i.width)),(k%c*w,k//c*h))
R.save(o)
