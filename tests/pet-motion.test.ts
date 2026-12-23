import test from "node:test";
import assert from "node:assert/strict";
import { createPetMotion, fitPet, jumpPet, movePet, posePet, resizePet, stepPet, validatePetFile, sniffPetMime } from "../src/lib/pet-motion";
import { readSettings } from "../src/app/pets/pet-storage";

test("breathing changes scale without moving grounded feet", () => {
  const pet = createPetMotion(800, 500, 180);
  const before = posePet(pet, true);
  stepPet(pet, 0.05, 200);
  const after = posePet(pet, true);
  assert.notEqual(before.scaleY, after.scaleY);
  assert.equal(before.y, after.y);
  assert.equal(posePet(pet, false).scaleY, 1);
});

test("click target is clamped and running reaches it without overshooting", () => {
  const pet = createPetMotion(800, 500, 180);
  movePet(pet, 9999, -9999);
  const target = { x: pet.targetX, y: pet.targetY };
  assert(target.x < 800 && target.y > 180);
  for (let i = 0; i < 500; i++) stepPet(pet, 0.02, 360);
  assert.equal(pet.x, target.x);
  assert.equal(pet.y, target.y);
  assert.equal(posePet(pet, true).state, "idle");
});

test("jump lifts image and lands; repeated triggers cannot extend it indefinitely", () => {
  const pet = createPetMotion(800, 500, 180);
  assert(jumpPet(pet));
  stepPet(pet, 0.05, 200);
  assert(posePet(pet, true).y < pet.y);
  assert.equal(jumpPet(pet), false);
  for (let i = 0; i < 50; i++) stepPet(pet, 0.02, 200);
  assert.equal(pet.jumpTime, -1);
  assert.equal(posePet(pet, true).y, pet.y);
});

test("large or invalid deltas cannot teleport the pet", () => {
  const pet = createPetMotion(800, 500, 180);
  movePet(pet, 750, 400);
  const x = pet.x;
  stepPet(pet, 1000, 200);
  assert(pet.x - x <= 10);
  const phase = pet.phase;
  stepPet(pet, NaN, 200);
  stepPet(pet, -1, 200);
  assert.equal(pet.phase, phase);
});

test("resize and wide/tall images remain within the scene", () => {
  for (const [w, h] of [[4000, 200], [200, 4000], [1000, 1000]]) {
    const fit = fitPet(w, h, 260, 220, 360);
    assert(fit.width <= 160 && fit.height <= 260);
    const pet = createPetMotion(1000, 600, 240);
    resizePet(pet, 220, 360, fit.width, fit.height);
    movePet(pet, -999, 999);
    for (let i = 0; i < 500; i++) stepPet(pet, 0.02, 500);
    assert(pet.x - fit.width / 2 >= 0);
    assert(pet.x + fit.width / 2 <= 220);
    assert(pet.y <= 360);
    assert(pet.y - fit.height >= 0);
  }
});

test("only bounded raster uploads and matching magic bytes are accepted", () => {
  assert.equal(validatePetFile({ size: 1024, type: "image/png" }), null);
  assert.match(validatePetFile({ size: 0, type: "image/png" })!, /空/);
  assert.match(validatePetFile({ size: 11 * 1024 * 1024, type: "image/png" })!, /10/);
  assert.match(validatePetFile({ size: 100, type: "image/svg+xml" })!, /PNG/);
  assert.equal(sniffPetMime(Uint8Array.from([137,80,78,71,13,10,26,10])), "image/png");
  assert.equal(sniffPetMime(Uint8Array.from([255,216,255,224])), "image/jpeg");
  assert.equal(sniffPetMime(new TextEncoder().encode("RIFF1234WEBP")), "image/webp");
  assert.equal(sniffPetMime(new TextEncoder().encode("<svg>")), null);
});

test("saved settings are bounded and corrupt values fall back safely", () => {
  assert.equal(readSettings(null).size, 180);
  assert.equal(readSettings({ size: NaN, speed: Infinity }).speed, 260);
  assert.equal(readSettings({ size: -1, speed: 9999 }).size, 100);
  assert.equal(readSettings({ size: -1, speed: 9999 }).speed, 500);
  assert.equal(readSettings({ keyboard: "false", follow: true }).keyboard, true);
  assert.equal(readSettings({ keyboard: false, follow: true }).follow, true);
});
