"""Export the unmodified Sector 01 sculptures at the portrait metre scale.

Run python3 -B ops/sector-11/art/mourners.py (requires numpy, Node 22+).
No mesh simplification or retopology is performed. Both original tessellations
are kept, along with the tilt, fractured brow, torn laurel and black runnels.
"""
from pathlib import Path
import argparse
import io
import struct
import subprocess

import numpy as np
from glb import ART, Pack


def convert(pack, key, stream):
    vertices, indices, scale = struct.unpack('<IIf', stream.read(12))
    data = np.frombuffer(stream.read(28 * vertices), '<f4').reshape((-1, 7))
    shade = np.frombuffer(stream.read(vertices), 'u1').astype('f') / 255
    tri = np.frombuffer(stream.read(indices * 2), '<u2')
    # 01's portrait sculpt uses metric coordinates; its smaller LOD was also
    # scaled down in the garden. Undo that scale for the cathedral's doors.
    p = data[:, :3].copy()
    if scale != 1:
        assert abs(scale - .55) < 1e-6
        p = (p.astype('d') / .55).astype('f')
    n = data[:, 3:6]
    stone = data[:, 6]
    assert set(np.unique(stone)) <= {7, 14, 15, 16}
    # Keep the hand-carved shading and AO of the original. The oblique
    # projection is taken from the principal marble pass in 01/shaders.js.
    x, y, z = p.T
    uv = np.column_stack([x + .417 * z, y + .327 * z]) * .968
    color = np.repeat((.065 + .935 * shade[:, None]), 3, axis=1)
    color[stone == 14] *= (.52, .50, .47)
    color[stone == 15] *= (.021, .018, .015)
    color[stone == 16] *= (.001, .001, .001)
    color *= (.52 + .48 * np.clip((y - .005) / .132, 0, 1))[:, None]
    # A vein of green-tinted dampness at the foot of the garment only.
    damp = np.clip(1 - (y + .08 * np.sin(9*x + 4*z)) / .44, 0, 1)
    color *= 1. - damp[:, None] * np.array([.31, .17, .42])
    pack.add(key, [pack.part('marble', p, n, uv, color, tri)])


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, default=ART)
    args = parser.parse_args()
    stream = io.BytesIO(subprocess.check_output(['node', Path(__file__).with_name('carvings.mjs')]))
    reduced = Pack()
    for i in range(4):
        full = Pack()
        for prefix, pack in [('', full), ('small', reduced)]:
            for shape in ['head', 'pose']:
                convert(pack, prefix + shape + str(i), stream)
        full.write('mourner' + str(i), args.out)
    assert not stream.read()
    reduced.write('mourners', args.out)
