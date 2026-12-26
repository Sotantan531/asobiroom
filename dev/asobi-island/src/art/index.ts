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
  m.name = 'Canopy • cloth, leather, enamel, skin, gold';
  m.onBeforeCompile = (program) => {
    const shared =
      'varying vec3 vSurface; varying vec3 restPoint; varying vec3 vFlow; varying float vRelief;\n';
    program.vertexShader =
      shared +
      'attribute vec3 finish; attribute vec3 flow; attribute float relief;\n' +
      program.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vSurface=finish; restPoint=position; vFlow=flow; vRelief=relief;',
      );
    program.fragmentShader =
      shared +
      program.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurface.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurface.y;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
        // Fine, stable surface texture, fading before subpixel thread noise can alias.
        float grain=fract(sin(dot(floor(restPoint*610.),vec3(12.17,89.38,44.04))) * 7543.493);
        float mask=1.-smoothstep(.0015,.008,length(fwidth(restPoint)));
        float warp=sin((restPoint.x+restPoint.z)*1485.);
        float weft=sin((restPoint.y-restPoint.z)*1671.);
        diffuseColor.rgb *= 1.+((grain-.5)*.47+.085*warp*weft)*vSurface.z*mask;
        // Run fine bands from root to tip, along the frame of each curved lock.
        float flowAngle=atan(vFlow.x,vFlow.y+.00001);
        float phase=flowAngle+.056*sin(vFlow.z*8.3);
        float fiber=.085*sin(phase*21.+1.47)+.085*sin(phase*39.)+.069*sin(phase*66.+.8);
        float fluting=.115*cos(phase*7.)+.087*cos(phase*13.+1.3);
        float hair=smoothstep(.11,.84,dot(vFlow.xy,vFlow.xy));
        float spacing=1.-smoothstep(.031,.19,length(fwidth(vFlow.xy)));
        diffuseColor.rgb *= 1.+hair*(fluting*spacing+fiber*spacing*mask);
        float hairGloss=hair*pow(max(0.,cos(3.9*vFlow.z-1.57+fluting*.36)),11.);
        diffuseColor.rgb *= 1.+hairGloss*.37;
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
        float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float air=clamp(vRelief,0.,1.);
        float rim=pow(1.-facing,2.7)*(.29+.71*smoothstep(-.29,.58,normal.y+normal.x*.48));
        float glint=pow(max(0.,dot(normalize(vec3(-.45,.76,.64)),normal)),45.);
        outgoingLight+=diffuseColor.rgb*(.036+.52*metalnessFactor);
        outgoingLight*=vec3(.19,.115,.087)+vec3(.89,.919,.943)*pow(air,1.43);
        outgoingLight+=rim*vec3(.84,.771,.635)*pow(air,2.5);
        outgoingLight+=hair*vec3(.11,.122,.16)*glint*air*(1.01+fluting);
        outgoingLight+=glint*vec3(.54,.446,.279)*metalnessFactor;
        #include <opaque_fragment>
      `,
        );
  };
  m.customProgramCacheKey = () => 'island-explorer-v1';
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
