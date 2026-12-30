from PIL import Image
import glob
def sheet(fs,o,w=220,h=150,cols=6):
    S=Image.new('RGB',(w*cols,h*((len(fs)+cols-1)//cols)),'white')
    for i,f in enumerate(fs):
        im=Image.open(f).convert('RGBA'); b=Image.new('RGBA',im.size,'white'); b.alpha_composite(im); im=b.convert('RGB'); im.thumbnail((w,h)); S.paste(im,((i%cols)*w,(i//cols)*h))
    S.save(o)
k=['ambulance','delivery','delivery-flat','sedan','suv','suv-luxury','taxi','truck','van','tractor','hatchback-sports','sedan-sports']
K='/home/user/kenney/'
sheet([K+'Previews/'+x+'.png' for x in k]+sorted(glob.glob('/home/user/kayquer/rally/previews/rally_*truck*.jpg')+glob.glob('/home/user/kayquer/rally/previews/rally_van*.jpg')),'/tmp/k.jpg')
