import assert from "node:assert/strict";
import { Group, MeshBasicMaterial } from "three";
import { devices, layoutKey, scenes, sessionKey, supportedScene } from "./scenes/catalog.mjs";
import { framing, hinge } from "./scenes/motion.mjs";
import { hardware } from "./scenes/hardware.mjs";

const { desk } = scenes;
assert.equal(sessionKey("studio", "ipad", 3), 3);
assert.equal(sessionKey("studio", "phone", 4), "phone4");
assert.notEqual(layoutKey("studio", "phone"), layoutKey("desk", "phone"));
assert.notEqual(sessionKey("studio", "ipad", 3), sessionKey("desk", "ipad", 3));
assert.equal(supportedScene("studio", "duo"), "desk");
assert.throws(() => supportedScene("desk", "unknown"));

for (const device of desk.devices) {
  const shots = desk.shots(device);
  assert.equal(shots.length, 6);
  assert.equal(new Set(shots.map(([name]) => name)).size, shots.length);
  for (const [, ...poses] of shots)
    for (const pose of poses) assert.deepEqual(pose.slice(0, 3), [0, 0, 0]);
  for (const portrait of [false, true]) {
    for (const aspect of [16 / 9, 9 / 16, 4 / 3, 4 / 5, 1]) {
      const fold = device === "duo" ? hinge(0, 0.5) : null;
      const setup = { device, fold, fov: desk.bank.fov };
      const pose = framing(setup, portrait, aspect, 100, 0, 0);
      assert(pose.width <= pose.span * aspect * 0.841);
      assert(pose.height <= pose.span * 0.821);
      assert(pose.pen >= pose.width / 2 + 12);
      assert(pose.keyboard >= pose.width / 2 + 10);
      const tight = framing({ ...setup, fov: 26 }, portrait, aspect, 420, -15, 12);
      assert.equal(pose.pen, tight.pen);
      assert.equal(pose.keyboard, tight.keyboard);
      if (fold) assert(tight.distance > devices.duo.width / 2 + 10);
    }
  }
}
for (let f = 0; f <= 240; f++) {
  const t = f / 240;
  const open = hinge(0, t);
  const close = hinge(2, 1 - t);
  assert(Math.abs(open.angle - close.angle) < 1e-10);
  assert.equal(open.track, 0);
  if (!f) continue;
  for (const i of [0, 1]) {
    const a = hinge(i, t - 1 / 240), b = hinge(i, t);
    assert(a.angle >= b.angle && a.track >= b.track);
    assert(a.cover >= b.cover && a.inner <= b.inner);
    assert(b.angle >= 0 && b.angle <= Math.PI);
  }
}
assert.equal(hinge(3, 0.5).angle, Math.PI);
assert.equal(hinge(4, 0.5).angle, 0);
assert.equal(hinge(5, 0.5, 90).angle, Math.PI / 2);
assert.equal(hinge(1, 0).track, devices.duo.width / 4);
assert.equal(hinge(1, 1).track, 0);

// Measure UV area across every triangle. Both leaves must be present
// up to the crease, with only the four rounded corners cut away.
function area(parent, material) {
  let total = 0;
  parent.traverse((mesh) => {
    if (mesh.material !== material) return;
    const { index, attributes: { uv } } = mesh.geometry;
    for (let t = 0; t < index.count; t += 3) {
      const [a, b, c] = index.array.subarray(t, t + 3);
      const x = (j) => uv.getX(j) - uv.getX(a);
      const y = (j) => uv.getY(j) - uv.getY(a);
      total += Math.abs(x(b) * y(c) - x(c) * y(b)) / 2;
    }
  });
  return total;
}
for (const device of ["duo", "galaxy"]) {
  const parent = new Group();
  const screens = { cover: new MeshBasicMaterial(), inner: new MeshBasicMaterial() };
  const metal = new MeshBasicMaterial();
  const leaf = hardware(device, parent, { dark: metal, metal, joint: metal, polished: metal }, screens);
  const full = area(parent, screens.inner);
  assert(full > 0.98 && full < 1, device + " has incomplete glass");
  if (device === "duo") {
    const left = area(leaf, screens.inner);
    assert(Math.abs(left - full / 2) < 0.0001, "Mismatched inside halves");
    assert(area(leaf, screens.cover) > 0.98);
  } else assert.equal(leaf, null);
}
console.log("Overhead framing, scene keys, hinge motion and screen coverage passed");
