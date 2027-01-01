import { halfWidth, halfHeight, depth, shoulder, mm } from "../ipad-dimensions.mjs";

// Layout and shot settings live under stable scene IDs. Studio retains
// its original bank indices and storage keys for existing installations.
export const devices = {
  phone: { title: "iPhone 18 Pro", width: 71.9, height: 150, depth: 8.75, radius: 13.2, unit: 50 },
  ipad: {
    title: "13″ iPad Pro",
    width: 2 * halfHeight,
    height: 2 * halfWidth,
    depth,
    radius: shoulder,
    unit: 1 / mm,
  },
  duo: { title: "Duo", width: 164.6, height: 117.8, depth: 7.66, radius: 12.2, unit: 50 },
  galaxy: { title: "Galaxy", width: 71.7, height: 149.6, depth: 8.66, radius: 8, unit: 50 },
};
const shot = (name, start, end = start) => [name, ...[start, end].map(
  ([zoom, x = 0, y = 0]) => [0, 0, 0, zoom, x, y],
)];
const overhead = [
  shot("Full desk", [100], [103]),
  shot("Still", [100]),
  shot("Push in", [96], [136]),
  shot("Pull back", [158], [100]),
  shot("Top edge", [177, 0, -30], [204, 0, -43]),
  shot("Screen", [135, 0, -10], [135, 0, 10]),
];
const hinged = [
  shot("Open", [100]),
  shot("Follow fold", [115]),
  shot("Close", [100]),
  shot("Cover", [113]),
  shot("Unfolded", [100]),
  shot("Set angle", [103]),
];
export const tabletop = {
  name: "Overhead",
  description: "Level camera · Daylight · Oak veneer",
  bg: "#c5aa87",
  light: 11,
  shade: 37,
  lighting: 0,
  fov: 13,
  fx: { amount: 0, blur: 0 },
  shots: overhead,
};
export const scenes = {
  studio: {
    title: "Studio",
    devices: ["phone", "ipad"],
  },
  desk: {
    title: "Dawn Desk",
    devices: ["phone", "duo", "galaxy", "ipad"],
    bank: tabletop,
    shots: (device) => device === "duo" ? hinged : overhead,
    defaults: { keyboard: true, pen: true, angle: 110 },
    layout: (device) => ({ ratio: "16", orientation: Number(device !== "ipad") }),
  },
};
export function layoutKey(scene, device) {
  return scene === "studio" ? device : scene + ":" + device;
}
export function sessionKey(scene, device, bank) {
  if (scene === "studio") return device === "ipad" ? bank : "phone" + bank;
  return layoutKey(scene, device) + ":" + bank;
}
export function supportedScene(scene, device) {
  if (scenes[scene]?.devices.includes(device)) return scene;
  const entry = Object.entries(scenes).find(([, item]) => item.devices.includes(device));
  if (!entry) throw Error("Unknown device " + device);
  return entry[0];
}
