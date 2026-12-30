import { factory } from "./shared";
import * as T from "three";
import { block, turned } from "../parts/hardware";
export const CoolerFactory = factory(
  "cooler",
  ({ group, box, row, m, fan, light }, spec) => {
    if (spec.preset === "radiator") {
      const d = spec.dimensionsMm,
        width = d.thickness,
        count = Math.round((d.length - 30) / width);
      box(0, 0, -12, d.length, width, 27, m.body, 3);
      row(105, block(1, width - 6, 3), m.titanium, (o, i) =>
        o.position.set(((i - 52) * (d.length - 28)) / 105, 0, 1),
      );
      for (let i = 0; i < count; i++)
        fan((i - (count - 1) / 2) * width, 0, 14, width, 25);
      return;
    }
    const dual = spec.preset === "dual-tower";
    box(0, -72, 0, 45, 11, 45, m.copper);
    for (const z of dual ? [-40, 40] : [0]) {
      row(46, block(122, 1, 49, 0.35), m.trim, (o, i) =>
        o.position.set(0, -44 + i * 2.52, z),
      );
      box(0, 72, z, 124, 5, 50, m.body, 2);
      box(0, 75, z, 93, 1.3, 3, light("edge") ?? m.trim);
      row(6, turned(3, 123), m.copper, (o, i) => {
        o.rotation.x = Math.PI / 2;
        o.position.set(-45 + i * 18, 16, z);
      });
      for (let i = 0; i < 6; i++) {
        const x = -45 + i * 18;
        const bend = new T.CatmullRomCurve3([
          new T.Vector3(x * 0.34, -69, 0),
          new T.Vector3(x * 0.65, -63, z * 0.58),
          new T.Vector3(x, -55, z),
          new T.Vector3(x, -42, z),
        ]);
        group.add(new T.Mesh(new T.TubeGeometry(bend, 18, 2.95, 12), m.copper));
      }
      fan(0, 11, z + 49, 120, 24);
    }
  },
);
