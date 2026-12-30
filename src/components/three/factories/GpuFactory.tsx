import { printMark } from "./print";
import { useLayoutEffect, useRef } from "react";
import { useThree } from "@react-three/fiber";
import * as T from "three";
import type { PartVisualSpec } from "../PartRenderer";
import { visualMaterials } from "../materials.ts";
import { block, mesh, repeat, turned, tau } from "../parts/hardware.ts";
import { blade } from "../parts/Fan.ts";

type Spec = Extract<PartVisualSpec, { kind: "gpu" }>;

// Local millimetres. I/O at -X, fans toward -Y and motherboard edge at -Z.
export function buildGpu(spec: Spec) {
  const { length: L, thickness: D, height: H } = spec.dimensionsMm;
  const count = { single: 1, dual: 2, triple: 3 }[spec.preset];
  if (
    !count ||
    ![L, D, H].every(Number.isFinite) ||
    L < 120 ||
    D < 18 ||
    H < 60
  )
    throw RangeError("Invalid GPU preset or envelope");
  const card = new T.Group();
  const m = visualMaterials(spec.colors, spec.rgbZones);
  const zone = (id: "rings" | "edge") =>
    m.leds[spec.rgbZones.findIndex((z) => z.zone === id)];
  const left = -L / 2,
    bottom = -D / 2,
    front = H / 2;
  const coreHeight = H - 12;
  const pcb = D / 2 - 4;
  mesh(
    card,
    block(L - 5, 2, coreHeight, 1),
    m.body,
    1,
    D / 2 - 1,
    5,
    "Backplate",
  );
  mesh(card, block(L - 6, 1.6, coreHeight - 2), m.pcbBlack, 1, pcb, 5, "PCB");
  mesh(card, block(2, D, H - 6), m.titanium, left + 1, 0, 3, "IO");
  repeat(
    card,
    block(1, 6, 14),
    m.rubber,
    4,
    (o, i) => o.position.set(left + 0.5, 1, ((i - 1.5) * (H - 15)) / 4 + 3),
    "Ports",
  );
  for (const [offset, n] of [
    [0, 11],
    [13, 71],
  ]) {
    const start = left + Math.min(41, L - 88) + offset;
    mesh(card, block(n, 1.5, 12), m.pcbBlack, start + n / 2, pcb, -front + 6);
    repeat(
      card,
      block(0.72, 1.6, 6, 0.06),
      m.goldContacts,
      n,
      (o, i) => o.position.set(start + i + 0.5, pcb, -front + 3.5),
      "PCIe",
    );
  }
  const fins = Math.floor((L - 12) / 1.7);
  repeat(
    card,
    block(0.5, D - 14, H - 20, 0.15),
    m.titanium,
    fins,
    (o, i) => o.position.set(left + 7 + i * 1.7, 1, 5),
    "Fins",
  );
  mesh(
    card,
    block(L - 3, 3, coreHeight, 1.4),
    m.body,
    1.5,
    bottom + 7,
    5,
    "Shroud",
  );
  for (const sign of [-1, 1]) {
    mesh(
      card,
      block(L - 3, 8, 4, 1.6),
      m.body,
      1.5,
      bottom + 4,
      5 + sign * (coreHeight / 2 - 2),
    );
  }
  mesh(card, block(L * 0.63, 6, 2, 1), m.body, 0, 0, front - 1);
  mesh(
    card,
    block(L * 0.57, 1.4, 0.6, 0.25),
    zone("edge") ?? m.trim,
    0,
    spec.label ? -Math.min(10, D / 2 - 3) : 0,
    front - 0.3,
    "Edge",
  );
  const pitch = (L - 8) / count,
    r = Math.min(pitch - 4, H - 24) / 2;
  const centers = Array.from(
    { length: count },
    (_, i) => new T.Vector3(1 + pitch * (i - (count - 1) / 2), bottom + 3, 5),
  );
  function orient(o: T.Object3D, i: number) {
    o.position.copy(centers[i]);
    o.rotation.x = Math.PI / 2;
  }
  repeat(
    card,
    turned(r, 1),
    m.rubber,
    count,
    (o, i) => {
      orient(o, i);
      o.position.y += 2;
    },
    "Recess",
  );
  repeat(
    card,
    new T.TorusGeometry(r - 1, 1, 8, 72),
    zone("rings") ?? m.trim,
    count,
    orient,
    "Bezels",
  );
  repeat(card, turned(r * 0.34, 5), m.body, count, orient, "Hubs");
  repeat(
    card,
    turned(r * 0.23, 0.5, 0.15),
    m.trim,
    count,
    (o, i) => {
      orient(o, i);
      o.position.y -= 2.6;
    },
    "Caps",
  );
  repeat(
    card,
    blade(9),
    m.darkRotor,
    9 * count,
    (o, i) => {
      orient(o, Math.floor(i / 9));
      o.rotateZ((i * tau) / 9);
      o.scale.set((r - 2) / 55, (r - 2) / 55, 0.22);
    },
    "Blades",
  );
  if (spec.label) {
    const dark = m.body.color.getHex() < 0x999999;
    mesh(
      card,
      block(L * 0.63, Math.min(19, D - 16), 2, 1),
      m.body,
      0,
      0,
      front - 1,
    );
    printMark(
      card,
      m,
      spec.label,
      0,
      0,
      front + 0.04,
      L * 0.55,
      Math.min(16, D - 18),
      dark,
    );
    for (const c of centers)
      printMark(
        card,
        m,
        spec.label.split(" · ")[0],
        c.x,
        bottom + 0.1,
        c.z,
        r * 0.39,
        r * 0.11,
        false,
        Math.PI / 2,
      );
    repeat(
      card,
      turned(1.7, 1),
      m.titanium,
      4,
      (o, i) => {
        o.position.set(
          (i % 2 ? 1 : -1) * (L / 2 - 7),
          bottom + 0.5,
          5 + (i < 2 ? 1 : -1) * (coreHeight / 2 - 6),
        );
        o.rotation.x = Math.PI / 2;
      },
      "Fasteners",
    );
  }
  return { card, m };
}

export function GpuFactory({ spec }: { spec: Spec }) {
  const mount = useRef<T.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    const root = mount.current!;
    const { card, m } = buildGpu(spec);
    root.add(card);
    let active = true;
    // Project an orthographic product image onto the outward-facing backplate.
    if (spec.textureUrl)
      new T.TextureLoader().load(
        spec.textureUrl,
        (map) => {
          if (!active) {
            map.dispose();
            return;
          }
          map.colorSpace = T.SRGBColorSpace;
          const { length, thickness, height } = spec.dimensionsMm;
          const photo = mesh(
            card,
            new T.PlaneGeometry(length - 8, height - 16),
            m.decal(map),
            1,
            thickness / 2 + 0.03,
            5,
            "Photo",
          );
          photo.rotation.x = -Math.PI / 2;
          invalidate();
        },
        undefined,
        () => {
          /* Keep the plain backplate when the photo is unavailable. */
        },
      );
    invalidate();
    return () => {
      active = false;
      root.remove(card);
      card.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
      m.dispose();
    };
  }, [spec, invalidate]);
  return <group ref={mount} name="GPU factory" />;
}
