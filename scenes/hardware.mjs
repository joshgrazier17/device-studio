import * as T from "three";
import { devices } from "./catalog.mjs";

// Film coordinates in millimetres. The cover and inside of the Duo use
// one Y-axis hinge. The screen UVs continue across the dip in the glass.
function outline(w, h, left, right = left) {
  const x = w / 2, y = h / 2, q = Math.PI / 2;
  const path = new T.Shape();
  path.moveTo(x - right, -y);
  if (right) {
    path.absarc(x - right, -y + right, right, -q, 0);
    path.absarc(x - right, y - right, right, 0, q);
  } else path.lineTo(x, y);
  if (left) {
    path.absarc(-x + left, y - left, left, q, 2 * q);
    path.absarc(-x + left, -y + left, left, 2 * q, 3 * q);
  } else {
    path.lineTo(-x, y);
    path.lineTo(-x, -y);
  }
  path.closePath();
  return path;
}

function place(parent, geometry, material, x, y, z) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function band(parent, material, x, y, z, w, h, left, right, depth, bevel) {
  const shape = outline(w - 2 * bevel, h - 2 * bevel,
    Math.max(0.05, left - bevel), Math.max(0.05, right - bevel));
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: depth - 2 * bevel, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 4, curveSegments: 18,
  });
  return place(parent, geometry, material, x, y, z - depth + bevel);
}

function sensor(parent, x, y, z, r, sign) {
  for (const [factor, offset, color] of [
    [1, 0.015, 0x060708], [0.64, 0.033, 0x101119],
    [0.49, 0.051, 0x060711], [0.27, 0.07, 0x1b243b],
  ]) {
    const geometry = new T.CircleGeometry(r * factor, 52);
    if (sign < 0) geometry.rotateY(Math.PI);
    place(parent, geometry, new T.MeshBasicMaterial({ color }), x, y, z + sign * offset);
  }
}

function panel(w, h, l, r, back = false) {
  const geometry = new T.ShapeGeometry(outline(w, h, l, r), 32);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, 0.5 + position.getX(i) / w, 0.5 + position.getY(i) / h);
  return back ? geometry.rotateY(Math.PI) : geometry;
}

function inside(parent, material, side) {
  const w = 157.9, h = 111.06, radius = 55 * w / 951;
  const crease = 4.65, flat = w / 2 - crease;
  const plane = panel(flat, h, side < 0 ? radius : 0, side > 0 ? radius : 0)
    .translate(side * (flat / 2 + crease), 0, 0);
  const bend = new T.PlaneGeometry(crease, h, 32, 1).translate(side * crease / 2, 0, 0);
  for (const geo of [plane, bend]) {
    const { position, normal, uv } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      uv.setXY(i, 0.5 + x / w, 0.5 + position.getY(i) / h);
      if (geo === plane) continue;
      const a = x * Math.PI / crease;
      const slope = 0.039 * Math.PI / crease * Math.sin(a);
      const length = Math.hypot(slope, 1);
      position.setZ(i, -0.039 * (1 + Math.cos(a)));
      normal.setXYZ(i, -slope / length, 0, 1 / length);
    }
    place(parent, geo, material, 0, 0, -0.18);
  }
}

function duo(body, { metal, dark, polished, joint }, screen) {
  const moving = new T.Group();
  body.add(moving);
  const { width, height, radius, depth } = devices.duo;
  const span = width / 2, outerZ = depth + 0.18 - 13.86;
  for (const side of [-1, 1]) {
    const leaf = side === -1 ? moving : body;
    function layer(mat, gap, top, thickness, bevel) {
      const large = radius - gap, small = Math.max(0.1, 0.99 - gap);
      band(leaf, mat, side * span / 2, 0, top, span - 2 * gap, height - 2 * gap,
        side < 0 ? large : small, side < 0 ? small : large, thickness, bevel);
    }
    layer(metal, 0.05, -0.42, 5.1, 0.39);
    layer(polished, 0.29, -0.34, 0.24, 0.1);
    layer(dark, 0.57, -0.28, 0.1, 0.04);
    // A narrow bridge below the two inner panels closes the bezel at the hinge.
    place(leaf, new T.BoxGeometry(1.3, height - 1.6, 0.18), dark, side * 0.65, 0, -0.395);
    inside(leaf, screen.inner, side);
  }
  for (const [y, length, radius, metal] of [
    [0, height - 1.6, 1.64, joint], [-32.1, 50.7, 1.8, polished],
    [32.1, 50.7, 1.8, polished], [0, 13.2, 1.775, polished],
  ]) place(body, new T.CylinderGeometry(radius, radius, length, 56), metal, 0, y, -2.26);
  band(body, joint, span / 2, 0, -5.15, span - 9, height - 7.6, 1, 8.4, 2.69, 0.28);
  band(body, metal, span + 0.02, 16, -1.32, 0.98, 18.2, 0.36, 0.36, 2.44, 0.2);
  band(moving, polished, -span / 2, 0, outerZ + 0.62, span - 0.6, height - 0.54, 11.93, 0.72, 0.43, 0.13);
  band(moving, dark, -span / 2, 0, outerZ + 0.23, span - 1.22, height - 1.18, 11.61, 0.4, 0.135, 0.05);
  const w = 77.35, h = 112.5, start = 2.2;
  place(moving, panel(w, h, 6 * w / 466, 58 * w / 466, true),
    screen.cover, -start - w / 2, 0, outerZ);
  sensor(moving, -start - w * (1 - 48 / 466), h / 2 - h * 47.5 / 678, outerZ, 18.5 * w / 466, -1);
  for (const x of [span - 26, span - 38])
    band(moving, metal, -x, height / 2 + 0.065, -2, 10.85, 1.08, 0.46, 0.46, 2.08, 0.22);
  return moving;
}

function galaxy(body, { metal, dark, polished }, screen) {
  const { width: w, height: h, radius: r } = devices.galaxy;
  band(body, metal, 0, 0, -0.34, w, h, r, r, 7.02, 0.54);
  band(body, polished, 0, 0, -0.21, w - 0.64, h - 0.64, r - 0.32, r - 0.32, 0.3, 0.11);
  band(body, dark, 0, 0, -0.122, w - 1.26, h - 1.26, r - 0.63, r - 0.63, 0.153, 0.052);
  for (const [y, len] of [[32, 20], [8, 13]])
    band(body, metal, w / 2, y, -2.36, 1, len, 0.35, 0.35, 2.48, 0.2);
  const radius = 32 * 66.7 / 360;
  place(body, panel(66.7, 144.6, radius, radius), screen.inner, 0, 0, 0);
  sensor(body, 0, 72.3 - 144.6 * 21 / 780, 0, 10 * 66.7 / 360, 1);
  return null;
}

export function hardware(device, body, materials, screen) {
  const mesh = new T.Group();
  mesh.scale.setScalar(1 / devices[device].unit);
  body.add(mesh);
  return device === "duo" ? duo(mesh, materials, screen) : galaxy(mesh, materials, screen);
}
