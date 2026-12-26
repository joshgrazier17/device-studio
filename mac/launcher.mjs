// Make a personal macOS shortcut to the checkout. No copy of the editor is bundled.
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

if (process.platform !== "darwin") throw Error("This launcher is for macOS.");
const root = fileURLToPath(new URL("../", import.meta.url));
const editor = pathToFileURL(join(root, "Device Studio.html")).href;
const folder = resolve(process.argv[2] ?? join(homedir(), "Applications"));
const name = "Device Studio.app";
const destination = join(folder, name);
if (existsSync(destination)) throw Error("Already installed at " + destination);
const work = mkdtempSync(join(tmpdir(), "device-studio-app-"));
const app = join(work, name);
const icons = join(work, "Device Studio.iconset");
const run = (cmd, ...args) =>
  execFileSync("/usr/bin/" + cmd, args, { encoding: "utf8" });
const node = run("which", "node").trim();
const quote = (s) => JSON.stringify(s);

try {
  run(
    "osacompile",
    "-o",
    app,
    "-e",
    `
    set projectPath to ${quote(root)}
    set appURL to ${quote(editor)}
    try
      do shell script "cd " & quoted form of projectPath & " && " & quoted form of ${quote(node)} & " build.cjs"
    on error problem
      if (do shell script "test -s " & quoted form of (projectPath & "Device Studio.html") & " && echo yes || echo no") is "no" then
        display alert "Device Studio could not open" message problem as critical
        return
      end if
      display alert "A change could not be built" message "You can open the last working version of Device Studio." buttons {"Cancel", "Open last build"} cancel button "Cancel" default button "Open last build"
    end try
    do shell script "/usr/bin/open -na 'Google Chrome' --args " & quoted form of ("--app=" & appURL)
  `,
  );
  const plist = join(app, "Contents/Info.plist");
  run(
    "plutil",
    "-replace",
    "CFBundleIdentifier",
    "-string",
    "local.device-studio.launcher",
    plist,
  );
  run("plutil", "-replace", "CFBundleName", "-string", "Device Studio", plist);
  run("plutil", "-replace", "LSUIElement", "-bool", "YES", plist);
  // New macOS versions also include an asset catalog for the generic applet icon.
  if (existsSync(join(app, "Contents/Resources/Assets.car"))) {
    run("plutil", "-remove", "CFBundleIconName", plist);
    rmSync(join(app, "Contents/Resources/Assets.car"));
  }
  mkdirSync(icons);
  const mark = readFileSync(join(root, "frame.svg")).toString("base64");
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      offline: true,
      colorScheme: "dark",
      viewport: { width: 1024, height: 1024 },
    });
    await page.setContent(`<style>
      body{margin:0;background:transparent}
      main{position:absolute;inset:100px;display:grid;place-items:center;border-radius:23%;corner-shape:squircle;
        background:linear-gradient(155deg,#343432,#151514 82%);box-shadow:0 18px 28px #0003,inset 0 3px 6px #ffffff38}
      img{width:528px}
    </style><main><img src="data:image/svg+xml;base64,${mark}"></main>`);
    const original = join(icons, "icon_512x512@2x.png");
    await page.screenshot({ path: original, omitBackground: true });
    for (const size of [16, 32, 128, 256, 512]) {
      for (const scale of [1, 2]) {
        if (scale * size === 1024) continue;
        run(
          "sips",
          "-Z",
          String(size * scale),
          original,
          "--out",
          join(icons, `icon_${size}x${size}${scale === 2 ? "@2x" : ""}.png`),
        );
      }
    }
  } finally {
    await browser.close();
  }
  run(
    "iconutil",
    "-c",
    "icns",
    icons,
    "-o",
    join(app, "Contents/Resources/applet.icns"),
  );
  run("codesign", "--force", "--sign", "-", app);
  run("codesign", "--verify", "--strict", app);
  mkdirSync(folder, { recursive: true });
  if (existsSync(destination))
    throw Error("Already installed at " + destination);
  run("ditto", app, destination);
  console.log(destination);
} finally {
  rmSync(work, { recursive: true, force: true });
}
