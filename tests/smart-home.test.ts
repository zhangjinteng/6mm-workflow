import assert from "node:assert/strict";
import test from "node:test";
import { canStand, roomAt, rooms, roomIds } from "../src/app/smart-home/plan";
test("1702 reference dimensions, openings and concave limits", () => {
  for (const id of roomIds) {
    const [x, z] = rooms[id].spawn;
    assert.equal(roomAt(x, z), id);
    assert.ok(canStand(x, z), id);
  }
  assert.ok(canStand(4.5, 6.03), "living room doorway");
  assert.ok(!canStand(4.5, 7), "wall below the doorway");
  assert.ok(canStand(3.94, 5.5), "middle room doorway");
  assert.ok(!canStand(6.8, 9.7), "windows block walking");
  assert.ok(!canStand(6, 10.5), "outdoor recess");
  assert.ok(!canStand(1.48, 10.2), "outer wall");
});
