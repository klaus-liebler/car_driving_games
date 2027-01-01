def lies(n): return np.fromfile(f'{D}/{n}.bin', np.float32)
def kartenstoff(key, datei, ton=(1, 1, 1), trans=.35, attr=False, alpha=True):
    m = bpy.data.materials.new(key); m.use_nodes = True; t = m.node_tree; N = t.nodes.new; L = t.links.new; P = t.nodes['Principled BSDF']; x = N('ShaderNodeTexImage'); x.image = bpy.data.images.load(datei, check_existing=True); mu = N('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1; L(x.outputs[0], mu.inputs[6])
    oi = N('ShaderNodeObjectInfo'); ra = N('ShaderNodeValToRGB'); ra.color_ramp.elements[0].color = (*[.72 * c for c in ton], 1); ra.color_ramp.elements[1].color = (*[1.2 * c for c in ton], 1); L(oi.outputs['Random'], ra.inputs[0]); L(ra.outputs[0], mu.inputs[7]); col = mu.outputs[2]
    if attr: a = N('ShaderNodeAttribute'); a.attribute_name = 'farbe'; m2 = N('ShaderNodeMix'); m2.data_type = 'RGBA'; m2.blend_type = 'MULTIPLY'; m2.inputs[0].default_value = 1; L(col, m2.inputs[6]); L(a.outputs[0], m2.inputs[7]); col = m2.outputs[2]
    L(col, P.inputs['Base Color']); P.inputs['Roughness'].default_value = .7; P.inputs['Specular IOR Level'].default_value = .25
    if alpha:
        out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); tl = N('ShaderNodeBsdfTranslucent'); L(col, tl.inputs[0]); mx = N('ShaderNodeMixShader'); mx.inputs[0].default_value = trans; L(P.outputs[0], mx.inputs[1]); L(tl.outputs[0], mx.inputs[2]); tr = N('ShaderNodeBsdfTransparent'); mz = N('ShaderNodeMixShader'); g = N('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .4; L(x.outputs[1], g.inputs[0]); L(g.outputs[0], mz.inputs[0]); L(tr.outputs[0], mz.inputs[1]); L(mx.outputs[0], mz.inputs[2]); L(mz.outputs[0], out.inputs[0])
    return m
PA = '/root/w/cdg/peakpower/assets/'; TN = KF.get('tannen', '/root/w/r/pp_quer'); auge = np.array(J['kam']['p'])
if os.path.exists(f'{D}/baum_ort.bin'):
    ort = lies('baum_ort').reshape(-1, 4); art = lies('baum_art').reshape(-1, 4); mn = kartenstoff('nadel', PA + 'ast.webp', KF.get('nadel', (1, 1.05, .9)), .3, True); mr = kartenstoff('rinde', PA + 'rinde.webp', alpha=False)
    for a in range(3):
        for teil, mm in (('nadel', mn), ('stamm', mr)):
            g = lambda k: np.fromfile(f'{TN}/tanne{a}_{teil}_{k}.bin', np.float32); f = None
            if teil == 'nadel': c3 = g('color').reshape(-1, 3); f = np.concatenate([c3, np.ones((len(c3), 1), np.float32)], 1)
            me = netz(f't{a}{teil}', um(g('position')), g('index').astype(np.uint32), um(g('normal')) if teil == 'stamm' else None, g('uv'), f); me.materials.append(mm); o = bpy.data.objects.new(f't{a}{teil}', me); C.objects.link(o)
            s = np.round(art[:, 2]).astype(int) % 3 == a; r = np.zeros((s.sum(), 3)); r[:, 2] = art[s, 0]; streue(f'wald{a}{teil}', o, um(ort[s, :3]), r, np.repeat(ort[s, 3:4], 3, 1))
    print('Tannen', len(ort), flush=True)
if os.path.exists(f'{D}/halme.bin'):
    H = lies('halme').reshape(-1, 8); rng = np.random.default_rng(3); d = np.hypot(H[:, 0] - auge[0], H[:, 2] - auge[2])
    nah = H[d < 22]; zus = np.concatenate([nah] * KF.get('dicht', 2)); zus = zus.copy(); zus[:, 0] += rng.normal(0, .28, len(zus)); zus[:, 2] += rng.normal(0, .28, len(zus)); zus[:, 4] = rng.uniform(0, 6.28, len(zus)); zus[:, 3] *= rng.uniform(.6, 1.05, len(zus)); H = np.concatenate([H, zus])
    gm = bpy.data.materials.new('halm'); gm.use_nodes = True; t = gm.node_tree; N = t.nodes.new; L = t.links.new; P = t.nodes['Principled BSDF']; a = N('ShaderNodeAttribute'); a.attribute_name = 'farbe'; oi = N('ShaderNodeObjectInfo'); ra = N('ShaderNodeValToRGB'); e = ra.color_ramp.elements; e[0].color = KF.get('gras0', (.10, .15, .03, 1)); e[1].color = KF.get('gras1', (.34, .30, .10, 1)); e.new(.55).color = KF.get('gras2', (.17, .21, .045, 1)); L(oi.outputs['Random'], ra.inputs[0]); mu = N('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs[0].default_value = 1; L(ra.outputs[0], mu.inputs[6]); L(a.outputs[0], mu.inputs[7]); L(mu.outputs[2], P.inputs['Base Color']); P.inputs['Roughness'].default_value = .5; P.inputs['Specular IOR Level'].default_value = .3; out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); tl = N('ShaderNodeBsdfTranslucent'); L(mu.outputs[2], tl.inputs[0]); mx = N('ShaderNodeMixShader'); mx.inputs[0].default_value = .4; L(P.outputs[0], mx.inputs[1]); L(tl.outputs[0], mx.inputs[2]); L(mx.outputs[0], out.inputs[0])
    wahl = rng.integers(0, 5, len(H))
    for v in range(5):
        p, i, f = [], [], []
        for b in range(12):
            az = rng.uniform(0, 6.28); r = .16 * math.sqrt(rng.uniform()); x0, y0 = r * math.cos(az * 5), r * math.sin(az * 5); h = rng.uniform(.6, 1.4); bie = rng.uniform(.15, .75) * h; br = .014 * rng.uniform(.6, 1.2); dx, dy = math.cos(az), math.sin(az); o = len(p); hell = rng.uniform(.75, 1.2)
            for s in range(6):
                u = s / 5; q = bie * u * u; wd = br * (1 - u * .92)
                for sg in (-1, 1): p.append((x0 + dx * q - dy * wd * sg, y0 + dy * q + dx * wd * sg, h * u * (1 - .18 * u * bie))); f.append((*[hell * (.45 + .75 * u)] * 3, 1))
                if s: k0 = o + s * 2; i += [k0 - 2, k0 - 1, k0, k0 - 1, k0 + 1, k0]
        me = netz(f'halm{v}', np.array(p, np.float32), np.array(i, np.uint32), farbe=np.array(f, np.float32)); me.materials.append(gm); o = bpy.data.objects.new(f'halm{v}', me); C.objects.link(o); s = wahl == v; r = np.zeros((s.sum(), 3)); r[:, 2] = H[s, 4]; g = H[s, 3:4]; streue(f'gras{v}', o, um(H[s, :3]), r, np.concatenate([np.ones_like(g) * .8 + g, np.ones_like(g) * .8 + g, g * 1.05], 1))
    print('Halme', len(H), flush=True)
if os.path.exists(f'{D}/kraut.bin'):
    Q = lies('kraut').reshape(-1, 8); mk = kartenstoff('kraut', PA + 'kraut.webp', (1.35, 1.3, .95), .35)
    for ce in range(8):
        s = np.round(Q[:, 5]).astype(int) == ce
        if not s.any(): continue
        p, i, uv = [], [], []; gr = ce < 4; bx, hy = (.62, 1.35) if gr else (1, 1)
        for a in (0, math.pi / 2):
            c0, s0 = math.cos(a) * .5 * bx, math.sin(a) * .5 * bx; o = len(p); p += [(-c0, -s0, 0), (c0, s0, 0), (c0, s0, .5 * hy), (-c0, -s0, .5 * hy)]; u0 = (ce % 4) / 4; v0 = .5 if ce < 4 else 0; uv += [(u0, v0), (u0 + .25, v0), (u0 + .25, v0 + .5), (u0, v0 + .5)]; i += [o, o + 1, o + 2, o, o + 2, o + 3]
        me = netz(f'kraut{ce}', np.array(p, np.float32), np.array(i, np.uint32), uv=np.array(uv, np.float32)); me.materials.append(mk); o = bpy.data.objects.new(f'kraut{ce}', me); C.objects.link(o); r = np.zeros((s.sum(), 3)); r[:, 2] = Q[s, 4]; streue(f'kr{ce}', o, um(Q[s, :3]), r, np.repeat(Q[s, 3:4], 3, 1))
if os.path.exists(f'{D}/tafeln.bin') and os.path.getsize(f'{D}/tafeln.bin'):
    q = lies('tafeln').reshape(-1, 12); zu = auge - q[:, :3]; zu[:, 1] = 0; zu /= np.maximum(np.linalg.norm(zu, axis=1, keepdims=True), 1e-6); re = np.stack([zu[:, 2], 0 * zu[:, 0], -zu[:, 0]], 1); n = len(q); p = np.zeros((n, 4, 3)); uv = np.zeros((n, 4, 2)); no = np.zeros((n, 4, 3)); hb = q[:, 3:4] / 2; up = np.array([0, 1, 0])
    for e, (s, t) in enumerate([(-1, 0), (1, 0), (1, 1), (-1, 1)]): p[:, e] = q[:, :3] + re * hb * s + up * q[:, 4:5] * t; uv[:, e, 0] = np.where(s < 0, q[:, 5], q[:, 7]); uv[:, e, 1] = t; no[:, e] = zu * .5 + re * s * np.sign(hb) * .8 + up * (.25 + .5 * t)
    i = (np.arange(n)[:, None] * 4 + np.array([0, 1, 2, 0, 2, 3])).ravel().astype(np.uint32); f = np.ones((n, 4, 4), np.float32); f[:, :, :3] = q[:, None, 9:12]; f[:, :2, :3] *= .35; f[:, 2:, :3] *= 1.1; m = kartenstoff('tafel', KF['tafelbild'], KF.get('tafelton', (1, 1, 1)), .3, True); me = netz('tafeln', um(p), i, um(no), uv.reshape(-1, 2).astype(np.float32), f.reshape(-1, 4)); me.materials.append(m); o = bpy.data.objects.new('tafeln', me); o.visible_shadow = len(q) < 2000; C.objects.link(o); print('Tafeln', n, flush=True)
