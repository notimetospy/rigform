import fs from "node:fs";
import { createHash } from "node:crypto";
const dir = ".model-work/exact/";
function read<T>(name: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(dir + name + ".json", "utf8"));
  } catch {
    return fallback;
  }
}
type Ready = { slug: string; glbUrl: string; source: string };
type Archive = {
  slug: string;
  category: string;
  kind: string;
  name: string;
  author: string;
  source: string;
  file: string;
  thumbFile?: string;
  sha256: string;
  uid?: string;
  license: string;
  originalTitle?: string;
  textures?: number;
  code?: string;
};
type Checked = { approved: Ready[]; held: { id: string; reason: string }[] };
type Candidate = {
  uid: string;
  title: string;
  source: string;
  author: string;
  license: string;
  slugs: string[];
  sha256: string;
};
const allowedFile =
  /^(?:public\/models\/[a-z0-9-]+|\.qa\/library\/[a-f0-9]{8}|\.model-work\/gallery\/ACF(?:AN|RE)\d{5}A|\.model-work\/exact\/[a-f0-9]{32})\.glb$/;
function collection(ready: Ready[], checked: Checked) {
  const rows = read<Archive[]>("../gallery/index", []).filter(
    (p) => allowedFile.test(p.file) && fs.existsSync(p.file),
  );
  const byId = new Set(rows.map((p) => p.uid));
  const hashes = new Set(rows.map((p) => p.sha256));
  for (const { id } of checked.held) {
    if (!/^[a-f0-9]{32}$/.test(id) || byId.has(id)) continue;
    const m = read<Candidate | null>(id, null);
    if (
      !m ||
      m.uid !== id ||
      !["by", "cc0"].includes(m.license) ||
      hashes.has(m.sha256) ||
      !/^https:\/\/(?:www\.)?sketchfab\.com\//.test(m.source) ||
      ready.some((r) => r.source === m.source)
    )
      continue;
    const category = m.slugs[0]?.replace(/^ref-/, "").split("-")[0];
    const file = dir + id + ".glb";
    if (!fs.existsSync(file)) continue;
    const cat = /^(gpu|mobo|ram|storage|cpu|case|psu|cooler|fan)$/.test(
      category,
    )
      ? category
      : /^(?:rtx|gtx|rx)\b/i.test(category)
        ? "gpu"
        : "other";
    rows.push({
      slug: "download-" + id,
      category: cat,
      name: m.title,
      source: m.source,
      author: m.author,
      kind: "download",
      license: m.license === "by" ? "CC BY 4.0" : "CC0",
      file,
      sha256: m.sha256,
      uid: id,
    });
    hashes.add(m.sha256);
  }
  return rows;
}
const safeImage =
  /^(?:public\/previews\/[a-z0-9-]+\.webp|\.qa\/library\/[a-f0-9]{8}\.png)$/;
function preview(p: Archive) {
  const rendered = "public/previews/" + p.slug + ".webp";
  if (fs.existsSync(rendered)) return rendered;
  if (p.thumbFile && safeImage.test(p.thumbFile) && fs.existsSync(p.thumbFile))
    return p.thumbFile;
}
const binary = (b: Buffer, type: string) =>
  new Response(new Uint8Array(b), {
    headers: {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=120",
    },
  });
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const status = read("status", { checked: 0, queries: 0, downloaded: 0 }),
    checked = read<Checked>("checked", { approved: [], held: [] });
  const rows = [
    ...read<Ready[]>("cad", []),
    ...read<Ready[]>("manufacturer", []),
    ...checked.approved,
  ]
    .filter(
      (p) =>
        /^\/models\/exact\/[a-z0-9-]+\.glb$/.test(p.glbUrl) &&
        fs.existsSync("public" + p.glbUrl),
    )
    .map((p) => ({
      ...p,
      phase: "ready",
      thumb: fs.existsSync("public/previews/" + p.slug + ".png")
        ? "/previews/" + p.slug + ".png"
        : undefined,
      glbUrl: "/api/parts/request?file=" + p.slug,
    }));
  const slug = params.get("file") || params.get("license");
  const missing = () => new Response(null, { status: 404 });
  // The existing build API only serves scale-checked entries, including direct requests.
  if (slug) {
    if (!rows.some((p) => p.slug === slug)) return missing();
    const license = params.has("license");
    const file =
      "public/models/exact/" + slug + (license ? ".license.json" : ".glb");
    if (!fs.existsSync(file)) return missing();
    return binary(
      fs.readFileSync(file),
      license ? "application/json" : "model/gltf-binary",
    );
  }
  const archive = collection(rows, checked);
  const id = params.get("inspect") || params.get("thumb");
  if (id) {
    const item = archive.find((p) => p.slug === id);
    if (!item) return missing();
    if (params.has("thumb")) {
      const pic = preview(item);
      if (!pic) return missing();
      return binary(
        fs.readFileSync(pic),
        pic.endsWith(".png") ? "image/png" : "image/webp",
      );
    }
    const b = fs.readFileSync(item.file);
    if (createHash("sha256").update(b).digest("hex") !== item.sha256)
      return missing();
    try {
      const d = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
      if (
        b.toString("ascii", 0, 4) !== "glTF" ||
        b.length !== b.readUInt32LE(8) ||
        !d.meshes?.length ||
        [...(d.buffers ?? []), ...(d.images ?? [])].some(
          (t) => t.uri && !t.uri.startsWith("data:"),
        )
      )
        return missing();
    } catch {
      return missing();
    }
    return binary(b, "model/gltf-binary");
  }
  const headers = {
    "Cache-Control": "no-store",
    "X-Library-Count": String(rows.length + archive.length),
    "X-Model-Setup":
      "Sketchfab " +
      status.checked +
      " / " +
      status.queries +
      " searches, " +
      status.downloaded +
      " downloads, " +
      checked.held.length +
      " held for review",
  };
  if (!params.has("library")) return Response.json(rows, { headers });
  const references = archive.map(({ file, sha256, thumbFile, ...p }) => ({
    ...p,
    inspectOnly: true,
    glbUrl: "/api/parts/request?inspect=" + p.slug,
    thumb: preview({ ...p, file, sha256, thumbFile })
      ? "/api/parts/request?thumb=" + p.slug
      : undefined,
  }));
  return Response.json([...rows, ...references], { headers });
}
export async function POST() {
  return Response.json(
    { message: "Automatic search only" },
    { status: 405, headers: { Allow: "GET" } },
  );
}
