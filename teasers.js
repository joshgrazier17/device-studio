import { rearLayout } from "./rear";
import { display } from "./corners";
import { tablet } from "./ipad-dimensions.mjs";

const base = { shade: 0, fov: 24, teaser: true };
export const glimpses = {
  ...base,
  name: "Glimpse",
  description: "Screen details · Moving spot focus · Pick your own target",
  bg: "#121316",
  light: 5,
  lighting: 0,
  sweep: 18,
  fx: { blur: 100, field: 7, mode: 1, amount: 0 },
  shots: [
    ["Skim", [-44, 14, -18, 675, -25, -12], [-30, 5, -11, 815, 23, 13]],
    ["Drift", [20, -35, 16, 910, 9, 28], [8, -23, 7, 745, -12, -27]],
    ["Sliver", [59, -9, 12, 800, 24, -8], [42, -18, 3, 1070, -21, 9]],
    ["In close", [-12, -18, -7, 560, 10, 19], [10, -6, 2, 1210, -7, -14]],
    ["Diagonal", [-34, 25, 29, 980, 22, -23], [-19, 13, 12, 825, -23, 20]],
    ["Pull back", [10, -8, -19, 1190, -16, 11], [-13, 10, -5, 590, 17, -8]],
  ],
};
export const hardware = {
  ...base,
  name: "Hardware",
  description: "Lens glass, metal and edges · Shallow depth of field",
  bg: "#050507",
  light: 13,
  lighting: 1,
  sweep: 87,
  fx: { blur: 96, field: 3, amount: 0 },
  shots: [
    ["Iris", [145, -10, -21, 935, -16, -7], [201, 13, 7, 1170, 15, 8]],
    ["Rim light", [235, 11, 21, 1290, 12, 21], [209, -6, 7, 975, -14, -21]],
    ["Crown", [-58, 8, 19, 766, -17, 9], [-24, -12, 6, 995, 14, -12]],
    ["Keyline", [55, -7, -14, 880, -5, 26], [72, 9, -5, 1075, 13, -23]],
    ["Flash", [158, 26, 9, 1260, 14, 16], [198, 11, -9, 980, -21, -13]],
    ["Shoulder", [248, -9, 13, 810, -17, -16], [216, 8, -8, 1080, 18, 11]],
  ],
};
export const teasers = [glimpses, hardware];

export function teaserTarget(bank, i, phone, portrait, target, demo) {
  if (bank === glimpses) {
    if (target) return [...target, 0.0052];
    // Screen-relative fallback points for imported footage and the demo.
    const [u, v] =
      demo && phone && portrait
        ? [
            [0.27, 0.22],
            [0.73, 0.19],
            [0.62, 0.45],
            [0.39, 0.45],
            [0.61, 0.56],
            [0.39, 0.92],
          ][i]
        : [
            [0.5, 0.5],
            [0.5, 0.35],
            [0.7, 0.48],
            [0.42, 0.57],
            [0.32, 0.32],
            [0.51, 0.73],
          ][i];
    const [w, h] = phone ? display : tablet.display;
    return portrait
      ? [(v - 0.5) * w, (u - 0.5) * h, 0.0052]
      : [(u - 0.5) * w, (0.5 - v) * h, 0.0052];
  }
  const { centers, tip, ports, pos, z, diameter, unit } = rearLayout(phone);
  const [x, y] = centers[phone && i === 0 ? 2 : 0];
  const r = (diameter * unit) / 2;
  return [
    [x, y, tip],
    [x - r * 0.61, y + r * 0.59, tip],
    phone ? [-1.36, 0.57, 0.0052] : [-1.29, 0.94, 0.0052],
    phone ? [-0.538, -0.725, -0.079] : tablet.volume,
    [...pos(ports.find((p) => p[3] === 0)), z],
    [x + r * 0.65, y - r * 0.5, tip],
  ][i];
}

export function teaserShots(bank, phone) {
  if (phone || bank !== hardware) return bank.shots;
  return hardware.shots.map(([name, from, to], i) => {
    if (i === 3)
      return [name, [8, 54, -13, 1880, -28, 6], [-6, 65, 4, 2250, 22, -9]];
    const scale = [2.1, 1.95, 1.42, 1, 1.85, 1.96][i];
    return [
      name,
      ...[from, to].map(([yaw, pitch, roll, zoom, x, y]) => [
        yaw,
        pitch,
        roll,
        Math.round(zoom * scale),
        x,
        y,
      ]),
    ];
  });
}
