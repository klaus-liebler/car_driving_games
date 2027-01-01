import sys,time; sys.path.insert(0,'.'); import bpy; bpy.ops.wm.read_factory_settings(use_empty=True)
from bau import *; from schnitt import *
t=time.time(); Q,n,L,art,P,F=grundform(4); k=(art==0)|(art==2); L=L[k];art=art[k]; T=np.concatenate([L[:,[0,1,2]],L[:,[0,2,3]]]); g=np.concatenate([art,art])//2; N=Netz(Q,-n,T[:,::-1],{'oben':g}).teil(slice(None)); from relief import anwenden; anwenden(N); print(len(N.P),len(N.T),time.time()-t,N.P[:,0].min())
np.savez('/tmp/w/bl/halb.npz',P=N.P,n=N.n,T=N.T,oben=N.A['oben'],grat=N.A['grat'])
