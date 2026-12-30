import fs from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { setTimeout as wait } from "node:timers/promises";
const dir = ".model-work/official/";
fs.mkdirSync(dir, { recursive: true });
const hash = (b) => createHash("sha256").update(b).digest("hex");
async function get(url) {
  if (new URL(url).origin !== "https://www.arctic.de")
    throw Error("Unexpected host");
  const r = await fetch(url, { signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw Error("HTTP " + r.status);
  return Buffer.from(await r.arrayBuffer());
}
const site = fs.readFileSync(".qa/arctic.xml", "utf8").match(/<loc>([^<]+)/)[1];
const data = await get(site);
const siteMap = (data[0] === 31 ? gunzipSync(data) : data).toString();
const urls = [
  ...siteMap
    .replaceAll("https://www.arctic.de/", "https://www.arctic.de/en/")
    .matchAll(/https:\/\/www\.arctic\.de\/en\/[^"<>\s]+\/ACF(?:AN|RE)\d{5}A/g),
].map((m) => m[0]);
const links = [...new Set(urls)];
console.log("Fan / cooler links", links.length, links.slice(0, 1));
fs.writeFileSync(dir + "links.json", JSON.stringify(links));
const targets = fs
  .readdirSync(".qa/library")
  .filter((f) => /^ac(fan|fre).*glb/.test(f))
  .map((f) => f.split(".")[0].toUpperCase());
targets.push("ACFRE00180A");
const db = fs.existsSync(dir + "sources.json")
  ? JSON.parse(fs.readFileSync(dir + "sources.json"))
  : {};
for (const code of targets) {
  const url =
    links.find((l) => l.endsWith(code)) ||
    {
      ACFAN00305A: "https://www.arctic.de/en/P12-Pro/ACFAN00305A",
      ACFAN00309A: "https://www.arctic.de/en/P12-Pro-A-RGB/ACFAN00309A",
      ACFRE00180A:
        "https://www.arctic.de/en/Liquid-Freezer-III-Pro-360/ACFRE00180A",
    }[code];
  if (!url || db[code]) continue;
  try {
    const page = (await get(url)).toString();
    const tag = page.match(/<model-viewer[\s\S]*?>/i)?.[0];
    const src = tag?.match(/src="([^"]+\.glb)"/i)?.[1];
    if (!src) {
      console.log(code, "no GLB");
      continue;
    }
    const name =
      tag.match(/alt="([^"]+)"/)?.[1]?.replace(/3D[- ]Modell?\s*\|\s*/i, "") ||
      url.split("/")[4];
    const b = await get(src);
    if (b.toString("ascii", 0, 4) !== "glTF" || b.length !== b.readUInt32LE(8))
      continue;
    const file =
      ".qa/library/" +
      (code === "ACFRE00180A" ? "pro" : code.toLowerCase()) +
      ".glb";
    const same = fs.existsSync(file) && hash(fs.readFileSync(file)) === hash(b);
    if (!same) fs.writeFileSync(dir + code + ".glb", b);
    const spec = page
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .match(/Dimensions\s*.{0,70}/gi)
      ?.slice(-1)[0];
    db[code] = {
      name,
      url,
      src,
      sha256: hash(b),
      spec,
      file: same ? file : dir + code + ".glb",
    };
    fs.writeFileSync(dir + "sources.json", JSON.stringify(db, null, 2));
    console.log(code, name, same, spec);
  } catch (e) {
    console.log(code, e.message.slice(0, 90));
  }
  await wait(450);
}
