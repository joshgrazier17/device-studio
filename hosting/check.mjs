import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";
import { unzipSync } from "fflate";
import { readFileSync } from "node:fs";
test("both routes deny missing or forged credentials", async () => {
  for (const path of ["/", "/Device-Studio-Team.zip"]) {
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
  for (const path of ["/", "/Device-Studio-Team.zip"]) {
    assert.equal((await get(path)).status, 403);
    assert.equal((await get(path, cookie)).status, 200);
  }
  env.SHARE_HASH = "0".repeat(64);
  assert.equal((await get("/", cookie)).status, 403);
});
