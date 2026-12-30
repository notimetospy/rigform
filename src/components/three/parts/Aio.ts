import * as T from "three";
import { mesh, block, turned, repeat, tau, type Finish } from "./hardware.ts";
import { createFan } from "./Fan.ts";

// source: https://support.nzxt.com/hc/en-us/articles/47357851031579-Kraken-Elite-2023-Specs
// source: https://www.arctic.de/en/Liquid-Freezer-III-240/ACFRE00134A
// Internal layouts, fittings and 20 FPI fin pitch are schematic per fix brief §3.
export const cooling = {
  360: {
    length: 394,
    width: 121,
    thickness: 27,
    fan: 26,
    hose: 400,
    diameter: 12.5,
    center: 0,
  },
  240: {
    length: 277,
    width: 120,
    thickness: 38,
    fan: 25,
    hose: 450,
    diameter: 12.4,
    center: 65,
  },
} as const;
export type Size = keyof typeof cooling;
export function radiator(mat: Finish, size: Size) {
  const g = new T.Group();
  g.name = "MOUNT_RADIATOR";
  const { length, width, thickness } = cooling[size];
  const tank = (length - size) / 2;
  for (const side of [-1, 1]) {
    mesh(
      g,
      block(tank, thickness, width, 2),
      mat.steelBlackPowder,
      (side * (length - tank)) / 2,
    );
    mesh(
      g,
      block(size, thickness, 3, 1),
      mat.anodizedAluminumDark,
      0,
      0,
      (side * (width - 3)) / 2,
    );
    for (const y of [-1, 1])
      mesh(
        g,
        block(size, 1.8, 8),
        mat.steelBlackPowder,
        0,
        y * (thickness / 2 - 0.9),
        (side * (width - 8)) / 2,
      );
  }
  const pitch = 25.4 / 20,
    count = Math.floor(size / pitch);
  repeat(
    g,
    block(0.22, thickness - 5, width - 8, 0.08),
    mat.titanium,
    count,
    (o, i) => (o.position.x = (i - (count - 1) / 2) * pitch),
    "Cooling fins",
  );
  repeat(
    g,
    block(size, thickness - 3, 1.9),
    mat.steelBlackPowder,
    12,
    (o, i) => (o.position.z = (i - 5.5) * 9.5),
    "Water channels",
  );
  return g;
}
export function pump(mat: Finish, size: Size, display?: T.Texture) {
  const g = new T.Group();
  g.name = "MOUNT_COLD_PLATE";
  const kraken = size === 360,
    r = kraken ? 40.95 : 39,
    height = kraken ? 59.5 : 55;
  mesh(g, turned(30, 2), mat.copper, 0, 0, 1);
  mesh(g, turned(r - 3, 12, 1), mat.steelBlackPowder, 0, 0, 8);
  mesh(
    g,
    turned(r, height - 16, 1.8, 80),
    mat.anodizedAluminumDark,
    0,
    0,
    (height - 16) / 2 + 13,
  );
  mesh(g, turned(r - 0.9, 4, 1, 80), mat.plasticGlossBlack, 0, 0, height - 2);
  mesh(
    g,
    new T.TorusGeometry(r - 1.1, 0.58, 6, 96),
    mat.titanium,
    0,
    0,
    height - 3.8,
  );
  if (kraken) {
    mesh(
      g,
      new T.TorusGeometry(37.6, 0.76, 8, 96),
      mat.rgbEmissive,
      0,
      0,
      height - 0.22,
      "RGB_cap",
    );
    if (display)
      mesh(
        g,
        new T.CircleGeometry(30, 96),
        mat.decal(display),
        0,
        0,
        height + 0.06,
      );
  } else {
    // Schematic radial VRM cover for the non-LCD model.
    repeat(g, block(18, 1.9, 4), mat.titanium, 40, (o, i) => {
      o.rotateZ((i * tau) / 40);
      o.translateX(26);
      o.rotateZ(0.29);
      o.position.z = height + 1.8;
    });
    mesh(g, turned(17, 5), mat.plasticMatteBlack, 0, 0, height + 2);
  }
  return g;
}
const defaultMount = {
  cpuX: -86,
  cpuY: 58,
  contact: -13.5,
  roof: 201.5,
  lift: 0,
};
export function hose(size: Size, i: number, mount = defaultMount) {
  const spec = cooling[size];
  const end = spec.center + (spec.length + size) / 4;
  const start = new T.Vector3(
    mount.cpuX + 39,
    mount.cpuY - 14 + 21 * i,
    mount.contact + 33.5,
  );
  const stop = new T.Vector3(end, mount.roof - spec.thickness, 69 - 39 * i);
  // Solve the sag for the specified length. End tangents match the rigid
  // couplings, avoiding the kinks from interpolating a series of hard turns.
  const path = new T.CubicBezierCurve3(
    start,
    new T.Vector3(start.x, start.y, (size === 360 ? 170 : 242) - i * 22),
    new T.Vector3(end, 0, stop.z),
    stop,
  );
  let low = -260,
    high = 50;
  for (let k = 0; k < 20; k++) {
    path.v2.y = (low + high) / 2;
    path.updateArcLengths();
    if (path.getLength() > spec.hose) low = path.v2.y;
    else high = path.v2.y;
  }
  return path;
}
export function createAio(
  mat: Finish,
  size: Size,
  display?: T.Texture,
  badge?: T.Texture,
  mount = defaultMount,
) {
  const group = new T.Group();
  group.name = "MOUNT_AIO";
  const spec = cooling[size],
    base = mount.roof - spec.thickness;
  const rad = radiator(mat, size);
  rad.position.set(spec.center, base + spec.thickness / 2, 47);
  group.add(rad);
  if (badge)
    mesh(
      rad,
      new T.PlaneGeometry(size === 360 ? 31 : 53, 10),
      mat.decal(badge),
      0,
      0,
      spec.width / 2 + 0.08,
    );
  const cap = pump(mat, size, display);
  cap.position.set(mount.cpuX, mount.cpuY, mount.contact);
  group.add(cap);
  for (let j = 0; j < size / 120; j++) {
    const fan = createFan(mat, {
      depth: spec.fan,
      lit: size === 360,
      badge: size === 360 ? badge : undefined,
      count: size === 360 ? 9 : 5,
    });
    fan.position.set(
      spec.center - size / 2 + 60 + j * 120,
      base - spec.fan,
      47,
    );
    fan.rotation.x = Math.PI / 2;
    group.add(fan);
  }
  for (let i = 0; i < 2; i++) {
    const line = hose(size, i, mount);
    mesh(
      group,
      new T.TubeGeometry(line, 96, spec.diameter / 2, 16),
      mat.braidedSleeve,
      0,
      0,
      0,
      "Sleeved hose",
    );
    for (const end of [false, true]) {
      const joint = new T.Group();
      group.add(joint);
      joint.position.copy(end ? line.v3 : line.v0);
      if (end) joint.rotation.x = Math.PI / 2;
      else
        mesh(
          joint,
          turned(9, 20, 1),
          mat.plasticMatteBlack,
          -5.5,
          0,
          -4,
        ).rotation.y = Math.PI / 2;
      mesh(joint, turned(8.5, 15, 1), mat.plasticMatteBlack, 0, 0, 4);
      mesh(joint, turned(7.6, 9), mat.anodizedAluminumDark, 0, 0, 13);
      repeat(
        joint,
        new T.TorusGeometry(7.55, 0.35, 5, 32),
        mat.titanium,
        3,
        (o, k) => (o.position.z = 12 + k * 2),
      );
    }
  }
  return group;
}
