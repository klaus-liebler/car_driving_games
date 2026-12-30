import numpy as np
from PIL import Image,ImageFilter
src=open('/root/test/pack.py').read();i=src.index('def bleed');j=src.index("for n,o,k in (('tn'");exec(src[i:j])
i=Image.open('/root/ph/tf.png').convert('RGBA');c=bleed(i,np.array([44,56,32]));Image.fromarray(np.dstack([c,np.asarray(i)[...,3]]).clip(0,255).astype(np.uint8)).save('/root/spiel/assets/tanne_fern.webp',quality=82,method=6,exact=True)
b=Image.new('RGB',i.size,(150,180,215));b.paste(i,(0,0),i);b.crop((0,0,1152,3072)).resize((750,2000)).save('/tmp/w/tf.jpg')
