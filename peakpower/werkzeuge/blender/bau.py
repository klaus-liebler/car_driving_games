import bpy,sys,numpy as np; sys.path.insert(0,'.'); from form import *
def zu(P): P=np.asarray(P,float); return np.stack([P[:,0],-P[:,2],P[:,1]],1)   # Spiel -> Blender
def von(P): return np.stack([P[:,0],P[:,2],-P[:,1]],1)
def netz(name,P,F):
    m=bpy.data.meshes.new(name); m.from_pydata(zu(P).tolist(),[],[list(map(int,f)) for f in F]); m.update(); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o); return o
def fein(P,F,stufe,name='kaefig'):
    o=netz(name,P,F); s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=stufe; s.use_limit_surface=True; s.boundary_smooth='PRESERVE_CORNERS' if hasattr(s,'boundary_smooth') else 'ALL'; return o
def auswerten(o):
    d=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(d); m=e.to_mesh(); P=np.zeros(len(m.vertices)*3); m.vertices.foreach_get('co',P); n=np.zeros_like(P); m.vertices.foreach_get('normal',n); L=np.array([p.vertices[:] for p in m.polygons]); r=(von(P.reshape(-1,3)),von(n.reshape(-1,3)),L); e.to_mesh_clear(); return r
def grundform(stufe=3):
    P0,F,art,ix=kaefig(); P=P0.copy()
    for i in range(7):   # Käfig so verschieben, dass die Fläche durch die Stützpunkte läuft
        o=fein(P,F,1); Q,_,_=auswerten(o); m=o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(m); d=P0-Q[:len(P0)]; P+=d*.8
    o=fein(P,F,stufe,'karosse'); Q,n,L=auswerten(o); bpy.data.objects.remove(o); print('Abweichung',abs(d).max()); return Q,n,L,np.repeat(art,4**stufe),P,F
