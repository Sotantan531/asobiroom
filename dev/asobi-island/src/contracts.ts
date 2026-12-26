import type { Group, Scene, PerspectiveCamera, Vector3 } from 'three';

export type Motion =
  | 'idle'
  | 'walk'
  | 'run'
  | 'turn'
  | 'stop'
  | 'jump'
  | 'land'
  | 'trip'
  | 'stand'
  | 'slide'
  | 'hit'
  | 'fall'
  | 'swim'
  | 'tired'
  | 'ride'
  | 'punch'
  | 'item'
  | 'open'
  | 'surprise'
  | 'scared'
  | 'happy'
  | 'angry'
  | 'sad'
  | 'cheer'
  | 'clap'
  | 'win'
  | 'roll'
  | 'lose';
export interface Hero {
  root: Group;
  pose(motion: Motion, time: number, strength?: number): void;
  dispose(): void;
}
export type CameraMode = 'title' | 'map' | 'turn' | 'roll' | 'event' | 'goal';
export interface WorldFrame {
  time: number;
  dt: number;
  round: number;
  active: number;
  bridge: number;
  camera: PerspectiveCamera;
  quality: number;
  overview: boolean;
  victoryTime?: number;
  focus?: Vector3;
  /** Other occupied tiles intentionally included by the turn camera. */
  peers?: readonly number[];
  event?: number;
}
export interface Island {
  root: Group;
  spots: Vector3[];
  update(frame: WorldFrame): void;
  view(
    n: number,
    mode: CameraMode,
    aspect: number,
    time: number,
  ): { eye: Vector3; target: Vector3; fov: number };
  dispose(): void;
}

export interface Input {
  x: number;
  y: number;
  a: boolean;
  b: boolean;
}
export interface MiniHUD {
  // Progress and all four markers in [0,1]. Speed in km/h, distance in m.
  progress?: number;
  markers?: number[];
  speed?: number;
  distance?: number;
  remaining?: number;
  rank?: number;
  label?: string;
  hint?: string;
  /** Replace a dual-purpose control with the action currently available to this seat. */
  primary?: string;
}
export interface MiniSim {
  // Zero-based first input frame still secret from the other seats.
  readonly privateFrom?: number;
  tick(inputs: (Input | null)[], difficulty: number): void;
  done: boolean;
  time: number;
  duration: number;
  order: number[];
  scores: number[];
  hud?(player: number): MiniHUD;
}
export interface MiniContext {
  local?: number[];
  scene: Scene;
  camera: PerspectiveCamera;
  heroes: Hero[];
  overlay: typeof globalThis extends { HTMLElement: { prototype: infer T } } ? T : never;
  sound: (name: string, volume?: number) => void;
  focus: number;
  quality: number;
}
export interface MiniView {
  update(sim: MiniSim, dt: number): void;
  dispose(): void;
}
export type SimFactory = (id: number, seed: number, active?: readonly number[]) => MiniSim;
