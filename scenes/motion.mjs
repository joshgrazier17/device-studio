import { devices } from "./catalog.mjs";

function smooth(a, b, v) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// Same shutter-centre track as the two opening films. A single rotation
// drives the case, glass, camera and shadow. Both holds are deliberate.
export function hinge(shot, time, degrees = 110) {
  const follow = shot === 1;
  const frame = (shot === 2 ? 1 - time : time) * (follow ? 84 : 72);
  const u = Math.max(0, Math.min(1, follow ? (frame - 6) / 57 : (frame - 4) / 50));
  const open =
    shot === 3 ? 0 :
    shot === 4 ? 1 :
    shot === 5 ? Math.max(0, Math.min(180, degrees)) / 180 :
    smooth(0, 1, u + 0.102 * u * (1 - u));
  const center = devices.duo.width / 4;
  return {
    angle: Math.PI * (1 - open),
    cover: 1 - smooth(0.09, 0.49, open),
    inner: smooth(0.375, 0.855, open),
    track: follow ? center * (1 - smooth(0.32, 0.865, u)) :
      shot >= 3 ? center * (1 - Math.max(0, -Math.cos(Math.PI * open))) : 0,
  };
}

export function framing(desk, portrait, aspect, zoom, x, y) {
  const { device, fold } = desk;
  const spec = devices[device];
  const duo = device === "duo";
  const rotate = !portrait;
  const width = rotate ? spec.height : spec.width;
  const height = rotate ? spec.width : spec.height;
  const full = duo ? 924 * 2.025 / 9.5 :
    device === "ipad" ? height / 0.76 : spec.height / 0.691;
  const neutral = Math.max(full, width / (0.84 * aspect), height / 0.82);
  const span = neutral * 100 / zoom;
  // Lay out the props once in world space. A tall canvas brings them
  // closer to the phone. A zoom or pan must never move them on the desk.
  const half = neutral * aspect / 2;
  const keyboard = Math.max(width / 2 + 10, Math.min(half - 20, Math.max(116.5, width / 2 + 18)));
  const pen = Math.max(width / 2 + 12, Math.min(half - 10, Math.max(126.5, width / 2 + 28)));
  const track = fold?.track ?? 0;
  const distance = span / (2 * Math.tan(Math.PI * desk.fov / 360));
  return {
    ...spec, width, height, span, distance, keyboard, pen,
    x: x * 0.01 * span * aspect - (rotate ? 0 : track),
    y: y * 0.01 * span + (rotate ? track : 0),
  };
}
