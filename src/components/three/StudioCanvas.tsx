"use client";
import { Canvas } from "@react-three/fiber";
import {
  Environment,
  Lightformer,
  ContactShadows,
  OrbitControls,
  Bounds,
} from "@react-three/drei";
import { EffectComposer, N8AO, Bloom, SMAA } from "@react-three/postprocessing";
import { AgXToneMapping } from "three";
import { useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect } from "react";
import BuildAssembly from "./BuildAssembly";
import type { Model } from "./PartModel";
function GlassControl({ enabled }: { enabled: boolean }) {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    scene.traverse((o) => {
      if (o.name.startsWith("GLASS_")) o.visible = enabled;
    });
  }, [scene, enabled]);
  return null;
}
export function StudioCanvas({
  parts,
  view = "Perspective",
  glass = true,
}: {
  parts: Model[];
  view?: string;
  glass?: boolean;
}) {
  const views: Record<string, [number, number, number]> = {
    Front: [0, 0, 1],
    Side: [1, 0, 0],
    Rear: [0, 0, -1],
    Top: [0, 1, 0.0001],
    Underside: [0, -1, 0.0001],
  };
  const id = parts.map((p) => p.slug).join("/");
  return (
    <Canvas
      gl={{ preserveDrawingBuffer: true }}
      shadows="percentage"
      camera={{
        fov: 30,
        position: views[view] ?? [0.61, 0.34, 0.84],
        near: 0.001,
        far: 20,
      }}
      dpr={[1.3, 1.75]}
      onCreated={({ gl }) => {
        gl.transmissionResolutionScale = 1;
        gl.toneMapping = AgXToneMapping;
        gl.toneMappingExposure = 1.02;
      }}
    >
      <color attach="background" args={["#eef0f2"]} />
      <Environment resolution={512}>
        {(
          [
            [2, 3, 2],
            [-3, 1, 1],
            [0, 2, -3],
            [0, -3, 1],
          ] as [number, number, number][]
        ).map((position, i) => (
          <Lightformer
            key={i}
            position={position}
            color={["#fffdfa", "#e0e9fa", "#fff6ee", "#dce1ea"][i]}
            intensity={[4.5, 4, 4, 0.75][i]}
            scale={[4, 3, 1]}
            onUpdate={(o) => o.lookAt(0, 0, 0)}
          />
        ))}
      </Environment>
      <directionalLight
        position={[-1, 2, 2]}
        color="#fff6ea"
        intensity={2.2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-0.6}
        shadow-camera-right={0.6}
        shadow-camera-top={0.6}
        shadow-camera-bottom={-0.6}
        shadow-bias={-0.0001}
      />
      <directionalLight position={[3, 1, 1]} intensity={1.2} color="#f0f6ff" />
      <OrbitControls makeDefault enableDamping />
      <Suspense fallback={null}>
        <Bounds
          fit
          clip
          observe
          margin={parts[0]?.inspectOnly ? 1.42 : 1.83}
          key={id}
        >
          <BuildAssembly parts={parts} />
          <GlassControl enabled={glass} />
        </Bounds>
        {!parts[0]?.inspectOnly && (
          <ContactShadows
            position={[0, -(parts[0]?.dimsMm?.[1] ?? 476) / 2000 - 0.001, 0]}
            opacity={0.45}
            scale={1.6}
            blur={4.5}
            far={0.14}
            frames={1}
            key={"shadow" + id}
          />
        )}
      </Suspense>
      <EffectComposer multisampling={0}>
        <N8AO aoRadius={0.015} intensity={1.4} />
        <Bloom luminanceThreshold={1} mipmapBlur intensity={0.28} />
        <SMAA />
      </EffectComposer>
    </Canvas>
  );
}
export default StudioCanvas;
