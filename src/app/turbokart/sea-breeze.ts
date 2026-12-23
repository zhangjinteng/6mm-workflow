import * as T from "three";

type Pixel = [number, number];
const width = 880,
  height = 640;
const yaw = 0.56,
  pitch = 0.154;
// Horizontal and vertical axes of the reference three-quarter view.
const cx = Math.cos(yaw),
  sx = Math.sin(yaw);
const cp = Math.cos(pitch),
  sp = Math.sin(pitch);
export const seaBreezeView = new T.Vector3(-sx * cp, sp, cx * cp);
const pixelsPerUnit = 180;
const halfTrack = 1.3;

export function createSeaBreeze(render: () => void, onError: () => void) {
  const model = new T.Group();
  const driver = new T.Group();
  driver.name = "driver";
  model.add(driver);
  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>();
  let disposed = false;
  const atlas = new T.TextureLoader().load(
    "/turbokart/sea-breeze-detail.jpg",
    () => {
      if (!disposed) render();
    },
    undefined,
    () => {
      if (!disposed) onError();
    },
  );
  atlas.colorSpace = T.SRGBColorSpace;
  atlas.anisotropy = 4;
  const photo = new T.MeshBasicMaterial({
    map: atlas,
    side: T.DoubleSide,
    toneMapped: false,
  });
  materials.add(photo);
  function paint(color: number) {
    const mat = new T.MeshStandardMaterial({
      color,
      roughness: 0.75,
      side: T.DoubleSide,
    });
    materials.add(mat);
    return mat;
  }
  const mint = paint(0x13c9a5),
    carbon = paint(0x191d20),
    alloy = paint(0x54636a);
  const orange = paint(0xf17b32),
    skin = paint(0xf2ae8e),
    white = paint(0xe9f2fc);
  const blue = paint(0x76ace6),
    shoe = paint(0x32b8cf);
  function add(
    parent: T.Group,
    geo: T.BufferGeometry,
    mat: T.Material | T.Material[],
  ) {
    geometries.add(geo);
    const mesh = new T.Mesh(geo, mat);
    parent.add(mesh);
    return mesh;
  }
  function project(p: T.Vector3): Pixel {
    return [
      318 + pixelsPerUnit * (cx * p.x + sx * p.z),
      575 - pixelsPerUnit * (sx * sp * p.x + cp * p.y - cx * sp * p.z),
    ];
  }
  // Recover a point on a longitudinal panel from a traced pixel and its lateral station.
  function atX([u, v]: Pixel, station: number) {
    const x = station * halfTrack;
    const z = ((u - 318) / pixelsPerUnit - cx * x) / sx;
    const y = ((575 - v) / pixelsPerUnit - sx * sp * x + cx * sp * z) / cp;
    return new T.Vector3(x, y, z);
  }
  function face(points: T.Vector3[], mat: T.Material, normal: T.Vector3) {
    const vertices: number[] = [],
      uv: number[] = [];
    const axis =
      Math.abs(normal.x) > Math.abs(normal.y) &&
      Math.abs(normal.x) > Math.abs(normal.z)
        ? "x"
        : Math.abs(normal.y) > Math.abs(normal.z)
          ? "y"
          : "z";
    const flat = points.map((p) =>
      axis === "x"
        ? new T.Vector2(p.z, p.y)
        : axis === "y"
          ? new T.Vector2(p.x, p.z)
          : new T.Vector2(p.x, p.y),
    );
    for (const tri of T.ShapeUtils.triangulateShape(flat, [])) {
      for (const i of tri) {
        const p = points[i],
          [u, v] = project(p);
        vertices.push(p.x, p.y, p.z);
        uv.push(u / width, 1 - v / height);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    add(model, geo, mat);
  }
  // Each profile is closed in depth. The visible side, roof and nose sample their
  // own pixels. The far side and underside have separate painted surfaces.
  function panel(
    x: number,
    span: number,
    outline: Pixel[],
    material: T.Material,
    textured = true,
    innerOutline?: Pixel[],
  ) {
    const near = outline.map((p) => atX(p, x));
    const far = innerOutline
      ? innerOutline.map((p) => atX(p, x + span))
      : near.map((p) =>
          p
            .clone()
            .add(new T.Vector3((span * 140) / (pixelsPerUnit * cx), 0, 0)),
        );
    face(near, textured ? photo : material, new T.Vector3(-1, 0, 0));
    face(far, material, new T.Vector3(1, 0, 0));
    const profile = near.map((p) => new T.Vector2(p.z, p.y));
    const winding = Math.sign(T.ShapeUtils.area(profile));
    near.forEach((p, i) => {
      const j = (i + 1) % near.length,
        q = near[j];
      const n = new T.Vector3(0, p.z - q.z, q.y - p.y).multiplyScalar(winding);
      face(
        [p, q, far[j], far[i]],
        textured && n.dot(seaBreezeView) > 0 ? photo : material,
        n,
      );
    });
  }
  // Undertray, bucket seat, rear nacelles, rocker panels and the three independent hood sections.
  panel(
    -0.94,
    2.43,
    [
      [45, 432],
      [206, 467],
      [322, 525],
      [330, 573],
      [293, 590],
      [62, 533],
    ],
    carbon,
    false,
  );
  panel(
    -0.46,
    0.9,
    [
      [173, 327],
      [202, 324],
      [218, 379],
      [246, 409],
      [278, 415],
      [282, 434],
      [208, 440],
      [177, 390],
    ],
    carbon,
  );
  panel(
    -1.0,
    0.46,
    [
      [30, 353],
      [40, 331],
      [96, 345],
      [120, 364],
      [126, 416],
      [103, 428],
      [39, 407],
    ],
    mint,
    true,
    [
      [69, 303],
      [83, 295],
      [167, 317],
      [208, 341],
      [219, 402],
      [192, 422],
      [109, 398],
    ],
  );
  panel(
    0.32,
    0.46,
    [
      [310, 312],
      [318, 298],
      [379, 318],
      [397, 334],
      [401, 363],
      [379, 390],
      [344, 373],
    ],
    mint,
    true,
    [
      [338, 280],
      [356, 278],
      [438, 308],
      [463, 319],
      [470, 361],
      [450, 370],
      [398, 361],
    ],
  );
  panel(
    -0.51,
    1.32,
    [
      [176, 442],
      [197, 424],
      [258, 431],
      [322, 455],
      [339, 473],
      [329, 483],
      [220, 456],
    ],
    carbon,
    false,
  );
  panel(
    -1.03,
    0.29,
    [
      [90, 480],
      [108, 459],
      [194, 483],
      [217, 501],
      [202, 525],
      [202, 584],
      [183, 592],
      [93, 564],
    ],
    mint,
  );
  panel(
    0.79,
    0.25,
    [
      [345, 426],
      [362, 401],
      [456, 421],
      [474, 445],
      [459, 505],
      [351, 486],
    ],
    mint,
  );
  panel(
    -1.04,
    0.72,
    [
      [39, 413],
      [92, 420],
      [201, 441],
      [216, 429],
      [257, 427],
      [321, 456],
      [342, 476],
      [325, 504],
      [315, 565],
      [282, 562],
      [274, 522],
      [256, 503],
      [228, 492],
      [202, 498],
      [168, 478],
      [74, 450],
      [46, 440],
    ],
    mint,
  );
  panel(
    -0.32,
    0.67,
    [
      [257, 408],
      [323, 404],
      [367, 404],
      [436, 427],
      [471, 454],
      [480, 475],
      [477, 504],
      [468, 528],
      [455, 519],
      [445, 502],
      [449, 478],
      [425, 475],
      [417, 454],
      [330, 424],
    ],
    mint,
  );
  panel(
    0.36,
    0.66,
    [
      [421, 399],
      [446, 389],
      [495, 396],
      [552, 408],
      [578, 418],
      [604, 435],
      [592, 480],
      [582, 505],
      [569, 504],
      [555, 487],
      [555, 466],
      [530, 451],
      [480, 424],
    ],
    mint,
    true,
    [
      [474, 383],
      [486, 380],
      [526, 382],
      [601, 397],
      [644, 408],
      [679, 427],
      [666, 479],
      [658, 490],
      [640, 490],
      [623, 483],
      [623, 458],
      [593, 435],
      [535, 405],
    ],
  );
  function atZ([u, v]: Pixel, z: number) {
    const x = ((u - 318) / pixelsPerUnit - sx * z) / cx;
    return new T.Vector3(
      x,
      ((575 - v) / pixelsPerUnit - sx * sp * x + cx * sp * z) / cp,
      z,
    );
  }
  const bulkhead: Pixel[] = [
    [337, 376],
    [369, 370],
    [403, 363],
    [457, 360],
    [471, 369],
    [474, 378],
    [496, 382],
    [483, 394],
    [415, 404],
    [379, 417],
    [352, 428],
    [334, 422],
  ];
  const bulkheadFront = bulkhead.map((p) => atZ(p, -0.42));
  const bulkheadBack = bulkheadFront.map((p) =>
    p.clone().add(new T.Vector3(0, 0, -0.12)),
  );
  face(bulkheadFront, photo, new T.Vector3(0, 0, 1));
  face(bulkheadBack, carbon, new T.Vector3(0, 0, -1));
  bulkheadFront.forEach((p, i) => {
    const j = (i + 1) % bulkhead.length;
    const edge = bulkheadFront[j].clone().sub(p);
    face(
      [p, bulkheadFront[j], bulkheadBack[j], bulkheadBack[i]],
      carbon,
      new T.Vector3(-edge.y, edge.x, 0),
    );
  });
  // Trace the spoiler on the front plane to keep the track below it out of the UVs.
  const chin: Pixel[] = [
    [275, 568],
    [309, 570],
    [378, 562],
    [466, 547],
    [483, 544],
    [505, 534],
    [585, 518],
    [689, 494],
    [685, 510],
    [677, 529],
    [606, 551],
    [590, 565],
    [474, 596],
    [337, 621],
    [298, 625],
    [278, 621],
    [273, 613],
  ];
  const fascia = chin.map((p) => atZ(p, 2.28));
  const rear = fascia.map((p) => p.clone().add(new T.Vector3(0, 0.032, -0.21)));
  face(fascia, photo, new T.Vector3(0, 0, 1));
  face(rear, carbon, new T.Vector3(0, 0, -1));
  fascia.forEach((p, i) => {
    const j = (i + 1) % fascia.length;
    const edge = fascia[j].clone().sub(p);
    face(
      [p, fascia[j], rear[j], rear[i]],
      carbon,
      new T.Vector3(-edge.y, edge.x, 0),
    );
  });
  // Wheel wells, lower tail and lamps complete the reverse view under the two pods.
  const engine = add(model, new T.BoxGeometry(2.38, 0.36, 0.6), carbon);
  engine.position.set(0, 0.53, -0.92);
  const tail = add(model, new T.BoxGeometry(2.43, 0.21, 0.17), mint);
  tail.position.set(0, 0.38, -1.21);
  const grate = paint(0x333c40);
  for (let i = -3; i <= 3; i++) {
    const fin = add(model, new T.BoxGeometry(0.045, 0.17, 0.21), grate);
    fin.position.set(i * 0.14, 0.31, -1.23);
  }
  const taillight = paint(0xe54339);
  for (const side of [-1, 1]) {
    const lamp = add(model, new T.BoxGeometry(0.39, 0.064, 0.022), taillight);
    lamp.position.set(side * 0.91, 0.45, -1.303);
    const pipe = add(
      model,
      new T.CylinderGeometry(0.095, 0.105, 0.19, 24),
      alloy,
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(side * 0.68, 0.27, -1.22);
    const bore = add(model, new T.CircleGeometry(0.072, 24), carbon);
    bore.rotation.y = Math.PI;
    bore.position.set(side * 0.68, 0.27, -1.32);
  }
  function wheel(pixel: Pixel, radius: number, near: boolean) {
    const x = near ? -1.06 : 0.91;
    const center = atX(pixel, x);
    const tire = add(
      model,
      new T.CylinderGeometry(radius, radius, 0.15, 40),
      carbon,
    );
    tire.rotation.z = Math.PI / 2;
    tire.position.copy(center);
    tire.position.x += 0.075;
    const rimPoints = Array.from({ length: 40 }, (_, i) => {
      const a = (2 * Math.PI * i) / 40;
      return new T.Vector3(
        center.x - 0.003,
        center.y + radius * Math.cos(a),
        center.z + radius * Math.sin(a),
      );
    });
    if (near) {
      const hub = new T.Vector3(center.x - 0.003, center.y, center.z);
      const [u, v] = pixel,
        horizontal = radius * 77,
        vertical = radius * 160;
      const geometry = new T.BufferGeometry(),
        vertices: number[] = [],
        uv: number[] = [];
      for (let i = 0; i < rimPoints.length; i++) {
        for (const point of [
          hub,
          rimPoints[i],
          rimPoints[(i + 1) % rimPoints.length],
        ]) {
          vertices.push(point.x, point.y, point.z);
          uv.push(
            (u + ((point.z - center.z) * horizontal) / radius) / width,
            1 -
              (v -
                ((point.y - center.y) * vertical) / radius +
                ((point.z - center.z) * 0.16 * vertical) / radius) /
                height,
          );
        }
      }
      geometry.setAttribute(
        "position",
        new T.Float32BufferAttribute(vertices, 3),
      );
      geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      add(model, geometry, photo);
    } else {
      face(rimPoints, alloy, new T.Vector3(-1, 0, 0));
    }
    if (!near) {
      const hub = add(
        model,
        new T.CylinderGeometry(radius * 0.72, radius * 0.72, 0.016, 24),
        alloy,
      );
      hub.position.copy(tire.position);
      hub.position.x += 0.078;
      hub.rotation.z = Math.PI / 2;
      for (let i = 0; i < 5; i++) {
        const spoke = add(
          model,
          new T.BoxGeometry(0.012, 0.043, radius * 1.4),
          carbon,
        );
        spoke.rotation.x = (i * Math.PI) / 5;
        spoke.position.copy(hub.position);
        spoke.position.x += 0.012;
      }
    }
  }
  for (const [u, v, r] of [
    [56, 511, 0.3],
    [246, 556, 0.32],
  ]) {
    wheel([u, v], r, true);
    wheel(
      project(atX([u, v], -1.06).add(new T.Vector3(1.97 * halfTrack, 0, 0))),
      r,
      false,
    );
  }

  // Rounded front and rear hemispheres share the traced silhouette at their seam.
  // Keeping each limb separate preserves the open spaces around the elbows and legs.
  const personScale = 0.003;
  function sculpt(
    parent: T.Group,
    outline: Pixel[],
    center: Pixel,
    depth: number,
    back: T.Material,
    zOffset = 0,
    nose = false,
  ) {
    const positions: number[] = [],
      uvs: number[] = [],
      indices: number[] = [];
    const geo = new T.BufferGeometry(),
      n = outline.length,
      steps = 12;
    for (let k = 0; k <= 2 * steps; k++) {
      const angle = (Math.PI * k) / (2 * steps),
        r = Math.sin(angle),
        z = depth * Math.cos(angle);
      for (const [ou, ov] of outline) {
        const u = center[0] + (ou - center[0]) * r,
          v = center[1] + (ov - center[1]) * r;
        const relief =
          nose && k < steps
            ? 0.022 * Math.exp(-(((u - 772) / 11) ** 2 + ((v - 197) / 8) ** 2))
            : 0;
        const depthZ = z + zOffset + relief;
        positions.push(
          (u - 771) * personScale,
          ((535 - v) * personScale) / cp + (depthZ * sp) / cp,
          depthZ,
        );
        uvs.push(u / width, 1 - v / height);
      }
    }
    for (let k = 0; k < steps * 2; k++)
      for (let i = 0; i < n; i++) {
        const a = k * n + i,
          b = k * n + ((i + 1) % n);
        indices.push(a, a + n, b, b, a + n, b + n);
      }
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.addGroup(0, steps * n * 6, 0);
    geo.addGroup(steps * n * 6, steps * n * 6, 1);
    geo.computeVertexNormals();
    return add(parent, geo, [photo, back]);
  }
  const head = new T.Group();
  driver.add(head);
  // Hair outline follows the swept fringe, crown tuft, cheek locks and ears.
  sculpt(
    head,
    [
      [724, 12],
      [736, 20],
      [746, 24],
      [770, 24],
      [787, 29],
      [803, 39],
      [811, 44],
      [819, 59],
      [824, 65],
      [830, 65],
      [843, 72],
      [853, 86],
      [857, 104],
      [865, 119],
      [859, 115],
      [864, 137],
      [866, 151],
      [858, 160],
      [848, 161],
      [851, 177],
      [847, 190],
      [839, 201],
      [828, 205],
      [820, 214],
      [809, 222],
      [792, 231],
      [777, 236],
      [762, 235],
      [745, 230],
      [727, 222],
      [712, 211],
      [704, 208],
      [692, 207],
      [683, 201],
      [678, 187],
      [682, 176],
      [672, 174],
      [677, 156],
      [665, 150],
      [657, 142],
      [663, 129],
      [667, 112],
      [667, 102],
      [672, 101],
      [680, 82],
      [665, 75],
      [686, 60],
      [703, 49],
      [726, 43],
      [722, 31],
    ],
    [766, 125],
    0.214,
    orange,
    0,
    true,
  );
  sculpt(
    head,
    [
      [813, 17],
      [828, 21],
      [835, 29],
      [838, 39],
      [836, 48],
      [831, 58],
      [825, 63],
      [821, 61],
      [824, 51],
      [824, 36],
      [820, 25],
    ],
    [830, 39],
    0.038,
    orange,
    -0.012,
  );
  // Overlapping locks follow the rear of the skull when the viewer orbits.
  const hairColors = [paint(0xe47536), paint(0xf28b41), paint(0xfa994c)];
  for (let i = -3; i <= 3; i++) {
    const angle = i * 0.39;
    const points: number[] = [],
      indices: number[] = [];
    for (let row = 0; row <= 14; row++) {
      const t = row / 14,
        phi = 0.54 + t * (1.78 + 0.08 * Math.cos(i));
      const spread =
        0.25 *
        (0.28 + 0.72 * Math.sin(Math.PI * t) ** 0.65) *
        (1 - 0.93 * t ** 5);
      for (let col = 0; col <= 6; col++) {
        const across = col / 3 - 1;
        const a = angle + 0.27 * (1 - t) + across * spread;
        const bulge = 0.018 * (1 - across * across) * Math.sin(Math.PI * t);
        const z = -(0.214 + bulge) * Math.sin(phi) * Math.cos(a);
        const x = -0.017 + (0.285 + bulge) * Math.sin(phi) * Math.sin(a);
        const y = 1.24 + 0.297 * Math.cos(phi) + (z * sp) / cp;
        points.push(x, y, z);
        if (row < 14 && col < 6) {
          const k = row * 7 + col;
          indices.push(k, k + 7, k + 1, k + 1, k + 7, k + 8);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    add(head, geo, hairColors[(i + 3) % hairColors.length]);
  }
  sculpt(
    driver,
    [
      [753, 227],
      [783, 227],
      [781, 245],
      [792, 251],
      [783, 270],
      [769, 277],
      [748, 252],
      [754, 244],
    ],
    [768, 250],
    0.057,
    skin,
    0.002,
  );
  const leftArm = sculpt(
    driver,
    [
      [702, 294],
      [731, 307],
      [724, 329],
      [711, 363],
      [700, 395],
      [698, 403],
      [705, 406],
      [706, 414],
      [699, 420],
      [694, 419],
      [688, 424],
      [681, 420],
      [677, 414],
      [679, 397],
      [685, 368],
      [692, 337],
    ],
    [704, 348],
    0.042,
    skin,
  );
  const rightArm = sculpt(
    driver,
    [
      [809, 307],
      [832, 296],
      [841, 326],
      [852, 362],
      [862, 390],
      [864, 401],
      [860, 411],
      [853, 413],
      [850, 410],
      [844, 412],
      [837, 407],
      [839, 403],
      [845, 402],
      [841, 393],
      [829, 362],
      [817, 335],
    ],
    [835, 355],
    0.042,
    skin,
  );
  const hips = new T.Group();
  const knees = new T.Group();
  driver.add(hips);
  hips.add(knees);
  for (const dx of [0, 56]) {
    const section = (
      outline: Pixel[],
      c: Pixel,
      d: number,
      m: T.Material,
      z = 0,
    ) =>
      sculpt(
        knees,
        outline.map(([x, y]) => [x + dx, y]),
        [c[0] + dx, c[1]],
        d,
        m,
        z,
      );
    section(
      [
        [728, 444],
        [764, 443],
        [760, 465],
        [750, 478],
        [738, 486],
        [729, 471],
      ],
      [745, 461],
      0.047,
      skin,
    );
    section(
      [
        [719, 462],
        [727, 467],
        [741, 480],
        [751, 476],
        [766, 459],
        [765, 473],
        [758, 493],
        [754, 503],
        [762, 519],
        [767, 523],
        [768, 530],
        [758, 532],
        [726, 533],
        [720, 529],
        [728, 517],
        [734, 510],
        [735, 502],
        [727, 490],
      ],
      [743, 496],
      0.069,
      shoe,
      0.015,
    );
  }
  sculpt(
    hips,
    [
      [729, 362],
      [810, 363],
      [820, 375],
      [824, 398],
      [826, 444],
      [819, 451],
      [779, 449],
      [776, 402],
      [769, 402],
      [768, 449],
      [719, 452],
      [720, 423],
      [722, 391],
    ],
    [773, 387],
    0.096,
    blue,
  );
  sculpt(
    driver,
    [
      [749, 248],
      [758, 252],
      [773, 270],
      [783, 251],
      [791, 249],
      [808, 255],
      [814, 258],
      [824, 274],
      [832, 288],
      [833, 299],
      [814, 309],
      [807, 311],
      [803, 295],
      [809, 327],
      [820, 362],
      [818, 367],
      [801, 369],
      [728, 368],
      [726, 363],
      [735, 327],
      [738, 301],
      [734, 311],
      [704, 301],
      [702, 294],
      [707, 277],
      [719, 258],
      [733, 253],
    ],
    [768, 298],
    0.103,
    white,
    0.016,
  );
  // Keep the portrait's texture coordinates, but bend the limbs into a driving
  // pose. Local character coordinates originate at the feet, not at the seat.
  const hipHeight = 0.49;
  const kneeHeight = 0.245;
  for (const child of knees.children) child.position.y -= kneeHeight;
  knees.position.y = kneeHeight;
  for (const child of hips.children) child.position.y -= hipHeight;
  hips.position.y = hipHeight;

  function armPose(
    mesh: T.Mesh,
    shoulder: T.Vector3,
    wrist: T.Vector3,
    side: number,
  ) {
    const position = mesh.geometry.getAttribute("position") as T.BufferAttribute;
    const standing = new Float32Array(position.array);
    const seated = new Float32Array(standing.length);
    const hand = new T.Vector3(side * 0.18, 0.62, 0.32);
    const elbow = new T.Vector3(side * 0.27, 0.43, 0.16);
    const restDirection = wrist.clone().sub(shoulder).normalize();
    const rotation = new T.Quaternion();
    const point = new T.Vector3();
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      const t = T.MathUtils.clamp(
        (shoulder.y - point.y) / (shoulder.y - wrist.y),
        0,
        1,
      );
      const center = shoulder.clone().lerp(wrist, t);
      const bent = shoulder.clone()
        .multiplyScalar((1 - t) ** 2)
        .addScaledVector(elbow, 2 * t * (1 - t))
        .addScaledVector(hand, t * t);
      const direction = elbow.clone()
        .sub(shoulder)
        .multiplyScalar(1 - t)
        .addScaledVector(hand.clone().sub(elbow), t)
        .normalize();
      rotation.setFromUnitVectors(restDirection, direction);
      point.sub(center).applyQuaternion(rotation).add(bent).toArray(seated, i * 3);
    }
    return (driving: boolean) => {
      position.copyArray(driving ? seated : standing);
      position.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();
    };
  }
  const poseLeftArm = armPose(
    leftArm,
    new T.Vector3(-0.165, 0.713, 0),
    new T.Vector3(-0.234, 0.365, 0),
    -1,
  );
  const poseRightArm = armPose(
    rightArm,
    new T.Vector3(0.147, 0.713, 0),
    new T.Vector3(0.249, 0.389, 0),
    1,
  );
  const seatedScale = 1.65;
  const seatedPosition = new T.Vector3(-0.18, 1.02 - hipHeight * seatedScale, 0.25);
  model.userData.seat = seatedPosition.clone().add(new T.Vector3(0, hipHeight * seatedScale, 0));
  const steeringWheel = new T.Group();
  steeringWheel.name = "steerWheel";
  steeringWheel.position.set(0, 0.62, 0.32)
    .multiplyScalar(seatedScale).add(seatedPosition);
  steeringWheel.rotation.x = -0.55;
  model.add(steeringWheel);
  add(
    steeringWheel,
    new T.TorusGeometry(0.18 * seatedScale, 0.023, 10, 40),
    carbon,
  );
  const hub = add(
    steeringWheel,
    new T.CylinderGeometry(0.065, 0.065, 0.065, 20),
    alloy,
  );
  hub.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const angle = Math.PI / 2 + i * Math.PI * 2 / 3;
    const spoke = add(
      steeringWheel,
      new T.CylinderGeometry(0.014, 0.014, 0.25, 8),
      alloy,
    );
    spoke.position.set(Math.cos(angle) * 0.15, Math.sin(angle) * 0.15, 0);
    spoke.rotation.z = angle - Math.PI / 2;
  }
  model.userData.setDrivingPose = (driving: boolean) => {
    driver.position.copy(driving ? seatedPosition : new T.Vector3());
    driver.scale.setScalar(driving ? seatedScale : 1);
    hips.rotation.x = driving ? -1.3 : 0;
    knees.rotation.x = driving ? 1.3 : 0;
    poseLeftArm(driving);
    poseRightArm(driving);
    steeringWheel.visible = driving;
  };
  model.userData.tick = (_dt: number, time: number) => {
    head.rotation.y = Math.sin(time * 0.72) * 0.015;
  };
  model.userData.dispose = () => {
    disposed = true;
    model.removeFromParent();
    atlas.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  };
  return model;
}
