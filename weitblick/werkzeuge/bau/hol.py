import json,sys,os,urllib.request
from concurrent.futures import ThreadPoolExecutor as T
n,res=sys.argv[1],sys.argv[2]; r=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0'}),timeout=300).read()
g=json.loads(r('https://api.polyhaven.com/files/'+n))['gltf'][res]['gltf']; d='/root/ph/'+n; os.makedirs(d,exist_ok=True)
L=[(g['url'],n+'.gltf')]+[(v['url'],k) for k,v in g['include'].items()]
def f(x):
    p=os.path.normpath(os.path.join(d,x[1])); assert p.startswith(d); os.makedirs(os.path.dirname(p),exist_ok=True); b=r(x[0]); open(p,'wb').write(b); return len(b)
with T(6) as t: print(n,sum(t.map(f,L)))
