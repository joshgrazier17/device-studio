import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  readFile,
  writeFile,
  mkdir,
  mkdtemp,
  rename,
  rm,
  access,
} from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { unzipSync } from "fflate";
import { kit, manifest } from "./channel.mjs";

const origin = "https://device-studio.joshrgrazier.workers.dev";
const valid = (value) =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
const entries = [
  "Device Studio.html",
  "package.json",
  "package-lock.json",
  "mcp/runtime.mjs",
  "mcp/render.mjs",
  "mcp/project.mjs",
];
const run = promisify(execFile);

async function stage(root, dir, archive) {
  const files = unzipSync(archive, {
    filter: (f) => entries.some((name) => f.name === "Device Studio/" + name),
  });
  await mkdir(join(dir, "mcp"));
  for (const name of entries) {
    const data = files["Device Studio/" + name];
    if (!data?.length) throw Error("Incomplete release");
    await writeFile(join(dir, name), data);
  }
  // Unchanged dependencies resolve from the original kit's node_modules.
  if (
    !(await readFile(join(root, "package-lock.json"))).equals(
      files["Device Studio/package-lock.json"],
    )
  ) {
    const bin = dirname(process.execPath);
    await run(
      "npm",
      ["ci", "--ignore-scripts", "--no-audit", "--no-fund", "--prefer-offline"],
      {
        cwd: dir,
        timeout: 90000,
        env: { ...process.env, PATH: bin + ":" + process.env.PATH },
      },
    );
  }
  // Start the new server with closed stdin to catch module and startup errors.
  await new Promise((resolve, reject) => {
    const child = execFile(
      process.execPath,
      [join(dir, "mcp/runtime.mjs")],
      { cwd: dir, timeout: 5000 },
      (err) => (err ? reject(err) : resolve()),
    );
    child.stdin.end();
  });
}

export async function selectRuntime(base, request = fetch, budget = 3000) {
  const root = fileURLToPath(base);
  const cache = join(root, ".releases");
  const pointer = join(cache, "current");
  const fallback = new URL("mcp/runtime.mjs", base);
  const runtime = (id) => pathToFileURL(join(cache, id, "mcp/runtime.mjs"));
  let current = fallback;
  const check = async () => {
    const { token, version } = JSON.parse(
      await readFile(join(root, "mcp/channel.json")),
    );
    if (!valid(token) || !valid(version)) throw Error("Invalid channel");
    const cached = await readFile(pointer, "utf8").catch(() => null);
    if (valid(cached)) {
      try {
        for (const path of entries) await access(join(cache, cached, path));
        current = runtime(cached);
      } catch {
        /* Keep the bundled copy available. */
      }
    }
    async function get(name, timeout) {
      const res = await request(origin + "/" + name, {
        headers: { Authorization: "Bearer " + token },
        redirect: "error",
        signal: AbortSignal.timeout(timeout),
      });
      if (!res.ok) throw Error("Update unavailable");
      return res;
    }
    const { version: id, sha256 } = await (await get(manifest, 2000)).json();
    if (!valid(id) || !valid(sha256)) throw Error("Invalid manifest");
    if (id === version) {
      if (cached) await rm(pointer, { force: true });
      return fallback;
    }
    if (id === cached && current !== fallback) return current;
    await mkdir(cache, { recursive: true });
    const temp = await mkdtemp(join(cache, "stage-"));
    try {
      const archive = new Uint8Array(
        await (await get(kit, 30000)).arrayBuffer(),
      );
      if (createHash("sha256").update(archive).digest("hex") !== sha256)
        throw Error("Invalid download");
      const dir = join(temp, "release");
      await mkdir(dir);
      await stage(root, dir, archive);
      try {
        await rename(dir, join(cache, id));
      } catch (err) {
        // A second MCP client may have already installed this exact version.
        if (!["EEXIST", "ENOTEMPTY"].includes(err.code)) throw err;
        for (const path of entries) await access(join(cache, id, path));
      }
      await writeFile(join(temp, "current"), id);
      await rename(join(temp, "current"), pointer);
      return runtime(id);
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  };
  // A slow download can finish in the background without delaying the client.
  let timer;
  try {
    return await Promise.race([
      check().catch(() => {
        console.error("Device Studio update unavailable. Using local version.");
        return current;
      }),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(current), budget);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
