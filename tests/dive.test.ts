import test from "node:test";
import assert from "node:assert/strict";
import { layerAt, bucketY } from "@/utils/dive";

test("layers by depth", () => {
  assert.equal(layerAt(0).name, "The Old Well");
  assert.equal(layerAt(49).name, "The Old Well");
  assert.equal(layerAt(50).name, "Roots");
  assert.equal(layerAt(300).name, "Steam tunnels");
  assert.equal(layerAt(700).name, "The Golden Ram cave");
  assert.equal(layerAt(5000).name, "The Golden Ram cave");
});

test("bucket position in the scene", () => {
  assert.equal(bucketY(0), 72);
  assert.equal(bucketY(50), 110);
  assert.equal(bucketY(87.5), 160);
  assert.equal(bucketY(700), 694);
  assert.equal(bucketY(5000), 694);
  assert.equal(bucketY(-10), 72);
});
