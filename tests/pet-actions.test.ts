import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { readFile } from "node:fs/promises";
import { createPetActions, hurtPet, parsePetManifest, resolvePetAction, startPetAttack, stepPetActions } from "../src/lib/pet-actions";
import { decodePetPackage } from "../src/lib/pet-package";

const manifest = () => ({ version: 1, name: "Test hero", facing: "right", animations: Object.fromEntries(["idle", "move", "attack", "combat"].map(name => [name, { fps: 8, frames: ["frame.png"] }])) });
const png = Uint8Array.from([137,80,78,71,13,10,26,10]);
async function archive(value: unknown = manifest(), files: Record<string, Uint8Array> = { "frame.png": png }) {
  const zip = new JSZip(); zip.file("pet.json", JSON.stringify(value));
  for (const [name, data] of Object.entries(files)) zip.file(name, data);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
test("action priority, completion and combat restoration", () => {
  const state = createPetActions();
  assert.equal(resolvePetAction(state, false), "idle");
  state.combat = true;
  assert.equal(resolvePetAction(state, false), "combat");
  assert.equal(resolvePetAction(state, true), "move");
  assert(startPetAttack(state, 0.3));
  assert.equal(startPetAttack(state, 0.3), false);
  assert.equal(resolvePetAction(state, true), "attack");
  for (let i = 0; i < 8; i++) stepPetActions(state, 0.05);
  assert.equal(resolvePetAction(state, false), "combat");
  startPetAttack(state, 0.4); hurtPet(state);
  assert.equal(state.attack, 0);
  assert.equal(resolvePetAction(state, true), "hurt");
  assert.equal(startPetAttack(state, 1), false);
  for (let i = 0; i < 8; i++) stepPetActions(state, 0.05);
  assert.equal(resolvePetAction(state, true), "move");
});
test("invalid or hidden-tab deltas cannot skip action state", () => {
  const state = createPetActions(); startPetAttack(state, 1);
  stepPetActions(state, Infinity); stepPetActions(state, -1); assert.equal(state.attack, 1);
  stepPetActions(state, 1000); assert.equal(state.attack, 0.95);
});
test("manifest requires all base clips and bounded frame rate", () => {
  const value = manifest();
  assert.equal(parsePetManifest(value).animations.attack.fps, 8);
  assert.equal(parsePetManifest({ ...value, animations: { ...value.animations, hurt: undefined } }).animations.hurt, undefined);
  delete value.animations.attack; assert.throws(() => parsePetManifest(value));
  const invalid = manifest(); invalid.animations.idle.fps = 100;
  assert.throws(() => parsePetManifest(invalid));
});
test("manifest rejects remote, traversing and executable frame paths", () => {
  for (const path of ["../frame.png", "https://example.com/frame.png", "/frame.png", "a\\b.png", "a/%2e%2e/frame.png", "frame.svg"]) {
    const value = manifest(); value.animations.idle.frames = [path];
    assert.throws(() => parsePetManifest(value), path);
  }
});
test("ZIP loads declared images without extracting to disk", async () => {
  const pack = await decodePetPackage(await archive());
  assert.equal(pack.manifest.name, "Test hero"); assert.deepEqual(pack.files["frame.png"], png);
});
test("ZIP rejects malformed, missing, forged and undeclared resources", async () => {
  await assert.rejects(decodePetPackage(new Uint8Array()), /25 MB/);
  await assert.rejects(decodePetPackage(new Uint8Array([1, 2])), /ZIP/);
  await assert.rejects(decodePetPackage(await archive(manifest(), {})), /缺少图片/);
  await assert.rejects(decodePetPackage(await archive(manifest(), { "frame.png": new Uint8Array([1]) })), /内容/);
  await assert.rejects(decodePetPackage(await archive(manifest(), { "frame.png": png, "extra.png": png })), /未声明/);
  const zip = new JSZip(); zip.file("../pet.json", JSON.stringify(manifest()));
  await assert.rejects(decodePetPackage(await zip.generateAsync({ type: "uint8array" })), /路径/);
});
test("ZIP bounds decompression output before accumulating large frames", async () => {
  await assert.rejects(decodePetPackage(await archive(manifest(), { "frame.png": new Uint8Array(9 * 1024 * 1024) })), /大小限制/);
});

test("built-in download pack matches the source manifest and retains provenance", async () => {
  const root = new URL("../public/pets/afk-hero/", import.meta.url);
  const descriptor = parsePetManifest(JSON.parse(await readFile(new URL("pet.json", root), "utf8")));
  const bytes = await readFile(new URL("afk-hero.zip", root));
  const decoded = await decodePetPackage(bytes);
  assert.deepEqual(decoded.manifest, descriptor);
  assert.equal(decoded.manifest.animations.move.frames.length, 6);
  assert.equal(decoded.manifest.animations.attack.frames.length, 4);
  const zip = await JSZip.loadAsync(bytes);
  assert.match(await zip.file("LICENSE.txt")!.async("string"), /All Rights Reserved/);
  assert.match(await zip.file("NOTICE.md")!.async("string"), /jiuxiaoyijian/);
  for (const [name, frame] of Object.entries(decoded.files)) assert.deepEqual(Buffer.from(frame), await readFile(new URL(name, root)));
});
