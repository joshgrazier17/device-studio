import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { studioTools } from "./tools.mjs";
import * as project from "./project.mjs";

test("scene choices override stale project shots without saving media paths", async (t) => {
  const projectDir = await mkdtemp(join(tmpdir(), "studio-scenes-"));
  t.after(() => rm(projectDir, { recursive: true, force: true }));
  const configure = (v) => writeFile(join(projectDir, "device-studio.json"), JSON.stringify(v));
  const tools = studioTools({ studio: async (o) => o }, project);
  const render = tools.find(([name]) => name === "render_image")[2];
  async function request(args, fail = false) {
    const result = await render({ ...args, projectDir }, {});
    const text = result.content[0].text;
    assert.equal(!!result.isError, fail, text);
    return fail ? text : JSON.parse(text);
  }
  const original = await request({});
  assert.equal(original.scene, "studio");
  assert.equal(original.bank, "X posts");
  await configure({ scene: "desk", device: "duo", shot: "Open", keyboard: false, pen: true });
  const cover = await request({ angle: 0 });
  assert.equal(cover.shot, "Set angle");
  assert.equal(cover.angle, 0);
  assert.equal(cover.keyboard, false);
  assert.equal(cover.pen, true);
  const phone = await request({ device: "phone" });
  assert.equal(phone.scene, "desk");
  assert.equal(phone.shot, undefined);
  const legacy = await request({ scene: "studio" });
  assert.equal(legacy.device, "phone");
  assert.equal(legacy.bank, "X posts");
  assert.equal(legacy.shot, undefined);
  await configure({ bank: "Overhead", shot: "Push in", finish: "Glacier" });
  assert.equal((await request({})).scene, "desk");
  assert.equal((await request({ device: "galaxy" })).finish, undefined);
  assert.equal((await request({ bank: "Stills" })).scene, "studio");
  assert.match(await request({ device: "duo", shot: "Open", angle: 90 }, true), /Set angle/);
  await configure({ cover: "/private/image.png" });
  assert.match(await request({}, true), /Invalid device-studio/);
});
