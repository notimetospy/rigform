import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { materials } from "../materials";
export type Finish = ReturnType<typeof materials>;
export const tau = 2 * Math.PI;
export function mesh(
  parent: T.Object3D,
  shape: T.BufferGeometry,
  mat: T.Material,
  x = 0,
  y = 0,
  z = 0,
  name = "",
) {
  const obj = new T.Mesh(shape, mat);
  obj.position.set(x, y, z);
  obj.name = name;
  parent.add(obj);
  return obj;
}
export const block = (w: number, h: number, d: number, r = 0.55) =>
  new RoundedBoxGeometry(w, h, d, 1, r);
export function repeat(
  parent: T.Object3D,
  shape: T.BufferGeometry,
  mat: T.Material,
  n: number,
  place: (obj: T.Object3D, i: number) => void,
  name = "",
) {
  const batch = new T.InstancedMesh(shape, mat, n);
  for (let i = 0; i < n; i++) {
    const obj = new T.Object3D();
    place(obj, i);
    obj.updateMatrix();
    batch.setMatrixAt(i, obj.matrix);
  }
  batch.name = name;
  parent.add(batch);
  return batch;
}
// Turned profile along local Z. The chamfer catches the edge of the softbox.
export function turned(
  radius: number,
  depth: number,
  bevel = 0.55,
  segments = 64,
) {
  const z = depth / 2,
    b = Math.min(bevel, z * 0.9);
  return new T.LatheGeometry(
    [
      [0, -z],
      [radius - b, -z],
      [radius, -z + b],
      [radius, z - b],
      [radius - b, z],
      [0, z],
    ].map(([x, y]) => new T.Vector2(x, y)),
    segments,
  ).rotateX(Math.PI / 2);
}
export function fasteners(
  parent: T.Group,
  mat: Finish,
  centers: T.Vector3[],
  rx = 0,
) {
  // source: CODEX_FIX_PROMPT §3, 5.6 mm heads. Cross slots sit on the face.
  const place = (o: T.Object3D, i: number) => {
    o.rotation.set(rx, 0, i * 0.87);
    o.position.copy(centers[i]);
  };
  repeat(
    parent,
    turned(2.8, 1.8, 0.45, 16),
    mat.titanium,
    centers.length,
    place,
    "Phillips",
  );
  repeat(
    parent,
    block(3.35, 0.63, 0.16, 0.07),
    mat.rubber,
    2 * centers.length,
    (o, i) => {
      place(o, i >> 1);
      o.translateZ(0.87);
      o.rotateZ(((i % 2) * Math.PI) / 2);
    },
  );
}
