# Studiobilder: python zeig.py <Ansichten durch Komma> <Strahlen> ; schreibt /tmp/kapriole_<Ansicht>.png
import bpy, pickle, sys, math, numpy as np, os
from mathutils import Vector
T=pickle.load(open(os.environ.get('NETZ','/tmp/kapriole.pkl'),'rb')); bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
W=dict(lack=((.30,.085,.022),.25,.55,1),dach=((.80,.74,.60),.6,0,0),scheibe=((.25,.3,.28),.02,0,0),chrom=((.86,.87,.88),.07,1,0),dunkel=((.012,.012,.014),.7,0,0),fuge=((.01,.008,.008),.9,0,0),gummi=((.02,.02,.022),.6,0,0),matt=((.5,.5,.5),.35,1,0),matt_dunkel=((.16,.05,.018),.35,.5,1),alu=((.6,.62,.64),.4,1,0),kabel=((.9,.25,.02),.5,0,0),polster=((.42,.29,.17),.6,0,0),polster2=((.48,.34,.21),.6,0,0),innen=((.25,.16,.09),.6,0,0),innen2=((.10,.06,.035),.5,0,0),teppich=((.12,.07,.04),.95,0,0),spiegel=((.7,.75,.8),.02,1,0),reflektor=((.8,.82,.85),.15,1,0),licht=((.9,.95,1),.05,0,0),blinker=((.9,.28,.02),.15,0,0),rueck=((.45,.01,.012),.15,0,0),rueck_innen=((.5,.02,.015),.15,0,0),reifen=((.02,.02,.021),.85,0,0),weiss=((.8,.79,.75),.7,0,0),felge=((.62,.63,.65),.25,1,0),schild=((.85,.85,.83),.5,0,0),bildschirm=((.02,.08,.1),.2,0,0),leiste=((1,1,1),.3,0,0),tagfahr=((1,1,1),.3,0,0),ladelicht=((.1,1,.6),.3,0,0))
E=dict(leiste=((.8,.95,1),4),tagfahr=((.9,.95,1),5),ladelicht=((.1,1,.55),3),rueck=((1,.02,.02),.25),bildschirm=((.1,.7,.8),.8))
M={}
for k,(c,r,m,cc) in W.items():
    a=bpy.data.materials.new(k); a.use_nodes=True; b=a.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r; b.inputs['Metallic'].default_value=m; b.inputs['Coat Weight'].default_value=cc
    if k in E: b.inputs['Emission Color'].default_value=(*E[k][0],1); b.inputs['Emission Strength'].default_value=E[k][1]
    if k in('scheibe','licht'): b.inputs['Alpha'].default_value=.28 if k=='scheibe' else .35
    M[k]=a
f=lambda P:np.stack([P[:,0],-P[:,2],P[:,1]],1)
def o(m,P,T_,h,ort=None,sp=1):
    P=P.copy()
    if ort: P=P*[sp,1,1]+ort
    me=bpy.data.meshes.new(m); me.from_pydata(f(P).tolist(),[],T_.tolist()); me.update(); me.polygons.foreach_set('use_smooth',[True]*len(T_)); me.set_sharp_from_angle(angle=math.radians(h)); q=bpy.data.objects.new(m,me); q.data.materials.append(M[m]); sc.collection.objects.link(q)
for m,P,t,h,g in T:
    if m=='schrift': continue
    if g=='body': o(m,P,t,h)
    else:
        for x in(.79,-.79):
            for z in(1.473,-1.473): o(m,P,t,h,(x,.345,z),1 if x>0 else -1)
me=bpy.data.meshes.new('b'); me.from_pydata([(-40,-40,0),(40,-40,0),(40,40,0),(-40,40,0)],[],[(0,1,2,3)]); q=bpy.data.objects.new('b',me); bm=bpy.data.materials.new('boden'); bm.use_nodes=True; bm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.16,.165,.17,1); me.materials.append(bm); sc.collection.objects.link(q)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; n=w.node_tree; g=n.nodes.new('ShaderNodeTexGradient'); mp=n.nodes.new('ShaderNodeTexCoord'); r=n.nodes.new('ShaderNodeValToRGB'); sep=n.nodes.new('ShaderNodeSeparateXYZ'); n.links.new(mp.outputs['Generated'],sep.inputs[0]); n.links.new(sep.outputs['Z'],r.inputs[0]); e=r.color_ramp.elements; e[0].position=0;e[0].color=(.10,.11,.10,1); e[1].position=1;e[1].color=(.35,.55,.95,1); k=e.new(.06);k.color=(.95,.95,.92,1); k=e.new(.02);k.color=(.12,.14,.11,1); n.links.new(r.outputs[0],n.nodes['Background'].inputs[0])
s=bpy.data.lights.new('s','SUN'); s.energy=3; s.angle=.05; q=bpy.data.objects.new('s',s); q.rotation_euler=(.8,.35,.6); sc.collection.objects.link(q)
A=dict(seite=((9,.9,0),(0,.68,-.1),40),schraeg=((4.6,1.75,5.6),(0,.62,.25),42),hinten=((4.0,1.9,-6.2),(0,.62,-.35),42),vorn=((.0,1.0,8),(0,.65,0),45),heck=((0,1.1,-8),(0,.65,0),45),oben=((3.5,6,3.5),(0,.5,-.2),40),nah=((2.3,1.1,4.1),(.35,.6,2.1),45),nahheck=((1.5,1.2,-4.6),(.1,.6,-2.5),45),innen=((2.2,1.9,1.2),(0,.9,-.2),40))
sc.render.engine='CYCLES'; sc.cycles.samples=int(sys.argv[2]); sc.cycles.use_denoising=True; sc.cycles.max_bounces=6; sc.render.resolution_x=int(os.environ.get('B','960')); sc.render.resolution_y=sc.render.resolution_x*9//16; sc.view_settings.view_transform='AgX'
for a in sys.argv[1].split(','):
    c,z,b=A[a]; ca=bpy.data.cameras.new(a); ca.lens=b; q=bpy.data.objects.new(a,ca); g=lambda p:Vector((p[0],-p[2],p[1])); q.location=g(c); q.rotation_euler=(g(z)-g(c)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(q); sc.camera=q; sc.render.filepath=f'/tmp/kapriole_{a}.png'; bpy.ops.render.render(write_still=True)
