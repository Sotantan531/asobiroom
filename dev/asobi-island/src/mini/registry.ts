import type { SimFactory } from '../contracts';
import type { MiniContext, MiniSim, MiniView } from '../contracts';
import { featureIds } from './catalog';

export type ViewFactory = (id: number, ctx: MiniContext) => MiniView;

// Only selected games import their geometry, textures and rules. The room server
// uses the pure simulation modules without ever importing the renderer.
export async function loadSim(id: number): Promise<SimFactory> {
  if (featureIds.includes(id)) return (await import('./feature/sim')).createFeature;
  throw Error('未登録の種目 ' + id);
}
export async function loadView(id: number): Promise<ViewFactory> {
  if (featureIds.includes(id)) return (await import('./feature/view')).createFeatureView;
  throw Error('未登録のステージ ' + id);
}
