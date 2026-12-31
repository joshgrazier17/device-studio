import * as T from "three";
import { optics } from "../optics";
import { hardware } from "./hardware.mjs";
import { table } from "./table";

function glass() {
  return new T.ShaderMaterial({
    uniforms: {
      tex: { value: null }, fit: { value: false }, scale: { value: new T.Vector2() },
      horizontal: { value: false }, gain: { value: 1 }, gloss: { value: 0 },
      sweep: { value: 0 }, tint: { value: new T.Vector3() },
    },
    vertexShader: `
      varying vec2 st;
      varying vec3 n,v;
      void main(){
        st=uv-.5;
        n=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        v=p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform sampler2D tex;
      uniform vec2 scale;
      uniform vec3 tint;
      uniform float gloss,gain,sweep;
      uniform bool horizontal,fit;
      varying vec2 st;
      varying vec3 n,v;
      void main(){
        vec2 uv=(horizontal?vec2(st.y,-st.x):st)*scale;
        vec3 ink=texture2D(tex,uv+.5).rgb;
        if(fit && any(greaterThan(abs(uv),vec2(.5))))ink=vec3(.012);
        vec3 N=normalize(n), I=normalize(v);
        vec3 ray=reflect(I,N);
        float x=ray.x-.41*ray.y+sweep;
        float light=.08+.18*smoothstep(-.28,.11,-x)+.91*exp(-pow(abs(x+.54)*5.8,2.));
        float rim=pow(1.-abs(dot(I,N)),4.);
        float shine=gloss*light+(.12+gloss)*rim;
        vec3 base=mix(vec3(.027,.031,.038),ink,gain);
        gl_FragColor=vec4(mix(base,tint,min(.85,shine)),1.);
      }`,
  });
}

function texture(media) {
  const result = media.videoWidth ? new T.VideoTexture(media) : new T.Texture(media);
  result.needsUpdate = true;
  result.anisotropy = 4;
  return result;
}

function display(material, map, aspect, upright, fit, gain, light, tint, sweep) {
  const u = material.uniforms;
  const image = map.image;
  const source = (image.videoWidth || image.width) / (image.videoHeight || image.height);
  const ratio = (upright ? aspect : 1 / aspect) / source;
  const bound = [Math.min, Math.max, () => 1][fit];
  u.tex.value = map;
  u.scale.value.set(bound(1, ratio), bound(1, 1 / ratio));
  u.fit.value = fit === 1;
  u.horizontal.value = !upright;
  u.gain.value = gain;
  u.gloss.value = light / 100;
  u.tint.value.fromArray(tint);
  u.sweep.value = sweep;
}

export function handset(device, renderer) {
  const camera = new T.PerspectiveCamera(13, 1, 0.1, 100);
  const scene = new T.Scene();
  const rig = new T.Group(), body = new T.Group();
  rig.add(body);
  scene.add(rig);
  const place = table(scene);
  const windowLight = new T.DirectionalLight(0xfff9ee, 2.5);
  windowLight.position.set(-0.641, 0.387, 1);
  const strip = new T.DirectionalLight(0xdbe5f8, 2.2);
  strip.position.set(1, 0.52, 0.4);
  scene.add(windowLight, strip, new T.HemisphereLight(0xfafcfe, 0xb39c81, 1.83));
  const metal = new T.MeshStandardMaterial({ roughness: 0.26, metalness: 0.4 });
  const materials = {
    metal,
    dark: new T.MeshBasicMaterial({ color: 0x090a0d }),
    joint: new T.MeshStandardMaterial({ color: 0x34353b, metalness: 0.38, roughness: 0.32 }),
    polished: new T.MeshStandardMaterial({ roughness: 0.18, metalness: 0.28 }),
  };
  const screen = { cover: glass(), inner: glass() };
  const leaf = hardware(device, body, materials, screen);
  const lens = optics(renderer, scene, camera, body, { position: body.position }, true);
  let video, cover;
  return {
    renderer,
    finish(hex) {
      metal.color.set(hex);
      materials.polished.color.set(hex).lerp(new T.Color(1, 1, 1), 0.39);
    },
    release() {
      video?.dispose();
      cover?.dispose();
      video = cover = null;
      lens.release();
    },
    pick: lens.pick,
    update() {
      if (video) video.needsUpdate = true;
    },
    source(media) {
      video?.dispose();
      video = texture(media);
    },
    cover(media) {
      cover?.dispose();
      cover = media ? texture(media) : null;
    },
    draw([, , , zoom, x, y], portrait, fit, color, light, shade, fx, style, settings) {
      const { desk, phase, lightMotion } = settings;
      camera.aspect = renderer.domElement.width / renderer.domElement.height;
      camera.fov = desk.fov;
      body.rotation.z = portrait ? 0 : -Math.PI / 2;
      place(desk, camera, rig, portrait, zoom, x, y, shade);
      const tint = [[0.94, 0.96, 1], [1, 0.94, 0.88], [1, 0.78, 0.51], [0.42, 0.72, 1]][style];
      const sweep = (phase - 0.5) * lightMotion * 0.018;
      if (leaf) {
        leaf.rotation.y = desk.fold.angle;
        display(screen.cover, cover || video, 77.35 / 112.5, portrait, fit,
          desk.fold.cover, light, tint, sweep);
      }
      display(screen.inner, video, leaf ? 157.9 / 111.06 : 66.7 / 144.6, portrait,
        fit, desk.fold?.inner ?? 1, light, tint, sweep);
      lens.render(color, fx);
    },
  };
}
