"use client";
import { useEffect, useRef } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mounting, memoryCenters, seat } from "./models";
import { catalog, evaluate } from "./catalog";

import { materials, mm } from "../src/components/three/materials";
import { studio } from "../src/components/three/studio";
import { createFan } from "../src/components/three/parts/Fan";
import { createAio } from "../src/components/three/parts/Aio";
import { founders, strix } from "../src/components/three/parts/Products";
import {
  turned,
  mesh,
  repeat,
  block,
} from "../src/components/three/parts/hardware";
import { mountAssets } from "../src/components/three/parts/Imported";
export type Settings = {
  build: number[];
  color: string;
  glass: boolean;
  explode: number;
  spin: boolean;
  view: string;
  reset: number;
  select: (i: number) => void;
};
function assemble(s: Settings, anisotropy: number, refresh: () => void) {
  const root = new T.Group(),
    fans: T.Object3D[] = [];
  root.scale.setScalar(mm(1));
  const mat = materials(s.color);
  const b = s.build,
    errors = evaluate(b).issues.flatMap((issue) => issue.slots);
  const mount = mounting(b);
  const groups = b.map((_, i) => {
    const g = new T.Group();
    g.userData.slot = i;
    root.add(g);
    return g;
  });
  const black = mat.plasticMatteBlack,
    steel = mat.anodizedAluminumDark,
    trim = mat.titanium,
    edge = mat.steelBlackPowder,
    rgb = mat.rgbEmissive;
  let parent = groups[0];
  const shapes = new Map<string, T.BufferGeometry>();
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: T.MeshStandardMaterial = black,
    r = 0,
  ) {
    const radius = Math.min(r || 0.8, w * 0.48, h * 0.48, d * 0.48);
    const key = [w, h, d, radius].join();
    if (!shapes.has(key))
      shapes.set(key, new RoundedBoxGeometry(w, h, d, r ? 2 : 1, radius));
    const m = new T.Mesh(shapes.get(key), c);
    if (c === rgb && c.emissiveIntensity) m.name = "RGB_accent";
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function texture(
    w: number,
    h: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext("2d")!);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = anisotropy;
    return map;
  }
  function plane(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    map: T.Texture,
  ) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat.decal(map));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function label(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    t: string,
  ) {
    return plane(
      x,
      y,
      z,
      w,
      h,
      texture(2048, 384, (c) => {
        c.scale(4, 4);
        c.font = "bold 70px Arial";
        c.fillStyle = "#eeeeef";
        c.textAlign = "center";
        c.fillText(t, 256, 73, 500);
      }),
    );
  }
  if (s.color !== "#151921") {
    const lamp = new T.PointLight(s.color, 0.014, 0.34, 2);
    lamp.position.set(110, -90, 60);
    root.add(lamp);
  }
  const loader = new T.TextureLoader();
  function asset(name: string) {
    const map = loader.load("/parts/" + name + ".png", refresh);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = anisotropy;
    return map;
  }
  function lettering(t: string, ink = "#f6f7fa") {
    return texture(2048, 320, (c) => {
      c.fillStyle = ink;
      c.textAlign = "center";
      c.font = "900 264px Arial";
      c.fillText(t, 1024, 252, 2012);
    });
  }
  const nzxt = texture(2048, 720, () => {});
  const mark = new Image();
  mark.onload = () => {
    const c = nzxt.image.getContext("2d")!;
    c.drawImage(mark, 16, 68, 170, 60, 0, 0, 2048, 720);
    const p = c.getImageData(0, 0, 2048, 720);
    for (let i = 0; i < p.data.length; i += 4) {
      p.data[i + 3] = p.data[i + 1];
      p.data[i] = p.data[i + 1] = p.data[i + 2] = 230;
    }
    c.putImageData(p, 0, 0);
    nzxt.needsUpdate = true;
    refresh();
  };
  mark.src = "/parts/nzxt.png";
  mat.decal(nzxt);
  const lian = b[8] === 0 ? asset("lian-li") : undefined;
  if (lian) {
    lian.offset.set(0.025, 0.105);
    lian.repeat.set(0.216, 0.82);
  }
  function fan(
    x: number,
    y: number,
    z: number,
    size: number,
    rx = 0,
    ry = 0,
    dark = false,
  ) {
    const unit = createFan(mat, {
      size,
      lit: !dark,
      count: parent === groups[8] ? (dark ? 5 : 7) : 9,
      badge:
        parent === groups[8]
          ? (lian ?? (b[8] === 2 ? nzxt : undefined))
          : parent === groups[0]
            ? b[0] === 0
              ? nzxt
              : undefined
            : undefined,
      infinity: parent === groups[8] && b[8] === 0,
    });
    unit.position.set(x, y, z);
    unit.rotation.set(rx, ry, 0);
    parent.add(unit);
  }
  // Chassis, rear chamber and vented roof
  const housing = new T.Group();
  groups[0].add(housing);
  parent = housing;
  const shell = catalog[0][b[0]][2].includes("White") ? mat.white : edge;
  if (b[0] === 0 || b[0] >= 3) {
    if (/EVO RGB/.test(catalog[0][b[0]][0]))
      for (const sign of [-1, 1]) box(0, sign * 203, 145, 462, 2.2, 2, rgb);
    // H9 Flow CM-H91FB-01. 466 D x 290 W x 495 H including feet.
    for (const side of [-1, 1]) {
      box(0, side * 216, 0, 466, 29, 290, shell, 2.5);
      box(0, side * 202, 144, 465, 2, 2, steel);
      box(side * 223, 0, -96, 19, 403, 97, shell, 2);
      for (const z of [-103, 103])
        box(side * 192, -239, z, 57, 17, 52, mat.rubber, 4);
    }
    box(-225, 0, 44, 15, 403, 184, shell);
    box(-225, 0, 138, 15, 404, 12, steel);
    box(0, 0, -141, 440, 403, 8, black);
    box(-67, 0, -47, 311, 403, 8, edge);
    box(147, 0, -85, 122, 403, 4, mat.rubber);
    for (const y of [-100, 84]) box(66, y, -42, 35, 122, 5, mat.rubber, 2);
    for (let j = 0; j < 8; j++) {
      if (mount.covers.includes([41, 40, 42, 43, 44, 45, 46, 47][j])) continue;
      box(-209, -35 - j * 20.32, 47, 13, 17.8, 121, steel);
      for (let k = 0; k < 4; k++)
        box(-202, -35 - j * 20.32, 5 + k * 27, 2, 6, 22, black);
    }
    const grille = texture(2048, 1024, (c) => {
      c.fillStyle = "#1c1d20";
      c.fillRect(0, 0, 2048, 1024);
      c.fillStyle = "#020204";
      for (let row = 0; row < 72; row++)
        for (let j = 0; j < 142; j++) {
          c.beginPath();
          c.arc(j * 14.5 + (row % 2) * 7, 14.5 * row, 5.4, 0, 7);
          c.fill();
        }
    });
    const roof = plane(0, 230.65, 20, 425, 213, grille);
    roof.rotation.x = -Math.PI / 2;
    roof.material.metalness = 0.42;
    roof.material.roughness = 0.86;
    for (const side of [-1, 1]) {
      box(0, 230.8, 20 + side * 107, 429, 0.7, 1.2, black);
      box(side * 213, 230.8, 20, 1.2, 0.7, 214, black);
    }
    for (const x of [-204, 204])
      for (const z of [-80, 119])
        mesh(parent, turned(2.8, 1, 0.32, 20), trim, x, 230.95, z).rotation.x =
          -Math.PI / 2;
    for (const x of [-197, 197])
      for (const y of [-183, 187])
        mesh(parent, turned(2.8, 2), trim, x, y, -81);

    for (let j = 0; j < 2; j++)
      box(146 - j * 24, 231, -121, 14, 1.5, 6, mat.rubber);
    box(92, 231, -121, 10, 1.5, 4, black);
    mesh(parent, turned(8.6, 2), trim, 183, 231, -121).rotation.x =
      -Math.PI / 2;
    mesh(
      parent,
      new T.TorusGeometry(7, 0.5, 6, 48),
      rgb,
      183,
      232,
      -121,
      "RGB_power",
    ).rotation.x = -Math.PI / 2;
    mesh(parent, turned(2.7, 1.5), black, 69, 231, -121).rotation.x =
      -Math.PI / 2;
    if (b[0] === 0) plane(179, -217, 145.2, 35, 12, nzxt);
    else label(148, -217, 145.2, 98, 12, catalog[0][b[0]][0]);
    if (s.glass) {
      box(0, 0, 143, 465, 403, 4, mat.temperedGlass).name = "GLASS_side";
      box(231, 0, 46.5, 4, 403, 189, mat.temperedGlass).name = "GLASS_front";
    }
  } else {
    for (const sign of [-1, 1]) {
      box(0, sign * 213, 0, 450, 23, 288, shell, 3);
      box(0, sign * 203, 145, 449, 3, 3, trim);
      if (sign < 0) box(sign * 218, 0, -3, 13, 409, 280, shell);
      for (const side of [-1, 1])
        box(sign * 181, -232, side * 103, 54, 16, 46, black, 4);
    }
    // open the front window
    box(219, 0, -95, 12, 405, 94, shell);
    box(0, 0, -136, 430, 409, 12, black);
    box(-219, 0, 137, 12, 407, 13, steel);
    box(-65, 0, -49, 300, 405, 9, edge);
    for (let j = 0; j < 47; j++)
      box(-190 + j * 8, 225, 34, 4, 1, 166, mat.rubber);
    for (let j = 0; j < 4; j++)
      box(185 - j * 23, 225, -101, 14, 2, 7, j === 0 ? rgb : black);
    if (s.glass) {
      box(0, 0, 145, 449, 407, 4, mat.temperedGlass).name = "GLASS_side";
      box(223, 0, 47, 4, 407, 192, mat.temperedGlass).name = "GLASS_front";
      box(223, 0, 145, 2, 404, 2, trim);
    }
  }
  parent = groups[2];
  if (b[2] === 0) {
    const board = strix(mat, asset("x870e-e"));
    board.position.set(-218, 157, -42);
    parent.add(board);
  } else {
    const boardSpec = catalog[2][b[2]],
      height = boardSpec[2].includes("mATX") ? 244 : 305;
    const bottom = 157 - height;
    const pcb = texture(1024, 1280, (c) => {
      c.fillStyle = "#13171b";
      c.fillRect(0, 0, 1024, 1280);
      c.strokeStyle = "#303437";
      c.lineWidth = 1.4;
      for (let j = 0; j < 112; j++) {
        const x = 50 + ((j * 271) % 901),
          y = 41 + ((j * 137) % 1050);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x, y + 49);
        c.lineTo(x + 58, y + 107);
        c.lineTo(x + 181, y + 107);
        c.stroke();
      }
      c.fillStyle = "#c9cdd4";
      c.font = "bold 19px Arial";
      c.fillText(boardSpec[0], 220, 509, 394);
    });
    box(-96, 157 - height / 2, -41.2, 244, height, 1.6, mat.pcbBlack);
    plane(-96, 157 - height / 2, -40.3, 244, height, pcb);
    box(-188, 75, -24, 55, 148, 32, steel, 2);
    plane(
      -187,
      70,
      -7.7,
      81,
      14,
      lettering(boardSpec[0].split(" ")[0].toUpperCase()),
    ).rotation.z = Math.PI / 2;
    box(-97, 135, -30, 112, 29, 20, steel, 2);
    for (let j = 0; j < 27; j++) box(-148 + j * 4, 135, -18, 1.5, 27, 5, edge);
    for (let j = 0; j < 15; j++) {
      mesh(parent, turned(3.2, 7, 0.35, 12), trim, -150, 115 - j * 7.6, -36);
      box(-139, 115 - j * 7.6, -36, 9, 6, 8, edge);
    }
    box(-86, 58, -36.5, 53, 62, 7, black);
    box(-86, 58, -32, 46, 53, 2.4, trim);
    for (const x of mount.dimms.slice(0, boardSpec[5] ?? 4)) {
      box(x, 59, -35, 7.2, 141, 10, black);
      for (const sign of [-1, 1]) box(x, 59 + sign * 71, -32, 7, 6, 15, trim);
    }
    box(17, 68, -33, 12, 53, 15, black);
    for (let j = 0; j < 12; j++) {
      const y = 46 + j * 4;
      mesh(
        parent,
        new T.TubeGeometry(
          new T.CubicBezierCurve3(
            new T.Vector3(17, y, -26),
            new T.Vector3(17, y, 41),
            new T.Vector3(53, y, 31),
            new T.Vector3(53, y, -59),
          ),
          22,
          1.85,
          7,
        ),
        mat.braidedSleeve,
      );
    }
    for (let j = 0; j < 3; j++) {
      const y = mount.pci - j * 40.64;
      if (y < bottom + 12) break;
      box(-121, y, -35, 97, 10, 11, j ? black : trim);
      box(-121, y, -29, 90, 2, 1.5, black);
      box(-68, y, -34, 10, 10, 13, edge);
    }
    box(-15, bottom + 31, -34, 61, 43, 12, steel, 2);
    for (let j = 0; j < 16; j++)
      box(-40 + j * 3.3, bottom + 31, -27, 1, 40, 3, edge).rotation.z = -0.21;
    for (let j = 0; j < 38; j++)
      box(
        -191 + j * 5,
        bottom + 6,
        -37,
        3,
        5,
        6,
        j % 5 ? black : mat.goldContacts,
      );
    for (const x of [-208, -60, 17])
      for (const y of [145, -14, bottom + 10])
        mesh(parent, turned(2.6, 2), trim, x, y, -39);
  }
  if (mount.covers[0] !== 41) {
    const socketTop =
      mount.contact -
      ([4, 19].includes(b[1]) ? 4 : [3, 69].includes(b[1]) ? 3.2 : 6.6);
    box(
      mount.cpuX,
      mount.cpuY,
      (socketTop - 34) / 2,
      42,
      46,
      socketTop + 34,
      black,
    );
    for (const sign of [-1, 1])
      box(mount.cpuX + sign * 22, mount.cpuY, socketTop - 1, 2, 48, 3, trim);
  }
  parent = groups[1];
  const cpu = catalog[1][b[1]],
    amd = cpu[4].startsWith("AM");
  const { cpuX, cpuY, contact } = mount;
  box(
    cpuX,
    cpuY,
    contact - (mount.covers[0] === 41 ? 2.6 : 5.6),
    amd ? 40 : 37.5,
    amd ? 40 : 45,
    mount.covers[0] === 41 ? 1.2 : 2,
    mat.pcbBlack,
  );
  box(
    cpuX,
    cpuY,
    contact - (mount.covers[0] === 41 ? 1 : 2.3),
    amd ? 39 : 36,
    amd ? 39 : 44,
    mount.covers[0] === 41 ? 2 : 4.6,
    mat.anodizedAluminumSilver,
    1.3,
  );
  plane(
    cpuX,
    cpuY + 3,
    contact + 0.06,
    31,
    6,
    lettering(amd ? "AMD RYZEN" : "intel CORE", "#343536"),
  );
  plane(
    cpuX,
    cpuY - 4,
    contact + 0.06,
    29,
    4,
    lettering(cpu[0].replace(/^.*?(?=\d{4,}|\d{3}K)/, ""), "#343536"),
  );
  parent = groups[4];
  if (b[4] === 0) {
    for (const cx of memoryCenters(b, 2, catalog[2][b[2]][5])) {
      box(cx, 59, -15, 7.8, 133.35, 42, steel, 1);
      box(cx, 59, 6, 6.8, 132, 3.5, rgb, 1);
      for (const sign of [-1, 1]) {
        box(cx, 59 + sign * 50, 8, 7.4, 30, 4.5, trim, 1);
        box(cx, 59 + sign * 48, 10.4, 6, 19, 0.6, steel);
        box(cx, 59 + sign * 70, -30, 8, 6, 12, mat.plasticMatteBlack);
      }
      const face = plane(cx, 59, 8.1, 29, 5.7, lettering("G.SKILL", "#18191b"));
      face.rotation.z = Math.PI / 2;
      plane(
        cx + 4.1,
        58,
        -12,
        68,
        11,
        lettering("TRIDENT Z5 RGB"),
      ).rotation.set(0, Math.PI / 2, Math.PI / 2);
    }
    for (const o of parent.children) o.position.y += mount.dimmY - 59;
  } else {
    const ram = catalog[4][b[4]];
    for (const x of memoryCenters(b, ram[4], catalog[2][b[2]][5])) {
      const lit = /RGB|LED/i.test(ram[0]);
      box(
        x,
        mount.dimmY,
        -16,
        7,
        133,
        40,
        ram[2].includes("White") ? mat.white : steel,
        1,
      );
      box(x, mount.dimmY, 5, 6.8, 130, 3, lit ? rgb : black, 1);
      for (const sign of [-1, 1])
        box(x, mount.dimmY + sign * 51, 6, 7, 26, 4, trim);
      plane(
        x,
        mount.dimmY,
        6.7,
        38,
        6,
        lettering(ram[0].split(" ")[0].toUpperCase()),
      ).rotation.z = Math.PI / 2;
    }
  }
  parent = groups[5];
  const [sx, sy] = mount.ssd;
  box(-85, -129, -27, 80, 22, 2.4, mat.pcbBlack);
  if (b[5] === 0) {
    const sticker = texture(2048, 530, (c) => {
      c.fillStyle = "#101113";
      c.fillRect(0, 0, 2048, 530);
      c.fillStyle = "#fff";
      c.font = "bold 90px Arial";
      c.fillText("SAMSUNG", 65, 130);
      c.font = "bold 184px Arial";
      c.fillText("990", 66, 320);
      c.fillStyle = "#eb3039";
      c.fillText("PRO", 395, 320);
      c.fillStyle = "#eee";
      c.font = "62px Arial";
      c.fillText("NVMe M.2 SSD", 65, 457);
      c.fillStyle = "#cfd2d7";
      c.fillRect(810, 68, 4, 395);
      c.font = "bold 83px Arial";
      c.fillText("2TB", 852, 140);
      c.font = "48px Arial";
      c.fillText("PCIe 4.0 x4    MZ-V9P2T0", 850, 225);
      for (let j = 0; j < 145; j++) {
        c.fillRect(853 + j * 5, 279, 1 + ((j * 7) % 4), 121);
      }
      c.font = "bold 70px Arial";
      c.fillText("SSD", 1730, 406);
    });
    plane(-85, -129, -25.7, 74, 20, sticker);
    mesh(parent, turned(2.1, 1), trim, -123, -129, -25.8);
    repeat(parent, block(3, 0.47, 0.4, 0.1), mat.goldContacts, 26, (o, i) =>
      o.position.set(-46, -139 + i * 0.76, -25.8),
    );
  } else {
    box(-85, -129, -25.7, 71, 18, 0.6, black);
    label(-85, -129, -25.3, 64, 9, catalog[5][b[5]][0]);
    mesh(parent, turned(2.2, 1.2), trim, -124, -129, -25.6);
  }
  box(-45, -129, -28, 6, 22, 6, black);
  for (const item of parent.children)
    item.position.add(new T.Vector3(sx + 85, sy + 129, -7));
  parent = groups[6];
  if (b[6] === 2) {
    box(cpuX, cpuY + mount.seatY, contact + 6, 38, 38, 12, mat.copper);
    for (let j = 0; j < 6; j++)
      mesh(
        parent,
        turned(3, 129),
        mat.copper,
        cpuX - 18 + j * 7,
        cpuY + mount.seatY,
        contact + 74,
      );
    repeat(parent, block(88, 1, 105), trim, 48, (o, i) =>
      o.position.set(cpuX, cpuY + mount.seatY + i * 2.45 - 57, contact + 78),
    );
    fan(cpuX, cpuY + mount.seatY, contact + 155, 120, 0, 0, true);
  } else {
    const size = catalog[6][b[6]][3] === 360 ? 360 : 240;
    const display =
      size === 360
        ? texture(2048, 2048, (c) => {
            c.scale(8, 8);
            c.fillStyle = "#080911";
            c.fillRect(0, 0, 256, 256);
            c.textAlign = "center";
            c.lineWidth = 4;
            c.strokeStyle = "#292e35";
            c.beginPath();
            c.arc(128, 128, 115, 0.72 * Math.PI, 2.28 * Math.PI);
            c.stroke();
            c.strokeStyle = s.color;
            c.beginPath();
            c.arc(128, 128, 115, 0.72 * Math.PI, 1.31 * Math.PI);
            c.stroke();
            c.fillStyle = "#ffffff";
            c.font = "600 90px Arial";
            c.fillText("36°", 139, 148);
            c.font = "bold 24px Arial";
            c.fillText("CPU", 128, 188);
          })
        : undefined;
    const badge =
      b[6] === 0
        ? nzxt
        : texture(2048, 384, (c) => {
            c.fillStyle = "#c9ced5";
            c.textAlign = "center";
            c.font = "bold 295px Arial";
            c.fillText(
              catalog[6][b[6]][0].split(" ")[0].toUpperCase(),
              1024,
              300,
              1980,
            );
          });
    parent.add(
      createAio(mat, size, display, badge, {
        ...mount,
        cpuY: mount.cpuY + mount.seatY,
      }),
    );
  }
  parent = groups[3];
  const gpu = catalog[3][b[3]],
    len = gpu[4],
    x = -216 + len / 2;
  if (b[3] === 0 || b[3] === 2) {
    const card = founders(
      mat,
      lettering("GEFORCE RTX", "#f7f7f7"),
      lettering(b[3] === 0 ? "RTX 5080" : "RTX 5090"),
    );
    card.position.set(-64, mount.pci - 13, 36);
    parent.add(card);
  } else {
    const y = mount.pci,
      chip = gpu[6] ?? (b[3] === 3 ? "Radeon RX 7600" : "GeForce RTX 5070");
    const finish = gpu[2].includes("White") ? mat.white : edge;
    const qty = len >= 288 ? 3 : 2,
      diameter = Math.min(106, (len - 12) / qty - 3);
    box(x, y - 19, 36, len, 47, 130, finish, 4);
    box(x, y + 5, 36, len - 3, 2.2, 126, steel, 1);
    box(-121, y, -32, 88, 1.6, 9, mat.goldContacts);
    box(-217, y - 14, 29, 2, 40, 118, trim);
    for (let j = 0; j < 4; j++)
      box(-219, y - 17, -13 + j * 25, 4, 8, 19, black);
    repeat(
      parent,
      block(0.56, 33, 8),
      trim,
      Math.floor((len - 12) / 1.55),
      (o, i) => o.position.set(-209 + i * 1.55, y - 20, 102),
    );
    box(x, y - 20, 107, len - 12, 20, 4, steel, 1);
    label(
      x - 12,
      y - 20,
      109.2,
      Math.min(len * 0.56, 125),
      10,
      chip.toUpperCase(),
    );
    plane(
      x,
      y + 6.3,
      39,
      Math.min(len * 0.61, 142),
      13,
      lettering(gpu[0]),
    ).rotation.x = -Math.PI / 2;
    for (let j = 0; j < qty; j++)
      fan(
        x + ((j - (qty - 1) / 2) * (len - 10)) / qty,
        y - 51,
        36,
        diameter,
        Math.PI / 2,
        0,
        true,
      );
    const conn = x + len * 0.358;
    box(conn, y - 3, 105, 29, 12, 16, black);
    for (let j = 0; j < 8; j++) {
      const xx = conn + (j - 3.5) * 3.35;
      const tube = new T.CatmullRomCurve3(
        [
          [xx, y - 2, 111],
          [xx, y - 4, 124],
          [xx, y - 31, 129],
          [xx, y - 70, 107],
          [43 + j * 2, y - 82, 47],
          [43 + j * 2, y - 86, -57],
        ].map((p) => new T.Vector3(...p)),
      );
      mesh(parent, new T.TubeGeometry(tube, 36, 1.5, 8), mat.braidedSleeve);
    }
  }
  parent = groups[7];
  const psu = catalog[7][b[7]],
    px = mount.psuRear + 85,
    py = mount.psuY;
  box(
    px,
    py,
    -92,
    170,
    150,
    86,
    psu[2].includes("White") ? mat.white : black,
    3,
  );
  label(px, py, -48, 134, 19, psu[0]);
  for (let j = 0; j < 6; j++) {
    box(px + 85, py + 34 - j * 12, -92, 5, 10, 24, mat.rubber);
    for (let k = 0; k < 6; k++)
      box(px + 88, py + 34 - j * 12, -102 + k * 4, 2, 5, 3, trim);
  }
  for (let j = 0; j < 16; j++)
    box(px - 85, py - 66 + j * 6, -94, 1.8, 2.5, 65, steel);
  box(px - 85, py + 48, -97, 4, 24, 33, edge);
  box(px - 87, py + 48, -97, 1, 18, 26, black);
  box(px - 87, py + 48, -67, 3, 19, 12, steel);
  parent = groups[8];
  const pack = catalog[8][b[8]];
  for (let i = 0; i < pack[3]; i++)
    fan(
      mount.sideX,
      (pack[3] - 1) * 60 - i * 120,
      mount.sideZ + 25,
      120,
      0,
      0,
      b[8] === 1 || (b[8] > 5 && !/rgb|led/i.test(pack[0])),
    );
  parent = groups[0];
  fan(mount.rear + 25, 77, 73, 120, 0, Math.PI / 2, true);
  for (let j = 0; j < 3; j++)
    fan(-120 + j * 120, mount.bottom + 25, 52, 120, -Math.PI / 2);
  // Rear panels face -X. On O11 retain the CAD cutouts and the B550-F's own I/O.
  function rearFace(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    map: T.Texture,
  ) {
    const face = plane(x, y, z, w, h, map);
    face.rotation.y = -Math.PI / 2;
    face.name = "RearPanel";
    return face;
  }
  const perforated = texture(1536, 768, (c) => {
    c.fillStyle = "#23262a";
    c.fillRect(0, 0, 1536, 768);
    for (let row = 0; row < 56; row++)
      for (let k = 0; k < 97; k++) {
        const x = k * 16 + 8 * (row % 2),
          y = row * 14;
        c.fillStyle = "#42454b";
        c.beginPath();
        c.arc(x, y + 0.8, 6, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#060809";
        c.beginPath();
        c.arc(x, y, 5.8, 0, Math.PI * 2);
        c.fill();
      }
  });
  parent = groups[0];
  if (b[0] === 1) {
    const roof = plane(-5, 230.55, 31, 423, 182, perforated);
    roof.rotation.x = -Math.PI / 2;
    const intake = plane(-15, -212.5, 44, 366, 144, perforated);
    intake.rotation.x = Math.PI / 2;
    // Fasten the intake bank to two recessed rails in the side bracket.
    for (const x of [73.5, 178.5]) box(x, 0, -89, 10, 367, 14, edge);
  } else {
    const back = b[0] === 2 ? -224.7 : -233.1;
    rearFace(back, 77, 74, 115, 122, perforated);
    rearFace(back, 92, -92, 78, 157, perforated);
    for (const j of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const cy = -35.53 - j * 20.32;
      if (mount.covers.includes([41, 40, 42, 43, 44, 45, 46, 47][j])) continue;
      rearFace(back, cy, 17, 116, 16, perforated);
    }
    rearFace(back, -100, 104, 40, 146, perforated);
    for (const y of [25, 129])
      for (const z of [24, 124])
        mesh(parent, turned(3, 2), trim, back, y, z).rotation.y = -Math.PI / 2;
    parent = groups[7];
    rearFace(
      back - 0.2,
      mount.psuY,
      -92,
      80,
      145,
      texture(320, 580, (c) => {
        c.fillStyle = "#15171a";
        c.fillRect(0, 0, 320, 580);
        for (let j = 0; j < 27; j++)
          for (let k = 0; k < 18; k++) {
            c.fillStyle = "#050708";
            c.beginPath();
            c.arc(18 + 16 * k + (j % 2) * 8, 14 + j * 14, 6, 0, Math.PI * 2);
            c.fill();
          }
        c.fillStyle = "#3b3e43";
        c.fillRect(34, 415, 149, 113);
        c.fillRect(211, 425, 77, 91);
        c.fillStyle = "black";
        c.fillRect(43, 424, 131, 95);
        c.fillRect(218, 432, 63, 77);
        c.fillStyle = "#ddd";
        for (const [x, y] of [
          [78, 480],
          [139, 480],
          [108, 451],
        ])
          c.fillRect(x - 4, y - 10, 8, 20);
        c.font = "22px Arial";
        c.fillText("I", 246, 456);
        c.fillText("O", 241, 497);
      }),
    );
    parent = groups[3];
    rearFace(
      back - 0.4,
      (mount.covers[0] === 41 ? -45.7 : -66) - mount.seatY,
      16,
      118,
      38,
      texture(944, 304, (c) => {
        c.fillStyle = "#959ba1";
        c.fillRect(0, 0, 944, 304);
        for (let i = 0; i < 4; i++) {
          c.fillStyle = "#191c22";
          c.fillRect(76 + i * 204, 55, 138, 60);
          c.fillStyle = "#6f757a";
          c.fillRect(90 + i * 204, 76, 109, 12);
        }
        for (let j = 0; j < 6; j++)
          for (let k = 0; k < 38; k++) {
            c.fillStyle = "#34393f";
            c.beginPath();
            c.arc(29 + k * 23 + (j % 2) * 11, 150 + j * 23, 9, 0, Math.PI * 2);
            c.fill();
          }
      }),
    );
  }
  if (mount.covers[0] === 41 && b[0] === 1) {
    parent = groups[0];
    box(-218, -12, -9, 8, 25, 46, edge);
  }
  if (b[0] !== 1 || mount.covers[0] !== 41) {
    parent = groups[2];
    const x = b[0] === 1 ? -230 : b[0] === 2 ? -225 : -233.4;
    const y = 54 - mount.seatY;
    box(x + 6, y, -13, 12, 158, 47, black);
    rearFace(
      x - 0.2,
      y,
      -13,
      46,
      155,
      texture(368, 1240, (c) => {
        c.fillStyle = "#171a20";
        c.fillRect(0, 0, 368, 1240);
        c.fillStyle = "#eee";
        c.font = "bold 39px Arial";
        c.fillText(
          catalog[2][b[2]][0].split(" ")[0].toUpperCase(),
          39,
          66,
          280,
        );
        for (let j = 0; j < 5; j++)
          for (let k = 0; k < 2; k++) {
            const x = 37 + 161 * k,
              y = 108 + 144 * j;
            c.fillStyle = "#afb7bf";
            c.fillRect(x, y, 128, 82);
            c.fillStyle = "#050609";
            c.fillRect(x + 7, y + 7, 114, 68);
            c.fillStyle = j === 0 ? "#383d44" : j < 3 ? "#2965b2" : "#ac3431";
            c.fillRect(x + 12, y + 20, 104, 22);
            c.fillStyle = "#b7c5ce";
            c.font = "17px Arial";
            c.fillText(
              j === 0 ? "USB" : j < 3 ? "SS  5" : "SS  10",
              x,
              y + 108,
            );
          }
        c.fillStyle = "#adb5bf";
        c.fillRect(38, 836, 144, 118);
        c.fillStyle = "#050608";
        c.fillRect(51, 844, 118, 95);
        for (let j = 0; j < 8; j++) {
          c.fillStyle = "#cdab71";
          c.fillRect(60 + j * 13, 916, 5, 24);
        }
        for (let j = 0; j < 2; j++) {
          c.fillStyle = "#d7b46a";
          c.beginPath();
          c.arc(262, 851 + j * 84, 28, 0, Math.PI * 2);
          c.fill();
        }
        for (let j = 0; j < 6; j++) {
          const x = 73 + 109 * (j % 3),
            y = 1051 + 98 * Math.floor(j / 3);
          c.fillStyle = [
            "#afb8b9",
            "#c3864a",
            "#222",
            "#df7c85",
            "#64a55e",
            "#638da2",
          ][j];
          c.beginPath();
          c.arc(x, y, 39, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = "black";
          c.beginPath();
          c.arc(x, y, 21, 0, Math.PI * 2);
          c.fill();
        }
      }),
    );
  }
  groups.forEach((g, i) => {
    for (const part of g.children) seat(part.position, i, mount);
    g.traverse((obj) => {
      if (obj.name === "FAN_rotor") fans.push(obj);
      if (!(obj instanceof T.Mesh)) return;
      if (obj.material === mat.temperedGlass) return;
      if (
        errors.includes(i) &&
        !obj.material.map &&
        !obj.name.startsWith("RGB_")
      )
        obj.material = mat.conflict;
      obj.receiveShadow = true;
      obj.castShadow = !obj.material.map && obj.name !== "Blades";
      if (obj.material.emissiveIntensity && !obj.name.startsWith("RGB_"))
        throw Error("Unexpected emissive mesh");
    });
    // Batch identical static hardware per slot, keeping ray picks local.
    const batches = new Map<string, T.Mesh[]>();
    for (const item of g.children)
      if (item instanceof T.Mesh && !item.name && !item.material.map) {
        const id = item.geometry.uuid + item.material.uuid;
        if (!batches.has(id)) batches.set(id, []);
        batches.get(id)!.push(item);
      }
    for (const items of batches.values())
      if (items.length >= 3) {
        const batch = new T.InstancedMesh(
          items[0].geometry,
          items[0].material,
          items.length,
        );
        batch.castShadow = batch.receiveShadow = true;
        items.forEach((m, k) => {
          m.updateMatrix();
          batch.setMatrixAt(k, m.matrix);
          g.remove(m);
        });
        g.add(batch);
      }
  });
  const assets = mountAssets(
    b,
    groups,
    housing,
    mat,
    s.glass,
    errors,
    refresh,
    fans,
  );
  return { root, groups, fans, mat, assets };
}
export default function Viewer(props: Settings) {
  const ref = useRef<HTMLDivElement>(null),
    latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    const host = ref.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({
        powerPreference: "high-performance",
        antialias: false,
        alpha: true,
        preserveDrawingBuffer: true,
      });
    } catch {
      host.textContent =
        "Enable WebGL 2 to view your model. The part list still works.";
      return () => {
        host.textContent = "";
      };
    }
    const canvas = renderer.domElement;
    host.append(canvas);
    const camera = new T.PerspectiveCamera(30, 1, 0.01, 20),
      scene = new T.Scene();
    const orbit = new OrbitControls(camera, canvas);
    orbit.enablePan = false;
    orbit.minDistance = 0.37;
    orbit.maxDistance = 3.5;
    orbit.enableDamping = true;
    const pipeline = studio(renderer, scene, camera);
    const anisotropy = renderer.capabilities.getMaxAnisotropy();
    let model = assemble(latest.current, anisotropy, () => {
        renderer.shadowMap.needsUpdate = true;
        dirty = true;
      }),
      previous = latest.current,
      frame = 0,
      last = 0,
      dirty = true;
    scene.add(model.root);
    function dispose() {
      scene.remove(model.root);
      const geometries = new Set<T.BufferGeometry>();
      model.root.traverse((m) => {
        if (m instanceof T.Mesh) geometries.add(m.geometry);
        if (m instanceof T.InstancedMesh) m.dispose();
      });
      geometries.forEach((g) => g.dispose());
      model.assets.dispose();
      model.mat.dispose();
    }
    const qa = new URLSearchParams(location.search).get("review");
    const maxDpr = matchMedia("(pointer:fine)").matches
      ? 1.5
      : Math.min(1.5, devicePixelRatio);
    let dpr = maxDpr;
    function resize() {
      renderer.setPixelRatio(dpr);
      renderer.setSize(host.clientWidth, host.clientHeight);
      pipeline.size(canvas.width, canvas.height);
      dirty = true;
    }
    function position() {
      const p = latest.current;
      orbit.target.set(0, 0, 0);
      const vector =
        p.view === "Rear"
          ? [-1, 0, 0]
          : p.view === "Underside"
            ? [0, -1, 0.001]
            : p.view === "Front"
              ? [1, 0, 0]
              : p.view === "Side"
                ? [0, 0, 1]
                : p.view === "Top"
                  ? [0, 1, 0.001]
                  : [0.61, 0.31, 1];
      camera.position
        .set(vector[0], vector[1], vector[2])
        .normalize()
        .multiplyScalar(
          Math.max(1.38, 1.32 / camera.aspect) * (1 + p.explode * 0.52),
        );
      if (p.view === "Mounts") {
        const mount = mounting(p.build);
        const y = (mount.pci + mount.seatY) / 1000;
        orbit.target.set(-0.075, y + 0.023, -0.008);
        camera.position.set(-0.018, y + 0.07, 0.58);
      }
      if (qa === "board") {
        orbit.minDistance = 0.08;
        orbit.target.set(-0.092, 0.059, -0.02);
        camera.position.set(-0.07, 0.058, 0.38);
      }
      if (qa === "fan" || qa === "gpu" || qa === "cooler" || qa === "rotor") {
        orbit.minDistance = 0.08;
        if (qa === "rotor") {
          orbit.target.set(0.147, -0.12, -0.058);
          camera.position.set(0.202, -0.078, 0.215);
        } else if (qa === "cooler") {
          orbit.target.set(-0.017, 0.095, 0.035);
          camera.position.set(0.065, -0.04, 0.56);
        } else if (qa === "fan") {
          orbit.target.set(0.142, 0, -0.056);
          camera.position.set(0.163, 0.02, 0.245);
        } else {
          orbit.target.set(-0.054, -0.055, 0.11);
          camera.position.set(0.033, 0.037, 0.568);
        }
      }
      orbit.update();
      dirty = true;
    }
    const observer = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      resize();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      position();
    });
    observer.observe(host);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const paths = [
      [0, 0, 0],
      [-100, 130, 220],
      [-160, 0, 90],
      [0, -60, 404],
      [206, 130, 210],
      [0, -202, 240],
      [0, 241, 125],
      [-170, -160, -120],
      [255, 0, 90],
    ];
    orbit.addEventListener("change", () => (dirty = true));
    let sampleStart = 0,
      samples = 0,
      rendered = 0;
    function loop(now: number) {
      frame = requestAnimationFrame(loop);
      const p = latest.current;
      if (
        p.build !== previous.build ||
        p.color !== previous.color ||
        p.glass !== previous.glass
      ) {
        dispose();
        model = assemble(p, anisotropy, () => {
          renderer.shadowMap.needsUpdate = true;
          dirty = true;
        });
        renderer.shadowMap.needsUpdate = true;
        scene.add(model.root);
        dirty = true;
      }
      if (
        previous.view !== p.view ||
        previous.reset !== p.reset ||
        previous.explode !== p.explode
      )
        position();
      previous = p;
      model.groups.forEach((g, i) => {
        const dest = new T.Vector3(...paths[i]).multiplyScalar(p.explode);
        if (g.position.distanceToSquared(dest) > 0.001) {
          renderer.shadowMap.needsUpdate = true;
          g.position.lerp(dest, reduced.matches ? 1 : 0.14);
          dirty = true;
        }
      });
      if (p.spin && !reduced.matches && now - last > 0) {
        model.fans.forEach(
          (f) => (f.rotation.z -= Math.min(50, now - last) * 0.0014),
        );
        last = now;
        dirty = true;
      }
      orbit.update();
      if (dirty) {
        pipeline.render();
        canvas.dataset.models = model.assets.loaded.join(",");
        dirty = false;
        if (qa) {
          canvas.dataset.stats = JSON.stringify({
            imported: model.assets.loaded,
            failed: model.assets.failed,
            rotors: model.fans.filter((f) => f.parent?.visible).length,
            angle: model.fans[0]?.rotation.z,
            frame: ++rendered,
            triangles: renderer.info.render.triangles,
            calls: renderer.info.render.calls,
            hdr: pipeline.hdr,
            dpr,
          });
        }
        if (!sampleStart || now - sampleStart > 5000) {
          sampleStart = now;
          samples = 0;
        }
        if (++samples >= 30) {
          const fps = (1000 * (samples - 1)) / (now - sampleStart);
          if (!qa && p.spin && !reduced.matches) {
            const next = Math.min(
              maxDpr,
              Math.max(0.75, dpr + (fps < 40 ? -0.25 : fps > 57 ? 0.25 : 0)),
            );
            if (next !== dpr) {
              dpr = next;
              resize();
            }
          }
          samples = 0;
          sampleStart = 0;
        }
      }
    }
    let start = [0, 0];
    canvas.onpointerdown = (e) => {
      start = [e.clientX, e.clientY];
    };
    canvas.onclick = (e) => {
      if (Math.hypot(start[0] - e.clientX, start[1] - e.clientY) > 5) return;
      const ray = new T.Raycaster();
      ray.setFromCamera(
        new T.Vector2(
          (e.offsetX / canvas.clientWidth) * 2 - 1,
          1 - (e.offsetY / canvas.clientHeight) * 2,
        ),
        camera,
      );
      function hidden(obj: T.Object3D | null) {
        while (obj) {
          if (!obj.visible) return true;
          obj = obj.parent;
        }
        return false;
      }
      let item = ray
        .intersectObject(model.root)
        .find(
          (h) =>
            !(
              (h.object instanceof T.Mesh && h.object.material.opacity < 0.2) ||
              hidden(h.object)
            ),
        )?.object;
      while (item && item.userData.slot === undefined)
        item = item.parent ?? undefined;
      if (item) latest.current.select(item.userData.slot);
    };
    position();
    loop(0);
    const refresh = setTimeout(() => (dirty = true), 500);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      orbit.dispose();
      dispose();
      clearTimeout(refresh);
      pipeline.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, []);
  return <div ref={ref} className="viewer" aria-label="Interactive PC model" />;
}
