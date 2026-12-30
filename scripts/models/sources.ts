import fs from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
export type Seed = {
  slug: string;
  name: string;
  brand: string;
  category: string;
  dimsMm: number[];
  rotationDeg?: number[];
  mountsMm?: Record<string, number[]>;
  imageUrls: string[];
  mirror?: {
    url: string;
    author: string;
    source: string;
    license: string;
    rotationDeg: number[];
    pivotMm?: number[];
  };
};
const env = process.env;
async function request(url: string, opts: RequestInit = {}) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, {
        signal: AbortSignal.timeout(240000),
        ...opts,
      });
      if (r.ok) return r;
      if (
        (r.status < 500 && r.status !== 429) ||
        opts.method === "POST" ||
        i === 2
      )
        throw Error("HTTP " + r.status + " from " + new URL(url).hostname);
    } catch (e: any) {
      if (i === 2 || opts.method === "POST" || e.message.startsWith("HTTP"))
        throw e;
    }
    await wait(1000 * 2 ** i);
  }
}
function score(a: string, b: string) {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const grams = (s: string) =>
    new Set([...s.slice(1)].map((_, i) => s.slice(i, i + 2)));
  const x = grams(norm(a)),
    y = grams(norm(b));
  if ((a.match(/\d{3,}/g) ?? []).some((n) => !b.includes(n))) return 0;
  if (/\b(ti|super|xt|xtx)\b/i.test(b) && !/\b(ti|super|xt|xtx)\b/i.test(a))
    return 0;
  return (2 * [...x].filter((k) => y.has(k)).length) / (x.size + y.size);
}
export async function acquire(
  p: Seed,
  dir: string,
  status: (phase: string) => Promise<void>,
) {
  async function save(r: Response) {
    const b = Buffer.from(await r.arrayBuffer());
    if (b.toString("ascii", 0, 4) !== "glTF" || b.readUInt32LE(8) !== b.length)
      throw Error("Expected binary GLB");
    fs.writeFileSync(dir + "/source.glb", b);
  }
  const token = env.SKETCHFAB_API_TOKEN;
  if (token) {
    try {
      const api = async (s: string) =>
        (
          await request("https://api.sketchfab.com/v3/" + s, {
            headers: { Authorization: "Token " + token },
          })
        ).json();
      const q = p.brand + " " + p.name;
      const { results } = await api(
        "search?type=models&downloadable=true&q=" + encodeURIComponent(q),
      );
      for (const m of results.sort(
        (a: any, b: any) => b.likeCount - a.likeCount,
      )) {
        if (
          !["cc0", "by"].includes(m.license?.slug) ||
          Math.max(score(q, m.name), score(p.name, m.name)) < 0.7
        )
          continue;
        const d = await api("models/" + m.uid + "/download");
        if (!d.glb?.url) continue;
        await save(await request(d.glb.url));
        return {
          author: m.user.displayName,
          source: m.viewerUrl,
          license: m.license.slug,
          licenseUrl: m.license.url,
          title: m.name,
        };
      }
    } catch (err) {
      if (!p.mirror) throw err;
      console.warn(p.slug, "Sketchfab unavailable, trying attributed mirror");
    }
  }
  if (p.mirror && ["by", "cc0"].includes(p.mirror.license)) {
    await save(await request(p.mirror.url));
    return {
      ...p.mirror,
      licenseUrl:
        "https://creativecommons.org/" +
        (p.mirror.license === "by"
          ? "licenses/by/4.0/"
          : "publicdomain/zero/1.0/"),
    };
  }
  if(env.IMAGE_TO_3D_PROVIDER==="local" && p.imageUrls.length){
    await status("generating")
    const {localModel}=await import("./local.mjs")
    return localModel(p,dir)
  }
  if (!env.IMAGE_TO_3D_URL || !p.imageUrls.length)
    throw Error("Image worker URL and product images required");
  await status("generating");
  await save(await generate(p, env.IMAGE_TO_3D_URL));
  return {
    generated: true,
    author: env.IMAGE_TO_3D_PROVIDER || "generic",
    source: p.imageUrls,
    license: "Review image and generator terms",
  };
}

// The generic worker accepts all views. Vendor APIs below use one reference view.
export async function generate(p: Seed, url: string) {
  const provider = env.IMAGE_TO_3D_PROVIDER || "generic",
    token = env.IMAGE_TO_3D_TOKEN;
  const imageUrls = p.imageUrls.map(
    (s) => new URL(s, env.MODEL_IMAGE_BASE_URL || "http://127.0.0.1:3120").href,
  );
  const image = imageUrls[0];
  if (!["generic", "tripo", "replicate", "fal"].includes(provider))
    throw Error("Unsupported provider");
  if (
    provider !== "generic" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(image).hostname)
  )
    throw Error("Hosted generators need a public MODEL_IMAGE_BASE_URL");
  const payload = {
    generic: {
      imageUrls,
      slug: p.slug,
      dimsMm: p.dimsMm,
      category: p.category,
      format: "glb",
      texture: true,
    },
    tripo: {
      type: "image_to_model",
      file: { type: "image", url: image },
      texture: true,
      pbr: true,
    },
    replicate: {
      input: { [env.REPLICATE_IMAGE_KEY || "image"]: image },
      version: env.REPLICATE_VERSION || undefined,
    },
    fal: { image_url: image },
  }[provider];
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (token)
    headers.Authorization = (provider === "fal" ? "Key " : "Bearer ") + token;
  let response = await request(url, {
    method: "POST",
    redirect: "error",
    headers,
    body: JSON.stringify(payload),
  });
  const base = new URL(url);
  let poll = "",
    result = "";
  for (let i = 0; i < 180; i++) {
    if (!response.headers.get("content-type")?.includes("json"))
      return response;
    const job = await response.json(),
      data = job.data ?? job;
    const state = String(data.status ?? "").toLowerCase();
    if (
      job.code > 0 ||
      [
        "error",
        "failed",
        "cancelled",
        "canceled",
        "expired",
        "banned",
        "unknown",
      ].includes(state)
    )
      throw Error("Image worker rejected or failed the task");
    const out = data.output ?? (provider === "replicate" ? {} : data);
    const file =
      out.glbUrl ??
      out.glb_url ??
      out.model_glb ??
      out.model_mesh ??
      out.model_file ??
      out.pbr_model ??
      out.model ??
      out.glb ??
      (typeof out === "string"
        ? out
        : Array.isArray(out)
          ? out.find((x) => typeof x === "string" && /\.glb($|\?)/i.test(x))
          : undefined);
    const link = typeof file === "string" ? file : file?.url;
    if (link) {
      const target = new URL(link, base);
      if (!["https:", "http:"].includes(target.protocol))
        throw Error("Invalid asset URL");
      return request(target.href, {
        headers: target.origin === base.origin ? headers : {},
      });
    }
    result = data.response_url ?? result;
    poll =
      data.status_url ??
      data.urls?.get ??
      data.statusUrl ??
      (data.task_id
        ? url.replace(/\/$/, "") + "/" + encodeURIComponent(data.task_id)
        : poll);
    const done = ["completed", "succeeded", "success"].includes(state);
    const next = done ? result : poll;
    if (!next || new URL(next, base).origin !== base.origin)
      throw Error("Missing GLB or invalid worker status URL");
    if (!done) await wait(4000);
    response = await request(new URL(next, base).href, {
      headers,
      redirect: "error",
    });
  }
  throw Error("Image worker timed out");
}

