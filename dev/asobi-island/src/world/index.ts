import type { Scene } from 'three';
import type { Island } from '../contracts';
import { Workshop } from './workshop';
import { Terrain, shapeTerrain } from './terrain';
import { route } from './route';
import { timberWorks } from './bridge';
import { horizon } from './horizon';
import { lagoon } from './lagoon';
import { canopy } from './canopy';
import { cliffs } from './cliffs';
import { fauna } from './fauna';
import { forest } from './forest';
import { falls } from './cascade';
import { ships } from './ships';
import { reefLife } from './reef';
import { shore } from './shore';
import { ruins } from './ruins';
import { volcano } from './lava';
import { railway } from './mine';
import { sanctuary } from './temple';
import { islandView } from './camera';
export { boardCurve } from './route';

export function createIsland(scene: Scene): Island {
  const fog = scene.fog;
  const ws = new Workshop(scene, new Terrain());
  cliffs(ws);
  forest(ws);
  canopy(ws);
  falls(ws);
  shore(ws);
  reefLife(ws);
  ships(ws);
  fauna(ws);
  ruins(ws);
  volcano(ws);
  railway(ws);
  sanctuary(ws);
  horizon(ws);
  lagoon(ws);
  shapeTerrain(ws);
  route(ws);
  timberWorks(ws);
  return {
    root: ws.root,
    spots: ws.spots,
    view: (...params) => islandView(ws.spots, ...params),
    update: (frame) => ws.update(frame),
    dispose() {
      if (ws.root.parent) scene.fog = fog;
      ws.dispose();
    },
  };
}
