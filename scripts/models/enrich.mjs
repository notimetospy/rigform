import fs from "node:fs";
import { createHash } from "node:crypto";
import { catalog } from "../../app/catalog.ts";

const work = ".model-work";
fs.mkdirSync(work, { recursive: true });
const file = work + "/pcparts.jsonl";
const base =
  "https://huggingface.co/datasets/Doshiba/pcpartpicker-parts-dataset";
const hash = "5e7c8a602951e085a298dc9fc0df72fce3bd190299e16bf7c13ea951d9d1d509";
function valid(b) {
  return createHash("sha256").update(b).digest("hex") === hash;
}
if (!fs.existsSync(file) || !valid(fs.readFileSync(file))) {
  const res = await fetch(base + "/resolve/main/pcpartpicker_parts.jsonl");
  const data = Buffer.from(await res.arrayBuffer());
  if (!valid(data))
    throw Error(
      "Product index changed or incomplete. Verify upstream checksum.",
    );
  fs.writeFileSync(file, data);
}
const tags = [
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
const kinds = [
  "case",
  "cpu",
  "motherboard",
  "video-card",
  "memory",
  "internal-hard-drive",
  "cpu-cooler",
  "power-supply",
  "case-fan",
];
const seeds = JSON.parse(fs.readFileSync("src/data/catalog.json"));
const norm = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replaceAll("α", "alpha")
    .replace(/[^a-z0-9]/g, "");
const capacity = (s) =>
  s.replace(/(\d+(?:\.\d+)?)\s*TB/i, (_, x) => Number(x) * 1000 + " GB");
function key(i, n) {
  return (
    i +
    "|" +
    norm(i === 5 ? capacity(n).replace(/\s*\d+(?:\.\d+)?\s*GB$/i, "") : n)
  );
}
const db = new Map();
for (const line of fs.readFileSync(file, "utf8").trim().split("\n")) {
  const p = JSON.parse(line),
    i = kinds.indexOf(p.category);
  if (
    i < 0 ||
    !p.image_url?.startsWith("https://") ||
    /no[-_]?image|placeholder/i.test(p.image_url)
  )
    continue;
  const k = key(i, p.name);
  if (!db.has(k)) db.set(k, []);
  db.get(k).push(p);
}
function matches(i, row, { specs: s }) {
  const [name, , detail] = row;
  const bits = detail.split(" · ").map(norm);
  const color = norm(s.Color);
  const has = (v) => !!v && bits.includes(norm(v));
  if ([0, 3, 4, 6, 7].includes(i) && color && !bits.includes(color))
    return false;
  switch (i) {
    case 1:
      return !s.TDP || Number.parseInt(s.TDP) === row[3];
    case 2:
      return (
        norm(s["Socket / CPU"]) === norm(row[3]) &&
        has(s["Form Factor"]?.replace("Micro ATX", "mATX")) &&
        (!row[5] || Number(s["Memory Slots"]) === row[5])
      );
    case 3:
      return has(s.Chipset) && has(s.Memory) && parseInt(s.Length) === row[4];
    case 4:
      return (
        has(s.Speed + " CL" + s["CAS Latency"]) &&
        has(s.Modules?.replace("x", "×")) &&
        parseInt(s.Modules) === row[4]
      );
    case 5:
      return (
        norm(s["Form Factor"]) === "m22280" &&
        has(capacity(s.Capacity || "")) &&
        /pcie/i.test(s.Interface)
      );
    case 6:
      return row[3] > 0 && parseInt(s["Radiator Size"]) === row[3];
    case 7:
      return parseInt(s.Wattage) === row[3] && s.Type === "ATX";
    default:
      return true;
  }
}
const corsair =
  "https://help.corsair.com/hc/en-us/articles/34381966388881-RAM-Memory-Module-Dimensions";
const sheets = [
  ["corsairvengeancelpx", 4, [135, 6.64, 33.53], corsair],
  ["corsairvengeancergbpro", 4, [138.3, 7.5, 51], corsair],
  ["corsairvengeancergbprosl", 4, [138.3, 7.5, 44.8], corsair],
  ["corsairvengeanceled", 4, [136, 7.5, 49], corsair],
  ["corsairvengeance", 5, [135, 7, 35], corsair],
  ["corsairvengeancergb", 5, [135, 8, 44], corsair],
  ["corsairdominatorplatinumrgb", 5, [135, 8, 56], corsair],
  ["corsairdominatortitaniumrgb", 5, [135.9, 7.7, 56.75], corsair],
  [
    "kingstonfurybeast",
    5,
    [133.35, 6.62, 34.9],
    "https://www.kingston.com/en/memory/gaming/kingston-fury-beast-ddr5-memory",
  ],
  ["teamgrouptcreateexpert", 5, [133, 7, 32], "expert"],
  ["teamgrouptforcedeltargb", 4, [147, 7, 49], "delta-rgb"],
  ["teamgrouptforcedeltargb", 5, [144.2, 7, 46.1], "delta-rgb"],
  ["teamgrouptforcevulcanz", 4, [140, 7, 32], "vulcan-z"],
  ["teamgrouptforcevulcan", 5, [140, 7.5, 32.7], "vulcan"],
];
function geometry(i, row) {
  const [name, , d] = row;
  if (i === 5) {
    const family = norm(capacity(name).replace(/\s*\d+(?:\.\d+)?\s*GB$/i, ""));
    const size = Number.parseInt(capacity(d));
    if (family === "kingstonnv3")
      return [
        [80, 22, 2.3],
        "family",
        "https://www.kingston.com/en/ssd/nv3-nvme-pcie-ssd",
      ];
    if (family === "kingstonnv2")
      return [
        [80, 22, 2.2],
        "family",
        "https://www.kingston.com/datasheets/snv2s_en.pdf",
      ];
    if (
      family === "kingstonkc3000" &&
      [512, 1000, 1024, 2000, 2048, 4000, 4096].includes(size)
    )
      return [
        [80, 22, size <= 1024 ? 2.21 : 3.5],
        "family",
        "https://www.kingston.com/datasheets/KC3000_en.pdf",
      ];
    if (family === "lexarnm790")
      return [
        [80, 22, 2.45],
        "family",
        "https://resources.lexar.com/download/1048/documents/14426/lexar-nm790-m-2-2280-ssd-setup-sheet-en-202410-1.pdf",
      ];
  }
  if (i === 4) {
    const family = norm(name.replace(/\s*\d+\s*GB$/i, ""));
    for (const [k, gen, dims, id] of sheets)
      if (family === k && gen === row[3])
        return [
          dims,
          "family",
          id.startsWith("https:")
            ? id
            : "https://images.teamgroupinc.com/products/memory/u-dimm/ddr" +
              gen +
              "/" +
              id +
              "/spec-sheet/" +
              id +
              "-en.pdf",
        ];
    if (family === "kingstonfurybeast" && row[3] === 4)
      return [
        [133.35, 7.2, 34],
        "family",
        "https://www.kingston.com/dataSheets/KF436C17BBK2_16.pdf",
      ];
  }
  if (i === 0 && name === "NZXT H9 Flow")
    return [
      [466, 290, 495],
      "family",
      "https://support.nzxt.com/hc/en-us/articles/37840024628891-H9-2023-Series-Specs",
    ];
  const known = [[], [], [], [row[4], null, null], [], [], [], [], []][i];
  if (known.length) return [known, "partial", "app/catalog.ts"];
  const standard = [
    null,
    null,
    d.includes("mATX") ? [244, 244, null] : [305, 244, null],
    null,
    [133.35, null, null],
    [80, 22, null],
    null,
    [null, 150, 86],
    [120, 120, null],
  ][i];
  return [
    standard ?? [null, null, null],
    standard ? "nominal" : "missing",
    "app/catalog.ts",
  ];
}
const rows = [],
  ready = [],
  report = {};
for (const [i, list] of catalog.entries()) {
  const category = tags[i];
  const count = (report[category] = {
    total: list.length,
    images: 0,
    complete: 0,
    paired: 0,
  });
  for (const [index, row] of list.entries()) {
    const [name, , spec] = row;
    const seed = seeds.find(
      (p) => p.category === category && p.index === index,
    );
    const options = (db.get(key(i, name)) ?? []).filter((p) =>
      matches(i, row, p),
    );
    const unique =
      new Set(options.map((p) => p.image_url)).size === 1 ? options[0] : null;
    const [dimsMm, quality, source] = seed
      ? [seed.dimsMm, "seed", seed.source]
      : geometry(i, row);
    const slug =
      seed?.slug ?? category + "-" + index + "-" + norm(name).slice(0, 55);
    const imageUrls = seed?.imageUrls ?? (unique ? [unique.image_url] : []);
    const part = {
      slug,
      index,
      name,
      category,
      brand: seed?.brand ?? unique?.brand ?? name.split(" ")[0],
      spec,
      dimsMm,
      quality,
      source,
      imageUrls,
      imageSource: unique?.url,
      alternatives: options.length,
    };
    rows.push(part);
    if (imageUrls.length) count.images++;
    if (dimsMm.every(Boolean)) count.complete++;
    if (imageUrls.length && dimsMm.every(Boolean)) {
      count.paired++;
      if (!seed)
        ready.push({
          ...part,
          note:
            "Approximation from a product image and family dimensions. " + spec,
        });
    }
  }
}
function write(file, data) {
  fs.writeFileSync(file + ".tmp", JSON.stringify(data) + "\n");
  fs.renameSync(file + ".tmp", file);
}
write(work + "/inventory.json", rows);
(await import("./profiles.mjs")).publish(rows);
write("src/data/enriched.json", ready);
const summary = {
  source: base,
  rows: rows.length,
  images: rows.filter((p) => p.imageUrls.length).length,
  complete: rows.filter((p) => p.dimsMm.every(Boolean)).length,
  paired: ready.length + seeds.length,
  report,
};
fs.writeFileSync(
  "assets/model-coverage.json",
  JSON.stringify(summary, null, 2) + "\n",
);
console.table(report);
console.log({ ...summary, report: undefined });
