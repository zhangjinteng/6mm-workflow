import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { GuestModel } from "./catalog";

// Names are the joints exported by each artist. GLTFLoader sanitizes dots in joint names.
const limbs = {
  sophia: [
    "DEF-thigh",
    "DEF-shin",
    "DEF-foot",
    "DEF-upper_arm",
    "DEF-forearm",
    "DEF-hand",
  ],
  gobot: ["UpperLeg", "LowerLeg", "Foot", "UpperArm", "LowerArm", "Finger_1_1"],
  gdbot: ["upperleg", "lowerleg", "foot", "upperarm", "lowerarm", "hand"],
} as const;

// These eye textures are assigned by Godot scene overrides, outside the GLBs.
const eyes: Partial<Record<GuestModel, string>> = {
  sophia: "eyes_diffuse_map.png",
  gobot: "open_eye.png",
  gdbot: "open.png",
  bee_bot: "eye_mask.png",
  beetle_bot: "eye_mask.png",
};
function configureMaterials(scene: T.Group, id: GuestModel, eye: T.Texture) {
  eye.flipY = false;
  eye.colorSpace = T.SRGBColorSpace;
  if (id === "sophia") eye.repeat.y = 0.5;
  if (id === "gobot") eye.offset.x = 0.1;
  scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    const mat = obj.material;
    if (!(mat instanceof T.MeshStandardMaterial)) return;
    if (
      (id === "sophia" && mat.name.startsWith("eye_mat")) ||
      (id === "gobot" && !mat.name)
    ) {
      mat.map = eye;
      mat.metalness = 0;
      mat.roughness = 0.6;
    } else if (mat.name === "Glass") {
      mat.transparent = true;
      mat.opacity = 0.44;
      mat.depthWrite = false;
    } else if (mat.name === "FaceMat") {
      mat.color.setHex(0x06090d);
      mat.emissive.setHex(
        id === "bee_bot" ? 0xff9500 : id === "beetle_bot" ? 0x9edd00 : 0x1ba9ff,
      );
      mat.emissiveMap = eye;
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          "totalEmissiveRadiance *= (0.06 + 0.94 * (1.0 - texture2D(emissiveMap, vEmissiveMapUv).r));",
        );
      };
    }
  });
}
export async function createGuestDriver(id: GuestModel) {
  const { scene, animations } = await new GLTFLoader().loadAsync(
    "/turbokart/gdquest/" + id + ".glb",
  );
  const resources = new Set<
    T.BufferGeometry | T.Skeleton | T.Material | T.Texture
  >();
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    resources.add(o.geometry);
    if (o instanceof T.SkinnedMesh) resources.add(o.skeleton);
    for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
      resources.add(mat);
      for (const value of Object.values(mat))
        if (value instanceof T.Texture) resources.add(value);
    }
  });
  function releaseResources() {
    for (const r of resources) {
      if (
        r instanceof T.Texture &&
        typeof ImageBitmap !== "undefined" &&
        r.image instanceof ImageBitmap
      )
        r.image.close();
      r.dispose();
    }
  }
  const eyeFile = eyes[id];
  if (eyeFile) {
    try {
      const eye = await new T.TextureLoader().loadAsync(
        "/turbokart/gdquest/" + eyeFile,
      );
      resources.add(eye);
      configureMaterials(scene, id, eye);
    } catch (error) {
      releaseResources();
      throw error;
    }
  }
  const driver = new T.Group();
  driver.name = "driver";
  const figure = new T.Group();
  driver.add(figure);
  figure.add(scene);

  const mixer = new T.AnimationMixer(scene);
  const idle = animations.find((c) => c.name.toLowerCase() === "idle");
  if (idle) mixer.clipAction(idle).play();
  mixer.update(0);
  const human = id === "sophia" || id === "gobot" || id === "gdbot";
  const bounds = new T.Box3().setFromObject(scene, true);
  const size = bounds.getSize(new T.Vector3());
  const scale = human
    ? 1.52 / size.y
    : Math.min(1.18 / size.x, 1.02 / size.z, 0.97 / size.y);
  figure.scale.setScalar(scale);
  const joints = new Map<string, T.Bone>();
  scene.traverse((o) => {
    if (o instanceof T.Bone) joints.set(o.name, o);
  });
  const idleRotations = Array.from(joints.values(), (bone) => ({
    bone,
    rotation: bone.quaternion.clone(),
  }));
  function joint(name: string, side: string) {
    return joints.get(T.PropertyBinding.sanitizeNodeName(name + "." + side));
  }
  // Work in world space so the distinct local bone axes use the same seated pose.
  function aim(
    from: T.Bone | undefined,
    to: T.Bone | undefined,
    dir: T.Vector3,
  ) {
    if (!from || !to) return;
    const old = to
      .getWorldPosition(new T.Vector3())
      .sub(from.getWorldPosition(new T.Vector3()))
      .normalize();
    const parentQ = from.parent!.getWorldQuaternion(new T.Quaternion());
    const rotation = new T.Quaternion().setFromUnitVectors(
      old,
      dir.normalize(),
    );
    from.quaternion.premultiply(
      parentQ.clone().invert().multiply(rotation).multiply(parentQ),
    );
    from.updateWorldMatrix(false, true);
  }
  let seated = false;
  function pose(driving: boolean) {
    // Evaluate the exported idle in a detached local coordinate system before mounting.
    figure.removeFromParent();
    figure.position.set(0, 0, 0);
    for (const { bone, rotation } of idleRotations)
      bone.quaternion.copy(rotation);
    mixer.setTime(0);
    figure.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(figure, true);
    const anchor = box.getCenter(new T.Vector3());
    anchor.y = box.min.y;
    if (driving && human) {
      const [thigh, shin, foot, arm, elbow, hand] = limbs[id];
      const hips = joint(thigh, "L");
      if (hips) anchor.y = hips.getWorldPosition(new T.Vector3()).y;
      for (const side of ["L", "R"]) {
        const upper = joint(arm, side);
        const sign = Math.sign(upper?.getWorldPosition(new T.Vector3()).x ?? 1);
        aim(
          joint(thigh, side),
          joint(shin, side),
          new T.Vector3(sign * 0.1, -0.18, 1),
        );
        aim(
          joint(shin, side),
          joint(foot, side),
          new T.Vector3(0, -0.82, 0.55),
        );
        aim(upper, joint(elbow, side), new T.Vector3(sign * 0.18, -0.7, 0.55));
        aim(
          joint(elbow, side),
          joint(hand, side),
          new T.Vector3(-sign * 0.2, 0.14, 0.98),
        );
      }
    }
    figure.position.copy(anchor).negate();
    driver.add(figure);
    seated = driving;
  }
  const tick = (dt: number) => {
    if (!human || !seated) mixer.update(dt);
  };
  const dispose = () => {
    driver.removeFromParent();
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
    releaseResources();
  };
  return { driver, pose, tick, dispose };
}
