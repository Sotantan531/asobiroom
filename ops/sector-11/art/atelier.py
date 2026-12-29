"""Metre-scale modelling tools for Blender, authored in glTF / Three.js axes.

Keep the silhouettes and joints in the meshes. Each prop has its own pivot
and is exported as a handful of indexed material batches. Helpers are tuned
for joinery, turned metal, swept iron and uneven cloth sections.
"""
from contextlib import contextmanager
from functools import lru_cache
from math import cos, pi, sin, sqrt, tau

import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import numpy as np

from glb import PALETTE, srgb

X, Y, Z = (1., 0., 0.), (0., 1., 0.), (0., 0., 1.)
O = (0., 0., 0.)


def rgb(c):
    return (c, c, c) if isinstance(c, (float, int)) else tuple(c)


def shade(c, f):
    return tuple(x * f for x in rgb(c))


def clamp(v):
    return min(1., max(0., v))


def smooth(a, b, x):
    t = clamp((x-a)/(b-a))
    return t*t*(3-2*t)


def spline(controls, n):
    """Uniform Catmull-Rom, interpolating each endpoint once."""
    rows = [Vector(v) for v in controls]
    points = []
    for i, (b, c) in enumerate(zip(rows, rows[1:])):
        a = rows[i - 1] if i else 2*b - c
        d = rows[i + 2] if i + 2 < len(rows) else 2*c - b
        for j in range(n):
            t = j/n
            points.append(b + (((3*(b-c)+d-a)*t + (2*a-5*b+4*c-d))*t + (c-a))*t*.5)
    return points + [rows[-1]]


def bezier(ctrl, n):
    a, b, c, d = [Vector(p) for p in ctrl]
    return [a*(1-t)**3 + b*3*t*(1-t)**2 + c*3*t*t*(1-t) + d*t**3
            for t in [i/n for i in range(n+1)]]


def frame(xyz=O, rx=0, ry=0, rz=0, scale=1):
    m = Matrix.Translation(Vector(xyz))
    for axis, angle in (('Y', ry), ('X', rx), ('Z', rz)):
        if angle:
            m = m @ Matrix.Rotation(angle, 4, axis)
    if scale != 1:
        m = m @ Matrix.Diagonal((*rgb(scale), 1))
    return m


def loop_edges(n):
    return ((i, (i+1) % n) for i in range(n))


@lru_cache(maxsize=512)
def prism(outline, depth, bevel, segments):
    """Cut a vertical profile and bevel its cap, outline and corner edges."""
    n = len(outline)
    area = sum(outline[i][0]*outline[j][1] - outline[j][0]*outline[i][1]
               for i, j in loop_edges(n))
    if area < 0:
        outline = outline[::-1]
    vertices = [(x, y, s * depth/2) for s in (-1, 1) for x, y in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, n*2))]
    faces.extend((i, j, j + n, i + n) for i, j in loop_edges(n))
    if bevel <= 0:
        return vertices, faces
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in vertices]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    bm.normal_update()
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segments,
                    affect='EDGES', clamp_overlap=True, profile=.5)
    bm.verts.index_update()
    vertices = [tuple(v.co) for v in bm.verts]
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return vertices, faces


class Carving:
    def __init__(self, name, far=False):
        self.name = name
        self.far = far
        self.verts, self.faces, self.colors = [], [], []
        self.mats, self.uvs, self.wicks = [], [], []
        self.matrix = Matrix.Identity(4)
        self.smoothing = .89

    @contextmanager
    def at(self, *args, **kwargs):
        parent = self.matrix
        self.matrix = parent @ frame(*args, **kwargs)
        try:
            yield self
        finally:
            self.matrix = parent

    def steps(self, n, minimum=3):
        return min(n, max(minimum, round(n*.53))) if self.far else n

    def wick(self, xyz):
        self.wicks.append(tuple(self.matrix @ Vector(xyz)))

    def shape(self, coords, faces, mat, c=1., colors=None, uv=None, flip=False):
        assert mat in PALETTE, mat
        start = len(self.verts)
        self.verts.extend(tuple(self.matrix @ Vector(v)) for v in coords)
        self.colors.extend([rgb(c)] * len(coords) if colors is None else colors)
        reverse = flip != (self.matrix.determinant() < 0)
        for j, f in enumerate(faces):
            if len(set(f)) < 3:
                continue
            if reverse:
                f = tuple(reversed(f))
            self.faces.append(tuple(start+i for i in f))
            self.mats.append(mat)
            # Project plain joinery onto the nearest local face, not world
            # axes. Grain thus turns with boards, posts and carved end caps.
            if uv is not None:
                values = uv[j]
                self.uvs.extend(values[::-1] if reverse else values)
                continue
            p, q, r = (Vector(coords[i]) for i in f[:3])
            n = (q-p).cross(r-p)
            axis = max(range(3), key=lambda k: abs(n[k]))
            a, b = [(2, 1), (0, 2), (0, 1)][axis]
            self.uvs.extend((coords[i][a], coords[i][b]) for i in f)

    def cut(self, xyz, xy, d, mat, c=1., bevel=0, seg=2):
        if self.far:
            seg = 1
            if bevel < .009:
                bevel = 0
        outline = tuple(tuple(p) for p in xy)
        verts, faces = prism(outline, d, bevel, seg)
        with self.at(xyz):
            self.shape(verts, faces, mat, c)

    def box(self, xyz, size, mat, c=1., bevel=.003, seg=1):
        w, h, d = size
        self.cut(xyz, [(-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2)],
                 d, mat, c, min(bevel, .40*min(size)), seg)

    def grid(self, u, v, fn, mat, c=1., wrap=True, flip=False, close=False,
             tile=None, tint=None):
        """Parametric patch. Keep shared normal topology across UV cuts."""
        cols, rows = u + int(not wrap), v + int(not close)
        points, colors, faces, uv = [], [], [], []
        ids = []
        for j in range(rows):
            previous = len(points)
            for i in range(cols):
                p = fn(i/u, j/v, i, j)
                # Weld a profile's poles to remove zero-area cap triangles.
                if i and (Vector(p)-Vector(points[previous])).length_squared < 1e-17:
                    ids.append(previous)
                else:
                    ids.append(len(points))
                    points.append(p)
                    colors.append(rgb(tint(i/u, j/v, i, j) if tint else c))
        if tile is None:
            mid = v//2
            def length(seq):
                return sum((Vector(points[b])-Vector(points[a])).length
                           for a, b in zip(seq, seq[1:]))
            tile = (max(length([ids[mid*cols+(i % cols)] for i in range(u+1)]), .001),
                    max(length([ids[(j % rows)*cols] for j in range(v+1)]), .001))
        for j in range(v):
            for i in range(u):
                indices, coords = [], []
                for a, b in ((i,j), (i+1,j), (i+1,j+1), (i,j+1)):
                    k = ids[(b % rows)*cols + (a % cols)]
                    if k in indices:
                        continue
                    indices.append(k)
                    coords.append((a/u*tile[0], b/v*tile[1]))
                if len(indices) > 2:
                    faces.append(indices)
                    uv.append(coords)
        self.shape(points, faces, mat, colors=colors, uv=uv, flip=flip)

    def turn(self, xyz, ry, mat, c=1., n=16, lobes=0, depth=.047,
             twist=0., tint=None, fixed=False):
        """Lathe from bottom axis, out around silhouette, back to upper axis."""
        x, y, z = xyz
        def pos(u, v, i, j):
            r, h = ry[j][:2]
            angle = u*tau
            if lobes:
                r *= 1.-depth*(.5+.5*cos(lobes*angle+twist*v))
            return (x+sin(angle)*r, y+h, z+cos(angle)*r)
        if tint is None and len(ry[0]) > 2:
            tint = lambda u, v, i, j: shade(c, ry[j][2])
        self.grid(n if fixed else self.steps(n, 6), len(ry)-1, pos, mat, c, tint=tint)

    def spindle(self, a, b, r, mat, c=1., n=10, r2=None):
        """Turned rod normal to an arbitrary mounting surface."""
        d = Vector(b)-Vector(a)
        h = d.length
        parent = self.matrix
        self.matrix = parent @ Matrix.Translation(Vector(a)) @ Vector(Y).rotation_difference(d).to_matrix().to_4x4()
        self.turn(O, [(0,0),(r,0),(r if r2 is None else r2,h),(0,h)], mat, c, n)
        self.matrix = parent

    def egg(self, xyz, radii, mat, c=1., n=12, m=8):
        x, y, z = xyz
        rx, ry, rz = rgb(radii)
        def pos(u, v, i, j):
            a, e = tau*u, pi*(v-.5)
            return x + rx*cos(e)*sin(a), y + ry*sin(e), z + rz*cos(e)*cos(a)
        self.grid(self.steps(n, 6), self.steps(m, 4), pos, mat, c)

    def sweep(self, xyz, r, mat, c=1., n=7, close=False, flatten=1.,
              ref=None, caps=True, rib=0, twist=0., tint=None, fixed=False):
        """Parallel-transported closed or capped tubular profile."""
        pts = [Vector(v[:3]) for v in xyz]
        radii = [r] * len(pts) if isinstance(r, (float, int)) else r
        assert len(radii) == len(pts)
        w = len(pts)
        up = Vector(ref) if ref else None
        frames = []
        for i, p in enumerate(pts):
            before = pts[i-1] if i or close else p
            after = pts[(i+1) % w] if i+1 < w or close else p
            d = (after - before).normalized()
            if up is None or abs(d.dot(up)) > .998:
                up = Vector(Y if abs(d.y) < .8 else Z)
            t = d.cross(up).normalized()
            s = t.cross(d).normalized()
            up = s
            frames.append((s, t))
        if caps and not close:
            pts = [pts[0]] + pts + [pts[-1]]
            radii = [0] + list(radii) + [0]
            frames = [frames[0]] + frames + [frames[-1]]
        def pos(u, v, i, j):
            angle = tau*u+twist*v
            a, b = frames[j]
            radius = radii[j]
            if rib:
                radius *= .94+.06*cos(rib*angle)
            return pts[j] + (a*cos(angle) + b*(flatten*sin(angle)))*radius
        count = n if fixed else self.steps(n, 4)
        self.grid(count, len(pts)-1+int(close), pos, mat, c, close=close, tint=tint)

    def hoop(self, xyz, r, tube, mat, c=1., n=24, m=6, ratio=1.):
        """Ring in the XY plane."""
        x, y, z = xyz
        def pos(u, v, i, j):
            a, b = u*tau, v*tau
            rad = r + tube*cos(b)
            return (x + rad*cos(a), y+(r*ratio+tube*cos(b))*sin(a), z+tube*sin(b))
        self.grid(self.steps(n, 8), self.steps(m, 4), pos, mat, c, close=True)

    def bake(self, pack, ao=True, keep=False):
        """Build a Blender mesh, split at creases, bake AO and export batches."""
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata([(x, -z, y) for x,y,z in self.verts], [], self.faces)
        mesh.update()
        assert not mesh.validate(verbose=False), 'Invalid topology: ' + self.name
        assert len(mesh.loops) == len(self.uvs), self.name
        mesh.polygons.foreach_set('use_smooth', np.ones(len(mesh.polygons), dtype=bool))
        mesh.set_sharp_from_angle(angle=self.smoothing)
        mesh.update()
        # Blender supplies tessellation for concave cut profiles. Use split
        # normals as smoothing islands with an area bias for narrow bevels.
        ids = np.empty(len(mesh.loops), dtype='i')
        mesh.loops.foreach_get('vertex_index', ids)
        n = np.empty((len(ids), 3), dtype='f')
        mesh.corner_normals.foreach_get('vector', n.ravel())
        n = n[:, [0, 2, 1]]
        n[:, 2] *= -1
        groups = np.column_stack([ids, np.rint(n*20000).astype('i')])
        _, first, group = np.unique(groups, axis=0, return_index=True, return_inverse=True)
        group = group.ravel()
        p = np.asarray(self.verts, dtype='f')[ids[first]]
        colors = np.asarray(self.colors, dtype='f')[ids[first]]
        tris = np.empty((len(mesh.loop_triangles), 3), dtype='i')
        which = np.empty(len(tris), dtype='i')
        mesh.loop_triangles.foreach_get('loops', tris.ravel())
        mesh.loop_triangles.foreach_get('polygon_index', which)
        index = group[tris]
        a, b, c = (p[i] for i in index.T)
        face = np.cross(b-a, c-a)
        area = np.linalg.norm(face, axis=1)
        good = area > 1.1e-11
        index, tris, which = index[good], tris[good], which[good]
        unit = normalize(face[good])
        normals = np.zeros_like(p)
        for indices in index.T:
            np.add.at(normals, indices, unit * area[good, None]**.51)
        normals = normalize(normals)
        invalid = np.linalg.norm(normals, axis=1) < .5
        normals[invalid] = (0, 1, 0)
        if ao:
            colors *= ambient(p, normals, index, self.far)[:, None]
        # Split once more at UV seams. AO and normals remain continuous.
        uv = np.asarray(self.uvs, dtype='f')
        _, first_uv, corner = np.unique(np.column_stack([group, np.rint(uv*1e6).astype('i')]),
                                        axis=0, return_index=True, return_inverse=True)
        corner = corner.ravel()[tris]
        materials = np.asarray(self.mats)[which]
        parts = []
        for mat in sorted(set(materials)):
            used, local = np.unique(corner[materials==mat], return_inverse=True)
            li = first_uv[used]
            vi = group[li]
            positions, shading = p[vi], normals[vi]
            texels, patina = uv[li], colors[vi]
            indices = local.reshape((-1, 3))
            # A tessellated, concave quad on the underside of a sleeve
            # can cross its own smoothing island. Give that small facet
            # its own corners instead of lighting it through the fabric.
            # Preserve surface positions, the index order and the AO seam.
            plane = unit[materials == mat]
            score = (plane * shading[indices].sum(axis=1)).sum(axis=1)
            creases = score < .06
            if np.any(creases):
                seam = indices[creases].ravel()
                indices[creases] = (len(vi) + np.arange(len(seam))).reshape((-1, 3))
                positions = np.concatenate([positions, positions[seam]])
                shading = np.concatenate([shading, plane[creases].repeat(3, axis=0)])
                texels = np.concatenate([texels, texels[seam]])
                patina = np.concatenate([patina, patina[seam]])
            parts.append(pack.part(str(mat), positions, shading, texels, patina, indices))
        pack.add(self.name, parts, self.wicks)
        if keep:
            preview_object(mesh, self, colors[group], normals[group])
        else:
            bpy.data.meshes.remove(mesh)


def normalize(v):
    return v/np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-16)


def ambient(p, n, tris, far):
    """Finite-radius cosine weighted rays, plus a one-ring bilateral filter."""
    tree = BVHTree.FromPolygons(p.tolist(), tris.tolist(), all_triangles=True)
    count = 18 if far else 34
    rays = []
    for i in range(count):
        h = 1-2*(i+.5)/count
        a, k = i*2.399963, sqrt(1-h*h)
        rays.append(Vector((cos(a)*k, h, sin(a)*k)))
    radius = min(.34, max(.055, np.linalg.norm(np.ptp(p, axis=0))*.22))
    eps = min(radius*.004, .00068)
    values = np.ones(len(p), dtype='f')
    for i, (x, normal) in enumerate(zip(p.tolist(), n.tolist())):
        w = Vector(normal)
        start = Vector(x) + w*eps
        blocked, weight = 0., 1e-6
        for direction in rays:
            cosine = w.dot(direction)
            if cosine < .025:
                continue
            weight += cosine
            hit = tree.ray_cast(start, direction, radius)[3]
            if hit is not None:
                blocked += cosine/(1+(hit/(.42*radius))**2)
        values[i] = 1.-.84*blocked/weight
    total = np.zeros_like(values)
    k = np.zeros_like(values)
    for a, b in loop_edges(3):
        i, j = tris[:, a], tris[:, b]
        w = 1/(1 + np.linalg.norm(p[i]-p[j], axis=1)/(.35*radius))
        np.add.at(total, i, values[j]*w)
        np.add.at(total, j, values[i]*w)
        np.add.at(k, i, w)
        np.add.at(k, j, w)
    return (.47*values + .53*(total+values)/(k+1))**1.17


def preview_object(mesh, source, colors, normals):
    """Optional editable .blend for inspection, outside the distribution."""
    obj = bpy.data.objects.new(source.name, mesh)
    scene = bpy.context.scene
    obj.location = ((len(scene.objects) % 6)*8, (len(scene.objects)//6)*8, 0)
    scene.collection.objects.link(obj)
    mesh.normals_split_custom_set([(x,-z,y) for x,y,z in normals])
    uv = mesh.uv_layers.new(name='metres')
    uv.data.foreach_set('uv', np.asarray(source.uvs, dtype='f').ravel())
    pigment = mesh.color_attributes.new(name='patina', type='FLOAT_COLOR', domain='CORNER')
    pigment.data.foreach_set('color', np.column_stack([colors, np.ones(len(colors), dtype='f')]).ravel())
    ids = {}
    for key in sorted(set(source.mats)):
        name = 'S11 ' + key
        material = bpy.data.materials.get(name)
        if not material:
            material = bpy.data.materials.new(name)
            hex_color, metalness, roughness = PALETTE[key]
            material.diffuse_color = (*srgb(hex_color), 1.)
            material.metallic = metalness
            material.roughness = roughness
        ids[key] = len(mesh.materials)
        mesh.materials.append(material)
    mesh.polygons.foreach_set('material_index', np.array([ids[m] for m in source.mats], dtype='i'))
