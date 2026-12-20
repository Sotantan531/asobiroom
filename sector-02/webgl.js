import { fragment, vertex } from './shading.js?v=20261220b';
import { NEAR, FAR } from './lens.js?v=20261220';
import { STRIDE, identity } from './forms.js?v=20261220';
import { TILE } from './pigment.js?v=20261220';

export function gpu(canvas, map) {
  const attributesGL = { alpha: false, antialias: false, powerPreference: 'high-performance' };
  const gl = canvas.getContext('webgl2', attributesGL) || canvas.getContext('webgl', attributesGL);
  if (!gl) return null;
  // WebGL 2 can tell us whether the last frame reached the GPU. Use
  // non-blocking polling only on scene changes. If a frame takes longer
  // than a turn, the caller will draw the current pose when it can instead
  // of queuing obsolete frames ahead of the player's next action.
  let fence = null,
    submitted = 0;
  function pending() {
    if (!fence || gl.isContextLost()) return false;
    const status = gl.clientWaitSync(fence, 0, 0);
    if (status === gl.TIMEOUT_EXPIRED && performance.now() - submitted < 1500) return true;
    gl.deleteSync(fence);
    fence = null;
    return false;
  }

  const cacheLimit =
    gl.blitFramebuffer && gl.getContextAttributes()?.antialias === false
      ? gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)
      : 0;
  // The doorway is stationary. Sparks, progress, the rotating brass
  // mechanism and lantern glints are separate layers. Keep just this one
  // fixed view (at most 5.86 MiB), never a reveal. Its pixels are copied
  // entirely on the GPU, with no synchronous readback to JavaScript.
  let foyer = null;
  function dropFoyer() {
    if (!foyer) return;
    gl.deleteRenderbuffer(foyer.color);
    gl.deleteFramebuffer(foyer.frame);
    foyer = null;
  }
  function saveFoyer(w, h, aspect) {
    if (Math.max(w, h) > cacheLimit || gl.isContextLost()) return;
    const frame = gl.createFramebuffer(),
      color = gl.createRenderbuffer();
    if (!frame || !color) {
      if (frame) gl.deleteFramebuffer(frame);
      if (color) gl.deleteRenderbuffer(color);
      return;
    }
    foyer = { frame, color, w, h, aspect };
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame);
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, w, h);
    gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    const ok = gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    if (ok) gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    if (!ok) dropFoyer();
  }
  function markSubmitted() {
    if (gl.fenceSync) {
      submitted = performance.now();
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    }
  }

  const program = gl.createProgram(),
    texture = gl.createTexture(),
    buffers = new Map(),
    u = {};
  const rot = new Float32Array(9);
  const attributes = ['position', 'normal', 'dye', 'coords'];
  function shader(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
  }
  function dispose() {
    if (!gl.isContextLost()) {
      for (const pair of buffers.values()) {
        gl.deleteBuffer(pair.v);
        gl.deleteBuffer(pair.i);
      }
      dropFoyer();
      if (fence) gl.deleteSync(fence);
      gl.deleteTexture(texture);
      gl.useProgram(null);
      gl.deleteProgram(program);
    }
    buffers.clear();
  }
  try {
    shader(gl.VERTEX_SHADER, vertex);
    shader(gl.FRAGMENT_SHADER, fragment);
    attributes.forEach((id, i) => gl.bindAttribLocation(program, i, id));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    for (const id of 'eye basisX basisY basisZ focus offset clip model origin materialMap flash portrait attack actor night skylight footprints raised'.split(
      ' ',
    )) {
      u[id] = gl.getUniformLocation(program, id);
    }
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      TILE,
      TILE,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      typeof map === 'function' ? map() : map,
    );
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(u.materialMap, 0);
    gl.uniform2f(u.clip, (FAR + NEAR) / (FAR - NEAR), (-2 * FAR * NEAR) / (FAR - NEAR));
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
  } catch (e) {
    dispose();
    throw e;
  }
  function bind(mesh) {
    const { v, i } = mesh;
    let pair = buffers.get(mesh);
    if (!pair) {
      pair = { v: gl.createBuffer(), i: gl.createBuffer() };
      gl.bindBuffer(gl.ARRAY_BUFFER, pair.v);
      gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pair.i);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
      buffers.set(mesh, pair);
    } else {
      gl.bindBuffer(gl.ARRAY_BUFFER, pair.v);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pair.i);
    }
    const pitch = STRIDE * 4;
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, pitch, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, pitch, 12);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, pitch, 24);
    gl.vertexAttribPointer(3, 2, gl.FLOAT, false, pitch, 40);
  }
  function render(f, c, w, h) {
    if (gl.isContextLost()) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const aspect = c.tx / c.ty;
    const front = !f.portrait && !f.attack && !f.exit && !f.flash && !f.model && !f.yaw && !f.progress;
    if (
      foyer &&
      (w !== foyer.w || h !== foyer.h || f.portrait || f.exit || Math.abs(aspect - foyer.aspect) > 1e-7)
    )
      dropFoyer();
    if (front && foyer) {
      // Acquire the new back buffer before restoring the frame. Otherwise
      // the browser's lazy clear after compositing can erase the blit.
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, foyer.frame);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      markSubmitted();
      return;
    }
    gl.viewport(0, 0, w, h);
    const color = f.clear || [0.028, 0.028, 0.059];
    gl.clearColor(color[0], color[1], color[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(u.eye, c.eye);
    gl.uniform3fv(u.basisX, c.right);
    gl.uniform3fv(u.basisY, c.up);
    gl.uniform3fv(u.basisZ, c.front);
    gl.uniform2f(u.focus, 1 / c.tx, 1 / c.ty);
    gl.uniform2f(u.offset, c.shift * 2, -c.rise * 2);
    gl.uniform1f(u.night, f.night ?? 1);
    gl.uniform1f(u.skylight, f.skylight || 0);
    gl.uniform1f(u.flash, f.flash || 0);
    gl.uniform1f(u.portrait, f.portrait ? 1 : 0);
    gl.uniform1f(u.attack, f.attack || 0);
    const feet = f.feet;
    if (feet) {
      const [l, r] = feet;
      gl.uniform4f(u.footprints, l[0], l[2], r[0], r[2]);
      gl.uniform2f(u.raised, Math.max(0, 1 - (l[1] - 0.104) * 4), Math.max(0, 1 - (r[1] - 0.104) * 4));
    } else gl.uniform4f(u.footprints, 0, 0, 0, 0);
    for (const { mesh, matrix: m = identity, actor = false } of f.objects) {
      bind(mesh);
      for (let k = 0; k < 9; k++) rot[k] = m[k];
      gl.uniformMatrix3fv(u.model, false, rot);
      gl.uniform3f(u.origin, m[9], m[10], m[11]);
      gl.uniform1f(u.actor, +actor);
      gl.drawElements(gl.TRIANGLES, mesh.i.length, gl.UNSIGNED_SHORT, 0);
    }
    if (front) saveFoyer(w, h, aspect);
    markSubmitted();
  }
  return { render, dispose, pending, kind: 'webgl' };
}
