// One source of dimensions for rendered rooms, cutaway groups, scenery,
// Canvas fallback and physical obstacles. Coordinates are in metres.
const mat = (color, roughness = 0.75) => ({ color, roughness, surface: roughness < 0.44 ? 'steel' : 'paint' });
const textured = (material, surface) => ({ ...material, surface });
const woodMap = 'wood',
  clothMap = 'cloth';
const wood = textured(mat('#b58b64', 0.72), woodMap),
  floorWood = textured(mat('#c49568', 0.52), woodMap),
  wall = mat('#dacdb9'),
  sofa = textured(mat('#43857e', 0.9), clothMap),
  cush = textured(mat('#68a59b', 0.92), clothMap),
  dark = mat('#263333'),
  white = mat('#faf8ee');
const tileMat = mat('#c7c8c1'),
  groutMat = mat('#a8aaa4'),
  plaster = mat('#f1ece3'),
  oak = textured(mat('#c29a6c', 0.62), woodMap),
  iron = mat('#424a4d'),
  doorMat = mat('#80624c'),
  stone = mat('#cac4bb'),
  glassBlue = mat('#bad5df', 0.55);
const hallFloorMat = textured(mat('#b18d69', 0.54), woodMap),
  hallWallMat = mat('#e8e3d9'),
  hallTrim = textured(mat('#856b52', 0.65), woodMap),
  hallDoorMat = textured(mat('#ac947a', 0.65), woodMap),
  hallCeilingMat = mat('#faf7f0');
const roomMetal = mat('#8e9a9b', 0.38);
const warmPlaster = mat('#e9e3d8'),
  linen = mat('#f5f0e7'),
  walnut = textured(mat('#967354', 0.62), woodMap),
  ash = textured(mat('#c8ae8d', 0.55), woodMap),
  brass = mat('#b49c65', 0.35),
  blueTile = mat('#c5d4d3'),
  blueTrim = mat('#637c7c'),
  fabric = textured(mat('#d9d8c7', 0.9), clothMap);

const pane = mat('#ffffff', 0.32);
pane.surface = 'window';
const trim = mat('#e5914d');
const ceiling = mat('#ffedc2');
ceiling.surface = 'lamp';
export function layout(level) {
  const objects = [],
    boxes = [],
    edges = [],
    cutaway = [];
  const add = (object) => {
    objects.push(object);
    return object;
  };
  let roomWidth = 6.2,
    roomHeight = level === 3 ? 5.8 : 3,
    end = 4.7;
  function cube(x, y, z, w, h, d, material, cast = true) {
    return add({
      kind: 'box',
      center: [x + w / 2, y + h / 2, z + d / 2],
      size: [w, h, d],
      rotation: [0, 0, 0],
      material,
      cast,
    });
  }
  function staticBox(x, y, z, w, h, d) {
    const b = { x, y, z, w, h, d, floor: y < 0 && h === 0.1 };
    boxes.push(b);
    return b;
  }
  function obstacle(x, y, z, w, h, d, m) {
    cube(x, y, z, w, h, d, m, y >= 0);
    return staticBox(x, y, z, w, h, d);
  }
  function potAt(x, z, y = 0) {
    return add({ kind: 'plant', center: [x, y, z] });
  }
  function shade(x, y, z, r) {
    return add({ kind: 'shade', center: [x, y, z], r });
  }
  function sideGroup(side, limit, ...meshes) {
    edges.push({ side, limit, meshes });
  }
  function windowTrim(x, y, z, w, h) {
    cube(x - 0.085, y - 0.062, z - 0.149, w + 0.17, 0.056, 0.157, oak, false);
    for (const side of [-1, 1])
      cube(
        x + w * 0.5 + side * (w * 0.5 + 0.101) - 0.04,
        y - 0.06,
        z - 0.106,
        0.08,
        h + 0.16,
        0.058,
        linen,
        false,
      );
    cube(x - 0.17, y + h + 0.057, z - 0.117, w + 0.34, 0.057, 0.103, oak, false);
    for (let i = 0; i < 4; i++)
      cube(x - 0.04, y + h - 0.04 - 0.051 * i, z - 0.089, w + 0.08, 0.032, 0.043, linen, false).rotation[0] =
        -0.28;
  }
  if (level < 3) {
    cube(-3.1, -0.1, -3, 6.2, 0.1, 7.8, floorWood, false);
    staticBox(-3.1, -0.1, -3, 6.2, 0.1, 7.8);
    const seam = mat('#a98261');
    for (let i = 0; i < 26; i++) {
      cube(-3.09 + i * 0.24, 0.001, -2.96, 0.004, 0.001, 7.65, seam, false);
      for (let j = 0; j < 5; j++) {
        const z = -2.95 + j * 1.7 + (i % 2) * 0.7;
        if (z < 4.7) cube(-3.09 + i * 0.24, 0.001, z, 0.23, 0.001, 0.003, seam, false);
      }
    }
    const backWall = cube(-3.15, 0, 4.7, 6.3, 3, 0.08, wall, false),
      leftWall = cube(-3.15, 0, -2.8, 0.07, 3, 7.55, wall, false),
      rightWall = cube(3.08, 0, -2.8, 0.07, 3, 7.55, wall, false);
    staticBox(-3.15, 0, 4.7, 6.3, 3, 0.08);
    staticBox(-3.15, 0, -2.8, 0.07, 3, 7.55);
    staticBox(3.08, 0, -2.8, 0.07, 3, 7.55);
    cube(-3.05, 0, 4.62, 6.1, 0.075, 0.08, white, false);
    const windowFrame = mat('#f4efe1');
    cube(-1.95, 1.1, 4.58, 1.92, 1.43, 0.08, windowFrame, false);
    cube(-1.87, 1.18, 4.52, 1.76, 1.27, 0.06, pane, false);

    cube(-1.02, 1.18, 4.46, 0.045, 1.27, 0.09, windowFrame, false);
    cube(-1.87, 1.79, 4.46, 1.76, 0.045, 0.09, windowFrame, false);
    obstacle(-1.72, 0.12, 3.08, 3, 0.44, 0.95, sofa);
    obstacle(-1.72, 0.5, 3.83, 3, 0.61, 0.22, sofa);
    obstacle(-1.76, 0.3, 3.08, 0.23, 0.49, 0.95, sofa);
    obstacle(1.08, 0.3, 3.08, 0.23, 0.49, 0.95, sofa);
    for (let i = 0; i < 3; i++) cube(-1.48 + i * 0.84, 0.55, 3.12, 0.81, 0.1, 0.7, cush);
    cube(-1.38, 0.66, 3.64, 0.47, 0.38, 0.17, textured(mat('#d88047'), clothMap)).rotation = [-0.13, 0.06, -0.19];
    cube(0.52, 0.66, 3.65, 0.45, 0.38, 0.17, textured(mat('#ffcd7a'), clothMap)).rotation = [-0.13, -0.06, 0.23];
    obstacle(1.65, 0.09, 3.35, 1.17, 0.53, 0.48, wood);
    obstacle(1.72, 0.62, 3.57, 1.02, 0.68, 0.09, dark);
    cube(1.76, 0.66, 3.548, 0.94, 0.6, 0.022, mat('#414e50', 0.51));
    cube(2.13, 0.61, 3.43, 0.2, 0.06, 0.2, dark);

    potAt(-2.28, 3.5, 0.012);
    const rug = mat('#6c9290');
    rug.surface = 'rug';
    cube(-1.65, 0.004, -0.25, 3.3, 0.009, 3.14, linen, false);
    cube(-1.62, 0.014, -0.22, 3.24, 0.002, 3.08, rug, false);
    // Feet, welt, contrasting cushions and sideboard doors.
    for (const x of [-1.57, 1.05, 1.75, 2.6])
      for (const z of [3.26, 3.72]) cube(x, 0.003, x < 1.2 ? z : z + 0.1, 0.066, 0.124, 0.066, walnut);
    for (let i = 0; i < 3; i++) {
      cube(-1.468 + i * 0.84, 0.607, 3.111, 0.78, 0.009, 0.012, linen);
      cube(1.693 + i * 0.362, 0.14, 3.328, 0.329, 0.427, 0.024, ash);
      cube(1.823 + i * 0.362, 0.479, 3.3, 0.074, 0.018, 0.053, brass);
    }
    windowTrim(-1.87, 1.18, 4.53, 1.76, 1.27);
    cube(1.735, 0.63, 3.561, 0.046, 0.01, 0.012, trim, false);
    sideGroup(-1, -3.05, leftWall);
    sideGroup(1, 3.05, rightWall);
    sideGroup(2, 4.65, backWall);
  } else if (level === 3) {
    staticBox(-3.1, -0.1, -3, 6.2, 0.1, 7.8);
    cube(-3.1, -0.075, -3, 6.2, 0.075, 7.7, tileMat, false);
    for (let x = -3.08; x < 3.1; x += 0.58) cube(x, 0.001, -3, 0.007, 0.001, 7.7, groutMat, false);
    for (let z = -2.99; z < 4.7; z += 0.58) cube(-3.1, 0.002, z, 6.2, 0.001, 0.007, groutMat, false);
    obstacle(-3.15, 0, 4.7, 6.3, 5.8, 0.09, plaster);
    const atriumBackMesh = objects.at(-1);
    obstacle(-3.15, 0, -3, 0.09, 5.8, 7.7, plaster);
    const atriumLeftMesh = objects.at(-1);
    obstacle(3.06, 0, -3, 0.09, 5.8, 7.7, plaster);
    const atriumRightMesh = objects.at(-1);
    cube(-1.18, 0.025, 4.59, 2.36, 2.62, 0.1, stone);
    cube(-0.98, 0.03, 4.46, 1.65, 2.4, 0.11, doorMat);
    cube(0.77, 0.12, 4.45, 0.26, 2.25, 0.1, glassBlue);
    cube(0.56, 1.04, 4.4, 0.05, 0.25, 0.065, iron);
    for (let i = 0; i < 4; i++) cube(-0.91, 0.42 + i * 0.42, 4.39, 1.51, 0.012, 0.04, oak, false);
    cube(-1.24, 3.18, 4.57, 2.48, 1.76, 0.09, oak, false);
    cube(-1.17, 3.25, 4.49, 2.34, 1.62, 0.06, pane, false);
    cube(-0.025, 3.25, 4.42, 0.05, 1.62, 0.08, oak, false);
    cube(-1.17, 4.03, 4.42, 2.34, 0.05, 0.08, oak, false);
    obstacle(-3.06, 2.55, -3, 6.12, 0.2, 1.6, oak);
    obstacle(-3.06, 2.75, -1.46, 6.12, 0.045, 0.08, oak);
    for (let i = 0; i <= 15; i++) obstacle(-3.0 + i * 0.4, 2.75, -1.47, 0.035, 0.97, 0.035, iron);
    obstacle(-3.06, 3.7, -1.5, 6.12, 0.075, 0.1, oak);
    cube(-3.04, 2.53, -1.4, 6.08, 0.12, 0.05, white, false);
    for (let i = 0; i < 15; i++) {
      const z = 2.5 - i * 0.26,
        y = ((i + 1) * 2.75) / 15;
      obstacle(2.05, y - 0.17, z, 0.91, 0.17, 0.29, oak);
      cube(2.05, y - 0.18, z + 0.28, 0.91, 0.16, 0.025, stone, false);
      if (i % 3 === 0) cube(2.08, y, z + 0.09, 0.035, 0.86, 0.035, iron);
    }
    const stairRail = cube(2.05, 1.55, 0.52, 0.065, 0.065, 4.78, oak);
    stairRail.rotation[0] = Math.atan2(2.75, 3.64);
    stairRail.center = [2.07, 2.29, 0.64];
    obstacle(-2.93, 0.02, 3.32, 1.15, 0.96, 0.78, oak);
    for (let i = 0; i < 3; i++) {
      cube(-2.88, 0.14 + i * 0.26, 3.27, 1.03, 0.22, 0.04, doorMat);
      cube(-2.46, 0.24 + i * 0.26, 3.22, 0.18, 0.025, 0.05, iron);
    }
    cube(-1.08, 0.009, 3.39, 2.12, 0.013, 0.75, mat('#777e72'), false);
    cube(-3.03, 1.0, 1.88, 0.05, 3.6, 1.6, oak, false);
    cube(-2.97, 1.08, 1.96, 0.03, 3.44, 1.44, pane, false);
    cube(-2.93, 2.75, 1.96, 0.04, 0.045, 1.44, oak, false);
    cube(-0.015, 4.8, 1.85, 0.03, 0.83, 0.03, iron);

    shade(0, 4.69, 1.86, 0.34);
    windowTrim(-1.17, 3.25, 4.49, 2.34, 1.62);
    sideGroup(-1, -3.05, atriumLeftMesh);
    sideGroup(1, 3.05, atriumRightMesh);
    sideGroup(2, 4.65, atriumBackMesh);
  } else if (level === 4) {
    roomWidth = 2.6;
    roomHeight = 3.3;
    end = 7.2;
    obstacle(-1.3, -0.1, -3, 2.6, 0.1, 10.2, hallFloorMat);
    obstacle(-1.39, 0, -3, 0.09, 3.3, 10.2, hallWallMat);
    const hallLeftMesh = objects.at(-1);
    obstacle(1.3, 0, -3, 0.09, 3.3, 10.2, hallWallMat);
    const hallRightMesh = objects.at(-1);
    obstacle(-1.3, 0, 7.2, 2.6, 3.3, 0.09, hallWallMat);
    const hallEndMesh = objects.at(-1);
    obstacle(-1.3, 3.3, -3, 2.6, 0.1, 10.2, hallCeilingMat);
    const hallCeilingMesh = objects.at(-1);
    const hallLeftDecor = [],
      hallRightDecor = [];
    function hallDeco(side, ...args) {
      const mesh = cube(...args);
      (side < 0 ? hallLeftDecor : hallRightDecor).push(mesh);
      return mesh;
    }
    for (const side of [-1, 1]) {
      const x = side < 0 ? -1.3 : 1.27;
      hallDeco(side, x, 0, -3, 0.03, 0.09, 10.2, hallTrim, false);
      for (const z of [-2.2, 0.85, 3.85, 6.1]) {
        const dx = side < 0 ? -1.29 : 1.25;
        hallDeco(side, dx, 0, z, 0.04, 2.17, 0.95, hallTrim, false);
        hallDeco(side, side < 0 ? -1.245 : 1.22, 0.025, z + 0.05, 0.025, 2.08, 0.85, hallDoorMat, false);
        hallDeco(side, side < 0 ? -1.215 : 1.19, 0.99, z + 0.74, 0.04, 0.055, 0.12, iron, false);
      }
      for (const z of [-0.7, 2.2, 5.4]) {
        hallDeco(side, side < 0 ? -1.285 : 1.24, 1.69, z, 0.045, 0.39, 0.48, hallTrim, false);
        hallDeco(side, side < 0 ? -1.235 : 1.23, 1.73, z + 0.04, 0.01, 0.31, 0.4, mat('#a9b5a7'), false);
      }
    }
    for (let x = -1.29; x < 1.3; x += 0.18) cube(x, 0.001, -3, 0.004, 0.001, 10.2, mat('#947251'), false);
    for (let z = -2.99; z < 7.2; z += 1.35) cube(-1.3, 0.002, z, 2.6, 0.001, 0.002, hallTrim, false);
    cube(-0.46, 0.005, 6.32, 0.92, 0.008, 0.66, mat('#78877a'), false);
    cube(-0.71, 0, 7.09, 1.42, 2.24, 0.07, hallTrim, false);
    cube(-0.63, 0.02, 7.0, 1.26, 2.13, 0.08, hallDoorMat, false);
    cube(0.49, 1.01, 6.96, 0.055, 0.06, 0.045, iron, false);
    const hallLights = [];
    for (let z = -1.8; z < 7.0; z += 2.2) {
      const light = cube(-0.2, 3.2, z, 0.4, 0.075, 0.42, ceiling, false);
      hallLights.push(light);
    }

    // Cut the wall before the lens reaches the projecting door handles.
    // The collision boxes above still sit at the full corridor width.
    sideGroup(-1, -1.12, hallLeftMesh, ...hallLeftDecor);
    sideGroup(1, 1.12, hallRightMesh, ...hallRightDecor);
    sideGroup(2, 7.2, hallEndMesh);
    sideGroup(0, 3.29, hallCeilingMesh, ...hallLights);
  }
  function makeRoom(id, width, z0, z1, height, style, build) {
    if (id !== level) return;
    roomWidth = width;
    roomHeight = height;
    end = z1;
    const floorMaterial = style === 'tile' ? blueTile : style === 'stone' ? stone : ash;
    obstacle(-width / 2, -0.1, z0, width, 0.1, z1 - z0, floorMaterial);
    const gridMat = style === 'wood' ? walnut : groutMat;
    for (let x = -width / 2 + 0.32; x < width / 2; x += style === 'wood' ? 0.32 : 0.6)
      cube(x, 0.001, z0, 0.003, 0.001, z1 - z0, gridMat, false);
    for (let z = z0 + 0.65; z < z1; z += style === 'wood' ? 1.3 : 0.6)
      cube(-width / 2, 0.002, z, width, 0.001, 0.003, gridMat, false);
    function side(x, side) {
      obstacle(x, 0, z0, 0.1, height, z1 - z0, warmPlaster);
      const meshes = [objects.at(-1)];
      const inner = side < 0 ? x + 0.1 : x - 0.025;
      meshes.push(cube(inner, 0, z0, 0.025, 0.1, z1 - z0, walnut, false));
      edges.push({ side, limit: side < 0 ? x + 0.11 : x - 0.01, meshes });
      return meshes;
    }
    side(-width / 2 - 0.1, -1);
    side(width / 2, 1);
    obstacle(-width / 2, 0, z1, width, height, 0.1, warmPlaster);
    const back = objects.at(-1);
    function wallWindow(x, y, z, w, h) {
      cube(x - 0.06, y - 0.06, z, w + 0.12, h + 0.12, 0.08, ash, false);
      cube(x, y, z - 0.03, w, h, 0.05, pane, false);
      cube(x + w * 0.5 - 0.025, y, z - 0.055, 0.05, h, 0.045, linen, false);
      cube(x, y + h * 0.5 - 0.02, z - 0.055, w, 0.04, 0.045, linen, false);

      windowTrim(x, y, z, w, h);
    }
    function door(x, y, z, w = 1, h = 2.15) {
      cube(x - 0.055, y, z, w + 0.11, h + 0.07, 0.08, walnut, false);
      cube(x, y + 0.025, z - 0.035, w, h, 0.06, ash, false);
      cube(x + w - 0.13, y + 0.94, z - 0.08, 0.06, 0.12, 0.065, brass, false);
    }
    function cabinet(x, y, z, w, h, d, m = ash) {
      obstacle(x, y, z, w, h, d, m);
      for (let i = 0; i < 3; i++) {
        cube(
          x + 0.035,
          y + 0.03 + (i * (h - 0.06)) / 3,
          z - 0.018,
          w - 0.07,
          (h - 0.06) / 3 - 0.018,
          0.025,
          linen,
        );
        cube(x + w * 0.5 - 0.065, y + 0.1 + (i * (h - 0.06)) / 3, z - 0.035, 0.13, 0.023, 0.04, brass);
      }
    }

    function light(x, y, z) {
      const lamp = cube(x - 0.2, y - 0.065, z - 0.2, 0.4, 0.065, 0.4, ceiling, false);
      edges.push({ side: 0, limit: y, meshes: [lamp] });
      return lamp;
    }
    build({ cutaway, door, wallWindow, potAt, cabinet, light, width });

    sideGroup(2, z1, back);
  }
  makeRoom(5, 5.6, -3.2, 4.3, 4.1, 'wood', ({ wallWindow, potAt, cabinet, light }) => {
    // Wide staircase with a real .9m landing and two side balustrades.
    for (let i = 0; i < 6; i++) {
      const z = -0.25 + i * 0.36,
        y = (i + 1) * 0.15;
      obstacle(-1.17, y - 0.15, z, 2.34, 0.15, 0.38, ash);
      cube(-1.2, y - 0.035, z - 0.025, 2.4, 0.035, 0.4, walnut);
    }
    obstacle(-1.18, 0.72, 1.89, 2.36, 0.18, 1.95, oak);
    for (const x of [-1.16, 1.12]) {
      for (let i = 0; i < 6; i++) cube(x, (i + 1) * 0.15, -0.18 + i * 0.36, 0.045, 0.85, 0.045, iron);
      const rail = cube(x, 0.8, -0.2, 0.065, 0.065, 2.35, oak);
      rail.center[1] = 1.3;
      rail.rotation[0] = -Math.atan2(0.9, 2.1);
      for (const z of [2.0, 2.7, 3.4]) cube(x, 0.9, z, 0.045, 0.85, 0.045, iron);
      cube(x, 1.73, 1.95, 0.065, 0.07, 1.9, oak);
    }
    wallWindow(-0.95, 2.4, 4.17, 1.9, 1.2);
    cabinet(1.65, 0, 2.9, 0.88, 0.78, 0.52);
    potAt(-2.13, 3.45);
    light(0, 4.0, 1.1);
  });
  makeRoom(6, 6.0, -3.3, 4.8, 3.1, 'wood', ({ wallWindow, cabinet, potAt, light, cutaway }) => {
    // The partition has an actual collision-free 1.48m doorway.
    const z = 0.32,
      opening = 1.48,
      h = 2.72;
    const parts = [];
    for (const [x, w] of [
      [-3, (6 - opening) / 2],
      [opening / 2, (6 - opening) / 2],
    ]) {
      obstacle(x, 0, z, w, 3.1, 0.13, linen);
      parts.push(objects.at(-1));
    }
    obstacle(-opening / 2, h, z, opening, 3.1 - h, 0.13, linen);
    parts.push(objects.at(-1));
    for (const mesh of parts) {
      cutaway.push({ mesh, mode: 'partition' });
    }
    cube(-opening / 2 - 0.045, 0, z - 0.04, 0.045, h + 0.06, 0.21, walnut);
    cube(opening / 2, 0, z - 0.04, 0.045, h + 0.06, 0.21, walnut);
    cube(-opening / 2 - 0.045, h, z - 0.04, opening + 0.09, 0.055, 0.21, walnut);
    // Door swung open alongside the partition, outside the projectile opening.
    obstacle(0.79, 0.035, z + 0.14, 1.12, 2.53, 0.065, ash);
    cube(1.73, 1.05, z + 0.09, 0.045, 0.11, 0.06, brass);
    cabinet(-2.7, 0, -2.3, 1.3, 0.8, 0.44);
    potAt(2.27, -1.8);
    wallWindow(-1.08, 1.25, 4.65, 2.16, 1.18);
    cabinet(-2.68, 0, 3.65, 1.15, 0.92, 0.53);
    potAt(2.32, 3.8);
    light(0, 3.02, -1.55);
    light(0, 3.02, 2.6);
  });
  makeRoom(7, 4.7, -3.0, 3.8, 2.08, 'wood', ({ wallWindow, cabinet, potAt, light, cutaway, width }) => {
    obstacle(-width / 2, 1.98, -2.35, width, 0.14, 5.6, linen);
    const ceiling = objects.at(-1);

    cutaway.push({ mesh: ceiling, mode: 'ceiling' });
    for (const z of [-1.9, -0.05, 1.75, 3.1]) {
      obstacle(-width / 2, 1.91, z, width, 0.1, 0.15, walnut);
      const beam = objects.at(-1);

      cutaway.push({ mesh: beam, mode: 'beam' });
    }
    wallWindow(-1.0, 0.8, 3.67, 2, 1.0);
    cabinet(-2.08, 0, 2.5, 0.98, 0.7, 0.55);
    potAt(1.84, 2.73);
    light(0, 1.97, -1.0);
    light(0, 1.97, 2.5);
  });
  makeRoom(8, 6.2, -3.0, 4.3, 3.1, 'tile', ({ wallWindow, cabinet, potAt, light }) => {
    // Laundry cabinets, washers and baskets.
    cabinet(-2.93, 0, 2.9, 1.25, 0.88, 0.65, blueTrim);
    cabinet(1.7, 0, 2.96, 1.2, 0.94, 0.66, linen);
    for (const x of [-2.88, -2.2]) {
      obstacle(x, 0.04, 3.63, 0.62, 0.84, 0.58, linen);

      add({ kind: 'washer', center: [x + 0.31, 0.46, 3.621] });
      cube(x + 0.06, 0.75, 3.611, 0.22, 0.065, 0.025, blueTrim, false);
    }
    for (let i = 0; i < 4; i++) cube(1.88, 0.98 + i * 0.045, 3.25, 0.56, 0.04, 0.32, i % 2 ? fabric : blueTile);
    wallWindow(-0.97, 1.57, 4.16, 1.94, 1.04);
    potAt(2.59, 0.45);
    light(0, 3.02, 1.4);
    cube(-1.45, 0.007, 0.95, 2.9, 0.012, 1.8, mat('#d6dfd9'), false);
    // Inlaid metal track provides a readable motion reference.
    for (const z of [1.58, 2.22]) cube(-1.66, 0.018, z, 3.32, 0.015, 0.035, roomMetal, false);
  });
  makeRoom(9, 7.3, -3.2, 4.8, 3.4, 'stone', ({ wallWindow, cabinet, potAt, light }) => {
    // Distinct raised platforms under the middle and far racks.
    obstacle(-0.79, 0, 1.08, 1.58, 0.22, 1.13, ash);
    obstacle(0.66, 0, 2.05, 1.58, 0.44, 1.26, walnut);
    cube(-0.78, 0.223, 1.09, 1.56, 0.006, 1.11, linen, false);
    cube(0.67, 0.443, 2.06, 1.56, 0.006, 1.24, linen, false);
    wallWindow(-2.75, 1.54, 4.66, 2.05, 1.28);
    wallWindow(0.7, 1.54, 4.66, 2.05, 1.28);
    cabinet(-3.35, 0, 3.58, 1.02, 0.84, 0.57);
    cabinet(2.24, 0, 3.58, 1.08, 0.84, 0.57);
    potAt(-2.96, 0.45);
    potAt(2.97, 1.08);
    for (let i = 0; i < 3; i++) light(-2 + i * 2, 3.33, 1.55);
  });
  makeRoom(10, 7.5, -3.4, 7.0, 6.2, 'stone', ({ wallWindow, cabinet, potAt, light, door }) => {
    // Double-height foyer, upper gallery and a long open landing zone.
    obstacle(-3.75, 2.85, -3.4, 7.5, 0.2, 1.68, oak);
    obstacle(-3.75, 3.05, -1.77, 7.5, 0.045, 0.07, walnut);
    for (let i = 0; i <= 18; i++) obstacle(-3.65 + i * 0.4, 3.05, -1.79, 0.035, 0.93, 0.035, iron);
    obstacle(-3.75, 3.98, -1.81, 7.5, 0.07, 0.105, oak);
    for (let i = 0; i < 17; i++) {
      const z = 3.4 - i * 0.29,
        y = ((i + 1) * 3.05) / 17;
      obstacle(2.72, y - 0.18, z, 0.88, 0.18, 0.31, ash);
      if (i % 3 === 0) cube(2.74, y, z + 0.06, 0.04, 0.8, 0.04, iron);
    }
    const rail = cube(2.74, 0.9, -1.24, 0.065, 0.07, 5.4, oak);
    rail.center = [2.77, 2.44, 1.1];
    rail.rotation[0] = Math.atan2(3.05, 4.64);
    door(-0.97, 0, 6.86, 1.94, 2.64);
    wallWindow(-1.63, 3.45, 6.86, 3.26, 2.0);
    cabinet(-3.45, 0, 5.55, 1.3, 0.91, 0.58);
    potAt(3.05, 5.88);
    potAt(-2.98, 1.9);
    for (const x of [-1.2, 1.2]) {
      cube(x - 0.014, 5.25, 2.6, 0.028, 0.9, 0.028, iron);

      shade(x, 5.2, 2.6, 0.28);
    }
    cube(-1.6, 0.006, 5.68, 3.2, 0.012, 0.74, mat('#a6b2ac'), false);
  });

  const left = edges.find((e) => e.side === -1),
    right = edges.find((e) => e.side === 1),
    back = edges.find((e) => e.side === 2);
  // Decorations attached to cut-away walls should leave with the wall.
  // Never cull a free-standing obstacle by camera position.
  for (const item of objects) {
    if (item.kind !== 'box') continue;
    const [x, , z] = item.center,
      [w, h, d] = item.size;
    if (h > 0.009 && d < 0.225 && z > end - 0.38 && !back.meshes.includes(item)) back.meshes.push(item);
    if (x < -roomWidth / 2 + 0.22 && w < 0.13 && h > 0.025 && !left.meshes.includes(item)) left.meshes.push(item);
    if (x > roomWidth / 2 - 0.22 && w < 0.13 && h > 0.025 && !right.meshes.includes(item)) right.meshes.push(item);
  }
  if (level !== 4) {
    // Paired framed prints with an oak rail and a floor trim.
    for (const [edge, sign] of [
      [left, -1],
      [right, 1],
    ]) {
      const x = sign * (roomWidth * 0.5 - 0.062);
      for (const z of level === 3 ? [-1.75, 0.48] : [-1.5, 0.02, 1.48]) {
        if (level === 6 && Math.abs(z) < 0.38) continue;
        edge.meshes.push(add({ kind: 'print', center: [x, Math.min(1.63, roomHeight * 0.68), z], sign }));
      }
      if (level <= 3) edge.meshes.push(cube(x - 0.023, 0.003, -2.78, 0.046, 0.115, 7.36, walnut, false));
    }
  }
  for (const e of edges) for (const m of e.meshes) m.edge = e;
  for (const c of cutaway) c.mesh.ghost = c.mode;
  return { objects, boxes, edges, roomWidth, roomHeight, end };
}

export function visible(edge, eye) {
  if (!edge) return true;
  if (edge.side === 2) return eye.z < edge.limit;
  if (edge.side === 0) return eye.y < edge.limit;
  return edge.side < 0 ? eye.x > edge.limit : eye.x < edge.limit;
}
export function opacity(mode, eye, firstPerson) {
  if (!mode) return 1;
  const ghost = mode === 'partition' ? !firstPerson && eye.z < 0.32 : eye.y > 1.91;
  return ghost ? (mode === 'ceiling' ? 0.12 : mode === 'beam' ? 0.32 : 0.22) : 1;
}
