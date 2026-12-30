import * as T from "three";
import {
  block,
  mesh,
  repeat,
  turned,
  fasteners,
  type Finish,
} from "./hardware.ts";
import { blade } from "./Fan.ts";

// ASUS gallery, orthogonal front view, 2400 px. Source rectangles are
// measured on the 500 x 617 reference crop; UVs stay on the original image.
export function strix(m: Finish, photo: T.Texture) {
  const board = new T.Group();
  board.name = "MOUNT_X870E_E";
  const face = m.decal(photo);
  const w = 244 / 500,
    h = 305 / 617;
  function surface(
    x: number,
    y: number,
    width: number,
    height: number,
    d: number,
    r = 0.65,
  ) {
    const X = (x + width / 2) * w,
      Y = -(y + height / 2) * h;
    mesh(
      board,
      block(width * w, height * h, d, r),
      d < 2 ? m.pcbBlack : m.anodizedAluminumDark,
      X,
      Y,
      d / 2,
    );
    const plane = new T.PlaneGeometry(width * w, height * h),
      uv = plane.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(
        i,
        (314 + ((x + width * uv.getX(i)) * 1773) / 500) / 2400,
        1 - (107 + ((y + height * (1 - uv.getY(i))) * 2187) / 617) / 2400,
      );
    }
    mesh(board, plane, face, X, Y, d + 0.075);
  }
  surface(0, 0, 500, 617, 1.6);
  surface(8, 41, 151, 273, 32, 2);
  surface(159, 43, 211, 47, 23);
  surface(208, 112, 139, 189, 8);
  surface(82, 316, 251, 39, 14);
  // Expose the M.2 bay beneath the removable left heat spreader.
  mesh(board, block(105, 25, 2), m.pcbBlack, 80.5, -189.8, 2.7);
  surface(284, 358, 207, 52, 12);
  surface(108, 412, 178, 20, 11);
  surface(325, 419, 163, 98, 15);
  surface(52, 451, 272, 63, 10);
  surface(45, 519, 424, 44, 11);
  surface(59, 574, 204, 18, 10);
  surface(474, 137, 24, 102, 14);
  surface(106, 25, 78, 17, 13);
  for (let i = 0; i < 4; i++) surface(371 + i * 17.6, 61, 17.2, 277, 9);
  repeat(board, block(2, 130, 22), m.steelBlackPowder, 5, (o, i) =>
    o.position.set(78 + 2.6 * i, -88, 12),
  );
  repeat(board, turned(2.65, 6, 0.35, 16), m.titanium, 10, (o, i) =>
    o.position.set(94, -56 - i * 6.8, 5),
  );
  repeat(board, block(1.15, 1.15, 5), m.goldContacts, 40, (o, i) =>
    o.position.set(
      162 + (i % 20) * 2.54,
      -297 + Math.floor(i / 20) * 2.54,
      4.2,
    ),
  );
  fasteners(
    board,
    m,
    [
      [21, 39],
      [21, 171],
      [21, 288],
      [158, 171],
      [158, 288],
      [236, 171],
      [236, 288],
      [236, 22],
    ].map(([x, y]) => new T.Vector3(x, -y, 2.6)),
  );
  // Cable comb and individually sleeved conductors at the 24-pin header.
  for (let j = 0; j < 12; j++) {
    const y = -71 - j * 4;
    const curve = new T.CubicBezierCurve3(
      new T.Vector3(237, y, 14),
      new T.Vector3(238, y, 95),
      new T.Vector3(285, y, 87),
      new T.Vector3(285, y, -9),
    );
    mesh(board, new T.TubeGeometry(curve, 28, 1.91, 8), m.braidedSleeve);
  }
  mesh(board, block(6, 50, 6), m.plasticMatteBlack, 261, -93, 68).rotation.y =
    0.23;
  return board;
}

// NVIDIA FE 5080 / 5090. 304 x 137, two slots. Side profile and backplate
// reconstructed from photographs. The bracket and leads extend past the body.
export function founders(m: Finish, legend: T.Texture, model: T.Texture) {
  const g = new T.Group();
  g.name = "MOUNT_FOUNDERS";
  const frame = m.founders;
  const half = 152,
    z = 68.5;
  for (const sign of [-1, 1]) {
    mesh(g, block(9, 40, 137, 4), frame, sign * (half - 4.5));
    mesh(g, block(145, 40, 7, 3.3), frame, sign * 75, 0, -65);
    mesh(g, block(93, 40, 10, 4), frame, sign * 102.5, 0, 63.5);
    // Paired flow-through banks. Rails enclose the full fin stack.
    repeat(
      g,
      block(123, 27, 0.44, 0.19),
      m.anodizedAluminumDark,
      92,
      (o, i) => {
        o.position.set(sign * 81, 5.6, (i - 45.5) * 1.36);
      },
    );
    const fan = new T.Group();
    fan.name = "FAN_rotor";
    const mount = new T.Group();
    mount.rotation.x = Math.PI / 2;
    mount.position.set(81 * sign, -13, 0);
    g.add(mount);
    mount.add(fan);
    fan.scale.set(1.04, 1.04, 0.58);
    repeat(
      fan,
      blade(11),
      m.darkRotor,
      11,
      (o, i) => (o.rotation.z = (i * 2 * Math.PI) / 11),
      "Blades",
    );
    mesh(fan, turned(18, 17), m.plasticMatteBlack);
    mesh(fan, turned(15, 1), m.titanium, 0, 0, 9);
    mesh(mount, new T.TorusGeometry(59, 1.5, 6, 72), m.titanium, 0, 0, 5);
    for (const dir of [-1, 1]) {
      const rib = mesh(
        g,
        block(9, 40, 89, 2.2),
        frame,
        sign * 32,
        0,
        dir * 31.2,
      );
      rib.rotation.y = (sign * dir * Math.PI) / 4;
    }
  }
  // Central wedge between the two diagonal rails.
  const wedge = new T.Shape();
  wedge.moveTo(-60, -63);
  wedge.lineTo(60, -63);
  wedge.lineTo(0, 0);
  wedge.closePath();
  const geo = new T.ExtrudeGeometry(wedge, {
    depth: 37,
    bevelSize: 0.6,
    bevelThickness: 0.6,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -18.5);
  geo.rotateX(Math.PI / 2);
  for (const s of [1, -1])
    mesh(g, geo, m.steelBlackPowder).rotation.y =
      (s * Math.PI) / 2 - Math.PI / 2;
  mesh(g, block(120, 39, 13, 4), m.plasticMatteBlack, 0, 0, 61.7);
  for (let i = 0; i < 2; i++)
    mesh(g, block(85, 3.4, 1.6, 1.5), m.rubber, -12, -12 + i * 6, 68.9);
  mesh(g, new T.PlaneGeometry(74, 11), m.decal(legend), 104, 0, z + 0.08);
  mesh(
    g,
    new T.PlaneGeometry(54, 10),
    m.decal(model),
    0,
    19.3,
    -45,
  ).rotation.x = -Math.PI / 2;
  mesh(g, block(22, 29, 6, 2), m.rubber, 41, 0, 68);
  mesh(g, block(13, 23, 17, 1), m.plasticMatteBlack, 41, 0, 78);
  repeat(g, block(3, 3, 9), m.steelBlackPowder, 12, (o, i) =>
    o.position.set(39 + 4 * (i % 2), -10 + 4 * Math.floor(i / 2), 87),
  );
  for (let i = 0; i < 12; i++) {
    const x = 39 + 4 * (i % 2),
      y = -10 + 4 * Math.floor(i / 2);
    const cable = new T.CatmullRomCurve3(
      [
        [x, y, 91],
        [x + 3, y - 2, 95],
        [x + 13 + i * 1.65, -28, 96 + (i % 2) * 4],
        [x + 29 + i * 2, -59, 91 + (i % 2) * 4],
        [x + 44 + i * 2, -87, 49],
        [x + 60 + i * 2, -93, -83],
      ].map((p) => new T.Vector3(...p)),
    );
    mesh(g, new T.TubeGeometry(cable, 42, 1.75, 8), m.braidedSleeve);
  }
  mesh(g, block(2, 40, 120), m.anodizedAluminumSilver, -153, 0, -3);
  for (let j = 0; j < 4; j++)
    mesh(g, block(5, 8, 17), m.rubber, -154, -7, -43 + j * 25);
  mesh(g, block(89, 1.6, 8), m.goldContacts, -61, 13, -72);
  return g;
}
