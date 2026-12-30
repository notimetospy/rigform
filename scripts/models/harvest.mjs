import fs from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { createHash } from "node:crypto";
import { license, matches, query } from "./exact-match.mjs";
import { NodeIO, getBounds } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
if (fs.existsSync(".env")) process.loadEnvFile(".env");
const token = process.env.SKETCHFAB_API_TOKEN?.trim();
if (!token) throw Error("Sketchfab token missing");
const dir = ".model-work/exact/",
  state = dir + "search.json",
  pid = dir + "search.pid";
fs.mkdirSync(dir, { recursive: true });
if (fs.existsSync(pid)) {
  try {
    process.kill(Number(fs.readFileSync(pid)), 0);
    console.log("Search already running");
    process.exit(0);
  } catch (e) {
    if (e.code !== "ESRCH") throw e;
  }
  fs.unlinkSync(pid);
}
fs.writeFileSync(pid, String(process.pid), { flag: "wx" });
process.on("exit", () => {
  if (Number(fs.readFileSync(pid)) === process.pid) fs.unlinkSync(pid);
});
const read = (f) => JSON.parse(fs.readFileSync(f)),
  save = (f, data) => {
    fs.writeFileSync(f + ".tmp", JSON.stringify(data));
    fs.renameSync(f + ".tmp", f);
  };
const history = fs.existsSync(state) ? read(state) : {};
const rows = read(".model-work/inventory.json");
const jobs = new Map();
for (const cat of [
  "case",
  "gpu",
  "mobo",
  "cpu",
  "storage",
  "ram",
  "cooler",
  "psu",
  "fan",
]) {
  for (const row of rows.filter((p) => p.category === cat)) {
    const q = query(row);
    if (!jobs.has(q)) jobs.set(q, []);
    jobs.get(q).push(row);
    if (
      cat === "gpu" &&
      !row.name.toLowerCase().includes(q.toLowerCase()) &&
      !/^(?:Radeon|GeForce|Intel Arc) /i.test(row.name)
    ) {
      const precise = row.name + " " + q;
      if (!jobs.has(precise)) jobs.set(precise, []);
      jobs.get(precise).push(row);
    }
  }
}
// Reference names are search leads, never selectable SKUs or dimension evidence.
const refs=dir+"reference-cases.json";
if (fs.existsSync(refs)) {
  const names=new Set([...jobs.keys()].map(q=>q.toLowerCase()));
  for (const p of read(refs)) {
    if (!names.has(p.name.toLowerCase())) jobs.set(p.name,[p]);
  }
}
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });
async function api(endpoint) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch("https://api.sketchfab.com/v3/" + endpoint, {
      headers: { Authorization: "Token " + token },
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
    if (r.ok) return r.json();
    if (
      r.status === 401 ||
      (r.status === 403 && !endpoint.endsWith("/download"))
    )
      throw Error("Authorization " + r.status);
    if (r.status === 429 || r.status >= 500) {
      const after=r.headers.get("retry-after");
      const seconds=Math.ceil(Math.max(2 ** i * 15, Number(after) || (Date.parse(after)-Date.now())/1000 || 0));
      console.warn("API",r.status,"resting until",new Date(Date.now()+seconds*1000).toISOString());
      report({retryAfter:Date.now()+seconds*1000,reason:"API "+r.status});
      await sleep(seconds*1000);
      continue;
    }
    throw Error("API " + r.status);
  }
  throw Error("Rate limited");
}
async function collect(m, parts) {
  if (!/^[a-f0-9]{32}$/.test(m.uid)) return;
  const base = dir + m.uid;
  if (fs.existsSync(base + ".json") && fs.existsSync(base + ".glb")) return;
  const { glb } = await api("models/" + m.uid + "/download").catch((e) => {
    if (e.message === "API 403") return {};
    throw e;
  });
  if (!glb?.url || !glb.url.startsWith("https://") || glb.size > 160000000)
    return;
  const response = await fetch(glb.url, {
    signal: AbortSignal.timeout(180000),
  });
  if (!response.ok) throw Error("Asset " + response.status);
  const chunks = [];
  let n = 0;
  for await (const chunk of response.body) {
    n += chunk.length;
    if (n > 160000000) throw Error("Size limit");
    chunks.push(chunk);
  }
  const b = Buffer.concat(chunks);
  if (b.toString("ascii", 0, 4) !== "glTF" || b.readUInt32LE(8) !== n)
    throw Error("Malformed GLB");
  const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  if (
    [...(json.buffers ?? []), ...(json.images ?? [])].some(
      (t) => t.uri && !t.uri.startsWith("data:"),
    )
  )
    throw Error("External reference");
  let bounds = null;
  try {
    const doc = await io.readBinary(b);
    const { min, max } = getBounds(doc.getRoot().listScenes()[0]);
    bounds = max.map((v, i) => (v - min[i]) * 1000);
  } catch {}
  const meta = {
    title: m.name,
    author: m.user.displayName,
    source: m.viewerUrl,
    license: license(m),
    uid: m.uid,
    slugs: parts.map((p) => p.slug),
    bounds,
    sha256: createHash("sha256").update(b).digest("hex"),
  };
  fs.writeFileSync(base + ".glb", b);
  save(base + ".json", meta);
  console.log("Downloaded", m.name, bounds);
}
const priority = (q) => {
  const p = jobs.get(q)[0];
  return ["RTX 5090", "O11", "ASUS ROG Strix B550-F Gaming"].includes(q)
    ? -1
    : ["case", "gpu", "mobo"].includes(p.category)
      ? p.reference ? p.index * 2 : p.index
      : 5000 + p.index;
};
const queue = [...jobs.keys()].sort((a, b) => priority(a) - priority(b));
let last = 0;
function report(extra={}) {
  const list = Object.values(history);
  save(state, history);
  save(dir + "status.json", {
    ...extra,
    queries: queue.length,
    checked: list.filter((x) => x.ok).length,
    downloaded: fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(".glb") && f.length === 36).length,
    updated: Date.now(),
  });
}
const priorStatus=fs.existsSync(dir+"status.json")?read(dir+"status.json"):{};
if(priorStatus.retryAfter>Date.now()) await sleep(priorStatus.retryAfter-Date.now());
report();
do {
  for (const q of queue) {
    if (
      history[q] &&
      Date.now() - history[q].at < (history[q].ok ? 7 * 86400000 : 3600000)
    )
      continue;
    const disk = fs.statfsSync(dir);
    if (disk.bavail * disk.bsize < 6 * 1024 ** 3) {
      console.log("Disk reserve");
      break;
    }
    try {
      const { results } = await api(
        "search?type=models&downloadable=true&count=24&q=" +
          encodeURIComponent(q),
      );
      const hits = [];
      for (const m of results.sort((a, b) => b.likeCount - a.likeCount)) {
        if (!license(m) || !m.isDownloadable || m.isAgeRestricted) continue;
        const parts = jobs.get(q).filter((p) => matches(p, m.name));
        if (!parts.length) continue;
        await collect(m, parts);
        hits.push(m.uid);
        if (hits.length >= 3) break;
      }
      history[q] = { at: Date.now(), ok: true, hits };
      console.log(q, hits.length);
    } catch (e) {
      console.warn(q, e.message.split("https:")[0].slice(0, 70));
      history[q] = { at: Date.now(), ok: false };
      if (e.message.startsWith("Authorization")) {
        report();
        process.exit(1);
      }
    }
    if (++last % 4 === 0 || last === 1 || history[q].hits?.length) report();
    await sleep(7000);
  }
  report();
  if (!process.argv.includes("--watch")) break;
  await sleep(3600000);
} while (true);
