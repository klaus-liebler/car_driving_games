# Netz für das Spiel: Lage 0,1 mm (int16), Normale oktaedrisch (2 x int16), Bildlage uint16, Dreiecke uint16
import pickle,json,base64,numpy as np
A=pickle.load(open('/tmp/w/bl/wagen.pkl','rb')); b=lambda a:base64.b64encode(a.tobytes()).decode()
def okt(n): n=n/abs(n).sum(1)[:,None]; q=n[:,:2].copy(); u=n[:,2]<0; q[u]=(1-abs(n[u][:,[1,0]]))*np.where(n[u][:,:2]>=0,1,-1); return np.round(q*32767).astype('<i2')
aus={'ersatz':[round(float(x),4) for x in A['ersatz']]}
for z in('halb','ganz','rad','bremse','schild'):
    aus[z]={}
    for m,(P,n,U,T) in A[z].items():
        K=np.c_[np.round(P*1e4).astype(int),okt(n)] if U is None else np.c_[np.round(P*1e4).astype(int),okt(n),np.round(np.clip(U,0,1)*65535).astype(int)]; K,v=np.unique(K,axis=0,return_inverse=True); T=v.ravel()[np.asarray(T).ravel()].reshape(-1,3); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]; assert len(K)<65536,(m,len(K))
        # Punkte in Reihenfolge der Dreiecke: besser zu packen und schneller zu zeichnen
        o=list(dict.fromkeys(T.ravel().tolist())); r=np.zeros(len(K),int); r[o]=np.arange(len(o)); K=K[o];T=r[T]
        d={'p':b(K[:,:3].astype('<i2')),'n':b(K[:,3:5].astype('<i2')),'i':b(T.astype('<u2'))}
        if U is not None: d['u']=b(K[:,5:7].astype('<u2'))
        aus[z][m]=d
json.dump(aus,open('/tmp/w/bl/sperber.json','w'),separators=(',',':')); import os,gzip; print('JSON',os.path.getsize('/tmp/w/bl/sperber.json'),'gepackt',len(gzip.compress(open('/tmp/w/bl/sperber.json','rb').read())))
