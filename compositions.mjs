import { tablet } from "./ipad-dimensions.mjs";

const setup = {
  light: 4,
  shade: 11,
  lighting: 0,
  fov: 22,
  fx: {},
  sweep: 0,
};
function pose(name, zoom, x = 0, y = 0, yaw = 0, roll = 0) {
  const base = [yaw, 0, roll, zoom, x, y];
  return [name, base, [...base]];
}
export const social = {
  ...setup,
  name: "X posts",
  bg: "#f5f5f3",
  description: "Subtle looping motion for screen recordings and stills",
  shots: [
    pose("Straight on", 106),
    pose("Slow pulse", 113),
    pose("Soft tilt", 102),
    pose("Top crop", 138, 0, 41),
    pose("Close-up", 187, -38),
    pose("Offset", 127, 13, -6, -7, -4),
  ],
};
export const stills = {
  ...setup,
  name: "Stills",
  bg: "#ffffff",
  description: "Fixed camera · Screen recordings play normally",
  shots: [
    pose("Full frame", 109),
    pose("Top crop", 138, 0, 41),
    pose("Bottom crop", 138, 0, -41),
    pose("Left edge", 215, -38),
    pose("Upper left", 285, -37, 37),
    pose("Upper right", 285, 37, 37),
  ],
};
export function compositionAnchor(bank, i, portrait, phone) {
  const top = bank === social ? i === 3 : [1, 4, 5].includes(i);
  const bottom = bank === stills && i === 2;
  const edge = bank === stills ? i === 3 : i === 4;
  if (!top && !bottom && !edge) return null;
  const [halfLong, halfShort] = phone ? [1.5, 0.719] : tablet.half;
  const side = edge || i === 4 ? -1 : i === 5 ? 1 : 0;
  const vertical = edge ? 0 : top ? 1 : -1;
  return portrait
    ? [-vertical * halfLong, side * halfShort, 0]
    : [side * halfLong, vertical * halfShort, 0];
}
export function lightingPhase(bank, shot, t) {
  if (bank === stills) return 0.5;
  if (bank !== social) return t;
  return (
    0.5 + 0.5 * Math.sin(2 * Math.PI * t) * Math.min(1, (shot[4] ?? 100) / 100)
  );
}
export function compositionFrame(bank, shot, i, t) {
  const frame = shot[1].slice();
  if (bank === stills) return frame;
  const strength = (shot[4] ?? 100) / 100;
  const angle = t * 2 * Math.PI;
  const a = Math.sin(angle) * strength,
    b = Math.cos(angle) * strength;
  frame[4] += 0.23 * a;
  frame[5] += 0.55 * b;
  if (i === 1) frame[3] += 1.55 * a;
  if (i === 2) {
    frame[0] += 1.65 * a;
    frame[1] += 0.85 * b;
  }
  if (i === 5) frame[2] += 0.5 * a;
  return frame;
}
