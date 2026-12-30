# Component catalog

[Download the full CSV](parts.csv) with 19,270 selectable entries and 28,028 reference records. Use Ctrl+K in Rigform to search by product or specification. See the [model vault](Model%20Vault/Index.md) for unique files and shared variants. The original 44 selections are listed below.

## Coverage

| Category | Selectable | Reference only |
|---|---:|---:|
| Case | 9 | 6620 |
| Processor | 157 | 1241 |
| Motherboard | 1581 | 3394 |
| Graphics card | 2091 | 4539 |
| Memory | 8271 | 4258 |
| Storage | 1807 | 4598 |
| CPU cooler | 955 | 1892 |
| Power supply | 3075 | 264 |
| Case fans | 1324 | 1222 |

Data comes from the [July 2025 PC Part Dataset](https://github.com/docyx/pc-part-dataset) by Doc Oliver under the [MIT license](PC-PART-DATA-LICENSE.txt). Regenerate from the same snapshot with node scripts/catalog.mjs path/to/data/json. Keep the row order stable for saved links. Identical display names and specifications were combined in the selectable list. Prices are examples and blank prices are excluded from the subtotal.

The catalog adds [Ryzen 7 9850X3D](https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9850x3d.html), [Ryzen 9 9950X3D2](https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-9-9950x3d2-dual-edition.html), [Core Ultra 7 270K Plus](https://www.intel.com/content/www/us/en/products/sku/245692/intel-core-ultra-7-processor-270k-plus-36m-cache-up-to-5-50-ghz/specifications.html) and [Core Ultra 5 250K Plus](https://www.intel.com/content/www/us/en/products/sku/245694/intel-core-ultra-5-processor-250k-plus-30m-cache-up-to-5-30-ghz/specifications.html).

Check manufacturer specifications before purchasing. The viewer estimates socket and memory support from product families and labels, GPU power from chipset classes and fan counts from pack names. Only selected form factors are modeled. Generic cases, port layouts, heat sinks, coolers and mounts are schematic. See [model credits](MODELS.md).

## Original selections

| Category | Part | Specification | Visual source |
|---|---|---|---|
| Case | NZXT H9 Flow | ATX · 435 mm GPU | Reconstruction |
| Case | Lian Li O11 Dynamic EVO | ATX · 426 mm GPU | [GLB](../public/models/o11-evo.glb) |
| Case | Compact M | mATX · 300 mm GPU | Reconstruction |
| Processor | AMD Ryzen 7 9800X3D | AM5 · 8 cores | Reconstruction |
| Processor | AMD Ryzen 5 7600 | AM5 · 6 cores | Reconstruction |
| Processor | Intel Core i7-14700K | LGA1700 · 20 cores | Reconstruction |
| Processor | AM4 processor | AM4 · reference model | [GLB](../public/models/cpu.glb) |
| Processor | Intel Core i5-12400 | LGA1700 · 6 cores | [GLB](../public/models/qcpu.glb) |
| Motherboard | ASUS ROG Strix X870E-E | AM5 · ATX · DDR5 | Reconstruction |
| Motherboard | MSI PRO B650M-A WiFi | AM5 · mATX · DDR5 | Reconstruction |
| Motherboard | MSI PRO Z790-A WiFi | LGA1700 · ATX · DDR5 | Reconstruction |
| Motherboard | B760M DDR4 | LGA1700 · mATX · DDR4 | Reconstruction |
| Motherboard | ASUS ROG Strix B550-F Gaming | AM4 · ATX · DDR4 | [GLB](../public/models/motherboard.glb) |
| Graphics card | GeForce RTX 5080 | 16 GB · 304 mm | Reconstruction |
| Graphics card | GeForce RTX 5070 | 12 GB · 242 mm | Reconstruction |
| Graphics card | GeForce RTX 5090 | 32 GB · 304 mm | Reconstruction |
| Graphics card | Radeon RX 7600 | 8 GB · 204 mm | Reconstruction |
| Graphics card | MSI RTX 3080 Gaming X Trio | 10 GB · 323 mm | [GLB](../public/models/msi-trio.glb) |
| Graphics card | GeForce RTX 3080 | 10 GB · 285 mm | [GLB](../public/models/gpu.glb) |
| Memory | G.Skill Trident Z5 RGB | 32 GB · DDR5-6000 | Reconstruction |
| Memory | Corsair Vengeance RGB | 64 GB · DDR5-6000 | Reconstruction |
| Memory | Kingston Fury Beast | 32 GB · DDR4-3200 | Reconstruction |
| Memory | TeamGroup T-Force DDR5 | 32 GB · DDR5-6000 | [GLB](../public/models/t-force.glb) |
| Memory | Corsair Vengeance RGB Pro | 32 GB · DDR4 | [GLB](../public/models/ram.glb) |
| Storage | Samsung 990 PRO | 2 TB · NVMe M.2 | Reconstruction |
| Storage | WD Black SN850X | 1 TB · NVMe M.2 | Reconstruction |
| Storage | Crucial T705 | 4 TB · NVMe M.2 | Reconstruction |
| Storage | Samsung 990 PRO 1 TB | 1 TB · NVMe M.2 | [GLB](../public/models/990-pro.glb) |
| Storage | Samsung 980 PRO 1 TB | 1 TB · NVMe M.2 | [GLB](../public/models/qstorage.glb) |
| CPU cooler | NZXT Kraken Elite 360 | 360 mm · Liquid | Reconstruction |
| CPU cooler | Arctic Liquid Freezer III | 240 mm · Liquid | Reconstruction |
| CPU cooler | Thermalright Phantom Spirit | 154 mm · Air | Reconstruction |
| CPU cooler | Liquid CPU Cooling | 240 mm · dual fan | [GLB](../public/models/cooler.glb) |
| Power supply | Corsair RM1000x | 1000 W · Gold | Reconstruction |
| Power supply | Corsair RM850e | 850 W · Gold | Reconstruction |
| Power supply | MSI MAG A650BN | 650 W · Bronze | Reconstruction |
| Power supply | Seasonic PRIME TX | 1300 W · Titanium | Reconstruction |
| Power supply | ATX modular PSU | 850 W · reference model | [GLB](../public/models/psu.glb) |
| Case fans | Lian Li UNI FAN SL-INF | 3 × 120 mm · RGB | Reconstruction |
| Case fans | Arctic P12 PWM | 2 × 120 mm · Black | Reconstruction |
| Case fans | NZXT F120 RGB | 1 × 120 mm · RGB | Reconstruction |
| Case fans | 120 mm case fans | 3 × 120 mm · seven blades | [GLB](../public/models/fan.glb) |
| Case fans | 120 mm case fan | 1 × 120 mm · seven blades | [GLB](../public/models/fan.glb) |
| Case fans | 120 mm case fans (pair) | 2 × 120 mm · seven blades | [GLB](../public/models/fan.glb) |
