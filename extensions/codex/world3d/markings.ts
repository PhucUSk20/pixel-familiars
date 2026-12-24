// Pigments are defined on each part in its bind pose. No camera projection,
// baked shading, external textures or sprite sampling in either render pass.
export const markings=`
in vec3 rest;
flat in int jointId;
uniform float aquatic,pulse;
const vec3 amber=vec3(1.,.55,.18),cream=vec3(1.,.87,.48),aqua=vec3(.43,.87,1.),deep=vec3(.058,.093,.245);
float lineDist(vec2 p,vec2 a,vec2 b){
  vec2 d=b-a;
  return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
}
void paint(inout vec4 c,float d,vec3 dye,float emission){
  float aa=clamp(fwidth(d)*.58,.003,.038);
  c=mix(c,vec4(dye,emission),1.-smoothstep(-aa,aa,d));
}
void fin(inout vec4 c,vec2 q){
  q.y=abs(q.y);
  float r=length(q);
  float edge=max(q.y-.26-.83*(q.x-.23),.15-q.x);
  float fork=min(lineDist(q,vec2(.27,.217),vec2(.63,.465)),lineDist(q,vec2(.63,.465),vec2(1.,.48)));
  float notch=max(.536-q.x,q.y-.103-.32*(q.x-.53));
  paint(c,edge-.046,deep,0.);
  paint(c,edge,aqua,.47);
  paint(c,edge+.103,vec3(.87,.96,1.),.34);
  paint(c,notch-.083,vec3(.82,.29,.48),.2);
  paint(c,notch,deep,0.);
  paint(c,fork-.047,cream,.84);
  paint(c,r-.495,deep,.05);
  paint(c,r-.465,aqua,.52);
  paint(c,r-.365,deep,.06);
  paint(c,r-.341,vec3(.87,.97,1.),.52);
  paint(c,length(q*vec2(1.,1.14))-.262,cream,.86);
  paint(c,r-.113,vec3(1.,.689,.275),.81);
  paint(c,length(q-vec2(-.157,.083))-.049,vec3(1.),1.);
}
void ocean(inout vec4 c,vec3 p){
  vec2 uv=p.xz;
  if((jointId==3||jointId==4)&&p.x<2.85&&c.r<.65){
    fin(c,uv-vec2(1.964,.0));
  }else if(jointId==1&&p.y>.12&&c.b>c.r){
    vec2 q=uv-vec2(.56,1.42);
    float leaf=length(vec2((q.x+.24*q.y)*3.47,q.y))-.5;
    paint(c,leaf-.026,deep,.02);
    paint(c,leaf,vec3(.78,.94,1.),.47);
    paint(c,leaf+.118,cream,.85);
    paint(c,length(q*vec2(1.56,1.))-.119,vec3(1.,.72,.4),.87);
    float mark=length((uv-vec2(0.,1.845))*vec2(1.,.84));
    paint(c,mark-.231,aqua,.69);
    paint(c,mark-.177,deep,.06);
    paint(c,lineDist(uv,vec2(.04,2.06),vec2(.16,2.24))-.037,aqua,.56);
  }
}
void armour(inout vec4 c,vec3 p){
  bool tail=jointId==5;
  float z=p.z;
  float h=tail?1.+.36*max(0.,-z-1.85):1.52+.9*z;
  if(p.y<h-.12||p.x>1.018||(tail&&z< -3.35)||c.r<c.b+.16)return;
  float t=tail?(z+3.33)*1.44:(z+1.28)*1.92;
  float phase=fract(t+.38*p.x-.33*abs(p.x-.43));
  float seam=min(phase,1.-phase);
  float center=.52+.061*sin(4.3*z)-.065*cos(t*3.14);
  float branch=abs(p.x-center);
  float band=min(seam*.55-.071,branch-.09-.08*max(0.,1.-seam*4.));
  paint(c,band-.028,vec3(.54,.07,.138),.06);
  float shoulder=abs(p.y-h-.12);
  if(!tail&&z>.29&&p.x>.61)band=min(band,shoulder-.065);
  paint(c,band,cream,.74);
  paint(c,length(vec2(branch,seam*.58))-.058,amber,.74);
  paint(c,length(vec2(branch-.012,phase*.52-.144))-.034,amber,.78);
}
void lava(inout vec4 c,vec3 p){
  if(jointId==11||jointId==5){
    if(c.r>.18&&c.r<c.b&&p.x>.52&&p.z<1.58&&p.y>.96&&jointId==11){
      float cut=abs(fract(p.y*1.6-p.z*.24)-.5);
      paint(c,cut+.43*(1.-p.x)-.135,cream,.62);
    }
    armour(c,p);
  }
  if(jointId==1&&c.r>c.b+.16){
    if(p.x>.41&&p.z>1.44&&p.z<2.55&&p.y<3.19){
      float channel=abs(p.y-2.995+.143*(p.z-2.135));
      paint(c,channel-.117,cream,.76);
      paint(c,length(p.zy-vec2(2.055,3.034))-.057,amber,.67);
    }
    if(p.y>3.1)paint(c,abs(p.x-.27*(2.94-p.z))-.027,vec3(.41,.055,.093),0.);
  }
  if((jointId==6||jointId==7||jointId==3||jointId==4)&&c.r>c.b+.16){
    bool foot=jointId>5;
    // Unwrap around the outside of the limb so the branches curl over the knuckles.
    float x=p.x-(foot?.865:1.285);
    float z=p.z-(foot?-.08:1.143);
    float a=atan(z,x)-(foot?.942:.35);
    vec2 q=vec2(a*(foot?.63:.429),p.y-(foot?1.055:1.876));
    float r=foot?.426:.36;
    float band=length(q)-r;
    float fork=abs(abs(q.x)-max(0.,.655*(-q.y)));
    float ray=max(min(abs(q.x),fork)-.066,q.y+.225);
    paint(c,min(band,ray),cream,.8);
    paint(c,length(q)-r*.51,vec3(.805,.147,.206),.08);
    vec2 spot=vec2(abs(q.x),q.y)/r;
    paint(c,length(spot-vec2(.47,.56))-.135,amber,.7);
    paint(c,length(spot-vec2(.53,-.51))-.117,amber,.7);
  }
}
// Paint the uninterrupted skin in bind space, before its vertices move.
// Positive z points towards the head. The two forefeet stand at different depths.
void temporal(inout vec4 c){
  vec3 p=vec3(abs(rest.x),rest.yz);
  vec3 cyan=vec3(.47,.86,.99);
  float h=p.y;
  vec2 q=p.zy;
  c.rgb*=.82+.18*smoothstep(.24,.86,p.x);
  if(h<.9)return;
  if(h>2.8){
    float r=lineDist(q,vec2(1.78,4.07),vec2(1.343,3.416));
    r=min(r,lineDist(q,vec2(1.343,3.416),vec2(1.17,3.047)));
    float width=.066+.039*max(0.,1.-abs(h-3.28)*4.5);
    paint(c,r-width*clamp((h-3.05)*5.,0.,1.),cyan,.69);
    return;
  }
  if(p.z< -1.68&&p.x<.65){
    float r=lineDist(q,vec2(-1.73,2.026),vec2(-2.587,1.847));
    r=min(r,lineDist(q,vec2(-2.587,1.847),vec2(-3.217,1.906)));
    r=min(r,lineDist(q,vec2(-3.217,1.906),vec2(-3.681,2.111)));
    r=min(r,lineDist(q,vec2(-3.681,2.111),vec2(-4.091,2.445)));
    float tip=smoothstep(3.547,3.974,-p.z);
    float fade=smoothstep(1.735,2.231,-p.z);
    paint(c,r-(.056+.127*tip)*fade,cyan,.63);
  }
  if(p.x<mix(.97,.455,smoothstep(1.35,2.64,h)))return;
  float stride=rest.x<0.?1.:0.;
  float t=clamp(1.-h*.5,0.,1.);
  float z=p.z-mix(-.361,.641,stride)*t;
  vec2 thigh=vec2(z,h);
  float rear=lineDist(thigh,vec2(-1.052,2.214),vec2(-1.744,1.016));
  float width=.05+.101*max(0.,1.-abs(h-1.332)*3.82);
  float tip=clamp((h-1.016)*4.,0.,1.);
  float stem=lineDist(thigh,vec2(-1.052,2.214),vec2(-.91,2.778));
  float fork=lineDist(thigh,vec2(-1.052,2.214),vec2(-.367,1.934));
  float edge=min(rear-width*tip,stem-.073);
  edge=min(edge,fork-.078*clamp((-z-.355)*1.84,0.,1.));
  edge-=.119*pow(max(0.,1.-length(thigh-vec2(-1.052,2.214))*2.58),1.55);
  float frontZ=p.z-mix(.117,.612,stride)*t-stride*.303*sin(3.14159*t);
  float fore=lineDist(vec2(frontZ,h),vec2(1.079,2.415),vec2(1.361,1.001));
  float foreWidth=.056+.103*max(0.,1.-abs(h-1.32)*3.32);
  paint(c,min(edge,fore-foreWidth*tip),cyan,.73);
}
// Palkia carries longitudinal position, angle from the spine and distance
// into the thigh in the vertex color. Bands follow the bent skin in all poses.
void spatial(inout vec4 c){
  float t=c.r*24.,arc=c.g*6.,leg=c.b;
  vec3 p=vec3(abs(rest.x),rest.yz);
  vec3 ivory=vec3(.966,.91,.98),slate=vec3(.46,.424,.528),pink=vec3(.725,.312,.569);
  c=vec4(ivory,.39);
  if(t<9.1){
    float band=5.51-.81*smoothstep(2.,9.,t);
    paint(c,band-arc,pink*.8,.3);
    float width=.29*(1.-smoothstep(4.,6.32,t));
    if(t<6.32)paint(c,abs(arc-3.04)-width,pink,.4);
    return;
  }
  if(leg>.85&&p.y<1.01){
    float z=p.z-(rest.x<0.?.86:-.257);
    float heel=.15-.91*p.y;
    paint(c,z-heel,pink*.72,.29);
    float x=p.x-1.194;
    if(z>-.12)paint(c,abs(abs(x)-.183)-.009,vec3(.596,.479,.591),.36);
    return;
  }
  if(t<13.8){
    float belt=abs(p.x-.463)-.084;
    float middle=p.x-.087;
    float edge=min(middle,belt);
    float back=3.93-arc;
    paint(c,max(edge,max(back,leg-.42)),pink,.41);
    paint(c,max(abs(leg-.352)-.102,max(1.12-arc,abs(t-11.22)-1.19)),pink,.33);
    float underside=mix(4.7,5.86,smoothstep(9.22,10.64,t));
    paint(c,max(t-10.72,underside-arc),pink*.8,.3);
    c.rgb=mix(c.rgb,slate,smoothstep(12.34,12.55,t)*(1.-smoothstep(.06,.32,leg)));
    return;
  }
  vec2 q=p.zy;
  float plate=smoothstep(14.31,14.48,t);
  c.rgb=mix(slate,ivory,plate);
  float rim=abs(t-14.53)-.16;
  if(t<15.)paint(c,rim,pink*.64,.26);
  vec2 apex=vec2(1.986,4.037);
  float slash=lineDist(q,apex,vec2(.973,3.104));
  float top=lineDist(q,apex,vec2(.772,3.784));
  float chevron=lineDist(q,vec2(.973,3.104),vec2(1.267,2.769));
  float w=.076*(1.-smoothstep(1.51,1.996,p.z));
  float d=min(min(slash-w,top-w*.92),chevron-.075);
  if(t>15.&&p.z>.71)paint(c,d,pink,.44);
}
vec4 material(vec4 tint){
  if(jointId==-2){spatial(tint);return tint;}
  if(jointId==-1){temporal(tint);return tint;}
  if(aquatic<0.)return tint;
  vec3 p=vec3(abs(rest.x),rest.y,rest.z);
  if(aquatic>.5)ocean(tint,p);else lava(tint,p);
  return tint;
}`
