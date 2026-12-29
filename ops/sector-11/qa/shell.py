"""Trace the built static mesh, without using its collision/occlusion data
as the ray oracle. Offline QA dependencies are NumPy and embreex.
"""
import argparse
from collections import Counter
import json
import math
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh


def directions(n):
    # Equal-area Fibonacci lattice plus level and vertical looks.
    az = np.arange(n) * math.pi * (3. - math.sqrt(5))
    y = 1 - (2 * np.arange(n) + 1.) / n
    r = np.sqrt(1 - y*y)
    sphere = np.column_stack([np.cos(az) * r, y, np.sin(az) * r])
    az = np.arange(48) * math.pi / 24
    level = np.column_stack([np.cos(az), az * 0, np.sin(az)])
    return np.vstack([sphere, level, [[0, 1, 0], [0, -1, 0]]]).astype(np.float32)


def trace(path, n):
    sites = json.loads((path / 'sites.json').read_text())
    scene = EmbreeScene()
    v = np.fromfile(path / 'v.bin', '<f4').reshape(-1, 3)
    f = np.fromfile(path / 'i.bin', '<i4').reshape(-1, 3)
    mesh = TriangleMesh(scene, v, f)
    assert mesh and len(sites) > 1000 and len(f) > 1_000_000
    p = np.array([row[:3] for row in sites], np.float32)
    d = directions(n)
    batch = max(1, 220_000 // len(d))
    unknown, open_rays = [], 0
    for i in range(0, len(p), batch):
        q = p[i:i+batch]
        a = scene.run(np.repeat(q, len(d), axis=0), np.tile(d, (len(q), 1)))
        ii, jj = np.nonzero(a.reshape(len(q), len(d)) < 0)
        origin = q[ii]
        direction = d[jj]
        open_rays += len(ii)

        def through(h, x0, x1, z0, z1):
            with np.errstate(divide='ignore', invalid='ignore'):
                t = (h - origin[:, 1]) / direction[:, 1]
                x = origin[:, 0] + direction[:, 0] * t
                z = origin[:, 2] + direction[:, 2] * t
            return ((direction[:, 1] > 0) & (t >= 0) &
                    (x >= x0) & (x <= x1) & (z >= z0) & (z <= z1))

        court = through(5.7, -31.12, -16.87, -17.03, 19.03)
        north = through(10.82, 16, 19, -14.95, -5.1)
        south = through(10.82, 16, 19, -.9, 1.5)
        for k in np.flatnonzero(~(court | north | south)):
            unknown.append((i + int(ii[k]), int(jj[k])))
    print('sites', len(p), 'directions', len(d), 'rays', len(p)*len(d),
          'open', open_rays, 'unexplained', len(unknown))
    assert open_rays, 'Check windows over the courtyard'
    if unknown:
        print(Counter(sites[i][3] for i, _ in unknown))
        for i, j in unknown[:12]:
            print('eye', sites[i], 'direction', d[j])
        raise AssertionError('Unexplained view outside the shell')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--lod', choices=['near', 'far'], default='far')
    parser.add_argument('--directions', type=int, default=900)
    parser.add_argument('--stride', type=int, default=12)
    args = parser.parse_args()
    assert args.directions > 0 and args.stride > 0
    with TemporaryDirectory() as scratch:
        subprocess.run(['node', str(Path(__file__).with_suffix('.mjs')), scratch,
                        '1' if args.lod == 'far' else '0', str(args.stride)], check=True)
        trace(Path(scratch), args.directions)
