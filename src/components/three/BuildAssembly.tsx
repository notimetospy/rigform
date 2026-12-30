"use client";
import { Loop, type Radiator } from "./Loop";
import { Matrix4 } from "three";
import { PartModel, type Model, type Mounts } from "./PartModel";
export function BuildAssembly({ parts }: { parts: Model[] }) {
  const root =
    parts.find((p) => p.category === "case") ??
    parts.find((p) => p.category === "mobo") ??
    parts[0];
  if (!root) return null;
  if (parts.some((p) => p.inspectOnly))
    return parts.length === 1 ? <PartModel part={root} /> : null;
  // Prefer case anchors for radiators. The board owns slots and socket devices.
  function branch(
    part: Model,
    rest: Model[],
    radiator?: Radiator,
  ): React.ReactElement {
    return (
      <PartModel part={part}>
        {(mounts: Mounts) => {
          const free = new Map(mounts);
          const children = rest.flatMap((child) => {
            const air =
              child.category === "cooler" &&
              child.visual &&
              child.visual.preset !== "radiator";
            if (
              child.category === "cooler" &&
              (air ? part.category !== "mobo" : part.category !== "case")
            )
              return [];
            if (child.visual?.preset === "sata") {
              if (part.category !== "case") return [];
              // Drive tray behind the board, above the PSU.
              const depth =
                part.visual?.dimensionsMm.height ?? part.dimsMm?.[1] ?? 285;
              const matrix = new Matrix4()
                .makeTranslation(-0.065, 0.065, -depth * 0.00023)
                .multiply(new Matrix4().makeRotationY(Math.PI));
              return [{ child, key: "SATA", matrix }];
            }
            const k = child.category.toUpperCase();
            const key = [...free.keys()].find(
              (s) => s === k || s.startsWith(k + "_"),
            );
            if (!key) return [];
            const matrix = free.get(key)!.clone();
            if (child.category === "mobo" && child.visual) {
              const { length, thickness } = child.visual.dimensionsMm;
              matrix.multiply(
                new Matrix4().makeTranslation(
                  (length - 244) / 2000,
                  (305 - thickness) / 2000,
                  0,
                ),
              );
            }
            free.delete(key);
            return [{ child, key, matrix }];
          });
          const remaining = rest.filter(
            (p) => !children.some((c) => c.child === p),
          );
          const socket =
            part.category === "mobo" ? mounts.get("COOLER") : undefined;
          const top = children.find(
            (c) => c.child.category === "cooler" && part.category === "case",
          );
          return (
            <>
              {socket && radiator && (
                <Loop socket={socket} radiator={radiator} />
              )}
              {children.map(({ child, key, matrix }) => {
                const next = remaining.filter(
                  (p) =>
                    child.category === "mobo" ||
                    (child.category === "cooler" &&
                      p.category === "fan" &&
                      !children.some((c) => c.child.category === "mobo")),
                );
                return (
                  <group
                    key={child.slug + key}
                    matrixAutoUpdate={false}
                    matrix={matrix}
                  >
                    {branch(
                      child,
                      next,
                      top && child.category === "mobo"
                        ? {
                            matrix: matrix
                              .clone()
                              .invert()
                              .multiply(top.matrix),
                            part: top.child,
                          }
                        : undefined,
                    )}
                  </group>
                );
              })}
            </>
          );
        }}
      </PartModel>
    );
  }
  if (parts.length === 1 && root.category === "gpu")
    return (
      <group rotation={[-1.12, 0, 0]}>
        <PartModel part={root} />
      </group>
    );
  if (
    parts.length === 1 &&
    root.category === "cooler" &&
    (!root.visual || root.visual.preset === "radiator")
  )
    return (
      <group rotation={[-1.12, 0, 0]}>
        <PartModel part={root} />
      </group>
    );
  if (parts.length === 1 && root.category === "psu" && !root.visual)
    return (
      <group rotation={[-1.05, -0.22, 0, "YXZ"]}>
        <PartModel part={root} />
      </group>
    );
  if (parts.length === 1 && root.category === "ram") {
    return (
      <group quaternion={[-0.5, -0.5, -0.5, 0.5]}>
        <PartModel part={root} />
      </group>
    );
  }
  return branch(
    root,
    parts.filter((p) => p !== root),
  );
}
export default BuildAssembly;
