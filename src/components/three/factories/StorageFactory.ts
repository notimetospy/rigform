import { factory } from "./shared";
import { block } from "../parts/hardware";
export const StorageFactory = factory(
  "storage",
  ({ box, row, m, disc, light }, spec) => {
    if (spec.preset === "sata") {
      box(0, 0, 0, 100, 70, 7, m.body, 2);
      box(0, 0, 3.55, 87, 56, 0.3, m.trim);
      box(0, 0, 3.8, 84, 53, 0.3, m.body);
      box(0, -14, 4, 43, 2, 0.25, light("edge") ?? m.trim);
      row(22, block(0.9, 4, 0.9), m.goldContacts, (o, i) =>
        o.position.set(-32 + i * 1.5, -34, 0),
      );
    } else {
      box(0, 0, 0, 80, 22, 0.86, m.pcbBlack);
      row(4, block(14, 17, 1.2), m.rubber, (o, i) =>
        o.position.set(-26 + i * 16, 0, 1),
      );
      row(25, block(3, 0.48, 1, 0.05), m.goldContacts, (o, i) =>
        o.position.set(38.5, -9.6 + i * 0.74 + (i >= 19 ? 1.3 : 0), 0),
      );
      disc(-38, 0, 0, 2, 1, m.goldContacts);
      disc(-38, 0, 0.4, 1.35, 0.4, m.rubber);
      box(-1, 0, 1.7, 66, 18, 0.2, m.body);
      box(-22, 2, 1.85, 18, 2, 0.1, light("edge") ?? m.trim);
      row(29, block(0.29, 6, 0.1, 0.02), m.trim, (o, i) =>
        o.position.set(10 + i * 0.61, 1, 1.85),
      );
    }
  },
);
