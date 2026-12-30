import fs from "node:fs";
import { createHash } from "node:crypto";
import { assets, modelId, mappedIndices } from "../app/models.ts";
import { catalog, categories } from "../app/catalog.ts";
import { scans } from "../app/scans.ts";
import { credits } from "../app/credits.ts";
const dir = "assets/Model Vault/";
fs.mkdirSync(dir + "Models", { recursive: true });
const sources = {
  ...Object.fromEntries(
    [
      "cpu",
      "qcpu",
      "motherboard",
      "gpu",
      "ram",
      "qstorage",
      "cooler",
      "psu",
      "fan",
    ].map((key, i) => [key, credits[i]]),
  ),
  "o11-evo": {
    author: "Lian Li",
    title: "O11 Dynamic EVO",
    source: "https://lian-li.com/product/o11-dynamic-evo/",
  },
  ...scans,
};
const original = fs.readFileSync("assets/MODELS.md", "utf8");
for (const key of ["990-pro", "msi-trio", "t-force"]) {
  const line = original
    .split("\n")
    .find((s) => s.startsWith("- " + key + ".glb"));
  const [, title, source, author] = line.match(
    /\[(.*?)\]\((.*?)\) by (.*?)\. [A-Z]/,
  );
  sources[key] = { title, source, author };
}
const csv = [
  [
    "Category",
    "Product",
    "Specification",
    "Visual",
    "Example price USD",
    "Model ID",
    "Catalog index",
  ],
];
const coverage = [],
  index = [],
  queue = [];
const archive = JSON.parse(fs.readFileSync("public/reference.json"));
let matched = 0,
  total = 0;
for (const [i, row] of catalog.entries()) {
  const ids = Object.keys(assets).filter((k) => assets[k].slot === i);
  let count = 0;
  const gaps = new Map();
  for (const [j, p] of row.entries()) {
    const id = modelId(i, j);
    if (id) {
      count++;
      matched++;
    } else gaps.set(p[0], (gaps.get(p[0]) || 0) + 1);
    total++;
    csv.push([
      categories[i],
      p[0],
      p[2],
      id
        ? mappedIndices(id).length > 1
          ? "Shared 3D"
          : "Imported 3D"
        : "Approximate 3D",
      p[1] || "",
      id || "",
      j,
    ]);
  }
  coverage.push(
    "| " +
      [categories[i], row.length, ids.length, count, row.length - count].join(
        " | ",
      ) +
      " |",
  );
  queue.push(
    "## " + categories[i] + "\n",
    ...Array.from(gaps)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([p, n]) => "- [ ] " + p + " (" + n + " rows)"),
    "",
  );
  index.push("## " + categories[i] + "\n");
  for (const id of ids) {
    const d = sources[id],
      refs = mappedIndices(id),
      name = row[refs[0]][0] + (row[refs[0]][6] ? " " + row[refs[0]][6] : "");
    const hash = createHash("sha256")
      .update(fs.readFileSync("public/models/" + id + ".glb"))
      .digest("hex");
    const license =
      id === "o11-evo"
        ? "Manufacturer STEP. Redistribution permission unverified. Local review only."
        : "[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)";
    index.push(
      "- [[Models/" + id + "|" + name + "]] · " + refs.length + " selections",
    );
    const lines = [
      "# " + name,
      "",
      "[[Index]] · " + categories[i],
      "",
      "[Source model](" + d.source + ") · " + d.title + " by " + d.author,
      "",
      license,
      "",
      "[Preview](../../../public/previews/" +
        id +
        ".webp) · [GLB](../../../public/models/" +
        id +
        ".glb)",
      "",
      "Fitted and oriented for display. Some meshes have isolated components, assigned materials or additional mount hardware. Appearance and dimensions are approximate.",
      "",
      "SHA-256 " + hash,
      "",
      "## Linked selections",
      "",
      ...refs.map((j) => "- " + j + " · " + row[j][0] + " · " + row[j][2]),
    ];
    fs.writeFileSync(dir + "Models/" + id + ".md", lines.join("\n") + "\n");
  }
  index.push("");
}
for (const [i, n, s, p] of archive)
  csv.push([categories[i], n, s, "Reference only", p || "", "", ""]);
fs.writeFileSync(
  "assets/parts.csv",
  csv
    .map((r) =>
      r.map((cell) => '"' + String(cell).replaceAll('"', '""') + '"').join(","),
    )
    .join("\r\n") + "\r\n",
);
const intro = [
  "# Rigform model library",
  "",
  "[Open the gallery](http://127.0.0.1:3111/?build=founders&gallery=1) · [[Acquisition queue]] · [Catalog CSV](../parts.csv)",
  "",
  Object.keys(assets).length +
    " distinct GLBs cover " +
    matched +
    " of " +
    total +
    " selectable rows. " +
    (total - matched) +
    " use generated approximations. " +
    archive.length +
    " reference rows are separate.",
  "",
  "| Category | Selectable | Files | Linked | Approximate |",
  "|---|---:|---:|---:|---:|",
  ...coverage,
  "",
  "Many kit variants share a mesh. Linked rows include generic references. No accuracy certification is implied. New community files were sourced via [Objaverse](https://huggingface.co/datasets/allenai/objaverse). Individual notes link to the authors and original sources.",
  "",
  "Run node --experimental-strip-types scripts/model-vault.mjs to regenerate these reports from the app registry. Keep manual notes in separate files.",
  "",
];
fs.writeFileSync(dir + "Index.md", [...intro, ...index].join("\n"));
fs.writeFileSync(
  dir + "Acquisition queue.md",
  [
    "# Acquisition queue",
    "",
    "Up to 20 uncovered names per category, sorted by row count. Inspect each variant before mapping. A name can span unrelated hardware. Save research in separate notes.",
    "",
    "Prioritize cases, coolers and recent graphics cards. Record the source, redistribution terms, measurements and clearances. Check the isolated component from several angles, test a swap and capture a preview before adding it to the gallery.",
    "",
    ...queue,
  ].join("\n"),
);
let doc = fs
  .readFileSync("assets/CATALOG.md", "utf8")
  .replace(
    /with [\d,]+ selectable entries/,
    "with " + total.toLocaleString("en-US") + " selectable entries",
  )
  .replace(
    /The three case fan sets share a mesh\./,
    "See the [model vault](Model%20Vault/Index.md) for unique files and shared variants.",
  );
categories.forEach((n, i) => {
  doc = doc.replace(
    new RegExp("\\| " + n + " \\| [0-9]+ \\|"),
    "| " + n + " | " + catalog[i].length + " |",
  );
});
fs.writeFileSync("assets/CATALOG.md", doc);
console.log(intro.join("\n"));
