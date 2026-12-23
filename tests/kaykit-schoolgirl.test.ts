import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { AnimationMixer, SkinnedMesh, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const folder = new URL("../public/kaykit/characters/", import.meta.url);
async function readGlb(file: string) {
  const raw = await readFile(new URL(file, folder));
  const end = 20 + raw.readUInt32LE(12);
  const json = JSON.parse(raw.toString("utf8", 20, end));
  function accessor(index: number) {
    const { bufferView, ...metadata } = json.accessors[index];
    const view = json.bufferViews[bufferView];
    const offset = end + 8 + (view.byteOffset ?? 0);
    return { metadata, stride: view.byteStride, data: raw.subarray(offset, offset + view.byteLength) };
  }
  return { raw, json, accessor };
}

test("schoolgirl preserves the Mage rig, bind matrices and all original animation keyframes", async () => {
  const [mage, girl] = await Promise.all([readGlb("Mage.glb"), readGlb("Schoolgirl.glb")]);
  assert.deepEqual(girl.json.skins[0].joints, mage.json.skins[0].joints);
  for (const id of mage.json.skins[0].joints) assert.deepEqual(girl.json.nodes[id], mage.json.nodes[id]);
  assert.deepEqual(girl.accessor(girl.json.skins[0].inverseBindMatrices), mage.accessor(mage.json.skins[0].inverseBindMatrices));
  assert.equal(girl.json.animations.length, 76);
  for (const [index, expected] of mage.json.animations.entries()) {
    const actual = girl.json.animations[index];
    assert.equal(actual.name, expected.name);
    assert.deepEqual(actual.channels, expected.channels);
    assert.equal(actual.samplers.length, expected.samplers.length);
    for (const [i, sample] of actual.samplers.entries()) {
      const original = expected.samplers[i];
      assert.equal(sample.interpolation, original.interpolation);
      assert.deepEqual(girl.accessor(sample.input), mage.accessor(original.input));
      assert.deepEqual(girl.accessor(sample.output), mage.accessor(original.output));
    }
  }
});

test("body and backpack stay rigged, finite and at character scale across all 76 clips", async () => {
  const { raw } = await readGlb("Schoolgirl.glb");
  const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer, "");
  const meshes = ["Schoolgirl","SchoolBackpack"].map(name => {
    const mesh = scene.getObjectByName(name);
    assert.ok(mesh instanceof SkinnedMesh);
    return mesh;
  });
  const mixer = new AnimationMixer(scene);
  const vertex = new Vector3();
  for (const clip of animations) {
    mixer.stopAllAction();
    mixer.clipAction(clip).reset().play();
    for (const fraction of [0, .25, .5, .75, .999]) {
      mixer.setTime(clip.duration * fraction);
      scene.updateMatrixWorld(true);
      for (const mesh of meshes) {
        const count = mesh.geometry.getAttribute("position").count;
        for (let i = 0; i < count; i += Math.max(1,Math.floor(count / 120))) {
          mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld);
          assert.ok(vertex.toArray().every(Number.isFinite) && vertex.length() < 5, clip.name);
        }
      }
    }
  }
});
