import { factory } from "./shared";
import { block } from "../parts/hardware";
export const CaseFactory = factory(
  "case",
  ({ box, row, m, light, fan }, spec) => {
    const glass = spec.preset === "panoramic";
    for (const s of [-1, 1]) {
      box(0, s * 214, 0, 440, 13, 275, m.body, 3);
      box(-213, 0, s * 131, 12, 421, 12);
      for (const z of [-1, 1])
        box(s * 171, -230, z * 102, 58, 19, 45, m.rubber, 4);
    }
    box(0, 0, -134, 433, 423, 6);
    box(-216, 0, 0, 6, 418, 265);
    box(-69, 14, -55, 283, 375, 5);
    box(0, 0, 135, 433, 420, 4, m.temperedGlass);
    box(217, 0, 0, 5, 421, 270, glass ? m.temperedGlass : m.body);
    if (!glass)
      row(47, block(2, 384, 3), m.titanium, (o, i) =>
        o.position.set(220, 0, -116 + i * 5),
      );
    for (const s of [-1, 1]) {
      box(s * 213, 0, 134, 8, 418, 7, m.trim);
      for (const y of [-196, 196]) box(s * 213, y, 138, 5, 5, 1, m.rubber);
      box(51, s * 82, -51, 24, 72, 5, m.rubber, 2);
      row(19, block(2, 84, 2), m.rubber, (o, i) =>
        o.position.set(-196 + i * 6, s * 156, -51),
      );
    }
    for (const y of [-120, 120]) fan(138, y, -65, 120, 25);
    row(8, block(4, 14, 119), m.titanium, (o, i) =>
      o.position.set(-211, -31 - i * 20, 24),
    );
    row(52, block(2, 1, 171), m.rubber, (o, i) =>
      o.position.set(-178 + i * 7, 221, 24),
    );
    for (const s of [-1, 1])
      box(0, s * 213, 138, 430, 2, 1, light("edge") ?? m.trim);
    box(218, 0, -122, 9, 426, 21, m.trim);
  },
);
