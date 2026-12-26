import { PerspectiveCamera, type Scene } from 'three';
import type { MiniContext, MiniSim, MiniView } from '../contracts';
import type { ViewFactory } from '../mini/registry';
import type { Match } from '../game/state';
import type { Host } from './host';

export class Stage {
  view: MiniView;
  scene: Scene;
  camera: PerspectiveCamera;
  ctx: MiniContext;
  constructor(
    public host: Host,
    public overlay: HTMLElement,
    factory: ViewFactory,
    s: Match,
    focus: number,
    sound: MiniContext['sound'],
    local?: number[],
  ) {
    this.scene = host.scene();
    // Each stage owns its own sky. No backdrop or atmosphere may bleed across stages.
    this.scene.background = null;
    this.camera = new PerspectiveCamera(50, host.camera.aspect, 0.1, 600);
    const heroes = s.config.heroes.map((id) => {
      const hero = host.heroes[id],
        o = hero.root;
      o.removeFromParent();
      o.position.set(0, 0, 0);
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(1);
      o.visible = true;
      return hero;
    });
    this.ctx = {
      scene: this.scene,
      camera: this.camera,
      heroes,
      overlay,
      focus,
      local,
      quality: host.quality,
      sound,
    };
    this.view = factory(s.challenge.id, this.ctx);
  }
  paint(sim: MiniSim, dt: number) {
    const aspect = this.host.camera.aspect;
    if (Math.abs(this.camera.aspect - aspect) > 1e-5) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
    this.ctx.quality = this.host.quality;
    this.view.update(sim, dt);
    this.host.paint(this.scene, this.camera);
  }
  dispose() {
    for (const h of this.ctx.heroes) h.root.removeFromParent();
    this.view.dispose();
    this.scene.clear();
    this.overlay.replaceChildren();
  }
}
