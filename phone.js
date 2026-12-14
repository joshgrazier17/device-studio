import * as T from "three";

export function phoneDetails({ panel, mesh, metal, black, polymer }) {
  for (const [x, side, len] of [
    [-0.818, -1, 0.119],
    [-0.538, -1, 0.202],
    [-0.248, -1, 0.202],
    [-0.393, 1, 0.341],
    [0.85, 1, 0.3],
  ]) {
    const channel = panel(len + 0.016, 0.08, 0.04, 0, black);
    channel.rotation.x = (-side * Math.PI) / 2;
    channel.position.set(x, 0.7194 * side, -0.079);
    const button = panel(
      len,
      0.061,
      0.03,
      0,
      metal,
      x === 0.85 ? 0.001 : 0.009,
      0.004,
    );
    button.rotation.x = (-side * Math.PI) / 2;
    button.position.set(x, 0.72 * side, -0.079);
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const screw = mesh(
        new T.CircleGeometry(j ? 0.004 : 0.01, 12),
        j ? black : metal,
        1.5005 + j * 0.0004,
        0.149 * side,
        -0.082,
      );
      screw.rotation.y = Math.PI / 2;
    }
    for (const x of [-1.12, 1.11])
      mesh(
        new T.BoxGeometry(0.011, 0.001, 0.127),
        polymer,
        x,
        0.719 * side,
        -0.082,
      );
    for (let j = 0; j < (side === 1 ? 6 : 4); j++) {
      const hole = mesh(
        new T.CircleGeometry(0.013, 24),
        black,
        1.5005,
        side * (0.21 + j * 0.045),
        -0.082,
      );
      hole.rotation.y = Math.PI / 2;
    }
  }
  const port = panel(0.067, 0.19, 0.033, 0, black);
  port.rotation.y = Math.PI / 2;
  port.position.set(1.501, 0, -0.082);
  mesh(new T.BoxGeometry(0.003, 0.126, 0.009), metal, 1.502, 0, -0.082);
}
export function demoCanvas(wall, landscape = false) {
  const c = document.createElement("canvas");
  if (landscape) {
    c.width = 2622;
    c.height = 1206;
    const g = c.getContext("2d");
    g.drawImage(wall, 0, 570, 2400, 1120, 0, 0, c.width, c.height);
    g.fillStyle = "white";
    g.beginPath();
    g.roundRect(1098, 1150, 426, 15, 8);
    g.fill();
    return c;
  }
  c.width = 1206;
  c.height = 2622;

  return c;
}
export const closeups = [
  ["Island", [-24, -9, 9, 196, 5, -39], [11, -4, 1, 222, -4, -51]],
  ["Side key", [-52, 3, -6, 192, -25, -19], [-34, -6, -2, 206, -34, 21]],
  ["Base", [-14, -42, 7, 191, 9, 39], [17, -28, -5, 200, -9, 47]],
  ["Crown", [19, -27, -9, 218, -21, -42], [-8, -13, 5, 203, 11, -38]],
  ["Action", [52, -5, 6, 213, 26, -34], [37, 6, 12, 189, 31, -5]],
  ["Pull away", [-24, -4, -7, 201, -18, 29], [9, 3, 2, 137, 6, 5]],
];
