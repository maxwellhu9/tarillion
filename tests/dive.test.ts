import test from "node:test";
import assert from "node:assert/strict";
import { layerAt, bucketY, sceneScale } from "@/utils/dive";

test("layers by depth", () => {
  assert.equal(layerAt(0).name, "The Old Well");
  assert.equal(layerAt(19).name, "The Old Well");
  assert.equal(layerAt(20).name, "Roots");
  assert.equal(layerAt(100).name, "Steam tunnels");
  assert.equal(layerAt(300).name, "The Golden Ram cave");
  assert.equal(layerAt(5000).name, "The Golden Ram cave");
});

test("bucket position in the scene", () => {
  assert.equal(bucketY(0), 72);
  assert.equal(bucketY(20), 110);
  assert.equal(bucketY(35), 160);
  assert.equal(bucketY(300), 694);
  assert.equal(bucketY(1000), 694);
  assert.equal(bucketY(-10), 72);
});

test("scene scale covers the viewport in whole steps", () => {
  assert.equal(sceneScale(375), 3);
  assert.equal(sceneScale(1440), 3);
  assert.equal(sceneScale(1920), 4);
});
