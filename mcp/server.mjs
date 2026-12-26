import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { watchFile } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { studioTools } from "./tools.mjs";
import * as renderer from "./render.mjs";
import * as project from "./project.mjs";

const server = new McpServer({ name: "device-studio", version: "1.0.0" });
const registered = new Map();

// Build from this trusted checkout only, never from a caller's projectDir.
let building;
function install(define, { studio }, settings) {
  const tools = define(
    {
      async studio(...args) {
        if (process.env.DEVICE_STUDIO_LIVE !== "off") {
          building ??= promisify(execFile)(process.execPath, ["build.cjs"], {
            cwd: new URL("../", import.meta.url),
          }).finally(() => {
            building = undefined;
          });
          await building;
        }
        return studio(...args);
      },
    },
    settings,
  );
  const obsolete = new Set(registered.keys());
  for (const [name, config, callback] of tools) {
    const old = registered.get(name);
    if (old) {
      const { inputSchema, ...metadata } = config;
      old.update({ ...metadata, paramsSchema: inputSchema, callback });
    } else {
      registered.set(name, server.registerTool(name, config, callback));
    }
    obsolete.delete(name);
  }
  for (const name of obsolete) {
    registered.get(name).remove();
    registered.delete(name);
  }
}

install(studioTools, renderer, project);
await server.connect(new StdioServerTransport());

// The team kit is a fixed release. In a checkout, keep the stdio connection
// and in-flight requests alive while swapping in the next set of handlers.
if (process.env.DEVICE_STUDIO_LIVE !== "off") {
  const files = ["tools.mjs", "render.mjs", "project.mjs"];
  let timer;
  let revision = 0;
  const refresh = () => {
    clearTimeout(timer);
    const next = ++revision;
    timer = setTimeout(async () => {
      try {
        const [{ studioTools }, render, settings] = await Promise.all(
          files.map(
            (file) => import(new URL(file + "?v=" + next, import.meta.url)),
          ),
        );
        if (next === revision) install(studioTools, render, settings);
      } catch (err) {
        console.error("Device Studio could not reload:", err.message);
      }
    }, 120);
  };
  for (const file of files) {
    watchFile(
      new URL(file, import.meta.url),
      { persistent: false, interval: 1000 },
      refresh,
    );
  }
}
