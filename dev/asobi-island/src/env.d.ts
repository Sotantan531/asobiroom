declare const __ISLAND_DEV__: boolean;
interface RoomLevels {
  master: number;
  music: number;
  effects: number;
  muted: boolean;
}
interface Window {
  AsobiRoom: {
    active: boolean;
    game: string;
    root: URL;
    home: string;
    isLive(): boolean;
    favoriteKey: string;
    themeKey: string;
    output(ctx: AudioContext, name?: 'master' | 'music' | 'effects', target?: AudioNode): AudioNode;
    clock: { paused: boolean; now(): number };
    pause(): boolean;
    resume(): void;
    levels: RoomLevels;
    setVolume(name: keyof RoomLevels, value: number | boolean): void;
    connect(hooks: { online?: () => boolean; active?: () => boolean; notice?: () => string }): void;
    open?: (kind: 'home' | 'pause' | 'more' | 'help' | 'audio') => void;
    close?: () => void;
  };
  devArcade?: {
    record: (slug: string, kind: 'start' | 'clear' | 'win', details?: unknown) => void;
    summary: () => { profile?: { name?: string } };
  };
}
