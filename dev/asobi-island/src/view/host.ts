import type { Camera } from 'three';
import {
  Color,
  NeutralToneMapping,
  PCFSoftShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Hero } from '../contracts';
import { cap } from '../game/random';
import { clearBrushes } from './shine';

const dpi = [1, 1.28, 1.68, 2.4];
const budget = [940000, 1560000, 2600000, 4500000];
export const qualityNames = ['自動', '低', '標準', '高', '最高'];
export function recommend() {
  const ram = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 6;
  return ram < 4 || navigator.hardwareConcurrency < 4 ? 1 : matchMedia('(pointer:coarse)').matches ? 2 : 3;
}
export class Host {
  renderer: WebGLRenderer;
  env: WebGLRenderTarget;
  camera = new PerspectiveCamera(36, 1, 0.1, 600);
  heroes: Hero[] = [];
  quality: number;
  auto: boolean;
  renderRatio = 1;
  width = 0;
  height = 0;
  fps = 0;
  frameMs = 0;
  frames = 0;
  autoAdjust = 1;
  private warmup = 0;
  private bucket: number[] = [];
  private last = 0;
  private framesInSecond = 0;
  constructor(
    public canvas: HTMLCanvasElement,
    setting: number,
  ) {
    this.auto = setting === 0;
    this.quality = setting === 0 ? recommend() : setting - 1;
    const renderer = (this.renderer = new WebGLRenderer({
      canvas,
      antialias: this.quality > 0,
      alpha: false,
      powerPreference: 'high-performance',
      precision: 'highp',
      stencil: false,
    }));
    renderer.autoClear = false;
    renderer.info.autoReset = false;
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.shadowMap.enabled = this.quality > 0;
    renderer.setClearColor(0x67ddff);
    const studio = new RoomEnvironment(),
      pmrem = new PMREMGenerator(renderer);
    this.env = pmrem.fromScene(studio, 0.037);
    pmrem.dispose();
    studio.dispose();
    this.resize();
  }
  setQuality(setting: number) {
    this.quality = cap(setting === 0 ? recommend() : setting - 1, 0, 3);
    this.auto = setting === 0;
    this.autoAdjust = 1;
    this.renderer.shadowMap.enabled = this.quality > 0;
    this.resize(true);
  }
  resize(force = false) {
    const w = Math.max(1, this.canvas.clientWidth),
      h = Math.max(1, this.canvas.clientHeight);
    if (!force && w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderRatio =
      Math.min(window.devicePixelRatio, dpi[this.quality], Math.sqrt(budget[this.quality] / w / h)) *
      this.autoAdjust;
    this.renderer.setSize(Math.round(w * this.renderRatio), Math.round(h * this.renderRatio), false);
    this.warmup = 35;
    this.bucket = [];
  }
  scene() {
    const s = new Scene();
    s.environment = this.env.texture;
    s.environmentIntensity = 0.34;
    s.background = new Color(0x68c4f7);
    return s;
  }
  async loadHeroes(progress: (n: number) => void) {
    const { createHero } = await import('../art');
    for (let id = 0; id < 4; id++) {
      this.heroes.push(await createHero(id, this.quality > 0));
      progress(id + 1);
      await new Promise(requestAnimationFrame);
    }
  }
  begin() {
    this.renderer.info.reset();
    this.renderer.clear();
  }
  paint(scene: Scene, camera: Camera = this.camera) {
    this.renderer.render(scene, camera);
  }
  end(now: number, dt: number) {
    this.frames++;
    this.framesInSecond++;
    if (now - this.last >= 1) {
      this.fps = Math.round(this.framesInSecond / (now - this.last));
      this.framesInSecond = 0;
      this.last = now;
    }
    if (this.warmup > 0) {
      this.warmup--;
      return;
    }
    if (dt > 0.6 || dt <= 0 || document.hidden) return;
    this.bucket.push(dt);
    if (this.bucket.length >= 75) {
      const samples = this.bucket.sort((a, b) => a - b);
      this.frameMs = samples[37] * 1000;
      this.bucket = [];
      if (!this.auto) return;
      const scale =
        this.frameMs > 29
          ? Math.max(0.72, this.autoAdjust - 0.085)
          : this.frameMs < 17.6
            ? Math.min(1, this.autoAdjust + 0.05)
            : this.autoAdjust;
      if (scale !== this.autoAdjust) {
        this.autoAdjust = scale;
        this.resize(true);
      }
    }
  }
  stats() {
    const { calls, triangles } = this.renderer.info.render;
    return {
      calls,
      triangles,
      fps: this.fps,
      frameMs: this.frameMs,
      frames: this.frames,
      ratio: this.renderRatio,
      memory: { ...this.renderer.info.memory },
      size: [this.canvas.width, this.canvas.height],
      quality: this.quality,
      programs: this.renderer.info.programs?.length,
    };
  }
  dispose() {
    this.heroes.forEach((hero) => hero.dispose());
    clearBrushes();
    this.env.dispose();
    this.renderer.dispose();
  }
}
