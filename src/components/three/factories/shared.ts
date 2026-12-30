import * as T from "three";
import { useLayoutEffect, useRef, createElement } from "react";
import { useThree } from "@react-three/fiber";
import { visualMaterials } from "../materials";
import { block, mesh, repeat, turned } from "../parts/hardware";
import { createFan } from "../parts/Fan";
import type { Kind, Visual } from "./spec";

function tools(spec: Visual<Kind>) {
  const group = new T.Group(),
    m = visualMaterials(spec.colors, spec.rgbZones);
  const light = (name: "rings" | "edge") =>
    m.leds[spec.rgbZones.findIndex((z) => z.zone === name)];
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: T.Material = m.body,
    r = 0.6,
  ) => mesh(group, block(w, h, d, r), mat, x, y, z);
  const disc = (
    x: number,
    y: number,
    z: number,
    r: number,
    d: number,
    mat: T.Material = m.trim,
  ) => mesh(group, turned(r, d), mat, x, y, z);
  const row = (
    n: number,
    geo: T.BufferGeometry,
    mat: T.Material,
    place: (o: T.Object3D, i: number) => void,
  ) => repeat(group, geo, mat, n, place);
  const fan = (
    x: number,
    y: number,
    z: number,
    size: number,
    depth: number,
    infinity = false,
  ) => {
    const f = createFan(
      {
        ...m,
        steelBlackPowder: m.body,
        titanium: m.trim,
        rgbEmissive: light("rings") ?? m.trim,
      },
      { size, depth, infinity, lit: !!light("rings"), count: infinity ? 9 : 7 },
    );
    f.position.set(x, y, z);
    group.add(f);
    return f;
  };
  return { group, m, box, disc, row, light, fan };
}
type Tools = ReturnType<typeof tools>;
// Build in reference mm then fit the complete assembly to the requested envelope.
export function factory<K extends Kind>(
  kind: K,
  draw: (ctx: Tools, spec: Visual<K>) => void,
) {
  function build(spec: Visual<K>) {
    const ctx = tools(spec);
    draw(ctx, spec);
    const { group, m } = ctx;
    const bounds = new T.Box3().setFromObject(group, true),
      size = bounds.getSize(new T.Vector3());
    group.position.copy(bounds.getCenter(new T.Vector3())).negate();
    const root = new T.Group();
    root.add(group);
    const d = spec.dimensionsMm;
    root.scale.set(d.length, d.thickness, d.height).divide(size);
    return { root, m, photo: [size.x, size.y, size.z] as const };
  }
  function Factory({ spec }: { spec: Visual<K> }) {
    const ref = useRef<T.Group>(null),
      invalidate = useThree((s) => s.invalidate);
    useLayoutEffect(() => {
      const parent = ref.current!,
        {
          root,
          m,
          photo: [w, h, d],
        } = build(spec);
      parent.add(root);
      let active = true;
      if (spec.textureUrl)
        new T.TextureLoader().load(
          spec.textureUrl,
          (texture) => {
            if (!active) {
              texture.dispose();
              return;
            }
            texture.colorSpace = T.SRGBColorSpace;
            mesh(
              root,
              new T.PlaneGeometry(w, h),
              m.decal(texture),
              0,
              0,
              d / 2 + 0.03,
              "Photo",
            );
            invalidate();
          },
          undefined,
          () => {},
        );
      invalidate();
      return () => {
        active = false;
        parent.remove(root);
        const shapes = new Set<T.BufferGeometry>();
        root.traverse((o) => {
          if (o instanceof T.InstancedMesh) o.dispose();
          if (o instanceof T.Mesh) shapes.add(o.geometry);
        });
        shapes.forEach((g) => g.dispose());
        m.dispose();
      };
    }, [spec, invalidate]);
    return createElement("group", { name: kind + " factory", ref });
  }
  return Object.assign(Factory, { build });
}
