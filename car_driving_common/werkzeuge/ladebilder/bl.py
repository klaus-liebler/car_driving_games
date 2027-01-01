# python bl.py ordner konfig.json breite samples ziel.exr
import bpy, sys, json, math, numpy as np, os
from mathutils import Matrix, Vector
D, KF, BR, SM, ZIEL = sys.argv[1], json.load(open(sys.argv[2])), int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
J = json.load(open(D + '/netze.json')); roh = b''.join(open(f'{D}/netze.{i}.bin', 'rb').read() for i in range(99) if os.path.exists(f'{D}/netze.{i}.bin'))
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; C = S.collection
# three (x,y,z) -> blender (x,-z,y)
Z = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], np.float32); ZM = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
um = lambda a: np.asarray(a, np.float32).reshape(-1, 3) @ Z.T
F = lambda q: np.frombuffer(roh, np.float32, q[1], q[0]); I = lambda q: np.frombuffer(roh, np.uint32, q[1], q[0])
def bild(f, farbe): i = bpy.data.images.load(f); i.colorspace_settings.name = 'sRGB' if farbe else 'Non-Color'; return i
def netz(name, p, i, n=None, uv=None, farbe=None):
    m = bpy.data.meshes.new(name); nf = len(i) // 3; m.vertices.add(len(p)); m.vertices.foreach_set('co', p.ravel()); m.loops.add(nf * 3); m.loops.foreach_set('vertex_index', i.astype(np.int32)); m.polygons.add(nf); m.polygons.foreach_set('loop_start', np.arange(0, nf * 3, 3, dtype=np.int32)); m.polygons.foreach_set('use_smooth', np.ones(nf, bool)) if nf else 0
    m.update(calc_edges=True); 
    if uv is not None: u = m.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', uv.reshape(-1, 2)[i].ravel())
    if farbe is not None: a = m.color_attributes.new('farbe', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', farbe.ravel())
    if n is not None:
        l = np.linalg.norm(n, axis=1, keepdims=True); n = np.where(l > 1e-6, n / np.maximum(l, 1e-6), [0, 0, 1]).astype(np.float32); m.normals_split_custom_set_from_vertices(n)
    return m
# ---- Materialien: Farbe, Rauheit, Normale aus den Bildpuffern des Spiels, von der Kamera aus aufgelegt
B = {n: bild(f'{D}/{n}.png', n[-1] in '14') for n in ['obj1', 'obj2', 'obj3', 'obj4', 'gla1', 'gla2', 'gel1', 'gel2', 'gel3']}
def stoff(key, schicht, q=None):
    m = bpy.data.materials.new(key); m.use_nodes = True; t = m.node_tree; N = t.nodes.new; L = t.links.new; P = t.nodes['Principled BSDF']; co = N('ShaderNodeTexCoord')
    def b(nr, ip='Linear'): x = N('ShaderNodeTexImage'); x.image = B[schicht + str(nr)]; x.interpolation = ip; x.extension = 'EXTEND'; L(co.outputs['Window'], x.inputs[0]); return x
    if q and q['tr'] and q['op'] < .97: schicht = 'gla'
    a = b(1); L(a.outputs[0], P.inputs['Base Color']); r = b(2); sp = N('ShaderNodeSeparateColor'); L(r.outputs[0], sp.inputs[0]); L(sp.outputs[0], P.inputs['Roughness'])
    if (schicht == 'gel' and not (q and q['k'] == 'fern')) or (schicht == 'obj' and q and q['map'] and q['r'] > .7 and not q['k'] == 'tier'):
        nb = b(3); v = N('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = (2, 2, 2); v.inputs[2].default_value = (-1, -1, -1); L(nb.outputs[0], v.inputs[0]); s = N('ShaderNodeSeparateXYZ'); L(v.outputs[0], s.inputs[0]); c = N('ShaderNodeCombineXYZ'); L(s.outputs[0], c.inputs[0]); L(s.outputs[1], c.inputs[2]); ne = N('ShaderNodeMath'); ne.operation = 'MULTIPLY'; ne.inputs[1].default_value = -1; L(s.outputs[2], ne.inputs[0]); L(ne.outputs[0], c.inputs[1]); L(c.outputs[0], P.inputs['Normal'])
    if schicht == 'gel': P.inputs['Specular IOR Level'].default_value = .25
    if schicht in ('obj', 'gla') and q:
        L(sp.outputs[1], P.inputs['Metallic']); P.inputs['Coat Weight'].default_value = q['cc']; P.inputs['Coat Roughness'].default_value = .04
        if KF.get('lack', 1) and .2 < q['r'] < .6 and q['me'] < .6 and not q['cc'] and not q['map'] and not q['tr'] and q.get('lack'): P.inputs['Coat Weight'].default_value = .8
        schicht = 'obj'; e = b(4); mu = N('ShaderNodeVectorMath'); mu.operation = 'SCALE'; L(e.outputs[0], mu.inputs[0]); mu.inputs['Scale'].default_value = 8 * KF.get('leucht', 1); L(mu.outputs[0], P.inputs['Emission Color']); P.inputs['Emission Strength'].default_value = 1
        if q['tr'] and q['op'] < .97:
            out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); tr = N('ShaderNodeBsdfTransparent'); mx = N('ShaderNodeMixShader'); fr = N('ShaderNodeLayerWeight'); fr.inputs[0].default_value = .12; ma = N('ShaderNodeMath'); ma.operation = 'MAXIMUM'; ma.inputs[1].default_value = min(.9, q['op']); L(fr.outputs[0], ma.inputs[0]); L(ma.outputs[0], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(P.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs[0]); P.inputs['Roughness'].default_value = .03
            for l in list(t.links):
                if l.to_socket == P.inputs['Roughness']: t.links.remove(l)
    return m
mats = {}
def mat(x):
    q = x['mat']; k = x['a'] + json.dumps([q['tr'], round(q['op'], 2), q['cc'], q['map'], q['r'], q['me'], q['k']])
    if k not in mats: mats[k] = stoff(k[:50], x['a'], q)
    return mats[k]
# Instanzen ueber Geometrieknoten
def streue(name, ob, pos, rot, sc, farbe=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(pos)); me.vertices.foreach_set('co', np.asarray(pos, np.float32).ravel()); a = me.attributes.new('rot', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.asarray(rot, np.float32).ravel()); a = me.attributes.new('gr', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.asarray(sc, np.float32).ravel())
    if farbe is not None: a = me.attributes.new('ton', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.asarray(farbe, np.float32).ravel())
    o = bpy.data.objects.new(name, me); C.objects.link(o); g = bpy.data.node_groups.new(name, 'GeometryNodeTree'); g.interface.new_socket('G', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('G', in_out='OUTPUT', socket_type='NodeSocketGeometry'); N = g.nodes.new; L = g.links.new; i = N('NodeGroupInput'); u = N('NodeGroupOutput'); k = N('GeometryNodeInstanceOnPoints'); oi = N('GeometryNodeObjectInfo'); oi.inputs['Object'].default_value = ob; oi.inputs['As Instance'].default_value = True
    def at(n): q = N('GeometryNodeInputNamedAttribute'); q.data_type = 'FLOAT_VECTOR'; q.inputs['Name'].default_value = n; return q.outputs['Attribute']
    L(i.outputs[0], k.inputs['Points']); L(oi.outputs['Geometry'], k.inputs['Instance']); e = N('FunctionNodeEulerToRotation'); L(at('rot'), e.inputs[0]); L(e.outputs[0], k.inputs['Rotation']); L(at('gr'), k.inputs['Scale']); L(k.outputs[0], u.inputs[0]); mo = o.modifiers.new('g', 'NODES'); mo.node_group = g; ob.hide_render = True; return o
def objekt(name, me, m): me.materials.append(m); o = bpy.data.objects.new(name, me); C.objects.link(o); return o
def rausch(x, z, sd):
    i = np.floor(x).astype(np.int64); j = np.floor(z).astype(np.int64); fx = x - i; fz = z - j; fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fz = fz * fz * fz * (fz * (fz * 6 - 15) + 10)
    def h(a, b): q = np.sin(a * 127.1 + b * 311.7 + sd * 74.7) * 43758.5453; return q - np.floor(q)
    return (h(i, j) * (1 - fx) + h(i + 1, j) * fx) * (1 - fz) + (h(i, j + 1) * (1 - fx) + h(i + 1, j + 1) * fx) * fz
def zerklueften(p, i, auge, vor):
    """Fernberge: im Blickfeld feiner teilen und Rinnen nach unten eingraben, damit die Silhouette nie ueber die aufgelegte Farbe ragt"""
    p = p.astype(np.float64); T = i.reshape(-1, 3).astype(np.int64)
    for st in range(KF.get('klueft_n', 3)):
        c = p[T].mean(1) - auge; l = np.hypot(c[:, 0], c[:, 2]); im = ((c[:, 0] * vor[0] + c[:, 2] * vor[2]) / np.maximum(l, 1) > KF.get('kegel', .72)) & (l > 700); A = T[~im]; Q = T[im]; E = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 0]]]); E.sort(1); U, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.ravel(); mi = len(p) + inv.reshape(3, -1); p = np.concatenate([p, p[U].mean(1)]); a, b, c = Q.T; ab, bc, ca = mi; T = np.concatenate([A, np.stack([a, ab, ca], 1), np.stack([ab, b, bc], 1), np.stack([ca, bc, c], 1), np.stack([ab, bc, ca], 1)])
    e = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); n = np.zeros_like(p)
    for q in range(3): np.add.at(n, T[:, q], e)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); steil = np.clip((1 - np.abs(n[:, 1])) * 3, .5, 1); l = np.hypot(p[:, 0] - auge[0], p[:, 2] - auge[2]); g = np.clip((l - 900) / 1500, 0, 1); x, z = p[:, 0], p[:, 2]; wx = x + 160 * rausch(x / 420, z / 420, 9); wz = z + 160 * rausch(x / 420 + 7, z / 420, 5); s = 0; am = 1; fr = 1 / 520; ge = 1
    for o in range(6): r = 1 - np.abs(rausch(wx * fr, wz * fr, o) * 2 - 1); s = s + am * (1 - r ** 2) * ge; ge = np.clip(r * 1.4, 0, 1); am *= .5; fr *= 2.07
    p[:, 1] -= s * g * steil * KF.get('klueft', 130); return p.astype(np.float32), T.ravel().astype(np.uint32)
n = 0
for x in J['L']:
    q = x['mat']; p = F(x['p']).reshape(-1, 3); i = I(x['i']); no = F(x['q']).reshape(-1, 3) if x['q'] else None; M = np.array(x['m'], np.float64).reshape(4, 4).T
    lst = [M] if 'inst' not in x else [M @ k.reshape(4, 4).T for k in F(x['inst']).astype(np.float64).reshape(-1, 16)]
    me = None
    if x['a'] == 'gel' and KF.get('klueft') and np.ptp(p[:, 0]) > 4000:
        kv = np.array(J['kam']['m']).reshape(4, 4).T; p, i = zerklueften(p, i, np.array(J['kam']['p']), -kv[:3, 2]); no = None; x['mat']['k'] = 'fern'; print('Fernberge', len(i) // 3, flush=True)
    for W in lst:
        if abs(np.linalg.det(W[:3, :3])) < 1e-12: continue
        if len(lst) == 1 or len(p) * len(lst) < 400000:
            pw = (p @ W[:3, :3].T + W[:3, 3]); nw = no @ np.linalg.inv(W[:3, :3]) if no is not None else None; ii = i if np.linalg.det(W[:3, :3]) > 0 else i.reshape(-1, 3)[:, ::-1].ravel()
            o = objekt(x['n'] or 'n', netz('n', um(pw), ii, um(nw) if nw is not None else None), mat(x)); n += 1
        else:
            if me is None: me = netz('n', um(p), i, um(no) if no is not None else None); me.materials.append(mat(x))
            o = bpy.data.objects.new('n', me); C.objects.link(o); o.matrix_world = ZM @ Matrix(W.tolist()) @ ZM.inverted(); n += 1
print('Objekte', n, flush=True)
# ---- Kamera
k = J['kam']; cd = bpy.data.cameras.new('k'); K = bpy.data.objects.new('k', cd); C.objects.link(K); K.matrix_world = ZM @ Matrix(np.array(k['m']).reshape(4, 4).T.tolist()); cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(k['fov']); cd.clip_start = .05; cd.clip_end = 30000; S.camera = K
if KF.get('blende'): cd.dof.use_dof = True; cd.dof.focus_distance = KF['fokus']; cd.dof.aperture_fstop = KF['blende']
# ---- Sonne und Himmel
sd = um([KF['sonne']])[0]; sd /= np.linalg.norm(sd); l = bpy.data.lights.new('s', 'SUN'); l.energy = KF.get('si', 5); l.color = KF.get('sf', [1, .93, .83]); l.angle = math.radians(.8); o = bpy.data.objects.new('s', l); C.objects.link(o); o.rotation_euler = Vector(sd).to_track_quat('Z', 'Y').to_euler()
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; t = w.node_tree; e = t.nodes.new('ShaderNodeTexEnvironment'); im = bpy.data.images.load(KF['hdr']); e.image = im; W0, H0 = im.size; px = np.empty(W0 * H0 * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(H0, W0, 4); lu = px[..., :3].sum(2); y, xx = np.unravel_index(lu.argmax(), lu.shape); u = (xx + .5) / W0; ist = -(u - .5) * 2 * math.pi  # Blender: u=.5 ist -x? geprueft ueber Abgleich unten
# Blender-Equirect: dir = (-sin(phi)...): u = -atan2(y,x)/(2pi)+.5
ziel = math.atan2(sd[1], sd[0]); dreh = ziel - ist + math.radians(KF.get('hd', 0)); np.minimum(px[..., :3], KF.get('kappe', 12), out=px[..., :3]); im.pixels.foreach_set(px.ravel()); im.update(); im.pack()
c = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, -dreh); t.links.new(c.outputs['Generated'], mp.inputs[0]); t.links.new(mp.outputs[0], e.inputs[0]); bg = t.nodes['Background']; t.links.new(e.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = KF.get('hk', 1)
w.mist_settings.start = 0; w.mist_settings.depth = 12000; w.mist_settings.falloff = 'LINEAR'
exec(open('/root/w/veg.py').read())
S.render.engine = 'CYCLES'; c = S.cycles; c.samples = SM; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 6; c.transparent_max_bounces = 24; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 6; S.render.use_persistent_data = False
as_ = k['as']; S.render.resolution_x = BR; S.render.resolution_y = round(BR / as_); S.render.film_transparent = True; v = S.view_layers[0]; v.use_pass_mist = True; v.use_pass_z = True
S.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; S.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'; S.render.image_settings.color_depth = '16'; S.render.filepath = ZIEL; S.render.threads_mode = 'AUTO'
cr = os.environ.get('CROP')
if cr: S.render.use_border = True; S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = map(float, cr.split(','))
import time; t0 = time.time(); bpy.ops.render.render(write_still=True); print('gerechnet', time.time() - t0, flush=True)
