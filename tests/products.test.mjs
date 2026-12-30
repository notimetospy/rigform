import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { materials } from "../src/components/three/materials.ts";
import { founders, strix } from "../src/components/three/parts/Products.ts";
test("Founders Edition frame envelope and independent flow-through rotors", () => {
  const m = materials("#62e5ff");
  const card = founders(m, new T.Texture(), new T.Texture());
  const bounds = new T.Box3();
  let rotors = 0;
  card.traverse((obj) => {
    if (obj.material === m.founders) bounds.expandByObject(obj, true);
    if (obj.name === "FAN_rotor") rotors++;
    assert.ok(!obj.material?.emissiveIntensity);
  });
  const [length, height, width] = bounds.getSize(new T.Vector3()).toArray();
  assert.ok(Math.abs(length - 304) < 1);
  assert.ok(Math.abs(width - 137) < 1);
  assert.ok(Math.abs(height - 40) < 1);
  assert.equal(rotors, 2);
});
test("X870E-E board outline and photo surfaces", () => {
  const mat = materials("#62e5ff"),
    tex = new T.Texture();
  const board = strix(mat, tex);
  const outline = new T.Box3()
    .setFromObject(board.children[0], true)
    .getSize(new T.Vector3());
  assert.ok(Math.abs(outline.x - 244) < 0.1 && Math.abs(outline.y - 305) < 0.1);
  const faces = board.children.filter((o) => o.material?.map === tex);
  assert.ok(faces.length >= 16);
  for (const f of faces)
    assert.ok(f.geometry.attributes.uv.array.every((v) => v >= 0 && v <= 1));
});
