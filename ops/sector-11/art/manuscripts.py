"""Hand-bound manuscripts, a curved vellum spread and feathered desk quill."""
from math import cos, pi, sin, tau
from random import Random
from atelier import O, X, spline
from ornament import foil, rosette

CALF, PAPER, GOLD, INK = 'leather','paper','brass',(.091,.073,.062)


def binding(m,h=.06,tone=1.,decorated=True):
    w,d=.238,.308
    # Gilt headcaps, raised sewing stations and a round spine turned to -X.
    for y in (.004,h-.004):
        m.box((.002,y,0),(w-.004,.008,d),CALF,tone,.002,2)
    m.box((.007,h*.5,0),(.21,h-.014,d-.017),PAPER,.78,.002)
    with m.at((-.102,h*.5,0),rx=pi*.5,scale=(.59,1,1.)):
        m.turn(O,[(0,-d*.5),(h*.496,-d*.5),(h*.5,d*.5),(0,d*.5)],
               CALF,tone,14)
        if not m.far:
            with m.at(scale=(1,1,.843)):
                for z in (-.128,-.057,.057,.128):
                    m.turn((0,z,0),[(h*.5,-.004),(h*.593,-.002),(h*.593,.002),
                           (h*.5,.004)],GOLD,.774,14)
    if m.far:
        return
    # Compressed signatures are uneven and sit just inside the book boards.
    for i in range(1,5):
        y=.009+(h-.018)*i/5
        m.box((.011,y,0),(.202+.002*sin(i),.0014,d-.016),PAPER,.538,0)
    if decorated:
        with m.at((.008,h,0),rx=-pi/2):
            for i in (0,1):
                m.sweep([(-.089+.008*i,-.133+.01*i,0),(.089-.008*i,-.133+.01*i,0),
                         (.089-.008*i,.133-.01*i,0),(-.089+.008*i,.133-.01*i,0)],
                        .0017,GOLD,.862,5,True)
            foil(m,O,.058,.0029,GOLD,.886,5)
            rosette(m,O,.034,GOLD,.784,7,False)
            for x in (-.075,.075):
                for y in (-.115,.115):
                    rosette(m,(x,y,0),.012,GOLD,.861,4,False)
    for z in (-.091,.091):
        m.box((.105,h-.001,z),(.034,.005,.017),GOLD,.744,.001)
        m.box((.118,h*.5,z),(.008,h-.005,.017),GOLD,.643,.002)


def book(m):
    binding(m)


def bookpile(m):
    y=.0
    for i,(h,x,z,a,scale,c) in enumerate([
        (.073,-.012,.0,-.251,1.114,(.618,.531,.367)),
        (.061,.006,.01,.186,.994,(.341,.513,.407)),
        (.077,-.021,-.005,-.479,1.013,(.432,.291,.176)),
        (.058,.019,.001,.349,.879,(.318,.496,.533))]):
        with m.at((x,y,z),ry=a+.02,scale=(scale,1.,scale)):
            binding(m,h,c,i==3)
        y+=h


def openbook(m):
    rng=Random(932)
    width,depth=.245,.149
    # Each leaf curls down into the sewn valley. All ruled lines and initial
    # letters follow these same positions to avoid floating ink in profile.
    def top(x,z):
        t=x/width
        return (.052+.027*sin(pi*t**.53)+.005*sin(pi*t)+.007*(1.-t)**4
                +.0033*sin(32*z+.37+2.66*t)*(.17+.835*t))
    for sign in (-1,1):
        with m.at(scale=(sign,1.,1.)):
            m.box((.13,.005,0),(.256,.01,.32),CALF,(.693,.51,.307),.003)
            # The grain runs continuously along the open top and page edges.
            def leaf(u,v,i,j):
                x,z=u*width,depth*(1.-2*v)
                return x,top(x,z),z
            n=m.steps(23,9)
            d=m.steps(9,4)
            m.grid(n,d,leaf,PAPER,wrap=False,tint=lambda u,v,i,j:.839+.16*sin(pi*u)**.4)
            def edge(u,v,i,j):
                x=width-.004*sin(v*pi)
                z=depth*(2*u-1.)
                return x,.011+(top(width,z)-.011)*v,z
            def side(u,v,i,j):
                x=u*width
                z=(depth-.002*sin(v*pi))*side_sign
                return x,.009+(top(x,depth*side_sign)-.009)*v,z
            rows=m.steps(14,3)
            tint=lambda u,v,i,j:.752+.181*cos(j*pi)
            m.grid(d,rows,edge,PAPER,wrap=False,flip=True,tint=tint)
            for side_sign in (-1,1):
                m.grid(n,rows,side,PAPER,wrap=False,flip=side_sign<0,tint=tint)
            if m.far:
                continue
            def line(x,z,x2,z2,r,c,mat=PAPER,lift=.00086):
                # Gutter slope is steepest at the first centimetre.
                k=max(1,round(abs(x2-x)*89+abs(z2-z)*31))
                def strip(u,v,i,j):
                    xx=x+(x2-x)*u
                    zz=z+(z2-z)*u
                    if abs(x-x2)>abs(z-z2):
                        zz+=(v-.5)*r
                    else:
                        xx+=(v-.5)*r
                    return xx,top(xx,zz)+lift,zz
                m.grid(k,1,strip,mat,c,wrap=False,flip=abs(x-x2)>abs(z-z2))
            for x in (.031,.219):
                line(x,-.133,x,.133,.0016,(.62,.306,.158))
            for z in (-.133,.133):
                line(.031,z,.219,z,.0016,(.58,.317,.17))
            for col in range(2):
                left=.041+.09*col
                for row in range(23):
                    z=-.112+row*.01012
                    if row<4 and col==0:
                        continue
                    used=.0
                    for i in range(rng.choice([3,4,5])):
                        w=min(.076-used,rng.uniform(.009,.03))
                        if w<=0:
                            break
                        c=(.457,.093,.064) if row in (0,7,16) else INK
                        line(left+used,z,left+used+w,z+.0004*cos(i+row),
                             rng.uniform(.0014,.0021),c)
                        # Tiny ascenders and descending hairlines, as in
                        # abraded blackletter. Fragments follow the leaf.
                        for j in range(int(w/.0035)):
                            xx=left+used+.001+j*.0035
                            h=rng.uniform(.0018,.0036)
                            line(xx,z-h,xx+.00074,z+.0019,.0014,c,lift=.00103)
                        used+=w+rng.uniform(.002,.005)
            x=.081
            for z in (-.114,-.086):
                line(x-.028,z,x+.028,z,.0046,(.678,.157,.075))
            line(x,-.117,x,-.082,.009,(.647,.09,.053))
            with m.at((x,top(x,-.102)+.001,-.102),rx=-pi/2):
                rosette(m,O,.013,GOLD,.819,6,False)
    m.spindle((0,.022,-.161),(0,.022,.162),.021,CALF,.675,11)
    if not m.far:
        # A single worn silk ribbon is caught between two gatherings.
        m.sweep([(.001,.06,-.145),(.004,.061,.009),(.0,.06,.144),(.0,.038,.167),
                 (.014,.011,.183),(.059,.006,.195)],.008,'velvet',.581,6,ref=X,flatten=.18)


def quill(m):
    m.turn(O,[(0,0),(.044,0),(.057,.012),(.056,.051),(.041,.072),
           (.03,.078),(.028,.091),(.036,.095),(.035,.103),(.023,.103),
           (.021,.084),(0,.084)],'ceramic',(.107,.169,.198),26,7,.14)
    if not m.far:
        # A repoussé brass collar above the fluted ink reservoir.
        m.turn(O,[(.039,.067),(.039,.072),(.035,.076),(.03,.078)],
               GOLD,.782,28,7,.066)
        for i in range(7):
            a=tau*(i+.25)/7
            with m.at(ry=a):
                m.sweep([(0,.016,.06),(0,.025,.063),(0,.048,.063),(0,.063,.055)],
                        [.0029,.002,.0022,.003],GOLD,.732,5)
                m.egg((0,.036,.063),(.005,.008,.0019),GOLD,.944,8,5)
    for y,r in ((.013,.059),(.093,.0375)):
        m.turn((0,y,0),[(r-.009,-.005),(r,.0),(r,.006),(r-.009,.009)],GOLD,.894,14)
    m.turn((0,.087,0),[(0,0),(.021,0),(.021,.003),(0,.004)],'iron',.16,12)
    path=[(.0,.078,.0),(-.024,.149,-.012),(-.059,.237,-.015),
          (-.082,.311,-.007),(-.089,.376,.0),(-.118,.449,.018)]
    n=m.steps(11,4)
    shaft=spline(path,n)
    m.sweep(shaft,[.0046-.0038*(i/(len(shaft)-1)) for i in range(len(shaft))],
            PAPER,.914,6,ref=X)
    start=n
    end=len(shaft)-1
    for side in (-1,1):
        def vane(u,v,i,j):
            x,y,z=shaft[start+j]
            width=(.044+.008*side)*sin(v*pi)**.714*(.951+.046*cos(5*j+side))
            if j in ((6,18,33,36) if side<0 else (9,13,21,29,38)):
                width*=.45+.2*cos(2.34*j)
            tip=(.031+.007*side)*u*sin(pi*v)
            return (x+side*width*u-.31*tip,y+tip,
                    z+(.009*sin(pi*u)+.003*side*u-.007*u*u)*sin(pi*v))
        # One two-sided vane. Coincident opposing polygons would shadow
        # each other during the AO bake and flicker when seen edge-on.
        m.grid(m.steps(5),end-start,vane,PAPER,wrap=False,flip=side<0,
               tint=lambda u,v,i,j:(.95+.025*sin(j*2.543+u),.965-.061*u,.951-.13*u))
        if not m.far:
            for j in range(1,end-start-1):
                line=[vane(i/5,j/(end-start),i,j) for i in range(6)]
                m.sweep(line,[.00063,.00069,.00047,.0004,.00032,.00015],
                        PAPER,.927 if j%4 else .665,4)
