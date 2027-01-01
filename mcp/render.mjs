import { chromium } from "playwright-core";
import { mkdir, realpath, stat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { basename, join, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

export function launchStudio() {
  return chromium.launch({
    ...(process.env.DEVICE_STUDIO_CHROME
      ? { executablePath: process.env.DEVICE_STUDIO_CHROME }
      : { channel: "chrome" }),
    args: ["--enable-unsafe-swiftshader"],
  });
}

export async function openStudioPage(page) {
  const html = new URL("../Device Studio.html", import.meta.url);
  if (!process.env.DEVICE_STUDIO_CHROME) return page.goto(html.href);
  // Serve only the bundled editor to managed Chromium in the isolated
  // offline context. The loopback URL gives WebCodecs a secure origin.
  const url = "http://localhost/Device%20Studio.html";
  await page.route(url, (route) => route.fulfill({
    path: fileURLToPath(html), contentType: "text/html; charset=utf-8",
  }));
  return page.goto(url);
}

async function mediaPath(input) {
  if (!input) return;
  if (!isAbsolute(input)) throw Error("Use an absolute local media path.");
  const path = await realpath(input);
  if (
    !/\.(png|jpe?g|webp|mp4|mov|webm)$/i.test(path) ||
    !(await stat(path)).isFile()
  )
    throw Error("Choose a local PNG, JPEG, WebP, MP4, MOV or WebM file.");
  return path;
}

function configure(o) {
  const el = (id) => document.getElementById(id);
  const buttons = (id) =>
    Array.from(el(id).querySelectorAll("button")).filter((b) => !b.closest("[hidden]"));
  const choose = (id, name) => {
    const list = buttons(id),
      label = (b) => (id === "finishes" ? b.title : b.textContent.trim());
    const button = list.find(
      (b) => label(b).toLowerCase() === name.trim().toLowerCase(),
    );
    if (!button)
      throw Error("Choose " + id + " from " + list.map(label).join(", "));
    button.click();
  };
  const set = (input, v, event = "input") => {
    if (v === undefined) return;
    input.value = v;
    input.dispatchEvent(new Event(event, { bubbles: true }));
  };
  if (o.kind === "catalog") {
    const banks = buttons("banks").map((b) => {
      b.click();
      return {
        bank: b.textContent.trim(),
        description: b.title,
        shots: buttons("shots").map((s) => s.textContent.trim()),
      };
    });
    return {
      device: o.device,
      scene: o.scene,
      scenes: buttons("scenes").map((b) => ({ id: b.value, name: b.textContent.trim() })),
      finishes: buttons("finishes").map((b) => b.title),
      banks,
    };
  }
  if (o.ratio)
    set(el("ratio"), o.ratio === "4:5" ? 5 : o.ratio.split(":")[0], "change");
  set(el("orientation"), o.orientation, "change");
  if (o.finish) choose("finishes", o.finish);
  if (o.fit) choose("fit", o.fit);
  if (o.scene === "desk")
    for (const key of ["keyboard", "pen"])
      if (o[key] !== undefined && el(key).checked !== o[key]) el(key).click();
  choose("banks", o.bank);
  if (o.shot) choose("shots", o.shot);
  else buttons("shots")[0].click();
  set(el("hinge").querySelector("input"), o.angle);
  if (o.seconds && o.scope !== "mix") {
    if (!Array.from(el("duration").options).some((a) => +a.value === o.seconds))
      el("duration").add(new Option(o.seconds + "s", o.seconds));
    set(el("duration"), o.seconds, "change");
  }
  set(el("speed"), o.speed);
  set(el("seek"), o.frame ?? 0);
  set(el("backdropHex"), o.background);
  set(el("lights").querySelector('[aria-label="Glare"]'), o.glare);
  set(el("halation").querySelector("input"), o.halation);
  set(el("dof").querySelector("input"), o.blur);
}
function openExport(o) {
  const el = (id) => document.getElementById(id);
  const set = (input, value, event = "input") => {
    if (value === undefined) return;
    input.value = value;
    input.dispatchEvent(new Event(event, { bubbles: true }));
  };
  el("exportBtn").click();
  for (const key of ["quality", "fps", "sound", "shutter", "scope", "pace"])
    set(el(key), o[key], "change");
  if (o.scope === "mix") set(el("mixLength"), o.seconds);
}

export async function studio(options, signal) {
  const input = await mediaPath(options.media);
  const cover = await mediaPath(options.cover);
  if (cover && !/\.(png|jpe?g|webp)$/i.test(cover)) throw Error("Use a still image for the Duo cover.");
  const paths = await Promise.all(
    (options.clips || []).map((clip) => mediaPath(clip.media)),
  );
  const browser = await launchStudio();
  const close = () => browser.close();
  signal.addEventListener("abort", close, { once: true });
  try {
    signal.throwIfAborted();
    const p = await browser.newPage({
      offline: true,
      viewport: { width: 1280, height: 840 },
    });
    const errors = new Promise((_, reject) => {
      p.on("dialog", async (d) => {
        reject(Error(d.message()));
        await d.dismiss().catch(() => {});
      });
      p.on("pageerror", reject);
    });
    async function run() {
      p.setDefaultTimeout(120000);
      await p.addInitScript(() => { window.deviceStudioRenderOnly = true; });
      await openStudioPage(p);
      await p.waitForSelector("#shots button");
      if (options.scene === "desk") await p.click('#scenes [value="desk"]');
      if (options.device !== "phone") await p.selectOption("#device", options.device);
      if (cover) {
        await p.setInputFiles("#coverFile", cover);
        await p.waitForSelector("#clearCover");
      }
      if (input) {
        await p.setInputFiles("#file", input);
        await p.waitForFunction(
          (name) => document.getElementById("filename").textContent === name,
          basename(input),
        );
      }
      if (input)
        await p.evaluate(() => {
          const mode = document.getElementById("clipMode");
          if (!mode.hidden) mode.click();
        });
      const catalog = await p.evaluate(configure, options);
      if (catalog) return catalog;
      if (paths.length) {
        await p
          .locator("#clipFiles")
          .evaluate((el, clips) => (el.clipSettings = clips), options.clips);
        await p.setInputFiles("#clipFiles", paths);
        await p.waitForFunction(
          (n) => document.getElementById("clipRows").children.length === n,
          paths.length,
        );
      }
      if (options.kind === "video") await p.evaluate(openExport, options);
      const still = options.kind === "image";
      // A managed software renderer may take longer, especially with
      // the six exposure samples per frame used for motion blur.
      const timeout = process.env.DEVICE_STUDIO_CHROME ? 3600000 : 900000;
      const [download] = await Promise.all([
        p.waitForEvent("download", { timeout }),
        p.click(still ? "#save" : "#render"),
      ]);
      const dir =
        process.env.DEVICE_STUDIO_OUTPUT ||
        join(homedir(), "Movies", "Device Studio");
      await mkdir(dir, { recursive: true });
      const file = join(
        dir,
        randomUUID() + "-" + basename(download.suggestedFilename()),
      );
      await download.saveAs(file);
      return { file, device: options.device, scene: options.scene, bank: options.bank };
    }
    return await Promise.race([run(), errors]);
  } finally {
    signal.removeEventListener("abort", close);
    await close();
  }
}
