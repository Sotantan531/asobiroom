import { DrumsView } from './stage/drums';
import { JuiceView } from './stage/juice';
import { CameraView } from './stage/camera';
import { PufferView } from './stage/puffer';
import { TurfView } from './stage/turf';
import { VolleyView } from './stage/volley';
import { CraneView } from './stage/crane';
import type { MiniContext, MiniView } from '../../contracts';
import { JetView, FlagsView, SharkView } from './stage/race';
import { MelonView, FruitView } from './stage/market';
import { PiratesView } from './stage/cove';
import { SandView, TideView } from './stage/playa';
import { DiveView } from './stage/coral';
import { ShellsView, ChestsView } from './stage/parlor';
import { BananaView, SurfView } from './stage/boardwalk';
import { SkipView, AnglingView } from './stage/harbor';
import { HuntView } from './stage/expedition';

export function createBeachView(id: number, ctx: MiniContext): MiniView {
  switch (id) {
    case 1:
      return new JetView(ctx);
    case 2:
      return new FlagsView(ctx);
    case 3:
      return new SharkView(ctx);
    case 4:
      return new MelonView(ctx);
    case 5:
      return new FruitView(ctx);
    case 6:
      return new PiratesView(ctx);
    case 7:
      return new SandView(ctx);
    case 8:
      return new TideView(ctx);
    case 10:
      return new DiveView(ctx);
    case 11:
      return new ShellsView(ctx);
    case 12:
      return new BananaView(ctx);
    case 13:
      return new SkipView(ctx);
    case 14:
      return new AnglingView(ctx);
    case 15:
      return new ChestsView(ctx);
    case 16:
      return new HuntView(ctx);
    case 17:
      return new SurfView(ctx);
    case 51:
      return new DrumsView(ctx);
    case 52:
      return new JuiceView(ctx);
    case 53:
      return new CameraView(ctx);
    case 54:
      return new PufferView(ctx);
    case 55:
      return new TurfView(ctx);
    case 56:
      return new VolleyView(ctx);
    case 57:
      return new CraneView(ctx);
    default:
      throw new RangeError('Unknown beach stage ' + id);
  }
}
