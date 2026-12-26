import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { ToolListChangedNotificationSchema } from "@modelcontextprotocol/sdk/types.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  copyFile,
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  rm,
  symlink,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

test(
  "reload MCP handlers and schemas without interrupting an export",
  { timeout: 15000 },
  async (t) => {
    const root = await mkdtemp(join(tmpdir(), "studio-reload-"));
    t.after(() => rm(root, { recursive: true, force: true }));
    const dir = join(root, "mcp");
    await mkdir(dir);
    await writeFile(
      join(root, "build.cjs"),
      'require("node:fs").writeFileSync("prepared", "yes");',
    );
    await symlink(
      new URL("../node_modules", import.meta.url),
      join(dir, "node_modules"),
      "dir",
    );
    for (const file of ["server.mjs", "tools.mjs", "project.mjs"])
      await copyFile(new URL(file, import.meta.url), join(dir, file));
    const render = join(dir, "render.mjs");
    await writeFile(
      render,
      `
    import { setTimeout as wait } from "node:timers/promises";
    import { existsSync } from "node:fs";
    export async function studio(options) {
      if (options.kind === "video") {
        console.error("export started");
        while (!existsSync("finish")) await wait(50);
      }
      return {version:1};
    }
  `,
    );
    const client = new Client({ name: "reload-test", version: "1" });
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [join(dir, "server.mjs")],
      cwd: dir,
      stderr: "pipe",
    });
    let log = "",
      changes = 0;
    transport.stderr.on("data", (b) => {
      log += b;
    });
    client.setNotificationHandler(ToolListChangedNotificationSchema, () => {
      changes++;
    });
    await client.connect(transport);
    t.after(() => client.close());
    const call = async (name, args = {}) => {
      const result = await client.callTool({ name, arguments: args });
      assert.ok(!result.isError, result.content[0].text);
      return JSON.parse(result.content[0].text);
    };
    const exporting = call("render_video");
    while (!log.includes("export started"))
      await delay(20, undefined, { signal: t.signal });
    await writeFile(render, "export function studio( {");
    while (!log.includes("could not reload"))
      await delay(20, undefined, { signal: t.signal });
    assert.equal((await call("list_presets")).version, 1);
    await writeFile(
      render,
      "export async function studio(o) { return {version:2, bank:o.bank, frame:o.frame}; }",
    );
    const tools = join(dir, "tools.mjs");
    await writeFile(
      tools,
      (await readFile(tools, "utf8")).replace("default(0.5)", "default(0.75)"),
    );
    const project = join(dir, "project.mjs");
    await writeFile(
      project,
      (await readFile(project, "utf8")).replace(
        'bank: "X posts"',
        'bank: "Updated bank"',
      ),
    );
    while (!changes) await delay(20, undefined, { signal: t.signal });
    assert.deepEqual(await call("render_image"), {
      version: 2,
      bank: "Updated bank",
      frame: 0.75,
    });
    await writeFile(join(dir, "finish"), "done");
    assert.equal((await exporting).version, 1);
    assert.equal(await readFile(join(root, "prepared"), "utf8"), "yes");
    assert.equal((await client.listTools()).tools.length, 3);
  },
);
