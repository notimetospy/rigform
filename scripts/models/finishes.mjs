import fs from "node:fs";
import sharp from "sharp";
import { setTimeout as wait } from "node:timers/promises";
import { photo } from "./photos.mjs";
const dir = ".model-work/",
  state = dir + "finishes.json";
const finishes = fs.existsSync(state) ? JSON.parse(fs.readFileSync(state)) : {};
const rows = JSON.parse(fs.readFileSync(dir + "inventory.json"));
const file = "public/model-finishes.json";
const priority = ["case", "gpu", "mobo"];
const queue = priority
  .flatMap((k) =>
    rows.filter(
      (p) => p.category === k && p.imageUrls.length && !finishes[p.slug],
    ),
  )
  .sort((a, b) => a.index - b.index);
function save() {
  for (const path of [state, file]) {
    fs.writeFileSync(path + ".tmp", JSON.stringify(finishes));
    fs.renameSync(path + ".tmp", path);
  }
  console.log({ processed: Object.keys(finishes).length, left: queue.length });
}
// Sample repeated accent tones. Exclude neutral backgrounds, hotspots and deep shadows.
async function analyze(p) {
  const url = p.imageUrls[0];
  const input = await photo(url);
  const rgb = await sharp(input)
    .resize(96, 96, { fit: "contain", background: "white" })
    .flatten({ background: "white" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer();
  let n = 0;
  const bins = new Map();
  for (let i = 0; i < rgb.length; i += 3) {
    const pixel = rgb.subarray(i, i + 3),
      hi = Math.max(...pixel),
      lo = Math.min(...pixel);
    if (lo > 225 || hi < 24) continue;
    n++;
    if (hi - lo < 48 || hi < 95) continue;
    const key = [...pixel].map((v) => Math.floor(v / 48)).join("");
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    for (let j = 0; j < 3; j++) bin[j] += pixel[j];
    bin[3]++;
    bins.set(key, bin);
  }
  const best = [...bins.values()].sort((a, b) => b[3] - a[3])[0];
  const trim =
    best && best[3] > Math.max(22, n * 0.012)
      ? "#" +
        best
          .slice(0, 3)
          .map((v) =>
            Math.round(v / best[3])
              .toString(16)
              .padStart(2, "0"),
          )
          .join("")
      : undefined;
  return { trim, url };
}
let count = 0,
  failed = 0;
await Promise.all(
  [1, 2].map(async () => {
    while (queue.length) {
      const disk = fs.statfsSync(dir);
      if (disk.bavail * disk.bsize < 5 * 1024 ** 3) break;
      const p = queue.shift();
      try {
        finishes[p.slug] = await analyze(p);
        if (++count % 10 === 0) save();
      } catch (e) {
        failed++;
        console.error(p.slug, e.message);
      }
      await wait(700);
    }
  }),
);
save();
console.log({ count, failed });
