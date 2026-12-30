import * as T from "three";
import type { PartVisualSpec } from "./factories/spec";
import type { Mounts } from "./PartModel";
export function profilePlacement(spec: PartVisualSpec) {
  const { length: x, thickness: y, height: z } = spec.dimensionsMm;
  const mounts: Mounts = new Map();
  function anchor(name: string, a: number, b: number, c: number) {
    mounts.set(
      name,
      new T.Matrix4().makeTranslation(a / 1000, b / 1000, c / 1000),
    );
  }
  const offset = new T.Vector3(0, 0, z / 2),
    rotation = new T.Quaternion();
  switch (spec.kind) {
    case "mobo": {
      const cx = spec.preset === "mini-itx" ? -7 : 5;
      anchor("CPU", cx, y / 2 - 74, 9.8);
      anchor("COOLER", cx, y / 2 - 74, 14.3);
      anchor("RAM", x / 2 - 33, y / 2 - 77, 7);
      anchor("GPU", -x / 2 + 78, y / 2 - 155, 5.8);
      anchor("STORAGE", -x / 2 + 82, y / 2 - 134, 12.8);
      break;
    }
    case "case": {
      offset.set(0, 0, 0);
      const tray = -z * 0.188;
      anchor("MOBO", -x * 0.48 + 122, -5, tray + 5);
      anchor("PSU", -x * 0.48, -y * 0.21, -z * 0.33);
      anchor("FAN", x * 0.313, 0, -z * 0.18);
      anchor("COOLER", 0, y * 0.46, z * 0.19);
      break;
    }
    case "gpu":
      offset.set(x / 2 - Math.min(41, x - 88) - 42, 4 - y / 2, z / 2);
      break;
    case "ram":
      rotation.set(0.5, 0.5, 0.5, 0.5);
      offset.set(0, 0, y / 2);
      break;
    case "psu":
      offset.set(x / 2, 0, 0);
      break;
    case "cooler":
      rotation.setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2);
      if (spec.preset === "radiator") offset.set(0, -z / 2, 0);
      else offset.set(0, 0, y / 2);
      break;
  }
  return { offset: offset.multiplyScalar(0.001), rotation, mounts };
}
