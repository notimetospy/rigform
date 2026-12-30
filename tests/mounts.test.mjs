import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { prepare } from "../src/components/three/parts/Imported.ts";
import { library, mounting, memoryCenters, seat } from "../app/models.ts";
import { materials } from "../src/components/three/materials.ts";
import { createAio } from "../src/components/three/parts/Aio.ts";
globalThis.self = globalThis;
// Decode the actual GLB geometry. Texture rendering is covered in the browser.
globalThis.createImageBitmap = async () => ({ width: 4, height: 4 });
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const mat = materials("#62e5ff");
const bounds = (o) => new T.Box3().setFromObject(o, true);
const near = (v, t, e = 0.05) =>
  assert.ok(Math.abs(v - t) < e, v + " expected " + t);
async function load(id, b) {
  const buf = fs.readFileSync("public/models/" + id + ".glb");
  const { scene } = await loader.parseAsync(
    buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length),
    "",
  );
  const model = prepare(id, scene, mat, true, b, []);
  seat(model.position, library[id].slot, mounting(b));
  model.updateMatrixWorld(true);
  return model;
}
for (const b of [
  [1, 0, 0, 4, 3, 3, 0, 0, 0],
  [1, 3, 4, 4, 4, 3, 3, 4, 3],
]) {
  const m = mounting(b);
  test("Mounted SSD, GPU PCB and rear covers, board " + b[2], async () => {
    const card = await load("msi-trio", b);
    const drive = await load("990-pro", b);
    let pcb;
    card.traverse((o) => {
      if (o.material?.name === "gpu_card") pcb = bounds(o);
    });
    near(pcb.getCenter(new T.Vector3()).y, m.pci + m.seatY);
    const surface = new T.Box3();
    card.children[0].traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry,
        p = g.attributes.position,
        v = new T.Vector3();
      for (let i = 0; i < (g.index?.count ?? p.count); i++)
        surface.expandByPoint(
          v
            .fromBufferAttribute(p, g.index ? g.index.getX(i) : i)
            .applyMatrix4(o.matrixWorld),
        );
    });
    assert.ok(bounds(drive).min.y > surface.max.y);
    const edge = bounds(card.getObjectByName("PCIe_edge"));
    near(edge.getCenter(new T.Vector3()).y, pcb.getCenter(new T.Vector3()).y);
    assert.ok(edge.min.z < -30 + m.lift && edge.min.z > -40.4 + m.lift);
    assert.ok(bounds(card.getObjectByName("PCIe_board")).max.z > pcb.min.z);
    assert.ok(bounds(card).max.z < 138);
    const chassis = await load("o11-evo", b);
    const slots = chassis.children.filter(
      (o) => o.name.startsWith("Slot") && !o.visible,
    );
    assert.equal(slots.length, 2);
    const heights = slots.map((o) => bounds(o).getCenter(new T.Vector3()).y);
    assert.ok(
      Math.abs(Math.max(...heights) - pcb.getCenter(new T.Vector3()).y) < 3,
    );
  });
  test("Radiator and CPU contact, board " + b[2], async () => {
    if (b[2] === 4) {
      const chip = await load("cpu", b),
        cooler = await load("cooler", b);
      near(bounds(chip).max.z, bounds(cooler.children[0]).min.z);
      near(bounds(cooler).max.y, m.roof);
      const fan = await load("fan", b);
      near(bounds(fan).min.z, m.sideZ);
      near(bounds(fan).getCenter(new T.Vector3()).x, m.sideX);
      near(bounds(await load("psu", b)).min.x, m.psuRear);
    } else {
      const cooler = createAio(mat, 360, undefined, undefined, {
        ...m,
        cpuY: m.cpuY + m.seatY,
      });
      seat(cooler.position, 6, m);
      cooler.updateMatrixWorld(true);
      near(
        bounds(cooler.getObjectByName("MOUNT_COLD_PLATE")).min.z,
        m.contact + m.lift,
      );
      near(bounds(cooler.getObjectByName("MOUNT_RADIATOR")).max.y, m.roof);
    }
  });
  test("Memory seats on separate sockets, board " + b[2], async () => {
    const ram = await load(b[2] === 4 ? "ram" : "t-force", b);
    const slots = memoryCenters(b, 2);
    ram.children.forEach((stick, i) =>
      near(bounds(stick).getCenter(new T.Vector3()).x, slots[i]),
    );
    assert.ok(!bounds(ram.children[0]).intersectsBox(bounds(ram.children[1])));
  });
}
