import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { materials, mm } from "../src/components/three/materials.ts";
import { createFan } from "../src/components/three/parts/Fan.ts";
import {
  radiator,
  pump,
  hose,
  createAio,
} from "../src/components/three/parts/Aio.ts";
const mat = materials("#62e5ff");
function dimension(obj, expected) {
  const scene = new T.Group();
  scene.scale.setScalar(mm(1));
  scene.add(obj);
  const size = new T.Box3()
    .setFromObject(scene, true)
    .getSize(new T.Vector3())
    .multiplyScalar(1000)
    .toArray();
  size.forEach((v, i) =>
    assert.ok(
      Math.abs(v - expected[i]) < 1,
      JSON.stringify({ size, expected }),
    ),
  );
}
for (const [depth, count] of [
  [25, 9],
  [26, 9],
  [25, 5],
]) {
  test(
    "Fan size and rotating blade clearance " +
      depth +
      " mm / " +
      count +
      " blades",
    () => {
      const f = createFan(mat, { depth, count });
      const batch = f.getObjectByName("Blades"),
        rotor = f.getObjectByName("FAN_rotor");
      assert.equal(batch.count, count);
      assert.equal(batch.parent, rotor);
      const p = batch.geometry.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        assert.ok(Math.hypot(p.getX(i), p.getY(i)) < 55.5);
        assert.ok(p.getZ(i) < 10 && p.getZ(i) > -10);
      }
      const screws = f.getObjectByName("Phillips");
      const points = Array.from({ length: 4 }, (_, i) => {
        const m = new T.Matrix4();
        screws.getMatrixAt(i, m);
        return new T.Vector3().setFromMatrixPosition(m);
      });
      assert.equal(points[0].distanceTo(points[1]), 105);
      assert.equal(points[0].distanceTo(points[2]), 105);
      dimension(f, [120, 120, depth]);
    },
  );
}
test("Kraken pump cap", () => dimension(pump(mat, 360), [81.9, 81.9, 59.5]));
for (const size of [240, 360]) {
  test(size + " radiator dimensions and fin pitch", () => {
    const r = radiator(mat, size);
    dimension(r, size === 360 ? [394, 27, 121] : [277, 38, 120]);
    assert.equal(
      r.getObjectByName("Cooling fins").count,
      Math.floor((size * 20) / 25.4),
    );
  });
  test(size + " hose length, separation, glass and bend clearance", () => {
    const paths = [hose(size, 0), hose(size, 1)];
    const [a, b] = paths.map((p) => p.getSpacedPoints(250));
    for (const p of paths)
      assert.ok(Math.abs(p.getLength() - (size === 360 ? 400 : 450)) < 0.1);
    for (const v of a) for (const w of b) assert.ok(v.distanceTo(w) > 12.5);
    for (const points of [a, b])
      for (let i = 1; i < points.length - 1; i++) {
        const v = points[i],
          prev = v.clone().sub(points[i - 1]),
          next = points[i + 1].clone().sub(v);
        assert.ok(prev.length() / prev.angleTo(next) >= 30);
        assert.ok(v.z + 6.25 < 143);
      }
  });
  test(size + " rotor count and emission", () => {
    const assembly = createAio(mat, size);
    let rotors = 0;
    assembly.traverse((o) => {
      if (o.name === "FAN_rotor") rotors++;
      if (o.material?.emissiveIntensity) assert.ok(o.name.startsWith("RGB_"));
    });
    assert.equal(rotors, size / 120);
  });
}
test("Lighting off", () =>
  createAio(materials("#151921"), 360).traverse((o) => {
    if (o.material) assert.equal(o.material.emissiveIntensity, 0);
  }));
