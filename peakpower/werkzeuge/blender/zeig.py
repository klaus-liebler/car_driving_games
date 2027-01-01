import sys,pickle; sys.path.insert(0,'.'); import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
from bau import *; from bild import *; import os
A=pickle.load(open('/tmp/w/bl/wagen.pkl','rb'))
F=dict(lack=((.56,.57,.59),.28,.5,1),dunkel=((.03,.031,.033),.6),karbon=((.022,.023,.025),.38,0,.4),fuge=((.003,.003,.003),.9),rand=((.008,.008,.009),.12),dach=((.006,.007,.009),.04),mulde=((.006,.006,.006),.95),tief=((.012,.012,.013),.75),innen=((.02,.021,.024),.9),stahl=((.33,.34,.35),.4,.7),blech=((.5,.49,.46),.5,.7),rohr=((.014,.014,.015),.45),felge=((.045,.048,.052),.42,.5),alu=((.55,.57,.6),.25,.9),reifen=((.014,.014,.014),.9),rotmatt=((.45,.015,.02),.5),rot=((.18,.004,.006),.1),scheibe=((.3,.3,.31),.35,.9),overall=((.35,.36,.38),.8),weiss=((.7,.7,.7),.3),linse=((.5,.52,.55),.05,.6),gehaeuse=((.25,.26,.28),.35,.5),rotkante=((.35,.01,.015),.08,.2),schirm=((.01,.04,.06),.2))
def mat(n):
    if n in bpy.data.materials: return bpy.data.materials[n]
    if n in('glas','klar','rotglas'): m=stoff(n,dict(glas=(.02,.025,.03),klar=(.9,.9,.9),rotglas=(.4,.01,.015))[n],.02); b=m.node_tree.nodes['Principled BSDF']; b.inputs['Alpha'].default_value=.55 if n=='glas' else .30 if n=='rotglas' else .08; return m
    if n in('led','rueck'): m=stoff(n,(1,1,1) if n=='led' else (1,.02,.02)); b=m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(.85,.93,1,1) if n=='led' else (1,.02,.01,1); b.inputs['Emission Strength'].default_value=7 if n=='led' else 3; return m
    m=stoff(n,*F[n])
    if n=='lack' and os.path.exists('/tmp/w/bl/lack.png'): nt=m.node_tree; i=nt.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load('/tmp/w/bl/lack.png'); nt.links.new(i.outputs[0],nt.nodes['Principled BSDF'].inputs['Base Color'])
    return m
def dazu(n,P,N,T,uv=None,R=None,t=None,s=1):
    T=np.array(T).reshape(-1,3); P=P*[s,1,1];N=N*[s,1,1]; T=T[:,::-1] if s<0 else T
    if R is not None: P=P@R.T;N=N@R.T
    if t is not None: P=P+t
    o=netz(n,P,T); o.data.shade_smooth()
    if uv is not None: l=o.data.uv_layers.new(); l.data.foreach_set('uv',uv[np.array([x.vertex_index for x in o.data.loops])].ravel())
    o.data.normals_split_custom_set_from_vertices(zu(N).tolist()); o.data.materials.append(mat(n))
from formen import rot
for n,(P,N,U,T) in A['halb'].items():
    for s in(1,-1): dazu(n,P,N,T,U,s=s)
for n,(P,N,U,T) in A['ganz'].items(): dazu(n,P,N,T)
for z in(1.47,-1.47):
    for s in(1,-1):
        for k in('rad','bremse'):
            for n,(P,N,U,T) in A[k].items(): dazu(n,P,N,T,R=(rot(0,.0,0) if s>0 else rot(0,math.pi,0))@rot(.3,0,0),t=[s*.87,0,z])
for n,(P,N,U,T) in A['rad'].items(): dazu(n,P,N,T,R=rot(0,0,math.pi/2),t=A['ersatz'])
ANS.update(lampe=((1.5,.62,3.5),(.72,.42,1.9),30),rad=((3.2,.35,2.1),(.9,.15,1.4),32),dach=((2.4,2.3,2.2),(0,1.25,-.3),34),lampe2=((.95,.75,3.1),(.74,.47,2.0),22),lampe3=((2.2,.55,2.9),(.78,.49,1.95),18),hlampe=((1.5,.95,-3.5),(.72,.62,-2.2),22),ecke=((1.9,.55,3.6),(.66,.33,2.2),20),heckn=((1.9,1.0,-4.1),(.35,.45,-2.1),36),flanke=((4.2,.9,.6),(.9,.45,0),40))
w=sys.argv[1]; studio(1000,560,int(sys.argv[2]))
for a in w.split(','): foto(a,f'/tmp/w/bl/g_{a}.jpg')
