import { execFileSync } from "node:child_process";
import fs from "node:fs";
const { version } = JSON.parse(fs.readFileSync("manifest.json"));
fs.rmSync("dist", { recursive: true, force: true });
fs.mkdirSync("dist/Ultrafeed", { recursive: true });
for (const f of ["manifest.json", "README.md", "Start Here.bat", "Install Guide.html", "src", "icons"]) fs.cpSync(f, "dist/Ultrafeed/" + f, { recursive: true });
// The zip has no docs folder, so its README takes the pictures from GitHub.
const readme = "dist/Ultrafeed/README.md";
fs.writeFileSync(readme, fs.readFileSync(readme, "utf8").replaceAll("docs/", "https://raw.githubusercontent.com/CamptonsWorld/Ultrafeed/main/docs/").replace("`https://raw.githubusercontent.com/CamptonsWorld/Ultrafeed/main/docs/`", "`docs/`"));
execFileSync("zip", ["-qr", `ultrafeed-${version}.zip`, "Ultrafeed"], { cwd: "dist" });
// The website's Download button serves this copy.
fs.copyFileSync(`dist/ultrafeed-${version}.zip`, "docs/ultrafeed.zip");
