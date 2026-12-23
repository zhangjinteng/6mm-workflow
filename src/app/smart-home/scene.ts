import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildInterior } from "./interior";
import {
  canStand,
  roomAt,
  rooms,
  initial,
  type Devices,
  type Room,
} from "./plan";

export type View = "overview" | "walk";
export function createHouse(
  host: HTMLDivElement,
  onRoom: (room: Room) => void,
  onDevice: (device: string) => void,
) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute(
    "aria-label",
    "交互户型，漫游时使用方向键或 WASD 移动，拖动环视",
  );
  host.appendChild(canvas);
  const scene = new T.Scene(),
    home = buildInterior(scene);
  const outlines = new T.Group();
  const outlineMaterial = new T.LineBasicMaterial({ color: 0xc08039 });
  for (const [id, room] of Object.entries(rooms)) {
    for (const [l, t, r, b] of room.floor) {
      const corners = [
        [l + 0.1, t + 0.1],
        [r - 0.1, t + 0.1],
        [r - 0.1, b - 0.1],
        [l + 0.1, b - 0.1],
      ];
      const geo = new T.BufferGeometry().setFromPoints(
        corners.map(([x, z]) => new T.Vector3(x, 0.045, z)),
      );
      const line = new T.LineLoop(geo, outlineMaterial);
      line.name = id;
      outlines.add(line);
    }
  }
  scene.add(outlines);
  function selectRoom(room: Room) {
    for (const outline of outlines.children)
      outline.visible = outline.name === room;
    invalidate();
  }
  const ortho = new T.OrthographicCamera(-8, 8, 8, -8, 0.05, 90);
  const eye = new T.PerspectiveCamera(66, 1, 0.035, 65);
  eye.rotation.order = "YXZ";
  const hemi = new T.HemisphereLight(0xfff6dd, 0xa6a398, 1.55);
  const sun = new T.DirectionalLight(0xffeed5, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {
    left: -10,
    right: 10,
    top: 10,
    bottom: -10,
    near: 0.2,
    far: 45,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.0004;
  sun.target.position.set(4, 0, 6);
  scene.add(hemi, sun, sun.target);
  const controls = new OrbitControls(ortho, canvas);
  controls.target.set(4.15, 0.3, 5.9);
  ortho.position.set(15.1, 14.7, 18.8);
  controls.enablePan = false;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = 1.15;
  controls.minZoom = 0.65;
  controls.maxZoom = 2.8;
  controls.update();
  let mode: View = "overview",
    currentRoom: Room = "living",
    dirty = true,
    disposed = false,
    frame = 0,
    last = 0;
  let devices: Devices = { ...initial },
    yaw = 0,
    pitch = 0;
  const keys = new Set<string>(),
    stick = new T.Vector2();
  let pointer:
    | {
        id: number;
        x: number;
        y: number;
        lastX: number;
        lastY: number;
        drag: boolean;
      }
    | undefined;
  function invalidate() {
    dirty = true;
  }
  controls.addEventListener("change", invalidate);
  function resize() {
    const w = Math.max(1, host.clientWidth),
      h = Math.max(1, host.clientHeight),
      ratio = w / h;
    renderer.setSize(w, h, false);
    const height = Math.max(13, 15.4 / ratio);
    ortho.left = (-height * ratio) / 2;
    ortho.right = -ortho.left;
    ortho.top = height / 2;
    ortho.bottom = -height / 2;
    ortho.updateProjectionMatrix();
    eye.aspect = ratio;
    eye.updateProjectionMatrix();
    invalidate();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  function setView(view: View, room: Room = "living") {
    mode = view;
    outlines.visible = view === "overview";
    selectRoom(room);
    controls.enabled = view === "overview";
    home.ceiling.visible = view === "walk";
    home.shell.scale.y = view === "walk" ? 1 : 0.26;
    scene.background =
      view === "walk" ? new T.Color(skies[devices.day].sky) : null;
    if (view === "walk") {
      const r = rooms[room];
      eye.position.set(r.spawn[0], 1.58, r.spawn[1]);
      yaw = r.yaw;
      pitch = -0.09;
      eye.rotation.set(pitch, yaw, 0, "YXZ");
      currentRoom = room;
      onRoom(room);
      canvas.focus({ preventScroll: true });
    }
    keys.clear();
    stick.set(0, 0);
    invalidate();
  }
  const skies = {
    morning: {
      position: [13, 10, 1],
      color: 0xffdfac,
      sky: 0xffefd9,
      intensity: 2.1,
      ambient: 1.4,
    },
    noon: {
      position: [4, 18, 11],
      color: 0xfffaf1,
      sky: 0xe8f3ff,
      intensity: 2.65,
      ambient: 1.65,
    },
    dusk: {
      position: [-7, 5, 13],
      color: 0xff9657,
      sky: 0xffc0a1,
      intensity: 1.7,
      ambient: 1.0,
    },
    night: {
      position: [9, 12, -1],
      color: 0xa5beff,
      sky: 0x7792ca,
      intensity: 0.26,
      ambient: 0.36,
    },
  };
  function apply(state: Devices) {
    devices = state;
    const preset = skies[state.day];
    sun.position.fromArray(preset.position);
    sun.color.setHex(preset.color);
    sun.intensity = preset.intensity;
    hemi.color.setHex(preset.sky);
    hemi.intensity = preset.ambient;
    home.lamp.intensity = (state.brightness / 100) * 11.5;
    home.lamp.color.setHex(state.warm ? 0xffbe72 : 0xdbedff);
    const shade = home.shade.material as T.MeshStandardMaterial;
    shade.emissive.copy(home.lamp.color);
    shade.emissiveIntensity = (state.brightness / 100) * 0.85;
    if (mode === "walk") scene.background = new T.Color(preset.sky);
    for (const curtain of home.curtains)
      curtain.scale.x = 1.11 - (0.89 * state.curtain) / 100;
    const led = home.led.material as T.MeshStandardMaterial;
    led.emissive.setHex(state.ac ? 0x53ddad : 0x000000);
    home.network.visible = state.wiring;
    invalidate();
  }
  const ray = new T.Raycaster();
  function pick(x: number, y: number) {
    const bounds = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((x - bounds.left) / bounds.width) * 2 - 1,
        1 - ((y - bounds.top) / bounds.height) * 2,
      ),
      mode === "overview" ? ortho : eye,
    );
    if (devices.wiring) {
      const hit = ray
        .intersectObjects(home.network.children, false)
        .find((hit) => hit.object.userData.point);
      if (hit) {
        onDevice(hit.object.userData.point);
        return;
      }
    }
    // Hidden ceiling and wiring must not intercept rays.
    const hits = ray.intersectObjects(
      scene.children.filter(
        (obj) => obj.visible && obj !== home.network && obj !== outlines,
      ),
      true,
    );
    const first = hits[0]?.object;
    for (
      let target: T.Object3D | null = first ?? null;
      target;
      target = target.parent
    ) {
      if (target.userData.device) {
        onDevice(target.userData.device);
        return;
      }
    }
    if (mode === "overview" && hits[0]) {
      const { x, z } = hits[0].point,
        id = roomAt(x, z);
      if (id) onRoom(id);
    }
  }
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.focus();
    pointer = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      drag: false,
    };
    if (mode === "walk") canvas.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (!pointer || pointer.id !== e.pointerId) return;
    pointer.drag ||=
      Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 5;
    if (mode === "walk" && pointer.drag) {
      yaw -= (e.clientX - pointer.lastX) * 0.005;
      pitch = T.MathUtils.clamp(
        pitch - (e.clientY - pointer.lastY) * 0.004,
        -1.18,
        1.18,
      );
      eye.rotation.set(pitch, yaw, 0, "YXZ");
      invalidate();
    }
    pointer.lastX = e.clientX;
    pointer.lastY = e.clientY;
  }
  function up(e: PointerEvent) {
    if (pointer?.id !== e.pointerId) return;
    if (!pointer.drag) pick(e.clientX, e.clientY);
    pointer = undefined;
  }
  function cancel() {
    pointer = undefined;
  }
  function clear() {
    keys.clear();
    stick.set(0, 0);
    cancel();
  }
  const directions = [
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "ArrowUp",
    "ArrowLeft",
    "ArrowDown",
    "ArrowRight",
  ];
  function key(e: KeyboardEvent) {
    if (
      mode !== "walk" ||
      !directions.includes(e.code) ||
      e.ctrlKey ||
      e.metaKey
    )
      return;
    e.preventDefault();
    if (e.type === "keydown") keys.add(e.code);
    else keys.delete(e.code);
  }
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", cancel);
  canvas.addEventListener("keydown", key);
  canvas.addEventListener("keyup", key);
  canvas.addEventListener("blur", clear);
  window.addEventListener("blur", clear);
  function loop(now: number) {
    frame = 0;
    if (disposed || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (mode === "walk") {
      let x =
        stick.x +
        Number(keys.has("KeyD") || keys.has("ArrowRight")) -
        Number(keys.has("KeyA") || keys.has("ArrowLeft"));
      let f =
        stick.y +
        Number(keys.has("KeyW") || keys.has("ArrowUp")) -
        Number(keys.has("KeyS") || keys.has("ArrowDown"));
      const norm = Math.max(1, Math.hypot(x, f));
      x /= norm;
      f /= norm;
      if (x || f) {
        const pos = eye.position,
          nx = pos.x + (Math.cos(yaw) * x - Math.sin(yaw) * f) * dt * 2.35;
        const nz = pos.z + (-Math.sin(yaw) * x - Math.cos(yaw) * f) * dt * 2.35;
        if (canStand(nx, pos.z)) pos.x = nx;
        if (canStand(pos.x, nz)) pos.z = nz;
        const room = roomAt(pos.x, pos.z);
        if (room && room !== currentRoom) {
          currentRoom = room;
          onRoom(room);
        }
        invalidate();
      }
      host.dataset.position =
        eye.position.x.toFixed(2) + "," + eye.position.z.toFixed(2);
    }
    if (dirty) {
      renderer.render(scene, mode === "overview" ? ortho : eye);
      dirty = false;
    }
    frame = requestAnimationFrame(loop);
  }
  function visible() {
    clear();
    cancelAnimationFrame(frame);
    if (!document.hidden) frame = requestAnimationFrame(loop);
  }
  document.addEventListener("visibilitychange", visible);
  setView("overview");
  apply(initial);
  frame = requestAnimationFrame(loop);
  return {
    setView,
    apply,
    selectRoom,
    walk: (x: number, f: number) => stick.set(x, f),
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", visible);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
      canvas.removeEventListener("keydown", key);
      canvas.removeEventListener("keyup", key);
      canvas.removeEventListener("blur", clear);
      const resources = new Set<{ dispose(): void }>();
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh || obj instanceof T.Line) {
          resources.add(obj.geometry);
          for (const mat of Array.isArray(obj.material)
            ? obj.material
            : [obj.material])
            resources.add(mat);
        }
      });
      for (const r of resources) r.dispose();
      home.wood.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
