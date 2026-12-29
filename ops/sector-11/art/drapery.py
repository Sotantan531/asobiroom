"""Garments of the ambulatory.

The same parametric body carries the hem, cord and upper layers. Folds
tighten at the waist, spread over the planted knee and close in the gaps
between the two feet. Individual drapes hang from their own anchor points.
"""
from bisect import bisect_right
from functools import lru_cache
from math import cos, pi, sin, tau
from mathutils import Vector
from atelier import O, clamp, smooth
from faces import MARBLE, HEM, gauss
from ornament import rosette

ANGELS = {5,16}
VEILED = {1,11}
COURT = {4,7,14}
CLERGY = {0,10}
FRIARS = {3,6,8,13,17}
SLENDER = {1,5,7,11,15,16}


class Drapery:
    def __init__(self,m,seed):
        self.m=m
        self.seed=seed
        self.kneel=seed==6
        self.base=.401 if self.kneel else 0.
        self.phase=seed*2.374
        self.side=1 if seed in (1,3,4,8,10,15) else -1
        self.shift=.018*sin(self.phase)
        self.step=.91 if seed in (5,12,15) else .36+.265*cos(seed*3.121)
        self.breadth=.901 if seed in SLENDER else 1.046 if seed in (4,8) else .993
        self.waves=13 if seed in CLERGY|COURT else 11 if seed in SLENDER else 9
        self.body()
        if seed in FRIARS:
            self.cowl()
            self.girdle('rope')
            if seed in (3,13):
                self.tabard()
        elif seed in COURT:
            self.girdle('royal')
            self.cloak()
            self.tabard()
        elif seed in CLERGY:
            self.chasuble()
            self.stole()
        elif seed==12:
            self.girdle('rope')
            self.pelerine()
        else:
            self.girdle('gilt' if seed==15 else 'braid')
            self.shawl()
        if seed in (1,3,6,8,11,13,17):
            self.rosary()
        self.section.cache_clear()

    @lru_cache(maxsize=256)
    def section(self,h):
        # Cubic Hermite interpolation keeps the silhouette smooth, even
        # with the shoulders and knees sampled on different vertical grids.
        i=max(0,min(bisect_right(self.heights,h)-1,len(self.heights)-2))
        a,b,c,d=[self.knots[min(len(self.knots)-1,max(0,i+j))] for j in (-1,0,1,2)]
        span=c[0]-b[0]
        t=clamp((h-b[0])/span)
        s=t*t*(3-2*t)
        return tuple((1-s)*b[k]+s*c[k]+t*(1-t)*span*(
             (1-t)*(c[k]-a[k])/(c[0]-a[0])-t*(d[k]-b[k])/(d[0]-b[0]))
             for k in (1,2,3))

    def surface(self,a,h,outer=False):
        w,d,z=self.section(h)
        sa,ca=sin(a),cos(a)
        seed=self.seed
        front=max(0.,ca)
        s=self.side
        hem=1.-smooth(self.base,self.base+.18,h)
        knee=gauss(h-.492,.269)
        gathered=gauss(h-.991,.062)
        waist=gauss(h-1.,.194)
        thigh=gauss(h-.71,.25)
        upper=smooth(1.14,1.45,h)
        tension=gauss(a-.479*s,.492)*knee
        if self.kneel:
            tension=(gauss(abs(a)-.436,.241)-.186)*gauss(h-.483,.139)
        lead=gauss(a-.47*s,.516)*self.step
        phase=self.phase
        # Pleats descend in bias over the raised knee. Valley and ridge
        # shapes differ, avoiding a radially fluted column at ground level.
        slip=(.52*sin(3*a+phase)+.341*cos(5*a+phase*1.12)
              +s*(.713*thigh-1.19*knee+.67*upper)+.44*sin(3.74*h+2*a))
        cord=self.waves*a+slip+.43*sin(5*a+phase+2.33*h)
        cut=(.5-.5*cos(cord))**3
        crest=(.5+.5*cos(cord+.752))**2
        secondary=.5+.5*sin(2*cord+1.454*sin(3*a+phase+6*h))
        scale=(.036+.012*hem-.017*upper-.018*waist)*(1-.76*gathered)
        scale*=1.-.578*tension-.42*upper
        r=scale*(.621*crest-.811*cut+.191*secondary)
        r+=.014*gauss(h-1.044,.026)*(.671+.329*sin(7*a+seed))
        r+=.008*gauss(h-1.132+.063*sin(2*a+phase),.025)*front
        r+=.009*gauss(h-.86-.056*sin(3*a+phase),.041)
        r+=.012*gauss(h-.066+.017*sin(3*a),.049)*hem
        skin=smooth(1.402,1.519,h)
        r*=1-skin
        if outer:
            r=max(.186*r,r*.441+.011)
        x=self.shift*thigh+.009*s*gauss(h-.112,.19)
        z+=.037*thigh*lead+.036*lead*hem+.069*tension
        # Shoulder cloth wraps the chest. The inner shirt rises to a neck.
        z+=front*.014*gauss(h-1.261,.093)
        y=h+.009*hem*(.5+.5*cos(5*a+phase))
        p=Vector((x+sa*(w*self.breadth+r),y,z+ca*(d+r)))
        tone=(.874+.076*crest-.242*cut-.091*hem+.021*sin(3*a+phase))
        return p,tone*(1.-.14*waist)*(1-skin)+.927*skin

    def at(self,a,h,lift=0,outer=False):
        p,_=self.surface(a,h,outer)
        return p+Vector((sin(a)*lift,0.,cos(a)*lift))

    def body(self):
        m=self.m
        flare=.019 if self.seed in COURT else -.028 if self.seed in (3,12) else 0.
        rows=[(0.,.296+flare,.223,-.017),(.039,.289+flare,.218,-.015),
              (.166,.252+flare,.182,-.013),(.364,.219,.161,-.007),
              (.534,.203,.153,-.002),(.699,.193,.153,.002),
              (.824,.186,.138,.008)]
        if self.kneel:
            rows=[(.401,.257,.341,-.011),(.434,.258,.331,-.014),
                  (.505,.245,.299,.003),(.559,.216,.239,.025),
                  (.631,.196,.163,.033),(.756,.176,.156,.011)]
        rows.extend([(.959,.151,.117,.006),(.988,.148,.114,.011),
                     (1.044,.151,.121,.009),(1.15,.171,.143,.0),
                     (1.266,.194,.141,-.008),(1.36,.212,.127,-.011),
                     (1.398,.201,.109,-.011),(1.446,.153,.095,-.009),
                     (1.479,.093,.083,-.01),(1.495,.076,.071,-.007),
                     (1.565,.071,.069,-.005),(1.647,.073,.067,-.004)])
        if self.seed==17:
            rows=rows[:-2]+[(1.538,.073,.072,-.007)]
        self.knots=rows
        self.heights=[row[0] for row in rows]
        samples=[]
        for a,b in zip(rows,rows[1:]):
            num=1 if m.far else max(1,round((b[0]-a[0])/(.061 if a[0]<1.4 else .039)))
            samples.extend(a[0]+i*(b[0]-a[0])/num for i in range(num))
        samples.append(rows[-1][0])
        if m.far:
            samples=[self.base,self.base+.041,*[h for h in (.26,.471,.565,.664,.807,
                     .964,1.044,1.266,1.398,1.446,1.491) if h>self.base+.041],samples[-1]]
        n=55 if not m.far else 20
        vertices=[[self.surface((i/n-.5)*tau,h) for i in range(n)] for h in samples]
        m.grid(n,len(samples)-1,lambda u,v,i,j:vertices[j][i][0],MARBLE,
               tint=lambda u,v,i,j:vertices[j][i][1])
        m.grid(n,1,lambda u,v,i,j:vertices[0][i][0] if j else (0,self.base,0),
               MARBLE,.439)
        if self.seed==17:
            m.grid(n,1,lambda u,v,i,j:(0,rows[-1][0]-.032,0) if j else vertices[-1][i][0],
                   MARBLE,.586)
        if not m.far:
            for h,t in ((self.base+.026,.006),(1.484,.009)):
                m.sweep([self.at((i/n-.5)*tau,h,.001) for i in range(n)],
                        t,MARBLE,HEM,5,True)

    def panel(self,fn,cols,rows,closed=False,light=.872,hem=.009,edge=True,tone=None):
        # A downwards patch, wrapped in the same direction as the tunic.
        # A mitred return meets the undergarment instead of leaving a hole.
        m=self.m
        nx,ny=(max(4,round(cols*.413)),max(3,round(rows*.42))) if m.far else (cols,rows)
        pts=[[Vector(fn(i/nx,j/ny)) for i in range(nx+1)] for j in range(ny+1)]
        m.grid(nx,ny,lambda u,v,i,j:pts[j][i],MARBLE,light,wrap=closed,flip=True,
               tint=lambda u,v,i,j:light*(tone(u,v) if tone else .91+.089*cos(5*u*tau+self.phase+v)))
        def join(line,reverse,loop=False,rise=.034):
            n=len(line)-1
            def fold(u,v,i,j):
                x,y,z=line[i]
                return x*(1-v*.42),y+v*rise,z*(1-v*.42)
            m.grid(n,1,fold,MARBLE,.543,wrap=loop,flip=reverse)
            if not m.far and hem:
                m.sweep(line[:-1] if loop else line,hem,MARBLE,HEM,5,loop)
        join(pts[-1],True,closed)
        if not closed and edge:
            join([p[0] for p in pts],True)
            join([p[-1] for p in pts],False)
        join(pts[0],False,closed,-.018)
        return pts

    def device(self,fn,t,cross=False):
        # Follow the local tangent of the ribbon at each point in a
        # raised quatrefoil. A planar ornament would sink into deep folds.
        m=self.m
        def mark(x,y):
            u,v=.5+x,t-y
            p=fn(u,v)
            da=fn(u+.002,v)-p
            db=fn(u,v+.002)-p
            return p+db.cross(da).normalized()*.005
        if cross:
            m.sweep([mark(0,z) for z in (-.042,-.02,0,.02,.039)],.008,MARBLE,.612,6)
            m.sweep([mark(u,.012) for u in (-.343,0,.343)],.008,MARBLE,.671,6)
            m.egg(mark(0,.012),.013,MARBLE,.939,7,4)
        else:
            outline=[]
            for i in range(28):
                a=tau*i/28
                r=.782+.218*cos(4*a)
                outline.append(mark(.361*r*cos(a),.085*r*sin(a)))
            m.sweep(outline,.005,MARBLE,.69,5,True)
            with m.at(mark(0,0)):
                rosette(m,O,.032,MARBLE,.977,6,False)

    def girdle(self,kind):
        m=self.m
        side=self.side
        phase=self.phase
        rope=kind=='rope'
        n=m.steps(42,16)
        def waist(a):
            return .987+.025*sin(a+phase)+(.014*cos(a) if rope else 0.)
        if rope:
            for k in range(1 if m.far else 2):
                m.sweep([self.at(a,waist(a)-.014*k,.011+.003*sin(9*a))
                         for a in [i*tau/n for i in range(n)]],
                        .011,MARBLE,.783,6,True,rib=3,twist=5.158)
            a=.48*side
            centre=self.at(a,waist(a),.024)
            m.egg(centre,(.022,.031,.019),MARBLE,.793,9,6)
            if not m.far:
                for s in (-1,1):
                    end=.746+.079*s if not self.kneel else .72+.049*s
                    cord=[centre]
                    for i in range(1,10):
                        t=i/9
                        h=(1-t)*centre.y+t*end
                        cord.append(self.at(a+.14*t*s+.075*sin(5*t),h,.022))
                    m.sweep(cord,.009,MARBLE,.82,6,rib=3,twist=3.1)
                    m.egg(cord[-1],(.015,.023,.016),MARBLE,.798,8,5)
        else:
            w=.068 if kind=='royal' else .035
            def belt(u,v,i,j):
                a=tau*u
                return self.at(a,waist(a)+w*(v-.5),.014+.008*sin(pi*v))
            m.grid(n,3,belt,MARBLE,.702)
            if not m.far:
                for v in (0,1):
                    m.sweep([belt(i/n,v,0,0) for i in range(n)],.006,MARBLE,HEM,5,True)
                if kind in ('royal','gilt'):
                    for i in range(-3,4):
                        a=.353*i
                        with m.at(self.at(a,waist(a),.022),ry=a):
                            rosette(m,O,.027 if i else .041,MARBLE,.977,6,False)

    def rosary(self):
        """Beads follow the outside of the folds. The first and last
        beads sit over the girdle, one morning cross terminates the tail."""
        m=self.m
        s=-self.side
        a=.68*s+.091*sin(self.phase)
        h=.983+.025*sin(a+self.phase)
        w=.324 if self.seed in (1,3,13) else .253
        height=.194+.041*sin(.94*self.seed)
        def string(t):
            theta=a+w*(t-.5)
            y=h-height*(4*t*(1.-t))**.973
            return self.at(theta,y,.024+.009*sin(t*pi),True)
        line=[string(i/26) for i in range(27)]
        tail=[self.at(a+.029*sin(i*.434),h-height-i*.017,.032,True) for i in range(1,7)]
        if not m.far:
            m.sweep(line,.0038,MARBLE,.529,4)
            m.sweep([line[13]]+tail,.004,MARBLE,.631,4)
            for i,p in enumerate(line+tail):
                r=.0113 if i in (0,13,26) else .0078
                m.egg(p,(r,r*1.07,r),MARBLE,.819 if i%4 else .647,6,4)
        else:
            m.sweep(line[::2],.006,MARBLE,.699,4)
            m.sweep([line[13],tail[-1]],.0048,MARBLE,.723,4)
        with m.at(tail[-1],ry=a,rz=.166*sin(self.phase)):
            m.box((0,-.034,0),(.013,.075,.011),MARBLE,.898,.002)
            m.box((0,-.023,.0006),(.055,.012,.014),MARBLE,.924,.001)
            if not m.far:
                m.hoop((0,-.023,.002),.018,.0024,MARBLE,.724,12,4)

    def cowl(self):
        # An open, heavy cowl with a soft droop between the two shoulders.
        def wave(u,v):
            a=(u-.5)*tau
            return cos(5*pi*v+.519*cos(3*a+self.phase))
        def fn(u,v):
            a=(u-.5)*tau
            fall=.153+(.273 if self.seed!=3 else .185)*cos(a)**2
            h=1.464-v*(fall+.02*sin(a+self.phase))
            pinch=sin(pi*v)**.734
            r=.012+(.031+.022*wave(u,v))*pinch+.017*gauss(v-.127,.13)
            r+=.019*sin(a)**2*v
            return self.at(a,h,r,True)
        self.panel(fn,40,17,True,.833,.011,
                   tone=lambda u,v:.844+.148*wave(u,v))

    def tabard(self):
        royal=self.seed in COURT
        end=.213 if royal else .14
        side=self.side
        def sash(u,v):
            a=(u-.5)*(.887 if royal else 1.14)+.093*side*sin(pi*v)
            h=.986-v*(.986-end)+(.096 if royal else .034)*v**3*abs(2*u-1)
            r=.016+.01*sin(pi*u)+.007*sin(11*u+self.phase+4*v)
            return self.at(a,h,r,True)
        self.panel(sash,15,14,False,.859,.007)
        if royal and not self.m.far:
            for i in range(3):
                t=.27+.29*i
                self.device(sash,t)

    def chasuble_shape(self,a):
        return .192+.686*abs(cos(a))**1.4+.056*sin(a+self.phase)

    def chasuble_lift(self,a,v):
        return (.006+(.032+.017*sin(8*a+3*v+self.phase))*sin(pi*v)
                +.047*abs(sin(a))*v+.008*(1-cos(5*a+.4*sin(13*v))))

    def chasuble(self):
        def fn(u,v):
            a=(u-.5)*tau
            return self.at(a,1.466-v*self.chasuble_shape(a),self.chasuble_lift(a,v),True)
        self.panel(fn,51,14,True,.786,.011)

    def stole(self):
        # The bishop's two embroidered ribbons lie on the chasuble, then
        # hang slightly free, trailing around its lower pointed hem.
        m=self.m
        for s in (-1,1):
            def sash(u,v):
                h=1.461-1.201*v+.019*v**4*cos(u*tau)
                a=(.598+.13*sin(6.4*v+.789*s))*s+.49*(u-.5)
                d=(1.466-h)/self.chasuble_shape(a)
                r=.008+.007*sin(u*pi)+self.chasuble_lift(a,clamp(d))
                return self.at(a,h,r,True)
            self.panel(sash,6,18,False,.941,.005)
            if not m.far:
                for t in (.126,.782,.923):
                    self.device(sash,t,True)

    def cloak(self):
        # Open below a shoulder clasp with a long train down the back.
        broad=self.seed!=14
        side=self.side
        def coat(u,v):
            w=.314+.899*smooth(.018,.252,v)
            a=w+(tau-2*w)*u-.23*side*(1-v)
            h=1.464-(1.364 if broad else 1.10)*v+.163*v**3*max(cos(a),0)
            r=.026+(.045+.022*cos(9*a+2*v+self.phase))*sin(v*pi)**.67
            r+=.017*v*(.5+.5*cos(10*a+.591*sin(5*v+a)))
            return self.at(a,h,r,True)
        self.panel(coat,41,19,False,.733,.014)
        def yoke(u,v):
            a=(u-.5)*3.09
            h=1.408-.126*v-.083*cos(a)+.064*side*sin(a)
            return self.at(a,h,.022+.016*sin(v*2.4*pi+a)+.007*cos(4*a),True)
        self.panel(yoke,24,8,False,.851,.008)
        if not self.m.far:
            a=-.63*side
            with self.m.at(self.at(a,1.208,.049),ry=a):
                self.m.hoop(O,.057,.011,MARBLE,.872,20,6)
                rosette(self.m,O,.053,MARBLE,.94,7)

    def pelerine(self):
        # Scallop-edged pilgrim's shoulder cape and an oblique baldric.
        def fn(u,v):
            a=(u-.5)*tau
            h=1.484-v*(.31+.074*cos(a+self.phase)+.024*cos(11*a))
            r=.018+.04*v+.017*v*sin(9*a+v)+.023*sin(12*v+2*a)*sin(v*pi)
            return self.at(a,h,r)
        self.panel(fn,55,10,True,.792,.009)
        def belt(u,v):
            a=.981-2.189*v+.239*(u-.5)
            return self.at(a,1.419-.613*v,.046+.036*smooth(.7,.4,v))
        self.panel(belt,5,15,False,.688,.005)

    def shawl(self):
        # Fine gown over one shoulder. The pinned edge draws diagonal
        # tension folds across the raised knee, the other side falls free.
        side=self.side
        seed=self.seed
        def cross(u,v):
            a=(u-.5)*1.616+(.89-1.903*v)*side
            h=1.407-.45*v+(.023-.012*v)*side*sin(a)
            r=.015+(.022+.012*sin(6*u*pi+2*v)+.004*cos(a*2))*sin(v*pi)**.54
            return self.at(a,h,r,True)
        if seed not in VEILED:
            self.panel(cross,25,13,False,.929,.008)
        def fold(u,v):
            return .5+.5*sin(6.16*pi*v+.541*sin(u*tau+v+self.phase))
        def drape(u,v):
            a=(u-.5)*3.89+.026*side*sin(3.17*v)
            t=.5+.5*side*sin(.824*a)
            high=.973+.063*(t-.5)-.042*sin(pi*t)
            low=.133+.701*t**1.426+(.072*(1-t) if seed in ANGELS else 0.)
            h=(1-v)*high+v*low+.012*sin(4*a+v+self.phase)
            w=sin(pi*v)**.472
            r=.009+.012*v+.038*fold(u,v)**1.461*w*(1-.46*t)
            r+=.007*cos(7*a-3*v)*v
            return self.at(a,h,r,True)
        self.panel(drape,44,19,False,.889,.008,
                   tone=lambda u,v:.741+.242*fold(u,v))
