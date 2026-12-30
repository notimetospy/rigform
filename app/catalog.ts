import { stock } from "./stock.ts";
export const categories = [
  "Case",
  "Processor",
  "Motherboard",
  "Graphics card",
  "Memory",
  "Storage",
  "CPU cooler",
  "Power supply",
  "Case fans",
];
const baseCatalog = [
  [
    ["NZXT H9 Flow", 159, "ATX · 435 mm GPU", 435, 360],
    ["Lian Li O11 Dynamic EVO", 169, "ATX · 426 mm GPU", 426, 360],
    ["Compact M", 89, "mATX · 300 mm GPU", 300, 240],
  ],
  [
    ["AMD Ryzen 7 9800X3D", 479, "AM5 · 8 cores", 120, "AM5"],
    ["AMD Ryzen 5 7600", 189, "AM5 · 6 cores", 65, "AM5"],
    ["Intel Core i7-14700K", 359, "LGA1700 · 20 cores", 253, "LGA1700"],
    ["AM4 processor", 115, "AM4 · reference model", 65, "AM4"],
    ["Intel Core i5-12400", 135, "LGA1700 · 6 cores", 117, "LGA1700"],
  ],
  [
    ["ASUS ROG Strix X870E-E", 499, "AM5 · ATX · DDR5", "AM5", 5],
    ["MSI PRO B650M-A WiFi", 159, "AM5 · mATX · DDR5", "AM5", 5],
    ["MSI PRO Z790-A WiFi", 219, "LGA1700 · ATX · DDR5", "LGA1700", 5],
    ["B760M DDR4", 119, "LGA1700 · mATX · DDR4", "LGA1700", 4],
    ["ASUS ROG Strix B550-F Gaming", 159, "AM4 · ATX · DDR4", "AM4", 4],
  ],
  [
    ["GeForce RTX 5080", 999, "16 GB · 304 mm", 360, 304, 850],
    ["GeForce RTX 5070", 549, "12 GB · 242 mm", 250, 242, 650],
    ["GeForce RTX 5090", 1999, "32 GB · 304 mm", 575, 304, 1000],
    ["Radeon RX 7600", 269, "8 GB · 204 mm", 165, 204, 550],
    ["MSI RTX 3080 Gaming X Trio", 440, "10 GB · 323 mm", 340, 323, 750],
    ["GeForce RTX 3080", 399, "10 GB · 285 mm", 320, 285, 750],
  ],
  [
    ["G.Skill Trident Z5 RGB", 129, "32 GB · DDR5-6000", 5, 2],
    ["Corsair Vengeance RGB", 219, "64 GB · DDR5-6000", 5, 4],
    ["Kingston Fury Beast", 69, "32 GB · DDR4-3200", 4, 2],
    ["TeamGroup T-Force DDR5", 119, "32 GB · DDR5-6000", 5, 2],
    ["Corsair Vengeance RGB Pro", 85, "32 GB · DDR4", 4, 2],
  ],
  [
    ["Samsung 990 PRO", 159, "2 TB · NVMe M.2"],
    ["WD Black SN850X", 89, "1 TB · NVMe M.2"],
    ["Crucial T705", 399, "4 TB · NVMe M.2"],
    ["Samsung 990 PRO 1 TB", 95, "1 TB · NVMe M.2"],
    ["Samsung 980 PRO 1 TB", 79, "1 TB · NVMe M.2"],
  ],
  [
    ["NZXT Kraken Elite 360", 279, "360 mm · Liquid", 360],
    ["Arctic Liquid Freezer III", 99, "240 mm · Liquid", 240],
    ["Thermalright Phantom Spirit", 45, "154 mm · Air", 0],
    ["Liquid CPU Cooling", 95, "240 mm · dual fan", 240],
  ],
  [
    ["Corsair RM1000x", 179, "1000 W · Gold", 1000],
    ["Corsair RM850e", 129, "850 W · Gold", 850],
    ["MSI MAG A650BN", 69, "650 W · Bronze", 650],
    ["Seasonic PRIME TX", 399, "1300 W · Titanium", 1300],
    ["ATX modular PSU", 110, "850 W · reference model", 850],
  ],
  [
    ["Lian Li UNI FAN SL-INF", 99, "3 × 120 mm · RGB", 3],
    ["Arctic P12 PWM", 24, "2 × 120 mm · Black", 2],
    ["NZXT F120 RGB", 35, "1 × 120 mm · RGB", 1],
    ["120 mm case fans", 36, "3 × 120 mm · seven blades", 3],
    ["120 mm case fan", 12, "1 × 120 mm · seven blades", 1],
    ["120 mm case fans (pair)", 24, "2 × 120 mm · seven blades", 2],
  ],
] as const;
type Part = [string, number, string];
type Catalog = [
  [...Part, number, number][],
  [...Part, number, string][],
  [...Part, string, number, number?][],
  [...Part, number, number, number, string?][],
  [...Part, number, number][],
  Part[],
  [...Part, 0 | 240 | 360][],
  [...Part, number][],
  [...Part, number][],
];
export const catalog = baseCatalog.map((row, i) => [
  ...row,
  ...stock[i],
]) as Catalog;
// Supplement the July 2025 snapshot without shifting saved build indices.
catalog[1].push(
  ["AMD Ryzen 7 9850X3D", 0, "AM5 · 8 cores · 120 W", 120, "AM5"],
  [
    "AMD Ryzen 9 9950X3D2 Dual Edition",
    0,
    "AM5 · 16 cores · 200 W",
    200,
    "AM5",
  ],
  [
    "Intel Core Ultra 7 270K Plus",
    0,
    "LGA1851 · 24 cores · 125 W base",
    125,
    "LGA1851",
  ],
  [
    "Intel Core Ultra 5 250K Plus",
    0,
    "LGA1851 · 18 cores · 125 W base",
    125,
    "LGA1851",
  ],
);
// Append only. Shared build links store numeric row positions.
catalog[2].push([
  "ASUS TUF AM4 reference",
  0,
  "AM4 · mATX · DDR4 · visual reference",
  "AM4",
  4,
  4,
]);
catalog[3].push(
  ["NVIDIA GeForce GTX 1080 Ti FE", 0, "11 GB · 267 mm", 250, 267, 600],
  ["NVIDIA GeForce RTX 2080 Ti FE", 0, "11 GB · 267 mm", 260, 267, 650],
  ["Zotac GTX 1060 reference", 0, "Dual fan · 228 mm", 120, 228, 400],
  ["GeForce GTX 1660 reference", 0, "Dual fan · 220 mm", 120, 220, 450],
  [
    "NVIDIA GTX 690 bare PCB",
    0,
    "Board view · 280 mm · no heatsink",
    300,
    280,
    650,
  ],
);
catalog[4].push(
  ["Crucial DDR4 16 GB", 0, "1 × 16 GB · Green", 4, 1],
  ["Gigabyte AORUS RGB 16 GB", 0, "2 × 8 GB · DDR4-3600 · Silver", 4, 2],
  ["G.Skill Trident Z RGB 16 GB", 0, "2 × 8 GB · DDR4 · White / Black", 4, 2],
);
catalog[5].push(
  ["M.2 2280 reference", 0, "256 GB · NVMe"],
  ["M.2 2280 bare PCB", 0, "NVMe · reference"],
);
catalog[7].push(["White ATX reference", 0, "500 W · illustrative rating", 500]);
for (const style of ["Corsair white", "White seven-blade", "Dark halo"])
  for (const n of [1, 2, 3])
    catalog[8].push([style + " 120 mm reference", 0, n + " × 120 mm", n]);
catalog[2].push(
  [
    "Silver ROG ATX reference",
    0,
    "LGA1200 · ATX · DDR4 · visual reference",
    "LGA1200",
    4,
    4,
  ],
  ["AM4 dual DIMM reference", 0, "AM4 · mATX · DDR4 · 2 DIMMs", "AM4", 4, 2],
);
catalog[1].push([
  "Intel Core i5-10400F",
  0,
  "LGA1200 · 6 cores · 65 W",
  65,
  "LGA1200",
]);
catalog[5].push(
  ["Samsung 860 EVO", 0, "1 TB · 2.5-inch SATA · rear tray"],
  ["Seagate BarraCuda Compute", 0, "1 TB · 3.5-inch SATA · rear tray"],
  ["WD Black Performance", 0, "1 TB · 3.5-inch SATA · rear tray"],
);
export const originalSizes = baseCatalog.map((row) => row.length);
export const initial = categories.map(() => 0);
export function valid(b: unknown): b is number[] {
  return (
    Array.isArray(b) &&
    b.length === catalog.length &&
    b.every((v, i) => Number.isInteger(v) && !!catalog[i][v])
  );
}
export function evaluate(b: number[]) {
  const parts = catalog.map((row, i) => row[b[i]]);
  const chassis = catalog[0][b[0]],
    cpu = catalog[1][b[1]],
    board = catalog[2][b[2]],
    gpu = catalog[3][b[3]],
    ram = catalog[4][b[4]],
    cooler = catalog[6][b[6]],
    psu = catalog[7][b[7]];
  const issues: { message: string; slots: number[] }[] = [];
  function check(fail: boolean, message: string, ...slots: number[]) {
    if (fail) issues.push({ message, slots });
  }
  const watts = cpu[3] + gpu[3] + 75;
  check(cpu[4] !== board[3], "Processor and motherboard sockets differ.", 1, 2);
  check(
    board[4] !== ram[3],
    "Memory generation does not match the motherboard.",
    2,
    4,
  );
  check(
    b[0] === 2 && !board[2].includes("mATX"),
    "This case requires a micro-ATX board.",
    0,
    2,
  );
  check(
    ram[4] > (board[5] ?? 4),
    "Memory kit exceeds available DIMM slots.",
    2,
    4,
  );
  check(gpu[4] > chassis[3], "Graphics card exceeds case clearance.", 0, 3);
  check(cooler[3] > chassis[4], "Radiator is too long for this case.", 0, 6);
  const minimum = Math.max(gpu[5], Math.ceil((watts - 75) * 1.3 + 75));
  check(
    psu[3] < minimum,
    "Choose a power supply rated at least " + minimum + " W.",
    1,
    3,
    7,
  );
  return {
    parts,
    issues,
    watts,
    price: parts.reduce((sum, p) => sum + p[1], 0),
  };
}
