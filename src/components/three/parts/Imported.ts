import { scans } from "../../../../app/scans.ts";
import {
  assets,
  matchesModel,
  seat,
  mounting,
  memoryCenters,
} from "../../../../app/models.ts";
import { catalog } from "../../../../app/catalog.ts";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { Finish } from "./hardware.ts";

import { block, mesh, turned, repeat } from "./hardware.ts";

// The display models omit part of the edge connector. Fill the span
// between the card PCB and the upper x16 socket, leaving the key gap.
function connector(group: T.Group, m: Finish, x: number, y: number) {
  mesh(group, block(87, 1.55, 27, 0.15), m.pcbBlack, x, y, -15, "PCIe_board");
  for (const [count, left] of [
    [11, x - 42],
    [71, x - 29],
  ]) {
    mesh(
      group,
      block(count, 1.55, 8, 0.1),
      m.pcbBlack,
      left + count / 2,
      y,
      -32.5,
      "PCIe_edge",
    );
    for (const side of [-1, 1])
      repeat(
        group,
        block(0.72, 0.08, 6, 0.03),
        m.goldContacts,
        count,
        (o, i) => o.position.set(left + i + 0.5, y + side * 0.8, -33),
        "PCIe_contacts",
      );
  }
}
function powerLeads(group: T.Group, mat: Finish) {
  // Three PCIe 8-pin receptacles on the outer edge of the Gaming X Trio.
  for (let i = 0; i < 3; i++) {
    const cx = 39 + 19 * i;
    mesh(group, block(18.3, 10.8, 14), mat.plasticMatteBlack, cx, -47, 113);
    mesh(group, block(7, 2.5, 10), mat.steelBlackPowder, cx, -41, 115);
    for (let j = 0; j < 8; j++) {
      const x = cx + 3.9 * ((j % 4) - 1.5),
        y = -47 + (j < 4 ? 2 : -2);
      const curve = new T.CatmullRomCurve3(
        [
          [x, y, 119],
          [x, y - 3, 127],
          [x - 3, y - 22, 132 + (j < 4 ? 3 : 0)],
          [x - 10, -115, 114 + (j < 4 ? 4 : 0)],
          [x - 12, -124 - i * 6, 64 + (j < 4 ? 5 : 0)],
          [49 + 4 * (j % 4), -115 - i * 10 - (j < 4 ? 0 : 4), -65],
        ].map((p) => new T.Vector3(...p)),
      );
      mesh(group, new T.TubeGeometry(curve, 32, 1.68, 8), mat.braidedSleeve);
    }
  }
}
type Point = [number, number, number];
const HALF = Math.PI / 2;
type Asset = keyof typeof assets;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

function fit(scene: T.Group, angles: Point, dimensions: Point, center: Point) {
  const aligned = new T.Group();
  aligned.add(scene);
  scene.rotation.set(...angles, "ZYX");
  const bounds = new T.Box3().setFromObject(aligned, true);
  if (bounds.isEmpty()) throw Error("Empty model");
  const size = bounds.getSize(new T.Vector3());
  const mid = bounds.getCenter(new T.Vector3());
  // The MSI file includes outlying planes beyond the cooler body. Fit the housing instead.
  if (dimensions[0] === 323) {
    size.y = 1.21;
    mid.y += 0.195;
  }
  const envelope = new T.Group();
  envelope.add(aligned);
  aligned.position.copy(mid).negate();
  envelope.scale.set(...dimensions).divide(size);
  envelope.position.set(...center);
  return envelope;
}

// Some exports batch unrelated decals into the same primitive. Remove only
// faces wholly contained in the unwanted region, preserving UVs and normals.
function omitFaces(
  o: T.Mesh,
  origin: T.Vector3,
  inside: (v: T.Vector3) => boolean,
) {
  const g = o.geometry,
    p = g.attributes.position,
    index = g.index;
  if (!index) return;
  const mask = new Uint8Array(p.count),
    v = new T.Vector3();
  for (let i = 0; i < p.count; i++)
    mask[i] = Number(
      inside(
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).sub(origin),
      ),
    );
  const keep: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    if (!mask[a] || !mask[b] || !mask[c]) keep.push(a, b, c);
  }
  g.setIndex(keep);
}

export function prepare(
  id: Asset,
  scene: T.Group,
  m: Finish,
  glass: boolean,
  build: number[],
  fans: T.Object3D[],
) {
  const strix = mounting(build).covers[0] === 41;
  const mount = mounting(build);
  const { pci, ssd, covers, contact } = mount;
  const cx = mount.cpuX,
    cy = mount.cpuY + (id === "cooler" ? mount.seatY : 0);
  const parts: T.Mesh<T.BufferGeometry, T.Material>[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (o instanceof T.Mesh) parts.push(o);
  });
  const group = new T.Group();

  const d = scans[id];
  if (d) {
    const [w, h, l] = d.size;
    const place = (x: number, y: number, z: number) =>
      fit(scene, d.angles, d.size, [x, y, z]);
    if (d.slot === 1) return place(cx, cy, contact - l / 2);
    if (id === "strixsilver") return place(-102, 7, -21);
    if (id === "783d063a") return place(-120, 35, -22);
    if (d.slot === 5 && w > 80) {
      // SATA drives use a tray behind the motherboard, independent of the M.2 socket.
      const y = 80 - mount.seatY,
        z = -64 - mount.lift;
      group.add(place(-113, y, z - l / 2));
      mesh(group, block(w + 9, h + 5, 3), m.steelBlackPowder, -113, y, z + 1.5);
      for (const side of [-1, 1]) {
        mesh(
          group,
          block(3, h, 17),
          m.caseSteel,
          -113 + side * (w / 2 + 2),
          y,
          z + 10,
        );
        for (const end of [-1, 1])
          mesh(
            group,
            turned(2, 1),
            m.titanium,
            -113 + side * (w / 2 - 5),
            y + end * (h / 2 - 7),
            z - l,
          );
      }
      return group;
    }
    if (d.slot === 2)
      return id === "56bd8923" ? place(-97, 4.5, -24) : place(-99, 35, -28);
    if (d.slot === 3) {
      // Measured at the gold edge, excluding the projecting rear bracket.
      // Offsets from the fitted minimum corner in mm, along X, Y and Z.
      const edges: Record<string, Point> = {
        "9558cdaf": [103, 54.75, 17.06],
        "29da4e10": [116, 38.19, 10.54],
        dbf70e58: [97, 33.47, 0],
        b65c5c08: [107, 38.3, 9.2],
        "43561a33": [105, 37.73, 0],
        "53a12510": [108, 39.85, 16.16],
        "5bcf182e": [99, 38.18, 14.5],
        "66f275db": [102, 20.4, 7.1],
        "6ac9f445": [94, 34, 10],
      };
      const [dx, dy, dz] = edges[id];
      const x = strix ? -130 : -124;
      group.add(place(x + w / 2 - dx, pci + h / 2 - dy, l / 2 - 36.5 - dz));
      if (id === "6ac9f445") connector(group, m, x, pci);
      // Power receptacle locations measured relative to the fitted Founders Edition shells.
      if (id === "9558cdaf" || id === "29da4e10") {
        const flagship = id === "9558cdaf";
        const portX = x - dx + w / 2 + (flagship ? 12 : 14),
          portY = pci - (flagship ? 8 : 6),
          portZ = flagship ? 89 : 78;
        mesh(group, block(33, 16, 6, 3), m.rubber, 50, portY - 82, -65);
        mesh(
          group,
          block(21, 10, 14, 1),
          m.plasticMatteBlack,
          portX,
          portY,
          portZ,
        );
        for (let i = 0; i < 12; i++) {
          const u = ((i % 6) - 2.5) * 3.2,
            v = i < 6 ? 1.7 : -1.7;
          const path = new T.CatmullRomCurve3([
            new T.Vector3(portX + u, portY + v, portZ + 6),
            new T.Vector3(portX + u, portY + v - 4, portZ + 22),
            new T.Vector3(portX + u + 8, portY - 41, portZ + 29 + v),
            new T.Vector3(portX + u + 22, portY - 75, portZ + 8 + v),
            new T.Vector3(47 + u, portY - 86 + v, 47),
            new T.Vector3(50 + u, portY - 82 + v, -81),
            new T.Vector3(29 + u, portY - 82 + v, -97),
            new T.Vector3(-61, portY - 82 + v, -102 + u),
          ]);
          mesh(group, new T.TubeGeometry(path, 32, 1.5, 8), m.braidedSleeve);
        }
      }
      if (id === "9558cdaf")
        for (const part of parts) {
          if (!(part.material instanceof T.MeshStandardMaterial)) continue;
          if (part.material.name === "Material.004") {
            part.material.color.set(0x797b80);
            part.material.roughness = 0.37;
          }
          if (part.material.name === "geforce_rtx") {
            part.material.emissive.set(0xe5f5ff);
            part.material.emissiveIntensity = 1.1;
          }
        }
      return group;
    }
    if (d.slot === 4) {
      const stick = place(0, mount.dimmY, -35.5 + l / 2);
      for (const x of memoryCenters(
        build,
        catalog[4][build[4]][4],
        catalog[2][build[2]][5],
      )) {
        const copy = stick.clone();
        copy.position.x = x;
        group.add(copy);
      }
      return group;
    }
    if (d.slot === 7) return place(mount.psuRear + w / 2, mount.psuY, -92);
    if (d.slot === 8) {
      const fan = place(mount.sideX, 0, mount.sideZ + l / 2);
      const rotor = new T.Group();
      rotor.name = "FAN_rotor";
      fan.add(rotor);
      fan.updateMatrixWorld(true);
      if (id === "5abd0d8e")
        for (const i of [7, 8]) parts[i].material = m.rgbEmissive;
      if (id === "45826055") parts[0].material = m.rgbEmissive;
      for (const k of d.rotor) rotor.attach(parts[k]);
      const count = catalog[8][build[8]][3];
      for (let i = 0; i < count; i++) {
        const copy = fan.clone();
        copy.position.y = 60 * (count - 1) - 120 * i;
        fans.push(copy.getObjectByName("FAN_rotor")!);
        group.add(copy);
      }
      return group;
    }
  }
  if (id === "motherboard") {
    // The board mesh excludes the rear I/O overhang. Register its PCB surface.
    const pcb = parts.find((o) => o.material.name === "Board")!;
    const bounds = new T.Box3().setFromObject(pcb, true);
    const mid = bounds.getCenter(new T.Vector3()),
      size = bounds.getSize(new T.Vector3());
    const origin = new T.Box3()
      .setFromObject(scene, true)
      .getCenter(new T.Vector3());
    for (const o of parts)
      if (["VRM_Heatsinktop", "PaletteMaterial001"].includes(o.material.name)) {
        omitFaces(
          o,
          origin,
          (v) =>
            v.z > 0.2 && v.z < 2.55 && v.x > -8.5 && v.x < 4.1 && v.y > -1.32,
        );
      }
    const local = new T.Group();
    local.add(scene);
    scene.position.sub(mid);
    local.scale.set(244 / size.x, 11.3, 305 / size.z);
    local.rotation.x = HALF;
    local.position.set(-96, 4.5, -40.4 - size.y * 5.65);
    // Lift off only the upper M.2 spreader.
    parts
      .filter((o) => o.material.name === "Material.004")
      .forEach((o) => (o.visible = false));
    group.add(local);
    for (let i = 0; i < 12; i++) {
      const y = 86 - i * 4;
      const curve = new T.CubicBezierCurve3(
        new T.Vector3(17, y, -25),
        new T.Vector3(20, y, 48),
        new T.Vector3(61, y, 39),
        new T.Vector3(62, y, -68),
      );
      mesh(group, new T.TubeGeometry(curve, 26, 1.8, 8), m.braidedSleeve);
    }
    return group;
  }
  if (id === "cpu")
    return fit(scene, [HALF, 0, 0], [40, 40, 3.2], [cx, cy, contact - 1.6]);
  if (id === "qcpu") {
    const chip = parts.find((o) => o.material.name === "Processor.001")!;
    const q = chip.getWorldQuaternion(new T.Quaternion()).invert();
    for (const o of parts) {
      if (["Processor.001", "plata", "KontaktiZ"].includes(o.material.name))
        group.attach(o);
    }
    group.quaternion.copy(q);
    const aligned = new T.Group();
    aligned.add(group);
    return fit(aligned, [0, 0, 0], [37.5, 45, 4], [cx, cy, contact - 2]);
  }
  if (id === "psu") {
    for (const o of parts)
      if (
        o.material.name === "material_0" &&
        new T.Box3().setFromObject(o, true).min.y >
          new T.Box3().setFromObject(scene, true).getCenter(new T.Vector3()).y
      )
        o.removeFromParent();
    return fit(
      scene,
      [HALF, 0, HALF],
      [170, 150, 86],
      [mount.psuRear + 85, mount.psuY, -92],
    );
  }
  if (id === "fan") {
    const fan = fit(
      scene,
      [0, 0, 0],
      [120, 120, 25],
      [mount.sideX, 120, mount.sideZ + 12.5],
    );
    const rotor = new T.Group();
    rotor.name = "FAN_rotor";
    fan.add(rotor);
    fan.updateMatrixWorld(true);
    parts.forEach((o, i) => {
      if (i === 2 || (i >= 4 && i <= 10)) {
        rotor.attach(o);
        o.material = i === 2 ? m.anodizedAluminumDark : m.titanium;
      } else o.material = m.plasticMatteBlack;
    });
    const count = [3, 1, 2][build[8] - 3];
    for (let i = 0; i < count; i++) {
      const copy = fan.clone();
      copy.position.y = 60 * (count - 1) - 120 * i;
      fans.push(copy.getObjectByName("FAN_rotor")!);
      group.add(copy);
    }
    return group;
  }
  if (id === "cooler") {
    const pump = new T.Group(),
      rad = new T.Group();
    for (const o of parts) {
      const name = o.material.name;
      if (name === "Material.013") continue;
      if (
        o.material instanceof T.MeshStandardMaterial &&
        name !== "Material.002"
      ) {
        o.material.color.set(
          name === "Scene_-_Root"
            ? 0x878e9a
            : name === "Material.011"
              ? 0x424751
              : 0x30343f,
        );
        o.material.roughness = 0.52;
        o.material.metalness = 0.32;
      }
      if (["Color", "Material.002"].includes(name)) pump.attach(o);
      else rad.attach(o);
    }
    group.add(fit(pump, [0, HALF, 0], [72, 72, 43], [cx, cy, contact + 21.5]));
    group.add(
      fit(rad, [0, HALF, 0], [253, 25, 124], [-25, mount.roof - 38.5, 58]),
    );
    mesh(
      group,
      block(272, 26, 120, 3),
      m.steelBlackPowder,
      -25,
      mount.roof - 13,
      58,
    );
    for (const side of [-1, 1]) {
      const curve = new T.CatmullRomCurve3(
        [
          [cx + 29, cy + side * 9, contact + 25],
          [cx + 57, cy + side * 9, 27],
          [22, 34 + side * 9, 87],
          [100, 57 + side * 8, 86 + side * 10],
          [105, 128, 60 + side * 11],
          [105, mount.roof - 24, 60 + side * 11],
        ].map((p) => new T.Vector3(...p)),
      );
      mesh(group, new T.TubeGeometry(curve, 64, 5.7, 12), m.braidedSleeve);
    }
    return group;
  }
  if (id === "ram") {
    parts
      .filter((o) => o.material.name === "ASUS_Emissive_WhiteMaterial")
      .forEach((o) => {
        o.material = m.rgbEmissive;
      });
    for (const x of memoryCenters(build, 2, catalog[2][build[2]][5]))
      group.add(
        fit(scene.clone(), [HALF, 0, 0], [7.6, 142, 51], [x, mount.dimmY, -10]),
      );
    return group;
  }
  if (id === "gpu") {
    for (const o of parts)
      if (o.material instanceof T.MeshStandardMaterial)
        o.material.emissiveIntensity = 0.13;
  }
  if (id === "gpu") {
    group.add(fit(scene, [0, 0, HALF], [285, 44, 118], [-75, pci - 13.76, 24]));
    connector(group, m, strix ? -130 : -124, pci);
    mesh(group, block(19, 11, 14), m.plasticMatteBlack, -36, pci - 11, 87);
    for (let k = 0; k < 12; k++) {
      const x = -43.5 + (k % 6) * 3,
        y = pci - 11 + (k < 6 ? -1.5 : 1.5);
      const line = new T.CatmullRomCurve3(
        [
          [x, y, 91],
          [x, y - 7, 114],
          [x + 12, y - 41, 122 + (k < 6 ? 3 : 0)],
          [x + 49, y - 73, 90],
          [41 + (k % 6) * 3, y - 78 + (k < 6 ? 4 : 0), -53],
        ].map((p) => new T.Vector3(...p)),
      );
      mesh(group, new T.TubeGeometry(line, 32, 1.4, 8), m.braidedSleeve);
    }
    return group;
  }
  if (id === "msi-trio") {
    const origin = new T.Box3()
      .setFromObject(scene, true)
      .getCenter(new T.Vector3());
    for (const o of parts)
      if (o.material.name === "PaletteMaterial002")
        omitFaces(o, origin, (v) => Math.abs(v.y) > 0.76);
    // Register the card PCB (0.6182 from the file origin) to the slot.
    // The bracket sits 149 mm behind the envelope centre.
    group.add(
      fit(scene, [Math.PI, 0, 0], [323, 56, 140], [-66, pci - 19.59, 35]),
    );
    connector(group, m, strix ? -130 : -124, pci);
    const leads = new T.Group();
    powerLeads(leads, m);
    leads.position.set(-10, pci + 46.41, -3);
    group.add(leads);
    return group;
  }
  if (id === "990-pro" || id === "qstorage" || d?.slot === 5) {
    group.add(
      fit(
        scene,
        d?.angles ?? (id === "990-pro" ? [HALF, 0, 0] : [0, 0, 0]),
        d?.size ?? [80, 22, 2.4],
        [0, 0, ((d?.size[2] ?? 2.4) - 2.4) / 2],
      ),
    );
    group.position.set(ssd[0], ssd[1], -34);
    mesh(group, block(6, 22.5, 7), m.plasticMatteBlack, 40, 0, -2.8);
    mesh(group, block(3, 21, 1.5), m.steelBlackPowder, 38.7, 0, 1.6);
    mesh(group, turned(2.4, 6), m.titanium, -39, 0, -3.3);
    mesh(group, turned(2.5, 1.4), m.titanium, -39, 0, 1.7);
    for (const angle of [0, HALF])
      mesh(
        group,
        block(2.9, 0.54, 0.2, 0.05),
        m.rubber,
        -39,
        0,
        2.4,
      ).rotation.z = angle;
    return group;
  }
  if (id === "t-force") {
    scene.traverse((o) => {
      if (o instanceof T.Mesh && o.material.name === "Material.005") {
        o.name = "RGB_TForce";
        o.material = m.rgbEmissive;
      }
    });
    const sticks = new T.Group();
    const xs = memoryCenters(build, 2, catalog[2][build[2]][5]);
    const single = fit(
      scene,
      [HALF, 0, HALF],
      [7, 144, 46],
      [xs[0], mount.dimmY, -13],
    );
    sticks.add(single);
    const second = single.clone();
    second.position.x = xs[1];
    sticks.add(second);
    return sticks;
  }
  scene.scale.setScalar(1000);
  scene.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    if (o.name.startsWith("Slot"))
      o.visible = !covers.includes(Number(o.name.slice(4)));
    if (o.name.startsWith("GLASS")) {
      o.visible = glass;
      o.material = m.temperedGlass;
    } else if (o.name.startsWith("Trim")) o.material = m.titanium;
    else if (o.name.startsWith("Rubber")) o.material = m.rubber;
    else o.material = m.caseSteel;
  });
  return scene;
}

export function mountAssets(
  build: number[],
  slots: T.Group[],
  shell: T.Group,
  mat: Finish,
  glass: boolean,
  invalid: number[],
  refresh: () => void,
  fans: T.Object3D[],
) {
  let live = true;
  const resources = new Set<T.Material | T.Texture | T.BufferGeometry>();
  const loaded: string[] = [],
    failed: string[] = [];
  const track = (obj: T.Group) => {
    obj.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      resources.add(o.geometry);
      for (const material of [o.material].flat()) {
        resources.add(material);
        for (const v of Object.values(material))
          if (v instanceof T.Texture) resources.add(v);
      }
    });
  };
  function free() {
    resources.forEach((r) => r.dispose());
    resources.clear();
  }
  for (const id of Object.keys(assets) as Asset[]) {
    const { slot } = assets[id];
    if (!matchesModel(id, build[slot])) continue;
    loader
      .loadAsync("/models/" + id + ".glb")
      .then(({ scene }) => {
        track(scene);
        if (!live) {
          free();
          return;
        }
        const model = prepare(id, scene, mat, glass, build, fans);
        seat(model.position, slot, mounting(build));
        model.traverse((o) => {
          if (!(o instanceof T.Mesh) || o.material === mat.temperedGlass)
            return;
          o.receiveShadow = o.castShadow = true;
          if (invalid.includes(slot)) o.material = mat.conflict;
        });
        const group = slots[slot];
        if (slot === 0) shell.visible = false;
        else
          for (const child of group.children)
            if (child.name !== "RearPanel") child.visible = false;
        model.name = "Imported_" + id;
        group.add(model);
        loaded.push(id);
        refresh();
      })
      .catch((err) => {
        if (live) {
          console.error("Model load failed", id, err);
          failed.push(id);
          refresh();
        }
      });
  }
  return {
    loaded,
    failed,
    dispose() {
      live = false;
      free();
    },
  };
}
