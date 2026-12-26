import { execFileSync } from "node:child_process";
import fs from "node:fs";
const { version } = JSON.parse(fs.readFileSync("manifest.json"));
fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist/Ultrafeed", { recursive: true });
for (const f of ["manifest.json", "README.md", "src", "icons"]) fs.cpSync(f, "dist/Ultrafeed/" + f, { recursive: true });
execFileSync("zip", ["-qr", `ultrafeed-${version}.zip`, "Ultrafeed"], { cwd: "dist" });
