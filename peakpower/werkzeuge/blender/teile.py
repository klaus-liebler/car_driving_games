# Karosserie (linke Hälfte) in Teile schneiden: Lack, Scheiben, Leuchten, Gitter, Verkleidung, Fugen
import numpy as np
from schnitt import *
from formen import bahn
RAD=1.47
# ---- Umrisse
FENSTER=rund([(.665,.797,.03),(.50,.800,.3),(-.3,.812,.3),(-1.0,.838,.3),(-1.40,.862,.10),(-1.52,.902,.05),(-1.30,.985,.12),(-.95,1.045,.4),(-.50,1.071,.4),(-.10,1.060,.4),(.20,.992,.5),(.50,.877,.3)],.03)
def einzug(f,d): return lambda x,y: f(x,y)+d
f_fen=lambda z,y: sdf(FENSTER,z,y)
B1,B2=(-.205,-.262),(-1.045,-1.075)     # B-Säule, Trennsteg hinten (z oben/unten fast senkrecht)
steg=lambda z,y,a,b,n: np.maximum(z-(a+n*(y-.8)),(b+n*(y-.8))-z)
SCHEIBE=rund([(0,1.008),(.30,.985),(.56,.925),(.735,.83,.06),(.69,.62,.3),(.625,.33,.3),(.545,.115,.07),(.28,.165),(0,.185),(-.28,.165),(-.545,.115,.07),(-.625,.33,.3),(-.69,.62,.3),(-.735,.83,.06),(-.56,.925),(-.30,.985)],.2)
DACHG=rund([(.50,.055,.05),(.49,-.5,.4),(.47,-1.13,.07),(0,-1.17,.5),(-.47,-1.13,.07),(-.49,-.5,.4),(-.50,.055,.05),(0,.115,.5)],.05)
HECKS=rund([(.455,-1.36,.06),(.49,-1.70,.3),(.545,-1.98,.08),(.28,-2.075,.3),(0,-2.10,.3),(-.28,-2.075,.3),(-.545,-1.98,.08),(-.49,-1.70,.3),(-.455,-1.36,.06),(0,-1.40,.5)],.05)
_h=bahn([(.79,.86,0),(.745,1.15,0),(.69,1.50,0),(.625,1.84,0),(.525,2.09,0),(.31,2.215,0),(0,2.255,0),(-.31,2.215,0),(-.525,2.09,0),(-.625,1.84,0),(-.69,1.5,0),(-.745,1.15,0),(-.79,.86,0)],90)[:,:2]; HAUBE=np.r_[_h,[(-.64,.945),(-.34,1.055),(0,1.085),(.34,1.055),(.64,.945)]]
TUEREN=rund([(.865,1.2,.01),(.872,.60,.2),(.852,.10,.06),(-.70,.082,.10),(-.86,.19,.12),(-1.005,.46,.25),(-1.18,.60,.15),(-1.30,.76,.1),(-1.33,1.2,.01)],.05)
LADE=rund([(1.045,.50),(.935,.50),(.935,.625),(1.045,.625)],.022)
GRIFF=[rund([(a,.632),(a-.19,.637),(a-.19,.672),(a,.667)],.016) for a in(-.02,-.93)]
KLAPPE=rund([(0,.475),(.50,.475,.05),(.60,.60,.06),(.665,.80,.1),(.66,1.3,.01),(-.66,1.3,.01),(-.665,.80,.1),(-.60,.60),(-.50,.475)],.05)
# Leuchten: Blick von vorn schräg, a = Achse quer
C,S=np.cos(.62),np.sin(.62); q_v=lambda P: P[:,0]*C-(P[:,2]-2.1)*S
LEUCHTE=rund([(.475,.400,.02),(.74,.393,.05),(.945,.508,.04),(1.058,.590,.02),(.90,.603,.12),(.70,.560,.2),(.505,.482,.03)],.03)
MASKE=rund([(0,.258),(.43,.258,.03),(.525,.335,.02),(.475,.412,.03),(0,.420),(-.475,.412,.03),(-.525,.335,.02),(-.43,.258,.03)],.03)
GITTER=rund([(0,-.005),(.46,-.005,.04),(.555,.10,.03),(.50,.155,.03),(0,.165),(-.5,.155),(-.555,.10),(-.46,-.005)],.05)
SCHLITZ=rund([(.60,.02,.03),(.735,.055,.03),(.80,.30,.03),(.755,.325,.02),(.70,.20,.1),(.60,.11,.04)],.03)
RUECK=rund([(0,.606),(.56,.606,.1),(.84,.590,.02),(.915,.640,.015),(.90,.694,.02),(.60,.662,.1),(0,.654),(-.5,.654),(-.5,.606)],.01)
NUMMER=rund([(.28,.33),(.31,.50),(-.31,.50),(-.28,.33)],.03)
DIFF=rund([(0,.245),(.60,.245,.05),(.74,.10,.05),(.80,-.2),(-.80,-.2),(-.74,.1),(-.60,.245)],.05)
SCHWELL=lambda z: np.interp(z,[-2.6,-1.9,-1.0,-.85,.85,1.0,2.0,2.5],[.16,.13,.085,.055,.055,.075,.03,.012])
ECKIG=lambda z,y,m: ((np.abs(z-m)/.487)**2.5+(np.maximum(y+.0,0)/.498)**2.5)**(1/2.5)*.49-.49
def trenne(N):
    obn=np.zeros(len(N.P),bool); obn[N.T[N.A['oben']==1]]=True; N.A['art']=np.zeros(len(N.T),int)
    X=lambda P:P[:,0]; Y=lambda P:P[:,1]; Z=lambda P:P[:,2]
    vorn=lambda P:P[:,2]>1.55; hint=lambda P:P[:,2]<-1.75
    seite=lambda P:(P[:,0]>.5)&(abs(P[:,2])<1.9)
    def S(fn,wo,ds=(0,)):
        for d in ds: N.schneide(lambda P:fn(P)-d,wo)
    nahe=lambda P,f,d:f(P)<d
    N.teile(lambda P:((P[:,0]>.7)&(P[:,2]>.90)&(P[:,2]<1.09)&(P[:,1]>.46)&(P[:,1]<.66))|((P[:,0]>.7)&(P[:,1]>.60)&(P[:,1]<.70)&(((P[:,2]>-.25)&(P[:,2]<.02))|((P[:,2]>-1.16)&(P[:,2]<-.89)))))
    G=(-.0026,.0026); GF=(-.0075,-.0026,.0026,.0075)
    # Reihenfolge beliebig: erst schneiden, dann benennen
    fen=lambda P:f_fen(Z(P),Y(P)); wf=lambda P:(P[:,0]>.58)&(P[:,2]<.9)&(P[:,1]>.7)&(P[:,2]>-1.75); S(fen,wf,(-.014,0,.003))
    b1=lambda P:steg(Z(P),Y(P),B1[0],B1[1],.06); b2=lambda P:steg(Z(P),Y(P),B2[0],B2[1],.35); wfi=lambda P:wf(P)&(fen(P)<.01); S(b1,wfi); S(b2,wfi)
    oben=lambda P:(P[:,1]>.7)
    sch=lambda P:sdf(SCHEIBE,X(P),Z(P)); ws=lambda P:oben(P)&(P[:,2]>.0)&(P[:,2]<1.2)&(P[:,0]<.8); S(sch,ws,(-.03,0,.004))
    dg=lambda P:sdf(DACHG,X(P),Z(P)); wd=lambda P:(P[:,1]>.95)&(P[:,2]<.2)&(P[:,2]>-1.3); S(dg,wd,(0,.004))
    hs=lambda P:sdf(HECKS,X(P),Z(P)); wh=lambda P:(P[:,1]>.8)&(P[:,2]<-1.2)&(P[:,0]<.66); S(hs,wh,(-.03,0,.004))
    hb=lambda P:sdf(HAUBE,X(P),Z(P)); wb=lambda P:(P[:,1]>.5)&(P[:,2]>.8)&(P[:,2]<2.3)&(P[:,0]<.84)&(P[:,2]+P[:,1]*.9<2.79); S(hb,wb,GF)
    tu=lambda P:sdf(TUEREN,Z(P),Y(P)); wt=lambda P:(P[:,0]>.6)&(P[:,2]<1.2)&(P[:,2]>-1.5)&(P[:,1]<1.0)&(P[:,1]>.02); S(tu,wt,GF)
    tm=lambda P:Z(P)+.235+.05*(.8-Y(P)); wm=lambda P:wt(P)&(tu(P)<.004)&(P[:,1]<.815); S(tm,wm,GF)
    ld=lambda P:sdf(LADE,Z(P),Y(P)); wl=lambda P:(P[:,0]>.7)&(P[:,2]>.85)&(P[:,2]<1.15); S(ld,wl,GF)
    gr=lambda P:np.minimum(sdf(GRIFF[0],Z(P),Y(P)),sdf(GRIFF[1],Z(P),Y(P))); wg=lambda P:(P[:,0]>.7)&(P[:,1]>.55)&(P[:,1]<.75)&(P[:,2]<.1)&(P[:,2]>-1.25); S(gr,wg,GF)
    kl=lambda P:sdf(KLAPPE,X(P),Y(P)); wk=lambda P:(P[:,2]<-1.85)&(P[:,0]<.85)&(P[:,1]>.4)&(P[:,1]<1.0); S(kl,wk,GF)
    le=lambda P:sdf(LEUCHTE,q_v(P),Y(P)); wv=lambda P:(P[:,2]>1.55)&(P[:,0]>.3)&(P[:,1]>.35)&(P[:,1]<.68)&(P[:,0]<.96); S(le,wv,(0,.012)); _a,_b=np.array((.690,.432)),np.array((.505,.560)); _e=(_b-_a)/np.linalg.norm(_b-_a); na=lambda P:(P[:,0]-_a[0])*_e[1]-(P[:,1]-_a[1])*_e[0]; wna=lambda P:(P[:,2]>1.7)&(P[:,0]>.46)&(P[:,0]<.74)&(P[:,1]>.41)&(P[:,1]<.60)&(hb(P)>.0026)&(le(P)>.012); S(na,wna,GF)
    gi=lambda P:sdf(GITTER,X(P),Y(P)); wgi=lambda P:(P[:,2]>1.9)&(P[:,1]<.25); S(gi,wgi,(0,.006)); sl=lambda P:sdf(SCHLITZ,X(P),Y(P)); S(sl,lambda P:wgi(P)|((P[:,2]>1.7)&(P[:,1]<.4)),(0,.006))
    ru=lambda P:sdf(RUECK,X(P),Y(P)); wr=lambda P:(P[:,2]<-1.85)&(P[:,1]>.5)&(P[:,1]<.75); S(ru,wr,(0,.003,.008))
    nu=lambda P:sdf(NUMMER,X(P),Y(P)); wn=lambda P:(P[:,2]<-2.1)&(P[:,1]<.55)&(P[:,1]>.28); S(nu,wn,(0,.006)); di=lambda P:sdf(DIFF,X(P),Y(P)); wdi=lambda P:(P[:,2]<-1.9)&(P[:,1]<.32); S(di,wdi)
    sw=lambda P:Y(P)-SCHWELL(Z(P)); S(sw,lambda P:P[:,1]<.25)
    rl=lambda P:np.minimum(ECKIG(Z(P),Y(P),RAD),ECKIG(Z(P),Y(P),-RAD)); S(rl,lambda P:(P[:,0]>.4)&(P[:,1]<.62)&(abs(abs(P[:,2])-RAD)<.65))
    M=N.mitte(); a=np.array(['lack']*len(M),dtype='<U8')
    def setze(k,n): a[k]=n
    setze((sw(M)<0),'dunkel'); setze(wdi(M)&(di(M)<0),'dunkel')
    setze(wgi(M)&(gi(M)<0),'gitter'); setze((M[:,2]>1.7)&(M[:,1]<.4)&(sl(M)<0),'schlitz'); setze(wn(M)&(nu(M)<0),'nummer'); pass
    for f,w,t in((tu,wt,1),(tm,wm,1),(ld,wl,.7),(gr,wg,.7),(hb,wb,1),(kl,wk,1),(na,wna,1)): setze(w(M)&(abs(f(M))<.0026)&(a=='lack'),'fuge')
    setze(wg(M)&(gr(M)<-.0026),'griff'); setze(wv(M)&(le(M)<0),'leuchte'); setze(wv(M)&(le(M)>0)&(le(M)<.012),'rahmen'); setze(wr(M)&(ru(M)<0),'rueck'); setze(wr(M)&(ru(M)>0)&(ru(M)<.003),'fuge')
    k=ws(M)&(sch(M)<.004); setze(k,'rand'); setze(k&(sch(M)>0),'fuge'); setze(k&(sch(M)<-.03),'glas')
    k=wd(M)&(dg(M)<.004); setze(k,'dachglas'); setze(k&(dg(M)>0),'fuge'); k=wh(M)&(hs(M)<.004); setze(k,'rand'); setze(k&(hs(M)>0),'fuge'); setze(k&(hs(M)<-.03),'glas')
    k=wf(M)&(fen(M)<.003); setze(k,'rand'); setze(k&(fen(M)>0),'fuge'); setze(k&(fen(M)<-.014)&(b1(M)>0)&(b2(M)>0),'glas')
    setze((rl(M)<0)&(M[:,0]>.4),'weg'); setze((M[:,1]<-.0)&(rl(M)<0),'weg'); 
    s=np.zeros(len(M),bool)
    for f,w in((tu,wt),(tm,wm),(ld,wl),(gr,wg),(hb,wb),(kl,wk),(na,wna)): s|=w(M)&(abs(f(M))<.0075)
    N.A['saum']=(s&(a!='fuge')).astype(int); N.A['art']=a; return N
