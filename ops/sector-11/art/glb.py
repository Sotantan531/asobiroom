"""Small deterministic GLB writer used by the cathedral workshop.

The generated glTF files have a single scene and one rigid mesh per node. Every
surface is an indexed TRIANGLES primitive with metre units and a shared PBR
palette. The Blender build keeps UVs in metres so the game can swap in its
tileable detail maps. Vertex colours are linear multipliers incl. baked AO.
"""
from pathlib import Path
import gzip
import json
import struct

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
ART = ROOT / "sector-11/art"

# Fallback PBR palette for Blender, inspectors and thumbnail verification.
# In game these names resolve to the corresponding textured materials.
PALETTE = {
    "marble": ("D8D3C2", .0, .59),
    "stone": ("B5AC9C", .0, .76),
    "oak": ("815135", .0, .48),
    "wood": ("65402F", .0, .52),
    "iron": ("564D45", .77, .47),
    "brass": ("C49752", .75, .36),
    "steel": ("908985", .69, .40),
    "wax": ("FFDEA7", .0, .64),
    "glass": ("FFBC68", .0, .22),
    "crystal": ("E3F0EC", .0, .18),
    "velvet": ("883338", .0, .88),
    "paper": ("E1C997", .0, .77),
    "leather": ("904B30", .0, .58),
    "ceramic": ("DFCCAF", .0, .25),
    "bone": ("D2C5A6", .0, .63),
}


def srgb(hex_color):
    c = np.array(list(bytes.fromhex(hex_color)), dtype='f') / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055)**2.4).tolist()


def padded(data, pad=b'\x00'):
    return bytes(data) + pad * (-len(data) % 4)


class Pack:
    def __init__(self):
        self.bin = bytearray()
        self.nodes = []
        self.meshes = []
        self.views = []
        self.accessors = []
        self.materials = []
        self.names = set()
        self.triangles = {}

    def material(self, key):
        for i, material in enumerate(self.materials):
            if material['name'] == key:
                return i
        tint, metalness, roughness = PALETTE[key]
        material = {"name": key, "pbrMetallicRoughness": {
            "baseColorFactor": [*srgb(tint), 1.],
            "metallicFactor": metalness, "roughnessFactor": roughness}}
        if key == 'glass':
            material['alphaMode'] = 'BLEND'
            material['pbrMetallicRoughness']['baseColorFactor'][3] = .49
            material['emissiveFactor'] = [.34, .135, .035]
        if key == 'crystal':
            material['alphaMode'] = 'BLEND'
            material['pbrMetallicRoughness']['baseColorFactor'][3] = .22
        self.materials.append(material)
        return len(self.materials) - 1

    def attribute(self, data, component, kind, index=False, bounds=False, norm=False):
        raw = data.tobytes()
        view = {"buffer": 0, "byteOffset": len(self.bin), "byteLength": len(raw),
                "target": 34963 if index else 34962}
        accessor = {"bufferView": len(self.views), "componentType": component,
                    "count": len(data), "type": kind}
        if bounds:
            accessor.update(min=data.min(axis=0).tolist(), max=data.max(axis=0).tolist())
        if norm:
            accessor['normalized'] = True
        self.bin.extend(padded(raw))
        self.views.append(view)
        self.accessors.append(accessor)
        return len(self.accessors) - 1

    def part(self, material, position, normal, uv, color, index):
        p, n, uv, color = [np.asarray(a, '<f4') for a in [position, normal, uv, color]]
        i = np.asarray(index).reshape((-1, 3))
        assert p.shape == n.shape == color.shape == (len(p), 3)
        assert uv.shape == (len(p), 2) and 0 <= i.min() <= i.max() < len(p)
        assert all(np.isfinite(d).all() for d in (p, n, uv, color)), material
        assert np.all(np.abs(np.linalg.norm(n, axis=1) - 1.) < .0001), material
        # Double precision catches slivers lost by cancellation in float32.
        a, b, c = (p[ids].astype('d') for ids in i.T)
        cross = np.cross(b - a, c - a)
        assert np.all((cross * cross).sum(1) > 1.e-22), material
        rgba = np.full((len(p), 4), 255, dtype=np.uint8)
        rgba[:, :3] = np.rint(np.clip(color * 255., 0., 255.))
        large = len(p) > 65535
        indices = i.flatten().astype('<u4' if large else '<u2')
        return {
            'material': self.material(material),
            'indices': self.attribute(indices, 5125 if large else 5123, 'SCALAR', index=True),
            'attributes': {
                'POSITION': self.attribute(p, 5126, 'VEC3', bounds=True),
                'NORMAL': self.attribute(n, 5126, 'VEC3'),
                'TEXCOORD_0': self.attribute(uv, 5126, 'VEC2'),
                'COLOR_0': self.attribute(rgba, 5121, 'VEC4', norm=True),
            }
        }

    def add(self, name, parts, wicks=None):
        assert name not in self.names, name
        self.names.add(name)
        self.triangles[name] = sum(self.accessors[p['indices']]['count'] // 3 for p in parts)
        node = {'mesh': len(self.meshes), 'name': name}
        if wicks:
            node['extras'] = {'wicks': [[round(float(x), 6) for x in v] for v in wicks]}
        self.nodes.append(node)
        self.meshes.append({'name': name, 'primitives': parts})

    def write(self, name, out=ART):
        data = {
            'asset': {'version': '2.0', 'generator': 'Asobiroom | Sector 11 workshop'},
            'scene': 0, 'scenes': [{'nodes': list(range(len(self.nodes)))}],
            'nodes': self.nodes, 'meshes': self.meshes, 'materials': self.materials,
            'buffers': [{'byteLength': len(self.bin)}],
            'bufferViews': self.views, 'accessors': self.accessors,
        }
        js = padded(json.dumps(data, separators=(',', ':')).encode(), b' ')
        size = 28 + len(js) + len(self.bin)
        raw = (struct.pack('<4sIII4s', b'glTF', 2, size, len(js), b'JSON') + js
               + struct.pack('<I4s', len(self.bin), b'BIN\0') + self.bin)
        assert len(raw) == size and size <= 25 * (1 << 20)
        out.mkdir(exist_ok=True, parents=True)
        target = out / (name + '.glb')
        target.write_bytes(raw)
        print(name, 'raw', size, 'gzip', len(gzip.compress(raw, 6)),
              'triangles', self.triangles, flush=True)
