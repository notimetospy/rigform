import { factory } from "./shared";

export const FanFactory = factory("fan", ({ fan, box, m, light }, spec) => {
  fan(0, 0, 0, 120, 25, spec.preset === "infinity");
  for (const s of [-1, 1])
    box(s * 59, 0, -12, 2, 88, 6, light("edge") ?? m.trim);
});
