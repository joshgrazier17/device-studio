import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";
import {
  mkdtemp,
  readFile,
  mkdir,
  writeFile,
  copyFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const root = await mkdtemp(join(tmpdir(), "studio-test-"));
const c = new Client({ name: "check", version: "1.0.0" });
await c.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("server.mjs", import.meta.url))],
    cwd: root,
    env: {
      DEVICE_STUDIO_OUTPUT: root,
      ...(process.env.DEVICE_STUDIO_CHROME && {
        DEVICE_STUDIO_CHROME: process.env.DEVICE_STUDIO_CHROME,
      }),
    },
  }),
);
try {
  console.log((await c.listTools()).tools.map((t) => t.name));
  async function call(name, args, error = false) {
    const r = await c.callTool({ name, arguments: args }, undefined, {
      timeout: process.env.DEVICE_STUDIO_CHROME ? 900000 : 180000,
    });
    const text = r.content[0].text;
    assert.equal(!!r.isError, error, text);
    return error ? text : JSON.parse(text);
  }
  assert.match(
    await call("render_image", { media: "https://example.org" }, true),
    /absolute/,
  );
  for (const device of ["phone", "ipad"]) {
    const { banks } = await call("list_presets", { device });
    console.log(
      device,
      banks.map((b) => b.bank),
    );
    assert.equal(
      banks.some((b) => b.bank === "Pixels"),
      device === "phone",
    );
    assert(banks.every((b) => b.shots.length === 6));
  }
  const desk = await call("list_presets", { device: "duo" });
  assert.equal(desk.scene, "desk");
  assert.deepEqual(desk.scenes.map((item) => item.id), ["studio", "desk"]);
  assert.deepEqual(desk.banks.map((b) => b.bank), ["Overhead"]);
  assert.deepEqual(desk.banks[0].shots, [
    "Open", "Follow fold", "Close", "Cover", "Unfolded", "Set angle",
  ]);
  assert.match(await call("render_image", { device: "ipad", angle: 60 }, true), /hinge/);
  assert.match(await call("render_image", { device: "duo", scene: "studio" }, true), /desk/);
  assert.match(await call("render_image", { device: "phone", cover: "a.png" }, true), /cover/);
  const media = fileURLToPath(new URL("../home-clean.png", import.meta.url));
  const first = join(root, "A"),
    second = join(root, "B");
  await mkdir(join(first, "screens"), { recursive: true });
  await mkdir(second);
  const screen = join(first, "screens", "home.png");
  await copyFile(media, screen);
  await writeFile(
    join(first, "device-studio.json"),
    JSON.stringify({
      bank: "Stills",
      shot: "Full frame",
      background: "#336699",
      ratio: "1:1",
      finish: "Silver",
      blur: 0,
      halation: 0,
    }),
  );
  await writeFile(
    join(second, "device-studio.json"),
    JSON.stringify({
      device: "ipad",
      bank: "Hardware",
      shot: "unused for a mix",
      glare: 0,
    }),
  );
  const image = await call("render_image", { media: screen });
  assert.equal(image.bank, "Stills");
  assert.equal(image.device, "phone");
  assert.equal(image.projectConfig, join(first, "device-studio.json"));
  assert.equal((await readFile(image.file)).toString("ascii", 1, 4), "PNG");
  const tablet = { projectDir: second, bank: "Stills", shot: "Full frame" };
  const clear = await call("render_image", tablet);
  const reflected = await call("render_image", { ...tablet, glare: 55 });
  assert.equal(clear.device, "ipad");
  assert.ok(
    !(await readFile(clear.file)).equals(await readFile(reflected.file)),
  );
  assert.match(
    await call("render_image", { ...tablet, glare: 56 }, true),
    /55/,
  );
  const overhead = await call("render_image", {
    projectDir: second,
    scene: "desk",
    shot: "Still",
    finish: "Space Black",
  });
  assert.equal(overhead.device, "ipad");
  assert.equal(overhead.bank, "Overhead");
  assert.equal(overhead.scene, "desk");
  assert.equal((await readFile(overhead.file)).toString("ascii", 1, 4), "PNG");
  const open = await call("render_video", {
    device: "duo",
    projectDir: first,
    media: screen,
    cover: screen,
    keyboard: false,
    pen: true,
    seconds: 1,
    quality: "720",
    fps: "30",
    ratio: "16:9",
    shutter: "0",
  });
  assert.equal(open.scene, "desk");
  assert.equal(open.bank, "Overhead");
  assert.match(open.file, /Duo-Dawn-Desk-Overhead-Open/);
  assert.equal((await readFile(open.file)).toString("ascii", 4, 8), "ftyp");
  const video = await call("render_video", {
    projectDir: second,
    scope: "mix",
    seconds: 2,
    quality: "720",
    fps: "24",
  });
  assert.equal(video.device, "ipad");
  assert.equal(video.bank, "Hardware");
  assert.equal((await readFile(video.file)).toString("ascii", 4, 8), "ftyp");
  const frame = await call("render_image", {
    media: video.file,
    projectDir: second,
    device: "phone",
    bank: "Stills",
    shot: "Top crop",
    frame: 0.25,
  });
  assert.equal(frame.device, "phone");
  assert.equal(frame.bank, "Stills");
  assert.equal((await readFile(frame.file)).toString("ascii", 1, 4), "PNG");
  const loop = await call("render_video", {
    media: video.file,
    bank: "X posts",
    shot: "Straight on",
    seconds: 1,
    quality: "720",
    ratio: "4:5",
    speed: 1,
  });
  console.log(loop);
  assert.equal((await readFile(loop.file)).toString("ascii", 4, 8), "ftyp");
  const timeline = await call("render_video", {
    device: "ipad",
    quality: "720",
    bank: "Classic",
    clips: [
      { media: video.file, start: 0.4, seconds: 0.5, shot: "Orbit" },
      { media: loop.file, seconds: 0.75, shot: "Slide" },
    ],
  });
  assert.match(timeline.file, /Timeline/);
  assert.equal((await readFile(timeline.file)).toString("ascii", 4, 8), "ftyp");
} finally {
  await c.close();
}
