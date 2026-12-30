import { factory } from "./shared";
import * as T from "three";
import { block } from "../parts/hardware";
export const CableFactory = factory(
  "cable",
  ({ group, box, row, m, light }, spec) => {
    const n = spec.preset === "atx" ? 12 : 4,
      w = n * 4 + 3;
    for (let i = 0; i < n; i++)
      for (const z of [-2, 2]) {
        const y = (i - (n - 1) / 2) * 4;
        const path = new T.CatmullRomCurve3(
          [
            [-130, y, z],
            [-83, y, z],
            [0, y, z + 48],
            [83, y, z],
            [130, y, z],
          ].map((p) => new T.Vector3(...p)),
        );
        group.add(
          new T.Mesh(
            new T.TubeGeometry(path, 52, 1.87, 10),
            i === 0 || i === n - 1
              ? (light("edge") ?? m.trim)
              : i % 3 === 0
                ? m.body
                : m.braidedSleeve,
          ),
        );
      }
    for (const s of [-1, 1]) {
      box(s * 137, 0, 0, 18, w, 11, m.body);
      box(s * 134, 0, 6, 12, 8, 3, m.trim);
      row(n * 2, block(4, 3.1, 3.1), m.rubber, (o, i) =>
        o.position.set(146 * s, ((i % n) - (n - 1) / 2) * 4, i < n ? -2 : 2),
      );
      box(s * 92, 0, -1, 4, w, 10, m.trim);
    }
  },
);
