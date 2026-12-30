import fs from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { photo } from "./photos.mjs";
import { dimm } from "./dimm.mjs";

const root = ".model-work/local/";
export async function localModel(p, dir) {
  const dest = dir + "/source.glb";
  const metadata = {
    generated: true,
    source: p.imageUrls,
    imageSource: p.imageSource,
    dimensionsSource: p.source,
    license:
      "Local reconstruction. Check product photo rights before publishing.",
  };
  const procedural = async () => {
    const { mechanical } = await import("./mechanical.mjs");
    await mechanical(p, dest);
    if (p.category === "case")
      return {
        source: p.source,
        author: "Lian Li",
        license: "Manufacturer STEP conversion, local review only",
        rotationDeg: [0, 0, 0],
      };
    return {
      ...metadata,
      revision: 2,
      author: "Rigform mechanical reconstruction",
      rotationDeg: [0, 0, 0],
    };
  };
  if (
    ["fan", "psu", "cooler", "gpu", "cpu", "storage"].includes(p.category) ||
    p.slug === "o11-dynamic-evo" ||
    (p.category === "ram" &&
      (process.argv.includes("--neural-single-dimms") ||
        process.argv.includes("--repair")))
  )
    return procedural();
  const input = await photo(p.imageUrls[0]);
  if (p.category === "ram" && !process.argv.includes("--neural-single-dimms")) {
    try {
      fs.writeFileSync(dest, await dimm(input, p.dimsMm));
    } catch (error) {
      if (error.message.includes("clear front view")) return procedural();
      throw error;
    }
    return {
      ...metadata,
      author: "Local DIMM profile reconstruction",
      rotationDeg: [0, 0, 0],
    };
  }
  if (
    !fs.existsSync(root + "verified.ckpt") &&
    (!fs.existsSync(root + "model.ckpt") ||
      fs.statSync(root + "model.ckpt").size !== 1677246742)
  )
    throw Error(
      "TripoSR weights are still downloading. Retry when the local setup has finished.",
    );
  const python =
    root +
    (process.platform === "win32"
      ? "env/Scripts/python.exe"
      : "env/bin/python");
  await promisify(execFile)(
    python,
    ["scripts/models/triposr.py", input, dest],
    { windowsHide: true, timeout: 600000 },
  );
  return { ...metadata, author: "TripoSR local CPU" };
}
