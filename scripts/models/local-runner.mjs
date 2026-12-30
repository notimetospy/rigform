import { spawn } from "node:child_process";
import fs from "node:fs";
if (/[\\/]OneDrive(?:[\\/]|$)/i.test(fs.realpathSync("."))) throw Error("Run the local Rigform copy");
const dir = ".model-work/exact/";
fs.mkdirSync(dir, { recursive: true });
function run(args, name) {
  const log = fs.openSync(dir + name + ".log", "a");
  const child = spawn(process.execPath, args, {
    windowsHide: true,
    stdio: ["ignore", log, log],
  });
  fs.closeSync(log);
  child.on("exit", (code) => console.log(name, "exited", code));
}
run(["--use-system-ca", "scripts/models/harvest.mjs", "--watch"], "search");
run(["scripts/models/check-exact.mjs", "--watch"], "validation");
run(["scripts/models/vault.mjs", "--watch"], "vault");
try {
  const r = await fetch("http://127.0.0.1:3120/api/parts/request", {
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Error();
} catch {
  run(
    [
      "node_modules/next/dist/bin/next",
      "dev",
      "--webpack",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3120",
    ],
    "server",
  );
}
console.log("Rigform http://127.0.0.1:3120/models");
