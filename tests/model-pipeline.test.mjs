import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { NodeIO, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { acquire, generate } from "../scripts/models/sources.ts";
const read = (f) => JSON.parse(fs.readFileSync(f));
const catalog = read("src/data/catalog.json");
const records = read("src/data/parts.json");
const gpu = catalog.find((p) => p.slug === "rtx-3090-fe");
const example = fs.readFileSync(
  "public" + records.find((p) => p.slug === gpu.slug).glbUrl,
);
test("catalog covers all nine categories and contains usable inputs", () => {
  assert.equal(new Set(catalog.map((p) => p.category)).size, 9);
  assert.equal(new Set(catalog.map((p) => p.slug)).size, catalog.length);
  for (const p of catalog) {
    assert.ok(p.dimsMm.length === 3 && p.dimsMm.every((v) => v > 0));
    assert.ok(p.imageUrls.length > 0);
    for (const image of p.imageUrls)
      if (image.startsWith("/")) assert.ok(fs.existsSync("public" + image));
  }
});
test("real GLBs retain compression, attribution, millimetre bounds and anchors", async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  for (const [slug, expected] of Object.entries({
    "rtx-3090-fe": [313, 61, 138],
    "asus-strix-x370-f": [244, 305, 36],
    "990-pro-1tb": [80.15, 22.15, 2.38],
  })) {
    const row = records.find((p) => p.slug === slug),
      doc = await io.read("public" + row.glbUrl);
    const root = doc.getRoot(),
      { min, max } = getBounds(root.listScenes()[0]);
    assert.ok(read("public" + row.licenseUrl).author);
    assert.ok(
      root
        .listExtensionsUsed()
        .some((e) => e.extensionName === "EXT_meshopt_compression"),
    );
    assert.ok(
      root.listTextures().length &&
        root.listTextures().every((t) => t.getMimeType() === "image/ktx2"),
    );
    expected.forEach((v, i) =>
      assert.ok(Math.abs((max[i] - min[i]) * 1000 - v) <= 0.5),
    );
    for (const [k, pos] of Object.entries(
      catalog.find((p) => p.slug === slug).mountsMm ?? {},
    )) {
      const n = root.listNodes().find((n) => n.getName() === "MOUNT_" + k);
      pos.forEach((v, i) =>
        assert.ok(Math.abs(n.getWorldTranslation()[i] * 1000 - v) < 0.01),
      );
    }
  }
});
test("Sketchfab ranks eligible models and never forwards tokens to asset storage", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "parts-"));
  const old = process.env.SKETCHFAB_API_TOKEN;
  process.env.SKETCHFAB_API_TOKEN = "test";
  t.after(() => {
    if (old === undefined) delete process.env.SKETCHFAB_API_TOKEN;
    else process.env.SKETCHFAB_API_TOKEN = old;
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const item = (uid, likeCount, slug, name = gpu.name) => ({
    uid,
    name,
    likeCount,
    license: { slug },
    user: { displayName: uid },
  });
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.includes("search?"))
      return Response.json({
        results: [
          item("wrong", 80, "by", gpu.name.replace("3090", "5090")),
          item("nc", 60, "by-nc"),
          item("second", 20, "by"),
          item("best", 40, "cc0"),
        ],
      });
    if (url.includes("/best/download"))
      return Response.json({ glb: { url: "https://assets.test/card" } });
    assert.equal(url, "https://assets.test/card");
    assert.equal(opts.headers?.Authorization, undefined);
    return new Response(example);
  });
  assert.equal(
    (await acquire({ ...gpu, mirror: undefined }, dir, async () => {})).author,
    "best",
  );
});
for (const [provider, payload] of Object.entries({
  generic: { glbUrl: "https://assets.test/mesh" },
  fal: { model_glb: { url: "https://assets.test/mesh" } },
  tripo: {
    data: {
      status: "success",
      output: { pbr_model: "https://assets.test/mesh" },
    },
  },
  replicate: { status: "succeeded", output: "https://assets.test/mesh" },
})) {
  test(provider + " image worker contract", async (t) => {
    const old = process.env.IMAGE_TO_3D_PROVIDER;
    process.env.IMAGE_TO_3D_PROVIDER = provider;
    t.after(() => {
      if (old === undefined) delete process.env.IMAGE_TO_3D_PROVIDER;
      else process.env.IMAGE_TO_3D_PROVIDER = old;
    });
    t.mock.method(globalThis, "fetch", async (url, opts) => {
      if (opts.method === "POST") {
        assert.ok(opts.body.includes(gpu.imageUrls[0]));
        return Response.json(payload);
      }
      assert.equal(url, "https://assets.test/mesh");
      assert.equal(opts.headers.Authorization, undefined);
      return new Response(example);
    });
    assert.equal(
      (await (await generate(gpu, "https://worker.test/")).arrayBuffer())
        .byteLength,
      example.length,
    );
  });
}
