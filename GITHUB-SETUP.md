# Run Rigform from this repository

1. Install Node 24 or newer and Git LFS. Run git lfs pull after cloning if the files have not downloaded.
2. Run npm ci and npm run local. Open http://127.0.0.1:3120/models.
3. For background searches, copy .env.example to .env and set SKETCHFAB_API_TOKEN. Keep the token local. Run npm run local again if the search worker stopped while the token was missing.
4. To enable Obsidian sync, create a sibling folder named Model Vault beside the project folder. Use the existing vault if restoring the project on this machine.

This snapshot includes the part catalog, viewer, workers, and Creative Commons model files with attribution in the gallery index. The checked-model list is built locally. The manufacturer models reserved for local review, reconstruction cache, work logs and full Obsidian archive are in the local Rigform folders. Use the local vault recovery notes to restore those files on this machine.
