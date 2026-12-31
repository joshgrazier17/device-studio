import * as T from "three";
import empty from "./oak.webp";
import keyboard from "./keyboard.webp";
import pen from "./pen.webp";
import { framing } from "./motion.mjs";

let pictures;
export function loadDesk() {
  return pictures ??= Promise.all([empty, keyboard, pen].map(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const map = new T.Texture(image);
    map.anisotropy = 4;
    if (src === empty) map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
    else map.premultiplyAlpha = true;
    map.needsUpdate = true;
    return map;
  }));
}

// Sample the three registered exposures in world space, preserving the
// light and contact shadows around the keyboard and pen. Device shadows
// are calculated separately so the moving leaf can lift off the veneer.
const fragmentShader = `
  uniform sampler2D oak, keys, pen;
  uniform vec2 field, offset, size, show, spacing;
  uniform float depth, radius, shade, turn;
  uniform bool folding, rotated;
  varying vec2 screen;

  float rounded(vec2 p,vec2 extent,float r) {
    vec2 d=abs(p)-extent+vec2(r);
    return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
  }
  float dim(vec2 p,vec2 bounds,float r,float softness) {
    return 1.-smoothstep(-softness,softness,rounded(p,bounds,r));
  }
  float base(vec2 p,vec2 h,float r,float z,vec2 key) {
    float foot=dim(p,h-.48,r,1.1);
    float ambient=dim(p-.12*key*z,h,r,4.9);
    float daylight=dim(p-.82*key*z,h-.35,r,1.4+.28*z);
    return .57*foot+.28*ambient+.42*daylight;
  }
  float shadeAt(vec2 p) {
    vec2 key=vec2(.641,-.387);
    if(!folding) return base(p,size*.5,radius,depth,key);
    if(rotated) { p=vec2(-p.y,p.x); key=vec2(-key.y,key.x); }
    vec2 halfLeaf=vec2(41.15,58.9);
    float fixedSide=base(p-vec2(41.15,0.),halfLeaf,10.,7.66,key);
    // Project the moving case onto the tabletop along the window light.
    // The penumbra widens as the distance to the table increases.
    float rise=sin(turn), c=cos(turn);
    float slope=-c+rise*key.x;
    float a=clamp((p.x-key.x*7.84)*slope/(slope*slope+.008),0.,82.3);
    float z=7.84+rise*a;
    vec2 projected=vec2(p.x-key.x*7.84-.5*82.3*slope,p.y-key.y*z);
    float lid=dim(projected,vec2(abs(slope)*41.15+2.2*rise,58.9),
      min(10.,abs(slope)*10.),1.1+z*.23);
    float edge=base(p+vec2(41.15,0.),halfLeaf,10.,7.66,key);
    float lifted=mix(edge,lid*.53, smoothstep(.0,.24,turn));
    return max(fixedSide,lifted);
  }
  vec3 veneer(vec2 uv) {
    vec3 grain=texture2D(oak,uv).rgb;
    // At the widest settings the grain repeats outside the original
    // plate. Keep the low-frequency window light from repeating with it.
    vec2 relative=uv-.5;
    vec2 inner=clamp(relative,-.35,.35);
    vec2 extra=relative-inner;
    vec2 bounded=.5+inner+extra/(1.+abs(extra)/.12);
    float level=log2(float(textureSize(oak,0).x)/12.);
    return grain+textureLod(oak,bounded,level).rgb-textureLod(oak,uv,level).rgb;
  }
  vec3 overlay(vec3 base,vec4 prop,float enabled) {
    return base*(1.-prop.a*enabled)+prop.rgb*enabled;
  }
  void main(){
    vec2 p=screen*field-offset;
    vec2 uv=.5+p/vec2(448.,384.);
    vec3 colour=veneer(uv);
    vec2 board=.5+(p+vec2(spacing.x+139.5,-84.))/vec2(336.,168.);
    vec2 nib=.5+(p-vec2(spacing.y+1.5,60.))/vec2(64.,200.);
    colour=overlay(colour,texture2D(keys,board),show.x);
    colour=overlay(colour,texture2D(pen,nib),show.y);
    float shadow=min(1.,shadeAt(p));
    gl_FragColor=vec4(colour*(1.-shadow*shade*vec3(1.,1.02,1.05)),1.);
  }`;

export function table(scene) {
  const uniforms = {};
  for (const k of ["field", "offset", "size", "show", "spacing"])
    uniforms[k] = { value: new T.Vector2() };
  for (const k of ["depth", "radius", "shade", "turn", "folding", "rotated"])
    uniforms[k] = { value: 0 };
  for (const k of ["oak", "keys", "pen"]) uniforms[k] = { value: null };
  const floor = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    depthWrite: false, depthTest: false, uniforms, fragmentShader,
    vertexShader: `varying vec2 screen;
      void main(){screen=uv-.5;gl_Position=vec4(position.xy,0.,1.);}`,
  }));
  floor.frustumCulled = false;
  floor.renderOrder = -99;
  floor.visible = false;
  scene.add(floor);
  return (desk, camera, rig, portrait, zoom, x, y, shade) => {
    floor.visible = !!desk;
    if (!desk) return;
    const u = uniforms;
    const pose = framing(desk, portrait, camera.aspect, zoom, x, y);
    const { width, height, depth, unit, span, distance } = pose;
    const field = span * (1 + depth / distance);
    camera.position.set(0, 0, distance / unit);
    camera.near = Math.max(0.025, camera.position.z - 4);
    camera.far = camera.position.z + 6;
    camera.updateProjectionMatrix();
    rig.position.set(pose.x / unit, pose.y / unit, 0);
    rig.rotation.set(0, 0, 0);
    u.oak.value = desk.maps[0];
    u.keys.value = desk.maps[1];
    u.pen.value = desk.maps[2];
    u.field.value.set(field * camera.aspect, field);
    u.offset.value.set(pose.x, pose.y);
    u.size.value.set(width, height);
    u.show.value.set(Number(desk.keyboard), Number(desk.pen));
    u.spacing.value.set(pose.keyboard, pose.pen);
    u.depth.value = depth;
    u.radius.value = pose.radius;
    u.shade.value = shade / 100;
    u.turn.value = desk.fold?.angle ?? 0;
    u.folding.value = !!desk.fold;
    u.rotated.value = !portrait;
  };
}
