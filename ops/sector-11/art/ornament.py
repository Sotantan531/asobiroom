"""Shared tracery, swept mouldings and carved flower terminals."""
from math import acos, cos, pi, sin, tau
from atelier import O, Z, shade


def lancet(width, h, rise=None, n=6):
    """Two intersecting circular arcs, tangent to the jambs."""
    r = width/2
    rise = min(h*.96, rise if rise is not None else r*1.69)
    a = (rise**2-r**2)/(2*r)
    rho = a+r
    theta = acos(a/rho)
    half = [(-a+rho*cos(theta*i/n), h-rise+rho*sin(theta*i/n)) for i in range(n+1)]
    return [(-r, 0), (r, 0), *half, *[(-x,y) for x,y in half[-2::-1]]]


def arch(m, xyz, width, h, tube, mat, c=1., rise=None, back=None, foot=True, seg=6, profile=6):
    """A mitred archivolt surrounding an optional recessed panel."""
    with m.at(xyz):
        outline = lancet(width, h, rise, m.steps(seg))
        if back is not None:
            m.cut((0,0,-.6*tube), outline, .98*tube, mat, back)
        if not foot:
            outline = outline[1:]+outline[:1]
        m.sweep([(x,y,0) for x,y in outline], tube, mat, c, profile, close=foot, ref=Z)


def foil(m, xyz, radius, tube, mat, c=1., lobes=4, n=24, phase=0):
    points=[]
    for i in range(m.steps(n, lobes*3)):
        a = i*tau/m.steps(n, lobes*3)
        r = radius*(1.-.36*(.5-.5*cos(lobes*a))**1.5)
        points.append((xyz[0]+r*cos(a+phase), xyz[1]+r*sin(a+phase), xyz[2]))
    m.sweep(points, tube, mat, c, 5, close=True, ref=Z)


def rosette(m, xyz, r, mat, c=1., petals=6, detail=True):
    """A carved boss, each petal folded up around a rib."""
    with m.at(xyz):
        def petal(u,v,i,j):
            angle = u*tau
            t = (.5+.5*cos(angle*petals))
            rad = r*v*(.69+.31*t)
            return (rad*cos(angle), rad*sin(angle),
                    r*(.06 + .27*(1-v*v) + .22*t*sin(v*pi)**.7))
        m.grid(petals*(4 if detail and not m.far else 2), 4 if detail and not m.far else 2,
               petal,mat,c,flip=True,tint=lambda u,v,i,j:shade(c,.73+.27*cos(u*tau*petals)))
        if detail and not m.far:
            m.egg((0,0,.37*r), (r*.25,r*.25,r*.18),mat,c,9,5)


def finial(m, xyz, r, h, mat, c=1., n=12):
    """Bud-shaped terminal with chased collar and fluted pear."""
    rings = [(0,0),(.70,0),(.72,.11),(.47,.17),(.57,.25),(.98,.38),
             (1,.50),(.8,.64),(.21,.84),(.28,.88),(0,1)]
    if m.far:
        rings = [(0,0),(.67,0),(.44,.24),(1,.47),(.2,.87),(0,1)]
    m.turn(xyz,[(a*r,b*h) for a,b in rings],mat,c,n,6,.16)


def band(m, xyz, w, d, profile, mat, c=1., corner=.01):
    """Rectangular stepped lathe. Profile rows are outset and height."""
    with m.at(xyz):
        rows = []
        for r,y in profile:
            a,b=w/2+r,d/2+r
            t=min(corner, a*.8,b*.8)
            rows.append([(-a+t,y,b),(a-t,y,b),(a,y,b-t),(a,y,-b+t),
                         (a-t,y,-b),(-a+t,y,-b),(-a,y,-b+t),(-a,y,b-t)])
        def pos(u,v,i,j):
            return rows[j][i]
        m.grid(8,len(rows)-1,pos,mat,c)


def panel(m, xyz, width, height, size, mat, c=1., inset=.58):
    """Mortised field with beaded inner edge, front +Z."""
    w,h = width/2,height/2
    with m.at(xyz):
        m.box((0,0,-size*.35),(width,height,size),mat,shade(c,inset),0)
        if not m.far:
            with m.at(O,rx=pi/2):
                band(m,O,width-2.*size,height-2.*size,[(size,0),(.86*size,.58*size),
                     (.6*size,.7*size),(.3*size,.48*size),(0,0)],mat,c,size*.35)


def scroll(m, xyz, r, turns, thickness, mat, c=1., angle=0, side=1, ratio=1.):
    """Wrought volute, from the outer return toward the centre."""
    segments=m.steps(round(15*abs(turns)),8)
    pts,rad=[],[]
    for i in range(segments+1):
        t=i/segments
        a=angle+side*t*turns*tau
        u=r*(1-.88*t)
        pts.append((xyz[0]+cos(a)*u,xyz[1]+sin(a)*u*ratio,xyz[2]))
        rad.append(thickness*(1.-.46*t+.66*t**10))
    m.sweep(pts,rad,mat,c,6,ref=Z,flatten=.75)


def almond(m, xyz, w, h, mat, c=1., angle=0., relief=.18):
    """An ogee leaf, ridged along its midrib and returned at the tip."""
    with m.at(xyz,rz=angle):
        def pos(u,v,i,j):
            e,r=2*u-1,sin(v*pi)**.72
            return (e*.5*w*r, h*v, relief*w*((1-abs(e))*r + v*v*.3))
        m.grid(4 if not m.far else 2,5 if not m.far else 3,pos,mat,c,wrap=False,
               tint=lambda u,v,i,j:shade(c,.65+.35*(1-abs(2*u-1))))
