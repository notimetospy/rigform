import { factory } from "./shared";
import { block } from "../parts/hardware";
export const RamFactory = factory("ram", ({ box, row, m, light }, spec) => {
  const tall = spec.preset === "performance",
    h = tall ? 38 : 26;
  box(0, 0, 0, 133, h + 6, 1.5, m.pcbBlack);
  row(134, block(0.71, 4, 1.7, 0.04), m.goldContacts, (o, i) =>
    o.position.set(-64 + i * 0.94 + (i >= 68 ? 2 : 0), -h / 2 - 0.9, 0),
  );
  for (const s of [-1, 1]) {
    box(0, 2, s * 2, 134, h - 3, 3, m.body, 1.2);
    box(0, 0, s * 3.6, 88, 9, 0.5, m.rubber);
    for (const side of [-1, 1])
      row(4, block(2.4, h * 0.58, 1), m.trim, (o, i) => {
        o.position.set(side * (46 + i * 4), 3, s * 3.7);
        o.rotation.z = side * -0.36;
      });
  }
  box(0, h / 2 + 3, 0, 130, tall ? 6 : 3, 5, light("edge") ?? m.trim, 1.4);
});
