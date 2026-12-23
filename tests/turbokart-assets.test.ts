import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { roster, skeletons, vehicles } from "../src/app/turbokart/catalog";

type Model = {
  animations: { name: string; channels: unknown[] }[];
  nodes: { name?: string; skin?: number }[];
  skins: { joints: number[] }[];
  meshes: unknown[];
  buffers: { uri?: string; byteLength: number }[];
  images: { uri?: string; bufferView?: number }[];
};

test("four skeletons extend the roster without adding or replacing vehicles", () => {
  assert.equal(skeletons.length, 4);
  assert.equal(roster.length, 24);
  assert.equal(vehicles.length, 9);
  assert.equal(new Set(roster.map(r => r.id)).size, roster.length);
  for (const { kaykit, name } of skeletons) {
    const racer = roster.find(r => r.id === `kaykit-${kaykit}`);
    assert.ok(racer && "kaykit" in racer);
    assert.equal(racer.kaykitPack, "skeletons");
    assert.equal(racer.name, name);
    assert.equal(racer.species, "skeleton");
    assert.ok(!vehicles.some(v => v.id === racer.id));
  }
});

for (const { kaykit } of skeletons) {
  test(`${kaykit} includes its rig, textures and both showroom animations`, async () => {
    const bytes = await readFile(new URL(`../public/turbokart/kaykit-skeletons/${kaykit}.glb`, import.meta.url));
    assert.equal(bytes.toString("ascii", 0, 4), "glTF");
    assert.equal(bytes.readUInt32LE(4), 2);
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    assert.ok(bytes.length < 512 * 1024, "unused animations must not inflate the download");
    const model: Model = JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
    assert.deepEqual(model.animations.map(a => a.name).sort(), ["Idle", "Sit_Chair_Idle"]);
    assert.ok(model.animations.every(a => a.channels.length > 0));
    assert.ok(model.nodes.some(n => n.name === "hips"));
    assert.ok(model.nodes.some(n => n.skin !== undefined));
    assert.ok(model.skins.some(s => s.joints.length > 20));
    assert.ok(model.meshes.length >= 9);
    assert.ok(model.images.length > 0);
    assert.ok(model.images.every(image => Number.isInteger(image.bufferView) && !image.uri));
    assert.ok(model.buffers.every(buffer => !buffer.uri));
  });
}

test("skeleton attribution includes the pinned source and original CC0 license", async () => {
  const source = await readFile(new URL("../public/turbokart/kaykit-skeletons/SOURCE.txt", import.meta.url), "utf8");
  const license = await readFile(new URL("../public/turbokart/kaykit-skeletons/LICENSE.txt", import.meta.url), "utf8");
  assert.match(source, /15b62b9bad122f72926c10fb14d622c73819fa54/);
  assert.match(source, /KayKit-Character-Pack-Skeletons-1\.0/);
  assert.match(license, /Creative Commons Zero, CC0/);
  assert.match(license, /creativecommons\.org\/publicdomain\/zero\/1\.0\//);
});
