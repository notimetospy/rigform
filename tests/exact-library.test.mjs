import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { matches, license } from "../scripts/models/exact-match.mjs";
import { NodeIO, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
test("Exact search rejects a different cooler, suffix or package", () => {
  const p = {
    name: "NVIDIA Founders Edition",
    category: "gpu",
    brand: "NVIDIA",
    spec: "GeForce RTX 5090 · 32 GB",
  };
  assert.ok(matches(p, "NVIDIA RTX 5090 Founders Edition"));
  for (const name of [
    "RTX 5090",
    "NVIDIA RTX 5090 Ti FE",
    "NVIDIA RTX 5090 FE box",
    "ASUS ROG Astral RTX 5090",
    "NVIDIA RTX 5090 FE Low Poly",
  ])
    assert.ok(!matches(p, name));
  assert.equal(license({ license: { label: "CC Attribution" } }), "by");
  assert.ok(!license({ license: { label: "CC Attribution-NonCommercial" } }));
});
test("Case exports retain recorded millimetre bounds and have native geometry thumbnails", async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const path = "public/models/exact/";
  const files = fs.readdirSync(path).filter((f) => f.endsWith(".license.json"));
  let count = 0;
  for (const file of files) {
    const row = JSON.parse(fs.readFileSync(path + file));
    if (row.author !== "Lian Li") continue;
    const doc = await io.read("public" + row.glbUrl);
    const { min, max } = getBounds(doc.getRoot().listScenes()[0]);
    assert.ok(
      row.dimsMm.every((d, i) => Math.abs(1000 * (max[i] - min[i]) - d) < 0.5),
    );
    assert.ok(fs.existsSync("public/previews/" + row.slug + ".png"));
    count++;
  }
  assert.ok(count >= 7);
});
