import assert from "node:assert/strict";
import * as T from "three";
import { tablet, mm, glassZ, buttonZ } from "./ipad-dimensions.mjs";
import { devices } from "./scenes/catalog.mjs";
import { tabletBody, tabletFace } from "./ipad-geometry.mjs";

const body = new T.Mesh(tabletBody());
const glass = new T.Mesh(tabletFace());
glass.position.z = glassZ;
glass.updateMatrixWorld();

function near(a, b) {
  assert.ok(Math.abs(a - b) < 1e-6, a + " vs " + b);
}

function hit(target, origin, direction) {
  const ray = new T.Raycaster(
    new T.Vector3(...origin),
    new T.Vector3(...direction),
  );
  const [first] = ray.intersectObject(target);
  assert.ok(first, "Missing surface along " + direction + " from " + origin);
  return first.point;
}

for (const { geometry: g } of [body, glass]) {
  const { position, normal } = g.attributes;
  const indices = g.getIndex().array;
  assert.equal(position.count, normal.count);
  const vertex = (data, i) => new T.Vector3().fromBufferAttribute(data, i);
  for (let k = 0; k < position.count; k++) near(vertex(normal, k).length(), 1);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    const p = vertex(position, a);
    const cross = vertex(position, b).sub(p).cross(vertex(position, c).sub(p));
    const outward = vertex(normal, a)
      .add(vertex(normal, b))
      .add(vertex(normal, c));
    assert.ok(cross.dot(outward) > 0, "Missing or inverted triangle " + i / 3);
  }
}
near(tablet.display[0] / tablet.display[1], 4 / 3);
near(hit(glass, [0, 0, 2], [0, 0, -1]).z, glassZ);
near(hit(body, [0, 0, -2], [0, 0, 1]).z, tablet.back);
const z = glassZ + buttonZ * mm;
const [x, y] = tablet.half;
const { width, height, depth, unit } = devices.ipad;
near(height / unit, 2 * x);
near(width / unit, 2 * y);
near(depth / unit, glassZ - tablet.back);
const [keyX, keyY, keyZ] = tablet.volume;
near(hit(body, [keyX, 2, keyZ], [0, -1, 0]).y, keyY);
near(hit(body, [-1.0424, 2, z], [0, -1, 0]).y, keyY);
near(hit(body, [-1.105, 2, z], [0, -1, 0]).y, y);
assert.ok(hit(body, [-2, 0.86, z], [1, 0, 0]).x < -x);

for (const side of [-1, 1]) {
  const rail = (offset, level = z) =>
    hit(body, [side * 2, offset, level], [-side, 0, 0]).x * side;
  for (const row of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const center = row * (42.27 + i * 2.34) * mm;
      assert.ok(rail(center) < x - mm, "Speaker bore must be recessed");
      near(rail(center + mm * row * 1.17), x);
    }
  }
  if (side === 1) {
    const tongue = rail(0);
    assert.ok(tongue < x && rail(0, z + mm) < tongue);
  }
}
console.log("iPad enclosure, keys, display, speaker bores and port passed");
