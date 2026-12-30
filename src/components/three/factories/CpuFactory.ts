import { factory } from "./shared";
import { block, turned } from "../parts/hardware";
export const CpuFactory = factory(
  "cpu",
  ({ box, row, disc, m, light }, spec) => {
    const amd = spec.preset === "am5";
    box(0, 0, 0, 40, 40, 1.4, m.body, 0.35);
    box(0, 0, 1.85, amd ? 31 : 35, amd ? 31 : 36, 2.5, m.trim, 0.85);
    for (const s of [-1, 1]) {
      if (amd)
        for (const k of [-12, 0, 12]) {
          box(16 * s, k, 1.8, 5, 4, 2.45, m.trim);
          box(k, 16 * s, 1.8, 4, 5, 2.45, m.trim);
        }
      row(18, block(0.65, 0.44, 0.2, 0.04), m.goldContacts, (o, i) =>
        o.position.set(-14 + i * 1.6, s * 19, 0.77),
      );
    }
    row(36 * 36, turned(0.37, 0.1, 0.02, 8), m.goldContacts, (o, i) =>
      o.position.set(
        ((i % 36) - 17.5) * 1.07,
        (Math.floor(i / 36) - 17.5) * 1.07,
        -0.73,
      ),
    );
    disc(-18, -18, 0.8, 0.7, 0.2, light("edge") ?? m.goldContacts);
    row(4, block(1.6, 6, 0.06, 0.02), m.titanium, (o, i) => {
      o.position.set(-4 + i * 2.7, 1, 3.12);
      o.rotation.z = -0.35;
    });
  },
);
