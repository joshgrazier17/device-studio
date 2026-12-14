import { display, cornerSample, cornerFor } from "./corners";
import * as T from "three";

// All phone surfaces reflect the same moving studio.
export const room = `
uniform float lighting,sweep;
float bell(float x){return exp(-x*x);}
float flag(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
vec3 keyColor(){
 return lighting==2.?vec3(1.,.785,.58):lighting==3.?vec3(.52,.73,1.):lighting==1.?vec3(1.,.932,.855):vec3(.965,.974,1.);
}
vec3 studio(vec3 r,float rough){
 float theta=.57*sweep;
 r.xy=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*r.xy;
 float x=r.x+.24*r.y+.35*sweep;
 float y=r.y-.14*r.x;
 float s=.013+rough;
 float key=flag(x,-.96,-.53,s)*flag(y,-.47,1.11,s+.08);
 float kick=flag(x,.48,.89,s)*flag(y,-1.,.6,s+.05);
 float top=flag(y,.61,.94,s)*flag(x,-.92,.78,s);
 float rim=bell((x-.917)/(.022+.46*rough))+.6*bell((y+.77)/(.025+rough));
 float flagLight=.4*bell((x+.22)/(.11+rough))*smoothstep(.3,.88,y);
 return keyColor()*(key*(.76-.3*y)+top*.61+flagLight)+vec3(.94,.962,1.)*(kick*.43+rim*.99);
}
`;

export function alloy(uniforms, kind = 0) {
  return new T.ShaderMaterial({
    uniforms: { ...uniforms, kind: { value: kind } },
    vertexShader: `
 varying vec3 v,n,p;
 void main(){
  n=normalMatrix*normal;p=position;
  v=(modelViewMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*vec4(v,1.);
 }`,
    fragmentShader:
      room +
      `
 uniform vec3 finish;
 uniform float kind;
 varying vec3 v,n,p;
 float grain(vec3 q){
  vec3 t=fract(q*.1031);t+=dot(t,t.yzx+33.33);return fract((t.x+t.y)*t.z);
 }
 void main(){
  vec3 N=normalize(n),V=normalize(-v),R=reflect(-V,N);
  float edge=pow(1.-clamp(dot(N,V),0.,1.),4.);
  float rough=kind==1.?.045:kind==2.?.38:.19;
  float level=lighting==1.?.40:.716;
  float soft=dot(N,normalize(vec3(-.32+.4*sweep,.74,.58)));
  float shade=level+.19*soft+.075*dot(v.xy,vec2(-.7,.72))+.075*R.y;
  vec3 base=finish*mix(vec3(1.),keyColor(),.36);
  if(kind==2.)base=mix(base,vec3(.95),.18);
  vec3 refl=studio(R,rough);
  float stripe=dot(R,normalize(vec3(-.74,.29,.51)))+.2*sweep+.11*v.y;
  float roll=.075*bell((stripe-.27)/.16)-.18*bell((stripe+.09)/.23);
  vec3 c=base*(shade+roll)+mix(base,vec3(1.),.43)*refl*(kind==1.?.52:.30);
  c+=edge*(.13+.21*refl);
  if(kind==1.)c*=.71+.32*bell((R.y-.28)/.36);
  if(kind==3.)c=mix(c,vec3(.062,.067,.074)+refl*.08,.59);
  if(kind==5.||kind==6.){
   float fade=1.-smoothstep(.04,.97,N.z);
   c+=base*(kind==6.?.265:.145)*(.6+.4*soft);
   c+=.075*fade*refl;
  }
  if(kind==7.)c=base*(.44+.48*bell((R.x+.14*R.y+.42*sweep)/.36))+.35*refl;
  if(kind==4.)c=vec3(.025,.027,.036)+refl*.19+edge*.18;
  if(kind==0.){
   float rolled=1.-smoothstep(.0001,.016,abs(abs(p.y)-.719));
   float rail=max(rolled,1.-smoothstep(0.,.02,abs(abs(p.x)-1.5)));
   float band=sin(2.3*v.y+1.8*v.x+2.*sweep+R.y*.64);
   c*=1.-rail*(.115+.12*band+.17*smoothstep(.75,1.,band));
   c+=rail*bell((p.z+.016)/.009)*(.115+refl*.085);
   c*=1.-.25*exp(-abs(p.z+.007)*140.);
   c+=.035*bell((p.z+.031)/.01);
  }
  c=min(c,vec3(.78))+.21*(1.-exp(-max(c-.78,vec3(0.))*4.4));
  float g=grain(floor(p*1150.))-.5;
  float aa=clamp(.0025/max(.0001,length(fwidth(p))),.15,1.);
  c+=g*(kind==1.?.012:.036)*aa;
  gl_FragColor=vec4(c,1.);
 }`,
  });
}

// Smooth cross section normals prevent bands on the rolled rail.
export const shellSegments = 50;
export function shell(width, height, radius, profile) {
  const positions = [],
    normals = [],
    indices = [];
  const steps = shellSegments,
    count = 4 * (steps + 1);
  profile.forEach(([inset, z, angle], j) => {
    const tilt = (angle * Math.PI) / 180;
    for (let k = 0; k < 4; k++)
      for (let i = 0; i <= steps; i++) {
        const t = ((k + i / steps) * Math.PI) / 2,
          [a, b, nx, ny] = cornerSample(t);
        positions.push(
          (k === 0 || k === 3 ? 1 : -1) * (width / 2 - radius) +
            radius * a -
            inset * nx,
          (k < 2 ? 1 : -1) * (height / 2 - radius) + radius * b - inset * ny,
          z,
        );
        normals.push(nx * Math.cos(tilt), ny * Math.cos(tilt), Math.sin(tilt));
        if (j) {
          const u = k * (steps + 1) + i + j * count,
            w = j * count + ((u + 1) % count);
          indices.push(u - count, w - count, u, w - count, w, u);
        }
      }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

export const island = { width: 286, height: 111, top: 42 };
export const islandCenter = island.top + island.height / 2;

export const cover = `
 vec2 coord=uv0*vec2(${display.join(",")});
 vec2 pill=vec2(uv0.y*1206.,(uv0.x+.5)*2622.-${islandCenter.toFixed(1)});
 float radiusPx=${(island.height / 2).toFixed(1)};
 float reach=${(island.width / 2).toFixed(1)}-radiusPx;
 float islandDistance=length(vec2(max(abs(pill.x)-reach,0.),pill.y))-radiusPx;
 float aa=max(.5,.55*fwidth(islandDistance));
 float coverage=1.-smoothstep(-aa,aa,islandDistance);
 vec2 frontView=vec2(dot(normalize(pos),bx),dot(normalize(pos),by));
 vec2 pupil=(pill-vec2(reach,0.))/26.;
 vec2 lens=pupil+.22*frontView.yx;
 vec3 under=vec3(.002,.003,.005);
 under+=vec3(.019,.029,.059)*(1.-smoothstep(.69,.94,length(pupil)));
 under+=vec3(.082,.127,.22)*bell(length(lens+vec2(.12,.29)+frontView.yx*.48)/.17);
 col=mix(col,under,coverage);
 float glassRadius=${cornerFor(2.972)};
 vec2 outer=abs(coord)-vec2(1.486,.705)+glassRadius;
 float distanceToEdge=glassRadius-cornerLength(outer);
 vec2 outward=sign(coord)*cornerNormal(outer);
 float bend=1.-smoothstep(.0,.024,distanceToEdge);
 vec3 N=normalize(norm+(bx*outward.x+by*outward.y)*bend*bend*.56);
 vec3 V=-normalize(pos),R=reflect(-V,N);
 float fresnel=pow(1.-max(0.,dot(N,V)),5.);
 float gain=gloss*(.66+1.9*fresnel);
 vec3 radiance=studio(R,.012);
 vec3 env=keyColor()*(.028+.064*R.y+.08*R.x)+radiance;
 float glint=bell((distanceToEdge-.0034)/max(.00165,fwidth(distanceToEdge)*.61));
 float wrap=bell((distanceToEdge-.0105)/.005);
 float theta=abs(dot(V,normalize(norm)));
 float grazing=1.-theta;
 float lip=distanceToEdge;
 float curve=lip+.015*frontView.x+.009*frontView.y+.006*sweep;
 float fold=bell((curve-.034)/.011)+.27*bell((curve-.044)/.023);
 float railLight=.25+.75*bell((coord.y-.12+.42*sweep)/.45);
 float pane=.67*R.x-.34*R.y+.38*pos.x-.16*pos.y+.57*sweep;
 float line=flag(pane,-.89,-.764,.025);
 float wash=flag(pane,-.77,-.28,.21);
 float card=flag(pane,.035,.095,.018)+.16*flag(pane,.11,.39,.11);
 float fall=bell((pos.y-.7)/.93);
 float seam=bell((distanceToEdge-.015)/.0016);
 env+=vec3(.89,.945,1.)*(line*.58+wash*.33+card*.60)*fall;
 env+=vec3(.91,.96,1.)*wrap*(.33+1.7*bell((R.y-.55)/.38)+.6*radiance.r)*(.45+fall);
 env+=keyColor()*.24*bell((R.x+.55)/.23)*smoothstep(.15,.85,pos.y);
 
 float border=smoothstep(-.0005,.001,edge);
 vec3 c=col*(1.-fresnel*.42);
 c+=(1.-c)*max(env,vec3(.026))*(gain+.035*border);
 c+=glint*(.03+.25*radiance)*min(1.,gloss*11.);
 c+=gloss*.52*seam*fall*(.25+radiance);
  c+=wrap*gloss*.48*max(vec3(.0),col.bgr)*border;
 float top=1.-smoothstep(-1.46,-1.21,coord.x);
 float bevel=bell((lip-.020)/.012);
 float outerCard=bell((lip-.009)/.0045);
 float surface=(.35+.65*railLight)*(.55+.45*smoothstep(-.35,.38,coord.y+sweep));
 vec3 reflection=keyColor()*fold*surface*(.36+1.22*grazing)+col.bgr*.1*fold;
 c+=gloss*(1.-c)*(reflection+outerCard*surface*.67+top*bevel*railLight*.61);
 c+=vec3(.85,.925,1.)*gloss*.68*bell((pane+.56)/.048)*top*railLight;
 c+=gloss*vec3(.56,.68,1.)*.27*bell((pane+.10)/.17)*top;
 
 c+=bend*bend*(.035+.25*radiance)*min(1.,gloss*10.);
 c=col+(c-col)*(1.-.86*coverage);
 vec2 speaker=vec2(coord.x+1.473,max(abs(coord.y)-.259,0.));
 float sd=length(speaker)-.0056;
 float grille=sin(coord.y*1590.)*sin(coord.x*1670.);
 float holes=.012+.039*smoothstep(-.1,.4,grille)*(1.-smoothstep(.001,.004,fwidth(coord.y)));
 c=mix(c,vec3(holes),1.-smoothstep(-.0007,.0007,sd));
 c+=bell((sd-.00072)/.00062)*(.049+.11*radiance);
 gl_FragColor=vec4(c,1.);
`;
