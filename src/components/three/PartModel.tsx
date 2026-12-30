"use client";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useEffect, type ReactNode } from "react";
import { KTX2Loader } from "three-stdlib";
import * as T from "three";
import { semanticMaterial } from "./materials";
import type { PartVisualSpec } from "./PartRenderer";
import { ProfileModel } from "./ProfileModel";
export type Model = {
  slug: string;
  category: string;
  glbUrl: string;
  visual?: PartVisualSpec;
  dimsMm?: number[];
  clearance?: number;
  inspectOnly?: boolean;
};
export type Mounts = Map<string, T.Matrix4>;
const decoders = new WeakMap<T.WebGLRenderer, KTX2Loader>();
export function PartModel({
  part,
  children,
}: {
  part: Model;
  children?: (mounts: Mounts) => ReactNode;
}) {
  if (!part.glbUrl && part.visual)
    return (
      <ProfileModel slug={part.slug} spec={part.visual}>
        {children}
      </ProfileModel>
    );
  return <Loaded part={part}>{children}</Loaded>;
}
function Loaded({
  part,
  children,
}: {
  part: Model;
  children?: (mounts: Mounts) => ReactNode;
}) {
  const gl = useThree((s) => s.gl);
  const { scene } = useGLTF(part.glbUrl, false, true, (loader) => {
    let decoder = decoders.get(gl);
    if (!decoder) {
      decoder = new KTX2Loader().setTranscoderPath("/basis/").detectSupport(gl);
      decoders.set(gl, decoder);
    }
    loader.setKTX2Loader(decoder);
  });
  const { model, fans, mounts, owned } = useMemo(() => {
    const model = scene.clone(true),
      fans: T.Object3D[] = [],
      mounts: Mounts = new Map(),
      owned = new Set<T.Material>();
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (o.name.startsWith("MOUNT_")) {
        const position = new T.Vector3(),
          rotation = new T.Quaternion();
        o.matrixWorld.decompose(position, rotation, new T.Vector3());
        mounts.set(
          o.name.slice(6),
          new T.Matrix4().compose(
            position,
            rotation.normalize(),
            new T.Vector3(1, 1, 1),
          ),
        );
        o.visible = false;
      }
      if (o.name.startsWith("FAN_")) fans.push(o);
      if (!(o as T.Mesh).isMesh) return;
      const mesh = o as T.Mesh;
      mesh.castShadow = mesh.receiveShadow = true;
      function bind(m: T.Material) {
        let tag = m.name;
        for (let parent: T.Object3D | null = o; parent; parent = parent.parent)
          if (/^(RGB|GLASS)_/.test(parent.name)) {
            tag = parent.name;
            break;
          }
        const material = semanticMaterial(tag, m);
        if (material !== m) owned.add(material);
        return material;
      }
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(bind)
        : bind(mesh.material);
    });
    if (part.inspectOnly) {
      // Fit the original mesh uniformly for inspection. These coordinates never enter a build.
      const turn = new T.Group();
      turn.add(model);
      const span = new T.Box3()
        .setFromObject(turn, true)
        .getSize(new T.Vector3());
      const thin = Math.min(span.x, span.y, span.z);
      if (!["case", "psu"].includes(part.category)) {
        if (thin === span.y) turn.rotateX(Math.PI / 2);
        else if (thin === span.x) turn.rotateY(-Math.PI / 2);
        const front = new T.Box3()
          .setFromObject(turn, true)
          .getSize(new T.Vector3());
        if (
          front.y > front.x * 1.25 &&
          ["gpu", "ram", "storage"].includes(part.category)
        )
          turn.rotateOnWorldAxis(new T.Vector3(0, 0, 1), Math.PI / 2);
      }
      const box = new T.Box3().setFromObject(turn, true);
      const longest = Math.max(...box.getSize(new T.Vector3()).toArray());
      if (!Number.isFinite(longest) || longest <= 0) throw Error("Empty model");
      const group = new T.Group();
      turn.position.copy(box.getCenter(new T.Vector3())).negate();
      group.add(turn);
      group.scale.setScalar(0.36 / longest);
      return {
        model: group,
        fans: [],
        mounts: new Map<string, T.Matrix4>(),
        owned,
      };
    }
    return { model, fans, mounts, owned };
  }, [scene, part.category, part.inspectOnly]);
  useEffect(() => {
    gl.domElement.dataset[part.category] = part.slug;
    return () => {
      delete gl.domElement.dataset[part.category];
      owned.forEach((m) => m.dispose());
    };
  }, [gl, owned, part.category, part.slug]);
  useFrame((_, dt) => {
    for (const fan of fans) fan.rotateZ(-dt * 12);
  });
  return (
    <>
      <primitive object={model} dispose={null} />
      {children?.(mounts)}
    </>
  );
}
export default PartModel;
