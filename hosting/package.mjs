import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  readdirSync,
} from "node:fs";
import { zipSync } from "fflate";
const html = read("Device Studio.html", "utf8");
const link =
  '<a href="/Device-Studio-Team.zip" download style="display:block;text-align:center;color:var(--muted);font-size:12px;padding:10px 0">Download local MCP kit ↓</a>';
const site = html.replace("</nav>", link + "</nav>");
if (!site.includes(link)) throw Error("Missing kit link");
const pkg = JSON.parse(read("package.json"));
const lock = JSON.parse(read("package-lock.json"));
const dependencies = Object.fromEntries(
  ["@modelcontextprotocol/sdk", "playwright-core", "zod"].map((k) => [
    k,
    pkg.dependencies[k],
  ]),
);
lock.packages[""].dependencies = dependencies;
lock.name = "device-studio-team";
const files = {
  "Device Studio.html": Buffer.from(html),
  "Start here.md": read("hosting/start.md"),
  "package.json": Buffer.from(
    JSON.stringify({ private: true, dependencies }, null, 2),
  ),
  "package-lock.json": Buffer.from(JSON.stringify(lock)),
};
for (const name of ["server", "render", "project"]) {
  const path = "mcp/" + name + ".mjs";
  files[path] = read(path);
}
mkdirSync("dist", { recursive: true });
const kit = "Device-Studio-Team.zip";
if (readdirSync("dist").some((name) => !["index.html", kit].includes(name)))
  throw Error("Unexpected file in deployment directory");
write("dist/index.html", site);
write("dist/" + kit, zipSync({ "Device Studio": files }));
