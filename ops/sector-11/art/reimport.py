"""Check the emitted meshes with Blender's stock glTF importer in background mode."""
import argparse
import json
from pathlib import Path
import struct
import sys

import bpy


def read_pack(path):
    with path.open('rb') as file:
        magic, version, size, chunk_size, kind = struct.unpack('<4sIII4s', file.read(20))
        assert (magic, version, size, kind) == (b'glTF', 2, path.stat().st_size, b'JSON'), path
        return json.loads(file.read(chunk_size))


def verify(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    data = read_pack(path)
    assert bpy.ops.import_scene.gltf(filepath=str(path)) == {'FINISHED'}, path
    scene = bpy.context.scene
    objects = {obj.name: obj for obj in scene.objects if obj.type == 'MESH'}
    assert set(objects) == {mesh['name'] for mesh in data['meshes']}, path
    count = 0
    for mesh in data['meshes']:
        obj = objects[mesh['name']]
        indices = [data['accessors'][p['indices']] for p in mesh['primitives']]
        triangles = sum(a['count'] // 3 for a in indices)
        assert len(obj.data.loop_triangles) == triangles, (path, obj.name)
        assert len(obj.data.uv_layers) == 1, (path, obj.name)
        assert len(obj.data.color_attributes) == 1, (path, obj.name)
        # The importer maps glTF +Y to Blender +Z. Compare axis lengths in metres.
        bounds = [data['accessors'][p['attributes']['POSITION']] for p in mesh['primitives']]
        for i, dim in enumerate((obj.dimensions.x, obj.dimensions.z, obj.dimensions.y)):
            length = max(a['max'][i] for a in bounds) - min(a['min'][i] for a in bounds)
            assert abs(dim - length) < 1.e-5, (path, obj.name, i, dim, length)
        count += triangles
    return len(objects), count


if __name__ == '__main__':
    if not bpy.app.background:
        raise RuntimeError('Run in a fresh Blender background process with -b --factory-startup')
    parser = argparse.ArgumentParser()
    parser.add_argument('directory', type=Path, nargs='?', default=Path(__file__).resolve().parents[3] / 'sector-11/art')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    packs = sorted(args.directory.resolve().glob('*.glb'))
    assert packs, args.directory
    counts = [verify(pack) for pack in packs]
    meshes, triangles = map(sum, zip(*counts))
    print('Blender glTF import PASS', len(packs), 'packs', meshes, 'meshes', triangles, 'triangles')
