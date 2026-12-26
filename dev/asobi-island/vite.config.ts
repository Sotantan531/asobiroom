import { defineConfig } from 'vite';

export default defineConfig(({ command, mode }) => ({
  base: './',
  define: { __ISLAND_DEV__: JSON.stringify(command === 'serve' || mode === 'preview') },
  server: { fs: { allow: ['.', '../..'] } },
  build: {
    target: 'es2022',
    assetsInlineLimit: 4096,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three';
          if (id.includes('@dimforge/rapier')) return 'rapier';
        },
      },
    },
    chunkSizeWarningLimit: 2500,
  },
}));
