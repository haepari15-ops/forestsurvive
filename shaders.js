/* 모든 재질은 하나의 커스텀 셰이더(KIND 로 분기)를 공유: 절차적 질감 + 범프 + 달빛 PBR 근사 + 환경반사 + 손전등 + 발전기 조명 + 안개 + ACES */
const NOISE=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(7.1,3.3);a*=.5;}return s;}`;

const VS=`uniform float uTime;uniform vec3 uCamP;varying vec3 vW,vN;varying vec2 vUv;
void main(){vUv=uv;mat4 m=modelMatrix;
#ifdef USE_INSTANCING
m=m*instanceMatrix;
#endif
vec4 w=m*vec4(position,1.);
#if KIND==9
vec3 lp=position;lp.x*=(1.-uv.y*.85);w=m*vec4(lp,1.);
vec2 gb=uCamP.xz+mod(instanceMatrix[3].xz-uCamP.xz+35.,70.)-35.;
w.xz+=gb-instanceMatrix[3].xz;
w.y*=1.-smoothstep(24.,34.,length(w.xz-uCamP.xz));
w.xz+=vec2(sin(uTime*1.6+w.x*.7+w.z*.5),cos(uTime*1.3+w.z*.6))*.12*uv.y*uv.y;
#endif
#if KIND==2
w.xz+=vec2(sin(uTime*1.3+w.x*.21+w.z*.17),cos(uTime*1.1+w.z*.23))*.05*max(w.y-3.,0.);
#endif
vW=w.xyz;vN=normalize(mat3(m)*normal);
#if KIND==9
vN=normalize(mix(vN,vec3(0.,1.,0.),.6));
#endif
gl_Position=projectionMatrix*viewMatrix*w;}`;

const FS=`uniform float uTime,uFl,uFogD,uAmb;uniform vec3 uMoon,uCamP,uLP,uLD,uFogC,uCol;
uniform vec4 uGL[5];uniform vec3 uGC[5];uniform sampler2D uSM;uniform mat4 uSMat;uniform float uSMon;
varying vec3 vW,vN;varying vec2 vUv;
${NOISE}
vec3 skyc(vec3 d){float m=max(dot(d,uMoon),0.);vec3 c=mix(vec3(.02,.035,.08),vec3(.003,.008,.03),clamp(d.y,0.,1.));
c+=vec3(.5,.65,1.)*(pow(m,30.)*.35+pow(m,600.)*6.);return c;}
float shadowf(vec3 N){vec4 sc=uSMat*vec4(vW+N*.07,1.);vec3 p=sc.xyz*.5+.5;
 if(p.z>1.)return 1.;float e=smoothstep(0.,.06,min(min(p.x,1.-p.x),min(p.y,1.-p.y)));if(e<=0.)return 1.;
 float s=0.;float ts=1./2048.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float d=texture2D(uSM,p.xy+vec2(float(x),float(y))*ts).r;s+=(p.z-.0005>d)?0.:1.;}
 return mix(1.,s/9.,e);}
struct M{float h;vec3 a;float r;float f0;float bump;vec3 e;};
M surf(){M m;m.e=vec3(0.);m.f0=.03;m.r=.7;m.bump=0.;m.h=0.;m.a=uCol;
#if KIND==0  /* 숲 바닥: 흙+풀+낙엽+물웅덩이 */
 vec2 p=vW.xz;float n1=fbm(p*.6),n2=fbm(p*5.),n3=vn(p*40.);
 m.h=n1*.5+n2*.25+n3*.06;
 float g=smoothstep(.35,.6,fbm(p*.08+3.));
 m.a=mix(vec3(.11,.08,.055),vec3(.045,.10,.03),g)*(.6+.8*n2);
 m.a=mix(m.a,vec3(.15,.07,.03),smoothstep(.62,.8,vn(p*3.))*.7);m.a*=.7+.6*n3;
 float w=smoothstep(.62,.7,fbm(p*.15+9.));m.r=mix(.85,.1,w);m.f0=mix(.02,.06,w);m.a*=1.-.5*w;m.h*=1.-w*.9;m.bump=.35;
#elif KIND==1 /* 나무껍질: 갈라진 골 + 이끼 */
 vec2 p=vec2(vUv.x*18.,vW.y*1.3);float r=fbm(p*vec2(1.,.35)+vn(p)*.8);
 m.h=1.-abs(r*2.-1.);m.a=mix(vec3(.05,.035,.025),vec3(.17,.13,.095),r)*(.5+m.h);
 m.a=mix(m.a,vec3(.03,.08,.02),smoothstep(.55,.72,fbm(vW.xz*2.+vW.y*.3))*.8);m.r=.9;m.bump=.5;
#elif KIND==2 /* 나뭇잎 */
 float n=fbm(vW.xz*3.+vW.y*2.1);m.h=n;m.a=mix(vec3(.015,.05,.02),vec3(.07,.14,.04),n)*(.35+.65*smoothstep(0.,11.,vW.y));m.r=.65;m.bump=.3;
#elif KIND==3 /* 금속: 스크래치 + 녹 + 환경반사 */
 float n=fbm(vW.xy*9.+vW.zz*5.);float rust=smoothstep(.45,.75,fbm(vW.xz*3.+vW.y*2.));
 m.a=mix(uCol,vec3(.25,.09,.03),rust);m.f0=mix(.6,.05,rust);m.r=clamp(mix(.28,.8,rust)+n*.25,0.,1.);m.h=n*.3;m.bump=.15;
#elif KIND==4 /* 괴물 피부: 핏줄 맥동 + 젖은 광택 */
 float v=1.-abs(fbm(vW.xy*6.+vW.zz*4.+uTime*.02)*2.-1.);float vein=smoothstep(.9,.98,v);
 m.a=mix(uCol,vec3(.3,.02,.04),vein*.8)*(.75+.5*fbm(vW.xz*20.+vW.y*20.));m.h=fbm(vW.xy*14.+vW.zz*9.)*.4;
 m.r=.3;m.f0=.05;m.bump=.2;m.e=vec3(.5,0.,.02)*vein*(.5+.5*sin(uTime*3.));
#elif KIND==5 /* 천: 직조 패턴 */
 float wv=sin(vW.y*120.)*.5+sin((vW.x+vW.z)*120.)*.5;m.h=wv*.3+fbm(vW.xy*30.+vW.zz*30.)*.4;
 m.a=uCol*(.65+.6*fbm(vW.xy*25.+vW.zz*25.));m.r=.92;m.bump=.3;
#elif KIND==6 /* 목재: 나뭇결 */
 float gr=sin((vW.y*6.+fbm(vW.xz*3.+vW.y*.5)*6.)*6.28)*.5+.5;
 m.a=mix(uCol*.5,uCol*1.3,gr)*(.8+.4*fbm(vW.xz*40.));m.h=gr*.3;m.r=.7;m.bump=.3;
#elif KIND==7 /* 발광체 */
 m.a=vec3(0.);m.e=uCol*(1.2+.3*sin(uTime*4.));
#elif KIND==9 /* 풀잎 */
 float hh=h21(floor(vW.xz*2.7));m.a=mix(vec3(.008,.025,.008),vec3(.05,.15,.035),vUv.y)*(.6+.8*hh);m.r=.55;m.f0=.04;
#else /* 8: 사람 피부/뼈 */
 m.a=uCol*(.8+.4*fbm(vW.xz*18.+vW.y*18.));m.r=.5;m.f0=.04;m.h=fbm(vW.xy*30.)*.2;m.bump=.1;
#endif
return m;}
void main(){
 vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
 M m=surf();
#if KIND!=7
 if(m.bump>0.){vec3 dpx=dFdx(vW),dpy=dFdy(vW);float hx=dFdx(m.h),hy=dFdy(m.h);
  vec3 r1=cross(dpy,N),r2=cross(N,dpx);float det=dot(dpx,r1);vec3 gr=sign(det)*(hx*r1+hy*r2);N=normalize(abs(det)*N-m.bump*gr);}
#endif
 vec3 V=normalize(uCamP-vW);float nv=max(dot(N,V),0.);
 float F=m.f0+(1.-m.f0)*pow(1.-nv,5.);float sm=(uSMon>0.)?shadowf(N):1.;float ndl=max(dot(N,uMoon),0.)*sm;
 vec3 mc=vec3(.5,.62,1.)*1.25;
 vec3 hemi=mix(vec3(.012,.015,.012),vec3(.035,.06,.12),N.y*.5+.5)*uAmb;
 vec3 col=m.a*(mc*ndl+hemi*2.);
 float sh=mix(220.,10.,m.r);
 col+=mc*pow(max(dot(N,normalize(uMoon+V)),0.),sh)*(sh+8.)/25.*F*ndl*(1.-m.r*.5);
 col+=skyc(reflect(-V,N))*F*(1.-m.r)*1.2;
 col+=vec3(.15,.25,.5)*pow(1.-nv,3.)*.15*(1.-m.r*.4);
#if KIND==2||KIND==9
 col+=m.a*mc*sm**pow(max(dot(-V,uMoon),0.),3.)*1.4*(1.-ndl*.5);
#endif
 if(uFl>0.){vec3 Ld=uLP-vW;float d=length(Ld);vec3 l=Ld/d;float sp=smoothstep(.80,.93,dot(-l,uLD));
  float at=1./(1.+.03*d+.006*d*d);float df=max(dot(N,l),0.);vec3 fc=vec3(1.,.88,.65)*uFl*sp*at*2.6;
  col+=m.a*fc*df+fc*pow(max(dot(N,normalize(l+V)),0.),sh)*(sh+8.)/25.*F*df;}
 for(int i=0;i<5;i++){vec3 Ld=uGL[i].xyz-vW;float d=length(Ld);float at=uGL[i].w/(1.+.12*d*d);
  col+=(m.a*max(dot(N,Ld/d),0.)+.01)*uGC[i]*at*1.4;}
 col+=m.e;
 float dist=length(uCamP-vW);float f=1.-exp(-pow(dist*uFogD,1.5));
 vec3 fc2=uFogC+vec3(.3,.4,.7)*pow(max(dot(-V,uMoon),0.),6.)*.05;
 col=mix(col,fc2,f);
 col*=1.1;col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14);col=pow(col,vec3(1./2.2));
 col+=(h21(gl_FragCoord.xy+uTime)-.5)/200.;
 gl_FragColor=vec4(col,1.);}`;

/* 하늘: 별 / 보름달(분화구+후광) / 달빛에 물든 구름 */
const SKY_VS=`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`;
const SKY_FS=`uniform float uTime;uniform vec3 uMoon,uFogC;varying vec3 vD;${NOISE}
void main(){vec3 d=normalize(vD);
 vec3 c=mix(vec3(.03,.05,.1),vec3(.002,.006,.02),pow(clamp(d.y,0.,1.),.5));if(d.y<0.)c=uFogC;
 float h=fract(sin(dot(floor(d*220.),vec3(12.9898,78.233,37.719)))*43758.5453);
 c+=vec3(.8,.9,1.)*step(.9965,h)*(.6+.4*sin(uTime*3.+h*50.))*smoothstep(0.,.2,d.y);
 float m=dot(d,uMoon);
 c+=vec3(.5,.65,1.)*(pow(max(m,0.),60.)*.25+pow(max(m,0.),1200.)*1.5);
 float disk=smoothstep(.99955,.99975,m);c=mix(c,vec3(.9,.93,1.)*(.75+.35*fbm(d.xy*180.+d.zz*100.))*1.8,disk);
 if(d.y>0.){vec2 uv=d.xz/(d.y+.25)*1.2+vec2(uTime*.01,0.);float cl=fbm(uv*1.5);float k=smoothstep(.5,.8,cl);
  float lit=pow(max(m,0.),4.);c=mix(c,vec3(.02,.03,.05)+vec3(.3,.4,.6)*lit*(1.-cl*.5),k*.8*smoothstep(0.,.15,d.y));}
 c=pow(c*1.1,vec3(1./2.2));gl_FragColor=vec4(c,1.);}`;
