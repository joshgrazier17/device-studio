// Millimetres in landscape, with the origin on the glass.
export const mm = 0.01;
export const halfWidth = 140.8;
export const halfHeight = 107.75;
export const glassZ = 0.0052;
export const depth = 5.12;
export const shoulder = 15.25;
export const buttonZ = -2.59;
export const volumeKeys = [-116.3, -104.24];
export const buttonRise = 0.41;
export const tablet = {
  unit: mm,
  half: [halfWidth * mm, halfHeight * mm],
  back: glassZ - depth * mm,
  display: [264.64 * mm, 198.48 * mm],
  radius: 7.43 * mm,
  volume: [
    volumeKeys[0] * mm,
    (halfHeight + buttonRise) * mm,
    glassZ + buttonZ * mm,
  ],
};
