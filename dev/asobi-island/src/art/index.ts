import {
  Group,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SkinnedMesh,
  Sphere,
  Vector3,
  Uint8BufferAttribute,
} from 'three';
import type { Hero } from '../contracts';
import { makeBody, reliefName } from './sculpt';
import { designs, makeRig } from './design';
import { makeFace } from './face';
import { RigMotion } from './motion';

function surfaceMaterial() {
  const m = new MeshStandardMaterial({ vertexColors: true });
  m.name = 'Painted explorer';
  // Broad shapes and soft contact shadows stay readable even as a small pawn.
  m.onBeforeCompile = (program) => {
    const shared = 'varying vec3 vSurface; varying float vRelief;\n';
    program.vertexShader =
      shared +
      'attribute vec3 finish; attribute float relief;\n' +
      program.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vSurface=finish; vRelief=relief;',
      );
    program.fragmentShader =
      shared +
      program.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.62,0.96,vSurface.x);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.y*0.32;')
        .replace(
          '#include <opaque_fragment>',
          `
        float air=clamp(vRelief,0.,1.);
        float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float edge=1.-smoothstep(.04,.29,facing);
        float lit=smoothstep(.08,.44,dot(normal,normalize(vec3(-.45,.76,.64))));
        outgoingLight=mix(outgoingLight,diffuseColor.rgb*(.76+.42*lit),.34);
        outgoingLight*=mix(vec3(.43,.35,.34),vec3(1.04),air);
        outgoingLight*=1.-edge*.23;
        outgoingLight+=diffuseColor.rgb*.21*vSurface.y;
        #include <opaque_fragment>
      `,
        );
  };
  m.customProgramCacheKey = () => 'island-explorer-paint';
  return m;
}
function bake(id: number, detail: boolean) {
  const body = makeBody(id, detail);
  const count = body.getAttribute('position').count;
  const relief = new Uint8BufferAttribute(new Uint8Array(count).fill(241), 1, true);
  body.setAttribute('relief', relief);
  // One byte of local occlusion per vertex. Missing data only disables contact lighting.
  const lighting =
    typeof document === 'undefined'
      ? Promise.resolve()
      : fetch('./models/' + reliefName(id, detail, body))
          .then(async (response) => {
            if (!response.ok) return;
            const samples = new Uint8Array(await response.arrayBuffer());
            if (samples.length !== count) return;
            relief.array.set(samples);
            relief.needsUpdate = true;
          })
          .catch(() => undefined);
  const face = makeFace(id, detail);
  const eyes = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  eyes.name = 'Painted irises, eyelids, lips and teeth';
  return { body, face, eyes, cloth: surfaceMaterial(), references: 0, lighting };
}
const catalog = new Map<number, ReturnType<typeof bake>>();
/** Reuse the expensive static streams. Animation bones and facial weights belong to the instance. */
export async function createHero(id: number, detail = true): Promise<Hero> {
  if (!Number.isInteger(id) || !designs[id]) throw new RangeError('Unknown explorer');
  const key = id + (detail ? 0 : 4);
  let template = catalog.get(key);
  if (!template) {
    template = bake(id, detail);
    catalog.set(key, template);
  }
  template.references++;
  const base = template;
  await base.lighting;
  const root = new Group();
  root.name = designs[id].name;
  const rig = makeRig();
  const body = new SkinnedMesh(base.body, base.cloth);
  const face = new SkinnedMesh(base.face, base.eyes);
  body.name = root.name + ' • travel outfit';
  body.castShadow = true;
  body.receiveShadow = true;
  face.name = root.name + ' • expression';
  root.add(rig.bones[0], body, face);
  root.updateMatrixWorld(true);
  for (const mesh of [body, face]) {
    mesh.bind(rig);
    // Animated bounds are local, including the arms fully spread and a diving pose.
    mesh.boundingSphere = new Sphere(new Vector3(0, 0.825, 0), 1.65);
  }
  const controller = new RigMotion(id, rig, face.morphTargetInfluences!, base.body);
  controller.pose('idle', 0);
  let disposed = false;
  return {
    root,
    pose(action, time, strength) {
      if (!disposed) controller.pose(action, time, strength);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      rig.dispose();
      if (--base.references === 0) {
        base.body.dispose();
        base.face.dispose();
        base.cloth.dispose();
        base.eyes.dispose();
        catalog.delete(key);
      }
    },
  };
}
