"""blender -b --factory-startup -t 1 --python-exit-code 2 -P ops/sector-11/art/build.py -- choir"""
import argparse
import importlib
from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
from glb import ART, Pack
from atelier import Carving

parser = argparse.ArgumentParser()
parser.add_argument('packs', nargs='*', default=[])
parser.add_argument('--out', type=Path, default=ART)
parser.add_argument('--blend', type=Path)
parser.add_argument('--draft', action='store_true')
parser.add_argument('--only', nargs='+')
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
if args.draft or args.only:
    assert args.out.resolve() != ART, 'Use a separate scratch output directory for studies'
if args.blend:
    assert ART not in args.blend.resolve().parents
bpy.ops.wm.read_factory_settings(use_empty=True)
packs = ['choir', 'vestry', 'reredos', 'crypt', 'ossuary', 'scriptorium', 'refectory', 'works',
         'processionA', 'processionB', 'processionC', 'abbey']
for pack_name in args.packs or packs:
    assert pack_name in packs
    module = importlib.import_module('saints' if pack_name.startswith('procession') else pack_name)
    pack = Pack()
    for name, sculpt, lod in module.pieces(pack_name):
        if args.only and name not in args.only:
            continue
        for far in ([False, True] if lod else [False]):
            m = Carving(name + ('Far' if far else ''), far)
            sculpt(m)
            print('Baking', m.name, len(m.verts), 'vertices', flush=True)
            m.bake(pack, ao=not args.draft, keep=bool(args.blend))
    if pack.nodes:
        pack.write(pack_name, args.out)
if args.blend:
    bpy.ops.wm.save_as_mainfile(filepath=str(args.blend.resolve()))
