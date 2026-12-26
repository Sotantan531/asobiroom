import type { MiniContext, MiniView } from '../../contracts';
import { StonesView, TrailView, PursuitView, PinballView } from './stage/sanctum';
import { FireflyView, CaptureView, CanopyView } from './stage/expedition';
import { ArcheryView, LogView, SentinelView, VineView } from './stage/skills';
import { BridgeView, CanoeView, CrossingView, FishView } from './stage/river';
import { BananaView, HoneyView, MazeView, VaultView } from './stage/hunt';
import { CipherView, CountView, ChangesView, HideView } from './stage/memory';

export function createJungleView(id: number, ctx: MiniContext): MiniView {
  switch (id) {
    case 19:
      return new VineView(ctx);
    case 26:
      return new LogView(ctx);
    case 27:
      return new ArcheryView(ctx);
    case 31:
      return new SentinelView(ctx);
    case 20:
      return new CrossingView(ctx);
    case 21:
      return new BridgeView(ctx);
    case 29:
      return new FishView(ctx);
    case 30:
      return new CanoeView(ctx);
    case 23:
      return new BananaView(ctx);
    case 28:
      return new HoneyView(ctx);
    case 32:
      return new MazeView(ctx);
    case 34:
      return new VaultView(ctx);
    case 22:
      return new CipherView(ctx);
    case 24:
      return new CountView(ctx);
    case 25:
      return new ChangesView(ctx);
    case 33:
      return new HideView(ctx);
    case 58:
      return new StonesView(ctx);
    case 59:
      return new TrailView(ctx);
    case 60:
      return new FireflyView(ctx);
    case 61:
      return new CaptureView(ctx);
    case 63:
      return new CanopyView(ctx);
    case 62:
      return new PursuitView(ctx);
    case 64:
      return new PinballView(ctx);
    default:
      throw new Error('Unknown jungle stage ' + id);
  }
}
