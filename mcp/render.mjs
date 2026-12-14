import { chromium } from "playwright-core";
import { mkdir, realpath, stat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { basename, join, isAbsolute } from "node:path";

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
    Array.from(el(id).querySelectorAll("button")).filter((b) => !b.hidden);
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
      finishes: buttons("finishes").map((b) => b.title),
      banks,
    };
  }
  if (o.ratio)
    set(el("ratio"), o.ratio === "4:5" ? 5 : o.ratio.split(":")[0], "change");
  set(el("orientation"), o.orientation, "change");
  if (o.finish) choose("finishes", o.finish);
  if (o.fit) choose("fit", o.fit);
  choose("banks", o.bank);
  if (o.shot) choose("shots", o.shot);
  else buttons("shots")[0].click();
  if (o.seconds && o.scope !== "mix") {
    if (!Array.from(el("duration").options).some((a) => +a.value === o.seconds))
      el("duration").add(new Option(o.seconds + "s", o.seconds));
    set(el("duration"), o.seconds, "change");
  }
  set(el("speed"), o.speed);
  set(el("seek"), o.frame ?? 0);
  set(el("backdropHex"), o.background);
  set(el("halation").querySelector("input"), o.halation);
  set(el("dof").querySelector("input"), o.blur);
  if (o.kind === "video") {
    el("exportBtn").click();
    for (const key of ["quality", "fps", "sound", "shutter", "scope", "pace"])
      set(el(key), o[key], "change");
    if (o.scope === "mix") set(el("mixLength"), o.seconds);
  }
}

export async function studio(options, signal) {
  const input = await mediaPath(options.media);
  const paths = await Promise.all(
    (options.clips || []).map((clip) => mediaPath(clip.media)),
  );
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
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
      await p.goto(new URL("../Device Studio.html", import.meta.url).href);
      await p.waitForSelector("#shots button");
      if (options.device === "ipad") await p.selectOption("#device", "ipad");
      if (input) {
        await p.setInputFiles("#file", input);
        await p.waitForFunction(
          (name) => document.getElementById("filename").textContent === name,
          basename(input),
        );
      }
      const catalog = await p.evaluate(configure, options);
      if (catalog) return catalog;
      if (paths.length) {
        await p.setInputFiles("#clipFiles", paths);
        await p.waitForFunction(
          (n) => document.querySelectorAll("#clipRows>div").length === n,
          paths.length,
        );
        await p.evaluate((clips) => {
          clips.forEach(({ start, seconds, shot }, i) => {
            const row = () => document.getElementById("clipRows").children[i];
            function apply(el, value) {
              el.value = value;
              el.dispatchEvent(new Event("change"));
            }
            if (shot) {
              const select = row().querySelector("select");
              const option = Array.from(select.options).find(
                (o) => o.text.toLowerCase() === shot.toLowerCase(),
              );
              if (!option) throw Error("Unknown shot for clip " + (i + 1));
              apply(select, option.value);
            }
            for (const [j, v] of [start, seconds].entries()) {
              const input = row().querySelectorAll("input")[j];
              if (v > Number(input.max) + 0.00001)
                throw Error("Trim exceeds video duration for clip " + (i + 1));
              apply(input, v);
            }
          });
        }, options.clips);
      }
      const still = options.kind === "image";
      const [download] = await Promise.all([
        p.waitForEvent("download", { timeout: 900000 }),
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
      return { file, device: options.device, bank: options.bank };
    }
    return await Promise.race([run(), errors]);
  } finally {
    signal.removeEventListener("abort", close);
    await close();
  }
}
