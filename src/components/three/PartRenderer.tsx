"use client";

import { Component, Suspense, useMemo, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import * as T from "three";
import { GpuFactory } from "./factories/GpuFactory";
import { mm } from "./materials";

import { MoboFactory } from "./factories/MoboFactory";
import { CaseFactory } from "./factories/CaseFactory";
import { RamFactory } from "./factories/RamFactory";
import { CpuFactory } from "./factories/CpuFactory";
import { CoolerFactory } from "./factories/CoolerFactory";
import { PsuFactory } from "./factories/PsuFactory";
import { StorageFactory } from "./factories/StorageFactory";
import { FanFactory } from "./factories/FanFactory";
import { CableFactory } from "./factories/CableFactory";
import type { PartVisualSpec } from "./factories/spec";
export type { PartVisualSpec } from "./factories/spec";
function procedural(spec: PartVisualSpec) {
  switch (spec.kind) {
    case "gpu":
      return <GpuFactory spec={spec} />;
    case "mobo":
      return <MoboFactory spec={spec} />;
    case "case":
      return <CaseFactory spec={spec} />;
    case "ram":
      return <RamFactory spec={spec} />;
    case "cpu":
      return <CpuFactory spec={spec} />;
    case "cooler":
      return <CoolerFactory spec={spec} />;
    case "psu":
      return <PsuFactory spec={spec} />;
    case "storage":
      return <StorageFactory spec={spec} />;
    case "fan":
      return <FanFactory spec={spec} />;
    case "cable":
      return <CableFactory spec={spec} />;
  }
}
type Props = { spec: PartVisualSpec };

function Hero({ spec, url }: Props & { url: string }) {
  const { scene } = useGLTF(url);
  const { length, thickness, height } = spec.dimensionsMm;
  const [x, y, z] = spec.heroRotationDeg ?? [0, 0, 0];
  const fitted = useMemo(() => {
    // Never transform or dispose the cached GLTF scene or its resources.
    const aligned = new T.Group();
    aligned.add(scene.clone(true));
    aligned.rotation.set(
      T.MathUtils.degToRad(x),
      T.MathUtils.degToRad(y),
      T.MathUtils.degToRad(z),
      "ZYX",
    );
    const bounds = new T.Box3().setFromObject(aligned, true);
    const size = bounds.getSize(new T.Vector3());
    if (!size.toArray().every((n) => Number.isFinite(n) && n > 0))
      throw Error("Invalid hero bounds");
    aligned.position.copy(bounds.getCenter(new T.Vector3())).negate();
    const result = new T.Group();
    result.add(aligned);
    result.scale.set(length, thickness, height).divide(size);
    return result;
  }, [scene, length, thickness, height, x, y, z]);
  return <primitive object={fitted} dispose={null} />;
}

class AssetBoundary extends Component<{
  children: ReactNode;
  fallback: ReactNode;
}> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Inside an R3F Canvas. Both paths have a centered origin and use metres. */
export function PartRenderer({ spec }: Props) {
  const fallback = procedural(spec);
  const url = spec.heroGlbUrl;
  return (
    <group scale={mm(1)} name={spec.kind}>
      {url ? (
        <AssetBoundary key={url} fallback={fallback}>
          <Suspense fallback={fallback}>
            <Hero spec={spec} url={url} />
          </Suspense>
        </AssetBoundary>
      ) : (
        fallback
      )}
    </group>
  );
}
