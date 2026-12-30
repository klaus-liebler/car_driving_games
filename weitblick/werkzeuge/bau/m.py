import sys
from PIL import Image
n=int(sys.argv[1]);a=Image.new('RGB',(1920,540*((n+1)//2)))
for i in range(n): a.paste(Image.open(f'/tmp/b{sys.argv[2] if len(sys.argv)>2 else ""}{i}.png').convert('RGB').resize((960,540)),(i%2*960,i//2*540))
a.save('/tmp/m.jpg',quality=88)
