import json,subprocess,sys
from concurrent.futures import ThreadPoolExecutor
def f(a):
    d=json.loads(subprocess.run(['curl','-s','-m','40','https://api.polyhaven.com/files/'+a],capture_output=True).stdout)
    json.dump(d,open('/root/ph/f_'+a+'.json','w'))
    if 'gltf' in d and '1k' in d['gltf']:
        g=d['gltf']['1k']['gltf'];return a,{k.split('/')[-1]:round(v['size']/1e6,1) for k,v in g['include'].items()}
    if 'hdri' in d: return a,{'hdr4k':d['hdri']['4k']['hdr']['size']/1e6}
    return a,{k:[r for r in v][:4] if isinstance(v,dict) else 0 for k,v in d.items()}
with ThreadPoolExecutor(6) as e:
    for a,i in e.map(f,sys.argv[1:]): print(a,i)
