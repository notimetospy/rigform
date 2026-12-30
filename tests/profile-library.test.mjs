import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { catalog } from "../app/catalog.ts";
import { validateSpec } from "../src/components/three/factories/spec.ts";
import { profilePlacement } from "../src/components/three/profilePlacement.ts";
const profiles = JSON.parse(fs.readFileSync("public/model-profiles.json"));
const categories = [
  "case",
  "cpu",
  "mobo",
  "gpu",
  "ram",
  "storage",
  "cooler",
  "psu",
  "fan",
];
test("Each picker entry has a unique, valid visual profile", () => {
  const keys = new Set(profiles.map((p) => p.category + "/" + p.index));
  assert.equal(keys.size, profiles.length);
  assert.equal(new Set(profiles.map((p) => p.slug)).size, profiles.length);
  catalog.forEach((list, i) =>
    list.forEach((_, j) => assert.ok(keys.has(categories[i] + "/" + j))),
  );
  for (const p of profiles) validateSpec(p.visual);
});
test("Swapping GPU length and thickness preserves the contact edge", () => {
  for (const p of profiles.filter((p) => p.category === "gpu")) {
    const [x, y, z] = p.dimsMm;
    const { offset } = profilePlacement(p.visual);
    assert.ok(Math.abs(offset.x * 1000 - x / 2 + 83) < 0.001);
    assert.ok(Math.abs(offset.y * 1000 + y / 2 - 4) < 0.001);
    assert.ok(Math.abs(offset.z * 1000 - z / 2) < 0.001);
  }
});
test("Motherboard profiles reference the same top edge and backplane", () => {
  for (const p of profiles.filter((p) => p.category === "mobo")) {
    const [w, h] = p.dimsMm;
    const { mounts } = profilePlacement(p.visual);
    for (const [key, left, top] of [
      ["STORAGE", 82, 134],
      ["GPU", 78, 155],
    ]) {
      const m = mounts.get(key).elements;
      assert.ok(Math.abs(m[12] * 1000 + w / 2 - left) < 0.001);
      assert.ok(Math.abs(h / 2 - m[13] * 1000 - top) < 0.001);
    }
    assert.equal(
      mounts.get("CPU").elements[13],
      mounts.get("COOLER").elements[13],
    );
  }
});
