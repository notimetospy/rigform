import { printMark } from "./print";
import { factory } from "./shared";
import { block } from "../parts/hardware";
export const MoboFactory = factory(
  "mobo",
  ({ group, box, disc, row, m, light }, spec) => {
    const mini = spec.preset === "mini-itx",
      w = mini ? 170 : 244,
      h = mini ? 170 : spec.preset === "atx" ? 305 : 244,
      x = -w / 2,
      y = h / 2;
    box(0, 0, 0, w, h, 1.6, m.pcbBlack);
    const dark = m.body.color.getHex() < 0x999999;
    printMark(
      group,
      m,
      spec.label,
      x + 12,
      y - 65,
      34.6,
      76,
      10,
      dark,
      0,
      Math.PI / 2,
    );
    printMark(group, m, "PCI EXPRESS", x + 82, y - 146, 1, 40, 4);
    printMark(group, m, "M.2", x + 82, y - 134, 12.2, 34, 7);
    row(56, block(0.3, 27, 0.1, 0.01), m.titanium, (o, i) =>
      o.position.set(-28 + i * 1.1, y - 119, 0.82),
    );
    row(18, block(1, 1, 0.3), m.goldContacts, (o, i) =>
      o.position.set(46, y - 30 - i * 5, 0.9),
    );
    row(24, block(3, 2, 1), m.rubber, (o, i) =>
      o.position.set(
        w / 2 - 9 + (i % 2 ? 2 : -2),
        y - 94 + Math.floor(i / 2) * 4,
        14,
      ),
    );
    const cy = y - 74,
      cx = mini ? -7 : 5;
    box(cx, cy, 4, 55, 61, 7, m.trim);
    box(cx, cy, 8, 45, 49, 2, m.rubber);
    row(27, block(39, 0.46, 0.3, 0.08), m.goldContacts, (o, i) =>
      o.position.set(cx, cy - 19 + i * 1.45, 9),
    );
    box(x + 18, y - 65, 17, 36, 128, 33, m.body, 3);
    box(x + 19, y - 61, 34, 4, 90, 1, light("edge") ?? m.trim).rotation.z =
      0.22;
    row(12, block(4, 21, 19), m.body, (o, i) =>
      o.position.set(cx - 32 + i * 5, y - 14, 10),
    );
    row(9, block(9, 9, 10), m.titanium, (o, i) =>
      o.position.set(cx - 35, cy - 46 + i * 11, 6),
    );
    for (let i = 0; i < (mini ? 2 : (spec.slots ?? 4)); i++) {
      const dx = w / 2 - 24 - i * 9;
      box(dx, y - 77, 6, 7, 138, 11);
      box(dx, y - 77, 12, 2, 130, 1, m.rubber);
      for (const s of [-1, 1]) box(dx, y - 77 + s * 67, 13, 7, 7, 4, m.trim);
    }
    box(w / 2 - 9, y - 73, 7, 11, 52, 13);
    for (let i = 0; i < (mini ? 1 : spec.preset === "atx" ? 3 : 2); i++) {
      const py = y - 155 - i * 56;
      box(x + 78, py, 6, 99, 10, 11, i ? m.body : m.trim);
      box(x + 78, py, 12, 93, 3, 1, m.rubber);
      box(x + 82, py + 21, 6, 97, 23, 10);
      row(5, block(80, 1, 2), m.titanium, (o, k) =>
        o.position.set(x + 82, py + 14 + k * 3, 11),
      );
    }
    // Power stages, chokes, headers and chip packages on exposed PCB.
    row(14, block(4, 5, 2), m.rubber, (o, i) =>
      o.position.set(cx - 32 + i * 5, y - 31, 2),
    );
    row(10, block(3, 5, 1), m.trim, (o, i) =>
      o.position.set(cx - 44, cy - 40 + i * 9, 2),
    );
    row(30, block(1.5, 3, 0.8), m.titanium, (o, i) =>
      o.position.set(
        cx - 27 + (i % 15) * 4,
        cy - 37 - Math.floor(i / 15) * 5,
        1.4,
      ),
    );
    if (!mini) {
      for (const dx of [x + 12, x + 24, x + 36]) {
        disc(dx, y - 151, 5, 4, 8, m.rubber);
        disc(dx, y - 151, 9, 3.4, 0.6, m.trim);
      }
      row(6, block(12, 8, 10), m.rubber, (o, i) =>
        o.position.set(w / 2 - 8, -10 - i * 9, 6),
      );
      row(8, block(8, 5, 2), m.titanium, (o, i) =>
        o.position.set(22, -y + 17 + i * 8, 2),
      );
      box(78, -52, 10, 66, 72, 19, m.body, 4);
      box(78, -52, 20, 5, 61, 1, light("edge") ?? m.trim).rotation.z = -0.56;
      disc(-79, -51, 4, 11, 6);
    }
    for (const sx of [-1, 1])
      for (const sy of [-1, 1])
        disc(sx * (w / 2 - 6), sy * (h / 2 - 6), 1, 2.5, 2);
    row(44, block(1.3, 4, 3), m.goldContacts, (o, i) =>
      o.position.set(x + 14 + i * 3, -y + 6, 2),
    );
  },
);
