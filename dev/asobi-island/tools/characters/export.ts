/** Offline interchange. No exporter or Blender dependency is bundled into the game. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  AnimationClip,
  MeshStandardMaterial,
  NumberKeyframeTrack,
  QuaternionKeyframeTrack,
  VectorKeyframeTrack,
} from 'three';
import type { KeyframeTrack, SkinnedMesh } from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { createHero } from '../../src/art/index.ts';
import { J } from '../../src/art/design.ts';
import { reliefName } from '../../src/art/sculpt.ts';
import { RigMotion } from '../../src/art/motion.ts';
import type { Motion } from '../../src/contracts.ts';
import { allMotions, clipSeconds } from './clips.ts';

// The GLTFExporter binary path uses just the ArrayBuffer portion of the browser FileReader.
if (typeof globalThis.FileReader === 'undefined') {
  Object.defineProperty(globalThis, 'FileReader', {
    value: class BinaryReader {
      result?: ArrayBuffer;
      onloadend?: () => void;
      readAsArrayBuffer(input: Blob) {
        input.arrayBuffer().then((data) => {
          this.result = data;
          this.onloadend?.();
        });
      }
    },
  });
}

function materials(mesh: SkinnedMesh, id: number) {
  const geometry = mesh.geometry;
  const finishes = geometry.getAttribute('finish'),
    colors = geometry.getAttribute('color');
  const relief = readFileSync(join('public/models', reliefName(id, true, geometry)));
  if (relief.length !== colors.count) throw new Error('Stale contact light');
  // Convert custom shader lighting to vertex colour and assign glTF PBR materials per finish.
  for (let i = 0; i < colors.count; i++) {
    const glow = relief[i] / 255;
    colors.setXYZ(
      i,
      colors.getX(i) * (0.43 + 0.61 * glow),
      colors.getY(i) * (0.35 + 0.69 * glow),
      colors.getZ(i) * (0.34 + 0.7 * glow),
    );
  }
  const mats: MeshStandardMaterial[] = [];
  const faces: number[][] = [];
  const lookup = new Map<string, number>();
  const src = geometry.index!.array;
  for (let i = 0; i < src.length; i += 3) {
    const roughness = finishes.getX(src[i]),
      metalness = finishes.getY(src[i]);
    const key = roughness.toFixed(2) + '_' + metalness.toFixed(2);
    let section = lookup.get(key);
    if (section === undefined) {
      section = mats.length;
      lookup.set(key, section);
      const material = new MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.62 + 0.34 * roughness,
        metalness: 0.32 * metalness,
      });
      material.name =
        (
          {
            '0.74_0.00': 'Woven',
            '0.64_0.01': 'Skin',
            '0.42_0.00': 'Hair',
            '0.56_0.01': 'Leather',
            '0.32_0.04': 'Enamel',
            '0.31_0.72': 'Gold',
            '0.15_0.28': 'Lens',
          } as Record<string, string>
        )[key] ?? 'Finish ' + key;
      mats.push(material);
      faces.push([]);
    }
    faces[section].push(src[i], src[i + 1], src[i + 2]);
  }
  let offset = 0;
  for (let i = 0; i < faces.length; i++) {
    geometry.addGroup(offset, faces[i].length, i);
    offset += faces[i].length;
  }
  geometry.setIndex(faces.flat());
  geometry.deleteAttribute('finish');
  geometry.deleteAttribute('relief');
  geometry.deleteAttribute('flow');
  mesh.material = mats;
}

function animation(id: number, motion: Motion, body: SkinnedMesh, face: SkinnedMesh) {
  const duration = clipSeconds[motion],
    steps = Math.ceil(duration * 30);
  const times = Array.from({ length: steps + 1 }, (_, n) => (n * duration) / steps);
  const { bones } = body.skeleton;
  const rotations = bones.map(() => [] as number[]),
    positions = bones.map(() => [] as number[]),
    scales = bones.map(() => [] as number[]);
  const influences: number[] = [];
  const controller = new RigMotion(id, body.skeleton, face.morphTargetInfluences!, body.geometry);
  for (const time of times) {
    controller.pose(motion, time);
    for (const [i, bone] of bones.entries()) {
      rotations[i].push(...bone.quaternion.toArray());
      if (i === J.Pelvis || i === J.Head || i === J.Chart || i === J.LArm || i === J.RArm)
        positions[i].push(...bone.position.toArray());
      if (i === J.Head || i === J.Spine || i === J.LHand || i === J.RHand)
        scales[i].push(...bone.scale.toArray());
    }
    influences.push(...face.morphTargetInfluences!);
  }
  const tracks: KeyframeTrack[] = [];
  for (const [i, bone] of bones.entries()) {
    tracks.push(new QuaternionKeyframeTrack(bone.name + '.quaternion', times, rotations[i]));
    if (positions[i].length) tracks.push(new VectorKeyframeTrack(bone.name + '.position', times, positions[i]));
    if (scales[i].length) tracks.push(new VectorKeyframeTrack(bone.name + '.scale', times, scales[i]));
  }
  tracks.push(new NumberKeyframeTrack(face.name + '.morphTargetInfluences', times, influences));
  const clip = new AnimationClip(motion, duration, tracks).optimize();
  if (!clip.validate()) throw new Error('Invalid clip ' + motion);
  return clip;
}

const out = process.argv[2];
if (!out) throw new Error('Specify an output directory as the first argument.');
mkdirSync(out, { recursive: true });
for (let id = 0; id < 4; id++) {
  if (process.argv[3] !== undefined && Number(process.argv[3]) !== id) continue;
  const hero = await createHero(id);
  const body = hero.root.children[1] as SkinnedMesh,
    face = hero.root.children[2] as SkinnedMesh;
  body.name = hero.root.name + '_Body';
  face.name = hero.root.name + '_Face';
  face.geometry.deleteAttribute('finish');
  face.geometry.deleteAttribute('flow');
  const clips = allMotions.map((motion) => animation(id, motion, body, face));
  // Bind-space export keeps the rest pose editable. Every live animation has a named action.
  body.skeleton.pose();
  face.morphTargetInfluences!.fill(0);
  hero.root.updateMatrixWorld(true);
  materials(body, id);
  const glb = await new GLTFExporter().parseAsync(hero.root, { binary: true, animations: clips, trs: true });
  if (!(glb instanceof ArrayBuffer)) throw new Error('Unexpected output from the binary exporter');
  const path = join(out, hero.root.name + '.glb');
  writeFileSync(path, new Uint8Array(glb));
  console.log(path, glb.byteLength, 'bytes', clips.length, 'actions');
  hero.dispose();
}
