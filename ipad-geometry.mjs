import * as T from "three";
import {
  mm,
  halfWidth,
  halfHeight,
  depth,
  glassZ,
  buttonZ,
  volumeKeys,
  buttonRise,
} from "./ipad-dimensions.mjs";

const { PI, sin, cos, hypot } = Math;
const shoulder = 15.25,
  front = -0.634,
  back = -depth + 0.6;
const halfSteps = 24,
  cornerSteps = 2 * halfSteps + 1;
const edges = [
  [1, 0, halfHeight, halfWidth],
  [0, -1, halfWidth, halfHeight],
  [-1, 0, halfHeight, halfWidth],
  [0, 1, halfWidth, halfHeight],
];

// Corner tangents meet the rails and the diagonal exactly.
function perimeter() {
  const arc = [];
  for (let i = 0; i <= halfSteps; i++) {
    const t = i / halfSteps,
      u = 1 - t;
    const x =
      u ** 3 * shoulder +
      3 * u * u * t * 10.2 +
      3 * u * t * t * 7.36 +
      t ** 3 * 4.46;
    const y = 3 * u * t * t * 1.56 + t ** 3 * 4.46;
    const dx =
      u * u * (shoulder - 10.2) + 2 * u * t * (10.2 - 7.36) + t * t * 2.9;
    const dy = 2 * u * t * 1.56 + t * t * 2.9;
    const len = hypot(dx, dy);
    arc.push([x, y, dy / len, dx / len]);
  }
  const quarter = [
    ...arc,
    ...arc
      .slice(0, -1)
      .reverse()
      .map(([x, y, a, b]) => [y, x, b, a]),
  ];
  return edges.flatMap(([u, v]) =>
    quarter.map(([x, y, a, b]) => [
      (u - v) * halfWidth - u * x + v * y,
      (u + v) * halfHeight - v * x - u * y,
      u * a - v * b,
      v * a + u * b,
    ]),
  );
}

const outline = perimeter();
const rad = PI / 180;
export const surface = {
  metal: 0,
  seal: 1,
  glass: 2,
  bore: 3,
  key: 4,
  liner: 5,
  contact: 6,
};

function geometry() {
  const position = [],
    normal = [],
    finish = [],
    indices = [];
  function vertex(x, y, z, nx, ny, nz, tag = surface.metal) {
    position.push(x * mm, y * mm, z * mm);
    normal.push(nx, ny, nz);
    finish.push(tag);
    return finish.length - 1;
  }
  function strip(start, count, reverse = false, skipRails = false) {
    for (let i = 0; i < count; i++) {
      if (skipRails && (i + 1) % cornerSteps === 0) continue;
      const a = start + i,
        b = start + ((i + 1) % count);
      if (reverse) indices.push(a, a + count, b, b, a + count, b + count);
      else indices.push(a, b, a + count, b, b + count, a + count);
    }
  }
  function cap(start, count, reverse = false) {
    for (let i = 1; i < count - 1; i++) {
      if (reverse) indices.push(start, start + i + 1, start + i);
      else indices.push(start, start + i, start + i + 1);
    }
  }
  function build() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
    g.setAttribute("surface", new T.Float32BufferAttribute(finish, 1));
    g.setIndex(indices);
    return g;
  }
  return {
    vertex,
    strip,
    cap,
    build,
    triangle: (a, b, c) => indices.push(a, b, c),
  };
}

function rim(g, profile, tag) {
  let last;
  for (const [inset, z, angle, skip] of profile) {
    const a = angle * rad;
    let current;
    for (const [x, y, nx, ny] of outline) {
      const i = g.vertex(
        x - inset * nx,
        y - inset * ny,
        z,
        nx * cos(a),
        ny * cos(a),
        sin(a),
        tag,
      );
      current ??= i;
    }
    if (last !== undefined) g.strip(last, outline.length, false, skip);
    last = current;
  }
  return last;
}

export function tabletFace() {
  const g = geometry();
  const start = rim(g, [[1.24, 0, 90]], surface.glass);
  g.cap(start, outline.length, true);
  return g.build();
}

function casing(g) {
  const profile = [
    [0.89, -0.07, 90],
    [0.564, -0.07, 90],
  ];
  for (let i = 1; i <= 10; i++) {
    const a = (PI * i) / 20;
    profile.push([0.564 * (1 - sin(a)), front + 0.564 * cos(a), 90 - 9 * i]);
  }
  // Straight sides get their own triangulation around the openings.
  profile.push([0, back, 0, true]);
  for (let i = 1; i <= 10; i++) {
    const a = (PI * i) / 20;
    profile.push([0.6 * (1 - cos(a)), back - 0.6 * sin(a), -9 * i]);
  }
  const last = rim(g, profile, surface.metal);
  g.cap(last, outline.length);
  rim(
    g,
    [
      [0.98, -0.085, 90],
      [0.93, -0.069, 90],
      [0.885, -0.069, 90],
      [0.864, -0.087, 0],
    ],
    surface.seal,
  );
  rim(
    g,
    [
      [1.24, 0, 90],
      [1.09, -0.006, 82],
      [1.01, -0.036, 57],
      [0.965, -0.079, 25],
      [0.955, -0.16, 0],
    ],
    surface.glass,
  );
}

function capsule(center, span, steps) {
  const points = [];
  for (const side of [1, -1]) {
    for (let i = 0; i < steps + Number(span > 0); i++) {
      const a = PI * (i / steps - 0.5);
      points.push([center + (side * span) / 2, side * cos(a), side * sin(a)]);
    }
  }
  return points;
}

function rail(g, [tx, ty, distance, extent], side) {
  const nx = -ty,
    ny = tx;
  const edge = extent - shoulder;
  const holes = [];
  function vertex(u, z, h, out = 1, along = 0, up = 0, tag = surface.metal) {
    return g.vertex(
      tx * u + nx * (distance + h),
      ty * u + ny * (distance + h),
      z,
      nx * out + tx * along,
      ny * out + ty * along,
      up,
      tag,
    );
  }
  // Profiles run from the outside of a pocket into its recess.
  function detail(u, span, profile, fill, cut = true) {
    const points = capsule(u, span, span ? 24 : 12);
    const hole = [];
    let last;
    for (const [radius, h, angle, tag] of profile) {
      const a = angle * rad;
      let start;
      for (const [cx, du, dz] of points) {
        const x = cx + radius * du,
          z = buttonZ + radius * dz;
        if (cut && last === undefined) hole.push(new T.Vector2(x, z));
        const i = vertex(x, z, h, cos(a), du * sin(a), dz * sin(a), tag);
        start ??= i;
      }
      if (last !== undefined) g.strip(last, points.length, true);
      last = start;
    }
    if (cut) holes.push(hole);
    if (fill) g.cap(last, points.length, true);
  }
  const { metal, seal, bore, key, liner, contact } = surface;
  function button(u, span) {
    detail(
      u,
      span,
      [
        [1.158, 0, 0, metal],
        [1.131, -0.019, -39, metal],
        [1.105, -0.06, -86, seal],
        [1.105, -0.27, -90, seal],
        [1.045, -0.28, 0, seal],
      ],
      true,
    );
    detail(
      u,
      span,
      [
        [1.08, -0.26, 90, seal],
        [1.08, 0.029, 90, key],
        [1.08, 0.271, 90, key],
        [1.072, 0.325, 69, key],
        [1.043, 0.374, 44, key],
        [0.99, 0.403, 19, key],
        [0.94, buttonRise, 0, key],
      ],
      true,
      false,
    );
  }
  function boreHole(u, r) {
    detail(
      u,
      0,
      [
        [r + 0.072, 0, 0, metal],
        [r + 0.038, -0.014, -36, metal],
        [r + 0.007, -0.045, -64, liner],
        [r, -0.072, -90, liner],
        [r, -0.37, -90, bore],
        [r, -1.28, -90, bore],
        [r - 0.05, -1.32, 0, bore],
      ],
      true,
    );
  }
  if (side === 0) {
    for (const x of volumeKeys) button(x, 7.78);
    detail(
      0,
      22.45,
      [
        [1.49, 0, 0, metal],
        [1.46, -0.022, -24, seal],
        [1.421, -0.01, 0, liner],
      ],
      true,
    );
  }
  if (side === 3) {
    button(86, 10.14);
    boreHole(0, 0.39);
  }
  if (side === 2) boreHole(86.95, 0.395);
  if (side === 1 || side === 3) {
    for (const direction of [-1, 1]) {
      for (let i = 0; i < 14; i++)
        boreHole(direction * (42.27 + 2.34 * i), 0.774);
    }
  }
  if (side === 1) {
    detail(
      0,
      5.19,
      [
        [1.91, 0, 0, metal],
        [1.86, -0.035, -46, metal],
        [1.775, -0.17, -86, liner],
        [1.76, -0.5, -90, liner],
        [1.73, -0.59, -90, bore],
        [1.73, -3, -90, bore],
        [1.65, -3.05, 0, bore],
      ],
      true,
    );
    detail(
      0,
      5.91,
      [
        [0.35, -3.046, 90, liner],
        [0.35, -1.05, 90, contact],
        [0.29, -0.97, 0, contact],
      ],
      true,
      false,
    );
  }
  const border = [
    [-edge, front],
    [edge, front],
    [edge, back],
    [-edge, back],
  ].map(([u, z]) => new T.Vector2(u, z));
  const triangles = T.ShapeUtils.triangulateShape(border, holes);
  const corners = [...border, ...holes.flat()].map((p) => vertex(p.x, p.y, 0));
  for (const [a, b, c] of triangles)
    g.triangle(corners[a], corners[c], corners[b]);
}

export function tabletBody() {
  const g = geometry();
  casing(g);
  edges.forEach((edge, side) => rail(g, edge, side));
  const body = g.build();
  body.translate(0, 0, glassZ);
  return body;
}
