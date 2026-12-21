import { T } from './three.js?v=20261220';
import { PIN_COM, BALL_R } from './physics.js?v=20261220';
import { pinGeometry } from './resin.js?v=20261220b';

// Project a mirrored, low-poly copy of the active rack onto the varnish.
// This preserves the depth and motion of a toppling pin without a second
// camera, scene pass or screen-sized render target.
function reflection(geometry, capacity, isBall) {
  const mesh = new T.InstancedMesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { pigment: { value: new T.Color() }, offset: { value: 0 } },
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec3 p;
      varying float depth;
      varying float height;
      void main(){
        vec3 mirror=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        depth=mirror.y;mirror.y=-max(.001,mirror.y);
        float t=(cameraPosition.y-.0031)/(cameraPosition.y-mirror.y);
        p=mix(cameraPosition,mirror,t);
        height=position.y+${PIN_COM.toFixed(6)};
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
      fragmentShader: `
      uniform vec3 pigment;
      uniform float offset;
      varying vec3 p;
      varying float depth;
      varying float height;
      void main(){
        if(depth<0.||p.z< -19.156||p.z<0.&&abs(p.x-offset)>.526)discard;
        float band=${isBall ? '0.' : '1.-smoothstep(.007,.019,min(abs(height-.277),abs(height-.303)))'};
        vec3 ink=mix(pigment,vec3(.82,.068,.035),band);
        gl_FragColor=vec4(ink,.28*exp(-max(depth,0.)*7.4));
        #include <colorspace_fragment>
      }
    `,
    }),
    capacity,
  );
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.material.uniforms.pigment.value.set(isBall ? 0x5276de : 0xffe7d2);
  mesh.renderOrder = 1;
  return mesh;
}

export class Reflections {
  constructor(scene) {
    this.pins = reflection(pinGeometry(12), 10, false);
    this.ball = reflection(new T.SphereGeometry(BALL_R, 20, 12), 1, true);
    this.shadow = new T.InstancedMesh(
      new T.PlaneGeometry().rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 coord;void main(){coord=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 coord;void main(){
        float alpha=1.-smoothstep(.03,1.,length(coord));
        gl_FragColor=vec4(.064,.026,.018,alpha*alpha*.54);
      }`,
      }),
      22,
    );
    this.shadow.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.shadow.frustumCulled = false;
    this.shadow.renderOrder = 2;
    scene.add(this.ball, this.pins, this.shadow);
    this.m = new T.Matrix4();
  }
  begin(offset) {
    this.pins.material.uniforms.offset.value = this.ball.material.uniforms.offset.value = offset;
    this.shadow.count = this.pins.count = this.ball.count = 0;
  }
  shade(x, y, z, width, height) {
    if (y > 0.43 || y < -0.02 || z < -19.15) return;
    this.shadow.setMatrixAt(this.shadow.count++, this.m.makeScale(width, 1, height).setPosition(x, 0.0038, z));
  }
  mirrorBall(ball, style) {
    this.ball.count = 1;
    this.ball.material.uniforms.pigment.value.set(style.color);
    this.ball.setMatrixAt(0, ball.matrix);
    this.shade(ball.position.x, ball.position.y, ball.position.z, 0.423, 0.38);
  }
  mirrorPin(matrix) {
    this.pins.setMatrixAt(this.pins.count++, matrix);
    const m = matrix.elements;
    this.shade(m[12] - m[4] * 0.122, m[13] - m[5] * 0.122, m[14] - m[6] * 0.122, 0.185, 0.19);
    if (m[5] < 0.97) this.shade(m[12] + m[4] * 0.078, m[13] + m[5] * 0.078, m[14] + m[6] * 0.078, 0.184, 0.185);
  }
  end() {
    for (const mesh of [this.shadow, this.pins, this.ball]) mesh.instanceMatrix.needsUpdate = true;
  }
}
