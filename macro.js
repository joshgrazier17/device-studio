export const macro = {
  name: "Pixels",
  description: "OLED macro · Choose a screen detail to magnify",
  bg: "#13151d",
  light: 5,
  shade: 8,
  lighting: 0,
  stage: 1,
  fov: 27,
  fx: {
    pixels: 94,
    diffusion: 36,
    blur: 82,
    field: 4,
    amount: 16,
    radius: 16,
    threshold: 66,
  },
  shots: [
    ["Pixel dive", [-8, 4, -3, 88, 0, 0], [26, -11, -14, 5600, 3, -5]],
    ["Pixel reveal", [-32, 8, 13, 5800, -8, 6], [8, 1, 0, 91, 0, 0]],
    ["Scan", [-31, 6, 8, 4350, -42, 4], [-24, 3, 3, 4820, 42, -5]],
    ["Rake", [47, 12, -17, 3600, 16, -14], [34, -6, -9, 4950, -18, 10]],
    ["Orbit", [-38, -7, 19, 5200, 6, 5], [34, 9, -12, 4610, -8, -6]],
    ["Drift", [12, -32, 12, 5000, -8, 35], [-3, -21, 7, 3800, 7, -35]],
  ],
};
export function interpolate(first, last, t, pixels) {
  return first.map((v, i) =>
    pixels && i === 3 ? v * Math.pow(last[i] / v, t) : v + (last[i] - v) * t,
  );
}
export function macroTarget(zoom, target) {
  const t = Math.min(1, Math.max(0, Math.log(zoom / 90) / Math.log(4)));
  const weight = t * t * (3 - 2 * t);
  return [target[0] * weight, target[1] * weight, 0.0052];
}

export const emitters = `
uniform vec2 oled;
float dotLight(vec2 d,float size,float footprint){
 float r=length(d);
 float width=.048+footprint*.36+oled.y*.105;
 return 1.-smoothstep(size-width,size+width,r)+oled.y*.38*exp(-5.*r*r);
}
vec3 displayLight(vec3 src,vec2 grid,vec2 st){
 vec2 dx=dFdx(grid),dy=dFdy(grid);
 float footprint=max(length(dx),length(dy));
 float blend=oled.x*(1.-smoothstep(.13,.43,footprint));
 if(blend<.001)return src;
 vec2 p=grid-.5;
 vec2 even=fract(vec2(p.x+p.y,p.x-p.y)*.5+.5)-.5;
 vec2 odd=fract(even)-.5;
 vec2 green=fract(p)-.5;
 vec3 mask=vec3(dotLight(even*1.414,.35,footprint),
   dotLight(green,.233,footprint),dotLight(odd*1.414,.372,footprint));
 vec2 offset=(.5-fract(grid))/vec2(2622.,1206.);
 vec2 sampleUV=st+scale*(portrait?vec2(offset.y,-offset.x):offset);
 vec3 cell=textureLod(tex,sampleUV,0.).rgb;
 if(fit && any(greaterThan(abs(sampleUV-.5),vec2(.5))))cell=vec3(.01);
 vec3 light=pow(max(cell,vec3(0.)),vec3(.96));
 return mix(src,src*.105+light*mask*vec3(1.45,1.38,1.23),blend);
}
`;
