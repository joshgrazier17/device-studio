const longEdge = 2.885;
export const display = [longEdge, (longEdge * 1206) / 2622];
const radius = (display[0] * 62) / 874;
// Smooth the tangent while preserving the diagonal inset.
const exponent = 2.4;
const extent = (1 - Math.SQRT1_2) / (1 - 2 ** (-1 / exponent));
export const cornerFor = (length) =>
  (radius + (length - display[0]) / 2) * extent;
export function cornerSample(t) {
  const x = Math.cos(t),
    y = Math.sin(t);
  const scale =
    (Math.abs(x) ** exponent + Math.abs(y) ** exponent) ** (-1 / exponent);
  const nx = x * Math.abs(x) ** (exponent - 2),
    ny = y * Math.abs(y) ** (exponent - 2);
  const length = Math.hypot(nx, ny);
  return [x * scale, y * scale, nx / length, ny / length];
}
export const cornerShader = `
float cornerLength(vec2 p){
 vec2 q=pow(max(p,vec2(0.)),vec2(${exponent}));
 return pow(q.x+q.y,1./${exponent});
}
vec2 cornerNormal(vec2 p){
 return normalize(pow(max(p,vec2(.000001)),vec2(${exponent - 1})));
}`;
