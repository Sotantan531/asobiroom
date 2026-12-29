import { sceneVertex, sceneFragment, skyVertex, skyFragment } from './shaders.js?v=20261223garden';
import { NEAR, FAR } from './vision.js?v=20261223garden';
import { gardenDepth, gardenSize } from './layout.js?v=20261223garden';

export function adaptiveScale() {
  let start = 0,
    last = 0,
    frames = 0,
    scale = 1;
  return {
    reset() {
      last = start = frames = 0;
    },
    sample(time) {
      if (!start || time - last > 6000) {
        start = last = time;
        frames = 0;
        return scale;
      }
      const elapsed = time - start;
      last = time;
      frames++;
      if (elapsed > 1450 && frames >= 5) {
        const fps = (1000 * frames) / elapsed;
        if (fps < 34) scale = Math.max(0.67, scale - (fps < 20 ? 0.14 : 0.07));
        else if (fps > 53) scale = Math.min(1, scale + 0.05);
        start = time;
        frames = 0;
      }
      return scale;
    },
  };
}

export function webgl(canvas, scene) {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  const programs = [],
    textures = [],
    buffers = new Map();
  function program(vs, fs, attributes, names) {
    const p = gl.createProgram();
    programs.push(p);
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      gl.deleteShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    }
    attributes.forEach((k, i) => gl.bindAttribLocation(p, i, k));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    const uniforms = { p };
    for (const key of names.split(' ')) uniforms[key] = gl.getUniformLocation(p, key);
    return uniforms;
  }
  const segments = new Map(),
    groups = [];
  let skyBuffer;
  function dispose() {
    if (!gl.isContextLost()) {
      if (skyBuffer) gl.deleteBuffer(skyBuffer);
      for (const t of textures) gl.deleteTexture(t);
      for (const u of programs) gl.deleteProgram(u);
      for (const { v, i, shade } of buffers.values()) {
        if (shade) gl.deleteBuffer(shade);
        gl.deleteBuffer(v);
        gl.deleteBuffer(i);
      }
      gl.useProgram(null);
    }
    programs.length = 0;
    textures.length = 0;
    buffers.clear();
    segments.clear();
    groups.length = 0;
  }
  function buffer(type, data) {
    const b = gl.createBuffer();
    gl.bindBuffer(type, b);
    gl.bufferData(type, data, gl.STATIC_DRAW);
    return b;
  }
  function texture(name, t, p, index) {
    const tex = gl.createTexture();
    textures.push(tex);
    gl.activeTexture(gl.TEXTURE0 + index);
    const target = gl.TEXTURE_2D;
    gl.bindTexture(target, tex);
    gl.texImage2D(target, 0, gl.RGBA, t.size, t.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, t.data);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, t.baked ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const attr of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(target, attr, t.baked ? gl.CLAMP_TO_EDGE : gl.REPEAT);
    if (!t.baked) gl.generateMipmap(target);
    gl.uniform1i(gl.getUniformLocation(p, name), index);
  }
  let sky, u, pavingProgram;
  try {
    const common = 'dir lens tilt clock exitLight';
    sky = program(skyVertex, skyFragment, ['xy'], common + ' studio');
    skyBuffer = buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]));
    gl.uniform1i(gl.getUniformLocation(sky.p, 'mineral'), Object.keys(scene.maps).indexOf('mineral'));
    // One specialised program for the entire ground plane. Let the driver
    // drop the statue, masonry, clock and foliage branches for this draw.
    const world = prefix => {
      const p = program(
        sceneVertex,
        prefix + sceneFragment,
        ['pos', 'norm', 'material', 'exposure'],
        common + ' cam origin rot clip extent shadowActor0 shadowActor1 shadowActor2 fogDistance portrait warning',
      );
      gl.uniform2f(p.extent, gardenSize, gardenDepth);
      gl.uniform2f(p.clip, (FAR + NEAR) / (FAR - NEAR), (-2 * FAR * NEAR) / (FAR - NEAR));
      return p;
    };
    pavingProgram = world('#define GARDEN_PAVING\n');
    gl.uniform2f(pavingProgram.rot, 0, 1);
    Object.keys(scene.maps).forEach((key, i) => gl.uniform1i(gl.getUniformLocation(pavingProgram.p, key), i));
    u = world('');
    Object.entries(scene.maps).forEach(([key, t], i) => texture(key, t, u.p, i));
    gl.vertexAttrib1f(3, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.enableVertexAttribArray(0);
    gl.clearColor(0.059, 0.124, 0.159, 1);
  } catch (e) {
    dispose();
    throw e;
  }
  function upload(mesh) {
    let pair = buffers.get(mesh);
    if (!pair) {
      pair = { v: buffer(gl.ARRAY_BUFFER, mesh.vertices), i: buffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index) };
      if (mesh.shade) pair.shade = buffer(gl.ARRAY_BUFFER, mesh.shade);
      buffers.set(mesh, pair);
    }
    return pair;
  }
  // Concatenate each static vertex stream once. View changes only replace
  // the short index list for visible hedge sections, stonework and foliage.
  // No per-tree VBOs, and no uploads when the visible order is unchanged.
  function pack(chunks, solid) {
    let size = 0,
      total = 0;
    for (const c of chunks) {
      size += c.mesh.vertices.length;
      total += c.mesh.index.length;
    }
    if (!size) return;
    if (size / 7 > 65535) {
      const k = chunks.length >> 1;
      pack(chunks.slice(0, k), solid);
      pack(chunks.slice(k), solid);
      return;
    }
    const vertices = new Float32Array(size),
      index = new Uint16Array(total);
    const group = { index, visible: [], saved: [], count: 0, solid };
    let start = 0;
    for (const { mesh } of chunks) {
      vertices.set(mesh.vertices, start);
      const offset = start / 7;
      segments.set(mesh, { group, indices: mesh.index.map((i) => i + offset) });
      start += mesh.vertices.length;
    }
    group.v = buffer(gl.ARRAY_BUFFER, vertices);
    group.i = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, group.i);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index.byteLength, gl.DYNAMIC_DRAW);
    buffers.set(group, group);
    groups.push(group);
  }
  function bind(pair, solid) {
    if (pair.shade) {
      gl.bindBuffer(gl.ARRAY_BUFFER, pair.shade);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, true, 0, 0);
    } else gl.disableVertexAttribArray(3);
    if (solid) gl.enable(gl.CULL_FACE);
    else gl.disable(gl.CULL_FACE);
    gl.bindBuffer(gl.ARRAY_BUFFER, pair.v);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, pair.i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 12);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 28, 24);
  }
  function flush() {
    gl.uniform2f(u.rot, 0, 1);
    gl.uniform3f(u.origin, 0, 0, 0);
    gl.uniform1f(u.warning, 0);
    for (const group of groups) {
      const { visible, saved, index } = group;
      if (!visible.length) continue;
      bind(group, group.solid);
      let changed = visible.length !== saved.length;
      for (let i = 0; i < visible.length && !changed; i++) changed = saved[i] !== visible[i];
      if (changed) {
        group.count = 0;
        saved.length = 0;
        for (const list of visible) {
          index.set(list, group.count);
          group.count += list.length;
          saved.push(list);
        }
        gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, index.subarray(0, group.count));
      }
      gl.drawElements(gl.TRIANGLES, group.count, gl.UNSIGNED_SHORT, 0);
      visible.length = 0;
    }
  }
  let paving;
  function draw(mesh, x = 0, y = 0, z = 0, yaw = 0, warning = 0) {
    if (mesh.ground) {
      paving = mesh;
      return;
    }
    const segment = segments.get(mesh);
    if (segment) {
      segment.group.visible.push(segment.indices);
      return;
    }
    bind(upload(mesh), false);
    gl.uniform2f(u.rot, Math.sin(yaw), Math.cos(yaw));
    gl.uniform3f(u.origin, x, y, z);
    gl.uniform1f(u.warning, warning);
    gl.drawElements(gl.TRIANGLES, mesh.index.length, gl.UNSIGNED_SHORT, 0);
  }
  function camera(p, frame, c) {
    gl.useProgram(p.p);
    gl.uniform2f(p.dir, c.sn, c.cs);
    gl.uniform2f(p.tilt, c.st, c.ct);
    gl.uniform2f(p.lens, 1 / c.tx, 1 / c.ty);
    gl.uniform1f(p.clock, frame.time);
    gl.uniform1f(p.exitLight, frame.exitLight || 0);
  }
  function place(p, frame, c) {
    camera(p, frame, c);
    gl.uniform3fv(p.cam, frame.pos);
    gl.uniform1f(p.fogDistance, frame.fog);
    for (let i = 0; i < 3; i++) {
      const actor = frame.actors[i];
      gl.uniform2f(p['shadowActor' + i], actor ? actor.x : -100, actor ? actor.z : -100);
    }
  }
  const resolution = adaptiveScale();
  function render(frame, c, width, height, now) {
    if (gl.isContextLost()) return;
    const quality = frame.portrait ? 1 : resolution.sample(now);
    const ratio =
      Math.min(
        devicePixelRatio || 1,
        1.65,
        Math.sqrt((frame.portrait ? 1810000 : 1150000) / (width * height)),
      ) * quality;
    const w = Math.max(1, Math.round(width * ratio)),
      h = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    place(u, frame, c);
    gl.enableVertexAttribArray(1);
    gl.enableVertexAttribArray(2);
    gl.depthFunc(gl.LESS);
    gl.cullFace(gl.FRONT);
    gl.uniform1f(u.portrait, +!!frame.portrait);
    if (!frame.studio && !groups.length) scene.groups.forEach((g, i) => pack(g, i === 0));
    paving = null;
    scene.paint(frame, c, draw);
    if (!frame.studio) flush();
    if (paving) {
      place(pavingProgram, frame, c);
      // Cover the maze floor after the opaque occluders. Early depth
      // rejection skips the wet surface behind a hedge or a monument.
      bind(upload(paving), false);
      gl.drawElements(gl.TRIANGLES, paving.index.length, gl.UNSIGNED_SHORT, 0);
    }
    // Only shade visible sky: foreground geometry already filled the depth buffer.
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.disableVertexAttribArray(1);
    gl.disableVertexAttribArray(2);
    gl.disableVertexAttribArray(3);
    camera(sky, frame, c);
    gl.uniform1f(sky.studio, +!!frame.studio);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { render, reset: resolution.reset, dispose, kind: 'webgl' };
}
