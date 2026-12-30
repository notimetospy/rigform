import fs from "node:fs";
import { createHash } from "node:crypto";
import { NodeIO, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import draco from "draco3dgltf";
import { MeshoptDecoder } from "meshoptimizer";
import { assets } from "../../app/models.ts";
import { scans } from "../../app/scans.ts";

const out = ".model-work/gallery/";
const exact = ".model-work/exact/";
const official = ".model-work/official/";
fs.mkdirSync(out, { recursive: true });
const read = (f) => JSON.parse(fs.readFileSync(f));
const save = (f, value) => {
  fs.writeFileSync(f + ".tmp", JSON.stringify(value, null, 2));
  fs.renameSync(f + ".tmp", f);
};
const hash = (b) => createHash("sha256").update(b).digest("hex");
const slots = [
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
const inventory = read(".model-work/inventory.json");
const sources = read(official + "sources.json");
const library = [],
  measured = [],
  seen = new Set(),
  sourceIds = new Set();
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "draco3d.decoder": await draco.createDecoderModule(),
    "meshopt.decoder": MeshoptDecoder,
  });
function inspect(file) {
  const b = fs.readFileSync(file);
  if (b.toString("ascii", 0, 4) !== "glTF" || b.length !== b.readUInt32LE(8))
    throw Error(file);
  const data = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  if (
    !data.meshes?.length ||
    !data.scenes?.length ||
    [...(data.images ?? []), ...(data.buffers ?? [])].some(
      (i) => i.uri && !i.uri.startsWith("data:"),
    )
  )
    throw Error("Invalid or external asset " + file);
  return { b, data, sha256: hash(b) };
}
// These SKUs have exact catalog counterparts and documented dimensions for the whole part.
const fanMap = {
  ACFAN00305A: "p12-pro",
  ACFAN00309A: "fan-82-arcticp12proargb",
};
for (const [code, record] of Object.entries(sources)) {
  const { b, data, sha256 } = inspect(record.file);
  if (record.sha256 !== sha256 || !record.url.endsWith("/" + code))
    throw Error(code);
  if (seen.has(sha256)) continue;
  seen.add(sha256);
  const doc = await io.readBinary(b);
  const getSize = (doc) => {
    const { min, max } = getBounds(doc.getRoot().listScenes()[0]);
    return max.map((v, i) => (v - min[i]) * 1000);
  };
  const size = getSize(doc);
  if (!size.every((v) => Number.isFinite(v) && v > 0)) throw Error(code);
  // Decode Draco locally once so the viewer does not require a CDN or a new codec.
  const compressed = !!data.extensionsUsed?.includes(
    "KHR_draco_mesh_compression",
  );
  if (compressed)
    doc
      .getRoot()
      .listExtensionsUsed()
      .filter((ext) => ext.extensionName === "KHR_draco_mesh_compression")
      .forEach((ext) => ext.dispose());
  const output = compressed ? await io.writeBinary(doc) : b;
  if (
    compressed &&
    getSize(await io.readBinary(output)).some(
      (v, i) => Math.abs(v - size[i]) > 0.01,
    )
  )
    throw Error("Decode changed size");
  const slug = fanMap[code];
  if (slug) {
    const p = inventory.find((x) => x.slug === slug);
    if (
      p?.category !== "fan" ||
      p.brand !== "ARCTIC" ||
      !record.spec.includes("120 (L) x 120 (W) x 25 (H)") ||
      !size.every((v, i) => Math.abs(v - [120, 120, 25][i]) <= 0.5)
    )
      throw Error("Invalid dimensions " + code);
    const model = {
      slug,
      category: "fan",
      index: p.index,
      name: p.name,
      brand: p.brand,
      dimsMm: size.map((v) => +v.toFixed(2)),
      source: record.url,
      glbUrl: "/models/exact/" + slug + ".glb",
      note: "ARCTIC · " + code + " · native scale · mounting unverified",
    };
    fs.writeFileSync("public" + model.glbUrl, output);
    save("public/models/exact/" + slug + ".license.json", {
      ...model,
      author: "ARCTIC",
      license: "Manufacturer asset for local review only",
      original: record.src,
      originalSha256: sha256,
      sha256: hash(output),
      nominalMm: [120, 120, 25],
    });
    measured.push(model);
  } else {
    const file = out + code + ".glb";
    fs.writeFileSync(file, output);
    library.push({
      slug: "official-" + code.toLowerCase(),
      category: code.startsWith("ACFAN") ? "fan" : "cooler",
      name:
        "ARCTIC " +
        record.url
          .split("/")
          .at(-2)
          .replaceAll("-", " ")
          .replace("A RGB", "A-RGB"),
      author: "ARCTIC",
      license: "Local review",
      code,
      source: record.url,
      file,
      sha256: hash(output),
      kind: "manufacturer",
      textures: data.textures?.length || 0,
    });
  }
}
// Reviewed PC components in the archived search results. Omit packaging, accessories and unrelated hits.
const candidates = {
  case: "41efdc6e 8673ad2e 99df8b2c a46526af a6b1c621 b17214c5 bf2ad563 d2279335 e0e3dbab a8992db2 054e3b18 157d74d3 31c35b62 324575f1 ae3cbf15 c5b474c2",
  gpu: "1e97d7a1 12ad3212 21a315cc 2e3c01a3 42393304 4950a1d1 4a5f8ce0 4f9dd56c 50750161 5bf2a9a3 67382b05 8b533a57 8d807843 bec7d56c c2d0be91 c533ab84 c60d0ebd ca3e5406 caabf8fc d905b104 e0c78fff e153a748 e7e586ae e9b61f6d f21fc17d fab5cfb1 fcfffc0c",
  mobo: "04e23566 051c4ef9 116bdcff 1f048989 27d1e411 3675514f 490ade67 51228195 55426c57 68b11e4e 7be09e98 7f24b039 8f59d4a8 8fd39700 b2fbf449 b998596c ba15436f c17121ef cd605439 ce827687 d5b6c8e5 e5c846ad e5f527c6 ed3f6546 ed598e9a fa71a028",
  cpu: "1326b1e7 1940447b 1b128563 35da1d1e 3d66f9cf 3e09b042 5a3bd5e3 6f96dcbe 78ae2153 a40ff370 a765084a a84edcee b13e3572 cdfe2dfc e54e0cf5 ec11f729 fe534a3c",
  fan: "151c28bb 38e8a8c4 5f1a3f2e 87e0b814 d4aa35b9 e996be54",
  ram: "085f1f0c 3d9499b5 6fa0d3b8 7c194f35 8738a8c9 a5285af9 a817c79f d2715d60 fac0a9d0 fbc72464",
  storage: "124c34c5 4426668b b3beefe6",
  cooler: "5cc52b3d 672a0a74 706e3362 7dfd318d ef89623a",
  psu: "02db33d6 f5fb3c0e",
};
function add(id, category, legacy) {
  const file = (legacy ? "public/models/" : ".qa/library/") + id + ".glb";
  const { data, sha256 } = inspect(file);
  if (seen.has(sha256)) return;
  const cad = id === "o11-evo";
  const e = data.asset.extras ?? {};
  if (
    !cad &&
    (!e.license?.startsWith("CC-BY-4.0") ||
      !e.source?.startsWith("https://sketchfab.com/"))
  )
    throw Error("Missing credit " + id);
  const uid = e.source?.match(/[0-9a-f]{32}$/)?.[0];
  if (uid && !legacy && sourceIds.has(uid)) return;
  if (uid) sourceIds.add(uid);
  seen.add(sha256);
  const title = legacy
    ? fs
        .readFileSync("assets/Model Vault/Models/" + id + ".md", "utf8")
        .split("\n")[0]
        .replace(/^# /, "")
        .trim()
    : e.title;
  const thumb = legacy
    ? "public/previews/" + id + ".webp"
    : ".qa/library/" + id + ".png";
  const angle = scans[id]?.angles;
  library.push({
    slug: "import-" + id,
    category,
    name: title,
    kind: legacy ? "original" : "community",
    file,
    uid,
    sha256,
    source: cad ? "https://lian-li.com/product/o11-dynamic-evo/" : e.source,
    author: cad ? "Lian Li" : e.author.split(" (http")[0],
    license: cad ? "Local review" : "CC BY 4.0",
    originalTitle: e.title,
    textures: data.textures?.length || 0,
    angle,
    thumbFile: fs.existsSync(thumb) ? thumb : undefined,
  });
}
for (const [id, { slot }] of Object.entries(assets)) add(id, slots[slot], true);
for (const [cat, ids] of Object.entries(candidates))
  for (const id of ids.split(" ")) add(id, cat, false);
if (
  measured.length !== 2 ||
  library.filter((p) => p.kind === "original").length !== 50
)
  throw Error("Incomplete source library");
save(out + "index.json", library);
save(exact + "manufacturer.json", measured);
console.log(
  "Scale checked",
  measured.map((p) => [p.slug, p.dimsMm]),
  "Additional gallery files",
  library.length,
);
