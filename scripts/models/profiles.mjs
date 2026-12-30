import fs from "node:fs";
import { pathToFileURL } from "node:url";
// Physical catalogue axes are L,W,H. Drawing axes follow each factory.
export function profile({
  category: k,
  name,
  brand,
  spec,
  dimsMm,
  index,
  slug,
}) {
  const t = name + " " + spec,
    [l, w, h] = dimsMm,
    size = Number(spec.match(/(\d+) mm/)?.[1]);
  const liquid = /Liquid/i.test(t),
    large = /4090|5090|4080|5080|7900 XTX/.test(t);
  const g = Math.max(120, l || size || 260),
    f = l || size || 120;
  const mini = /itx/i.test(spec),
    micro = /matx|micro/i.test(spec),
    slim = /low profile|LPX/i.test(t);
  const m2 = /M\.2|NVMe/i.test(spec),
    sfx = /SFX/i.test(t);
  const radiator = [120, 140, 240, 280, 360, 420, 480].includes(size)
    ? size
    : 360;
  const [preset, xyz] = {
    case: [
      index === 2 ? "mesh" : "panoramic",
      l
        ? [l, h, w]
        : index === 2
          ? [370, 395, 220]
          : /XL/.test(name)
            ? [522, 532, 304]
            : /COMPACT/.test(name)
              ? [447, 446, 288]
              : [478, 471, 290],
    ],
    gpu: [
      g < 185
        ? "single"
        : g < 280 || /dual|ventus 2x|twin|founders/i.test(t)
          ? "dual"
          : "triple",
      [
        g,
        h || (large ? 65 : g >= 280 ? 52 : 40),
        w || (large ? 145 : g >= 280 ? 130 : 112),
      ],
    ],
    mobo: [
      mini ? "mini-itx" : micro ? "micro-atx" : "atx",
      [mini ? 170 : w || 244, mini ? 170 : l || (micro ? 244 : 305), 34.8],
    ],
    cpu: [
      /AMD|AM[45]/i.test(t) ? "am5" : "lga",
      [
        l || (/LGA/.test(t) ? 37.5 : 40),
        w || (/LGA1[78]/.test(t) ? 45 : 40),
        h || 4.5,
      ],
    ],
    ram: [
      slim ? "low-profile" : "performance",
      [l || 133.35, h || (slim ? 32 : 42), w || 7],
    ],
    storage: [
      m2 ? "m2" : "sata",
      m2
        ? [l || 80, w || 22, h || 2.5]
        : /3\.5-inch/.test(spec)
          ? [147, 101.6, 26.1]
          : [100, 70, 7],
    ],
    cooler: liquid
      ? ["radiator", [radiator + 30, radiator % 140 === 0 ? 140 : 120, 53]]
      : [
          /dual|phantom|assassin|D15/i.test(t) ? "dual-tower" : "tower",
          [125, size || 155, 110],
        ],
    psu: [
      /non.modular/i.test(t) ? "fixed" : "modular",
      [l || (sfx ? 100 : 160), w || (sfx ? 125 : 150), h || (sfx ? 63.5 : 86)],
    ],
    fan: [/inf/i.test(t) ? "infinity" : "axial", [f, f, h || 25]],
  }[k];
  const white = /white|snow|ice\b|blanc/i.test(t);
  const trim = /red\b|republic of gamers|rog strix|gaming x/i.test(t)
    ? "#c63c42"
    : /golden|proart/i.test(t)
      ? "#d5ae76"
      : /blue/i.test(t)
        ? "#3a80cb"
        : /pink/i.test(t)
          ? "#ed98b8"
          : white
            ? "#9daabb"
            : "#98a5b8";
  const body =
    k === "cpu"
      ? "#225147"
      : white
        ? "#edf2f6"
        : /silver/i.test(t)
          ? "#a2abb6"
          : "#272d37";
  const rgb = /rgb|sl-inf|aorus master|rog strix/i.test(t);
  const zones = rgb
    ? [
        {
          zone: k === "fan" || liquid ? "rings" : "edge",
          color: white ? "#86dcff" : "#50cfff",
          intensity: 3,
        },
      ]
    : [];
  const [length, thickness, height] = xyz;
  if (!xyz.every((x) => x >= 1 && x <= 1500)) throw Error(slug + xyz);
  return {
    slug,
    category: k,
    index,
    name,
    brand,
    detail: spec,
    dimsMm: xyz,
    phase: "preview",
    glbUrl: "",
    visual: {
      kind: k,
      preset,
      dimensionsMm: { length, thickness, height },
      colors: { body, trim },
      rgbZones: zones,
      label:
        k === "gpu"
          ? [
              brand,
              t.match(/(?:RTX|GTX|RX)\s*\d+(?:\s*(?:Ti|XTX?|SUPER))?/i)?.[0],
            ]
              .filter(Boolean)
              .join(" · ")
          : brand,
      slots: /2 DIMMs/.test(spec) ? 2 : 4,
    },
    clearance: k === "case" ? size : undefined,
  };
}
export function publish(rows) {
  const priority = [
    "case",
    "gpu",
    "mobo",
    "ram",
    "storage",
    "cpu",
    "cooler",
    "psu",
    "fan",
  ];
  const data = rows
    .map(profile)
    .sort(
      (a, b) => priority.indexOf(a.category) - priority.indexOf(b.category),
    );
  if (new Set(data.map((x) => x.slug)).size !== data.length)
    throw Error("Duplicate part identifiers");
  const path = "public/model-profiles.json";
  fs.writeFileSync(path + ".tmp", JSON.stringify(data));
  fs.renameSync(path + ".tmp", path);
  console.log("Local visual profiles", data.length);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  publish(JSON.parse(fs.readFileSync(".model-work/inventory.json", "utf8")));
