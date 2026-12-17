import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    offline: true,
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const paper = () =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const selected = () =>
    page.locator('#appearance [aria-pressed="true"]').getAttribute("value");
  const choose = (mode) =>
    page.locator('#appearance button[value="' + mode + '"]').click();
  await page.goto(new URL("./Device Studio.html", import.meta.url).href);
  await page.waitForSelector("#shots button");
  assert.equal(await selected(), "system");
  const light = await paper();
  await page.emulateMedia({ colorScheme: "dark" });
  const dark = await paper();
  assert.notEqual(dark, light);

  await choose("light");
  assert.equal(await paper(), light);
  await page.reload();
  assert.equal(await selected(), "light");
  assert.equal(await paper(), light);
  await page.emulateMedia({ colorScheme: "light" });
  async function exportPNG() {
    await page.waitForSelector("#shots button");
    const pending = page.waitForEvent("download");
    await page.click("#save");
    const file = await pending;
    return readFile(await file.path());
  }
  const original = await exportPNG();
  await choose("dark");
  assert.equal(await paper(), dark);
  assert.ok(original.equals(await exportPNG()), "Theme altered the artwork");
  await page.reload();
  assert.equal(await selected(), "dark");
  assert.equal(await paper(), dark);
  await choose("system");
  await page.reload();
  assert.equal(await selected(), "system");
  assert.equal(await paper(), light);
  assert.deepEqual(errors, []);
  console.log(
    "System appearance, saved overrides and unchanged artwork passed",
  );
} finally {
  await browser.close();
}
