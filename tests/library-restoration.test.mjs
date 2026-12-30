import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { GET } from "../src/app/api/parts/request/route.ts";
import { NodeIO, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
const get = (q) => GET(new Request("http://localhost/api/parts/request" + q));
const local = fs.existsSync(".model-work/gallery/index.json");
test("The build API cannot install a gallery import or expose arbitrary paths", async () => {
  for (const q of [
    "?file=import-msi-trio",
    "?license=import-msi-trio",
    "?inspect=../../.env",
    "?thumb=../../.env",
    "?inspect=__proto__",
  ])
    assert.equal((await get(q)).status, 404);
  const rows = await (await get("")).json();
  assert.ok(
    rows.every(
      (p) =>
        !p.inspectOnly && /^\/api\/parts\/request\?file=[\w-]+$/.test(p.glbUrl),
    ),
  );
});
test(
  "All original imports are discoverable, separate from builds",
  { skip: !local },
  async () => {
    const r = await get("?library=1"),
      items = await r.json();
    assert.equal(+r.headers.get("X-Library-Count"), items.length);
    assert.equal(new Set(items.map((p) => p.slug)).size, items.length);
    const legacy = items.filter((p) => p.kind === "original");
    assert.equal(legacy.length, 50);
    assert.equal(new Set(legacy.map((p) => p.category)).size, 9);
    assert.ok(
      legacy.every(
        (p) =>
          p.inspectOnly &&
          p.glbUrl.includes("?inspect=") &&
          p.author &&
          p.source,
      ),
    );
    for (const s of [
      "import-msi-trio",
      "import-motherboard",
      "import-990-pro",
      "import-a46526af",
    ]) {
      const r = await get("?inspect=" + s);
      assert.equal(r.status, 200);
      assert.equal(
        Buffer.from(await r.arrayBuffer()).toString("ascii", 0, 4),
        "glTF",
      );
    }
  },
);
test(
  "Manufacturer fans retain native dimensions after local decoding",
  { skip: !local },
  async () => {
    const rows = await (await get("")).json();
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
    for (const slug of ["p12-pro", "fan-82-arcticp12proargb"]) {
      const p = rows.find((x) => x.slug === slug);
      assert.ok(p);
      const info = await (await get("?license=" + slug)).json();
      const data = new Uint8Array(
        await (await get("?file=" + slug)).arrayBuffer(),
      );
      assert.equal(
        createHash("sha256").update(data).digest("hex"),
        info.sha256,
      );
      const model = await io.readBinary(data);
      const { min, max } = getBounds(model.getRoot().listScenes()[0]);
      assert.ok(
        info.nominalMm.every(
          (v, i) => Math.abs((max[i] - min[i]) * 1000 - v) <= 0.5,
        ),
      );
    }
  },
);
