import * as T from "three";
export function cyclorama(scene) {
  const u = { mode: { value: 0 }, phase: { value: 0 }, aspect: { value: 1 } };
  const plane = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: u,
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,.999,1.);}",
      fragmentShader: `varying vec2 v;uniform float phase,aspect,mode;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
 void main(){
 vec2 p=(v-.5)*vec2(max(1.,aspect),max(1.,1./aspect));
 float t=phase-.5;float a=p.x+.53*p.y+t*.33;
 vec3 c=mix(vec3(.081,.088,.11),vec3(.76,.80,.89),smoothstep(-.41,1.,a));
 if(mode==2.){
 float n=noise(3.*p+t*.1)+.46*noise(7.*p)+.22*noise(15.*p)+.09*noise(30.*p);
 float vein=abs(sin(4.*n+p.x*2.+p.y*3.));
 c=vec3(.945,.925,.90)-vec3(.22,.21,.2)*exp(-vein*4.)+.05*(n-.85)-.1*length(p);
 }
 if(mode==3.)c=mix(vec3(.12,.065,.12),vec3(1.,.68,.43),smoothstep(-.61,.57,a))+.23*exp(-pow(abs(.37-p.y+.23*p.x)*4.,2.));
 if(mode==4.)c=vec3(.018,.022,.04)+vec3(.28,.38,.69)*exp(-pow(abs(a-.23)*3.,2.));
 if(mode==5.)c=vec3(.007)+vec3(.17,.175,.19)*exp(-dot(p-vec2(.31*t,.38),p-vec2(.31*t,.38))*3.);
 gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)*.009,1.);}`,
    }),
  );
  plane.frustumCulled = false;
  plane.renderOrder = -100;
  scene.add(plane);
  return (mode, t, aspect) => {
    plane.visible = !!mode;
    u.mode.value = mode;
    u.phase.value = t;
    u.aspect.value = aspect;
  };
}
