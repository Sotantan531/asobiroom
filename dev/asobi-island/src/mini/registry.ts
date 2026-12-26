import type { SimFactory } from '../contracts';
import type { MiniContext, MiniSim, MiniView } from '../contracts';
import { featureIds, gameInfo } from './catalog';

export type ViewFactory = (id: number, ctx: MiniContext) => MiniView;

// Only selected games import their geometry, textures and rules. The room server
// uses the pure simulation modules without ever importing the renderer.
export async function loadSim(id: number): Promise<SimFactory> {
  if (featureIds.includes(id)) return (await import('./feature/sim')).createFeature;
  if (gameInfo(id)?.area === 0) return (await import('./beach/sim')).createBeach;
  if (gameInfo(id)?.area === 1) return (await import('./jungle/sim')).createJungle;
  if (gameInfo(id)?.area === 2) return (await import('./volcano/sim')).createVolcano;
  throw Error('未登録の種目 ' + id);
}
export async function loadView(id: number): Promise<ViewFactory> {
  if (featureIds.includes(id)) return (await import('./feature/view')).createFeatureView;
  if (gameInfo(id)?.area === 0) return (await import('./beach/view')).createBeachView;
  if (gameInfo(id)?.area === 1) return (await import('./jungle/view')).createJungleView;
  if (gameInfo(id)?.area === 2) return (await import('./volcano/view')).createVolcanoView;
  throw Error('未登録のステージ ' + id);
}
