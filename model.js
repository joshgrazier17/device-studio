import { display, cornerSample, cornerFor, cornerShader } from "./corners";
import { emitters } from "./macro";
import { alloy, room, shell, cover } from "./materials";
import { cameras } from "./rear";
import { cyclorama } from "./studio-light";
import { phoneDetails } from "./phone";
import { table } from "./scenes/table";
import { optics } from "./optics";
import * as T from "three";
export function wallpaper() {
  const c = document.createElement("canvas");
  c.width = 2400;
  c.height = 1800;
  const g = c.getContext("2d");
  g.scale(2, 2);
  function fold(path, x, y, u, v, colors) {
    const grad = g.createLinearGradient(x, y, u, v);
    colors
      .split(" ")
      .forEach((s, i, a) => grad.addColorStop(i / (a.length - 1), "#" + s));
    g.fillStyle = grad;
    g.fill(new Path2D(path));
  }
  fold("M0 0H1200V900H0Z", 0, 0, 530, 820, "67baff 357aff 2043de 070c50");
  fold(
    "M60 0 C460 620 710 80 1240 630 V-5H60",
    280,
    330,
    490,
    -60,
    "e8ffff 98daff 377fff 264de5 10126f",
  );
  fold(
    "M500 -10 C790 370 1060 125 1230 410 V-10Z",
    840,
    290,
    932,
    -15,
    "ffffff a9e6ff 498aff 294ef9",
  );
  fold(
    "M-10 110 C340 690 995 20 1210 740V920H-10Z",
    600,
    330,
    570,
    850,
    "b7e6ff 367dff 193dd6 060b5e 020330",
  );
  fold(
    "M-10 320 C340 1050 1010 80 1260 620 V920H-10Z",
    680,
    490,
    780,
    860,
    "080949 1735c5 387aff 93eaff e7ffff",
  );
  fold(
    "M80 910 C480 870 760 310 1220 480V920Z",
    824,
    460,
    970,
    876,
    "edfaff 66baff 164bfd 0b189c 060335",
  );
  fold(
    "M560 920 C830 770 925 440 1210 500V920Z",
    930,
    565,
    1180,
    830,
    "93eaff 447dff 1837e2 090d60",
  );
  const shade = g.createLinearGradient(0, 0, 0, 455);
  shade.addColorStop(0, "#000d5d85");
  shade.addColorStop(1, "#000d5d00");
  g.fillStyle = shade;
  g.fillRect(0, 0, 1200, 455);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.font = "500 25px -apple-system,Arial";
  g.fillText("Wednesday, April 1", 600, 126);
  g.font = "600 156px -apple-system,Arial";
  g.fillText("9:41", 600, 266);
  g.beginPath();
  g.roundRect(480, 877, 240, 6, 3);
  g.fill();
  return c;
}
export function studio(canvas, phone = false, sharedRenderer) {
  const renderer =
    sharedRenderer ??
    new T.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
    });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(27, 1, phone ? 0.28 : 0.1, 100),
    rig = new T.Group(),
    body = new T.Group();
  scene.add(rig);
  rig.add(body);
  const lighting = { value: 0 },
    sweep = { value: 0 },
    backdrop = cyclorama(scene),
    place = table(scene);
  const metal = phone
    ? alloy({ lighting, sweep, finish: { value: new T.Color() } })
    : new T.ShaderMaterial({
        uniforms: { lighting, sweep, finish: { value: new T.Color() } },
        vertexShader: `varying vec3 n;varying vec3 p;void main(){n=normalMatrix*normal;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform float lighting,sweep;uniform vec3 finish;varying vec3 n;varying vec3 p;void main(){
 vec3 d=normalize(n);
 float s=dot(d,vec3(.57,.84,.42))+.19*p.y+.09*p.x+sweep;
 float a=dot(d,vec3(-.63,.55,.54))+.18*p.x-.13*p.y-.75*sweep;
 float soft=exp(-pow(abs(s-.36)*3.1,2.));
 float strip=exp(-pow(abs(s-.63)*9.,2.))+.78*exp(-pow(abs(a+.48)*10.,2.));
 float grain=fract(sin(dot(floor(p.xy*2100.+p.z*1727.),vec2(12.9898,78.233)))*43758.5453)-.5;
 vec3 source=lighting==3.?vec3(.43,.73,1.):lighting==2.?vec3(1.,.78,.52):lighting==1.?vec3(1.,.93,.88):vec3(.96,.98,1.);
 float base=lighting==1.?.48:.68;
 vec3 c=finish*(base+.21*soft+.12*sin(s*6.)+.04*grain)*mix(vec3(1.),source,.46);
 vec3 bounce=mix(vec3(1.),finish,.68);
 c+=source*bounce*(.11*soft+strip*(lighting==1.?.53:.33)+.19*pow(1.-abs(d.z),12.)*soft);
 c+=source*.17*pow(strip*.75,4.);
 float rim=pow(1.-abs(d.z),4.);
 c+=source*(.052+.26*rim)*exp(-pow(abs(a-.37)*5.,2.));
 c=min(c,vec3(.78))+.22*(1.-exp(-max(c-.78,vec3(0.))*4.54));gl_FragColor=vec4(c,1.);}`,
      });
  const black = new T.MeshBasicMaterial({ color: 0x08090b });
  function mesh(geo, mat, x, y, z, parent = body) {
    const m = new T.Mesh(geo, mat);
    parent.add(m);
    m.position.set(x, y, z);
    return m;
  }
  function panel(w, h, r, z, m, depth = 0, bevel = 0) {
    const path = new T.Shape();
    path.moveTo(-w / 2 + r, -h / 2);
    for (let i = 0; i < 4; i++)
      path.absarc(
        (i === 0 || i === 1 ? 1 : -1) * (w / 2 - r),
        (i === 0 || i === 3 ? -1 : 1) * (h / 2 - r),
        r,
        ((i - 1) * Math.PI) / 2,
        (i * Math.PI) / 2,
        false,
      );
    const geo = depth
      ? new T.ExtrudeGeometry(path, {
          depth,
          bevelSize: bevel,
          bevelThickness: bevel,
          bevelSegments: phone ? 12 : 5,
          curveSegments: phone ? 60 : 18,
        })
      : new T.ShapeGeometry(path, phone ? 64 : 24);
    return mesh(geo, m, 0, 0, z);
  }
  function phonePanel(w, h, z, material) {
    const path = new T.Shape();
    const r = cornerFor(w);
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i <= 64; i++) {
        const [x, y] = cornerSample(((k + i / 64) * Math.PI) / 2);
        const px = (k === 0 || k === 3 ? 1 : -1) * (w / 2 - r) + r * x;
        const py = (k < 2 ? 1 : -1) * (h / 2 - r) + r * y;
        if (!k && !i) path.moveTo(px, py);
        else path.lineTo(px, py);
      }
    }
    return mesh(new T.ShapeGeometry(path), material, 0, 0, z);
  }
  if (phone) {
    const rail = shell(3, 1.438, cornerFor(3), [
      [0.033, -0.1697, -90],
      [0.024, -0.169, -78],
      [0.015, -0.166, -60],
      [0.008, -0.161, -43],
      [0.003, -0.154, -28],
      [0.0007, -0.147, -10],
      [0, -0.138, 0],
      [0, -0.026, 0],
      [0.0004, -0.019, 8],
      [0.0014, -0.013, 16],
      [0.0032, -0.008, 28],
      [0.006, -0.004, 41],
      [0.009, -0.001, 53],
      [0.012, 0.0006, 70],
      [0.016, 0.0012, 90],
      [0.023, 0.0012, 90],
    ]);
    mesh(rail, metal, 0, 0, 0);
    phonePanel(2.935, 1.373, -0.16968, metal).rotation.x = Math.PI;
    mesh(
      shell(3, 1.438, cornerFor(3), [
        [0.0115, 0, 48],
        [0.013, 0.002, 59],
        [0.015, 0.003, 71],
        [0.018, 0.0035, 89],
        [0.02, 0.0035, 90],
      ]),
      alloy(metal.uniforms, 1),
      0,
      0,
      0,
    );
    mesh(
      shell(3, 1.438, cornerFor(3), [
        [0.013, 0.001, 30],
        [0.014, 0.004, 60],
        [0.016, 0.005, 76],
        [0.019, 0.00515, 90],
      ]),
      alloy(metal.uniforms, 4),
      0,
      0,
      0,
    );
  } else {
    panel(2.804, 2.143, 0.137, -0.04, metal, 0.034, 0.006);
    panel(2.798, 2.137, 0.135, 0.0001, black, 0.003, 0.002);
  }
  const [w, h] = phone ? display : [2.636, 1.977];
  const radius = phone ? cornerFor(w) : 0.06;
  const gloss = { value: 0.1 };
  const screen = new T.ShaderMaterial({
    uniforms: {
      tex: { value: null },
      oled: { value: new T.Vector2() },
      scale: { value: new T.Vector2() },
      fit: { value: false },
      portrait: { value: false },
      gloss,
      sweep,
      lighting,
    },
    vertexShader: `varying vec3 bx,by;varying vec2 uv0;varying vec3 pos;varying vec3 norm;void main(){
 bx=normalMatrix[0];by=normalMatrix[1];uv0=position.xy/vec2(${w},${h});vec4 v=modelViewMatrix*vec4(position,1.);pos=v.xyz;norm=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `${phone ? room : ""} varying vec3 bx,by; uniform sampler2D tex;uniform vec2 scale;uniform bool portrait,fit;uniform float gloss;${phone ? "" : "uniform float lighting,sweep;"}varying vec2 uv0;varying vec3 pos,norm;
 ${phone ? emitters + cornerShader : ""}
 void main(){vec2 p=abs(uv0)*vec2(${w},${h})-vec2(${w / 2},${h / 2})+${radius};
 float edge=${phone ? "cornerLength(p)" : "length(max(p,0.))"}-${radius};
 vec2 st=(portrait?vec2(uv0.y,-uv0.x):uv0)*scale+.5;
 vec3 col=texture2D(tex,st).rgb;
 if(fit && any(greaterThan(abs(st-.5),vec2(.5))))col=vec3(.01);
 ${phone ? "col=displayLight(col,(uv0+.5)*vec2(2622.,1206.),st);" : ""}
 col=mix(col,vec3(.021,.023,.032),smoothstep(-fwidth(edge)-.0001,.0001,edge));
 ${
   phone
     ? cover
     : `vec3 ray=reflect(normalize(pos),normalize(norm));float a=ray.x-.53*ray.y+sweep;
 float shine=.06+.62*smoothstep(.35,.95,-a)+.32*exp(-pow(abs(a-.62)*9.,2.))+.28*smoothstep(.63,.65,-a);
 vec3 tint=vec3(.92,.96,1.);
 if(lighting==1.){shine=.04+.87*exp(-pow(abs(a+.68)*8.,2.))+.45*exp(-pow(abs(a-.9)*14.,2.));tint=vec3(1.,.94,.88);}
 if(lighting==2.){shine=.08+.9*smoothstep(.25,.92,ray.y-.52*ray.x);tint=vec3(1.,.78,.51);}
 if(lighting==3.){shine=.06+.8*pow(1.-abs(dot(normalize(pos),normalize(norm))),2.)+.54*exp(-pow(abs(a-.7)*6.,2.));tint=vec3(.42,.72,1.);}
 float fresnel=pow(1.-abs(dot(normalize(pos),normalize(norm))),3.);
 shine+=fresnel*1.65+.34*smoothstep(.17,.18,a)*(1.-smoothstep(.18,.38,a));
 gl_FragColor=vec4(mix(col,tint,gloss*shine),1.);`
 }}`,
  });
  const glass = phone
    ? phonePanel(2.972, 1.41, 0.0052, screen)
    : panel(2.812, 2.138, 0.135, 0.0052, screen);
  if (phone)
    phoneDetails({
      mesh,
      panel,
      black,
      metal,
      polymer: alloy(metal.uniforms, 3),
    });
  else {
    for (const [r, color] of [
      [0.019, 0x080910],
      [0.014, 0x242330],
      [0.01, 0x080c18],
      [0.005, 0x172744],
    ])
      mesh(
        new T.CircleGeometry(r, 32),
        new T.MeshBasicMaterial({ color }),
        0,
        1.025,
        0.006 + (0.02 - r) * 0.02,
      );
    for (const side of [-1, 1]) {
      for (const top of [-1, 1])
        for (let j = 0; j < 12; j++) {
          const hole = mesh(
            new T.CircleGeometry(0.0065, 16),
            black,
            1.4082 * side,
            top * (0.49 + 0.026 * j),
            -0.021,
          );
          hole.rotation.y = (side * Math.PI) / 2;
        }
      for (const y of [-0.865, 0.865])
        mesh(
          new T.BoxGeometry(0.001, 0.012, 0.033),
          black,
          side * 1.4082,
          y,
          -0.023,
        );
    }
    const port = panel(0.1, 0.029, 0.014, 0, black);
    port.rotation.y = Math.PI / 2;
    port.rotation.z = Math.PI / 2;
    port.position.set(1.4083, 0, -0.021);
    for (const x of [-1.2147, -1.0941]) {
      const volume = panel(0.097, 0.019, 0.0095, 0, metal, 0.004, 0.002);
      volume.rotation.x = -Math.PI / 2;
      volume.position.set(x, 1.0775, -0.021);
    }
    const power = panel(0.119, 0.019, 0.0095, 0, metal, 0.004, 0.002);
    power.rotation.set(0, -Math.PI / 2, Math.PI / 2);
    power.position.set(-1.408, 0.878, -0.021);
  }
  cameras({ mesh, panel, metal, black, phone });
  const shadow = mesh(
    new T.PlaneGeometry(4.6, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { strength: { value: 0 } },
      vertexShader:
        "varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 v;uniform float strength;void main(){gl_FragColor=vec4(.025,.04,.09,strength*exp(-dot(v,v)*24.));}",
    }),
    0,
    -1.23,
    -0.35,
    scene,
  );
  const lens = optics(renderer, scene, camera, body, glass, phone);
  const u = screen.uniforms;
  let ar = 1;
  const long = phone ? 1.5 : 1.42,
    short = phone ? 0.719 : 1.08;
  return {
    renderer,
    finish(hex) {
      metal.uniforms.finish.value.set(hex).convertLinearToSRGB();
    },
    release() {
      u.tex.value?.dispose();
      u.tex.value = null;
      lens.release();
    },
    pick: lens.pick,
    update() {
      u.tex.value.needsUpdate = true;
    },
    source(media) {
      u.tex.value?.dispose();
      const t = media.videoWidth
        ? new T.VideoTexture(media)
        : new T.Texture(media);
      t.needsUpdate = true;
      t.anisotropy = 4;
      u.tex.value = t;
      ar =
        (media.videoWidth || media.width) / (media.videoHeight || media.height);
    },
    draw(
      [yaw, pitch, roll, zoom, x, y],
      portrait,
      fit,
      color,
      light,
      shade,
      fx,
      style = 0,
      {
        stage = 0,
        phase = 0,
        anchor = null,
        trackFocus = false,
        lightMotion = 0,
        fov = 27,
        desk = null,
      } = {},
    ) {
      lighting.value = style;
      const aspect = canvas.width / canvas.height;
      camera.aspect = aspect;
      camera.fov = fov;
      backdrop(desk ? 0 : stage, phase, aspect);
      sweep.value = (phase - 0.5) * lightMotion * 0.018;
      u.oled.value.set((fx?.pixels ?? 0) / 100, (fx?.diffusion ?? 0) / 100);
      camera.position.z =
        ((Math.max(
          (portrait ? long : short) / 0.78,
          (portrait ? short : long) / (0.84 * aspect),
        ) /
          Math.tan((Math.PI * fov) / 360)) *
          100) /
        zoom;
      camera.near = Math.max(
        camera.position.z - 4,
        Math.min(phone ? 0.28 : 0.1, camera.position.z * 0.32),
      );
      camera.far = camera.position.z + 8;
      camera.updateProjectionMatrix();
      body.rotation.z = portrait ? -Math.PI / 2 : 0;
      rig.rotation.set(...[pitch, yaw, roll].map(T.MathUtils.degToRad), "ZXY");
      const height = camera.position.z * 2 * Math.tan((Math.PI * fov) / 360);
      rig.position.set(x * 0.01 * height * aspect, y * 0.01 * height, 0);
      if (anchor) {
        const axis = new T.Vector3(...anchor)
          .applyQuaternion(body.quaternion)
          .applyQuaternion(rig.quaternion);
        rig.position.sub(axis);
        if (fx && !fx.picked && (!fx.mode || trackFocus))
          fx = { ...fx, point: anchor };
      }
      shadow.position.set(
        rig.position.x,
        rig.position.y - (portrait ? long + 0.17 : short + 0.17),
        -0.35,
      );
      shadow.material.uniforms.strength.value = shade / 100;
      shadow.scale.x = portrait ? short / long : 1;
      shadow.visible = !desk;
      place(desk, camera, rig, portrait, zoom, x, y, shade);
      const ratio = (portrait ? h / w : w / h) / ar;
      const bound = [Math.min, Math.max, () => 1][fit];
      u.scale.value.set(bound(1, ratio), bound(1, 1 / ratio));
      u.fit.value = fit === 1;
      u.portrait.value = portrait;
      gloss.value = light / 100;
      if (!desk && phone && fx && !fx.picked && !fx.mode && !anchor && zoom > 125) {
        const center = lens.center();
        if (center) fx = { ...fx, point: center };
      }
      lens.render(color, fx);
    },
  };
}
