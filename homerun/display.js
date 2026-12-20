import { FieldView } from './software.js?v=20261220c';

// Same Three scene, camera, batter pose and ball path in both renderers.
// A missing or lost WebGL context must never consume a pitch.
export function display(T, scene, camera, onLost, onRestore) {
  const field = document.getElementById('field');
  const projection = document.getElementById('projection');
  let gl = null,
    lost = false,
    software,
    width = 1,
    height = 1,
    ratio = 1;
  try {
    const context = field.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (context) {
      gl = new T.WebGLRenderer({ canvas: field, context, antialias: true });
      gl.outputColorSpace = T.SRGBColorSpace;
      gl.toneMapping = T.ACESFilmicToneMapping;
      gl.toneMappingExposure = 1.13;
    }
  } catch {
    gl = null;
  }
  function select() {
    projection.hidden = !!gl && !lost;
    document.getElementById('engine').hidden = projection.hidden;
    if (!projection.hidden && !software) software = new FieldView(T, projection, scene, camera);
    if (projection.hidden && software) {
      software.dispose();
      software = null;
    }
    resize(width, height, ratio);
  }
  function resize(w, h, dpr) {
    width = w;
    height = h;
    ratio = dpr;
    if (gl && !lost) {
      if (gl.getPixelRatio() !== ratio) gl.setPixelRatio(ratio);
      gl.setSize(w, h, false);
    } else software.resize(w, h, dpr);
  }
  field.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (lost) return;
    lost = true;
    select();
    onLost();
  });
  field.addEventListener('webglcontextrestored', () => {
    lost = false;
    select();
    onRestore();
  });
  select();
  return {
    get software() {
      return !gl || lost;
    },
    get info() {
      return gl?.info;
    },
    get capabilities() {
      return gl?.capabilities;
    },
    getPixelRatio() {
      return ratio;
    },
    resize,
    render(park, club, layers) {
      if (gl && !lost) {
        // Loss can precede delivery of webglcontextlost by one frame.
        if (!gl.getContext().isContextLost()) gl.render(scene, camera);
      } else software.draw(park, club, layers);
    },
    close() {
      software?.dispose();
      gl?.dispose();
    },
  };
}
