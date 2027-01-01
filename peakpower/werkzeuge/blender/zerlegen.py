import sys,time; sys.path.insert(0,'.'); import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
from bau import *; from bild import *; from teile import *
t=time.time(); d=np.load('/tmp/w/bl/halb.npz'); N=Netz(d['P'],d['n'],d['T'],{'oben':d['oben'],'grat':d['grat']}); trenne(N); print('Schnitt',time.time()-t,len(N.T)); import collections; print(collections.Counter(N.A['art'].tolist()))
np.savez('/tmp/w/bl/teile.npz',P=N.P,n=N.n,T=N.T,oben=N.A['oben'],art=N.A['art'],saum=np.maximum(N.A['saum'],np.where(N.A['saum']>0,0,N.A['grat'])*(N.A['art']=='lack')))
