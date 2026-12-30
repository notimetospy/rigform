"use client";
import { useMemo, useEffect } from "react";
import * as T from "three";
import { mesh, turned } from "./parts/hardware";
import { visualMaterials } from "./materials";
import { printMark } from "./factories/print";
import type { Model } from "./PartModel";

// Both ends are expressed relative to the board, in metres.
export type Radiator = { matrix: T.Matrix4; part: Model };
export function Loop({
  socket,
  radiator,
}: {
  socket: T.Matrix4;
  radiator: Radiator;
}) {
  const { group, m } = useMemo(() => {
    const { part, matrix } = radiator,
      spec = part.visual;
    const group = new T.Group(),
      m = visualMaterials(
        spec?.colors ?? { body: "#262b32", trim: "#89939e" },
        spec?.rgbZones ?? [],
      );
    const pump = new T.Group();
    pump.position.setFromMatrixPosition(socket).multiplyScalar(1000);
    group.add(pump);
    mesh(pump, turned(28, 3), m.copper, 0, 0, 1.5);
    mesh(pump, turned(35, 35, 3), m.body, 0, 0, 20);
    mesh(pump, turned(33, 2), m.trim, 0, 0, 38);
    mesh(pump, turned(31, 3), m.plasticGlossBlack, 0, 0, 40);
    mesh(
      pump,
      new T.TorusGeometry(30, 1, 10, 72),
      m.leds[0] ?? m.trim,
      0,
      0,
      42,
    );
    printMark(pump, m, spec?.label ?? "ARCTIC", 0, 0, 42, 46, 10);
    const length = spec?.dimensionsMm.length ?? part.dimsMm?.[0] ?? 390;
    const depth = spec?.dimensionsMm.height ?? part.dimsMm?.[2] ?? 53;
    for (const s of [-1, 1]) {
      const end = new T.Vector3(length / 2 - 10, -depth + 6, 12 * s)
        .multiplyScalar(0.001)
        .applyMatrix4(matrix)
        .multiplyScalar(1000)
        .sub(pump.position);
      const path = new T.CatmullRomCurve3([
        new T.Vector3(28, s * 9, 22),
        new T.Vector3(48, s * 9, 42),
        new T.Vector3(end.x * 0.61, -18 + s * 10, Math.max(86, end.z + 12)),
        new T.Vector3(end.x - 10, end.y - 36, end.z + s * 6),
        end,
      ]);
      mesh(
        pump,
        new T.TubeGeometry(path, 48, 5.5, 14),
        m.braidedSleeve,
        0,
        0,
        0,
      );
      const ferrule = mesh(pump, turned(7, 13), m.body, 34, s * 9, 28);
      ferrule.rotation.y = Math.PI / 4;
    }
    return { group, m };
  }, [socket, radiator]);
  useEffect(
    () => () => {
      group.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
      m.dispose();
    },
    [group, m],
  );
  return <primitive object={group} scale={0.001} dispose={null} />;
}
