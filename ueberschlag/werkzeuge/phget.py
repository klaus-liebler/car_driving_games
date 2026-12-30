import json,subprocess,os
from concurrent.futures import ThreadPoolExecutor
j=[]
models=['fir_sapling_medium','tree_small_02','island_tree_02','quiver_tree_02','grass_medium_02','grass_bermuda_01','rock_moss_set_01','boulder_01','namaqualand_boulder_02']
for a in models:
    g=json.load(open(f'/root/ph/f_{a}.json'))['gltf']['1k']['gltf'];b=f'/root/ph/m/{a}/'
    j.append((g['url'],b+a+'.gltf'))
    for k,v in g['include'].items(): j.append((v['url'],b+k))
for a in ['asphalt_02','asphalt_track','withered_grass','grass_path_2','leafy_grass','mud_cracked_dry_03','rock_face_03','aerial_grass_rock','concrete_wall_008','sparse_grass']:
    g=json.load(open(f'/root/ph/f_{a}.json'))
    for k in g:
        if k in('Diffuse','nor_gl','Rough'): j.append((g[k]['1k']['jpg']['url'],f'/root/ph/t/{a}_{k}.jpg'))
for a in ['belfast_sunset_puresky','table_mountain_2_puresky','kloppenheim_02_puresky','qwantani_sunset_puresky']:
    j.append((json.load(open(f'/root/ph/f_{a}.json'))['hdri']['4k']['hdr']['url'],f'/root/ph/h/{a}.hdr'))
def f(x):
    os.makedirs(os.path.dirname(x[1]),exist_ok=True)
    r=subprocess.run(['curl','-sf','-m','200','-o',x[1],x[0]]);return r.returncode and x
with ThreadPoolExecutor(8) as e: print([r for r in e.map(f,j) if r])
