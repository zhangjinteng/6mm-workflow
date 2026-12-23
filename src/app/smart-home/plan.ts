// Metres, with +x to the right and +z down the supplied drawing. Positions of
// openings are traced from the image; labelled dimension chains set the scale.
export type Rect = readonly [number, number, number, number];
export const rooms = {
  living: {
    name: "客厅",
    spawn: [6.1, 5.05],
    yaw: Math.PI,
    floor: [[4.5, 3.5, 8.4, 9.7]],
  },
  entry: {
    name: "入户走廊",
    spawn: [5.08, 1.05],
    yaw: Math.PI,
    floor: [
      [4.5, 0, 5.7, 3.5],
      [3.35, 5.5, 4.5, 8.5],
    ],
  },
  north: {
    name: "图上方房间",
    spawn: [3.5, 1.5],
    yaw: 1,
    floor: [[1.5, 0, 4.5, 2.3]],
  },
  middle: {
    name: "图左中房间",
    spawn: [3.5, 4.7],
    yaw: 0.4,
    floor: [[1.5, 2.3, 4.5, 5.5]],
  },
  west: {
    name: "图左下房间",
    spawn: [2.65, 7.8],
    yaw: 0.3,
    floor: [[0, 5.5, 3.35, 8.5]],
  },
  south: {
    name: "图下方房间",
    spawn: [3.5, 9.5],
    yaw: Math.PI,
    floor: [[1.5, 8.5, 4.5, 11.8]],
  },
  small: {
    name: "图右上房间",
    spawn: [7, 2.6],
    yaw: -0.7,
    floor: [[5.7, 1.5, 8.4, 3.5]],
  },
  porch: {
    name: "图左上附属区",
    spawn: [0.85, 1.4],
    yaw: -1,
    floor: [[0.15, 0, 1.5, 2.3]],
  },
} as const;
export type Room = keyof typeof rooms;
export const roomIds = Object.keys(rooms) as Room[];
type Wall = { x: number; z: number; w: number; d: number; window: boolean };
function h(x1: number, x2: number, z: number, window = false): Wall {
  return { x: (x1 + x2) / 2, z, w: x2 - x1, d: 0.13, window };
}
function v(x: number, z1: number, z2: number, window = false): Wall {
  return { x, z: (z1 + z2) / 2, w: 0.13, d: z2 - z1, window };
}
export const walls = [
  h(0.15, 5.7, 0),
  v(0.15, 0, 2.3),
  h(0.15, 1.5, 2.3),
  v(1.5, 0, 0.84),
  v(1.5, 1.66, 2.3),
  v(4.5, 0, 0.78),
  v(4.5, 1.55, 5.5),
  v(5.7, 0, 0.2),
  v(5.7, 1.18, 1.8),
  v(5.7, 2.6, 3.5),
  h(5.7, 8.4, 1.5),
  v(8.4, 1.5, 3.5),
  h(5.7, 8.4, 3.5),
  h(1.5, 4.5, 2.3),
  v(1.5, 2.3, 3.1),
  v(1.5, 3.1, 4.7, true),
  v(1.5, 4.7, 5.5),
  h(0, 3.47, 5.5),
  h(4.37, 4.5, 5.5),
  v(0, 5.5, 8.5),
  v(3.35, 5.5, 7.42),
  v(3.35, 8.32, 8.5),
  h(0, 0.32, 8.5),
  h(0.32, 1.5, 8.5, true),
  h(1.5, 3.42, 8.5),
  h(4.29, 4.5, 8.5),
  v(1.5, 8.5, 11.8),
  v(4.5, 6.6, 11.8),
  h(1.5, 2.24, 11.8),
  h(2.24, 3.75, 11.8, true),
  h(3.75, 4.5, 11.8),
  v(8.4, 3.5, 5.62, true),
  v(8.4, 5.62, 9.7),
  h(4.5, 5.5, 9.7),
  h(5.5, 7.62, 9.7, true),
  h(7.62, 8.4, 9.7),
];
export function roomAt(x: number, z: number) {
  return roomIds.find((id) =>
    rooms[id].floor.some(
      ([l, t, r, b]) => x >= l && x <= r && z >= t && z <= b,
    ),
  );
}
export function canStand(x: number, z: number) {
  const r = 0.17;
  if (
    ![
      [r, r],
      [-r, r],
      [r, -r],
      [-r, -r],
    ].every(([dx, dz]) => roomAt(x + dx, z + dz))
  )
    return false;
  return !walls.some(
    (w) => Math.abs(x - w.x) < w.w / 2 + r && Math.abs(z - w.z) < w.d / 2 + r,
  );
}
export const daylight = {
  morning: "早晨",
  noon: "正午",
  dusk: "黄昏",
  night: "夜晚",
} as const;
export type Devices = {
  day: keyof typeof daylight;
  brightness: number;
  warm: boolean;
  curtain: number;
  ac: boolean;
  temperature: number;
  wiring: boolean;
};
export const initial: Devices = {
  day: "morning",
  brightness: 65,
  warm: true,
  curtain: 88,
  ac: false,
  temperature: 24,
  wiring: false,
};
