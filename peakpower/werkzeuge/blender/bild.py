import bpy,math
from mathutils import Vector
def studio(w=960,h=540,spp=24):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=spp; s.cycles.use_denoising=True; s.cycles.max_bounces=5; s.render.resolution_x=w; s.render.resolution_y=h; s.view_settings.view_transform='AgX'; s.render.image_settings.file_format='JPEG'; s.render.threads_mode='AUTO'; s.render.use_persistent_data=True
    wd=bpy.data.worlds.new('w'); s.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.16,.17,.18,1)
    for p,r,g,e in [((0,0,4.2),(0,0,0),(2.2,7),260),((5,-3,2.2),(0,math.radians(75),math.radians(-20)),(.5,6),160),((-5,-2,2.4),(0,math.radians(-75),math.radians(15)),(.5,6),160),((0,-7,2.5),(math.radians(75),0,0),(5,.7),130)]:
        l=bpy.data.lights.new('l','AREA'); l.shape='RECTANGLE'; l.size,l.size_y=g; l.energy=e; o=bpy.data.objects.new('l',l); o.location=p; o.rotation_euler=r; s.collection.objects.link(o)
    m=bpy.data.meshes.new('boden'); m.from_pydata([(-30,-30,-.4),(30,-30,-.4),(30,30,-.4),(-30,30,-.4)],[],[(0,1,2,3)]); o=bpy.data.objects.new('boden',m); s.collection.objects.link(o); m.materials.append(stoff('boden',(.06,.06,.065),.35))
def stoff(n,c,r=.4,met=0,cc=0,**k):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=met; b.inputs['Coat Weight'].default_value=cc; b.inputs['Coat Roughness'].default_value=.04
    return m
ANS={'schraeg':((3.9,1.15,5.3),(0,.42,.1),42),'seite':((9,.75,0),(0,.42,0),34),'vorn':((0,.8,8),(0,.45,0),32),'hinten':((3.3,1.5,-5.6),(0,.42,-.2),42),'oben':((1.2,8,.4),(0,.3,0),38),'heck':((0,.9,-8),(0,.45,0),32),'bug':((1.7,.75,4.3),(.25,.3,1.7),40)}
def foto(n,ziel):
    s=bpy.context.scene; p,t,f=ANS[n]; k=lambda q:Vector((q[0],-q[2],q[1])); c=bpy.data.cameras.new('k'); c.sensor_width=36; c.lens=18/math.tan(math.radians(f)/2); o=bpy.data.objects.new('k',c); o.location=k(p); o.rotation_euler=(k(t)-k(p)).to_track_quat('-Z','Y').to_euler(); s.collection.objects.link(o); s.camera=o; s.render.filepath=ziel; bpy.ops.render.render(write_still=True)
