import {
  AmbientLight, AnimationMixer, DirectionalLight, LoopOnce, LoopRepeat, Mesh,
  OrthographicCamera, Scene, SkinnedMesh, Texture, WebGLRenderer, type AnimationAction,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { PetAction } from "@/lib/pet-actions";

const names = ["Stand", "RunStart", "Run", "RunStop", "Jumpsquat", "AirIdle", "N-BatSwing", "B-BlockStand", "H-HitstunStand"] as const;
type Clip = typeof names[number];
export type ModelFrame = {
  x: number; y: number; height: number; direction: number; dt: number;
  action: PetAction; jumpTime: number; breathing: boolean;
};

export async function loadBaston(signal: AbortSignal) {
  const response = await fetch("/pets/baston/baston.glb", { signal });
  if (!response.ok) throw new Error("Baston 模型加载失败");
  const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), "");
  const actor = gltf.scene;
  const scene = new Scene();
  scene.add(actor, new AmbientLight(0xffffff, 1.6));
  const light = new DirectionalLight(0xfff6e4, 2);
  light.position.set(2, 4, 5); scene.add(light);
  const camera = new OrthographicCamera(-1.8, 1.8, 2.55, -0.12, 0.1, 20);
  camera.position.z = 6;
  const mixer = new AnimationMixer(actor);
  const actions = new Map<Clip, AnimationAction>();
  let renderer: WebGLRenderer | undefined;

  function dispose() {
    mixer.stopAllAction(); mixer.uncacheRoot(actor);
    const resources = new Set<{ dispose(): void }>();
    const bitmaps = new Set<ImageBitmap>();
    actor.traverse(obj => {
      if (!(obj instanceof Mesh)) return;
      resources.add(obj.geometry);
      if (obj instanceof SkinnedMesh) resources.add(obj.skeleton);
      for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) {
        resources.add(material);
        for (const v of Object.values(material)) if (v instanceof Texture) {
          resources.add(v);
          if (typeof ImageBitmap !== "undefined" && v.image instanceof ImageBitmap) bitmaps.add(v.image);
        }
      }
    });
    for (const resource of resources) resource.dispose();
    for (const bitmap of bitmaps) bitmap.close();
    renderer?.dispose(); renderer?.forceContextLoss(); renderer?.domElement.remove();
  }

  try {
    signal.throwIfAborted();
    for (const name of names) {
      const clip = gltf.animations.find(a => a.name === name);
      if (!clip) throw new Error("Baston 模型缺少动画 " + name);
      const action = mixer.clipAction(clip);
      const loop = name === "Run" || name === "Stand" || name === "AirIdle";
      action.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
      action.clampWhenFinished = !loop;
      actions.set(name, action);
    }
    actor.traverse(obj => { if (obj instanceof SkinnedMesh) obj.frustumCulled = false; });
    const view = renderer = new WebGLRenderer({ alpha: true, antialias: true });
    view.setClearColor(0, 0);
    view.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const canvas = view.domElement;
    canvas.className = "pet-model-canvas";
    canvas.setAttribute("aria-hidden", "true");
    let current: Clip = "Stand", landing = false, lastHeight = -1, lastDirection = 0;
    let width = 0, height = 0;
    actions.get(current)!.play();
    function update(frame: ModelFrame) {
      const active = actions.get(current)!;
      const finished = active.time >= active.getClip().duration - 0.00001;
      let next: Clip;
      if (frame.action === "hurt") next = "H-HitstunStand";
      else if (frame.action === "attack") next = "N-BatSwing";
      else if (frame.jumpTime >= 0) {
        landing = true;
        next = frame.jumpTime < 0.09 ? "Jumpsquat" : "AirIdle";
      } else if (landing) {
        if (current === "Jumpsquat" && finished) landing = false;
        next = "Jumpsquat";
      } else if (frame.action === "move") {
        next = current === "Run" || (current === "RunStart" && finished) ? "Run" : "RunStart";
      } else if (current === "Run" || current === "RunStart" || (current === "RunStop" && !finished)) next = "RunStop";
      else next = frame.action === "combat" ? "B-BlockStand" : "Stand";
      if (next !== current) {
        active.stop(); actions.get(next)!.reset().play(); current = next;
      }
      const heightChanged = lastHeight !== frame.height;
      const rotated = lastDirection !== frame.direction;
      if (heightChanged) {
        const pixelsPerUnit = frame.height / 1.85;
        width = Math.round(3.6 * pixelsPerUnit); height = Math.round(2.67 * pixelsPerUnit);
        view.setSize(width, height);
        lastHeight = frame.height;
      }
      canvas.style.transform = `translate(${frame.x - width / 2}px,${frame.y - height * 2.55 / 2.67}px)`;
      actor.rotation.y = frame.direction < 0 ? Math.PI : 0;
      lastDirection = frame.direction;
      const animation = actions.get(current)!;
      const playing = animation.isRunning() && (current !== "Stand" || frame.breathing);
      if ((frame.dt > 0 && playing) || heightChanged || rotated || active !== animation) {
        mixer.update(playing ? frame.dt : 0);
        view.render(scene, camera);
      }
      return current;
    }
    return { canvas, update, dispose, attackDuration: actions.get("N-BatSwing")!.getClip().duration,
      hurtDuration: Math.max(0.25, actions.get("H-HitstunStand")!.getClip().duration) };
  } catch (error) { dispose(); throw error; }
}

export type BastonModel = Awaited<ReturnType<typeof loadBaston>>;
