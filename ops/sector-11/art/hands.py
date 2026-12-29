"""Small-scale carving for free-standing figures, referenced to a wrist."""
from math import sin, cos, tau
from mathutils import Vector
from atelier import shade, spline, smooth
from faces import MARBLE, FLESH, gauss


def finger(m,line,radius,transverse,side):
    """Rounded knuckles, slight constriction between joints and an inset nail."""
    knots=[(*p[:3],r) for p,r in zip(line,radius)]
    samples=spline(knots,2)
    direction=(samples[-1].xyz-samples[-2].xyz).normalized()
    samples.append(Vector((*(samples[-1].xyz+direction*.00194),.00173)))
    up=transverse.copy()
    frames=[]
    for j,p in enumerate(samples):
        d=(samples[min(j+1,len(samples)-1)].xyz-samples[max(j-1,0)].xyz).normalized()
        a=d.cross(up).normalized()
        up=a.cross(d).normalized()
        frames.append((p.xyz,up,a,p.w))
    frames=[(*frames[0][:3],0.)]+frames+[(*frames[-1][:3],0.)]

    def depth(j):
        return 1+.049*gauss(j-5.,.92)+.062*gauss(j-7.,.97)-.088*gauss(j-6.,.56)

    def plate(j,dorsal):
        return smooth(7.52,9.36,j)*smooth(11.19,10.05,j)*smooth(.66,.96,dorsal)

    def skin(u,v,i,j):
        origin,s,t,r=frames[j]
        x,y=cos(tau*u),sin(tau*u)
        outer=y*side
        k=plate(j,outer)
        w=depth(j)*r
        # A very shallow flat facet towards the nail, a fuller finger pad.
        z=y*w*(1.-.102*k+.047*max(0,-outer))+.00048*side*k
        return origin+s*(x*w)+t*z

    def colour(u,v,i,j):
        dorsal=sin(tau*u)*side
        return shade(FLESH,.944+.106*plate(j,dorsal)
                     -.12*gauss(j-6,.71)-.07*gauss(j-8,.5)+.046*dorsal)
    m.grid(10,len(frames)-1,skin,MARBLE,tint=colour)


def palm_or_thumb(m,points,radii,material,c,n,**options):
    if m.far or not m.name.startswith('saint'):
        return m.sweep(points,radii,material,c,n,**options)
    line=spline([(*p[:3],r) for p,r in zip(points,radii)],2)
    m.sweep([p.xyz for p in line],[p.w for p in line],material,c,13 if n>7 else 10,**options)
