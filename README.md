# Rigform
A local Next.js PC configurator with a procedural Three.js assembly. Use Node 24 or newer. Run npm ci, then npm run dev. Open http://localhost:3000. Use npm test for catalog and rules tests, and npm run build followed by npm start for production.

Select a component in the list or on the model. Ctrl/Cmd K searches all parts. Disable the compatibility filter to plan changes involving multiple parts, for example moving from AMD to Intel. Open the compatibility status to review problems and print a GPU clearance sheet. The model uses approximate shapes, illustrative lighting and a decorative temperature display. There is no hardware telemetry.

Builds are saved explicitly in browser local storage. Shared links store the build name, color and ordered catalog indices in the URL fragment. Keep catalog ordering stable. Localhost links require the same app at that address. No account or pricing service is connected.

Open the 3D gallery to browse one thumbnail per mesh or use All parts for every selectable variant. The [model vault](assets/Model%20Vault/Index.md) tracks imported models and remaining approximations. The sample prices and specifications are for demonstration. The six checks do not cover every BIOS, cable, cooler, memory, connector, tolerance or fit constraint. Confirm manufacturer specifications before buying.

Source map
- app/catalog.ts holds data and compatibility calculations.
- app/Viewer.tsx creates and disposes the model and camera controls.
- app/page.tsx manages the editor and local persistence.
- public/clearance.html is a standalone dimensional sheet.
- app/models.ts and app/scans.ts link catalog choices to local GLBs and mount profiles. Run node --experimental-strip-types scripts/model-vault.mjs after changing mappings.

## Rendering checks
With the production server running, use Node 24 or newer and installed Chrome to run
    node scripts/screenshots.ts http://127.0.0.1:3000
Substitute the active port. The script captures nine fixed views under screenshots/products and records a three-second animated sample at DPR 1.5. The review URL fixes pixel density for repeatability. Counts include post-processing and exclude the cached shadow update on steady frames. Ordinary use adapts resolution to measured frame time. Chrome results describe that machine only.

The viewer uses the native Three.js renderer with an HDR studio environment, ACES, depth-based occlusion, bloom and SMAA. Glass uses the lower-cost reflective alpha option. Browsers without floating-point render targets use direct rendering. Fans have separate curved 3D rotors and static housings. The cooling models are procedural approximations. The 360 uses the NZXT Kraken Elite 2023 envelope. The 240 uses ARCTIC Liquid Freezer III radiator and hose specs with a schematic VRM cover. See src/components/three/parts/Aio.ts for sources and tests/cooling.test.mjs for measured dimensions. Neither assembly is manufacturer CAD.


See [product references](assets/PRODUCT_REFERENCES.md) for artwork provenance, dimensions and limitations.
See [imported model notes](assets/MODELS.md) for O11 Studio. Run node scripts/screenshots.ts http://127.0.0.1:3111 o11 against the local server to check all four model loads and capture the assembly.
