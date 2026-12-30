export const presets = {
  gpu: ["single", "dual", "triple"],
  mobo: ["atx", "micro-atx", "mini-itx"],
  case: ["panoramic", "mesh"],
  ram: ["performance", "low-profile"],
  cpu: ["am5", "lga"],
  cooler: ["tower", "dual-tower", "radiator"],
  psu: ["modular", "fixed"],
  storage: ["m2", "sata"],
  fan: ["axial", "infinity"],
  cable: ["pcie", "atx"],
} as const;
export type Kind = keyof typeof presets;
export type Visual<K extends Kind> = {
  kind: K;
  dimensionsMm: { length: number; thickness: number; height: number };
  preset: (typeof presets)[K][number];
  colors: { body: string; trim: string };
  rgbZones: { zone: "rings" | "edge"; color: string; intensity?: number }[];
  label?: string;
  slots?: number;
  textureUrl?: string;
  heroGlbUrl?: string;
  heroRotationDeg?: [number, number, number];
};
export type PartVisualSpec = { [K in Kind]: Visual<K> }[Kind];
export function validateSpec(value: unknown): PartVisualSpec {
  const s = value as PartVisualSpec;
  if (
    !s ||
    !Object.hasOwn(presets, s.kind) ||
    !(presets[s.kind] as readonly string[]).includes(s.preset)
  )
    throw Error("Choose a known part and matching preset.");
  const { length, thickness, height } = s.dimensionsMm ?? {};
  if (
    ![length, thickness, height].every(
      (x) => Number.isFinite(x) && x >= 1 && x <= 1500,
    )
  )
    throw Error("Dimensions must be between 1 and 1500 mm.");
  if (s.kind === "gpu" && (length < 120 || thickness < 18 || height < 60))
    throw Error("GPU minimum is 120 × 18 × 60 mm.");
  const color = (v: string) =>
    typeof v === "string" && /^#[a-f0-9]{6}$/i.test(v);
  if (!color(s.colors?.body) || !color(s.colors?.trim))
    throw Error("Body and trim need six-digit hex colors.");
  if (
    !Array.isArray(s.rgbZones) ||
    s.rgbZones.length > 2 ||
    s.rgbZones.some(
      (z) =>
        !z ||
        !["rings", "edge"].includes(z.zone) ||
        !color(z.color) ||
        (z.intensity !== undefined &&
          (!Number.isFinite(z.intensity) ||
            z.intensity < 0 ||
            z.intensity > 10)),
    ) ||
    new Set(s.rgbZones.map((z) => z.zone)).size !== s.rgbZones.length
  )
    throw Error(
      "Use unique rings or edge zones with a hex color and intensity from 0 to 10.",
    );
  for (const url of [s.textureUrl, s.heroGlbUrl])
    if (
      url !== undefined &&
      (typeof url !== "string" || !/^(?:\/(?!\/)|https?:\/\/)/.test(url))
    )
      throw Error("Use a root-relative or HTTP asset URL.");
  if (
    s.heroRotationDeg !== undefined &&
    (!Array.isArray(s.heroRotationDeg) ||
      s.heroRotationDeg.length !== 3 ||
      !s.heroRotationDeg.every(Number.isFinite))
  )
    throw Error("Rotation requires three angles in degrees.");
  return s;
}
