import * as T from "three";
import { room, alloy } from "./materials";

function opticalWindow(uniforms, id) {
  return new T.ShaderMaterial({
    uniforms: { ...uniforms, variant: { value: id } },
    vertexShader: `
 varying vec2 q;
 varying vec3 vx,vy,vz,view;
 void main(){
 q=uv*2.-1.;
 vx=normalMatrix[0];vy=normalMatrix[1];vz=normalMatrix[2];
 view=-(modelViewMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*vec4(-view,1.);
 }`,
    fragmentShader:
      room +
      `
 varying vec2 q;
 varying vec3 vx,vy,vz,view;
 uniform float variant;
 float line(float r,float at,float width){return bell((r-at)/max(width,fwidth(r)*.48));}
 vec3 element(vec2 p,vec3 eye,float curve,vec3 hue,float cutoff){
  vec3 n=normalize(vec3(curve*p,1.));
  vec3 b=reflect(-eye,n);
  vec3 ray=vx*b.x+vy*b.y+vz*b.z;
  float spec=bell((ray.x+.21+.3*sweep)/.12)*bell((ray.y-.31)/.185);
  float strip=flag(ray.y-.14*ray.x,-.37,-.28,.025)*flag(ray.x,-.75,.15,.08);
  return hue*(spec+.36*strip+.28*studio(ray,.06))*(1.-smoothstep(cutoff-.09,cutoff,length(p)));
 }
 void main(){
  vec3 V=normalize(view),E=vec3(dot(V,vx),dot(V,vy),dot(V,vz));
  float r=length(q);
  float bore=variant==0.?.332:variant==1.?.67:.53;
  vec2 shift=E.xy/sqrt(max(.01,2.25-dot(E.xy,E.xy)));
  vec2 inner=q-shift*.26;
  vec2 iris=q-shift*(.50+.11*variant);
  float a=length(inner),b=length(iris);
  float ang=atan(iris.y,iris.x);
  float aperture=b*cos(mod(ang+.3927,.785398)-.3927);
  vec3 c=vec3(.012,.013,.018);
  float az=dot(normalize(inner+.00001),normalize(E.xy+vec2(.3,-.43)));
  float rim=.19+.81*pow(abs(az),5.);
  c+=vec3(.024,.026,.032)*flag(r,.832,.99,.02);
  c+=vec3(.12,.12,.13)*line(r,.969,.006)*rim;
  c+=vec3(.04,.045,.057)*line(r,.936,.003);
  c+=vec3(.065,.061,.064)*flag(a,bore,.99,.035);
  c+=vec3(.072,.079,.091)*rim*(line(a,bore+.075,.013)+.4*line(a,bore+.1,.028)+.45*line(a,bore+.04,.007));
  c+=vec3(.018,.021,.028)*(.5+.5*cos(388.*a))*flag(a,bore+.026,.756,.015)*(1.-smoothstep(.006,.017,fwidth(a)));
  vec3 lens=vec3(.014,.017,.028)+vec3(.073,.078,.128)*rim*line(a,bore*.91,.032);
  lens+=vec3(.062,.072,.098)*line(b,bore*.75,.022)*(.25+.75*rim);
  lens*=.27+.73*smoothstep(.51*bore,.54*bore,aperture);
  vec3 blue=variant==1.?vec3(.20,.34,.39):vec3(.25,.22,.43);
  float power=variant==0.?1.:variant==1.?1.27:.82;
  lens+=element(inner/bore,E,.66*power,blue,1.);
  lens+=element(iris/bore,E,-1.31/power,vec3(.23,.45,.43),.65);
  lens+=element((q-.14*shift)/bore,E,2.28*power,vec3(.61,.49,.73),.48);
  lens+=element((q-.09*shift)/bore,E,-.47*power,vec3(.15,.125,.235),.96);
  lens+=vec3(.125,.13,.20)*line(a,bore*.92,.058)*pow(max(0.,az),7.);
  lens*=.39+.29*smoothstep(.27,.89,b/bore);
  lens+=vec3(.037,.045,.062)*rim*line(b,bore*.69,.012);
  lens+=.15*blue*line(a,bore*.96,.018)*pow(max(0.,-az),4.);
  lens+=vec3(.23,.31,.46)*bell(length((iris/bore+vec2(.17,-.21))*vec2(.7,1.))/.045)*bell((E.x-.18)/.55);
  float innerR=b/bore;
  if(variant==2.)lens+=vec3(.12,.097,.16)*line(a,.39,.032)*pow(abs(az),6.);
  if(variant==0.)lens+=vec3(.12,.28,.53)*bell(length(iris/bore+vec2(.19,-.04)+E.xy*.28)/.089);
  vec2 glint=(iris/bore+vec2(.31,-.32)-.25*E.xy);
  lens+=vec3(.19,.22,.37)*bell(length(glint*vec2(1.,1.45))/.18);
  lens+=vec3(.071,.045,.111)*line(b,bore*.78,.049)*pow(max(0.,az),3.);
  if(variant==1.){
    float pupil=smoothstep(.32,.41,innerR);
    lens=mix(lens*1.4,lens*.18+vec3(.029,.023,.055)*(.5+.5*az),pupil);
    lens+=vec3(.31,.28,.44)*bell(length(glint+vec2(.16,-.12))/.072);
    lens+=vec3(.056,.069,.11)*line(b,bore*.41,.012)*rim;
  }
  c=mix(c,lens,1.-smoothstep(bore-.025,bore,a));
  c+=vec3(.07,.075,.079)*line(r,.806,.004)*rim;
  c+=vec3(.055,.06,.07)*line(r,.833,.045)*pow(abs(az),10.);
 
  vec3 ray=reflect(-V,normalize(vz+.026*(q.x*vx+q.y*vy)));
  float f=pow(1.-clamp(E.z,0.,1.),4.);
  vec3 env=studio(ray,.009);
  c+=env*(.05+.39*f)+vec3(.018,.021,.029)*(.4+.5*ray.y+.14*ray.x);
  float stripe=2.6*(-view.x+.41*view.y)+1.48*ray.x+.6*ray.y+.37*sweep;
  c+=vec3(.89,.91,1.)*(flag(stripe,-.94,-.54,.046)*.065+.023*flag(stripe,.24,.31,.019));
  c+=.18*vec3(.93,.95,1.)*line(r,.948,.012)*pow(max(0.,-az),12.);
  c+=line(r,.988,.009)*(.08+.25*env);
  gl_FragColor=vec4(c,1.);
 }`,
  });
}

export function barrels({ mesh, metal, centers, radius, z, tip, phone }) {
  const scale = radius / 0.161;
  const trim = alloy(metal.uniforms, phone ? 1 : 4),
    seal = alloy(metal.uniforms, 4);
  for (const [id, [x, y]] of centers.entries()) {
    function turn(profile, mat) {
      const points = profile.map(
        ([r, d]) => new T.Vector2(r * scale, (d * (z - tip)) / 0.0468),
      );
      const piece = mesh(new T.LatheGeometry(points, 192), mat, x, y, z);
      piece.rotation.x = -Math.PI / 2;
    }
    turn(
      [
        [0.169, -0.002],
        [0.168, 0.001],
        [0.164, 0.003],
        [0.162, 0.006],
        [0.161, 0.011],
        [0.161, 0.037],
        [0.1605, 0.041],
        [0.159, 0.044],
        [0.1565, 0.046],
        [0.153, 0.047],
        [0.149, 0.047],
      ],
      phone ? metal : trim,
    );
    turn(
      [
        [0.1611, 0.012],
        [0.1611, 0.016],
        [0.161, 0.0165],
      ],
      trim,
    );
    turn(
      [
        [0.154, 0.0468],
        [0.152, 0.048],
        [0.15, 0.0486],
        [0.148, 0.0485],
        [0.146, 0.047],
      ],
      trim,
    );
    turn(
      [
        [0.148, 0.048],
        [0.146, 0.0485],
        [0.144, 0.048],
        [0.142, 0.046],
        [0.14, 0.045],
      ],
      seal,
    );
    const lens = mesh(
      new T.CircleGeometry(0.144 * scale, 192),
      opticalWindow(metal.uniforms, phone ? id : 0),
      x,
      y,
      tip,
    );
    lens.rotation.y = Math.PI;
  }
}
