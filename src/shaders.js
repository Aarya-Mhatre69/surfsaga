const GL_HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const NOISE = `
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);
 return mix(mix(mix(h31(i),h31(i+e.yxx),f.x),mix(h31(i+e.xyx),h31(i+e.yyx),f.x),f.y),mix(mix(h31(i+e.xxy),h31(i+e.yxy),f.x),mix(h31(i+e.xyy),h31(i+e.yyy),f.x),f.y),f.z);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
`;
// Shared world: sky lookup, wave shape, the wave's own shadow, haze
const COMMON = `
uniform float uT,uXL,uXR,uH0,uFlow; uniform vec3 uCam,uL; uniform sampler2D uTab,uSky;
uniform vec3 uSC,uPA,uDe,uMi,uTe;uniform vec4 uFx;                 // sun, fill light, three water tints, (aurora, snow, wetsuit, -)
#define SUNC uSC
#define GW (uSC/5.2)
vec3 skyLod(vec3 d,float l){vec2 u=vec2(atan(d.z,d.x)*.15915494+.5,sqrt(clamp(d.y,0.,1.)));return textureLod(uSky,u,l).rgb;}
float ramp(float d){return d<0.?pow(smoothstep(-75.,0.,d),1.6):1.+smoothstep(38.,95.,d);}
float bOf(float x){float b=max(ramp(uXL-x),ramp(x-uXR));return clamp(b+.09*sin(x*.05+uT*.4)*sin(x*.017-.3)+.05,0.,2.);}
float far0(float x){return smoothstep(60.,240.,max(uXL-x,x-uXR));}
float Hx(float x){return uH0*(1.-.90*far0(x))*(1.+.07*sin(x*.011+1.)+.035*sin(x*.027+uT*.05)+.013*sin(x*.083+uT*.2)+.008*sin(x*.19-uT*.3));}
float waveLit(vec3 p){if(p.z<=0.)return 1.;float t=p.z/-uL.z,x=p.x+uL.x*t,b=bOf(x);
 return smoothstep(-1.5,1.5+t*.04,p.y+uL.y*t-Hx(x)*(.98-.4*smoothstep(1.1,2.,b)));}
vec3 haze(vec3 c,vec3 p,float k){vec3 d=p-uCam;float r=length(d);d/=r;vec3 h=skyLod(normalize(vec3(d.x,.035,d.z)),4.);
 return mix(c,h,(1.-exp(-r*k))*.92);}
`;
const VS_FULL = GL_HEAD + `out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0,1);}`;

// ---------- bakes ----------
const FS_WAVETEX = GL_HEAD + NOISE + `in vec2 vUv;out vec4 o;
void main(){float h=0.,A=0.;vec2 g=vec2(0);vec2 wv=vUv+.004*vec2(sin(vUv.y*25.1327),cos(vUv.x*18.8496));
 for(int i=0;i<110;i++){float f=float(i),r=pow(h21(vec2(f,3.7)),1.5),m=2.+44.*r,a=(h21(vec2(f,9.1))-.5)*3.6;
  vec2 k=floor(vec2(sin(a),cos(a))*m+.5);float K=length(k);if(K<1.)continue;float amp=pow(K,-1.55),ph=6.2831853*(dot(k,wv)+h21(vec2(f,5.5)));
  float s=sin(ph),e=exp(s-1.);h+=amp*e;g+=amp*e*cos(ph)*6.2831853*k;A+=amp;}
 o=vec4((h/A-.466)*2.6+.5,g*.021,1);}`;
const FS_NOISETEX = GL_HEAD + `in vec2 vUv;out vec4 o;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p,float P){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
#define H(a) h(mod(i+a,P)+P*1.7)
 return mix(mix(H(vec2(0)),H(vec2(1,0)),f.x),mix(H(vec2(0,1)),H(vec2(1)),f.x),f.y);}
float fb(vec2 u,float P){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(u*P,P);P*=2.;a*=.52;}return s;}
float wo(vec2 u,float P){vec2 p=u*P,i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=vec2(x,y),q=mod(i+c,P);
 vec2 r=c+vec2(h(q+3.1),h(q+17.7))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
void main(){vec2 w=vec2(fb(vUv+.31,5.),fb(vUv+.77,5.))*.16;float l1=wo(vUv+w,9.),l2=wo(vUv+w*1.3+.2,23.),l3=wo(vUv+w,51.);
 float lace=max(max(1.-l1*2.6,(1.-l2*2.4)*.86),(1.-l3*2.)*.66);
 o=vec4(fb(vUv,6.),clamp(lace,0.,1.),fb(vUv+.5,24.),1.-abs(2.*fb(vUv+w,9.)-1.));}`;
// curtains of light: a few warped ribbons seen from below, green at the foot, violet at the top
const AURORA = `
vec3 aurora(vec3 d,float t){if(d.y<.015)return vec3(0);vec3 s=vec3(0);float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
 for(int i=0;i<22;i++){float h=(float(i)+j)/22.;vec2 p=d.xz*(1.+h*.55)/(d.y+.16);p=mat2(.82,.57,-.57,.82)*p;
  float w=p.y*1.05+1.5*vn(vec2(p.x*.42+t*.012,3.))+.55*vn(vec2(p.x*1.25-t*.03,9.));float r=abs(fract(w*.5)-.5)*2.;
  float k=exp(-r*r*46.)*(.35+.9*vn(vec2(p.x*5.5+t*.22,floor(w*.5)*7.)))*smoothstep(.25,.62,vn(vec2(p.x*.5+t*.02,floor(w*.5)*3.+1.)));
  s+=k*mix(vec3(.08,1.,.42),vec3(.50,.16,.95),smoothstep(.12,.85,h))*exp(-h*2.1)*smoothstep(0.,.05,h+.02);}
 return s*.115*smoothstep(.015,.14,d.y);}
`;
const FS_SKY = GL_HEAD + NOISE + AURORA + `in vec2 vUv;out vec4 o;uniform vec3 uL,uZen,uMid,uHa,uHb,uGl,uCS,uCA;uniform float uCov,uAur;
float R=2.2e6;float alt(float y,float t){return y*t+t*t/(2.*R);}
float den(vec3 p,float a,bool hi){float h=(a-900.)/2700.;if(h<0.||h>1.)return 0.;vec2 q=p.xz*1.55e-4+vec2(3.7,9.2);
 float c=vn(q)*.6+vn(q*2.3+5.)*.28+vn(q*5.1)*.12;float r=length(p.xz);float sa=max(dot(p.xz/max(r,1.),normalize(uL.xz)),0.);c=(c-.615+uCov+.085*smoothstep(9000.,26000.,r)-.24*pow(sa,5.)*smoothstep(34000.,14000.,r)-.24*smoothstep(10000.,3500.,r))*5.;
 float d=min(c,.95)-pow(h,.8)*1.05;if(d<-.05)return 0.;d*=smoothstep(0.,.04,h);
 vec3 s=p/1150.;float b=0.,A=.5;int n=hi?5:3;for(int i=0;i<n;i++){b+=A*abs(2.*vn3(s)-1.);s=s*2.13+4.1;A*=.5;}
 d-=b*.95-.13;return clamp(d*14.,0.,1.);}
void main(){float el=vUv.y*vUv.y,az=(vUv.x-.5)*6.2831853,ce=sqrt(1.-el*el);vec3 d=vec3(cos(az)*ce,el,sin(az)*ce);
 float sd=max(dot(d,uL),0.),hz=max(dot(normalize(d.xz),normalize(uL.xz))*.5+.5,0.);
 vec3 zen=uZen,mid=uMid,hor=mix(uHa,uHb,pow(hz,2.2));
 vec3 c=mix(mid,zen,smoothstep(.1,.7,el));c=mix(hor,c,1.-exp(-el*mix(9.,4.6,pow(hz,3.))));
 c+=uGl*(pow(sd,6.)*.36+pow(sd,40.)*.7+pow(sd,350.)*2.);
 if(el>.02){vec2 q=d.xz/(el+.12);q=mat2(.86,.5,-.5,.86)*q;q+=.35*vec2(fbm(q*1.2),fbm(q*1.2+9.));float ci=fbm(q*vec2(.8,5.5)+2.);ci=smoothstep(.54,.88,ci)*smoothstep(.42,.62,fbm(q*.9+20.))*smoothstep(.03,.16,el);
  c=mix(c,uCS*.32*(1.05+pow(sd,8.)*2.),ci*.30);}
 float g=6.2831853*0.;float t0,t1;{float y=el;t0=R*(-y+sqrt(y*y+2.*900./R));t1=R*(-y+sqrt(y*y+2.*3600./R));}t1=min(t1,62000.);
 float A0=0.;if(t0<60000.){vec4 A=vec4(0);float J=h21(gl_FragCoord.xy);for(float s=0.;s<3.;s++){float N=120.,dt=(t1-t0)/N,T=1.;vec3 L=vec3(0);float t=t0+dt*(s+J)/3.;float ph=mix(.55,1.9,pow(sd,5.));float tm=0.,wm=0.;
  for(float i=0.;i<N;i++){vec3 p=d*t;float a=alt(el,t),x=den(p,a,true);
   if(x>.005){float sh=0.,l=70.;for(int k=0;k<6;k++){vec3 q=p+uL*l;sh+=den(q,a+uL.y*l,false)*l*.75;l*=1.75;}
    float e=x*.0052,h=clamp((a-900.)/2700.,0.,1.);float be=exp(-sh*.0042)*.75+exp(-sh*.0010)*.25;
    vec3 S=uCS*be*ph+mix(vec3(.17,.22,.34),vec3(.44,.54,.72),h)*.80*uCA;
    float tr=exp(-e*dt);L+=T*(1.-tr)*S;tm+=T*(1.-tr)*t;wm+=T*(1.-tr);T*=tr;if(T<.01)break;}
   t+=dt;}
  float far=wm>0.?1.-exp(-(tm/wm)*3.1e-5):0.;vec3 cc=L/max(1.-T,1e-3);cc=mix(cc,hor*1.03,far*.85);A+=vec4(cc*(1.-T),1.-T);}A0=A.a/3.;c=c*(1.-A0)+A.rgb/3.;}
 c=mix(hor,c,smoothstep(-.004,.035,el));float tr=1.-A0;if(uAur>0.)c+=aurora(d,0.)*uAur*.75*tr;o=vec4(c,tr);}`;
// Na Pali style spurs: a cliff line pushed out to sea along ridges and pulled back in gullies
const FS_HEIGHT = GL_HEAD + NOISE + `in vec2 vUv;out vec4 o;
float rg(float x){return 1.-abs(2.*fract(x)-1.);}
void main(){float X=(vUv.x-.5)*7000.,Z=vUv.y*1300.;float w=(vn(vec2(X,Z)/170.)-.5)*110.+(vn(vec2(X,Z)/46.+9.)-.5)*44.;
 float pk=250.+230.*vn(vec2(X/520.,3.))+110.*vn(vec2(X/170.,8.));pk*=smoothstep(3300.,1500.,abs(X+250.))*(.45+.55*smoothstep(2600.,900.,abs(X+500.)));
 float c1=X/430.+.45*vn(vec2(X/600.,1.))+w*.0012,c2=X/139.+.8*vn(vec2(X/300.,5.))+w*.004,c3=X/47.+w*.014+Z*.002;
 float r1=rg(c1),r2=rg(c2),r3=rg(c3);float push=230.*(1.-r1)+(130.+60.*vn(vec2(floor(c2),2.)))*(1.-r2)+70.*(1.-r3)+15.*(1.-rg(X/19.+w*.03));
 float t=(Z-45.-push)/(300.+90.*vn(vec2(X/210.,14.)));float rise=clamp(t,0.,1.);rise=rise<.22?rise*rise*1.9:.092+(rise-.22)*1.164;
 float crest=pk*(.80+.20*r1+.10*r2);float h=crest*rise;h=min(h,crest*(1.-.35*max(0.,t-1.)));
 float bench=2.2*smoothstep(0.,24.,Z)+7.*smoothstep(26.,60.,Z)*(.6+.8*vn(vec2(X,Z)/19.));
 h=max(h,0.)+bench*smoothstep(3450.,3000.,abs(X));h+=(fbm(vec2(X,Z)/36.)-.5)*16.*smoothstep(.0,.3,rise);
 h-=8.*smoothstep(3000.,3450.,abs(X));o=vec4(h,r1*r2,r3,rise);}`;
const FS_TERRBAKE = GL_HEAD + NOISE + `in vec2 vUv;out vec4 o;uniform sampler2D uH;uniform vec3 uL;
float H(vec2 u){return textureLod(uH,u,0.).r;}
void main(){vec2 S=vec2(7000,1300),e=1.5/vec2(textureSize(uH,0));float h=H(vUv);
 vec3 n=normalize(vec3(-(H(vUv+vec2(e.x,0))-H(vUv-vec2(e.x,0)))/(2.*e.x*S.x),1.,-(H(vUv+vec2(0,e.y))-H(vUv-vec2(0,e.y)))/(2.*e.y*S.y)));
 float sh=1.;for(float i=1.;i<48.;i++){float t=i*i*.55+4.;vec2 u=vUv+uL.xz*t/S;if(u.y<0.)break;sh=min(sh,smoothstep(-.07,.05,(h+uL.y*t-H(u)+2.)/t));}
 float ao=0.;for(float i=0.;i<24.;i++){float a=i*2.4,r=6.+i*i*.42;vec2 u=vUv+vec2(cos(a),sin(a))*r/S;ao+=clamp((H(u)-h)/r,-.2,1.4);}
 ao=exp(-max(ao/24.,0.)*2.1);o=vec4(n.xz*.5+.5,sh,ao);}`;

// ---------- ocean ----------
const VS_OCEAN = GL_HEAD + COMMON + `layout(location=0)in vec2 a;uniform mat4 uVP;uniform vec2 uZ;uniform sampler2D uNoise;
out vec3 vP,vN,vTx,vTd;out float vS,vB,vQ,vH;
float swell(float x,float z){float t=uT;return .34*sin(x*.083+z*.11+t*1.1)+.22*sin(-x*.17+z*.13+t*1.5+1.3)+.13*sin(x*.31+z*.22+t*2.1+4.)+.08*sin(-x*.23+z*.51+t*2.7+2.);}
vec4 P(float x,float q){float qc=clamp(q,0.,1.),b=bOf(x);vec4 r=textureLod(uTab,vec2((qc*511.+.5)/512.,(b*.5*64.+.5)/65.),0.);
 float ex=q>1.?(q-1.)*60.:q<0.?q*60.:0.;float c=qc*21.;float m=mix(1.,.16,smoothstep(3.,6.,c)*(1.-smoothstep(16.5,19.5,c)));
 vec3 p=vec3(x,r.y*Hx(x),r.x+ex);p.y+=swell(x,p.z)*m;
 float bk=smoothstep(-75.,-210.,p.z);                               // the sets still rolling in behind
 if(bk>0.){float z=p.z+uT*4.+14.*sin(x*.011)+9.*sin(x*.023+2.),e=exp(1.6*(sin(z*.052)-1.)),f=exp(1.4*(sin(z*.021+x*.004+1.)-1.));
  p.y+=bk*(4.6*e*(.35+.65*sin(x*.013+z*.004)*sin(x*.013+z*.004))+3.2*f+.6*sin(x*.06+z*.09)+.5*sin(x*.11-z*.07+uT));}
 float fw=smoothstep(1.3,1.6,b)*smoothstep(4.5,6.,c)*(1.-smoothstep(11.,19.,c));
 if(fw>0.){vec2 w=vec2(x,r.z+uT*uFlow);float n=textureLod(uNoise,w/31.,0.).r*1.5+textureLod(uNoise,w/11.+uT*.03,0.).r*.7*exp(-abs(a.x)/90.)-.65-.35*exp(-abs(a.x)/90.);p.y+=fw*n*3.4;p.z+=fw*n*1.8;}
 float ln=smoothstep(.6,1.,b)*(1.-smoothstep(1.3,1.6,b))*exp(-pow((c-10.)/1.3,2.));if(ln>.01)p.y+=ln*((textureLod(uNoise,vec2(x/29.,uT*.05),0.).r-.45)*5.+(textureLod(uNoise,vec2(x/9.,uT*.09+.4),0.).b-.45)*2.4);
 if(p.z>600.){float s=p.z+22.*sin(x*.013+uT*.2)+9.*sin(x*.041);float n=textureLod(uNoise,vec2(x/260.+uT*.004,.3),0.).r*1.7-.2,m=textureLod(uNoise,vec2(x/37.,uT*.02),0.).r;
  p.y+=(12.*n+5.*(m-.4))*exp(-pow((s-704.)/11.,2.))+(8.*n+4.*(m-.4))*exp(-pow((s-752.)/9.,2.));}
 return vec4(p,r.z+ex);}
void main(){float x=uCam.x+a.x,q=a.y;float e=.0032,X=.35+abs(a.x)*.006;if(q>1.||q<0.)e=.02+abs(q>1.?q-1.:q)*.03;
 vec4 p=P(x,q);vec3 td=P(x,q+e).xyz-P(x,q-e).xyz,tx=P(x+X,q).xyz-P(x-X,q).xyz;
 vTd=normalize(td);vTx=normalize(tx-vTd*dot(tx,vTd));vN=cross(vTd,vTx);vP=p.xyz;vS=p.w;vB=bOf(x);vQ=clamp(q,0.,1.)*21.;vH=p.y/uH0;
 vec3 g=p.xyz;float r=length(g.xz-uCam.xz);g.y-=r*r*2.2e-7;gl_Position=uVP*vec4(g,1);}`;
const SHADOWFN = `uniform sampler2D uShadow;uniform mat4 uSVP;
const vec2 PD[12]=vec2[](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float surferShadow(vec3 p,float bias){vec4 s=uSVP*vec4(p,1);vec3 c=s.xyz*.5+.5;if(any(greaterThan(abs(s.xy),vec2(.98))))return 1.;float r=.0025+.0009*max(0.,(c.z-.5)*30.),a=0.;
 for(int i=0;i<12;i++)a+=step(c.z-bias,textureLod(uShadow,c.xy+PD[i]*r,0.).r);return a/12.;}`;
const FS_OCEAN = GL_HEAD + COMMON + SHADOWFN + `in vec3 vP,vN,vTx,vTd;in float vS,vB,vQ,vH;out vec4 o;uniform sampler2D uWave,uNoise,uFoam;uniform vec2 uPW;uniform float uWet;
vec3 wt(vec2 p){return texture(uWave,p).yzx;}
void main(){vec3 V=uCam-vP;float D=length(V);V/=D;vec3 N0=normalize(vN);
 vec2 w=vec2(vP.x,vS+uT*uFlow);float face=smoothstep(5.,7.,vQ)*(1.-smoothstep(16.5,19.2,vQ)),far=smoothstep(60.,900.,D);
 vec2 dr=vec2(uT*.35,-uT*.5);
 vec3 a=wt((w+dr)/61.),b=wt((w.yx*vec2(1,-1)+dr*1.4)/19.7),c=wt((w+w.yx*.31-dr)/6.3),d=wt((w-dr*.7)/2.1);
 float df=exp(-D/130.),df2=exp(-D/42.);
 vec2 g=a.xy*.17+vec2(-b.y,b.x)*.46*mix(1.,.6,far)+c.xy*.52*df+d.xy*.40*df2+wt((w*mat2(.8,.6,-.6,.8)+dr*.5)/.83).xy*.26*exp(-D/16.);g*=mix(1.25,.80,face);
 vec3 N=normalize(N0-normalize(vTx)*g.x*.55-normalize(vTd)*g.y*.55);if(dot(N,V)<.02)N=normalize(N+V*(.03-dot(N,V)));
 float nv=clamp(dot(N,V),0.,1.);float lit=waveLit(vP),ss=surferShadow(vP+N0*.05,.004);
 float bar=smoothstep(.45,1.,vB)*(1.-smoothstep(1.2,1.6,vB));
 float under=bar*smoothstep(10.2,11.,vQ)*(1.-smoothstep(16.,18.5,vQ));            // inside the tube
 float lip=smoothstep(7.6,8.8,vQ)*(1.-smoothstep(12.6,14.2,vQ));
 float ao=(1.-.12*under)*mix(1.,.55+.45*smoothstep(0.,.35,vH),face*(1.-under)*.9);
 // --- body colour: navy depth, teal where sunlight comes through the thin upper wave
 float dap=texture(uNoise,w/9.+g*.05).r+.6*texture(uNoise,w/2.9-g*.06).r;dap=smoothstep(.50,1.08,dap);float dp2=smoothstep(.30,.72,c.z*.55+b.z*.25+d.z*.20);
 float up=clamp(N0.y,0.,1.);vec3 amb=skyLod(vec3(0,1,0),8.)*.9+skyLod(normalize(vec3(N.x,.35,N.z)),8.)*.35;vec3 amw=mix(vec3(dot(amb,vec3(.3,.5,.2))),amb,.25);
 vec3 deep=uDe,mid=uMi;
 vec3 body=mix(deep,mid,mix(.22,.62,lit)*mix(.55,1.,up)+.16*(b.z-.4)+.10*(c.z-.4)*df)*amw*ao*2.7;
 float th=smoothstep(.26,1.10,vH+.06*(dap-.5)+.07*(dp2-.5));float bk=clamp(dot(N0,-uL)*.9+.35,0.,1.);
 float sss=th*bk*step(0.,vP.z)*(1.-smoothstep(1.2,1.7,vB));sss=max(sss,lip*bar*.95*(.35+.65*bk));
 vec3 teal=mix(vec3(.0,.085,.135),vec3(.004,.30,.325),th*th);teal=mix(teal,vec3(.10,.78,.62),lip*bar);teal*=uTe;
 body+=teal*sss*mix(.66+.42*dap,1.,lip*bar*.7)*mix(.45+1.0*dp2,1.,lip*bar*.5)*1.15;
 body+=vec3(.01,.30,.32)*uTe*(1.-face)*smoothstep(.15,1.2,vP.y)*lit*pow(clamp(dot(-V,uL),0.,1.),2.)*.35*step(vP.z,-20.);
 body+=vec3(.001,.040,.052)*uPA*under;body*=mix(1.,.36+.64*ss,1.-.5*sss);
 // --- reflection + sun
 float F=.02+.98*pow(1.-nv,5.);F*=mix(.55,.34,far)*mix(1.,.55,face);vec3 R=reflect(-V,N);R.y=abs(R.y)+.02;R=normalize(R);
 float selfo=mix(1.,.30,face*smoothstep(.0,.6,-R.z)*(1.-smoothstep(.7,1.,vH)));
 vec3 refl=skyLod(R,mix(5.,6.5,far))*selfo*(1.-.8*under);refl=mix(refl,mix(vec3(.05,.10,.055),vec3(.30,.36,.42),uFx.y)*uPA,smoothstep(.16,.05,R.y)*smoothstep(.35,.8,R.z)*.7);
 vec3 h=normalize(V+uL);float nh=max(dot(N,h),0.),ro=mix(.17,.34,far),a2=ro*ro*ro*ro,dn=nh*nh*(a2-1.)+1.;float nl=max(dot(N,uL),0.);
 float sp=a2/(3.14159*dn*dn)*nl*(.02+.98*pow(1.-max(dot(V,h),0.),5.))/(4.*max(nl*nv,.05)+.05);
 vec3 col=mix(body,refl,F)+SUNC*min(sp,1.6)*lit*ss*.95;
 float gl=.8*pow(clamp(dot(normalize(-V.xz),normalize(uL.xz)),0.,1.),3.)*lit*(1.-face);                    // broad warm glitter toward the sun
 col+=GW*gl*smoothstep(.02,.26,dot(N-N0,uL)+.10*(c.z-.4)*df)*.85*ss;
 // --- foam
 float lace=texture(uNoise,w/13.+g*.02).g*.62+texture(uNoise,w/4.3+g*.03).g*.38,fine=texture(uNoise,w/2.1).b;
 vec2 sw=vec2(vP.x*.070+.9*(texture(uNoise,w/47.).r-.5),vS*.012+uT*uFlow*.012);
 float st=texture(uNoise,sw*vec2(.33,.6)).r*.72+texture(uNoise,sw*vec2(1.4,1.1)+.4).b*.28+.09*(texture(uNoise,vec2(vP.x*.35,vS*.03+uT*uFlow*.03)).b-.5);
 float streak=smoothstep(.535,.71,st+.05*(fine-.5))*face*smoothstep(.16,.62,vH+.25*(st-.5));streak*=.62+.38*lace;
 float cov=streak*smoothstep(.40,.78,lace+.25*fine)*.62;lace=max(lace,.42*texture(uNoise,w/5.3+.2).r);float cl=texture(uNoise,w/17.).r*.6+texture(uNoise,w/5.3+.2).r*.4;
 float crest=smoothstep(5.6,6.6,vQ)*(1.-smoothstep(7.2,9.4,vQ))*(.30+.6*smoothstep(.1,.6,vB));cov=max(cov,crest*(1.-far0(vP.x))*smoothstep(.28,.66,lace+.3*fine));
 float thr=smoothstep(.55,1.,vB)*smoothstep(6.,8.,vQ)*(1.-smoothstep(10.2,11.2,vQ));cov=max(cov,thr*smoothstep(.34,.70,lace*.45+st*.5+cl*.35)*.92);
 float frg=bar*smoothstep(9.0,10.1,vQ+.7*(cl-.5))*(1.-smoothstep(10.6,11.6,vQ+.8*(lace-.5)));cov=max(cov,frg*(.65+.35*lace));cov=max(cov,bar*smoothstep(8.3,10.1,vQ+.9*(cl-.5))*(1.-smoothstep(11.4,12.6,vQ))*(.42+.58*lace));
 float ww=smoothstep(1.16,1.5,vB)*smoothstep(4.,6.5,vQ)*(1.-smoothstep(17.6,19.6,vQ+1.8*(lace-.5)));cov=max(cov,ww*(1.-far0(vP.x))*smoothstep(.20,.62,cl+.45*lace+.25*(vB-1.4)));
 float curlIn=smoothstep(1.04,1.26,vB)*(1.-smoothstep(1.3,1.6,vB))*smoothstep(13.,15.,vQ)*(1.-smoothstep(18.,20.,vQ));cov=max(cov,curlIn*smoothstep(.42,.86,lace+.2)*.75);
 float trail=smoothstep(1.25,2.,vB)*smoothstep(-95.,-6.,vP.z)*step(vP.z,3.)+smoothstep(1.2,1.8,vB)*step(3.,vP.z)*smoothstep(64.,26.,vP.z);trail*=1.-far0(vP.x);{float tq=clamp(trail*1.15+1.5*(cl-.52),0.,1.)*trail;cov=max(cov,smoothstep(1.05-.72*tq,1.40-.55*tq,lace+.28*fine)*min(1.,tq*1.8));}
 float op=(1.-face)*smoothstep(.60,.78,texture(uNoise,w/120.).r*.62+texture(uNoise,w/33.+.3).r*.5);cov=max(cov,op*smoothstep(.66,1.0,lace*.8+.45*fine)*.6);cov*=1.-far0(vP.x)*smoothstep(34.,18.,abs(vP.z));
 float bcap=smoothstep(-90.,-180.,vP.z)*smoothstep(3.4,6.5,vP.y);cov=max(cov,bcap*smoothstep(.55,.9,lace+.2*fine)*.6);
 float sz=vP.z+22.*sin(vP.x*.013+uT*.2)+9.*sin(vP.x*.041);float surf=max(smoothstep(738.,775.,sz),smoothstep(660.,690.,sz)*(1.-.45*smoothstep(712.,738.,sz)));cov=max(cov,surf*smoothstep(.12,.5,lace+.25*sin(sz*.09-uT*.8)+.12));
 float band=smoothstep(560.,600.,sz)*(1.-smoothstep(606.,640.,sz))*smoothstep(.45,.6,texture(uNoise,vec2(vP.x/900.,.2)).r);cov=max(cov,band*smoothstep(.3,.7,lace+.15));
 float aer=0.;vec2 dl=abs(fract((w-uPW)/128.+.5)-.5)*128.;if(max(dl.x,dl.y)<60.&&D<90.){vec4 f=texture(uFoam,w/128.+g*.0012);aer=f.g;
  float l2=texture(uNoise,w/5.1+g*.03+.37).g*.5+texture(uNoise,w.yx/1.9+g*.05).g*.5;l2=mix(lace,l2,exp(-D/26.));float fo=smoothstep(.10,.62,f.r*1.05-(1.-l2)*1.20+.16*fine);cov=max(cov,fo*.92);}
 col=mix(col,vec3(.02,.56,.60)*uTe*(.50+.80*lit)*mix(.5,1.,ss),clamp(aer*.85,0.,.82));
 col=mix(col,mix(vec3(.03,.40,.44)*uTe,vec3(.01,.13,.16),uFx.w)*(.3+.7*lit),clamp(trail*.42+surf*.4,0.,.6)*(1.-cov));
 vec3 Nf=normalize(N0+vTx*(lace-.5)*.5-vTd*(fine-.5)*.7+N*.4);float wr=clamp(dot(Nf,uL)*.6+.42,0.,1.);
 float thru=pow(clamp(dot(-V,uL),0.,1.),4.);
 vec3 fc=mix(amw,amb,.12)*vec3(1.03,1.05,1.03)*(1.26*ao)+SUNC*(wr*.23+thru*.10)*lit*ss+vec3(.05,.30,.32)*uTe*sss*.6;fc*=(.72+.36*fine+.25*(lace-.5))*mix(.62,1.22,smoothstep(.34,.66,cl));
 fc*=mix(1.,.5+.5*ss,1.);
 cov=clamp(cov,0.,1.);col=mix(col,fc,cov*.96);col+=vec3(.005,.17,.25)*uFx.w*aer*(.15+.85*cov*cov);   // plankton lights up where the board has been

 col=haze(col,vP,1.1e-4+.5e-4*pow(max(dot(-V,uL),0.),4.));o=vec4(col,1);}`;

// ---------- terrain ----------
const VS_TERR = GL_HEAD + `layout(location=0)in vec2 a;uniform mat4 uVP;uniform vec3 uOff,uCam;uniform sampler2D uH;out vec3 vP;out vec2 vU;out vec4 vH;
void main(){vU=a;vH=textureLod(uH,a,0.);vP=vec3((a.x-.5)*7000.,vH.r,a.y*1300.)+uOff;vec3 g=vP;float r=length(g.xz-uCam.xz);g.y-=r*r*2.2e-7;gl_Position=uVP*vec4(g,1);}`;
const FS_TERR = GL_HEAD + NOISE + COMMON + `in vec3 vP;in vec2 vU;in vec4 vH;out vec4 o;uniform sampler2D uBake,uNoise,uH;
void main(){vec4 k=texture(uBake,vU);vec3 n=vec3(k.x*2.-1.,0,k.y*2.-1.);n.y=sqrt(max(1.-dot(n.xz,n.xz),.0));vec2 X=vec2((vU.x-.5)*7000.,vU.y*1300.);vec4 h=texture(uH,vU);
 vec2 e=X+vec2(0,vP.y*.8);float n1=texture(uNoise,e/330.).r,n2=texture(uNoise,e/61.).b,n3=texture(uNoise,e/19.).b,tr=texture(uNoise,e/88.).g;
 vec3 N=normalize(n+vec3(n2-.5,0,n3-.5)*1.1);
 // texture splatting: jungle, grass, moss over basalt, sand
 float slope=1.-n.y;vec3 grass=mix(vec3(.026,.060,.008),vec3(.074,.105,.015),n1*n1*1.9),jung=mix(vec3(.005,.017,.005),vec3(.020,.046,.008),n2);
 vec3 rock=mix(vec3(.030,.027,.020),vec3(.085,.066,.040),n3);
 vec3 al=mix(grass,jung,smoothstep(.40,.62,n2*.6+n1*.35+.22*(1.-h.g)+.18*(1.-smoothstep(.0,.35,h.a))));
 float rk=smoothstep(.62,.90,slope+.34*(n2-.5)+.2*(n1-.5));al=mix(al,mix(rock,grass*.7,.35),rk*.42);
 float sand=smoothstep(3.6,2.2,h.r+2.*(n2-.5));al=mix(al,vec3(.52,.40,.25),sand);
 if(uFx.y>0.){float sn=smoothstep(.70,.36,slope+.55*(n2-.5)+.35*(n3-.5)+.12*(1.-h.g));sn=max(sn,smoothstep(8.,3.,h.r));al=mix(al,mix(rock*.75+.012,vec3(.74,.80,.86),sn),uFx.y);sand*=1.-uFx.y;}
 float nl=max(dot(N,uL),0.);vec3 am=mix(mix(vec3(.26,.46,.27),vec3(.34,.44,.56),uFx.y)*uPA,skyLod(vec3(0,1,0),8.)*1.1,N.y*.5+.5);
 vec3 c=al*(SUNC*1.05*nl*k.z*mix(1.,.72+.5*n3,1.-sand)+am*(k.w*k.w)*1.15+vec3(.02,.06,.06)*uPA*(1.-N.y)*exp(-h.r/50.));
 c+=al*SUNC*.10*pow(1.-max(dot(N,normalize(uCam-vP)),0.),3.)*k.z;
 float m=texture(uNoise,vec2(vP.x*.0009+uT*.001,h.r*.0022)).r;c*=mix(.72,1.12,smoothstep(.2,.6,n1));c=haze(c,vP,.42e-4+.6e-4*exp(-h.r/50.)+.12e-4*m);o=vec4(c,1);}`;
const VS_ISLE = GL_HEAD + NOISE + `uniform mat4 uVP;uniform vec3 uCam;out vec3 vP;out float vK;
const vec4 IS[4]=vec4[](vec4(-3900,-7600,430,250),vec4(2300,-8800,300,170),vec4(4600,-9300,260,95),vec4(-8800,-4200,520,200));
void main(){int q=gl_VertexID/6,c=gl_VertexID%6;int i=q/96;float s=float(q%96);vec4 I=IS[i];vec2 u=vec2(c==1||c==2||c==4?1.:0.,c==2||c==4||c==5?1.:0.);
 if(c==3)u=vec2(0);if(c==4)u=vec2(1,1);if(c==5)u=vec2(0,1);float x=(s+u.x)/96.*2.-1.;vec3 r=normalize(cross(vec3(I.x,0,I.y),vec3(0,1,0)));
 float h=pow(max(0.,1.-pow(abs(x+.15*sin(x*3.+I.z)),1.5)),.9)*(.35+.9*vn(vec2(x*4.+I.z,I.w)))*(.8+.4*vn(vec2(x*17.,I.z)));vK=u.y;
 vP=vec3(uCam.x*.9+I.x,-30.+u.y*(h*I.w*.62+30.),I.y)+r*x*I.z;gl_Position=uVP*vec4(vP-vec3(0,12,0),1);}`;
const FS_ISLE = GL_HEAD + NOISE + COMMON + `in vec3 vP;in float vK;out vec4 o;void main(){float n=fbm(vP.xy/45.);vec3 c=mix(vec3(.03,.045,.05),vec3(.16,.12,.08),n*n*1.5)*uPA;o=vec4(haze(c,vP,1.15e-4),1);}`;
const FS_SKYDRAW = GL_HEAD + NOISE + AURORA + COMMON + `in vec2 vUv;out vec4 o;uniform mat4 uIVP;void main(){vec4 p=uIVP*vec4(vUv*2.-1.,1,1);vec3 d=normalize(p.xyz/p.w-uCam);d.y=max(d.y+.004,0.);d=normalize(d);float s=dot(d,uL);vec4 k=textureLod(uSky,vec2(atan(d.z,d.x)*.15915494+.5,sqrt(d.y)),0.);vec3 c=k.rgb;c+=GW*vec3(1.,1.12,1.28)*smoothstep(.99955,.99985,s)*26.*mix(1.,.45,uFx.x);
 if(uFx.x>0.){float q=k.a*k.a;c+=aurora(d,uT)*uFx.x*q;vec3 g=d*190.,i=floor(g),f=fract(g)-.5;float h=h31(i+7.);vec3 of=(vec3(h31(i+1.),h31(i+2.),h31(i+3.))-.5)*.5;c+=vec3(.8,.9,1.)*step(.985,h)*smoothstep(.16,.0,length(f-of))*(.5+60.*(h-.985))*q*smoothstep(.02,.2,d.y)*(.75+.25*sin(uT*3.+h*900.));}o=vec4(c,1);}`;

// ---------- surfer ----------
const VS_SURF = GL_HEAD + `layout(location=0)in vec3 a;layout(location=1)in vec3 n;layout(location=2)in float m;layout(location=3)in vec4 k;
uniform mat4 uVP,uM,uB[16];uniform float uSkin,uBend;out vec3 vP,vN,vR;flat out int vM;out float vA;
void main(){vec4 p=vec4(a,1);vec3 q=n;if(uSkin>.5){mat4 b=uB[int(k.x)]*k.z+uB[int(k.y)]*(1.-k.z);p=b*p;q=mat3(b)*q;}else p.y-=uBend*p.z*p.z;
 vP=(uM*p).xyz;vN=mat3(uM)*q;vR=a;vM=int(m+.5);vA=k.w;gl_Position=uVP*vec4(vP,1);}`;
const FS_SURF = GL_HEAD + NOISE + COMMON + SHADOWFN + `in vec3 vP,vN,vR;flat in int vM;in float vA;out vec4 o;uniform float uUnder;
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);if(dot(N,V)<0.)N=-N;vec3 al;float gloss=.25,sss=0.;
 if(vM==0){float f=fbm(vR.xy*9.);al=mix(vec3(.45,.245,.155),vec3(.56,.33,.215),f);al*=.94+.12*vn3(vR*90.);al=mix(al,vec3(.50,.19,.14),.25*smoothstep(.03,.0,abs(vR.y-1.6)));
  if(vR.z>.07&&vR.y>1.6&&vR.y<1.7){float ey=min(length((vR.xy-vec2(.034,1.668))*vec2(1.,1.7)),length((vR.xy-vec2(-.034,1.668))*vec2(1.,1.7)));al=mix(vec3(.03,.02,.015),al,smoothstep(.010,.015,ey));al=mix(vec3(.38,.12,.10),al,smoothstep(.004,.009,length((vR.xy-vec2(0,1.607))*vec2(.32,1.))));}
  float dw=smoothstep(.60,.78,vn3(vR*62.));N=normalize(N+(vec3(vn3(vR*48.),vn3(vR*48.+7.),vn3(vR*48.+13.))-.5)*(.07+.05*dw));gloss=.40+.65*dw;sss=.9;}
 else if(vM==1){float s=smoothstep(.47,.53,fbm(vR.xy*vec2(9.,13.)+vR.z*6.));al=mix(vec3(.018,.02,.032),vec3(.48,.07,.05),s*step(abs(vR.x),.3)*.75);al=mix(al,vec3(.75),step(1.028,vR.y)*.7);float cr=vn(vec2(vR.x*24.+vR.y*7.,vR.y*10.+vR.z*17.)),c2=vn(vec2(vR.x*24.+vR.y*7.+.35,vR.y*10.+vR.z*17.+.35));al*=.62+.6*cr;N=normalize(N+vec3(cr-c2,(cr-.5)*.3,c2-cr)*1.3);gloss=.2;}
 else if(vM==2){float az=atan(vR.x,vR.z+.02)+.5*vn(vR.xy*13.)+.25*vn(vR.zy*29.),sr=vn(vec2(az*17.+vR.y*26.,vR.y*11.))*.5+vn(vec2(az*47.,vR.y*23.+3.))*.5;al=mix(vec3(.19,.115,.048),vec3(.58,.42,.21),smoothstep(.15,.85,sr))*(.65+.5*smoothstep(1.60,1.76,vR.y));N=normalize(N+vec3(cos(az),0.,-sin(az))*(sr-.5)*.9);gloss=.35;sss=.25;}
 else if(vM==3){float z=vR.z,x=abs(vR.x);al=mix(vec3(.86,.85,.80),vec3(.90,.20,.07),smoothstep(.08,.85,z));al=mix(al,vec3(.80,.045,.05),smoothstep(-.70,-.80,z));al=mix(al,vec3(.05,.05,.07),(1.-smoothstep(.004,.007,x))*.8);
  al=mix(al,vec3(.95,.62,.15),smoothstep(.02,.0,abs(z-.25-x*1.2))*.9);if(vN.y>0.&&abs(z)<.62)al*=.86+.22*vn(vR.xz*90.);gloss=.9;}
 else if(vM==4){al=vec3(.72,.03,.04);gloss=.7;}
 else if(vM==5){float e=vR.y+.05*sin(vR.z*3.)+.03*vn(vR.xz*6.);al=mix(vec3(.42,.44,.46),vec3(.085,.115,.155),smoothstep(-.10,.10,e));al=mix(vec3(.012),al,smoothstep(.014,.022,length(vec2(vR.z-.93,vR.y-.015))));gloss=1.;}
 else if(vM==6||vM==7){float g=fbm(vR.xz*.9);al=mix(vec3(.60,.62,.62),vec3(.035,.05,.07),smoothstep(-.75,-.25,vR.y+g*.5));if(vR.z>.5&&vR.y<-.2)al*=.72+.28*smoothstep(.2,.5,abs(fract(atan(vR.x,-vR.y)*7.)-.5));if(vM==7)al=mix(vec3(.62),vec3(.05,.07,.09),smoothstep(.35,.7,g));gloss=1.;}
 else if(vM==8){al=vec3(.95,.60,.03);gloss=1.;sss=.6;}
 else if(vM==9){al=vec3(.90,.20,.02);gloss=1.;}
 else if(vM==10){al=vec3(.01);gloss=1.;}
 else if(vM==11){float n=fbm(vR.xz*5.+vR.y*3.),st=vn(vec2(vR.y*26.+n*3.,2.));vec3 g=vec3(vn3(vR*13.),vn3(vR*13.+5.),vn3(vR*13.+9.))-.5;N=normalize(N+g*.38);
  al=mix(vec3(.07,.30,.44),vec3(.43,.53,.60),clamp(smoothstep(-.35,.55,N.y+.7*(n-.5))*.8+.25*st,0.,1.));al=mix(vec3(.03,.36,.46),al,smoothstep(.0,.09,vR.y));gloss=.5;sss=0.;al+=vec3(.0,.05,.07)*(1.-N.y);}
 if(uFx.z>.5&&vM<2&&vR.y<1.485&&abs(vR.x)<.735&&vR.y>.10){float pn=smoothstep(.012,.004,abs(abs(vR.x)-.128-.05*sin(vR.y*3.)))*step(.62,vR.y);al=mix(vec3(.016,.019,.024),vec3(.55,.09,.05),step(1.30,vR.y)*step(abs(vR.x),.30)*.9);al=mix(al,vec3(.004),pn);gloss=.45;sss=0.;}
 float ws=max(waveLit(vP),.0),sh=surferShadow(vP+N*.035,.0022);float lit=mix(.30,1.,ws)*sh;
 float nl=dot(N,uL);vec3 wrap=clamp((nl+vec3(.34,.15,.09)*sss)/(1.+vec3(.34,.15,.09)*sss),0.,1.);
 vec3 sky=skyLod(normalize(vec3(N.x,max(N.y,.12),N.z)),7.);sky=mix(vec3(dot(sky,vec3(.3,.5,.2))),sky,.38);vec3 bounce=vec3(.07,.17,.21)*uPA*(.5+.6*ws);            // light coming back off the water
 vec3 amb=mix(bounce,sky*1.05,N.y*.5+.5)*mix(.45,1.,vA);
 vec3 h=normalize(V+uL);float fr=pow(1.-max(dot(N,V),0.),4.);
 vec3 c=al*(SUNC*wrap*lit*.62+amb)+SUNC*gloss*.10*pow(max(dot(N,h),0.),mix(18.,90.,gloss))*lit+sky*fr*gloss*(vM<3?.22:.35);
 c+=SUNC*(vM<3?.07:.16)*fr*pow(clamp(dot(-V,uL)*.5+.5,0.,1.),2.)*max(ws,.35)*vec3(1.,.8,.6);
 c=mix(c,vec3(.004,.05,.09),uUnder);if(vM==6||vM==7||vM==11)c=haze(c,vP,vM==11?2.4e-4:1.2e-4);o=vec4(c,0.);}`;
const FS_DEPTH = GL_HEAD + `void main(){}`;

// ---------- interactive foam field (water-space, toroidal) ----------
const FS_FOAM = GL_HEAD + `in vec2 vUv;out vec4 o;uniform sampler2D uPrev,uNoise;uniform vec4 uSeg;uniform vec4 uAmt;uniform float uDt;
vec2 wr(vec2 d){return (fract(d/128.+.5)-.5)*128.;}
void main(){vec2 e=1.6/vec2(textureSize(uPrev,0));vec4 c=texture(uPrev,vUv);vec4 n=.25*(texture(uPrev,vUv+vec2(e.x,0))+texture(uPrev,vUv-vec2(e.x,0))+texture(uPrev,vUv+vec2(0,e.y))+texture(uPrev,vUv-vec2(0,e.y)));
 vec4 v=mix(c,max(n,c*.96),.24);v.r=max(0.,v.r*(1.-uDt*.22)-uDt*.03);v.g=max(0.,v.g*(1.-uDt*.55)-uDt*.02);
 vec2 W=vUv*128.,a=wr(W-uSeg.xy),b=wr(uSeg.zw-uSeg.xy);if(max(abs(a.x),abs(a.y))>61.)v=vec4(0);
 float t=clamp(dot(a,b)/max(dot(b,b),1e-5),0.,1.),d=length(a-b*t);float nz=texture(uNoise,W/3.7).b;
 float ww=uAmt.y*(.75+.6*nz);v.r=max(v.r,uAmt.x*smoothstep(ww,ww*.35,d)*(.65+.5*nz));v.g=max(v.g,uAmt.x*smoothstep(ww*1.5,0.,d));
 o=clamp(v,0.,1.2);}`;

// ---------- particles ----------
const VS_PART = GL_HEAD + COMMON + `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec2 c;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 vC;out vec4 vD;out vec3 vP,vL;out float vSz;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vC=q;vec3 v=b.xyz;float ty=c.y;vec3 p=a.xyz;float s=a.w;
 vec3 vd=v*(ty>.5?.0045:.034);float l=length(vd);vec2 sv=vec2(dot(vd,uR),dot(vd,uU));float sl=length(sv);vec2 ax=sl>1e-4?sv/sl:vec2(1,0);
 float st=ty>.5?min(sl,1.1):min(sl,s*.8);float rot=ty>.5?0.:c.x*6.28;vec2 k=ty>.5?q:q;vec2 off=ax*k.x*(s+st)+vec2(-ax.y,ax.x)*k.y*s;
 vP=p+uR*off.x+uU*off.y;gl_Position=uVP*vec4(vP,1);vD=vec4(b.w,c.x,ty,0);vSz=s;
 float lit=waveLit(p);vec3 V=normalize(uCam-p);float ph=pow(clamp(dot(-V,uL),0.,1.),5.);
 vL=mix(vec3(.36,.44,.54),vec3(.48,.55,.62),lit)*uPA+GW*lit*(.72+1.5*ph);}`;
const FS_PART = GL_HEAD + COMMON + `in vec2 vC;in vec4 vD;in vec3 vP,vL;in float vSz;out vec4 o;uniform sampler2D uDepth,uNoise;uniform vec2 uNF;
void main(){float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r,n=uNF.x,f=uNF.y;float zl=n*f/(f-z*(f-n)),zp=n*f/(f-gl_FragCoord.z*(f-n));if(zp>zl)discard;
 float r=dot(vC,vC);if(r>1.)discard;float a=vD.x;
 if(vD.z<.5){vec2 u=vC*.30+vec2(vD.y*7.31,vD.y*3.77);float x=texture(uNoise,u).r*.75+texture(uNoise,u*2.7+uT*.02).b*.42;a*=smoothstep(.36,.86,x*1.15*(1.-r*.55)+.05)*(1.-r)*(1.-r)*1.25;a*=clamp((zl-zp)/(vSz*.8),0.,1.)*smoothstep(.6,3.5,zp);}
 else a*=smoothstep(1.,.2,r)*smoothstep(1.5,4.5,zp);
 if(a<.003)discard;vec3 c=haze(vL*(vD.z>.5?1.25:.86),vP,1.2e-4);a=min(a,1.);o=vec4(c*a,a);}`;

// ---------- post ----------
const FS_BLUR = GL_HEAD + `in vec2 vUv;out vec4 o;uniform sampler2D uC,uDepth;uniform mat4 uIVP,uPVP;uniform float uK,uDtF;uniform float uFl;
void main(){vec4 c0=textureLod(uC,vUv,0.);if(c0.a<.5){o=c0;return;}float z=textureLod(uDepth,vUv,0.).r;vec4 p=uIVP*vec4(vec3(vUv,z)*2.-1.,1);p/=p.w;
 vec3 q=p.xyz;if(z<.99999&&q.y<22.){q+=(q.y>1.8&&q.z>-6.&&q.z<24.)?vec3(0,-.75,.65)*uFl*uDtF:vec3(0,0,uFl*uDtF);}
 vec4 r=uPVP*vec4(q,1);vec2 v=(vUv-(r.xy/r.w*.5+.5))*uK;float l=length(v);v*=min(1.,.026/max(l,1e-5));
 vec3 s=c0.rgb;float w=1.;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 for(int i=0;i<11;i++){float t=(float(i)+j)/11.-.5;vec4 c=textureLod(uC,vUv+v*t,0.);float k=c.a;s+=min(c.rgb,vec3(12.))*k;w+=k;}o=vec4(s/w,1);}`;
const FS_DOWN = GL_HEAD + `in vec2 vUv;out vec4 o;uniform sampler2D uC;uniform float uFirst;void main(){vec2 e=1./vec2(textureSize(uC,0));vec3 s=vec3(0);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=(x==0?2.:1.)*(y==0?2.:1.);vec3 c=textureLod(uC,vUv+vec2(x,y)*e*1.2,0.).rgb;if(uFirst>.5){c=min(c,vec3(9.));c*=smoothstep(.85,2.2,max(c.r,max(c.g,c.b)));}s+=c*w;}o=vec4(s/16.,1);}`;
const FS_UP = GL_HEAD + `in vec2 vUv;out vec4 o;uniform sampler2D uC;void main(){vec2 e=1./vec2(textureSize(uC,0));vec3 s=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=textureLod(uC,vUv+vec2(x,y)*e,0.).rgb*(x==0?2.:1.)*(y==0?2.:1.);o=vec4(s/16.*.72,1);}`;
const FS_FINAL = GL_HEAD + NOISE + `in vec2 vUv;out vec4 o;uniform sampler2D uC,uBloom,uRay;uniform vec3 uSun;uniform float uT,uWet,uAsp,uFade,uExp;
vec2 drops(vec2 u,float n,float sd){vec2 p=u*vec2(uAsp,1.)*n;vec2 i=floor(p),f=fract(p)-.5;float r=h21(i+sd);if(r>.30*uWet)return vec2(0);vec2 c=(vec2(h21(i+sd+3.),h21(i+sd+7.))-.5)*.6;float s=.08+.20*h21(i+sd+11.);vec2 d=f-c;float l=length(d*vec2(1.,.86));return l<s?d/s*(1.-smoothstep(.55,1.,l/s)*.3)*smoothstep(s,s*.7,l):vec2(0);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=vUv;if(uWet>.01){vec2 d=(drops(u,17.,1.)+drops(u,31.,40.)*.7)*smoothstep(.26,.52,length(u-.5));
  float cx=floor(u.x*13.*uAsp),rr=h21(vec2(cx,2.));if(rr<.22*uWet){float x=fract(u.x*13.*uAsp)-.5+.18*sin(u.y*17.+cx);float y0=1.-fract(uT*.10*(.5+rr*3.)+rr*9.);float tl=smoothstep(.07,.0,abs(x))*step(y0,u.y)*smoothstep(y0+.35,y0,u.y);d+=vec2(x*5.,0.)*tl;}
  u-=d*.022*min(uWet*1.5,1.);}
 vec3 c=textureLod(uC,u,0.).rgb;c+=textureLod(uBloom,u,0.).rgb*.06;
 if(uSun.z>0.){vec2 d=(uSun.xy-u)/28.;vec2 p=u+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec3 r=vec3(0);float k=1.;for(int i=0;i<28;i++){r+=max(textureLod(uRay,p,0.).rgb-1.1,0.)*k;p+=d;k*=.955;}c+=r/28.*.20*uSun.z;}
 c*=uExp;c=aces(c);c=pow(c,vec3(1./2.2));
 float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*c*(3.-2.*c),.22);c=mix(vec3(l),c,1.17);c=mix(c,c*vec3(1.03,1.,.96),smoothstep(.45,1.,l));
 vec2 q=vUv-.5;c*=1.-dot(q,q)*.52;c+=(h21(gl_FragCoord.xy+fract(uT)*91.)-.5)*.016;o=vec4(c*uFade,1);}`;
