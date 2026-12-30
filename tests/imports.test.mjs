import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { evaluate, valid } from "../app/catalog.ts";
function model(id) {
  const b = fs.readFileSync("public/models/" + id + ".glb");
  assert.equal(b.subarray(0, 4).toString(), "glTF");
  assert.equal(b.readUInt32LE(8), b.length);
  return JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
}
test("O11 Studio selection resolves without conflicts", () => {
  const b = [1, 0, 0, 4, 3, 3, 0, 0, 0];
  assert.ok(valid(b));
  assert.deepEqual(evaluate(b).issues, []);
  assert.deepEqual(
    [0, 3, 4, 5].map((i) => evaluate(b).parts[i][0]),
    [
      "Lian Li O11 Dynamic EVO",
      "MSI RTX 3080 Gaming X Trio",
      "TeamGroup T-Force DDR5",
      "Samsung 990 PRO 1 TB",
    ],
  );
});
for (const id of ["msi-trio", "t-force", "990-pro"])
  test(id + " has attributed geometry with embedded textures", () => {
    const j = model(id);
    assert.match(j.asset.extras.license, /CC-BY-4.0/);
    assert.ok(
      j.asset.extras.author && j.asset.extras.source && j.meshes.length,
    );
    assert.ok(
      j.images.length && j.images.every((t) => t.bufferView !== undefined),
    );
  });
test("Case has separate glazing and a full size chassis", () => {
  const j = model("o11-evo");
  assert.equal(j.nodes.filter((n) => n.name.startsWith("GLASS")).length, 2);
  const n = j.nodes.find((n) => n.name === "Chassis");
  const a = j.accessors[j.meshes[n.mesh].primitives[0].attributes.POSITION];
  for (let i = 0; i < 3; i++) {
    const d = (a.max[i] - a.min[i]) * n.scale[i];
    assert.ok(d > [0.44, 0.4, 0.26][i] && d < [0.5, 0.47, 0.3][i]);
  }
});

import { library, imported, mounts } from "../app/models.ts";
import { credits } from "../app/credits.ts";
test("O11 Strix imports every slot with matching sockets, RAM and power", () => {
  const b = [1, 3, 4, 4, 4, 3, 3, 4, 3];
  assert.ok(valid(b));
  assert.deepEqual(evaluate(b).issues, []);
  assert.ok(b.every((j, i) => imported(i, j)));
  assert.ok(!imported(2, 0) && !imported(0, 2));
});
for (const [id, { slot, index }] of Object.entries(library)) {
  test("Catalog asset " + id, () => {
    const j = model(id);
    assert.ok(imported(slot, index) && j.meshes.length);
    if (id !== "o11-evo") assert.match(j.asset.extras.license, /CC-BY-4.0/);
    if (!["o11-evo", "msi-trio", "990-pro", "t-force"].includes(id))
      assert.ok(credits.some((c) => c.source === j.asset.extras.source));
  });
}
for (const board of [0, 4])
  test("SSD and rear slot alignment for motherboard " + board, () => {
    const { pci, ssd, covers } = mounts(board);
    assert.ok(ssd[1] - 11 > pci + 6);
    assert.ok(ssd[0] - 40 >= -218 && ssd[0] + 40 <= 26);
    const j = model("o11-evo");
    for (const [k, id] of covers.entries()) {
      const n = j.nodes.find((n) => n.name === "Slot" + id);
      const a = j.accessors[j.meshes[n.mesh].primitives[0].attributes.POSITION];
      assert.ok(Math.abs((a.min[1] + a.max[1]) / 2 - (pci - 20.32 * k)) < 10);
    }
  });
