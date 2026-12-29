"""Two wall-bonded ossuary sections. Three small bays alternate with two large.

The space between each stone reveal is real and the bones cast individual
contact shadows. Origin is on the *back* of the shelving, flush to the wall.
"""
from functools import partial
from math import pi
from random import Random

from anatomy import bone, skull
from ornament import arch, foil, lancet, rosette

ROCK='stone'


def bones(m,wide):
    rng=Random(1945 if wide else 11)
    n=2 if wide else 3
    pitch=3.313/n
    w=pitch-.129
    shelf=1.899 if wide else 1.989
    rise=.983 if wide else .754
    # Cut back the solid spandrels to the exact circular arches. Neither
    # face-applied dark planes nor disguised images are used for the recess.
    m.box((0,1.451,.045),(3.429,2.89,.09),ROCK,.193,.003)
    for j in range(n+1):
        x=pitch*(j-.5*n)
        m.box((x,1.445,.26),(.128,2.878,.398),ROCK,.418,.013)
        m.turn((x,.149,.447),[(0,0),(.07,0),(.069,.08),(.05,.143),
               (.044,2.667-rise-.215),(.066,2.667-rise-.132),(.073,2.667-rise-.082),
               (0,2.667-rise-.075)],ROCK,.648,9)
    m.box((0,.09,.263),(3.468,.18,.526),ROCK,.579,.016)
    m.box((0,2.894,.263),(3.468,.072,.526),ROCK,.647,.014)
    for j in range(n):
        x=(j-(n-1)/2)*pitch
        with m.at((x,0,0)):
            opening=lancet(w,2.761,rise,m.steps(9))
            half=opening[2:][::-1]
            m.cut((0,.0,.262),half+[(w/2,2.892),(-w/2,2.892)],.39,ROCK,.512,.004,1)
            arch(m,(0,.129,.473),w+.067,2.681,.04,ROCK,.747,rise+.039,seg=9)
            if not m.far:
                arch(m,(0,.16,.442),w-.032,2.563,.019,ROCK,.602,rise-.038,seg=8)
                # The little flower high in the recess is carved through
                # dust-blackened stone beneath the corbel, well above heads.
                foil(m,(0,2.429,.111),.143,.016,'marble',.43,5,18)
                rosette(m,(0,2.429,.117),.076,'marble',.58,5,False)
            ys=(.219,.789,1.353,shelf)
            for level,y in enumerate(ys):
                m.box((0,y-.038,.262),(w+.02,.076,.451),ROCK,.598,.01)
                if not m.far:
                    m.box((0,y-.037,.484),(w+.024,.025,.031),ROCK,.721,.006)
                if level==3:
                    break
                end=ys[level+1]-.073
                # Front rows of long bones, the next tier laid down at right
                # angles. Draw their condyles against the dark rear courses.
                rows=(11 if level==2 and not wide else 10)-((j+level*2)%3)
                total=3 if wide else 2
                for row in range(rows):
                    height=y+row*.039-.006
                    crossed=(row%3)==2
                    if crossed:
                        for k in range(total*5):
                            dx=(k-(total*5-1)/2)*.083
                            turn=rng.uniform(-.05,.05)+rng.choice([0,pi])
                            angle=rng.uniform(-.058,.058)
                            sz=rng.uniform(.8,1.02)
                            tone=.434+rng.random()*.421
                            if not m.far or k%2==0:
                                with m.at((dx,height,.285),rx=angle,ry=turn,scale=(1.05,1.09,sz)):
                                    bone(m,True,tone)
                    else:
                        for rear in (0,1):
                            for k in range(total):
                                dx=(k-(total-1)*.5)*.431+rng.uniform(-.049,.049)
                                turn=pi*.5+rng.uniform(-.237,.247)+rng.choice([0,pi])
                                angle=rng.uniform(-.103,.103)
                                sz=rng.uniform(.983,1.167)
                                tone=.391+rng.random()*.386-.167*rear
                                if rear and m.far:
                                    continue
                                with m.at((dx,height,.406-.173*rear),rx=angle,
                                          ry=turn,scale=(1.,1.27 if m.far else 1.17,sz)):
                                    bone(m,True,tone)
            for k in (-1,0,1):
                a=.251 if not wide else .338
                with m.at((k*a,shelf+.001,.303+rng.uniform(-.042,.064)),
                          ry=rng.uniform(-.461,.591),rz=rng.uniform(-.061,.061),
                          scale=rng.uniform(1.018,1.143)):
                    skull(m,variant=j*3+k+1,compact=True)
            if not m.far:
                for k in (-1,1):
                    with m.at((k*.201,shelf-.003,.472),rx=.03,ry=1.62,scale=.814):
                        bone(m,True,.674)


def pieces(_):
    return [('bones',partial(bones,wide=False),True),
            ('bones2',partial(bones,wide=True),True)]
