"""Bake the restaurant from the same Three.js meshes as the in-game camera.

Run after geometry or layout edits. Requires Node 24, Blender 4.3 with Cycles,
NumPy, SciPy and Pillow. Nothing here runs in the browser or on the server.
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / "ore-sushi" / "dining.webp"
OUTPUT = ROOT / "ore-sushi" / "indirect.webp"
WIDTH, HEIGHT = 2048, 1280

# Export world-space geometry, including the exact packed UV coordinates.
EXPORT = """
import * as T from './billiards/vendor/three.module.min.js'
import {createRoom} from './ore-sushi/room.js'
import {LENGTH,seats,track} from './ore-sushi/rules.js'
const room=createRoom(track,LENGTH,seats,{load:()=>new T.Texture()})
room.root.updateMatrixWorld(true)
const objects=[], lights=[]
room.root.traverse(o=>{
  if(!o.geometry||!o.geometry.attributes.uv1)return
  const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
  const attr=k=>Array.from(g.attributes[k].array)
  objects.push({pos:attr('position'),uv:attr('uv'),lm:attr('uv1'),tint:attr('color'),norm:attr('normal'),tri:Array.from(g.index.array)})
})
for (const {d, side, index} of seats){
  const i=index%30
  if (i%2===(side<0?0:1)) lights.push({...track(d,side*.402),y:1.23})
  if (i%3===0 && (side<0 || i%2===0)) lights.push({...track(d+(side<0?.11:.56),side*.934),y:.625+.052*Math.sin(i),red:i===12||i===21})
}
const belt=Array.from({length:181},(_,i)=>[-.259,.259].map(x=>track(i*LENGTH/180,x)))
process.stdout.write(JSON.stringify({objects,lights,belt}))
"""


def cycles(workspace):
    import bpy
    from mathutils import Vector

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 64
    sc.cycles.max_bounces = 3
    sc.cycles.diffuse_bounces = 2
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.05
    sc.cycles.sample_clamp_indirect = 3.5
    sc.world = bpy.data.worlds.new("Sky")
    sc.world.color = (0.6, 0.68, 0.83)
    data = json.loads((workspace / "room.json").read_text())

    def lamp(x, y, z, energy, size, kind="AREA", normal=(0, -1, 0), rgb=(1, 0.79, 0.60), stretch=None):
        bulb = bpy.data.lights.new(name="light", type=kind)
        bulb.energy = energy
        bulb.color = rgb
        if kind == "AREA":
            bulb.shape = "RECTANGLE" if stretch else "DISK"
            bulb.size = size
            if stretch:
                bulb.size_y = stretch
        else:
            bulb.shadow_soft_size = size
        obj = bpy.data.objects.new("lamp", bulb)
        obj.location = (x, -z, y)
        obj.rotation_euler = Vector((normal[0], -normal[2], normal[1])).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(obj)

    # Warm practicals, grouped downlights, cool window fill and the service pass.
    for p in data["lights"]:
        if "red" in p:
            lamp(
                p["x"],
                p["y"] + 0.15,
                p["z"],
                3.9,
                0.13,
                "POINT",
                rgb=(1, 0.23, 0.086) if p["red"] else (1, 0.695, 0.38),
            )
        else:
            lamp(p["x"], p["y"], p["z"], 6.1, 0.12)
    for i in range(1, 14, 2):
        for x in (-1.42, 1.95, 5.42):
            lamp(x, 1.44, 3.59 - i * 1.009, 5, 0.13)
    for side in (-1, 1):
        for i in range(5):
            z = -8.6 + i * 2.8
            lamp(2 + side * 4.065, 0.54, z, 5, 1.78, normal=(-side, 0, 0), rgb=(0.79, 0.87, 1))
        for z in (-4.83, -3, -1.17):
            lamp(2 + side * 0.71, 0.975, z, 3.7, 0.139, normal=(-side * 0.35, -1, 0), stretch=1.1)
    for x in (-1.5, -0.1, 1.3, 2.7, 4.1, 5.5):
        lamp(x, 0.637, -9.51, 2.7, 0.96, rgb=(1, 0.88, 0.77), stretch=0.083)
        lamp(x, 0.93, -9.26, 2.3, 1.0, normal=(0, -1, -0.84), stretch=0.096)
        lamp(x, 0.809, 3.78, 3, 1.15, normal=(0, -0.39, -1), rgb=(0.86, 0.92, 1))

    # The source atlas and linear tints set the colour of the bounce light.
    tex = bpy.data.images.new("Light", WIDTH, HEIGHT, alpha=True, float_buffer=True)
    mat = bpy.data.materials.new("Dining")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    diffuse = nodes.new("ShaderNodeBsdfDiffuse")
    image = nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(str(ART))
    uv = nodes.new("ShaderNodeUVMap")
    uv.uv_map = "art"
    attr = nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "tint"
    blend = nodes.new("ShaderNodeMixRGB")
    blend.blend_type = "MULTIPLY"
    blend.inputs[0].default_value = 1
    links.new(uv.outputs["UV"], image.inputs["Vector"])
    links.new(image.outputs["Color"], blend.inputs[1])
    links.new(attr.outputs[0], blend.inputs[2])
    links.new(blend.outputs[0], diffuse.inputs["Color"])
    links.new(diffuse.outputs[0], out.inputs[0])
    target = nodes.new("ShaderNodeTexImage")
    target.image = tex
    nodes.active = target

    # Three uses Y-up, Cycles uses Z-up. Keep the winding and split normals.
    def xyz(value):
        a = np.asarray(value, dtype="f").reshape(-1, 3)
        return a[:, [0, 2, 1]] * [1, -1, 1]

    verts = []
    tri = []
    start = 0
    for obj in data["objects"]:
        pos = xyz(obj["pos"])
        verts.append(pos)
        tri.append(np.reshape(obj["tri"], (-1, 3)) + start)
        start += len(pos)
    mesh = bpy.data.meshes.new("dining")
    mesh.from_pydata(np.vstack(verts).tolist(), [], np.vstack(tri).tolist())
    mesh.polygons.foreach_set("use_smooth", np.full(len(mesh.polygons), True, dtype=bool))
    mesh.normals_split_custom_set_from_vertices(
        np.vstack([xyz(o["norm"]) for o in data["objects"]]).tolist()
    )
    indices = np.empty(len(mesh.loops), dtype=np.int32)
    mesh.loops.foreach_get("vertex_index", indices)
    for name, field in (("art", "uv"), ("baked", "lm")):
        layer = mesh.uv_layers.new(name=name)
        coords = np.concatenate([np.asarray(o[field], dtype="f").reshape(-1, 2) for o in data["objects"]])
        layer.data.foreach_set("uv", coords[indices].reshape(-1))
    mesh.uv_layers.active_index = 1
    mesh.uv_layers["baked"].active_render = True
    col = mesh.color_attributes.new("tint", "FLOAT_COLOR", "POINT")
    tints = np.vstack([np.asarray(o["tint"], dtype="f").reshape(-1, 3) for o in data["objects"]])
    col.data.foreach_set("color", np.column_stack([tints, np.ones(len(tints), "f")]).reshape(-1))
    mesh.materials.append(mat)
    obj = bpy.data.objects.new("dining", mesh)
    sc.collection.objects.link(obj)

    # Include a simplified conveyor only as a dark occluder in the bake.
    black = bpy.data.meshes.new("conveyor")
    positions = [(p["x"], -p["z"], 0.006) for pair in data["belt"] for p in pair]
    quads = [(i, i + 1, i + 3, i + 2) for i in range(0, len(positions) - 2, 2)]
    black.from_pydata(positions, [], quads)
    belt = bpy.data.objects.new("belt", black)
    sc.collection.objects.link(belt)
    dark = bpy.data.materials.new("black")
    dark.diffuse_color = (0.082, 0.073, 0.068, 1.0)
    black.materials.append(dark)

    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.bake(
        type="DIFFUSE",
        pass_filter={"DIRECT", "INDIRECT"},
        margin=2,
        margin_type="EXTEND",
        use_clear=True,
        uv_layer="baked",
    )
    pixels = np.empty(len(tex.pixels), dtype="f")
    tex.pixels.foreach_get(pixels)
    arr = pixels.reshape(HEIGHT, WIDTH, 4)[::-1, :, :]
    np.save(workspace / "light.npy", arr)


def encode(workspace):
    from PIL import Image
    from scipy.ndimage import gaussian_filter

    lighting = np.load(workspace / "light.npy")[:, :, :3]
    # The lamp cores are rendered separately. A soft shoulder and a small
    # ambient floor leave room for the live reflections over the worktops.
    compressed = np.minimum(np.sqrt(np.maximum(lighting, 0)), 2.25)
    diffuse = gaussian_filter(compressed, (0.98, 0.98, 0))
    pixels = np.clip(0.30 + diffuse * [0.45, 0.476, 0.506], 0, 1)
    Image.fromarray(np.round(pixels * 255).astype("uint8")).save(OUTPUT, quality=77, method=4)


if __name__ == "__main__":
    if "--cycles" in sys.argv:
        cycles(Path(sys.argv[-1]))
    else:
        with tempfile.TemporaryDirectory(prefix="sushi-light-") as directory:
            stage = Path(directory)
            with (stage / "room.json").open("wb") as out:
                subprocess.run(
                    ["node", "--input-type=module", "-e", EXPORT], cwd=ROOT, stdout=out, check=True
                )
            subprocess.run(
                [
                    "blender",
                    "-b",
                    "-t",
                    "3",
                    "--python-exit-code",
                    "1",
                    "-P",
                    str(Path(__file__).resolve()),
                    "--",
                    "--cycles",
                    directory,
                ],
                check=True,
            )
            encode(stage)
