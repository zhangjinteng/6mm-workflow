import { AnimationMixer, Box3, Group, Material, Mesh, SkinnedMesh, Texture, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { KayKitCharacter, KayKitPack } from "./catalog";
import type { Actor } from "./showroom-parts";

export async function createKayKitDriver(id: KayKitCharacter, pack: KayKitPack): Promise<Actor> {
  const folder = pack === "skeletons" ? "kaykit-skeletons" : "kaykit";
  const { scene, animations } = await new GLTFLoader().loadAsync(`/turbokart/${folder}/${id}.glb`);
  const mixer = new AnimationMixer(scene);
  const action = (name: string) => {
    const clip = animations.find((a) => a.name === name);
    if (!clip) throw new Error(`KayKit ${id}: missing ${name}`);
    return mixer.clipAction(clip);
  };
  const idle = action("Idle");
  const seated = action("Sit_Chair_Idle");
  const hips = scene.getObjectByName("hips");
  if (!hips) throw new Error(`KayKit ${id}: missing hips`);
  idle.play();
  mixer.update(0);
  const driver = new Group();
  const mount = new Group();
  mount.add(scene);
  driver.add(mount);
  const box = new Box3().setFromObject(scene, true);
  mount.scale.setScalar(1.52 / (box.max.y - box.min.y));
  const anchor = new Vector3();
  const resources = new Set<{ dispose(): void }>();
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    resources.add(o.geometry);
    if (o instanceof SkinnedMesh) resources.add(o.skeleton);
    const materials: Material[] = Array.isArray(o.material) ? o.material : [o.material];
    for (const mat of materials) {
      resources.add(mat);
      for (const v of Object.values(mat)) if (v instanceof Texture) resources.add(v);
    }
  });
  return {
    driver,
    pose(driving) {
      mixer.stopAllAction();
      (driving ? seated : idle).reset().play();
      mixer.update(0);
      mount.position.set(0, 0, 0);
      if (driving) {
        // The chair clip moves the pelvis backwards; align it with the actual kart seat.
        driver.worldToLocal(hips.getWorldPosition(anchor));
        mount.position.copy(anchor).negate();
      } else {
        mount.position.y = -box.min.y * mount.scale.y;
      }
    },
    tick(dt) { mixer.update(dt); },
    dispose() {
      driver.removeFromParent();
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      for (const item of resources) {
        if (item instanceof Texture && typeof ImageBitmap !== "undefined" && item.image instanceof ImageBitmap)
          item.image.close();
        item.dispose();
      }
    },
  };
}
