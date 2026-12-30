import { factory } from "./shared";
import * as T from "three";
import { block } from "../parts/hardware";
export const PsuFactory = factory(
  "psu",
  ({ group, box, row, m, fan, light }, spec) => {
    box(0, 0, -12, 160, 150, 62, m.body, 3);
    fan(0, 0, 42, 120, 24);
    for (const s of [-1, 1]) box(s * 70, 0, 29, 20, 150, 23);
    for (const s of [-1, 1]) box(0, s * 67, 29, 120, 14, 23);
    for (let i = 0; i < 11; i++) {
      const ring = new T.Mesh(
        new T.TorusGeometry(9 + i * 4.6, 0.72, 8, 80),
        m.titanium,
      );
      ring.position.z = 43;
      group.add(ring);
    }
    row(4, block(2, 115, 2), m.titanium, (o, i) => {
      o.position.z = 43;
      o.rotation.z = (i * Math.PI) / 4;
    });
    if (spec.preset === "modular")
      row(12, block(4, 21, 11), m.rubber, (o, i) =>
        o.position.set(81, ((i % 4) - 1.5) * 29, -25 + Math.floor(i / 4) * 16),
      );
    else box(81, -40, -10, 8, 24, 24, m.rubber);
    box(0, 75, 0, 120, 2, 43, m.trim);
    box(0, 76, 0, 98, 1, 5, light("edge") ?? m.body);
  },
);
