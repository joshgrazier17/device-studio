import { kit, manifest } from "./channel.mjs";
import { selectRuntime } from "./update.mjs";
import {
  readFileSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { pathToFileURL } from "node:url";

import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";
import { unzipSync } from "fflate";

test("private routes deny missing or forged credentials", async () => {
  for (const path of ["/", "/" + kit, "/" + manifest]) {
    for (const token of ["", "invalid"]) {
      const req = new Request("https://example.com" + path, {
        headers: { "Cf-Access-Jwt-Assertion": token },
      });
      const response = await worker.fetch(req, {
        ACCESS_AUD: "testing",
        ACCESS_ISSUER: "https://test.cloudflareaccess.com",
      });
      assert.equal(response.status, 403);
    }
  }
});
test("release includes the same standalone editor as the current build", () => {
  const kit = unzipSync(readFileSync("dist/Device-Studio-Team.zip"));
  assert.ok(
    readFileSync("dist/index.html", "utf8").includes(
      'href="/Device-Studio-Team.zip"',
    ),
  );
  assert.ok(
    readFileSync("Device Studio.html").equals(
      kit["Device Studio/Device Studio.html"],
    ),
  );
  assert.ok(kit["Device Studio/mcp/server.mjs"]);
  const runtime = Buffer.from(kit["Device Studio/mcp/runtime.mjs"]).toString();
  assert.doesNotMatch(runtime, /watchFile|build\.cjs|from ["']\.\/tools\.mjs/);
  assert.match(runtime, /render_video/);
});

test("private link unlocks editor and kit, rotation revokes it", async () => {
  const key = "a".repeat(43),
    origin = "https://example.com";
  const env = {
    SHARE_HASH: Buffer.from(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)),
    ).toString("hex"),
    ASSETS: { fetch: async () => new Response("ok") },
  };
  const get = (path, cookie = "") =>
    worker.fetch(new Request(origin + path, { headers: { cookie } }), env);
  const open = (value) =>
    worker.fetch(
      new Request(origin + "/open", {
        method: "POST",
        headers: { origin, "X-Studio-Key": value },
      }),
      env,
    );
  assert.equal((await open("z".repeat(43))).status, 403);
  const res = await open(key);
  assert.equal(res.status, 204);
  const cookie = res.headers.get("set-cookie").split(";")[0];
  for (const path of ["/", "/" + kit, "/" + manifest]) {
    assert.equal((await get(path)).status, 403);
    assert.equal((await get(path, cookie)).status, 200);
  }
  env.SHARE_HASH = "0".repeat(64);
  assert.equal((await get("/", cookie)).status, 403);
});

test("kit updates only authorize release downloads and expire on rotation", async () => {
  const files = unzipSync(readFileSync("dist/" + kit));
  const { token } = JSON.parse(
    Buffer.from(files["Device Studio/mcp/channel.json"]),
  );
  const env = {
    ...JSON.parse(readFileSync("wrangler.jsonc")).vars,
    ASSETS: { fetch: () => new Response("ok") },
  };
  const get = (path, value = token) =>
    worker.fetch(
      new Request("https://example.com/" + path, {
        headers: { Authorization: "Bearer " + value },
      }),
      env,
    );
  for (const name of [manifest, kit]) {
    assert.equal((await get(name)).status, 200);
    assert.equal((await get(name, "wrong")).status, 403);
  }
  assert.equal((await get("")).status, 403);
  env.ACCESS_AUD = "testing";
  assert.equal((await get(kit)).status, 403);
  delete env.ACCESS_AUD;
  env.SHARE_HASH = "0".repeat(64);
  assert.equal((await get(manifest)).status, 403);
});

test("team kit checks once, stages new releases, survives offline starts and broken downloads", async (t) => {
  const root = mkdtempSync("./.kit-test-") + "/";
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const base = pathToFileURL(root);
  const archive = readFileSync("dist/" + kit);
  const files = unzipSync(archive);
  const info = JSON.parse(readFileSync("dist/" + manifest));
  const channel = JSON.parse(
    Buffer.from(files["Device Studio/mcp/channel.json"]),
  );
  mkdirSync(root + "mcp");
  writeFileSync(
    root + "package-lock.json",
    files["Device Studio/package-lock.json"],
  );
  const save = (version) =>
    writeFileSync(
      root + "mcp/channel.json",
      JSON.stringify({ ...channel, version }),
    );
  const local = new URL("mcp/runtime.mjs", base).href;
  const updated = new URL(
    ".releases/" + info.version + "/mcp/runtime.mjs",
    base,
  ).href;
  let downloads = 0,
    broken = false;
  const request = async (url, options) => {
    assert.ok(options.headers.Authorization === "Bearer " + channel.token);
    assert.equal(options.redirect, "error");
    if (url.endsWith("/" + manifest)) return Response.json(info);
    assert.ok(url.endsWith("/" + kit));
    downloads++;
    return new Response(broken ? "truncated" : archive);
  };
  const start = async (get = request) =>
    (await selectRuntime(base, get, 10000)).href;
  save(channel.version);
  assert.equal(await start(), local);
  assert.equal(downloads, 0);
  save("0".repeat(64));
  assert.equal(await start(), updated);
  assert.equal(await start(), updated);
  assert.equal(downloads, 1);
  assert.equal(
    await start(async () => {
      throw Error("offline");
    }),
    updated,
  );
  const delayed = await selectRuntime(
    base,
    async () => new Promise(() => {}),
    100,
  );
  assert.equal(delayed.href, updated);
  broken = true;
  info.version = "1".repeat(64);
  assert.equal(await start(), updated);
  assert.equal(downloads, 2);
  info.version = "0".repeat(64);
  assert.equal(await start(), local);
});
