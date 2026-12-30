import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as wait } from "node:timers/promises";
import { randomUUID, createHash } from "node:crypto";
import { NodeIO, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { acquire } from "./sources.ts";
import type { Seed } from "./sources.ts";
if (fs.existsSync(".env")) process.loadEnvFile(".env");
const env = process.env,
  work = path.resolve(".model-work");
fs.mkdirSync(work, { recursive: true });
const exec = promisify(execFile);
const state = "scripts/models/sync-state.json",
  registry = "src/data/parts.json";
const read = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));
const pauseBuffer = new Int32Array(new SharedArrayBuffer(4));
function replaceFile(tmp: string, f: string) {
  // Windows can briefly deny replacement while a sync client is reading.
  for (let n = 0; ; n++) {
    try {
      fs.renameSync(tmp, f);
      return;
    } catch (e: any) {
      if (!["EPERM", "EBUSY", "EACCES"].includes(e.code) || n >= 20) throw e;
      Atomics.wait(pauseBuffer, 0, 0, Math.min(800, 25 * 2 ** n));
    }
  }
}
const write = (f: string, v: unknown) => {
  const tmp = f + "." + randomUUID() + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(v, null, 2) + "\n");
  try {
    replaceFile(tmp, f);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
};
const concurrency = Math.max(
  1,
  Math.min(3, Math.floor(Number(env.MODEL_CONCURRENCY) || 2)),
);
async function lock(name: string, fn: () => Promise<void>) {
  const file = path.join(work, name + ".lock");
  for (;;) {
    try {
      fs.writeFileSync(file, String(process.pid), { flag: "wx" });
      break;
    } catch (e: any) {
      if (e.code !== "EEXIST") throw e;
      try {
        const id = Number(fs.readFileSync(file));
        if (id) process.kill(id, 0);
        else if (Date.now() - fs.statSync(file).mtimeMs > 30000)
          fs.rmSync(file, { force: true });
      } catch (err: any) {
        if (err.code === "ESRCH") fs.rmSync(file, { force: true });
      }
      await wait(120);
    }
  }
  try {
    await fn();
  } finally {
    fs.rmSync(file, { force: true });
  }
}
const keys = [
  "case",
  "mobo",
  "cpu",
  "gpu",
  "ram",
  "cooler",
  "psu",
  "storage",
  "fan",
];
function layout(p: Seed, src: any) {
  const [l, w, h] = p.dimsMm;
  const sizes: Record<string, number[]> = {
    case: [l, h, w],
    gpu: [l, h, w],
    mobo: [w, l, h],
    ram: [w, l, h],
    cooler: [l, h, w],
    psu: [l, w, h],
  };
  const size = sizes[p.category] ?? [l, w, h];
  const [x, y, z] = size;
  const pivots: Record<string, number[]> = {
    case: [0, 0, 0],
    gpu: [-x / 2 + Math.min(92, x * 0.32), y / 2 - 6, -z / 2],
    psu: [-x / 2, 0, 0],
    cooler: [0, y / 2, 0],
  };
  const meters = (a: number[]) => a.map((v) => v / 1000);
  return {
    size: meters(size),
    pivot: meters(src.pivotMm ?? pivots[p.category] ?? [0, 0, -z / 2]),
    rotationDeg: src.rotationDeg ?? p.rotationDeg ?? [0, 0, 0],
  };
}
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.decoder": MeshoptDecoder,
    "meshopt.encoder": MeshoptEncoder,
  });
async function run(bin: string, args: string[]) {
  try {
    await exec(bin, args, {
      windowsHide: true,
      timeout: 600000,
      maxBuffer: 16000000,
      env: {
        ...env,
        PATH:
          (env.KTX_BIN || path.resolve(".qa/ktx/bin")) +
          path.delimiter +
          env.PATH,
      },
    });
  } catch (e: any) {
    throw Error(
      [e.message, e.stdout?.slice(-650), e.stderr?.slice(-450)]
        .join(" ")
        .slice(-1150),
    );
  }
}
async function normalize(p: Seed, src: any, dir: string, dest: string) {
  const input = dir + "/source.glb",
    file = dir + "/input.glb",
    out = dir + "/normalized.glb",
    opt = dir + "/optimized.glb";
  const data = fs.readFileSync(input);
  if (
    data.toString("ascii", 0, 4) !== "glTF" ||
    data.readUInt32LE(8) !== data.length
  )
    throw Error("Malformed GLB");
  const json = JSON.parse(
    data.subarray(20, 20 + data.readUInt32LE(12)).toString(),
  );
  if (
    [...(json.buffers ?? []), ...(json.images ?? [])].some(
      (x) => x.uri && !x.uri.startsWith("data:"),
    )
  )
    throw Error("Embedded GLB assets required");
  if (
    json.extensionsUsed?.some((x: string) =>
      ["EXT_meshopt_compression", "EXT_texture_webp"].includes(x),
    )
  ) {
    const doc = await io.read(input);
    for (const ext of doc.getRoot().listExtensionsUsed())
      if (
        ["EXT_meshopt_compression", "EXT_texture_webp"].includes(
          ext.extensionName,
        )
      )
        ext.dispose();
    for (const t of doc.getRoot().listTextures())
      if (t.getMimeType() === "image/webp")
        t.setImage(await sharp(t.getImage()!).png().toBuffer()).setMimeType(
          "image/png",
        );
    await io.write(file, doc);
  } else fs.copyFileSync(input, file);
  const cfg = {
    ...layout(p, src),
    autoOrient: !src.rotationDeg && !p.rotationDeg,
    category: p.category,
  };
  write(dir + "/config.json", cfg);
  const win = "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe";
  await run(env.BLENDER_BIN || (fs.existsSync(win) ? win : "blender"), [
    "-b",
    "--factory-startup",
    "--disable-autoexec",
    "-t",
    "2",
    "--python-exit-code",
    "1",
    "-P",
    "scripts/models/normalize.py",
    "--",
    file,
    dir + "/config.json",
    out,
  ]);
  await run(process.execPath, [
    "node_modules/@gltf-transform/cli/bin/cli.js",
    "optimize",
    out,
    opt,
    "--compress",
    "meshopt",
    "--texture-compress",
    "ktx2",
    "--texture-size",
    "2048",
    "--simplify",
    "false",
    "--flatten",
    "false",
    "--join",
    "false",
    "--instance",
    "false",
  ]);
  const original = await io.read(out);
  const doc = await io.read(opt),
    scene = doc.getRoot().listScenes()[0];
  for (const anchor of original.getRoot().listNodes()) {
    const name = anchor.getName();
    if (
      name.startsWith("MOUNT_") &&
      !doc
        .getRoot()
        .listNodes()
        .some((n) => n.getName() === name)
    ) {
      scene.addChild(
        doc
          .createNode(name)
          .setMatrix(anchor.getWorldMatrix())
          .setScale([1, 1, 1]),
      );
    }
  }
  for (const [key, coords] of Object.entries(p.mountsMm ?? {})) {
    const name = "MOUNT_" + key;
    if (
      !doc
        .getRoot()
        .listNodes()
        .some((n) => n.getName() === name)
    )
      scene.addChild(
        doc
          .createNode(name)
          .setTranslation(
            coords.map((v) => v / 1000) as [number, number, number],
          ),
      );
  }
  await io.write(dir + "/final.glb", doc);
  const check = await io.read(dir + "/final.glb");
  const { min, max } = getBounds(check.getRoot().listScenes()[0]);
  const actual = min.map((a, i) => (max[i] - a) * 1000);
  if (
    !actual.every(
      (v, i) => Number.isFinite(v) && Math.abs(v - cfg.size[i] * 1000) <= 0.5,
    )
  )
    throw Error("Out of tolerance " + actual);
  if (
    !check
      .getRoot()
      .listExtensionsUsed()
      .some((e) => e.extensionName === "EXT_meshopt_compression")
  )
    throw Error("Missing Meshopt compression");
  if (
    check
      .getRoot()
      .listTextures()
      .some((t) => t.getMimeType() !== "image/ktx2")
  )
    throw Error("Uncompressed texture");
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  replaceFile(dir + "/final.glb", dest);
  return actual.map((v) => +v.toFixed(3));
}
const args = process.argv.slice(2),
  arg = (k: string) =>
    args.includes(k) ? args[args.indexOf(k) + 1] : undefined;
const slug = arg("--slug"),
  limit = Number(arg("--limit") ?? Infinity);
const category = arg("--category");
const catalog: Seed[] = [
  ...read("src/data/catalog.json"),
  ...read("src/data/enriched.json"),
];
const repair = args.includes("--repair");
const rebuild = args.includes("--rebuild") || repair;
const profiles = args.includes("--profiles");
const neuralSingleDimms = args.includes("--neural-single-dimms");
if (profiles && env.IMAGE_TO_3D_PROVIDER !== "local")
  throw Error("Profiles require local mode");
const registered = new Set(
  read(registry)
    .filter((r: any) => fs.existsSync("public" + r.glbUrl))
    .map((r: any) => r.slug),
);
if (
  (args.includes("--slug") && !catalog.some((p) => p.slug === slug)) ||
  (args.includes("--limit") && (!Number.isSafeInteger(limit) || limit < 1))
)
  throw Error("Invalid --slug or --limit");
const history = read(state);
function priority(p: Seed) {
  const phase = history[p.slug]?.phase;
  if (phase === "failed") return 2;
  return phase && phase !== "ready" ? 0 : 1;
}
const { photoFile } = await import("./photos.mjs");
const localImages = new Set(fs.readdirSync(".model-work/photos"));
const inCache = (p: Seed) =>
  Number(
    localImages.has(
      path.basename(
        photoFile(p.imageUrls[0]?.replace(".256p.jpg", ".jpg") ?? ""),
      ),
    ),
  );
const queue = catalog
  .filter((p) => {
    if (!repair) return true;
    const file = "public/models/" + p.category + "/" + p.slug + ".license.json";
    if (!fs.existsSync(file)) return false;
    const meta = read(file);
    return (
      meta.author === "TripoSR local CPU" ||
      (meta.author === "Rigform mechanical reconstruction" &&
        meta.revision !== 2)
    );
  })
  .filter((p) => !category || p.category === category)
  .filter(
    (p) =>
      !neuralSingleDimms ||
      (p.category === "ram" &&
        "spec" in p &&
        typeof p.spec === "string" &&
        /^1 × /.test(p.spec) &&
        (/clear front view/.test(history[p.slug]?.error ?? "") ||
          history[p.slug]?.phase === "generating")),
  )
  .filter(
    (p) =>
      !profiles ||
      (p.category === "ram" &&
        p.slug.startsWith("ram-") &&
        (rebuild || history[p.slug]?.phase !== "failed")),
  )
  .filter(
    (p) => (!slug || slug === p.slug) && (rebuild || !registered.has(p.slug)),
  )
  .sort(
    (a, b) =>
      priority(a) - priority(b) ||
      (profiles
        ? inCache(b) - inCache(a) ||
          a.imageUrls[0].localeCompare(b.imageUrls[0])
        : 0),
  )
  .slice(0, limit);
const summary = { fetched: 0, generated: 0, failed: 0, resumed: 0 };
async function job(p: Seed) {
  if (
    !keys.includes(p.category) ||
    !/^[a-z0-9-]+$/.test(p.slug) ||
    p.dimsMm.length !== 3 ||
    !p.dimsMm.every((v) => Number.isFinite(v) && v > 0)
  )
    throw Error("Invalid seed");
  const dir = path.join(work, p.slug),
    url = "/models/" + p.category + "/" + p.slug + ".glb",
    dest = "public" + url;
  fs.mkdirSync(dir, { recursive: true });
  async function status(phase: string, error?: string) {
    await lock("registry", async () =>
      write(state, {
        ...read(state),
        [p.slug]: { phase, error, updatedAt: new Date().toISOString() },
      }),
    );
  }
  try {
    const disk = fs.statfsSync(work);
    if (disk.bavail * disk.bsize < 3 * 1024 ** 3)
      throw Error("Low disk space. Pausing imports.");
    if (
      !rebuild &&
      fs.existsSync(dest) &&
      read(registry).some((r: any) => r.slug === p.slug)
    ) {
      await status("ready");
      return;
    }
    await status("fetching");
    const metadata = dir + "/source.json";
    const cached =
      !repair &&
      !args.includes("--refresh-source") &&
      fs.existsSync(metadata) &&
      (env.IMAGE_TO_3D_PROVIDER !== "local" ||
        read(metadata).author !== "TripoSR local CPU") &&
      fs.existsSync(dir + "/source.glb");
    const src = cached ? read(metadata) : await acquire(p, dir, status);
    write(metadata, src);
    await status("normalizing");
    let measured: number[] = [];
    if (src.author === "Local DIMM profile reconstruction") {
      const key = createHash("sha256")
        .update(fs.readFileSync(dir + "/source.glb"))
        .update(JSON.stringify(p.dimsMm))
        .digest("hex");
      await lock("asset-" + key, async () => {
        const index = path.join(work, key + ".json");
        const match = fs.existsSync(index) ? read(index) : null;
        if (!rebuild && match && fs.existsSync(match.dest)) {
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          fs.copyFileSync(match.dest, dest);
          measured = match.measured;
        } else {
          measured = await normalize(p, src, dir, dest);
          write(index, { dest, measured });
        }
      });
      for (const file of ["input.glb", "normalized.glb", "optimized.glb"])
        fs.rmSync(path.join(dir, file), { force: true });
    } else measured = await normalize(p, src, dir, dest);
    const licenseUrl = url.replace(".glb", ".license.json");
    write("public" + licenseUrl, {
      ...src,
      slug: p.slug,
      changes: "Reoriented, scaled, pivot aligned and optimized",
      measuredXYZmm: measured,
    });
    await lock("registry", async () =>
      write(registry, [
        ...read(registry).filter((r: any) => r.slug !== p.slug),
        {
          slug: p.slug,
          category: p.category,
          name: p.name,
          brand: p.brand,
          glbUrl: url,
          licenseUrl,
          dimsMm: p.dimsMm,
          measuredXYZmm: measured,
        },
      ]),
    );
    await status("ready");
    if (cached) summary.resumed++;
    else if (src.generated) summary.generated++;
    else summary.fetched++;
    console.log("Ready", p.slug, measured);
  } catch (e: any) {
    summary.failed++;
    const msg = String(e.message).slice(-1200);
    console.error(p.slug, msg);
    await status("failed", msg);
  }
}
await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (queue.length) {
      const p = queue.shift()!;
      await lock(p.slug, async () => job(p));
    }
  }),
);
console.log(JSON.stringify(summary));
if (summary.failed) process.exitCode = 1;
