/** The rare signs in the sky, for the shader that paints it. `fate`: which one, how much of it shows, how far it is, and its time.
    `fateAt`: where in the picture it stands, how large the picture lets it be, and one more number of its story. It needs `random` and `soft`. */
export const signSky=`
uniform vec4 fate,fateAt;
float mist(vec2 p){return soft(p)*.55+soft(p*2.13+7.)*.28+soft(p*4.37+3.)*.17;}
/** Points of light that do not swim with the picture. */
float dots(vec2 p,float k,float many){vec2 g=p*k,i=floor(g);float s=random(i),d=length(fract(g)-.3-.4*vec2(random(i+3.),random(i+5.)));return step(1.-many,s)*smoothstep(.1,.0,d)*(.62+.38*sin(fate.w*1.7+s*90.));}
/** A round world of stone: \`p\` counts in its radius, and \`sun\` is where the light comes from. */
vec3 moon(vec2 p,vec3 land,vec3 sea,vec3 sun,float grain_){
  float z=sqrt(max(0.,1.-dot(p,p)));vec2 q=p*(1.+.3*(1.-z));
  vec3 c=mix(land,sea,smoothstep(.4,.62,mist(q*1.55+grain_)));c*=.86+.28*mist(q*7.+grain_);
  for(int i=0;i<3;i++){
    float k=2.3+float(i)*3.7;vec2 g=q*k+float(i)*5.3+grain_+.16*vec2(mist(q*9.),mist(q*9.+4.)),id=floor(g),o=vec2(random(id),random(id+9.))*.5+.25;float dice=random(id+4.),r=.05+.17*dice*dice,d=length(fract(g)-o),on=step(.62,random(id+2.))*(.4+.6*random(id+6.));
    // The side towards the sun is dark inside and bright outside.
    float slope=dot(normalize(fract(g)-o+.0001),normalize(sun.xy+.001))*smoothstep(r*1.5,r,d)*smoothstep(r*.35,r,d);c*=1.+on*(.34*slope*(d<r?-1.:1.)-.1*smoothstep(r,r*.4,d));
  }
  float lit=clamp(dot(vec3(p,z),normalize(sun))*1.2+.04,0.,1.);
  return c*(.1+.95*lit);
}
/** Nine worlds, each with a face of its own. */
vec4 world_(int i,vec2 p,vec3 sun){
  float l=dot(p,p);vec4 c=vec4(0.);
  if(l<1.){
    float z=sqrt(1.-l),lit=clamp(dot(vec3(p,z),normalize(sun))*1.15+.06,0.,1.),n=mist(p*2.6+float(i)*4.),band=sin(p.y*(i==4?17.:i==5?13.:6.)+n*2.6);vec3 a,b;
    if(i==0){a=vec3(.62,.58,.55);b=vec3(.36,.33,.33);}else if(i==1){a=vec3(1.,.88,.62);b=vec3(.86,.6,.34);}
    else if(i==2){a=vec3(.16,.42,.86);b=vec3(.2,.56,.3);}else if(i==3){a=vec3(.92,.42,.22);b=vec3(.55,.2,.13);}
    else if(i==4){a=vec3(.96,.82,.62);b=vec3(.68,.4,.25);}else if(i==5){a=vec3(.98,.88,.62);b=vec3(.78,.62,.4);}
    else if(i==6){a=vec3(.6,.93,.95);b=vec3(.42,.78,.86);}else if(i==7){a=vec3(.26,.42,.98);b=vec3(.16,.22,.72);}
    else{a=vec3(.86,.78,.72);b=vec3(.5,.36,.34);}
    float k=i==4||i==5?.5+.5*band:i==1||i>5&&i<8?.5+.35*band:smoothstep(.42,.6,n);vec3 t=mix(a,b,k);
    if(i==2)t=mix(t,vec3(1.),smoothstep(.55,.72,mist(p*3.4+vec2(fate.w*.05,9.))));
    if(i==4)t=mix(t,vec3(.82,.28,.18),smoothstep(.2,.12,length((p-vec2(.28,-.3))*vec2(1.,1.8))));
    c=vec4(t*(.08+1.*lit)+a*pow(1.-z,3.)*.35*lit,smoothstep(1.,.94,l));
  }
  if(i==5){
    vec2 q=vec2(p.x*.94+p.y*.34,(p.y*.94-p.x*.34)*3.6);float r=length(q),ring=smoothstep(1.32,1.4,r)*smoothstep(2.28,2.2,r)*(.55+.45*sin(r*26.))*(1.-.8*smoothstep(.03,.0,abs(r-1.86)));
    if(q.y<0.||l>1.)c=mix(c,vec4(.95,.84,.62,1.),ring*.85);
  }
  return c;
}
float size_(int i){return i==0?.0125:i==1?.018:i==2?.02:i==3?.016:i==4?.044:i==5?.034:i==6?.026:i==7?.025:.011;}
vec3 signed_(vec3 sky,vec2 at){
  float show=fate.y,go=fate.z,t=fate.w,more=fateAt.w,k=fateAt.z;vec2 p=(at-fateAt.xy)*vec2(aspect,1.)/k,wide=vec2(aspect/k*.5,0.);
  if(fate.x==1.){
    // A river of light from one side of the night to the other. What it carries falls.
    vec2 q=vec2(p.x*.92+p.y*.39,p.y*.92-p.x*.39);float bend=.07*sin(q.x*3.1+t*.05)+.03*sin(q.x*7.-t*.07),d=(q.y-bend)*4.6,m=mist(q*vec2(3.2,5.)+vec2(t*.03,0.)),n=mist(q*vec2(8.,11.)-t*.02);
    float band=exp(-d*d)*(.35+1.1*m)*(1.-.55*smoothstep(.45,.7,n)*exp(-d*d*4.));
    vec3 c=mix(sky,vec3(.03,.045,.15),.8*show);
    c+=mix(vec3(.2,.42,.95),mix(vec3(.55,.95,1.),vec3(.8,.62,1.),smoothstep(-.6,.6,q.x)),m)*band*.85*show;
    c+=vec3(.86,.95,1.)*(dots(p,26.,.32)+dots(p+4.,54.,.3)*.7+dots(p+9.,90.,.35)*step(abs(d),1.5)*.8)*show;
    return c;
  }
  if(fate.x==2.){
    float r=.165*(1.+.0*go),l=length(p)/r;vec3 c=mix(sky,mix(vec3(.24,.03,.05),vec3(.06,.01,.035),smoothstep(0.,.9,length(p))),.8*show);
    c+=vec3(1.,.16,.07)*(exp(-max(0.,l-1.)*1.25)*.62+exp(-max(0.,l-1.)*.35)*.16)*show*step(1.,l);
    if(l<1.02)c=mix(c,moon(p/r,vec3(1.05,.36,.2),vec3(.5,.075,.06),vec3(-.25,.35,1.),3.)*1.12+vec3(.5,.06,.03)*pow(l,5.),smoothstep(1.02,.985,l)*show);
    // Thin clouds go across it.
    float m=mist(vec2(p.x*2.1-t*.035,p.y*9.)),n=mist(vec2(p.x*3.4+t*.02,p.y*15.+5.)),veil=smoothstep(.52,.78,m*.7+n*.4);
    return mix(c,mix(vec3(.1,.012,.03),vec3(.52,.07,.06),exp(-l*.6)),veil*.72*show);
  }
  if(fate.x==3.){
    // \`go\` 0 is the first touch, .5 the moment in which it is complete, 1 the last touch.
    float r=.088,off=(go-.5)*4.3;vec2 way=normalize(vec2(.93,.36)),q=p/r,o=q-way*off;float l=length(q),d=length(o),hid=1.-min(1.,abs(off)/2.),full=smoothstep(.16,.035,abs(off)),a=atan(q.y,q.x);
    vec3 c=mix(sky,mix(vec3(.05,.07,.17),vec3(.012,.016,.05),smoothstep(0.,.8,length(p))),show*smoothstep(.45,1.,hid)*.94);
    // All around the horizon it is evening.
    c=mix(c,mix(vec3(.86,.36,.2),vec3(.36,.2,.34),smoothstep(.1,.46,at.y)),show*full*.6*smoothstep(.56,.0,at.y));
    float glare=(1.-full)*show;c+=vec3(1.,.9,.68)*(exp(-max(0.,l-1.)*1.5)*.75+exp(-max(0.,l-1.)*.32)*.3)*glare*(1.-.75*hid*hid);
    if(l<1.&&d>1.)c=mix(c,vec3(1.,.98,.88)*1.15,smoothstep(1.,.96,l)*smoothstep(1.,1.04,d)*show);
    if(d<1.)c=mix(c,vec3(.012,.014,.035),smoothstep(1.,.97,d)*show*max(smoothstep(1.12,.98,l),full));
    if(full>0.){
      float ray=mist(vec2(a*2.6+3.,l*.35-t*.03))*.65+mist(vec2(a*8.,l*.5+t*.02))*.45,long_=1.+1.1*pow(abs(cos(a-.35)),3.),out_=max(0.,d-1.);
      c+=(vec3(.86,.92,1.)*exp(-out_*1.6/long_)*ray*1.25+vec3(1.,.97,.93)*exp(-out_*9.)*.95+vec3(1.,.25,.42)*smoothstep(.62,.8,mist(vec2(a*6.,2.)))*exp(-out_*13.)*1.1)*step(1.,d)*full*show;
      c+=vec3(.9,.95,1.)*(dots(p,20.,.2)+dots(p+4.,44.,.18)*.6)*full*show*step(1.4,d);
    }
    // The last and the first point of the sun: a diamond on a ring.
    float gem_=smoothstep(.035,.075,abs(off))*smoothstep(.36,.1,abs(off));vec2 g=q+way*sign(off);float s=length(g);
    c+=vec3(1.,.97,.9)*(exp(-s*4.2)*1.6+exp(-abs(g.x)*16.)*exp(-abs(g.y)*1.6)*.7+exp(-abs(g.y)*16.)*exp(-abs(g.x)*1.2)*.9)*gem_*show;
    return c;
  }
  if(fate.x==4.){
    vec3 c=mix(sky,mix(vec3(.13,.17,.4),vec3(.03,.04,.14),smoothstep(-.2,.6,p.y)),.82*show);float side=min(.36,wide.x*.62);
    vec2 a=p-vec2(-side,mix(-.62,.02,smoothstep(0.,.42,go))),b=p-vec2(side*.92,mix(-.62,.045,smoothstep(.3,.8,go)));float la=length(a)/.13,lb=length(b)/.088;
    c+=(dots(p,24.,.24)+dots(p+4.,50.,.22)*.6)*vec3(.9,.95,1.)*show*step(1.,la)*step(1.,lb);
    c+=(vec3(1.,.95,.82)*(exp(-max(0.,la-1.)*1.7)*.5+exp(-max(0.,la-1.)*.42)*.17)*step(1.,la)+vec3(.36,.66,1.)*(exp(-max(0.,lb-1.)*1.5)*.6+exp(-max(0.,lb-1.)*.36)*.2)*step(1.,lb))*show;
    // Where the light of the two crosses, a pale bow stands between them.
    float bow=abs(length(p-vec2(0.,-.18))-.4);c+=mix(vec3(1.,.9,.72),vec3(.5,.72,1.),smoothstep(-.25,.25,p.x))*exp(-bow*bow*2600.)*.42*show*smoothstep(.72,1.,go)*smoothstep(-.12,.1,p.y+.18);
    if(la<1.02)c=mix(c,moon(a/.13,vec3(1.04,1.,.9),vec3(.62,.63,.68),vec3(-.4,.35,.9),11.),smoothstep(1.02,.985,la)*show);
    if(lb<1.02)c=mix(c,moon(b/.088,vec3(.5,.78,1.12),vec3(.2,.34,.8),vec3(-.5,.3,.85),23.)+vec3(.05,.12,.3),smoothstep(1.02,.98,lb)*show);
    float veil=smoothstep(.6,.86,mist(vec2(p.x*1.7+t*.02,p.y*8.+2.)));return mix(c,vec3(.36,.44,.74),veil*.3*show);
  }
  if(fate.x==5.){
    float half_=min(wide.x*.86,.86);vec2 along=normalize(vec2(1.,.17)),up=vec2(-along.y,along.x);
    vec3 c=mix(sky,mix(vec3(.12,.07,.27),vec3(.02,.02,.09),smoothstep(-.1,.6,length(p))),.86*show);
    float m=mist(p*2.4+t*.01);c+=mix(vec3(.3,.16,.55),vec3(.1,.36,.55),m)*smoothstep(.45,.85,m)*.4*show;
    c+=(dots(p,24.,.3)+dots(p+4.,52.,.3)*.7)*vec3(.92,.95,1.)*show;
    // The line on which they come to stand, and the sun at its lower end.
    float line_=dot(p,up),far=dot(p,along),ok=smoothstep(.72,1.,go);
    c+=vec3(1.,.84,.5)*(exp(-abs(line_)*170.)*.85+exp(-abs(line_)*34.)*(.12+.42*more))*ok*show*smoothstep(-half_-.14,-half_,far)*smoothstep(half_+.3,half_*.7,far);
    vec2 s=p+along*(half_+.045);c+=vec3(1.,.85,.52)*(exp(-length(s)*17.)*1.7+exp(-length(s)*4.4)*.42)*show*smoothstep(.0,.35,go);
    for(int i=0;i<9;i++){
      float f=float(i),r=size_(i)*(1.+.35*more*exp(-abs(fract(t*.24)*9.-f)*1.4)),w=1.-smoothstep(f*.05,.52+f*.05,go),ang=f*2.39+t*(.11-.008*f);
      vec2 spot=along*half_*(-1.+2.*(f+.75)/9.6),stray=vec2(cos(ang)*half_*(.35+.075*f),sin(ang)*.2+.03*sin(f*5.)),q=(p-mix(spot,stray,w*w*(3.-2.*w)))/r;
      vec4 b=world_(i,q,vec3(-along*1.,.7));c+=b.rgb*0.+vec3(.95,.85,.7)*exp(-max(0.,length(q)-1.)*2.2)*.16*show*step(1.,length(q))*ok;c=mix(c,b.rgb,b.a*show*smoothstep(f*.03,.12+f*.03,go+.02));
    }
    return c;
  }
  if(fate.x==6.){
    // From one side to the other the sky has come apart, and another one looks in.
    float zig=.055*(abs(fract(p.x*1.7+.2)-.5)*4.-1.)+.03*(abs(fract(p.x*4.3+.6)-.5)*4.-1.)+.05*(soft(vec2(p.x*2.2,4.))-.5),x=p.x/max(.1,wide.x*1.05),reach=smoothstep(0.,.35,go*1.35-abs(x)),open=go*.135*reach*(.5+.9*soft(vec2(p.x*3.6,1.5)))*sqrt(max(0.,1.-.55*x*x)),d=abs(p.y-zig-.04*p.x)-open;
    vec3 c=mix(sky,mix(vec3(.2,.13,.36),vec3(.07,.05,.18),smoothstep(-.1,.5,p.y)),.72*show);
    // Around it the sky is glass with cracks in it. Each piece shows a little of its own light.
    vec2 g=vec2(p.x*.86+p.y*.5,p.y*.86-p.x*.5)*vec2(4.3,9.6)+.35*vec2(soft(p*6.),soft(p*6.+5.)),id=floor(g);float a=9.,b=9.;vec2 who=id;
    for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 n=id+vec2(i,j),v=n+vec2(random(n),random(n+3.))-g;float e=dot(v,v);if(e<a){b=a;a=e;who=n;}else if(e<b)b=e;}
    float thin=.035+.05*soft(p*9.),crack=smoothstep(thin,.0,sqrt(b)-sqrt(a)),near=exp(-max(0.,d)*10.)*reach;
    c+=(random(who)-.4)*vec3(.24,.18,.4)*near*show+vec3(.85,.75,1.)*crack*near*near*.8*show;
    if(open>.001&&d<0.){
      vec2 q=p*1.6+vec2(t*.012,0.);float m=mist(q*2.2),n=mist(q*5.+m*2.),deep_=smoothstep(0.,-.06,d);
      vec3 in_=mix(vec3(.04,.02,.12),mix(vec3(.86,.22,.68),vec3(.15,.62,.86),smoothstep(-.5,.5,p.x+.6*(m-.5))),smoothstep(.36,.8,n*.75+m*.35));
      in_+=vec3(1.,.8,.72)*smoothstep(.72,1.05,m*n*1.9)*.42+vec3(1.)*(dots(q,24.,.4)+dots(q+4.,50.,.4)*.7);
      vec2 s=q-vec2(.42,.1);float arm=sin(atan(s.y*2.2,s.x)*2.-7.*log(length(s*vec2(1.,2.2))+.03)+t*.08);in_+=vec3(.75,.8,1.)*exp(-length(s*vec2(1.,2.2))*8.)*(.42+.45*arm);
      c=mix(c,in_*(.55+.45*deep_),show);
    }
    c+=(vec3(1.,.93,1.)*exp(-abs(d)*130.)*.95+vec3(.72,.42,1.)*exp(-abs(d)*22.)*.42)*reach*smoothstep(0.,.012,open+.004*reach)*show;
    return c;
  }
  // The last day: a stone as large as the island falls out of a sky that burns.
  float broken=clamp(more,0.,1.),dawn=clamp(more-1.,0.,1.);vec2 from_=normalize(vec2(.62,.78));float m=mist(p*vec2(2.2,3.4)+vec2(t*.04,-t*.02)),n=mist(p*vec2(5.,8.)+m*2.-t*.05),l=length(p);
  vec3 fire=mix(vec3(.075,.012,.02),mix(vec3(.62,.12,.035),vec3(1.,.5,.12),smoothstep(.62,.95,n)),smoothstep(.42,.86,m*.7+n*.42));
  fire+=vec3(1.,.36,.1)*exp(-l*2.7)*(.25+.6*go);
  vec3 morning=mix(vec3(1.,.72,.42),vec3(.4,.62,.95),smoothstep(-.25,.55,p.y))+vec3(1.,.8,.5)*smoothstep(.5,.9,mist(vec2(atan(p.x,p.y+.9)*7.,t*.06)))*.28*exp(-l*.7);
  vec3 c=mix(sky,mix(fire,morning,dawn),show*mix(.94,.8,dawn));
  float r=.045+.2*go*go,ex=1.+broken*1.9;vec2 q=p/(r*ex);float a=length(q);
  if(broken<1.){
    // Behind it a mane of fire streams back to where it came from.
    float tail=dot(q,from_),wide_=abs(dot(q,vec2(-from_.y,from_.x))),flame=mist(vec2(wide_*2.4,tail*.9-t*1.6))*1.1;
    float mane=smoothstep(1.5+.12*tail,.2,wide_+flame*.55)*smoothstep(-.5,.8,tail)*exp(-max(0.,tail-.6)*.42);c+=mix(vec3(1.,.28,.05),vec3(1.,.86,.5),mane*flame)*mane*1.15*show*(1.-broken);
    c+=vec3(1.,.45,.14)*exp(-max(0.,a-1.)*2.1)*.85*show*(1.-broken);
    // The stone itself. When it breaks, its pieces drift apart and go out.
    vec2 bent=q*(1.+.25*a*a)+.34*vec2(mist(q*2.3)-.5,mist(q*2.3+6.)-.5)+.1*vec2(mist(q*8.)-.5,mist(q*8.+3.)-.5),g=bent*vec2(2.5,3.1)+7.,id=floor(g);float e1=9.,e2=9.;vec2 who=id;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 k_=id+vec2(i,j),v=k_+vec2(random(k_+1.),random(k_+6.))-g;float e=dot(v,v);if(e<e1){e2=e1;e1=e;who=k_;}else if(e<e2)e2=e;}
    float seam=sqrt(e2)-sqrt(e1),body=smoothstep(1.02,.97,a+.05*(mist(q*4.)-.5))*step(broken*.72,seam+random(who)*.3*(1.-broken)+.0001)*step(broken,.25+random(who+2.));
    vec3 rock=moon(clamp(q,-.99,.99)/max(1.,a),vec3(.42,.3,.27),vec3(.14,.09,.1),vec3(-.6,-.5,.55),5.);
    // Its crust: plates with ridges, and fire where they part, here wide and there almost closed.
    float ridge=1.-abs(mist(bent*4.6)*2.-1.),heat=smoothstep(.32,.7,mist(bent*1.7+vec2(0.,t*.05))),gape=.02+.13*heat;
    rock=rock*(.5+.75*ridge)*mix(.75,1.2,random(who));rock=mix(rock,mix(vec3(.85,.16,.03),vec3(1.,.74,.3),smoothstep(gape,.0,seam)),smoothstep(gape*1.5,gape*.3,seam)*(.35+.65*heat));
    rock+=vec3(1.,.3,.06)*heat*exp(-seam*7.)*.45*(1.+.25*sin(t*2.+who.x))+vec3(1.,.52,.18)*pow(min(1.,a),5.)*.75;
    c=mix(c,rock,body*show);
  }
  float flash=exp(-pow((broken-.12)*9.,2.))*step(.001,broken)*(1.-dawn);
  c+=vec3(1.,.93,.8)*flash*(1.1*exp(-l*1.3)+.35)*show;
  float wave=abs(l-broken*1.4);c+=vec3(1.,.82,.5)*exp(-wave*wave*260.)*(1.-broken)*step(.001,broken)*show;
  return c;
}`
