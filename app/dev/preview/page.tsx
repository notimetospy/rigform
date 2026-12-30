"use client";
import { useEffect, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { PMREMGenerator } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  Box,
  Cpu,
  Computer,
  MemoryStick,
  Microchip,
  PcCase,
  Wind,
  Plug,
  Fan,
  HardDrive,
  Cable,
  RotateCcw,
  Play,
  Pause,
  ArrowLeft,
  Check,
  Braces,
} from "lucide-react";
import { PartRenderer } from "../../../src/components/three/PartRenderer";
import {
  presets,
  validateSpec,
  type Kind,
  type PartVisualSpec,
} from "../../../src/components/three/factories/spec";
import css from "./preview.module.css";

const parts = {
  gpu: ["Graphics card", Computer, 320, 58, 136, "triple"],
  mobo: ["Motherboard", Microchip, 244, 305, 36, "atx"],
  case: ["Case", PcCase, 465, 455, 285, "panoramic"],
  ram: ["Memory", MemoryStick, 135, 44, 8, "performance"],
  cpu: ["Processor", Cpu, 40, 40, 4, "am5"],
  cooler: ["CPU cooler", Wind, 125, 155, 145, "dual-tower"],
  psu: ["Power supply", Plug, 160, 150, 86, "modular"],
  storage: ["Storage", HardDrive, 80, 22, 2.4, "m2"],
  fan: ["Case fan", Fan, 120, 120, 25, "infinity"],
  cable: ["Cable", Cable, 300, 51, 60, "atx"],
} as const;
const kinds = Object.keys(parts) as Kind[];
const sizes: Record<string, number[]> = {
  single: [165, 34, 98],
  dual: [242, 42, 115],
  triple: [320, 58, 136],
  atx: [244, 305, 36],
  "micro-atx": [244, 244, 36],
  "mini-itx": [170, 170, 36],
  sata: [100, 70, 7],
  m2: [80, 22, 2.4],
  pcie: [300, 20, 60],
  "low-profile": [133, 32, 7],
  performance: [135, 44, 8],
  tower: [125, 155, 75],
  "dual-tower": [125, 155, 145],
  lga: [37.5, 45, 4],
  am5: [40, 40, 4],
};
function presetSpec(spec: PartVisualSpec, preset: string) {
  const [length, thickness, height] =
    spec.kind === "cable" && preset === "atx"
      ? [300, 51, 60]
      : (sizes[preset] ?? parts[spec.kind].slice(2, 5));
  return validateSpec({
    ...spec,
    preset,
    dimensionsMm: { length, thickness, height },
  });
}
function example(kind: Kind) {
  const [, , length, thickness, height, preset] = parts[kind];
  return validateSpec({
    kind,
    dimensionsMm: { length, thickness, height },
    preset,
    colors: { body: kind === "cpu" ? "#185043" : "#343a47", trim: "#b2bcca" },
    rgbZones: (["fan", "cooler", "gpu", "case"].includes(kind)
      ? ["rings", "edge"]
      : kind === "cpu"
        ? []
        : ["edge"]
    ).map((zone) => ({ zone, color: "#58e4ff", intensity: 1.75 })),
  });
}
const format = (s: PartVisualSpec) => JSON.stringify(s, null, 2);
function Studio() {
  const { gl, scene, invalidate } = useThree();
  useEffect(() => {
    const gen = new PMREMGenerator(gl),
      room = new RoomEnvironment(),
      env = gen.fromScene(room);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.86;
    room.dispose();
    gen.dispose();
    invalidate();
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene, invalidate]);
  return null;
}
function View({ spec, spin }: { spec: PartVisualSpec; spin: boolean }) {
  const { camera, size, invalidate } = useThree();
  const d = spec.dimensionsMm;
  const diagonal = Math.hypot(d.length, d.thickness, d.height);
  useEffect(() => {
    const gpu = spec.kind === "gpu";
    camera.position
      .set(0.49, gpu ? -1 : spec.kind === "case" ? 0.32 : 0.38, gpu ? 0.66 : 1)
      .setLength(4.6 * Math.max(1, size.height / size.width));
    camera.lookAt(0, 0, 0);
    invalidate();
  }, [camera, spec.kind, size.width, size.height, invalidate]);
  return (
    <>
      <group scale={2400 / diagonal}>
        <PartRenderer spec={spec} />
      </group>
      <OrbitControls
        autoRotate={spin}
        autoRotateSpeed={1.6}
        enablePan={false}
        minDistance={1.35}
        maxDistance={18}
        makeDefault
      />
    </>
  );
}
export default function Preview() {
  const [spec, set] = useState(() => example("gpu")),
    [draft, write] = useState(() => format(spec)),
    [error, fail] = useState(""),
    [spin, rotate] = useState(false),
    [revision, reset] = useState(0);
  const { kind, dimensionsMm: d } = spec;
  function display(next: PartVisualSpec) {
    set(next);
    write(format(next));
    fail("");
    reset((n) => n + 1);
  }
  function apply() {
    try {
      display(validateSpec(JSON.parse(draft)));
    } catch (e) {
      fail(e instanceof Error ? e.message : "Invalid JSON");
    }
  }
  return (
    <div className={css.lab}>
      <div className={css.bar}>
        <Box />
        <strong>Rigform</strong>
        <span>/</span>Part preview
        <a href="/">
          <ArrowLeft /> Configurator
        </a>
      </div>
      <div className={css.parts}>
        <div className={css.label}>Factories · 10</div>
        {kinds.map((k) => {
          const [title, Icon] = parts[k];
          return (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => display(example(k))}
            >
              <Icon />
              {title}
            </button>
          );
        })}
      </div>
      <div className={css.stage}>
        <div className={css.heading}>
          <div className={css.label}>
            {spec.heroGlbUrl ? "GLB with factory fallback" : "Procedural model"}
          </div>
          <h2>{parts[kind][0]}</h2>
          <span>
            {d.length} × {d.thickness} × {d.height} mm
          </span>
        </div>
        <Canvas
          frameloop={spin ? "always" : "demand"}
          dpr={[1, 2]}
          camera={{ fov: 36, near: 0.01, far: 60 }}
          gl={{ antialias: true }}
        >
          <Studio />
          <hemisphereLight intensity={0.7} />
          <directionalLight position={[3, 4, 5]} intensity={2.2} />
          <directionalLight position={[-3, -4, 1]} intensity={1.7} />
          <View key={revision} spec={spec} spin={spin} />
        </Canvas>
        <div className={css.controls}>
          <button onClick={() => rotate(!spin)}>
            {spin ? <Pause /> : <Play />}
            {spin ? "Pause" : "Spin"}
          </button>
          <button onClick={() => reset((n) => n + 1)}>
            <RotateCcw />
            Reset view
          </button>
        </div>
      </div>
      <div className={css.editor}>
        <div className={css.title}>
          <Braces /> Visual spec
          <button onClick={() => display(example(kind))}>Restore</button>
        </div>
        <label>
          Preset
          <select
            value={spec.preset}
            onChange={(e) => display(presetSpec(spec, e.target.value))}
          >
            {presets[kind].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <textarea
          spellCheck={false}
          aria-label="JSON specification"
          value={draft}
          onChange={(e) => {
            write(e.target.value);
            fail("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) apply();
          }}
        />
        {error && <div role="alert">{error}</div>}
        <button className={css.apply} onClick={apply}>
          <Check />
          Apply JSON
        </button>
      </div>
    </div>
  );
}
