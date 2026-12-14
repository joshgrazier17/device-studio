import { rearLayout } from "./rear";
export const launch = {
  name: "Launch",
  description: "Camera glass to full screen · Six continuous moves",
  bg: "#191a20",
  light: 14,
  shade: 10,
  lighting: 0,
  stage: 1,
  fx: { amount: 20, radius: 29, threshold: 78, blur: 24, field: 12 },
  shots: [
    ["Optics", [143, -14, -19, 355, 4, 0], [196, 9, 9, 269, -5, 4]],
    ["Unibody", [218, 21, -12, 181, 0, 5], [158, 6, 7, 133, 1, -1]],
    ["Turn", [138, -6, 6, 112, 0, 0], [21, 3, -4, 102, 0, 0]],
    ["Glass", [-48, -13, 14, 173, 3, -29], [-14, -3, 4, 201, 0, -42]],
    ["Glide", [33, 5, -6, 163, -19, -8], [9, -6, -2, 141, -7, 6]],
    ["Hero", [-19, 6, 4, 105, -4, 1], [7, -3, -2, 88, 2, 1]],
  ],
};
export function targetFor(i, phone) {
  if (i === 0) {
    const { centers, tip } = rearLayout(phone);
    return [...centers[phone ? 2 : 0], tip];
  }
  if (i === 1) return phone ? [-0.64, 0.06, -0.19] : [-0.64, 0.42, -0.07];
  return null;
}
