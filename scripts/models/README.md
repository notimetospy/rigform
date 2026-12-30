# Local model library

Run `npm run local` or open `Start Rigform.cmd` to launch the viewer, search and validation workers. They run while the machine is awake and processes are alive. Relaunch after a reboot. The browser can close. The launcher checks for existing worker processes.

Open [the configurator](http://127.0.0.1:3120/) or [the library](http://127.0.0.1:3120/models). Filters distinguish the entire parts catalog from available 3D assets. Views show one part until mounting is verified.

## Search

Keep SKETCHFAB_API_TOKEN in the local .env file. The worker reads it at startup and sends it only to the Sketchfab API. Never commit tokens, signed URLs or local logs. The search worker reads .model-work/inventory.json. Searches include product names, graphics chipset families and board partner variants. Searches are deduplicated and priorities favor GPUs, cases and motherboards.

The worker accepts downloadable CC BY or CC0 files with matching names. It saves candidates and provenance to .model-work/exact/. The search.json checkpoint avoids repeating successful queries for seven days. Failed queries can retry after an hour. Each batch pauses when free space is below 5 GiB. Search logs are in search.log and the validation log is validation.log.

## Validation

The viewer only exposes manifests cad.json and checked.json under .model-work/exact. Manufacturer STEP assemblies are triangulated in original millimetres, oriented and exported at 0.001 metres per millimetre. Dimensions include protrusions. Black and white finishes are assigned to the shared chassis geometry. Manufacturer conversions are for local review.

Community files need a unique product identity, unambiguous supported license, checksum, embedded materials and textures, and native dimensions within 0.5 mm of all three trusted product dimensions. The current validator uses src/data/catalog.json as the reference set and excludes approximate measurements. Most inventory entries still lack a confirmed reference. Candidate files remain private when checks fail. Passing these checks cannot certify every logo, mounting point or internal detail.

The old image reconstruction scripts and generated files are retained separately. The active runner and the model request API do not invoke them. Use npm test to check the catalog, model exports and matching rules.
