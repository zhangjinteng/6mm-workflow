import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { roomIds, rooms, walls } from "./plan";

export function buildInterior(scene: T.Scene) {
  const materials = new Map<string, T.MeshStandardMaterial>();
  const mat = (color: string) => {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({ color, roughness: 0.82 }),
      );
    return materials.get(color)!;
  };
  const cube = new T.BoxGeometry(1, 1, 1);
  function mesh(
    geometry: T.BufferGeometry,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = scene,
  ) {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    height: number,
    d: number,
    color: string,
    parent: T.Object3D = scene,
  ) {
    const m = mesh(cube, mat(color), x, y, z, parent);
    m.scale.set(w, height, d);
    return m;
  }
  function padded(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    r = 0.07,
  ) {
    return mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat(c), x, y, z);
  }
  function round(
    x: number,
    y: number,
    z: number,
    top: number,
    bottom: number,
    height: number,
    c: string,
  ) {
    return mesh(
      new T.CylinderGeometry(top, bottom, height, 24),
      mat(c),
      x,
      y,
      z,
    );
  }
  // A repeating oak texture keeps the drawing legible from both camera distances.
  const tile = document.createElement("canvas");
  tile.width = tile.height = 256;
  const ctx = tile.getContext("2d")!;
  for (let j = 0; j < 8; j++)
    for (let i = -1; i < 3; i++) {
      const x = i * 135 + (j % 3) * 45,
        y = j * 32;
      ctx.fillStyle = ["#b98555", "#c99b6b", "#d0a77a", "#c09267"][
        (i + j + 5) % 4
      ];
      ctx.fillRect(x, y, 134, 31.5);
      ctx.fillStyle = "rgba(80,46,26,.11)";
      for (let g = 0; g < 5; g++)
        ctx.fillRect(
          x + ((g * 13 + j * 7) % 32),
          y + 3 + g * 5,
          50 + ((g * 17) % 48),
          0.7,
        );
    }
  const wood = new T.CanvasTexture(tile);
  wood.colorSpace = T.SRGBColorSpace;
  wood.wrapS = wood.wrapT = T.RepeatWrapping;
  const floorMat = new T.MeshStandardMaterial({ map: wood, roughness: 0.83 });
  const ceiling = new T.Group(),
    shell = new T.Group();
  scene.add(shell, ceiling);
  for (const id of roomIds)
    for (const [l, t, r, b] of rooms[id].floor) {
      const w = r - l,
        d = b - t;
      box((l + r) / 2, -0.145, (t + b) / 2, w, 0.28, d, "#62574d");
      const geo = new T.PlaneGeometry(w, d);
      geo.rotateX(-Math.PI / 2);
      const uv = geo.getAttribute("uv"),
        pos = geo.getAttribute("position");
      for (let i = 0; i < uv.count; i++)
        uv.setXY(
          i,
          (pos.getX(i) + (l + r) / 2) / 2.8,
          (pos.getZ(i) + (t + b) / 2) / 2.8,
        );
      const floor = mesh(geo, floorMat, (l + r) / 2, 0.006, (t + b) / 2);
      floor.userData.room = id;
      box((l + r) / 2, 2.84, (t + b) / 2, w, 0.08, d, "#f2ebe0", ceiling);
    }
  for (const wall of walls) {
    const { x, z, w, d } = wall;
    if (!wall.window) {
      box(x, 1.4, z, w, 2.8, d, "#e6d9c7", shell);
      box(x, 2.81, z, w + 0.025, 0.04, d + 0.025, "#5e5b52", shell);
    } else {
      box(x, 0.4, z, w, 0.8, d, "#dfd3bf", shell);
      box(x, 2.57, z, w, 0.46, d, "#e6d9c7", shell);
      box(x, 0.85, z, w + 0.04, 0.08, d + 0.04, "#554f46", shell);
      box(
        x,
        1.58,
        z,
        w > d ? 0.055 : w,
        1.5,
        w > d ? d : 0.055,
        "#615c54",
        shell,
      );
    }
  }
  // Furniture coordinates lie in drawing space, independent of the cutaway walls.
  const sage = "#8a9e8c",
    dark = "#383e3b",
    oak = "#875e41",
    ivory = "#efe7d7";
  box(6.56, 0.022, 7.35, 2.9, 0.035, 3.2, "#c9b69a");
  for (const z of [5.85, 5.93, 8.77, 8.85])
    box(6.56, 0.043, z, 2.86, 0.008, 0.024, "#8f8271");
  padded(5.12, 0.32, 7.55, 0.86, 0.45, 2.25, sage);
  padded(4.77, 0.66, 7.55, 0.21, 0.63, 2.3, sage);
  for (const z of [6.46, 8.65]) padded(5.12, 0.54, z, 0.85, 0.36, 0.16, sage);
  for (const z of [7.01, 8.06]) {
    padded(5.22, 0.56, z, 0.63, 0.19, 0.96, "#a6b6a3");
    const pillow = padded(4.97, 0.76, z, 0.17, 0.37, 0.52, ivory);
    pillow.rotation.z = 0.18;
  }
  round(6.48, 0.4, 7.55, 0.58, 0.58, 0.09, oak);
  round(6.48, 0.21, 7.55, 0.2, 0.3, 0.36, dark);
  box(6.36, 0.465, 7.52, 0.27, 0.045, 0.2, "#434f52").rotation.y = 0.2;
  round(6.65, 0.53, 7.52, 0.075, 0.09, 0.17, "#a55f44");
  box(8.09, 0.34, 7.53, 0.44, 0.52, 2.05, oak);
  box(8.12, 1.13, 7.53, 0.06, 0.83, 1.5, dark);
  box(8.08, 1.13, 7.53, 0.02, 0.75, 1.42, "#25343a");
  round(5.08, 0.05, 8.99, 0.23, 0.27, 0.08, dark);
  round(5.08, 0.78, 8.99, 0.025, 0.025, 1.46, "#807957");
  const shade = round(5.08, 1.58, 8.99, 0.19, 0.34, 0.39, "#fff1ce");
  shade.userData.device = "lamp";
  const lamp = new T.PointLight(0xffc882, 5, 5);
  lamp.position.set(5.08, 1.39, 8.99);
  scene.add(lamp);
  // Curtain panels scale from their outer edges, spanning the living-room window.
  const curtains = [new T.Group(), new T.Group()];
  for (const [i, p] of curtains.entries()) {
    p.position.set(i ? 7.67 : 5.45, 0, 9.52);
    scene.add(p);
    p.userData.device = "curtain";
    for (let n = 0; n < 12; n++)
      box(
        ((i ? -1 : 1) * (n + 0.5)) / 12,
        1.38,
        Math.cos(n * Math.PI) * 0.032,
        0.093,
        2.56,
        0.07,
        n % 2 ? "#c0ac8e" : "#e1d5c2",
        p,
      );
  }
  box(6.56, 2.73, 9.51, 2.45, 0.05, 0.06, dark);
  const ac = box(8.26, 2.28, 6.05, 0.25, 0.32, 0.85, "#eeeae1");
  ac.userData.device = "ac";
  const led = box(8.125, 2.25, 6.3, 0.012, 0.032, 0.045, "#748176");
  // Dining nook, kitchenette, beds and bathroom fixtures are illustrative.
  round(6.62, 0.77, 4.58, 0.66, 0.66, 0.09, oak);
  round(6.62, 0.4, 4.58, 0.15, 0.35, 0.72, dark);
  for (const [x, z] of [
    [5.78, 4.58],
    [7.46, 4.58],
    [6.62, 3.79],
  ]) {
    round(x, 0.46, z, 0.23, 0.23, 0.11, "#ad8159");
    round(x, 0.24, z, 0.07, 0.12, 0.42, dark);
  }
  for (const [x, z] of [
    [2.12, 3.92],
    [2.2, 10.08],
  ]) {
    box(x, 0.23, z, 1.12, 0.42, 1.94, oak);
    padded(x, 0.49, z, 1.14, 0.19, 1.94, ivory);
    padded(x, 0.6, z + 0.32, 1.16, 0.12, 1.28, "#98a89d");
    padded(x, 0.64, z - 0.67, 0.81, 0.14, 0.39, ivory);
  }
  box(2.72, 0.47, 0.37, 2.13, 0.92, 0.58, "#718378");
  box(2.72, 0.95, 0.37, 2.2, 0.055, 0.62, ivory);
  box(2.72, 0.98, 0.37, 0.6, 0.024, 0.35, "#687475");
  box(0.47, 0.39, 7.05, 0.57, 0.72, 1.44, oak);
  box(0.47, 0.78, 7.05, 0.63, 0.055, 1.5, ivory);
  box(7.85, 0.3, 2.14, 0.68, 0.58, 0.65, ivory);
  round(7.85, 0.6, 2.14, 0.25, 0.19, 0.12, "#9ea8a0");
  for (const [x, z] of [
    [7.87, 4.06],
    [0.55, 5.91],
    [3.98, 0.39],
  ]) {
    round(x, 0.24, z, 0.2, 0.14, 0.43, "#af7255");
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      const leaf = mesh(
        new T.SphereGeometry(1, 8, 7),
        mat(i % 2 ? "#536e50" : "#799567"),
        x + Math.cos(a) * 0.12,
        0.63 + (i % 3) * 0.08,
        z + Math.sin(a) * 0.12,
      );
      leaf.scale.set(0.082, 0.28, 0.07);
      leaf.rotation.z = Math.cos(a) * 0.7;
      leaf.rotation.x = Math.sin(a) * 0.7;
    }
  }
  const network = new T.Group();
  scene.add(network);
  const points = [
    { name: "弱电箱", x: 5.35, z: 1.15 },
    { name: "客厅 AP", x: 6.24, z: 5.25 },
    { name: "电视网口", x: 7.98, z: 7.35 },
  ];
  for (const pt of points) {
    const marker = mesh(
      new T.OctahedronGeometry(0.15),
      mat("#41cbb4"),
      pt.x,
      1.18,
      pt.z,
      network,
    );
    marker.userData.point = pt.name;
  }
  const wireMaterial = new T.LineDashedMaterial({
    color: 0x167c78,
    dashSize: 0.16,
    gapSize: 0.09,
    depthTest: false,
  });
  for (const pt of points.slice(1)) {
    const geo = new T.BufferGeometry().setFromPoints([
      new T.Vector3(5.35, 1.08, 1.15),
      new T.Vector3(5.35, 1.08, pt.z),
      new T.Vector3(pt.x, 1.08, pt.z),
    ]);
    const line = new T.Line(geo, wireMaterial);
    line.computeLineDistances();
    line.renderOrder = 4;
    network.add(line);
  }
  return {
    shell,
    ceiling,
    lamp,
    shade,
    curtains,
    ac,
    led,
    network,
    wood,
    points,
  };
}
