import { buildSync } from "esbuild";
import { createHash } from "node:crypto";
import { kit, manifest, updateToken } from "./channel.mjs";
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
  ["fflate", "@modelcontextprotocol/sdk", "playwright-core", "zod"].map((k) => [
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
for (const name of ["render", "project"]) {
  const path = "mcp/" + name + ".mjs";
  files[path] = read(path);
}
// Existing installers stage just runtime, project and render. Inline the tool
// definitions and exclude the checkout's file watcher from the released server.
files["mcp/runtime.mjs"] = buildSync({
  entryPoints: ["mcp/server.mjs"],
  bundle: true,
  format: "esm",
  minifySyntax: true,
  platform: "node",
  packages: "external",
  external: ["./render.mjs", "./project.mjs"],
  define: { "process.env.DEVICE_STUDIO_LIVE": '"off"' },
  write: false,
}).outputFiles[0].contents;
const sha = (data) => createHash("sha256").update(data).digest("hex");
const version = sha(Object.values(files).map(sha).join(""));
const token = await updateToken(
  JSON.parse(read("wrangler.jsonc")).vars.SHARE_HASH,
);
files["mcp/channel.json"] = Buffer.from(JSON.stringify({ version, token }));
for (const name of ["server", "update", "channel"])
  files["mcp/" + name + ".mjs"] = read("hosting/" + name + ".mjs");

mkdirSync("dist", { recursive: true });
if (
  readdirSync("dist").some(
    (name) => !["index.html", kit, manifest].includes(name),
  )
)
  throw Error("Unexpected file in deployment directory");
const archive = zipSync({ "Device Studio": files });
write("dist/index.html", site);
write("dist/" + kit, archive);
write("dist/" + manifest, JSON.stringify({ version, sha256: sha(archive) }));
