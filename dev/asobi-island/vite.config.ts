import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';

// Serve the project's actual controls and non-musical samples. No production
// configuration, account, analytics or ranking client enters this asset set.
function shared(): Plugin {
  const paths = new Map<string, string>();
  for (const file of [
    'asobi-runtime.js',
    'asobi-controls.js',
    'asobi-controls.css',
    'asobi-stage.css',
    'icon-192.png',
  ])
    paths.set('room/' + file, file);
  paths.set('room/arena.mp3', 'darts/audio/arena.mp3');
  for (const fx of ['gear', 'tabi', 'paper', 'soil', 'release'])
    paths.set('room/' + fx + '.mp3', 'kyudo-range/audio/' + fx + '.mp3');
  const read = (path: string) => readFileSync(resolve('../..', path));
  return {
    name: 'asobiroom-isolated-shell',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (ctx.path !== '/index.html' && ctx.path !== '/') return;
        return html
          .replace(
            '<head>',
            '<head>\n  <link rel="stylesheet" href="./room/asobi-stage.css">\n  <script src="./room/asobi-runtime.js" data-game="asobi-island" data-experimental data-home="/dev/" data-check-entry data-favorite-key="asobiroom.library.dev.favorites.v1" data-theme-key="asobiroom.dev.theme"></script>',
          )
          .replace(
            '</body>',
            '  <script src="./guide.js" data-asobi-required></script>\n  <script src="./room/asobi-controls.js" data-asobi-required></script>\n</body>',
          );
      },
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = paths.get((req.url || '').split('?')[0].slice(1));
        if (!path) return next();
        const mime: Record<string, string> = {
          '.mp3': 'audio/mpeg',
          '.css': 'text/css',
          '.js': 'text/javascript',
          '.png': 'image/png',
        };
        res.setHeader('Content-Type', mime[extname(path)]);
        res.end(read(path));
      });
    },
    generateBundle() {
      for (const [fileName, path] of paths) this.emitFile({ type: 'asset', fileName, source: read(path) });
    },
  };
}
export default defineConfig(({ command, mode }) => ({
  base: './',
  plugins: [shared()],
  define: { __ISLAND_DEV__: JSON.stringify(command === 'serve' || mode === 'preview') },
  server: { hmr: process.env.ISLAND_STATIC ? false : undefined, fs: { allow: ['.'] } },
  build: {
    target: 'es2022',
    assetsInlineLimit: 4096,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three';
        },
      },
    },
    chunkSizeWarningLimit: 900,
  },
}));
