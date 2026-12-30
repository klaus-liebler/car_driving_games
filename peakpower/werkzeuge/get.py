import json,subprocess,os
from concurrent.futures import ThreadPoolExecutor
j=[]
def api(a): return json.loads(subprocess.run(['curl','-s','-m','40','-A','Mozilla/5.0 generic','https://api.polyhaven.com/files/'+a],capture_output=True).stdout)
for a in ['fir_tree_01','rock_07','rock_09','rock_face_01','rock_face_02','namaqualand_boulder_02','namaqualand_boulder_03','namaqualand_boulder_05','rock_moss_set_01','rock_moss_set_02','boulder_01','dead_tree_trunk_02','tree_stump_01','fern_02','shrub_04','shrub_02','grass_medium_01']:
    g=api(a)['gltf']['1k']['gltf'];b=f'/root/ph/m/{a}/';j.append((g['url'],b+a+'.gltf'))
    for k,v in g['include'].items(): j.append((v['url'],b+k))
for a in ['leafy_grass','aerial_grass_rock','forest_leaves_03','forest_floor','forrest_ground_01','rock_ground','rocks_ground_08','rock_face_03','mossy_rock','aerial_rocks_02','snow_02','snow_01','snow_field_aerial','pebbles','clean_pebbles','bark_brown_02','wooden_rough_planks','rocky_trail','coast_land_rocks_01']:
    g=api(a)
    for k in g:
        if k in('Diffuse','nor_gl','Displacement'): j.append((g[k]['1k']['jpg']['url'],f'/root/ph/t/{a}_{k}.jpg'))
for a in ['kloofendal_48d_partly_cloudy_puresky','syferfontein_18d_clear_puresky','autumn_field_puresky']:
    j.append((api(a)['hdri']['4k']['hdr']['url'],f'/root/ph/h/{a}.hdr'))
def f(x):
    os.makedirs(os.path.dirname(x[1]),exist_ok=True)
    return subprocess.run(['curl','-sf','-m','400','-A','Mozilla/5.0 generic','-o',x[1],x[0]]).returncode and x
with ThreadPoolExecutor(8) as e: print([r for r in e.map(f,j) if r])
