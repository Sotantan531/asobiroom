import type { SimFactory } from '../contracts';
import type { MiniContext, MiniSim, MiniView } from '../contracts';
import { featureIds } from './catalog';

export type ViewFactory = (id: number, ctx: MiniContext) => MiniView;

// Only selected games import their geometry, textures and rules. The room server
// uses the pure simulation modules without ever importing the renderer.
export async function loadSim(id: number): Promise<SimFactory> {
  if (featureIds.includes(id)) return (await import('./feature/sim')).createFeature;
  if (id >= 1 && id <= 17) return (await import('./beach/sim')).createBeach;
  if (id >= 19 && id <= 34) return (await import('./jungle/sim')).createJungle;
  throw Error('未登録の種目 ' + id);
}
export async function loadView(id: number): Promise<ViewFactory> {
  if (featureIds.includes(id)) return (await import('./feature/view')).createFeatureView;
  if (id >= 1 && id <= 17) return (await import('./beach/view')).createBeachView;
  if (id >= 19 && id <= 34) return (await import('./jungle/view')).createJungleView;
  throw Error('未登録のステージ ' + id);
}
