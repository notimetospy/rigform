import * as T from "three";
import {
  block,
  mesh,
  repeat,
  fasteners,
  tau,
  turned,
  type Finish,
} from "./hardware.ts";

// source: CODEX_FIX_PROMPT §3–4. 120 mm fan, 105 mm pitch, Ø4.3 holes.
// NZXT 2023 Kraken uses 26 mm frames. Smaller GPU rotors are scaled inserts.
export type FanSpec = {
  badge?: T.Texture;
  infinity?: boolean;
  size?: number;
  depth?: number;
  lit?: boolean;
  count?: number;
};
function frameProfile() {
  const shape = new T.Shape();
  shape.moveTo(-53, -60);
  for (let j = 0; j < 4; j++) {
    const a = (j * tau) / 4;
    const point = (x: number, y: number) =>
      [
        x * Math.cos(a) - y * Math.sin(a),
        x * Math.sin(a) + y * Math.cos(a),
      ] as const;
    shape.lineTo(...point(53, -60));
    shape.quadraticCurveTo(...point(60, -60), ...point(60, -53));
  }
  function cut(x: number, y: number, r: number) {
    const hole = new T.Path();
    hole.absarc(x, y, r, 0, tau, true);
    shape.holes.push(hole);
  }
  cut(0, 0, 57);
  for (const x of [-52.5, 52.5]) for (const y of [-52.5, 52.5]) cut(x, y, 2.15);
  return shape;
}
// Polar airfoil loft. A swept leading edge and a varying pitch give each
// section a different elevation; close the shell around its perimeter.
export function blade(blades: number) {
  const rows = 12,
    cols = 6,
    layer = (rows + 1) * (cols + 1);
  const positions: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  for (const face of [1, -1])
    for (let j = 0; j <= rows; j++)
      for (let k = 0; k <= cols; k++) {
        const t = j / rows,
          u = k / cols,
          r =
            18.6 +
            36.1 * t -
            2.5 * Math.pow(Math.abs(2 * u - 1), 4) * Math.pow(t, 6);
        const sweep = 0.71 * t * t - 0.31 * t;
        const width =
          (tau / blades) * (0.76 + 0.21 * Math.sin(t * Math.PI) - 0.12 * t);
        const a = sweep + (u - 0.5) * width;
        const pitch = ((25 - 10 * t) * Math.min(1, blades / 9) * Math.PI) / 180;
        const z =
          (u - 0.5) * width * r * Math.sin(pitch) +
          1.9 * Math.sin(u * Math.PI) +
          face * 0.75;
        positions.push(r * Math.cos(a), r * Math.sin(a), z);
        const brightness = 0.32 + 0.5 * t + 0.16 * Math.sin(u * Math.PI);
        colors.push(brightness, brightness, brightness);
      }
  const quad = (a: number, b: number, c: number, d: number) =>
    indices.push(a, b, c, a, c, d);
  for (let j = 0; j < rows; j++)
    for (let k = 0; k < cols; k++) {
      const a = j * (cols + 1) + k,
        b = a + cols + 1;
      quad(a, b, b + 1, a + 1);
      quad(a + layer, a + 1 + layer, b + 1 + layer, b + layer);
      const close = (p: number, q: number) => quad(p, q, q + layer, p + layer);
      if (j === 0) close(a, a + 1);
      if (j === rows - 1) close(b + 1, b);
      if (k === 0) close(b, a);
      if (k === cols - 1) close(a + 1, b + 1);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
export function createFan(
  mat: Finish,
  {
    badge,
    infinity,
    size = 120,
    depth = 25,
    lit = true,
    count = 9,
  }: FanSpec = {},
) {
  const body = new T.Group();
  body.name = "MOUNT_FAN";
  body.scale.set(size / 120, size / 120, depth / 25);
  const frame = new T.ExtrudeGeometry(frameProfile(), {
    depth: 22,
    curveSegments: 12,
    bevelEnabled: true,
    bevelThickness: 0.75,
    bevelOffset: -0.75,
    bevelSize: 0.75,
    bevelSegments: 2,
  });
  // Front face is the mount plane.

  frame.scale(1, 119.4 / 120, 1);
  mesh(body, frame, mat.steelBlackPowder, 0, 0, -23.5);
  const corners = [-1, 1].flatMap((x) =>
    [-1, 1].map((y) => new T.Vector3(x * 52.5, y * 52.5, -0.9)),
  );
  repeat(body, block(13.8, 13.8, 1.8, 1.5), mat.rubber, 4, (o, i) => {
    o.position.copy(corners[i]);
    o.position.z = -1.65;
  });
  fasteners(body, mat, corners);
  repeat(body, block(42, 4, 3), mat.plasticMatteBlack, 4, (o, i) => {
    o.rotation.z = (i * tau) / 4 + 0.68;
    o.translateX(37);
    o.translateY(4);
    o.position.z = -23.5;
  });
  mesh(body, turned(19, 3), mat.plasticMatteBlack, 0, 0, -23.5);
  const rotor = new T.Group();
  rotor.name = "FAN_rotor";
  body.add(rotor);
  rotor.position.z = -12;
  const blades = repeat(
    rotor,
    blade(count),
    lit ? mat.rotor : mat.darkRotor,
    count,
    (o, i) => (o.rotation.z = (i * tau) / count),
    "Blades",
  );
  // Three's default union of rotated local bounding boxes overstates the
  // rotor diameter. Bound actual vertices, including each instance transform.
  const bounds = new T.Box3(),
    point = new T.Vector3(),
    matrix = new T.Matrix4();
  const pos = blades.geometry.getAttribute("position");
  for (let i = 0; i < count; i++) {
    blades.getMatrixAt(i, matrix);
    for (let j = 0; j < pos.count; j++)
      bounds.expandByPoint(
        point.fromBufferAttribute(pos, j).applyMatrix4(matrix),
      );
  }
  blades.boundingBox = bounds;
  mesh(rotor, turned(20, 18, 1), mat.plasticMatteBlack);
  mesh(rotor, turned(16.4, 1), mat.titanium, 0, 0, 9.45);
  mesh(rotor, turned(15.5, 0.8), mat.plasticGlossBlack, 0, 0, 10.25);
  if (badge) {
    const d = infinity ? 16 : 21;
    mesh(
      rotor,
      new T.PlaneGeometry(d, infinity ? d : 7.4),
      mat.decal(badge),
      0,
      0,
      10.8,
    );
  }
  if (infinity) {
    for (const radius of [11.6, 13.6, 15.6, 17.6]) {
      mesh(
        rotor,
        new T.TorusGeometry(radius, 0.38, 5, 64),
        mat.rgbEmissive,
        0,
        0,
        10.72,
        "RGB_mirror",
      );
    }
    for (const sign of [-1, 1]) {
      mesh(
        body,
        block(1.7, 66, 1.2),
        mat.rgbEmissive,
        sign * 58,
        0,
        -0.9,
        "RGB_edge",
      );
      for (const end of [-1, 1])
        mesh(
          body,
          block(1.65, 21, 1.2),
          mat.rgbEmissive,
          sign * 52.6,
          end * 41.2,
          -0.9,
          "RGB_edge",
        ).rotation.z = sign * end * 0.56;
    }
  }
  if (!badge)
    repeat(rotor, block(2.1, 8, 0.24, 0.1), mat.white, 3, (o, i) => {
      o.position.set((i - 1) * 3.7, 0, 10.7);
      o.rotation.z = -0.38;
    });
  if (lit) {
    mesh(body, new T.TorusGeometry(56.85, 1.3, 8, 96), mat.frosted, 0, 0, -2.2);
    mesh(
      body,
      new T.TorusGeometry(56.85, 0.81, 6, 96),
      mat.rgbEmissive,
      0,
      0,
      -1.32,
      "RGB_ring",
    );
    for (const s of [-1, 1]) {
      mesh(
        body,
        block(104, 0.62, 10),
        mat.anodizedAluminumDark,
        0,
        s * 59.5,
        -12.5,
      );
      mesh(
        body,
        block(93, 1, 1.65),
        mat.rgbEmissive,
        0,
        s * 59.5,
        -12.5,
        "RGB_rail",
      );
    }
  }
  return body;
}
