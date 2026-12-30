import fs from "node:fs";
import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { matches } from "./exact-match.mjs";
const dir = ".model-work/exact/",
  read = (f) => JSON.parse(fs.readFileSync(f));
if (process.argv.includes("--watch")) {
  const pid = dir + "validation.pid";
  if (fs.existsSync(pid)) {
    try {
      process.kill(Number(fs.readFileSync(pid)), 0);
      process.exit(0);
    } catch (e) {
      if (e.code !== "ESRCH") throw e;
    }
    fs.unlinkSync(pid);
  }
  fs.writeFileSync(pid, String(process.pid), { flag: "wx" });
  process.on("exit", () => fs.unlinkSync(pid));
}
const inventoryFile = ".model-work/inventory.json", seedFile = "src/data/catalog.json", evidence = dir + "verified-dimensions.json";
const index = dir + "checked.json";
let last = "";
do {
  const files = fs
    .readdirSync(dir)
    .filter((s) => /^[a-f0-9]{32}\.json$/.test(s));
  const signature = [inventoryFile, seedFile, evidence, ...files.flatMap(f=>[dir+f,dir+f.slice(0,32)+".glb"])].map(f=>f+":"+fs.statSync(f,{throwIfNoEntry:false})?.mtimeMs).join();
  if (last !== signature || !fs.existsSync(index)) {
    const lookup = new Map(read(inventoryFile).map(p=>[p.slug,p]));
    const reference = read(seedFile), records = fs.existsSync(evidence)?read(evidence):{};
    const approved = [],
      held = [];
    for (const f of files) {
      try {
        const m = read(dir + f),
          p = lookup.get(m.slugs[0]),
          verified = records[p?.slug],
          source = verified?.name === p?.name && verified?.spec === p?.spec && verified ? verified :
            ["verified","manufacturer"].includes(p?.quality) ? p :
            p?.quality === "seed" ? reference.find(x=>x.slug===p.slug) : null;
        // Never infer a SKU from a shared family, stretch a mesh, or promote a partial measurement.
        if (
          !source ||
          !p || !/^https:\/\//.test(source.source) ||
          !Array.isArray(source.dimsMm) || source.dimsMm.length !== 3 ||
          !source.dimsMm.every(v=>Number.isFinite(v) && v>0) ||
          m.uid !== f.slice(0,32) ||
          m.slugs.length !== 1 ||
          !matches(p, m.title) ||
          !["by", "cc0"].includes(m.license) ||
          /estimat|approxim|assum/i.test(source.note ?? "")
        )
          throw Error("Missing unique SKU or confirmed dimensions");
        const dims = [...source.dimsMm].sort((a, b) => a - b);
        if (
          !m.bounds ||
          m.bounds.length !== 3 ||
          !m.bounds
            .slice()
            .sort((a, b) => a - b)
            .every(
              (v, i) =>
                Number.isFinite(v) && v > 0 && Math.abs(v - dims[i]) <= 0.5,
            )
        )
          throw Error("Native dimensions do not match");
        const data = fs.readFileSync(dir + f.slice(0, 32) + ".glb");
        if (createHash("sha256").update(data).digest("hex") !== m.sha256)
          throw Error("Checksum mismatch");
        const json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)));
        if (
          !json.materials?.length ||
          !json.textures?.length ||
          json.animations?.length
        )
          throw Error("Needs appearance review");
        if (approved.some((a) => a.slug === p.slug)) continue;
        const file = "public/models/exact/" + p.slug;
        fs.writeFileSync(file + ".glb", data);
        fs.writeFileSync(file + ".license.json", JSON.stringify(m));
        approved.push({
          slug: p.slug,
          index: p.index,
          name: p.name,
          brand: p.brand,
          category: p.category,
          dimsMm: source.dimsMm,
          dimensionSource: source.source,
          glbUrl: "/" + file.slice(7) + ".glb",
          source: m.source,
          note:
            m.author +
            " · CC " +
            m.license.toUpperCase() +
            " · native dimensions checked · mounting unverified",
        });
      } catch (e) {
        held.push({ id: f.slice(0, 32), reason: e.message });
      }
    }
    fs.writeFileSync(index + ".tmp", JSON.stringify({ approved, held }));
    fs.renameSync(index + ".tmp", index);
    console.log({ approved: approved.length, held: held.length });
    last = signature;
  }
  if (!process.argv.includes("--watch")) break;
  await sleep(12000);
} while (true);
