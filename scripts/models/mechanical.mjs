import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Document, NodeIO, getBounds } from "@gltf-transform/core";
import sharp from "sharp";

const tau = Math.PI * 2;
const safe = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const sails =
  '<path fill="#ededed" d="M5 60 Q21 47 19 29 L33 42 32 60 Z M36 60 Q44 38 29 14 L57 36 59 60Z M63 60 Q63 31 44 3 L85 34 92 60Z M4 64 H94 L73 73 H19 Z"/>';
const arctic =
  '<path d="M50 5 95 84 67 70 50 39 33 70 5 84Z" fill="#111214"/><path d="M50 45 65 72H35Z" fill="#999b9d"/>';

export async function mechanical(p, dest) {
  const doc = new Document(),
    buf = doc.createBuffer(),
    scene = doc.createScene();
  const [length, width, height] = p.dimsMm;
  const batches = new Map();
  function material(hex, metal = 0.12, rough = 0.48) {
    return doc
      .createMaterial()
      .setBaseColorFactor([...new T.Color(hex).toArray(), 1])
      .setRoughnessFactor(rough)
      .setMetallicFactor(metal)
      .setDoubleSided(true);
  }
  const black = material(0x17191c),
    rubber = material(0x0c0e11, 0, 0.72),
    steel = material(0x323439, 0.56, 0.38),
    blade = material(0x222529, 0.1, 0.42),
    silver = material(0x96999e, 0.75, 0.28),
    gold = material(0xd1a455, 0.65),
    dark = material(0x050608, 0, 0.88);
  let parent = doc.createNode("Housing");
  scene.addChild(parent);
  function put(g, m, x = 0, y = 0, z = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv)
      g.setAttribute(
        "uv",
        new T.Float32BufferAttribute(
          new Float32Array(g.attributes.position.count * 2),
          2,
        ),
      );
    g.rotateZ(rz).translate(x, y, z);
    if (!batches.has(parent)) batches.set(parent, new Map());
    const map = batches.get(parent);
    if (!map.has(m)) map.set(m, []);
    map.get(m).push(g);
  }
  function box(x, y, z, w, h, d, m = black, r = 0, angle = 0) {
    put(
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      m,
      x,
      y,
      z,
      angle,
    );
  }
  function disc(x, y, z, r, d, m, n = 64) {
    put(new T.CylinderGeometry(r, r, d, n).rotateX(Math.PI / 2), m, x, y, z);
  }
  function ring(x, y, z, r, thick, m) {
    put(new T.TorusGeometry(r, thick, 8, 96), m, x, y, z);
  }
  function sheet(shape, depth, m, x, y, z, bevel = 0.2) {
    const g = new T.ExtrudeGeometry(shape, {
      depth: depth - 2 * bevel,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 24,
    });
    put(g, m, x, y, z - depth / 2 + bevel);
  }
  function hole(s, x, y, r) {
    const path = new T.Path();
    path.absarc(x, y, r, 0, tau, true);
    s.holes.push(path);
  }
  async function print(x, y, z, w, h, art, face = "front") {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="' +
      Math.round((1024 * h) / w) +
      '" viewBox="0 0 1000 ' +
      (1000 * h) / w +
      '"><g font-family="Arial" font-weight="bold" fill="#eceef1">' +
      art +
      "</g></svg>";
    const tex = doc
      .createTexture()
      .setImage(await sharp(Buffer.from(svg)).png().toBuffer())
      .setMimeType("image/png");
    const mat = material(0xffffff, 0, 0.58)
      .setBaseColorTexture(tex)
      .setAlphaMode("MASK")
      .setAlphaCutoff(0.4);
    const g = new T.PlaneGeometry(w, h);
    for (let v = 0; v < g.attributes.uv.count; v++)
      g.attributes.uv.setY(v, 1 - g.attributes.uv.getY(v));
    if (face === "back") g.rotateX(-Math.PI / 2);
    if (face === "rear") g.rotateX(Math.PI);
    if (face === "side") g.rotateX(Math.PI / 2);
    if (face === "end") g.rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
    put(g, mat, x, y, z);
  }
  function screw(x, y, z) {
    disc(x, y, z, 2.7, 0.48, rubber, 24);
    disc(x, y, z + 0.27, 1.95, 0.34, steel, 20);
    for (const a of [0, Math.PI / 2])
      box(x, y, z + 0.46, 2.65, 0.57, 0.08, dark, 0, a + 0.45);
  }
  function rotor(x, y, z, R, count, depth) {
    const base = parent;
    parent = doc
      .createNode("FAN_rotor_" + batches.size)
      .setTranslation([x, y, z]);
    scene.addChild(parent);
    const hub = R * 0.37;
    disc(0, 0, 0, hub, depth * 0.92, blade);
    ring(0, 0, depth * 0.42, hub - 0.8, 0.84, blade);
    disc(0, 0, depth * 0.466, hub * 0.88, 0.35, black);
    for (let k = 0; k < count; k++) {
      const coords = [],
        idx = [];
      const steps = 32,
        across = 14;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        for (let j = 0; j <= across; j++) {
          const u = j / across,
            angle =
              (k * tau) / count +
              0.92 * t * t +
              (u - 0.5) * (tau / count) * (0.92 - 0.29 * t);
          const r =
            hub - 0.4 + (R - hub + 0.4) * t - 1.8 * Math.pow(2 * u - 1, 8) * t;
          coords.push(
            r * Math.cos(angle),
            r * Math.sin(angle),
            depth *
              ((0.5 - u) * (0.67 + 0.19 * t) + 0.11 * Math.sin(Math.PI * u)),
          );
          const v = i * (across + 1) + j;
          if (i && j)
            idx.push(
              v - across - 2,
              v - 1,
              v,
              v - across - 2,
              v,
              v - across - 1,
            );
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      put(g, blade);
    }
    parent = base;
  }
  function fan(x, y, z, size, depth) {
    const R = size / 2;
    const rim = new T.Shape();
    rim.absarc(0, 0, R - 0.5, 0, tau, false);
    hole(rim, 0, 0, R - 3);
    sheet(rim, depth - 0.6, black, x, y, z);
    ring(x, y, z + depth / 2 - 0.7, R - 1.4, 0.6, steel);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4,
        c = Math.cos(a),
        s = Math.sin(a);
      const plate = new T.Shape();
      plate.moveTo(54, -24);
      plate.lineTo(79, -6);
      plate.quadraticCurveTo(85, 0, 79, 6);
      plate.lineTo(54, 24);
      plate.lineTo(58, 0);
      plate.closePath();
      hole(plate, 74.25, 0, 2.5);
      for (const sign of [-1, 1]) {
        const g = new T.ExtrudeGeometry(plate, {
          depth: 3,
          bevelEnabled: false,
          curveSegments: 10,
        });
        put(g, black, x, y, z + sign * (depth / 2 - 1.7) - 1.5, a);
        const pad = new T.Shape();
        pad.moveTo(60, -15);
        pad.lineTo(77, -5);
        pad.quadraticCurveTo(83, 0, 77, 5);
        pad.lineTo(60, 15);
        pad.closePath();
        hole(pad, 74.25, 0, 2.7);
        put(
          new T.ExtrudeGeometry(pad, { depth: 0.4, bevelEnabled: false }),
          rubber,
          x,
          y,
          z + sign * (depth / 2 - 0.2) - 0.2,
          a,
        );
      }
      const sleeve = new T.Shape();
      sleeve.absarc(0, 0, 4.3, 0, tau, false);
      hole(sleeve, 0, 0, 2.5);
      sheet(sleeve, depth - 0.5, steel, x + 74.25 * c, y + 74.25 * s, z, 0.1);
      box(
        x + 38 * c,
        y + 38 * s,
        z - depth / 2 + 1.45,
        42,
        5,
        2.4,
        black,
        0.6,
        a + 0.18,
      );
    }
    disc(x, y, z - depth / 2 + 1.45, 21, 2.5, black);
    rotor(x, y, z + 1, R - 4.45, 5, depth - 5);
  }
  function grille(w, h, z) {
    const plate = new T.Shape();
    plate.moveTo(-w / 2, -h / 2);
    plate.lineTo(w / 2, -h / 2);
    plate.lineTo(w / 2, h / 2);
    plate.lineTo(-w / 2, h / 2);
    plate.closePath();
    for (let j = -9; j <= 9; j++)
      for (let i = -14; i <= 14; i++) {
        const x = i * 4.5,
          y = j * 7.8,
          sign = (i + j) % 2 === 0 ? 1 : -1;
        if (Math.hypot(x, y) > 66) continue;
        const cut = new T.Path();
        cut.moveTo(x - 3.52, y - sign * 3.07);
        cut.lineTo(x, y + sign * 3.07);
        cut.lineTo(x + 3.52, y - sign * 3.07);
        cut.closePath();
        plate.holes.push(cut);
      }
    sheet(plate, 1.3, steel, 0, 0, z, 0);
  }
  if (p.category === "fan") {
    fan(0, 0, 0, length, height);
    await print(
      0,
      0,
      10.7,
      30,
      30,
      '<g transform="translate(140,60) scale(7.2)">' +
        arctic +
        '</g><text x="500" y="830" text-anchor="middle" font-size="122" fill="#73767a">ARCTIC</text>',
    );
  } else if (p.category === "psu") {
    const X = length / 2,
      Y = width / 2,
      Z = height / 2;
    box(0, 0, -12, length - 5, width - 3, height - 24, black, 2);
    box(0, 0, 18, length - 6, width - 4, 2, dark);
    for (const sign of [-1, 1]) {
      box(0, sign * (Y - 1), 0, length - 5, 2, height, steel, 0.9);
      box(0, sign * (Y - 0.45), 0, length - 7, 0.9, 46, rubber);
      box(sign * (X - 3), 0, 0, 2, width - 4, height, steel, 0.8);
    }
    rotor(0, 0, 30, 67, 9, 19);
    grille(length - 5, width - 3, Z - 1.25);
    disc(0, 0, Z - 0.3, 17, 0.5, black, 6);
    await print(
      0,
      0,
      Z,
      23,
      23,
      '<g transform="translate(45,110) scale(9)">' + sails + "</g>",
    );
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        screw(a * 80, b * 66, Z - 0.6);
        screw(a * 59, b * 59, Z - 0.6);
      }
    await print(
      0,
      -Y - 0.05,
      0,
      length - 13,
      42,
      '<g transform="translate(13,82) scale(1.16)">' +
        sails +
        '</g><text x="132" y="149" font-size="43" letter-spacing="6">CORSAIR</text><text x="975" text-anchor="end" y="174" font-size="118" font-style="italic">RM1000x</text>',
      "side",
    );
    for (const [row, ports] of [
      [25, [4, 4, 4, 4, 4, 4]],
      [0, [3, 3, 3, 3, 3, 3]],
      [-24, [4, 4, 5, 9]],
    ]) {
      let left = -65;
      for (const pins of ports) {
        const span = pins * 4.2 + 2;
        box(X - 1.65, left + span / 2, row, 3.3, span, 11.2, rubber, 0.48);
        for (let j = 0; j < pins; j++)
          for (const sign of [-1, 1]) {
            const cy = left + 3.1 + 4.2 * j;
            box(X, cy, row + sign * 2.2, 0.2, 3.45, 3.55, dark);
            box(X + 0.14, cy, row + sign * 2.2, 0.1, 0.95, 1.25, steel);
          }
        box(X - 1, left + span / 2, row + 6, 1.7, 5, 1, black);
        left += span + 3;
      }
    }
    await print(
      X - 1.88,
      0,
      0,
      139,
      84,
      '<g font-size="23" text-anchor="middle"><text x="500" y="56">PCIe  /  CPU</text><text x="500" y="231">PERIPHERAL  &amp;  SATA</text><text x="500" y="409">24 PIN  ATX</text></g>',
      "end",
    );
    for (let j = -5; j <= 5; j++)
      for (let i = -8; i <= 8; i++)
        if (i < 1 || j > 0)
          put(
            new T.CylinderGeometry(3, 3, 0.9, 6).rotateZ(Math.PI / 2),
            dark,
            -X + 1.7,
            i * 7,
            j * 6.5,
          );
    box(-X + 1, 34, -17, 2, 34, 24, rubber, 1);
    box(-X, 34, -17, 1, 28, 17, dark, 1);
    for (const [a, b] of [
      [0, 4],
      [-7, -3],
      [7, -3],
    ])
      box(-X - 0.6, 34 + a, -17 + b, 1, 1.8, 4, silver);
    box(-X + 1, 8, -17, 3, 12, 21, rubber, 0.5);
  } else if (p.category === "case") {
    const cad = await new NodeIO().read("public/models/o11-evo.glb");
    for (const n of cad.getRoot().listNodes()) {
      const glass = n.getName().startsWith("GLASS");
      if (glass) n.setName("GLASS_" + n.getName());
      const mat = cad
        .createMaterial()
        .setMetallicFactor(glass ? 0 : 0.52)
        .setRoughnessFactor(glass ? 0.03 : 0.48)
        .setBaseColorFactor(
          glass
            ? [0.85, 0.92, 1, 1]
            : n.getName() === "Chassis"
              ? [0.026, 0.03, 0.038, 1]
              : [0.012, 0.014, 0.017, 1],
        );
      for (const prim of n.getMesh()?.listPrimitives() ?? [])
        prim.setMaterial(mat);
    }
    await new NodeIO().write(dest, cad);
    return;
  } else if (p.category === "cooler") {
    const frame = doc
      .createNode("Radiator")
      .setRotation([Math.SQRT1_2, 0, 0, Math.SQRT1_2]);
    scene.addChild(frame);
    parent = frame;
    box(0, 0, -10, length, width, 32, black, 3);
    for (let j = -90; j <= 90; j++) box(j * 2, 0, -26.4, 0.72, 112, 1.2, steel);
    for (const s of [-1, 1]) box(s * 189, 0, -10, 19, width, 38, steel, 2);
    for (const s of [-1, 1]) box(0, s * 58, -9, length, 4, 38, steel, 0.8);
    for (let i = -90; i <= 90; i++) box(i * 2, 0, 6.8, 0.72, 113, 2, steel);
    for (const x of [-120, 0, 120]) {
      const before = parent;
      const spin = doc
        .createNode("FanHousing")
        .setRotation([Math.SQRT1_2, 0, 0, Math.SQRT1_2]);
      scene.addChild(spin);
      parent = spin;
      fan(x, 0, 22, 120, 25);
      parent = before;
    }
    for (const node of [...scene.listChildren()])
      if (node.getName().startsWith("FAN_")) frame.addChild(node);
    await print(
      0,
      0,
      32.7,
      30,
      30,
      '<text font-size="160" x="70" y="500">ARCTIC</text>',
    );
  } else if (p.category === "cpu") {
    const pcb = material(0x125149);
    box(0, 0, -1.6, 40, 40, 1.25, pcb, 0.35);
    box(0, 0, 0.26, 30, 30, 3.6, silver, 1);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      for (const t of [-11, 0, 11]) {
        box(
          16.35 * Math.cos(a) - t * Math.sin(a),
          16.35 * Math.sin(a) + t * Math.cos(a),
          0.24,
          5,
          5.8,
          3.55,
          silver,
          0.36,
          a,
        );
      }
      for (const t of [-6, 6])
        box(
          16 * Math.cos(a) - t * Math.sin(a),
          16 * Math.sin(a) + t * Math.cos(a),
          -0.62,
          1.6,
          2,
          0.6,
          gold,
          0.1,
          a,
        );
    }
    for (let i = -20; i <= 20; i++)
      for (let j = -20; j <= 20; j++)
        if (Math.abs(i) > 5 || Math.abs(j) > 5)
          disc(i * 0.89, j * 0.89, -2.26, 0.31, 0.1, gold, 8);
    await print(
      0,
      0,
      2.1,
      27,
      27,
      '<g fill="#3b3d3f"><text x="70" y="180" font-size="116">AMD</text><text x="70" y="405" font-size="169">RYZEN</text><text x="70" y="525" font-size="70">' +
        safe(p.name) +
        '</text><text x="70" y="890" font-size="42">AMD • SOCKET AM5</text></g>',
    );
  } else if (p.category === "storage") {
    const pcb = new T.Shape();
    pcb.moveTo(-40, -11);
    pcb.lineTo(40, -11);
    pcb.lineTo(40, 11);
    pcb.lineTo(-40, 11);
    pcb.lineTo(-40, 2);
    pcb.absarc(-40, 0, 2, Math.PI / 2, -Math.PI / 2, true);
    pcb.closePath();
    sheet(pcb, 0.72, black, 0, 0, -0.44, 0.04);
    for (let i = 0; i < 32; i++)
      if (i !== 6 && i !== 7)
        box(38.1, -9.85 + i * 0.63, -0.025, 3.7, 0.42, 0.1, gold);
    for (let i = 0; i < 4; i++)
      box(-27 + i * 17, 0, 0.41, 15.6, 17, 1, rubber, 0.25);
    for (const y of [-9.7, 9.7])
      for (let i = 0; i < 36; i++)
        box(
          -35 + i * 1.97,
          y,
          0.24,
          1.18,
          0.88,
          0.54,
          i % 3 ? steel : silver,
          0.07,
        );
    box(-2, 0, 0.93, 65, 17, 0.13, black);
    const label = safe(p.name),
      cap = safe(p.spec.split(" · ")[0]);
    await print(
      -2,
      0,
      1.04,
      64,
      16,
      '<text x="28" y="108" font-size="79">' +
        label +
        '</text><text x="28" y="195" font-size="45">NVMe  PCIe  •  ' +
        cap +
        '</text><g fill="#eeeeee">' +
        Array.from(
          { length: 42 },
          (_, i) =>
            '<rect x="' +
            (696 + i * 6) +
            '" y="48" width="' +
            ((i % 4) + 1) +
            '" height="142"/>',
        ).join("") +
        "</g>",
    );
  } else if (p.category === "ram") {
    const white = /white/i.test(p.spec),
      finish = white ? material(0xe4e6ec) : steel;
    // Model in face view and rotate into the slot coordinate system.
    parent.setRotation([0.5, 0.5, 0.5, 0.5]);
    box(0, 0, 0, length - 1, height - 1, 1.25, rubber, 0.45);
    box(0, 2.6, 0, length, height - 5.2, width, finish, 1.35);
    for (let i = 0; i < 144; i++)
      if (i !== 68 && i !== 69)
        for (const side of [-1, 1])
          box(
            (i - 71.5) * 0.89,
            -height / 2 + 2.15,
            side * 0.7,
            0.61,
            3.3,
            0.12,
            gold,
          );
    for (const side of [-1, 1])
      for (let i = -12; i <= 12; i++)
        if (Math.abs(i) > 5)
          box(
            i * 5,
            3,
            side * (width / 2 - 0.1),
            2.2,
            height - 10,
            0.65,
            finish,
            0.25,
            -0.26,
          );
    if (/RGB/i.test(p.name))
      box(
        0,
        height / 2 - 0.9,
        0,
        length - 4,
        2,
        width * 0.8,
        material(0xcfe5f5),
        0.8,
      );
    await print(
      0,
      2,
      width / 2 + 0.04,
      56,
      14,
      '<rect width="1000" height="250" rx="24" fill="#131518"/><text x="500" y="102" font-size="74" text-anchor="middle">' +
        safe(p.brand.toUpperCase()) +
        '</text><text x="500" y="196" font-size="56" text-anchor="middle">' +
        safe(p.name.replace(p.brand, "").trim()) +
        "</text>",
    );
  } else if (p.category === "gpu") {
    parent.setRotation([Math.SQRT1_2, 0, 0, Math.SQRT1_2]);
    box(0, 5, -2, length - 5, width - 11, height - 5, rubber, 5);
    for (let j = -72; j <= 72; j++)
      box(j * 2, 5, 16, 0.64, width - 17, 4, steel);
    for (const s of [-1, 1]) {
      box(0, 5 + (s * (width - 14)) / 2, 0, length - 3, 4, height, steel, 1.8);
      box(s * (length / 2 - 3), 5, 0, 5, width - 12, height, silver, 1.7);
      box(0, 5, 18, 165, 6, 3, silver, 1, s * 0.84);
    }
    for (const x of [-87, 87]) {
      disc(x, 5, 18.2, 59, 0.8, dark);
      ring(x, 5, 19, 58.7, 1.05, silver);
      rotor(x, 5, 19.7, 57, 9, 2);
    }
    for (const node of [...scene.listChildren()])
      if (node.getName().startsWith("FAN_")) parent.addChild(node);
    box(-60, -width / 2 + 5, -14, 88, 11, 1.5, black);
    for (let i = 0; i < 82; i++)
      if (i !== 11)
        box(-102 + i * 1.04, -width / 2 + 3, -13, 0.76, 5, 0.25, gold);
    await print(
      22,
      5 + (width - 14) / 2 + 2.05,
      0,
      95,
      18,
      '<text x="500" y="146" text-anchor="middle" font-size="154">GEFORCE RTX</text>',
      "back",
    );
    await print(
      0,
      6,
      -19.8,
      120,
      32,
      '<text x="500" y="176" text-anchor="middle" font-size="145">RTX 5090</text>',
      "rear",
    );
  } else throw Error("Unsupported mechanical preset");
  const attr = (type, array) =>
    doc.createAccessor().setBuffer(buf).setType(type).setArray(array);
  for (const [node, materials] of batches) {
    const mesh = doc.createMesh();
    for (const [m, list] of materials) {
      const g = mergeGeometries(list);
      const prim = doc.createPrimitive().setMaterial(m);
      for (const [key, type, name] of [
        ["position", "VEC3", "POSITION"],
        ["normal", "VEC3", "NORMAL"],
        ["uv", "VEC2", "TEXCOORD_0"],
      ]) {
        if (key === "uv" && !m.getBaseColorTexture()) continue;
        prim.setAttribute(name, attr(type, g.attributes[key].array));
      }
      mesh.addPrimitive(prim);
    }
    node.setMesh(mesh);
  }
  await new NodeIO().write(dest, doc);
}
