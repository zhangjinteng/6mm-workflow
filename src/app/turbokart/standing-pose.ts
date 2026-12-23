import * as THREE from "three";
import type { Racer } from "./catalog";

// The source model ends at the hips, with its hands posed on a steering wheel.
export function standDriver(
  driver: THREE.Object3D,
  racer: Extract<Racer, { suitColor: number }>,
) {
  const rotation = driver.quaternion.clone();
  const arms: { arm: THREE.Object3D; rotation: THREE.Quaternion }[] = [];
  const legs = new THREE.Group();
  const penguin = racer.species === "penguin";
  const robot = racer.species === "robot";
  const dino = racer.species === "dino";
  const stride = robot ? 0.12 : 0.1;
  const legLength = penguin ? 0.12 : 0.22;
  const fabric = new THREE.MeshStandardMaterial({
    color: penguin || dino ? racer.colors.skin : racer.suitColor,
    roughness: 0.72,
    metalness: robot ? 0.55 : 0.02,
  });
  const boot = new THREE.MeshStandardMaterial({
    color: penguin
      ? racer.colors.accent
      : dino
        ? racer.colors.skin
        : robot
          ? 0x566572
          : 0x363841,
    roughness: 0.55,
    metalness: robot ? 0.6 : 0.05,
  });
  const limb = new THREE.CapsuleGeometry(
    robot ? 0.073 : 0.083,
    legLength,
    5,
    14,
  );
  const foot = new THREE.SphereGeometry(1, 18, 12);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(limb, fabric);
    leg.position.set(side * stride, -legLength / 2, 0);
    legs.add(leg);
    const shoe = new THREE.Mesh(foot, boot);
    shoe.scale.set(0.093, penguin ? 0.045 : 0.072, 0.14);
    shoe.position.set(side * stride, -legLength - 0.045, 0.04);
    shoe.rotation.y = side * 0.1;
    legs.add(shoe);
    const arm = driver.getObjectByName(side === 1 ? "armL" : "armR");
    if (arm) {
      arms.push({ arm, rotation: arm.quaternion.clone() });
      arm.rotation.set(1.12, 0, side * 0.18, "ZXY");
    }
  }
  driver.add(legs);
  driver.rotation.y = -0.45;
  return () => {
    driver.quaternion.copy(rotation);
    for (const { arm, rotation } of arms) arm.quaternion.copy(rotation);
    legs.removeFromParent();
    limb.dispose();
    foot.dispose();
    fabric.dispose();
    boot.dispose();
  };
}
