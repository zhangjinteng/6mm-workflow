import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { makeVehicle, makeActor, type Actor } from "./showroom-parts";
import type { Mode, Racer, Vehicle } from "./catalog";

function visibleBounds(root: THREE.Object3D) {
  const box = new THREE.Box3();
  root.updateWorldMatrix(true, true);
  root.traverseVisible((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj instanceof THREE.SkinnedMesh) {
      obj.computeBoundingBox();
      box.union(obj.boundingBox!.clone().applyMatrix4(obj.matrixWorld));
      return;
    }
    const geo = obj.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    box.union(geo.boundingBox.clone().applyMatrix4(obj.matrixWorld));
  });
  return box;
}

export function startViewer(host: HTMLDivElement, onLoss: () => void) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-label", "车手和车辆的交互式三维模型");
  host.appendChild(canvas);
  const scene = new THREE.Scene();
  const studio = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const reflection = pmrem.fromScene(studio, 0.04);
  studio.dispose();
  pmrem.dispose();
  scene.environment = reflection.texture;
  scene.environmentIntensity = 0.72;
  const fill = new THREE.HemisphereLight(0xf2f6ff, 0xd8c1a9, 1.45);
  const key = new THREE.DirectionalLight(0xffead0, 2.35);
  key.position.set(4, 7, 6);
  const rim = new THREE.DirectionalLight(0xb4d9ff, 2);
  rim.position.set(-4, 4, -3);
  scene.add(fill, key, rim);

  const camera = new THREE.PerspectiveCamera(33, 1, 0.02, 100);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI * 0.51;
  const subject = new THREE.Group();
  scene.add(subject);
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 96;
  const ctx = stamp.getContext("2d")!;
  const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, "rgba(50, 43, 38, 0.42)");
  gradient.addColorStop(0.55, "rgba(50, 43, 38, 0.21)");
  gradient.addColorStop(1, "rgba(50, 43, 38, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 96, 96);
  const shadowTexture = new THREE.CanvasTexture(stamp);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
  });
  const shadowGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const carShadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
  const footShadow = carShadow.clone();
  subject.add(carShadow, footShadow);
  let vehicle: ReturnType<typeof makeVehicle> | undefined;
  let actor: Actor | undefined;
  let loading: Promise<void> | undefined;
  let actorKey = "";
  let generation = 0;
  let shownMode: Mode = "pair";
  let radius = 1;
  const studioView = new THREE.Vector3(-0.82, 0.43, 1.18).normalize();
  const homeDirection = studioView.clone();
  const right = new THREE.Vector3(
    homeDirection.z,
    0,
    -homeDirection.x,
  ).normalize();
  const up = new THREE.Vector3().crossVectors(homeDirection, right);
  let framingCorners: THREE.Vector3[] = [];
  let active = false;
  let frame = 0;

  function render() {
    if (active) renderer.render(scene, camera);
  }
  controls.addEventListener("change", render);
  function fit() {
    const halfAngle = THREE.MathUtils.degToRad(camera.fov / 2);
    const tanV = Math.tan(halfAngle);
    const tanH = tanV * camera.aspect;
    // Fit both silhouettes to the viewport in the reference three-quarter view.
    const distance = Math.max(
      radius,
      ...framingCorners.map(
        (p) =>
          p.dot(homeDirection) +
          1.22 *
            Math.max(Math.abs(p.dot(right)) / tanH, Math.abs(p.dot(up)) / tanV),
      ),
    );
    controls.target.set(0, 0, 0);
    camera.position.copy(homeDirection).multiplyScalar(distance);
    controls.minDistance = radius * 1.2;
    controls.maxDistance = distance * 2.3;
    controls.update();
    render();
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    fit();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);

  function clearActor() {
    generation++;
    actor?.dispose();
    actor = undefined;
    loading = undefined;
    actorKey = "";
  }
  let selection = 0;
  async function show(racer: Racer, kart: Vehicle, mode: Mode) {
    const token = ++selection;
    if (actorKey !== racer.id) clearActor();
    if (vehicle?.id !== kart.id) {
      actor?.driver.removeFromParent();
      vehicle?.model.userData.dispose();
      vehicle = makeVehicle(kart, { render, onError: onLoss });
      subject.add(vehicle.model);
    }
    if (mode !== "kart" && !actor) {
      if (!loading) {
        actorKey = racer.id;
        const gen = generation;
        loading = makeActor(racer, { render, onError: onLoss }).then(result => {
          if (gen === generation) actor = result;
          else result.dispose();
        });
      }
      host.setAttribute("aria-busy", "true");
      try {
        await loading;
      } catch (error) {
        if (token === selection) throw error;
        return;
      }
      if (token !== selection) return;
      loading = undefined;
    }
    host.removeAttribute("aria-busy");
    subject.position.set(0, 0, 0);
    const current = vehicle.model;
    current.visible = true;
    const driver = actor?.driver;
    driver?.removeFromParent();
    const kartBounds = visibleBounds(current);
    const kartSize = kartBounds.getSize(new THREE.Vector3());
    if (driver && mode !== "kart") {
      actor!.pose(mode === "pair");
      driver.position.set(0, 0, 0);
      driver.rotation.set(0, 0, 0);
      if (mode === "driver") {
        subject.add(driver);
        driver.rotation.y = Math.atan2(homeDirection.x, homeDirection.z);
        driver.position.y = kartBounds.min.y - visibleBounds(driver).min.y;
      } else {
        vehicle.seat.add(driver);
      }
    }
    const personBounds = driver && mode !== "kart" ? visibleBounds(driver) : null;
    kartBounds.getCenter(carShadow.position);
    carShadow.position.y = kartBounds.min.y - 0.004;
    carShadow.scale.set(kartSize.x * 1.26, 1, kartSize.z * 1.19);
    footShadow.position.set(0, carShadow.position.y, 0);
    footShadow.scale.set(0.78, 1, 0.58);
    carShadow.visible = mode !== "driver";
    footShadow.visible = mode === "driver";
    current.visible = mode !== "driver";
    const boxes = [
      ...(current.visible ? [kartBounds] : []),
      ...(personBounds ? [personBounds] : []),
    ];
    const bounds = new THREE.Box3();
    for (const box of boxes) bounds.union(box);
    subject.position.copy(bounds.getCenter(new THREE.Vector3())).negate();
    radius = bounds.getSize(new THREE.Vector3()).length() / 2;
    framingCorners = [];
    for (const box of boxes) {
      for (const x of [box.min.x, box.max.x])
        for (const y of [box.min.y, box.max.y])
          for (const z of [box.min.z, box.max.z])
            framingCorners.push(
              new THREE.Vector3(x, y, z).add(subject.position),
            );
    }
    shownMode = mode;
    host.dataset.model = racer.id;
    host.dataset.vehicle = kart.id;
    host.dataset.mode = mode;
    resize();
    schedule();
  }

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let last = 0;
  function animate(t: number) {
    if (!active || document.hidden) return;
    frame = requestAnimationFrame(animate);
    if (t - last < 55 || !vehicle) return;
    const dt = Math.min((t - last) / 1000, 0.1);
    actor?.tick(dt, t / 1000);
    vehicle.model.userData.tick(dt, t / 1000);
    last = t;
    render();
  }
  function schedule() {
    cancelAnimationFrame(frame);
    if (active && !document.hidden) {
      render();
      if (!reduced.matches && shownMode !== "kart")
        frame = requestAnimationFrame(animate);
    }
  }
  const visibility = new IntersectionObserver((entries) => {
    active = entries[0].isIntersecting;
    schedule();
  });
  visibility.observe(host);
  reduced.addEventListener("change", schedule);
  document.addEventListener("visibilitychange", schedule);
  canvas.addEventListener("webglcontextlost", onLoss);
  return {
    show,
    reset: fit,
    dispose() {
      selection++;
      active = false;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", schedule);
      canvas.removeEventListener("webglcontextlost", onLoss);
      reduced.removeEventListener("change", schedule);
      visibility.disconnect();
      observer.disconnect();
      controls.dispose();
      clearActor();
      vehicle?.model.userData.dispose();
      shadowGeometry.dispose();
      shadowMaterial.dispose();
      shadowTexture.dispose();
      reflection.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
