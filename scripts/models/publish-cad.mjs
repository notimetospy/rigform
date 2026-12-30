import fs from "node:fs";
import { createHash } from "node:crypto";
import { Document, NodeIO, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.encoder": MeshoptEncoder,
    "meshopt.decoder": MeshoptDecoder,
  });
const dir = ".model-work/exact/",
  out = "public/models/exact/";
fs.mkdirSync(out, { recursive: true });
const catalog = JSON.parse(fs.readFileSync(".model-work/inventory.json"));
const result = [];
for (const [key, product, indices, glass, span] of [
  [
    "vision",
    "o11-vision-compact",
    [3, 4],
    [308, 310, 316, 318, 325, 326],
    [462.45, 447.6, 287.65],
  ],
  ["evo","o11-dynamic-evo",[1],[1,3],[480.39,459.09,286.29]],
  ["xl", "o11-dynamic-evo-xl", [6, 8], [78, 169], [537.29, 533.95, 304.5]],
  ["rgb", "o11d-evo-rgb", [5, 7], [230, 233], [504.2, 470.71, 292.37]],
]) {
  const shells = JSON.parse(fs.readFileSync(dir + key + ".json")),
    data = fs.readFileSync(dir + key + ".mesh");
  const sha256 = createHash("sha256")
    .update(fs.readFileSync(dir + key + ".stp"))
    .digest("hex");
  const d = new Document(),
    buffer = d.createBuffer(),
    scene = d.createScene();
  const groups = new Map();
  let offset = 0;
  for (const { i, n, dims } of shells) {
    const nv = data.readUInt32LE(offset),
      ni = data.readUInt32LE(offset + 4);
    offset += 8;
    const v = new Float32Array(data.buffer, data.byteOffset + offset, nv);
    offset += nv * 4;
    const index = new Uint32Array(data.buffer, data.byteOffset + offset, ni);
    offset += ni * 4;
    // The final subassembly in this STEP is the accessory power supply.
    if (!n || (key==="evo"&&i>=439)) continue;
    const name = glass.includes(i)
      ? "GLASS_Panel"
      : Math.max(...dims) < 17
        ? "Fasteners"
        : "Chassis";
    const b = groups.get(name) ?? { v: [], t: [] };
    groups.set(name, b);
    const base = b.v.length / 3;
    for (let j = 0; j < nv; j += 3)
      b.v.push(-v[j + 2] / 1000, v[j + 1] / 1000, v[j] / 1000);
    for (const t of index) b.t.push(t + base);
  }
  if (offset !== data.length) throw Error("Incomplete mesh");
  for (const [name, b] of groups) {
    const attr = (type, array) =>
      d.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const mat = d
      .createMaterial(name)
      .setDoubleSided(true)
      .setRoughnessFactor(0.43)
      .setMetallicFactor(0.42);
    const p = d
      .createPrimitive()
      .setAttribute("POSITION", attr("VEC3", new Float32Array(b.v)))
      .setIndices(attr("SCALAR", new Uint32Array(b.t)))
      .setMaterial(mat);
    scene.addChild(
      d.createNode(name).setMesh(d.createMesh(name).addPrimitive(p)),
    );
  }
  const { min, max } = getBounds(scene);
  const center = min.map((v, i) => -(max[i] + v) / 2);
  for (const node of scene.listChildren()) node.setTranslation(center);
  const measured = min.map((v, i) => +((max[i] - v) * 1000).toFixed(2));
  console.log(key, measured);
  if (measured.some((n, i) => Math.abs(n - span[i]) > 3))
    throw Error("Unexpected CAD revision");
  await d.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  for (const index of indices) {
    const p = catalog.find((x) => x.category === "case" && x.index === index);
    if (
      !p.name
        .toLowerCase()
        .includes(
          { evo:"dynamic evo", vision: "vision compact", xl: "evo xl", rgb: "evo rgb" }[key],
        )
    )
      throw Error("Mismatched SKU");
    const white = p.spec.includes("White");
    for (const mat of d.getRoot().listMaterials())
      mat.setBaseColorFactor(
        mat.getName().startsWith("GLASS")
          ? [0.92, 0.96, 1, 1]
          : mat.getName() === "Fasteners"
            ? [0.1, 0.11, 0.12, 1]
            : white
              ? [0.78, 0.81, 0.84, 1]
              : [0.025, 0.03, 0.038, 1],
      );
    const file = out + p.slug + ".glb";
    await io.write(file, d);
    const check = getBounds((await io.read(file)).getRoot().listScenes()[0]);
    if (
      measured.some(
        (v, i) => Math.abs(v - 1000 * (check.max[i] - check.min[i])) > 0.5,
      )
    )
      throw Error("Export drift");
    const record = {
      slug: p.slug,
      category: "case",
      name: p.name,
      index,
      brand: p.brand,
      dimsMm: measured,
      source: "https://lian-li.com/product/" + product + "/",
      note: "Lian Li STEP · native scale including protrusions · assigned finish",
      glbUrl: "/" + file.slice(7),
      demo: index === 4,
    };
    fs.writeFileSync(
      out + p.slug + ".license.json",
      JSON.stringify(
        {
          ...record,
          author: "Lian Li",
          license: "Manufacturer STEP conversion for local review only",
          sha256,
        },
        null,
        2,
      ),
    );
    result.push(record);
  }
}
fs.writeFileSync(dir + "cad.json", JSON.stringify(result, null, 2));
