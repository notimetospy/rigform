"use client";
import { useMemo, useEffect, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import {profilePlacement} from "./profilePlacement";
import { PartRenderer, type PartVisualSpec } from "./PartRenderer";
import type { Mounts } from "./PartModel";

export function ProfileModel({
  spec,
  slug,
  children,
}: {
  spec: PartVisualSpec;
  slug: string;
  children?: (m: Mounts) => ReactNode;
}) {
  const { offset, rotation, mounts } = useMemo(
    () => profilePlacement(spec),
    [spec],
  );
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.domElement.dataset[spec.kind] = slug;
    return () => {
      delete gl.domElement.dataset[spec.kind];
    };
  }, [gl, spec, slug]);
  return (
    <>
      <group position={offset} quaternion={rotation}>
        <PartRenderer spec={spec} />
      </group>
      {children?.(mounts)}
    </>
  );
}

