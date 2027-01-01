import * as T from "three";

export function optics(renderer, scene, camera, body, glass, phone = false) {
  const caster = new T.Raycaster();
  function pick(x, y) {
    caster.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), camera);
    const hit = caster.intersectObject(body, true)[0];
    if (!hit) return null;
    const p = body.worldToLocal(hit.point);
    return [p.x, p.y, p.z];
  }
  const raw = new T.WebGLRenderTarget(1, 1, { samples: 4 });
  raw.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const target = () => new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const temp = target(),
    bright = target(),
    spread = target();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const shared = {
    projection: { value: new T.Vector2(camera.near, camera.far) },
    depthMap: { value: raw.depthTexture },
    focusDepth: { value: 0 },
    screenSize: { value: new T.Vector2() },
    focus: { value: new T.Vector2() },
    tilt: { value: new T.Vector3() },
    strength: { value: 0 },
    spot: { value: false },
    widthOfField: { value: 0 },
    threshold: { value: 0 },
    radius: { value: 0 },
    tint: { value: new T.Vector3() },
    amount: { value: 0 },
    halo: { value: spread.texture },
    source: { value: null },
  };
  const shader = (code) =>
    new T.ShaderMaterial({
      uniforms: shared,
      depthWrite: false,
      depthTest: false,
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 v;uniform sampler2D source,halo,depthMap;uniform float focusDepth;uniform vec2 projection;
 uniform vec2 screenSize,focus;
 uniform vec3 tilt,tint;
 uniform bool spot;
 uniform float strength,widthOfField,amount,threshold,radius;
 float shortSide(){return min(screenSize.x,screenSize.y);}
 float blurSize(){
  if(strength==0.)return 0.;
  vec2 delta=(v-focus)*screenSize/shortSide();
  float d=spot?length(delta):abs(dot(vec3(v,1.),tilt));
  if(!spot&&focusDepth>0.){
   float z=texture2D(depthMap,v).x;
   float dist=projection.x*projection.y/(projection.y-z*(projection.y-projection.x));
   float coc=abs(dist-focusDepth)/max(dist,.1);
   ${phone ? "" : "if(z>=.999998)coc=d/focusDepth;"}
   float width=widthOfField*.16;
   float f=1.-exp(-max(0.,coc-width)*7.2);
   return shortSide()*.031*strength*f;
  }
  return shortSide()*.019*strength*smoothstep(widthOfField,widthOfField+(spot?.45:.82),d);
 }
 vec3 gaussian(vec2 stepUV,bool extract){
  vec3 sum=vec3(0.);
  for(int i=-8;i<=8;i++){
   float x=float(i);
   vec3 c=texture2D(source,v+stepUV*x*.25).rgb;
   if(extract){
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=vec3(smoothstep(threshold*.85,threshold+.045,l)*l);
   }
   sum+=c*exp(-.08*x*x);
  }
  return sum/6.26268;
 }
 void main(){${code}}`,
    });
  const horizontal = shader(
    "gl_FragColor=vec4(gaussian(vec2(radius/screenSize.x,0.),true),1.);",
  );
  const vertical = shader(
    "gl_FragColor=vec4(gaussian(vec2(0.,radius/screenSize.y),false),1.);",
  );
  const lensX = shader(
    "float b=blurSize();gl_FragColor=vec4(b<.35?texture2D(source,v).rgb:gaussian(vec2(b/screenSize.x,0.),false),1.);",
  );
  const finish = shader(`
 float b=blurSize();
 vec3 c=b<.35?texture2D(source,v).rgb:gaussian(vec2(0.,b/screenSize.y),false);
 if(amount>0.){
  float g=texture2D(halo,v).r;
  float l=dot(c,vec3(.2126,.7152,.0722));
  float edge=max(0.,g-l*smoothstep(threshold*.85,threshold+.045,l));
  c+=(1.-c)*tint*min(1.,edge*amount*2.);
 }
 gl_FragColor=vec4(c,1.);`);
  function pass(material, source, dest) {
    shared.source.value = source.texture;
    quad.material = material;
    renderer.setRenderTarget(dest);
    renderer.render(quad, ortho);
  }
  function render(color, fx) {
    if (!fx || (!fx.blur && !fx.amount)) {
      renderer.setClearColor(color);
      renderer.render(scene, camera);
      return;
    }
    const { width: w, height: h } = renderer.domElement;
    raw.setSize(w, h);
    renderer.setClearColor(new T.Color(color).convertLinearToSRGB());
    renderer.setRenderTarget(raw);
    try {
      renderer.render(scene, camera);
      const u = shared;
      u.projection.value.set(camera.near, camera.far);
      u.screenSize.value.set(w, h);
      u.amount.value = fx.amount / 100;
      u.strength.value = fx.blur / 100;
      if (fx.amount) {
        u.tint.value.fromArray(
          [
            [1, 0.17, 0.055],
            [1, 0.5, 0.1],
            [1, 0.24, 0.48],
            [0.42, 0.73, 1],
          ][fx.tone],
        );
        u.threshold.value = fx.threshold / 100;
        u.radius.value = (Math.min(w, h) * fx.radius) / 2600;
        for (const rt of [bright, spread])
          rt.setSize(Math.ceil(w / 3), Math.ceil(h / 3));
        pass(horizontal, raw, bright);
        pass(vertical, bright, spread);
      }
      if (fx.blur) {
        const world = body.localToWorld(
          new T.Vector3(
            fx.point[0],
            fx.point[1],
            fx.point[2] ?? glass.position.z,
          ),
        );
        u.focusDepth.value = camera.position.z - world.z;
        const projected = world.clone().project(camera);
        const f = u.focus.value.set(
          (projected.x + 1) / 2,
          (projected.y + 1) / 2,
        );
        const n = new T.Vector3(0, 0, 1).transformDirection(body.matrixWorld);
        const k =
          (2 * (camera.position.z - world.z)) /
          camera.projectionMatrix.elements[5];
        const dx = k * n.x * camera.aspect,
          dy = k * n.y;
        // Signed distance from each camera ray at focal depth to the glass plane.
        u.tilt.value
          .set(dx, dy, -dx * f.x - dy * f.y)
          .divideScalar(Math.max(0.18, Math.abs(n.z)));
        u.spot.value = fx.mode === 1;
        u.widthOfField.value = fx.field / (fx.mode ? 300 : 160);
        temp.setSize(w, h);
        pass(lensX, raw, temp);
      }
      pass(finish, fx.blur ? temp : raw, null);
    } finally {
      renderer.setRenderTarget(null);
    }
  }
  return {
    pick,
    center() {
      body.updateWorldMatrix(true, false);
      camera.updateMatrixWorld();
      caster.setFromCamera(new T.Vector2(0, 0), camera);
      const hit = caster.intersectObject(glass, false)[0];
      return hit ? body.worldToLocal(hit.point).toArray() : null;
    },
    render,
    release() {
      for (const rt of [raw, temp, bright, spread]) rt.dispose();
    },
  };
}
