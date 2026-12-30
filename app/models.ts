import { scans } from "./scans.ts";
export const library = {
  cpu: { slot: 1, index: 3 },
  qcpu: { slot: 1, index: 4 },
  motherboard: { slot: 2, index: 4 },
  gpu: { slot: 3, index: 5 },
  ram: { slot: 4, index: 4 },
  qstorage: { slot: 5, index: 4 },
  cooler: { slot: 6, index: 3 },
  psu: { slot: 7, index: 4 },
  fan: { slot: 8, index: 3 },
  "o11-evo": { slot: 0, index: 1 },
  "msi-trio": { slot: 3, index: 4 },
  "t-force": { slot: 4, index: 3 },
  "990-pro": { slot: 5, index: 3 },
} as const;

export const assets: Record<string, { slot: number; index: number }> = {
  ...library,
  ...Object.fromEntries(
    Object.entries(scans).map(([id, d]) => [
      id,
      { slot: d.slot, index: d.indices[0] },
    ]),
  ),
};
export const aliases: Record<string, number[]> = {
  fan: [4, 5],
  motherboard: [179],
  "990-pro": [10],
  qstorage: [38],
};
export const mappedIndices = (id: string) =>
  scans[id]?.indices ?? [assets[id].index, ...(aliases[id] ?? [])];
const lookup = new Map<string, string>();
for (const [id, { slot }] of Object.entries(assets)) {
  for (const j of mappedIndices(id)) {
    const key = slot + "/" + j;
    if (lookup.has(key)) throw Error("Duplicate 3D asset " + key);
    lookup.set(key, id);
  }
}
export const modelId = (slot: number, index: number) =>
  lookup.get(slot + "/" + index);
export const matchesModel = (id: string, index: number) =>
  modelId(assets[id].slot, index) === id;
export const imported = (slot: number, index: number) => !!modelId(slot, index);
// Model-local socket coordinates before the chassis tray offset, in mm.
// Each board aligns its top x16 slot with the matching rear expansion opening.
const profiles = {
  standard: {
    pci: -51.6,
    ssd: [-137, -32.8],
    seatY: -6,
    cpuX: -86,
    cpuY: 58,
    contact: -24.4,
    dimms: [-33, -24, -16, -7],
    dimmY: 59,
  },
  motherboard: {
    pci: -26.5,
    ssd: [-128, -5.6],
    seatY: -11,
    cpuX: -80,
    cpuY: 65,
    contact: -35,
    dimms: [-27, -18, -9, -1],
    dimmY: 63,
  },
  "56bd8923": {
    pci: -27,
    ssd: [-46, -109.5],
    seatY: -10,
    cpuX: -83,
    cpuY: 59,
    contact: -32,
    dimms: [-26, -17, -8, 1],
    dimmY: 62,
  },
  "87723202": {
    pci: -28,
    ssd: [-106, 1],
    seatY: -9,
    cpuX: -88,
    cpuY: 67,
    contact: -32,
    dimms: [-27, -18, -9, 0],
    dimmY: 64,
  },
  strixsilver: {
    pci: -25,
    ssd: [-106, -3],
    seatY: -12,
    cpuX: -90,
    cpuY: 70,
    contact: -32,
    dimms: [-34, -24, -15, -5],
    dimmY: 72,
  },
  "783d063a": {
    pci: -28.5,
    ssd: [-123, -3],
    seatY: -9,
    cpuX: -106,
    cpuY: 74,
    contact: -32,
    dimms: [-52, -42],
    dimmY: 75,
  },
};
function profile(board: number) {
  const key = modelId(2, board) ?? "standard";
  return profiles[key as keyof typeof profiles] ?? profiles.standard;
}
export function mounts(board: number) {
  const p = profile(board);
  return {
    pci: p.pci,
    ssd: p.ssd,
    covers: p === profiles.standard ? [40, 42] : [41, 40],
  };
}
export function mounting(build: number[]) {
  const evo = build[0] === 1;
  const board = mounts(build[2]);
  const covers = board.covers;
  if (build[3] === 254) covers.push(covers[0] === 41 ? 42 : 43);
  return {
    ...profile(build[2]),
    covers,
    lift: evo ? 4 : 0,
    roof: evo ? 208 : 201.5,
    bottom: evo ? -195 : -201.5,
    sideX: evo ? 126 : 147,
    sideZ: evo ? -82 : -83,
    rear: evo ? -227 : build[0] === 2 ? -211.5 : -217.5,
    psuRear: evo ? -229 : build[0] === 2 ? -211.5 : -213.5,
    psuY: evo ? -92 : -109,
  };
}
export function memoryCenters(build: number[], count: number, sockets = 4) {
  const xs = mounting(build).dimms;
  if (count === 1) return [xs[1]];
  if (count === 2) return sockets === 2 ? [xs[0], xs[1]] : [xs[1], xs[3]];
  return xs.slice(0, sockets);
}

export function seat(
  position: { y: number; z: number },
  slot: number,
  mount: ReturnType<typeof mounting>,
) {
  if (slot >= 1 && slot <= 5) position.y += mount.seatY;
  if (slot >= 1 && slot <= 6) position.z += mount.lift;
}
