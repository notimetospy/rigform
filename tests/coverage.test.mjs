import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { prepare } from "../src/components/three/parts/Imported.ts";
import { library, mounting, memoryCenters, seat } from "../app/models.ts";
import { materials } from "../src/components/three/materials.ts";
import { createAio } from "../src/components/three/parts/Aio.ts";
globalThis.self = globalThis;
// Decode the actual GLB geometry. Texture rendering is covered in the browser.
globalThis.createImageBitmap = async () => ({ width: 4, height: 4 });
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const mat = materials("#62e5ff");
const bounds = (o) => new T.Box3().setFromObject(o, true);
const near = (v, t, e = 0.05) =>
  assert.ok(Math.abs(v - t) < e, v + " expected " + t);
import { assets, modelId, mappedIndices } from "../app/models.ts";
import { catalog, evaluate } from "../app/catalog.ts";
import { scans } from "../app/scans.ts";
import { createHash } from "node:crypto";

test("Asset registry has unique files, valid selections and thumbnails", () => {
  const seen = new Set();
  for (const [id, { slot }] of Object.entries(assets)) {
    const hash = createHash("sha256")
      .update(fs.readFileSync("public/models/" + id + ".glb"))
      .digest("hex");
    assert.ok(!seen.has(hash));
    seen.add(hash);
    assert.ok(fs.statSync("public/previews/" + id + ".webp").size > 120);
    for (const j of mappedIndices(id)) {
      assert.ok(catalog[slot][j]);
      assert.equal(modelId(slot, j), id);
    }
  }
  assert.ok(seen.size >= 50);
});
const base = [1, 19, 861, 254, 169, 3, 3, 4, 231];
test("Founders assembly and memory population", () => {
  assert.deepEqual(evaluate(base).issues, []);
  for (const board of [0, 4, 179, 861, 1578, 1579, 1580]) {
    const b = base.with(2, board),
      m = mounting(b);
    assert.ok(Math.abs(m.ssd[1] - m.pci) > 16);
    assert.ok(m.ssd[0] + 40 <= 26 && m.ssd[0] - 40 >= -218);
    for (const r of catalog[4]) {
      const sockets = catalog[2][board][5] ?? 4;
      const xs = memoryCenters(b, r[4], sockets);
      assert.equal(xs.length, Math.min(sockets, r[4]));
      assert.ok(xs.every((x) => m.dimms.includes(x)));
    }
  }
});
for (const [id, d] of Object.entries(scans)) {
  test("Fit and seat " + d.title + " " + id, async () => {
    const { scene } = await loader.parseAsync(
      new Uint8Array(fs.readFileSync("public/models/" + id + ".glb")).buffer,
      "",
    );
    const b = base.with(d.slot, d.indices[0]),
      m = mounting(b),
      fans = [];
    const obj = prepare(id, scene, mat, true, b, fans);
    seat(obj.position, d.slot, m);
    obj.updateMatrixWorld(true);
    const box = bounds(obj);
    assert.ok(
      !box.isEmpty() &&
        Number.isFinite(
          box.min.x + box.min.y + box.min.z + box.max.x + box.max.y + box.max.z,
        ),
    );
    if (d.slot === 1) {
      near(box.max.z, m.contact + m.lift);
      near(box.getCenter(new T.Vector3()).x, m.cpuX);
    }
    if (d.slot === 3) {
      const vertices = [],
        v = new T.Vector3();
      obj.traverse((o) => {
        if (!o.isMesh) return;
        const p = o.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
          if (
            v.x > -170 &&
            v.x < -90 &&
            Math.abs(v.y - m.pci - m.seatY) < 1.7 &&
            Math.abs(v.z - m.lift + 36.5) < 3
          )
            vertices.push(v.x);
        }
      });
      assert.ok(vertices.length > 0, "Missing x16 contact");
    }
    if (d.slot === 4) {
      near(box.min.z, m.lift - 35.5);
      assert.equal(obj.children.length, catalog[4][b[4]][4]);
    }
    if (d.slot === 5 && d.size[0] === 80) {
      near(obj.position.x, m.ssd[0]);
      near(obj.position.y, m.ssd[1] + m.seatY);
    }
    if (d.slot === 5 && d.size[0] > 80)
      assert.ok(box.max.z < -40 && box.min.y > m.psuY + 75);
    if (d.slot === 7) near(box.min.x, m.psuRear);
    if (d.slot === 8) {
      near(box.min.z, m.sideZ);
      assert.equal(fans.length, catalog[8][b[8]][3]);
      near(box.max.y, 60 * fans.length);
    }
  });
}
