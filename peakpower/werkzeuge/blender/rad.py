# Rad: Geländereifen und zehnarmige Gabelspeichenfelge, Nabe im Ursprung, außen = +x
import numpy as np,math
from formen import *
def rad(R=.40,B=.265):
    h=B/2; TAU=2*math.pi
    dreh('reifen',[(x*h,r*R) for x,r in [(-.74,.63),(-.90,.645),(-1.0,.70),(-1.035,.77),(-1.02,.85),(-.96,.91),(-.85,.945),(-.5,.962),(0,.966),(.5,.962),(.85,.945),(.96,.91),(1.02,.85),(1.035,.77),(1.0,.70),(.90,.645),(.74,.63)]],44,winkel=60)
    for s in(1,-1):
        for r,x in((.685,.975),(.80,1.03)): dreh('reifen',[((x-.006)*h*s,(r-.008)*R),((x+.016)*h*s,r*R),((x-.006)*h*s,(r+.008)*R)][::s],44,winkel=60)
    n=34; l=TAU*R/n
    def klotz(b,t,q,x,y,dreh_,kipp,a,sx=.14,sz=.16):
        P=np.array([(i*b/2*(1-sx*(j>0)),j*t/2,k*q/2*(1-sz*(j>0))) for i in(-1,1) for j in(-1,1) for k in(-1,1)]); T=[[2,3,7],[2,7,6],[0,2,6],[0,6,4],[1,5,7],[1,7,3],[0,1,3],[0,3,2],[4,6,7],[4,7,5]]; M=rot(a,0,0)@(rot(0,dreh_,0) if not kipp else rot(0,0,kipp)@rot(0,dreh_,0)); p=rot(a,0,0)@np.array([x,y,0]); lege('reifen',P,T,M,p,winkel=20)
    for i in range(n):
        a=i*TAU/n
        for s in(1,-1):
            b=a+(TAU/n/2 if s>0 else 0); k=i%2
            klotz(.34*h,.036,l*.62,s*h*.78,R*.967,s*.14,-s*.10,b); klotz(.26*h,.034,l*.30,s*h*.46,R*.984,s*.6,0,b+TAU/n*.22); klotz(.25*h,.034,l*.34,s*h*.40,R*.984,-s*.5,0,b-TAU/n*.24)
            klotz(.030,.075 if k else .05,l*.52,s*h*.995,R*(.88 if k else .90),0,-s*.10,b,.1,.2)
        klotz(.24*h,.034,l*.42,0,R*.986,.55 if i%2 else -.55,0,a+TAU/n*.3)
    r=R*.645
    dreh('felge',[(-h*.80,r*1.0),(-h*.84,r*1.03),(-h*.62,r*.945),(h*.3,r*.90),(h*.62,r*.935)][::-1],48); dreh('felge',[(-h*.80,r),(-h*.6,r*.925),(h*.3,r*.885),(h*.66,r*.925),(h*.76,r*.935),(h*.80,r*.955),(h*.885,r*.965),(h*.90,r*.985),(h*.885,r*1.015),(h*.80,r*1.03)],56,innen=True)
    N=10
    for i in range(N):   # Gabelspeichen: ein Steg teilt sich in zwei Arme, mit Fase
        a=i*TAU/N
        def steg(L):
            P=[]
            for q,x,z,b,d in L:
                for dx,kk in((-d,-1),(-.006,-1),(0,-.66),(0,.66),(-.006,1),(-d,1)): P.append((x*h+dx,q*r,z*r+kk*b*r))
            T=[]
            for k in range(len(L)-1):
                for j in range(5): o=k*6+j; T+=[[o,o+6,o+7],[o,o+7,o+1]]
            lege('felge',P,T,rot(a,0,0),winkel=30)
        steg([(.25,.56,0,.075,.03),(.36,.66,0,.060,.034),(.50,.74,0,.050,.032),(.60,.77,0,.056,.03)])
        for s in(1,-1): steg([(.56,.766,s*.018,.036,.03),(.70,.79,s*.070,.034,.028),(.84,.795,s*.120,.034,.026),(.95,.78,s*.158,.046,.026)])
    dreh('felge',[(h*.3,r*.34),(h*.58,r*.335),(h*.63,r*.30),(h*.62,r*.20),(h*.56,r*.185),(h*.56,0)],30)
    dreh('rot',[(h*.55,r*.155),(h*.74,r*.15),(h*.78,r*.125),(h*.78,r*.09),(h*.70,r*.08),(h*.70,0)],12,winkel=25)
    for i in range(5):
        a=i*TAU/5+.3; c=rot(a,0,0)@np.array([h*.60,r*.255,0]); dreh('tief',[(0,.016),(.008,.016),(.008,0)],12,pos=c); dreh('alu',[(0,.010),(.020,.010),(.023,.007),(.023,0)],6,pos=c,winkel=20)
    for i in range(20): a=i*TAU/20+.1; dreh('alu',[(h*.895,.0052),(h*.895+.005,.0045),(h*.895+.005,0)],6,pos=rot(a,0,0)@np.array([0,r*.985,0]))
    dreh('rot',[(h*.72,.011),(h*.9,.011),(h*.9,0)],8,pos=rot(1.0,0,0)@np.array([0,r*.90,0]))
def bremse(R=.40,B=.265):
    r=R*.645
    dreh('scheibe',[(-.011,r*.42),(-.011,r*.74),(.011,r*.74),(.011,r*.42)],40); dreh('tief',[(-.03,.0),(-.03,r*.42),(.022,r*.40),(.022,0)],24)
    for s in(1,-1):
        for i in range(24): a=i*2*math.pi/24; dreh('tief',[(0,.0055),(.0012,.0055),(.0012,0)][:: 1],6,pos=rot(a,0,0)@np.array([.011 if s>0 else -.0122,r*(.50+.09*(i%3)),0]))
