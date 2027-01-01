import * as T from "three";
import { room } from "./materials";
import {
  glassZ,
  mm,
  tablet,
  halfWidth,
  halfHeight,
  buttonRise,
} from "./ipad-dimensions.mjs";
import { surface } from "./ipad-geometry.mjs";

export function tabletMetal(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform vec3 finish;
      attribute float surface;
      varying vec3 eye, normalView, localMm, albedo;
      varying float specular, frame, contact, button;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        eye=-view.xyz;
        normalView=normalMatrix*normal;
        localMm=(position-vec3(0.,0.,${glassZ}))/${mm};
        albedo=finish;
        specular=1.;
        frame=0.;
        button=0.;
        contact=1.;
        if(surface==${surface.metal}.)frame=1.;
        if(surface==${surface.key}.){
          button=1.;
          vec2 lift=abs(localMm.xy)-vec2(${halfWidth},${halfHeight});
          contact=.20+.80*smoothstep(.01,${buttonRise},max(lift.x,lift.y));
          albedo*=.98;
        }
        if(surface==${surface.seal}.){
          albedo=vec3(.029,.03,.033);
          specular=.054;
        }
        if(surface==${surface.glass}.){
          albedo=vec3(.017,.018,.021);
          specular=.53;
        }
        if(surface==${surface.bore}.){
          albedo=vec3(.018,.018,.023);
          specular=.015;
        }
        if(surface==${surface.liner}.){
          albedo*=.47;
          specular=.42;
        }
        if(surface==${surface.contact}.){
          albedo=mix(finish,vec3(.34),.57);
          specular=.58;
        }
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:
      room +
      `
      varying vec3 eye, normalView, localMm, albedo;
      varying float specular, frame, contact, button;
      float anodizing(vec3 p){
        vec3 a=fract(p*vec3(.1063,.1091,.0973));
        a+=dot(a,a.zxy+33.41);
        return fract((a.x+a.y)*a.z)-.5;
      }
      float antenna(vec3 p){
        vec2 q=abs(p.xy)-vec2(126.7,93.6);
        float d=length(vec2(q.x,max(0.,q.y)))-10.75;
        float side=abs(q.x);
        float line=q.x<0.||q.y>10.75?length(vec2(q.x,min(0.,q.y-10.75))):abs(d);
        float depth=p.z<-4.6?line:length(vec2(side,min(q.y-11.,0.)));
        float aa=max(.025,.58*fwidth(depth));
        return 1.-smoothstep(.82-aa,.82+aa,depth);
      }
      void main(){
        vec3 N=normalize(normalView),V=normalize(eye);
        vec3 R=reflect(-V,N);
        vec3 box=normalize(R-vec3(.14*eye.xy,0.));
        vec3 bounce=studio(box,.26);
        float soft=dot(N,normalize(vec3(-.49+.21*sweep,.79,.61)));
        float level=lighting==1.?.49:.69;
        float grain=anodizing(floor(localMm*19.5));
        float footprint=length(fwidth(localMm));
        float detail=clamp(.083/max(.01,footprint),.0,1.);
        vec3 base=albedo*mix(vec3(1.),keyColor(),.42);
        float fill=level+.18*soft+.06*R.y+.043*(eye.x-eye.y);
        float fresnel=pow(1.-clamp(dot(N,V),0.,1.),4.);
        float strip=bell((dot(box,vec3(.08,.84,-.52))-.56+.35*sweep)/.115);
        vec3 c=base*max(fill,.2);
        c+=specular*(base+.21)*(.235*bounce+.138*strip*keyColor());
        c+=specular*fresnel*(.034+.14*bounce);
        float bevel=bell((dot(box,vec3(-.34,.91,.21))-.93)/.09);
        c+=keyColor()*specular*bevel*(.059+.115*button);
        float kicker=bell((box.x+.60-.19*sweep)/.121)*smoothstep(.47,.87,N.y);
        c+=keyColor()*specular*kicker*.087;
        c*=contact*(1.+.143*detail*grain);
        float band=antenna(localMm)*frame;
        vec3 insert=mix(vec3(.143,.142,.16),vec3(.79,.787,.78),smoothstep(.31,.78,albedo.g));
        c=mix(c,insert*(.78+.19*soft+.095*bounce),band);
        c=min(c,vec3(.79))+.21*(1.-exp(-max(c-.79,vec3(0.))*4.76));
        gl_FragColor=vec4(c,1.);
      }`,
  });
}

// A single soft source on the cover, with an unlit display at zero gloss.
export const tabletGlass = `
 vec2 mm=uv0*vec2(${tablet.display[0] / mm},${tablet.display[1] / mm});
 float shadow=1.-smoothstep(0.,.0025+fwidth(edge),-edge);
 col*=1.-.086*shadow;
 vec2 q=mm-vec2(0.,103.16);
 float r=length(q),aa=max(.025,.56*fwidth(r));
 vec3 lens=vec3(.014,.015,.021)+vec3(.038,.045,.061)*bell((r-1.53)/.24);
 lens+=vec3(.034,.065,.118)*bell(length(q-vec2(.37,.46))/.59);
 lens+=vec3(.073,.056,.051)*bell(length(q+vec2(.53,.41))/.23);
 col=mix(col,lens,1.-smoothstep(1.94-aa,1.94+aa,r));
 vec3 ray=reflect(normalize(pos),normalize(norm));
 float grazing=pow(1.-abs(dot(normalize(pos),normalize(norm))),3.);
 vec3 soft=studio(ray,.49);
 vec3 sheen=(.036+.12*grazing)*keyColor()+(.17+.15*grazing)*soft;
 gl_FragColor=vec4(col+(1.-col)*sheen*gloss,1.);`;
