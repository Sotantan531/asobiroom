"""Generate editable, lit Blender files and matching skinned glTFs from the live mesh recipes.

blender --background --factory-startup -t 2 --python-exit-code 1 \
    --python tools/characters/regenerate.py -- --out /tmp/island-heroes

The script works in a new background process, leaving any interactive scene untouched.
"""
import argparse
import subprocess
import sys
from pathlib import Path

import bpy
from mathutils import Vector

if not bpy.app.background:
    raise RuntimeError('Use blender --background --factory-startup.')

parser = argparse.ArgumentParser()
parser.add_argument('--out', required=True, type=Path)
parser.add_argument('--only', type=int, choices=range(4))
parser.add_argument('--render', action='store_true')
parser.add_argument('--size', default=800, type=int)
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
project = Path(__file__).resolve().parents[2]
target = args.out.resolve()
target.mkdir(exist_ok=True, parents=True)
names = ['Kai', 'Marine', 'Roy', 'Luna']

cmd = ['node', '--import', 'tsx', 'tools/characters/export.ts', str(target)]
if args.only is not None:
    cmd.append(str(args.only))
subprocess.run(cmd, check=True, cwd=project)


def lamp(scene, name, color, pos, strength, size):
    src = bpy.data.lights.new(name, 'AREA')
    src.energy = strength
    src.color = color
    src.shape = 'DISK'
    src.size = size
    light = bpy.data.objects.new(name, src)
    light.location = pos
    light.rotation_euler = (Vector((0, 0, .95)) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(light)


def portrait_studio(scene):
    scene.world = bpy.data.worlds.new('Blue sky')
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes.get('Background')
    sky.inputs['Color'].default_value = (.51, .67, .87, 1)
    sky.inputs['Strength'].default_value = .59
    lamp(scene, 'Afternoon', (1, .87, .69), (-2.1, -3.2, 4.25), 410, 2.6)
    lamp(scene, 'Sea bounce', (.67, .82, 1), (2.6, -1.9, 1.45), 188, 2)
    lamp(scene, 'Edge', (1, .91, .68), (.55, 1.95, 3), 600, 2.3)
    camera = bpy.data.objects.new('Portrait', bpy.data.cameras.new('Portrait lens'))
    camera.data.lens = 79
    camera.location = (1.31, -4.55, 1.02)
    camera.rotation_euler = (Vector((0, 0, .93)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 18
    scene.cycles.use_denoising = False
    scene.render.film_transparent = True
    scene.render.resolution_x = args.size
    scene.render.resolution_y = args.size
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    skin = bpy.data.materials.get('Skin')
    if skin and skin.use_nodes:
        bsdf = next((n for n in skin.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if bsdf:
            bsdf.inputs['Subsurface Weight'].default_value = .058
            bsdf.inputs['Subsurface Scale'].default_value = .017
            bsdf.inputs['Subsurface Radius'].default_value = (1, .45, .19)


for i, name in enumerate(names):
    if args.only is not None and args.only != i:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = name
    scene.render.fps = 30
    scene.frame_start = 0
    scene.frame_end = 99
    result = bpy.ops.import_scene.gltf(
        filepath=str(target / (name + '.glb')), merge_vertices=False, disable_bone_shape=True,
        import_shading='NORMALS')
    if 'FINISHED' not in result:
        raise RuntimeError('Could not read '+name+'.glb')
    meshes = [o for o in scene.objects if o.type == 'MESH']
    rigs = [o for o in scene.objects if o.type == 'ARMATURE']
    assert len(meshes) == 2 and len(rigs) == 1
    assert len(rigs[0].data.bones) == 37
    assert all(mesh.find_armature() == rigs[0] for mesh in meshes)
    face = next(mesh for mesh in meshes if mesh.data.shape_keys)
    face.name = name + '_Expression'
    assert len(face.data.shape_keys.key_blocks) == 13
    names_of_actions = {a.name.split('_')[0] for a in bpy.data.actions}
    assert len(names_of_actions) == 28
    for action in bpy.data.actions:
        action.use_fake_user = True
    rigs[0].show_in_front = True
    rigs[0].data.display_type = 'STICK'
    scene.frame_set(4)
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    heights = []
    for mesh in meshes:
        obj = mesh.evaluated_get(depsgraph)
        heights.extend((obj.matrix_world @ v.co).z for v in obj.data.vertices)
    print(name, 'skinned bounds', min(heights), max(heights), 'actions', len(names_of_actions))
    assert -.01 < min(heights) < .015 and 1.68 < max(heights) < 1.97
    portrait_studio(scene)
    scene.render.filepath = '//' + name + '.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(target / (name + '.blend')), compress=True)
    if args.render:
        bpy.ops.render.render(write_still=True)
