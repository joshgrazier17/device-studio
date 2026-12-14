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
