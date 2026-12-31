import assert from "node:assert/strict";
import { launchStudio, openStudioPage } from "./mcp/render.mjs";

const browser = await launchStudio();
try {
  const page = await browser.newPage({
    offline: true, reducedMotion: "reduce", viewport: { width: 1260, height: 812 },
  });
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 600));
  });
  page.on("dialog", (d) => { errors.push(d.message()); d.dismiss(); });
  const scene = () => page.locator('#scenes [aria-pressed="true"]').getAttribute("value");
  const current = () => page.locator("#shotTitle").textContent();
  const choose = (name) => page.click('#scenes [value="' + name + '"]');
  const set = (id, value) => page.locator(id).evaluate((el, v) => {
    el.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  const picture = () => page.evaluate(() => {
    const temp = document.createElement("canvas");
    temp.width = 240;
    temp.height = 135;
    const ctx = temp.getContext("2d");
    ctx.drawImage(document.getElementById("view"), 0, 0, 240, 135);
    return temp.toDataURL();
  });
  const visible = (id) => page.locator(id).isVisible();
  const ready = () => page.waitForSelector("#shots button img");
  await openStudioPage(page);
  await ready();
  assert.equal(await scene(), "studio");
  const original = await current();
  const ratio = await page.inputValue("#ratio");
  await set("#seek", 0);
  const firstImage = await picture();
  await page.click("#remember");
  const oldSetup = await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("frame.ipad.v1"));
    for (const field of ["sceneId", "lastDevice", "deskSetup"]) delete data[field];
    return JSON.stringify(data);
  });
  await choose("desk");
  assert.equal(await scene(), "desk");
  assert.equal(await current(), "Full desk");
  await page.click("#tabs button:nth-child(2)");
  assert.equal(await visible("#lightingPanel"), true);
  assert.equal(await visible("#backdropControls"), false);
  await page.click("#tabs button:first-child");
  assert.equal(await page.locator("#params input:visible").count(), 3);
  await page.selectOption("#device", "duo");
  assert.equal(await current(), "Open");
  const folded = await picture();
  await set("#seek", 1);
  const open = await picture();
  assert.notEqual(folded, open);
  await page.uncheck("#keyboard");
  const noKeys = await picture();
  assert.notEqual(open, noKeys);
  await page.uncheck("#pen");
  assert.notEqual(noKeys, await picture());
  await page.check("#pen");
  assert.equal(noKeys, await picture());

  // A cover override should never affect the opened display.
  await page.setInputFiles("#coverFile", "scenes/desk.webp");
  await page.waitForSelector("#clearCover");
  assert.equal(noKeys, await picture());
  await set("#seek", 0);
  const outside = await picture();
  await page.click("#clearCover");
  assert.notEqual(outside, await picture());
  await page.setInputFiles("#coverFile", "scenes/desk.webp");
  await page.waitForSelector("#clearCover");
  await page.selectOption("#device", "galaxy");
  assert.equal(await visible("#coverControl"), false);
  assert.equal(await current(), "Full desk");
  await page.selectOption("#device", "duo");
  assert.equal(outside, await picture());
  await page.locator("#shots button", { hasText: "Set angle" }).click();
  await set("#seek", 0);
  await set("#hinge input", 0);
  const closed = await picture();
  await set("#hinge input", 72);
  assert.notEqual(closed, await picture());
  await page.selectOption("#ratio", "5");
  await page.click('#finishes [title="Graphite"]');
  await choose("studio");
  assert.equal(await page.inputValue("#device"), "phone");
  assert.equal(await current(), original);
  assert.equal(await page.inputValue("#ratio"), ratio);
  await set("#seek", 0);
  assert.equal(await picture(), firstImage, "Scene changed the original Studio render");
  await page.click("#tabs button:nth-child(2)");
  assert.equal(await visible("#backdropControls"), true);
  await page.click("#tabs button:first-child");
  await choose("desk");
  assert.equal(await page.inputValue("#device"), "duo");
  assert.equal(await current(), "Set angle");
  await page.click("#remember");
  const saved = await page.evaluate(() => localStorage.getItem("frame.ipad.v1"));
  assert(!saved.includes("desk.webp") && !saved.includes("data:"));
  await page.reload();
  await ready();
  assert.equal(await scene(), "desk");
  assert.equal(await current(), "Set angle");
  assert.equal(await page.inputValue("#ratio"), "5");
  assert.equal(await page.inputValue("#hinge input"), "72");
  assert.equal(await page.textContent("#finishName"), "Graphite");
  assert.equal(await page.isChecked("#keyboard"), false);
  assert.equal(await page.isChecked("#pen"), true);
  assert.equal(await visible("#clearCover"), false);
  for (const width of [390, 820, 1120]) {
    await page.setViewportSize({ width, height: 840 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    assert(await visible("#scenes"));
  }
  // Setups from before the scene picker must reopen in the original bank.
  await page.evaluate((v) => localStorage.setItem("frame.ipad.v1", v), oldSetup);
  await page.reload();
  await ready();
  assert.equal(await scene(), "studio");
  assert.equal(await current(), original);
  assert.equal(await page.inputValue("#ratio"), ratio);
  assert.deepEqual(errors, []);
  console.log("Offline editor, device switches, independent screens, props and saved setups passed");
} finally {
  await browser.close();
}
