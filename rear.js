import { tablet } from "./ipad-dimensions.mjs";
import { badge } from "./badge";
import * as T from "three";
import { alloy, shell, shellSegments } from "./materials";
import { barrels } from "./camera-stack";

// Apple accessory drawings, millimetres from upper left in rear view.
const specs = {
  phone: {
    unit: 0.02,
    half: [1.5, 0.719],
    back: -0.16968,
    rise: 2.78,
    glass: 2.11,
    platform: [35.975, 23.99, 61.95, 37.98, 9.6, 2.05],
    lenses: [
      [14.37, 14.37],
      [14.37, 33.61],
      [32.49, 23.99],
    ],
    diameter: 16.58,
    ports: [
      [58.03, 13.82, 6.9, 0],
      [58.03, 34.16, 6.9, 1],
      [58.03, 23.99, 1.15, 2],
    ],
  },
  pad: {
    unit: tablet.unit,
    half: tablet.half,
    back: tablet.back,
    rise: 1.69,
    glass: 0.54,
    platform: [20.04, 20.04, 26.8, 26.8, 8, 2.32],
    lenses: [[14.03, 14.03]],
    diameter: 10.83,
    ports: [
      [14.03, 26.05, 8.41, 1],
      [26.82, 11.93, 3.6, 3],
      [26.82, 20.04, 6.7, 0],
      [26.82, 27.98, 1.72, 2],
    ],
  },
};
export function rearLayout(phone) {
  const s = phone ? specs.phone : specs.pad;
  const pos = ([x, y]) => [s.unit * y - s.half[0], s.half[1] - s.unit * x];
  const z = s.back - s.rise * s.unit;
  return {
    ...s,
    pos,
    z,
    tip: z - s.glass * s.unit,
    centers: s.lenses.map(pos),
  };
}
function sensor(uniforms, kind) {
  return new T.ShaderMaterial({
    uniforms: { ...uniforms, kind: { value: kind } },
    vertexShader: `varying vec2 q;varying vec3 ray;
 void main(){q=uv*2.-1.;vec4 p=modelViewMatrix*vec4(position,1.);ray=reflect(normalize(p.xyz),normalize(normalMatrix*normal));gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec2 q;varying vec3 ray;uniform float kind,sweep;
 float lobe(float d){return exp(-d*d);}
 void main(){
 float r=length(q);float light=.5+.4*q.y-.24*q.x+.13*ray.x;
 vec3 c=vec3(.104,.102,.108)+.043*light;
 if(kind==0.){
  float rings=.016*cos(r*82.)*(1.-smoothstep(.018,.06,fwidth(r)));
  c=vec3(.82,.81,.832)+rings+.29*(light-.5)-.13*lobe((r-.47)/.09);
  c+=vec3(.13,.10,.07)*(1.-smoothstep(.31,.5,r));
  c+=.1*lobe(length(q+vec2(.12,.11))/.24);
 }else if(kind==2.){
  c=vec3(.043)+.15*light+.068*sin(q.x*50.)*cos(q.y*45.);
 }else if(kind==3.)c*=.49;
 c+=.11*light*lobe((r-.94)/.041)+.09*lobe((ray.x+.27*q.x+sweep-.37)/.14);
 gl_FragColor=vec4(c,1.);}`,
  });
}
export function cameras({ panel, mesh, metal, phone }) {
  const { unit, back, z, tip, centers, diameter, platform, pos, ports } =
    rearLayout(phone);
  const [x, y] = pos(platform);
  const [, , w, h, r, roll] = platform.map((v) => v * unit);
  const mat = alloy(metal.uniforms, phone ? 5 : 6);
  // The shoulder blends into the unibody and flattens at both ends.
  const profile = Array.from({ length: 33 }, (_, i) => {
    const t = i / 32,
      u = t * t * (3 - 2 * t);
    return [
      roll * (1 - t) * (1 - 0.72 * t),
      z + (back - z + 0.0001) * u,
      -90 +
        (Math.atan2((back - z) * 6 * t * (1 - t), roll * (1.72 - 1.44 * t)) *
          180) /
          Math.PI,
    ];
  });
  const shoulder = shell(h + 2 * roll, w + 2 * roll, r + roll, profile);
  const a = shoulder.getAttribute("position");
  const vertices = [x, y, z],
    indices = [],
    count = 4 * (shellSegments + 1);
  for (let i = 0; i < count; i++) {
    vertices.push(x + a.getX(i), y + a.getY(i), z);
    indices.push(0, 1 + ((i + 1) % count), 1 + i);
  }
  mesh(shoulder, mat, x, y, 0);
  const shadow = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 q;void main(){
 vec2 v=abs(q)-vec2(${h / 2 - r},${w / 2 - r});
 float d=length(max(v,0.))-${r};
 float a=1.-smoothstep(0.,${roll * 1.64},d);
 gl_FragColor=vec4(.025,.021,.028,.42*a*a);
 }`,
  });
  const plane = mesh(
    new T.PlaneGeometry(h + 4 * roll, w + 4 * roll),
    shadow,
    x + roll * 0.66,
    y - roll * 0.61,
    back - 0.0003,
  );
  plane.rotation.y = Math.PI;
  const cap = new T.BufferGeometry();
  cap.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  cap.setIndex(indices);
  cap.computeVertexNormals();
  mesh(cap, mat, 0, 0, 0);
  if (phone) {
    const inset = alloy(metal.uniforms, 2);
    panel(1.944, 1.277, 0.197, back - 0.003, inset, 0.004, 0.002).position.x =
      0.387;
  } else {
    for (let i = -1; i <= 1; i++) {
      const cy = 0.0527 * i;
      mesh(
        new T.TorusGeometry(0.019, 0.002, 12, 64),
        alloy(metal.uniforms, 3),
        1.288,
        cy,
        back,
      );
      disc(1.288, cy, back - 0.0004, 0.017, alloy(metal.uniforms, 1));
    }
  }
  badge(mesh, metal, phone, back);
  function disc(x, y, d, r, m) {
    const obj = mesh(new T.CircleGeometry(r, 112), m, x, y, d);
    obj.rotation.y = Math.PI;
  }
  const shade = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 q;void main(){float a=1.-smoothstep(.7,1.,length(q));gl_FragColor=vec4(.024,.018,.022,.64*a*a);}`,
  });
  const radius = (diameter * unit) / 2;
  for (const [cx, cy] of centers)
    disc(
      cx + 0.088 * radius,
      cy - 0.077 * radius,
      z - 0.00022,
      radius * 1.27,
      shade,
    );
  barrels({ mesh, metal, centers, radius, z, tip, phone });
  for (const port of ports) {
    const [cx, cy] = pos(port),
      rad = (port[2] * unit) / 2;
    mesh(
      new T.TorusGeometry(rad, Math.min(0.0018, rad * 0.065), 12, 96),
      mat,
      cx,
      cy,
      z,
    );
    disc(cx, cy, z - 0.00044, rad, sensor(metal.uniforms, port[3]));
  }
}
