import { Group, Object3D } from "three";
import { seaBreeze, type Racer, type Vehicle } from "./catalog";
import { createGuestDriver } from "./gdquest";
import { createKayKitDriver } from "./kaykit";
import { createSeaBreeze } from "./sea-breeze";
import { standDriver } from "./standing-pose";
import { createKartModel } from "./upstream/KartModel";

type Hooks = { render: () => void; onError: () => void };
export interface Actor {
  driver: Object3D;
  pose: (driving: boolean) => void;
  tick: (dt: number, time: number) => void;
  dispose: () => void;
}

function source(def: Vehicle, hooks: Hooks) {
  return def.id === seaBreeze.id
    ? createSeaBreeze(hooks.render, hooks.onError)
    : createKartModel(def);
}

export function makeVehicle(def: Vehicle, hooks: Hooks) {
  const model = source(def, hooks);
  const stock = model.getObjectByName("driver")!;
  const seat = new Group();
  seat.name = "occupied-seat";
  seat.position.copy(model.userData.seat ?? stock.position);
  stock.parent!.add(seat);
  stock.removeFromParent();
  return { model, seat, id: def.id };
}

export async function makeActor(def: Racer, hooks: Hooks): Promise<Actor> {
  if ("kaykit" in def) return createKayKitDriver(def.kaykit, def.kaykitPack);
  if ("model" in def) return createGuestDriver(def.model);
  const owner = source(def, hooks);
  const figure = owner.getObjectByName("driver")!;
  const driver = new Group();
  driver.add(figure);
  const custom = def.id === seaBreeze.id;
  let unstand: (() => void) | undefined;
  function pose(driving: boolean) {
    unstand?.();
    unstand = undefined;
    figure.rotation.set(0, 0, 0);
    if (custom) {
      owner.userData.setDrivingPose(driving);
      // Convert the character's foot origin to the common hip mount.
      if (driving) figure.position.sub(owner.userData.seat);
    } else {
      figure.position.set(0, 0, 0);
      if (!driving) {
        unstand = standDriver(figure, def);
        figure.rotation.y = 0;
      }
    }
  }
  return { driver, pose, tick: owner.userData.tick, dispose() {
    unstand?.();
    driver.removeFromParent();
    owner.userData.dispose();
  }};
}
