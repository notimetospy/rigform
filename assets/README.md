- **Format:** glTF 2.0 binary (`.glb`).
- **Units:** 1 unit = **1 meter** in three.js, real-world scale (an RTX 5090 FE is ~0.304 m long). Accuracy ±1 mm from the spec sheet.
- **Axes:** +Y up, +Z toward the viewer (front of the case), right-handed.
- **Origin (pivot) per category** — this is what makes snapping into the case work:

| Category | Origin point |
|---|---|
| Motherboard | Top-left mounting hole (ATX standard hole "C"), PCB back face |
| CPU | Center of package bottom |
| GPU | Center of PCIe gold-finger edge, at bracket side |
| RAM | Center of the bottom edge (pins) |
| M.2 | Connector edge center |
| PSU | Back-bottom-left corner |
| Cooler | Center of cold-plate contact surface |
| Case | Motherboard tray "hole C" location (so mobo snaps to 0,0,0) |

- **Named nodes** (so the app can find them):  `MOUNT_*` empties for attachment points, `RGB_*` meshes for emissive lighting, `FAN_*` for spinning, `GLASS_*` for side panels (to hide/open), `LABEL` for brand decal.
- **Materials:** PBR metal/rough only. Max 1–4 materials per part. Emissive RGB zones as separate material.
- **Budgets:**

| Category | Triangles (LOD0) | Textures | File size target |
|---|---|---|---|
| Case | ≤ 150k | 2048² KTX2 | ≤ 3 MB |
| GPU | ≤ 100k | 2048² | ≤ 2.5 MB |
| Motherboard | ≤ 120k | 2048² (photo-based) | ≤ 2.5 MB |
| Cooler | ≤ 80k | 1024² | ≤ 1.5 MB |
| RAM / SSD / CPU / Fan | ≤ 20k | 512–1024² | ≤ 400 KB |

  Whole build on screen ≤ **~600k triangles, ≤ 15 MB**, 60 fps on a mid laptop.

## Prototype adapter
The procedural assembly in app/Viewer.tsx stores its local dimensions in millimetres and converts them to metres at the root with +Z toward the side panel and +X toward the front. Future GLB imports following the contract above need a +90 degree Y rotation when placed directly in world space. Only multiply by 1000 if nesting under the millimetre assembly root. Treat the current simplified meshes as illustrative. The clearance sheet uses catalog values independently of mesh bounds.

