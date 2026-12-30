import * as T from "three";
import type { visualMaterials } from "../materials";
import { mesh } from "../parts/hardware";
export function printMark(
  group: T.Group,
  m: ReturnType<typeof visualMaterials>,
  label: string | undefined,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  light = true,
  rx = 0,
  rz = 0,
) {
  if (!label || typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = light ? "#eff5fa" : "#121821";
  ctx.font = "italic 900 98px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label.toUpperCase(), 384, 69, 735);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const mark = mesh(
    group,
    new T.PlaneGeometry(w, h),
    m.decal(map),
    x,
    y,
    z,
    "Silkscreen",
  );
  mark.rotation.set(rx, 0, rz);
}
