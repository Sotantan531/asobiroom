import { T } from './three.js?v=20261220';
import { SPEC, PIN_COM, BALLS } from './physics.js?v=20261220';
import { ballPosition } from './camera.js?v=20261220';
import { buildLane } from './lane.js?v=20261220b';
import { makeBall, pinMaterial, pinGeometry } from './resin.js?v=20261220b';
import { Reflections } from './reflections.js?v=20261220b';
import { Neighbors } from './neighbors.js?v=20261220b';
import { disposeModel } from '../asobi-mesh.js?v=20261220';

import { LaneSurface } from './software.js?v=20261220';

export class LaneView {
  constructor(canvas, gl, flatCanvas) {
    this.flatCanvas = flatCanvas;
    this.renderer = null;
    if (gl) {
      try {
        this.renderer = new T.WebGLRenderer({
          canvas,
          context: gl,
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
        });
      } catch (error) {
        if (!flatCanvas) throw error;
      }
    }
    this.useSurface(!this.renderer || gl.isContextLost());
    this.camera = new T.PerspectiveCamera(51, 1, 0.015, 58);
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0x0b1633);
    this.venue = new T.Group();
    this.scene.add(this.venue);
    const key = new T.DirectionalLight(0xffefe0, 1.65);
    key.position.set(-2, 6, 4);
    const rim = new T.DirectionalLight(0x89bcff, 1.34);
    rim.position.set(1, 4, -1);
    this.scene.add(key, rim, new T.HemisphereLight(0xe3f2ff, 0x86778a, 1.42));
    this.pins = new T.InstancedMesh(pinGeometry(28), pinMaterial(), 10);
    this.pins.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.pins.frustumCulled = false;
    this.resin = makeBall();
    this.scene.add(this.pins, this.resin.ball);
    this.reflections = new Reflections(this.scene);
    this.temp = new T.Object3D();
    this.uniforms = Object.fromEntries(
      ['laneCenter', 'flash', 'down', 'oil', 'oilOn', 'ballZ'].map((key) => [key, { value: 0 }]),
    );
  }
  useSurface(enabled) {
    if (enabled) this.flat ??= new LaneSurface(T, this.flatCanvas);
    else if (this.flat) {
      this.flat.dispose();
      this.flat = null;
    }
  }
  resize(w, h, dpr) {
    this.camera.aspect = w / h;
    if (this.flat) this.flat.resize(w, h, dpr);
    else this.renderer.setDrawingBufferSize(w, h, dpr);
  }
  configure(ids) {
    if (this.lanes === ids.length) return;
    this.lanes = ids.length;
    disposeModel(this.venue, new Set([this.pins.material]));
    this.machine = buildLane(this.venue, ids, this.uniforms);
    this.ambient = new Neighbors(this.venue, ids, this.pins.material);
  }
  render(data, rig, dt) {
    this.configure(data.ids);
    const { camera, uniforms, machine, reflections, pins, temp } = this;
    const { pose, opts, lane, state } = data;
    const offset = lane * SPEC.lanePitch;
    const ball = this.resin.ball;
    const menu = state === 'menu';
    const neighborWait = this.ambient.update(data, dt);
    camera.position.fromArray(rig.eye);
    camera.lookAt(...rig.look);
    camera.fov = rig.fov;
    camera.updateProjectionMatrix();
    this.resin.change(data.weight);
    reflections.begin(offset);
    const at = ballPosition(data);
    ball.visible = !!at;
    if (at) {
      ball.position.set(at.x + (state === 'returning' ? 0 : offset), at.y, at.z);
      if (at.qw !== undefined) ball.quaternion.set(at.qx, at.qy, at.qz, at.qw);
      else if (at.roll !== undefined) ball.rotation.set(((at.z - 1.703) / SPEC.ballDiameter) * 2, 0, 0);
      else ball.rotation.set(menu ? -0.2 : 0, menu ? -0.3 : 0, menu ? 0.39 : 0);
      ball.updateMatrix();
      if (state !== 'returning') reflections.mirrorBall(ball, BALLS[data.weight]);
    }
    pins.count = 0;
    const pin = () => {
      temp.updateMatrix();
      pins.setMatrixAt(pins.count++, temp.matrix);
      reflections.mirrorPin(temp.matrix);
    };
    if (menu) {
      temp.rotation.set(0, 0, 0);
      temp.position.set(-0.161, PIN_COM, 0.046);
      pin();
      temp.position.set(0.166, PIN_COM, 0.113);
      pin();
      temp.position.set(0.006, PIN_COM, -0.206);
      pin();
    } else {
      for (let i = 1; i <= 10; i++) {
        const p = pose[i];
        if (!p.visible || p.y < -0.5) continue;
        temp.position.set(offset + p.x, p.y, p.z);
        temp.quaternion.set(p.qx, p.qy, p.qz, p.qw);
        pin();
      }
    }
    reflections.end();
    pins.instanceMatrix.needsUpdate = true;
    const setting = state === 'machine' && !data.replay;
    machine.table.position.set(offset, setting ? data.machine.table : 1.65, 0);
    machine.sweep.position.set(
      offset,
      setting ? data.machine.sweepY : 1.1,
      setting ? data.machine.sweepZ : -18.65,
    );
    machine.raised.position.x = offset;
    machine.raised.visible = !menu && opts.bumpers;
    uniforms.laneCenter.value = offset;
    uniforms.flash.value = data.flash;
    uniforms.down.value = data.down;
    uniforms.oil.value = data.oilLength;
    uniforms.oilOn.value = data.oil && !menu ? 1 : 0;
    uniforms.ballZ.value = state === 'rolling' ? (at?.z ?? 9) : 9;
    if (this.flat) this.flat.draw(this, rig, data);
    else {
      // A loss is observable one event-loop turn before contextlost.
      // Continue the shot. The handler exchanges just the drawing surface.
      const gl = this.renderer.getContext();
      if (!gl.isContextLost()) {
        try {
          this.renderer.render(this.scene, camera);
        } catch (error) {
          if (!gl.isContextLost()) throw error;
        }
      }
    }
    return neighborWait;
  }
}
