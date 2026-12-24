/* 渲染：WebGL2 延迟着色。形状、裂缝、流心高度每帧重算，光影按算出来的高度打 */
(function(){
const {NL,NLS,GS,SR,GB,GG}=SIMC;
const COMMON=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
#define NL ${NL}.
#define SR ${SR}
uniform vec4 uShape;uniform vec2 uRot;uniform float uH,uTh;
vec2 S(vec2 s){vec2 p=vec2(uShape.x*s.x*(1.+uShape.z*s.y),uShape.y*s.y);return vec2(p.x*uRot.x-p.y*uRot.y,p.x*uRot.y+p.y*uRot.x);}
vec4 bic(sampler2D t,vec2 uv,float N){vec2 p=uv*N-.5,i=floor(p),f=p-i;vec2 a=f*f,b=a*f;vec2 w0=(1.-3.*f+3.*a-b)/6.,w1=(4.-6.*a+3.*b)/6.,w2=(1.+3.*f+3.*a-3.*b)/6.,w3=b/6.;vec2 g0=w0+w1,g1=w2+w3,h0=(i-.5+w1/g0+0.)/N+0./N,h1=(i+1.5+w3/g1)/N;h0=(i-1.+w1/g0+.5)/N;h1=(i+1.+w3/g1+.5)/N;
return g0.y*(g0.x*texture(t,h0)+g1.x*texture(t,vec2(h1.x,h0.y)))+g1.y*(g0.x*texture(t,vec2(h0.x,h1.y))+g1.x*texture(t,h1));}
vec2 luv(vec2 s){return ((s/SR*.5+.5)*(NL-1.)+.5)/NL;}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.)*.27+vn(p*4.1+3.)*.15+vn(p*8.3)*.08;}
`;
const BODYH=`uniform sampler2D uLat;
#ifdef SHAPE
uniform sampler2D uSha;
vec2 shp(vec2 s){return bic(uSha,s/SR*.5+.5,${GS}.).xy;}
float dome(vec2 s){return uH*sqrt(max(shp(s).x,0.)+.0004);}
#else
float dome(vec2 s){return uH*sqrt(max(1.-dot(s,s),0.)+.0004);}
#endif

float bodyH(vec2 s){vec4 l=bic(uLat,luv(s),NL);return dome(s)*max(.16,1.+l.z-.08*l.w);}
`;
// ---- 果肉
const VS_BODY=COMMON+BODYH+`layout(location=0) in vec2 aS;out vec2 s;
void main(){s=aS;vec2 p=S(s)+bic(uLat,luv(s),NL).xy;gl_Position=vec4(p,.8-1.5*(bodyH(s)-.07),1.);}`;
const GOUT=`layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
uniform float uPx;
`;
const FS_BODY=COMMON+BODYH+GOUT+`in vec2 s;uniform sampler2D uFlesh,uNz;uniform vec3 uFMul,uFAdd;uniform float uFBump;
float lum(vec2 u){return dot(texture(uFlesh,u).rgb,vec3(.4,.5,.1));}
void main(){
#ifdef SHAPE
if(shp(s).y<.004)discard;
#else
if(dot(s,s)>.972)discard;
#endif
float mu=bic(uLat,luv(s),NL).w;
vec2 u=s*.47+.5;u+=mu*.10*vec2(vn(s*5.)-.5,vn(s*5.+9.)-.5);
float e=.006;float h=bodyH(s),hx=bodyH(s+vec2(e,0))-h,hy=bodyH(s+vec2(0,e))-h;vec2 g=vec2(hx,hy)/e;
float t=1./512.;float l=lum(u);vec2 mg=vec2(lum(u+vec2(t,0))-l,lum(u+vec2(0,t))-l)/t*.47;g+=mg*uFBump;
g+=texture(uNz,(s*7.+8.)/16.).xy*1.4/.01*mu*.10;
vec2 dx=dFdx(s),dy=dFdy(s);vec2 G=vec2(dot(dx,g),dot(dy,g))/uPx;G*=min(1.,4./max(length(G),.001));
vec3 a=texture(uFlesh,u).rgb;a=pow(a,vec3(2.2));a=a*uFMul+uFAdd;
G*=min(1.,2.4/max(length(G),.001));o0=vec4(h,G,1.);o1=vec4(sqrt(a),.55);}`;
// ---- 壳：没脱开的跟着软体走，脱开的是刚体
const VS_CELL=COMMON+BODYH+`layout(location=0) in vec2 aS;layout(location=1) in vec2 aC;layout(location=2) in vec2 aI;layout(location=3) in float aB;
uniform sampler2D uCell;out vec2 s;flat out vec2 sc;out float dist;flat out float bk;flat out vec4 A,B,C;
void main(){s=aS;sc=aC;dist=aI.y;bk=aB;int i=int(aI.x+.5);A=texelFetch(uCell,ivec2(i,0),0);B=texelFetch(uCell,ivec2(i,1),0);C=texelFetch(uCell,ivec2(i,2),0);
vec2 p;float h;if(C.x<-.5){gl_Position=vec4(9,9,9,1);return;}
if(A.w<.5){p=S(s)+bic(uLat,luv(s),NL).xy;h=bodyH(s)+uTh;}
else{vec2 r=S(s)-S(aC);float c=cos(A.z),n=sin(A.z);r=vec2(r.x*c-r.y*n,r.x*n+r.y*c);p=A.xy+r/sqrt(1.+B.yz*B.yz*.35);h=B.x+uTh+dot(r,B.yz)-dot(r,r)*.55;}
gl_Position=vec4(p,.8-1.5*h,1.);}`;
const FS_CELL=COMMON+BODYH+GOUT+`in vec2 s;flat in vec2 sc;in float dist;flat in float bk;flat in vec4 A,B,C;uniform sampler2D uSkin;uniform vec4 uSkUv,uSk;uniform vec3 uInner;uniform float uGr;
vec2 suv(vec2 s){return s*uSkUv.xy+uSkUv.zw;}
float lum(vec2 u){return dot(texture(uSkin,u,-.3).rgb,vec3(.3,.6,.1));}
// 碎成渣：片子里再分小块，按碎的程度一块块掉
vec3 shard(vec2 p){vec2 i=floor(p),f=p-i;float a=9.,b=9.;vec2 id=i;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),c=o+.5+.42*(vec2(hash(i+o),hash(i+o+37.3))*2.-1.)-f;float d=dot(c,c);if(d<a){b=a;a=d;id=i+o;}else if(d<b)b=d;}return vec3(sqrt(b)-sqrt(a),hash(id+3.1),hash(id+9.7));}
void main(){float ed=9.;float j=(vn(s*46.)-.5)*.010+(vn(s*130.)-.5)*.004;vec2 sg=vec2(0);float sv=1.;
#ifdef SHAPE
if(shp(s).y<0.)discard;
#endif
if(bk>.5){float gap=.0014+.007*C.x;ed=dist+j-gap;if(ed<0.)discard;}
if(C.y>.03){vec3 q=shard(s*uGr+vec2(vn(s*31.),vn(s*31.+5.))*.7);float t=C.y;if(q.y<t*.62-.10)discard;float e=q.x-t*.20*(.5+q.z);if(e<0.)discard;sg=(vec2(q.y,q.z)-.5)*t*1.3;sv=1.+(q.z-.5)*.35*t;ed=min(ed,e/uGr*1.2);}
float h;vec2 G;vec2 dx=dFdx(s),dy=dFdy(s);
if(A.w<.5){float e=.006;h=bodyH(s);vec2 g=vec2(bodyH(s+vec2(e,0))-h,bodyH(s+vec2(0,e))-h)/e;G=vec2(dot(dx,g),dot(dy,g))/uPx;h+=uTh;}
else{vec2 r=S(s)-S(sc);float c=cos(A.z),n=sin(A.z);r=vec2(r.x*c-r.y*n,r.x*n+r.y*c);h=B.x+uTh+dot(r,B.yz)-dot(r,r)*.55;G=B.yz-r*1.1;}
G*=min(1.,4./max(length(G),.001));
vec2 u=suv(s);float t=1./700.;float l=lum(u);vec2 mg=vec2(lum(u+vec2(t,0))-l,lum(u+vec2(0,t))-l)/t*.47;
vec3 a=pow(texture(uSkin,u,-.4).rgb,vec3(2.2));
vec3 inner=uInner;float mat=.25;a*=uSk.x*sv;G+=sg;
if(bk>.02&&bk<.5){float hl=bk*2.08,wd=.0022+.0030*hl,l=(1.-smoothstep(wd*.4,wd*1.7,dist+j*.55))*smoothstep(.05,.45,hl);a=mix(a,mix(a,uInner,.45)*1.05,hl*.34*(1.-smoothstep(0.,.055,dist))*(.45+.8*vn(s*37.)));a=mix(a,uInner,l*(.16+.38*hl));}
if(B.w>.5){a=inner*(.82+.25*fbm(s*22.));mg=vec2(vn(s*60.)-vn(s*60.+vec2(.2,0)),vn(s*60.)-vn(s*60.+vec2(0,.2)))*1.2;G*=.6;mat=.12;}
G+=vec2(dot(dx,mg),dot(dy,mg))/uPx*uSk.y;
if(ed<8.){float w=uSk.z*.52;float k=1.-smoothstep(0.,w,ed);vec2 de=vec2(dFdx(ed),dFdy(ed))/uPx;float dl=length(de);de=dl>6.?vec2(0):de;G+=de*k*.8;
float lit=dot(de/max(dl,.01),vec2(.63,-.78));float c=smoothstep(w*.8,w*.2,ed)*(.30+.62*smoothstep(-.3,.7,lit));a=mix(a,inner*(.70+.35*vn(s*90.)),c);a*=1.-.42*(1.-smoothstep(0.,w*1.3,ed))*smoothstep(.1,-.7,lit);mat=mix(mat,.12,c);h-=uTh*.6*k*k;}
float wet=C.z;
o0=vec4(h,G,wet);o1=vec4(sqrt(a),mat);}`;
// ================ 一袋多颗：每颗一行数据，外形是一圈 24 个点
const BAG=COMMON+`uniform sampler2D uBer;
vec4 bt(int b,int c){return texelFetch(uBer,ivec2(c,b),0);}
vec4 mapB(int b,vec2 s,out vec4 inf){inf=bt(b,24);float r=length(s),u=atan(s.y,s.x+1e-6)/6.2831853*24.;u=mod(u,24.);float i=floor(u),f=u-i;vec4 w=vec4((1.-f)*(1.-f)*(1.-f),4.-6.*f*f+3.*f*f*f,1.+3.*f+3.*f*f-3.*f*f*f,f*f*f)/6.;int k=int(i);
vec3 n=bt(b,(k+23)%24).xyz*w.x+bt(b,k%24).xyz*w.y+bt(b,(k+1)%24).xyz*w.z+bt(b,(k+2)%24).xyz*w.w;
return vec4(inf.xy+r*n.xy*1.011,mix(inf.z,n.z,smoothstep(0.,.75,r)),inf.w);}
float domeB(vec2 s,float rad){return uH/uShape.x*rad*sqrt(max(1.-dot(s,s),0.)+.002);}
vec2 dDome(vec2 s,float rad){return -s*uH/uShape.x*rad/sqrt(max(1.-dot(s,s),0.)+.012);}
vec3 qrot(vec4 q,vec3 v){vec3 t=2.*cross(-q.xyz,v);return v+q.w*t+cross(-q.xyz,t);}
vec3 nrm(vec2 s,vec4 q){return qrot(q,vec3(s,sqrt(max(1.-dot(s,s),0.))));}
vec3 tri(sampler2D t,vec3 n,vec2 c,float lod){vec3 w=pow(abs(n),vec3(7.));w/=w.x+w.y+w.z;const float k=.215;vec3 r=vec3(0);if(w.z>.03)r+=w.z*textureLod(t,c+n.xy*k,lod).rgb;if(w.x>.03)r+=w.x*textureLod(t,c+n.yz*k,lod).rgb;if(w.y>.03)r+=w.y*textureLod(t,c+n.zx*k,lod).rgb;return r;}
vec2 ctr(float v){return vec2(mod(v,2.),floor(v/2.))*.5+.25;}
float edgeN(vec3 n){return vn(n.xy*13.+n.z*9.);}
`;
const VS_BB=BAG+`layout(location=0) in vec2 aS;out vec2 s;out float m;flat out vec4 I,J,Q;void main(){s=aS;int b=gl_InstanceID;vec4 p=mapB(b,s,I);m=p.z;J=bt(b,25);Q=bt(b,26);gl_Position=vec4(p.xy,.8-1.5*(domeB(s,I.w)*m-.03),1.);}`;
const FS_BB=BAG+GOUT+`in vec2 s;in float m;flat in vec4 I,J,Q;uniform sampler2D uSkin,uFlesh,uNz;uniform vec3 uFMul,uFAdd;uniform float uFBump,uSkB;
float lf(vec2 u){return dot(texture(uFlesh,u).rgb,vec3(.4,.4,.2));}
void main(){float rr=dot(s,s);if(rr>.985)discard;float D=domeB(s,I.w);vec2 dx=dFdx(s),dy=dFdy(s),g=dDome(s,I.w)*m;vec2 G=vec2(dot(dx,g),dot(dy,g))/uPx+D*vec2(dFdx(m),dFdy(m))/uPx;G*=min(1.,3./max(length(G),.001));
vec3 nn=nrm(s,Q);if(rr>.90+.10*edgeN(nn))discard;vec2 cc=ctr(J.x);float ld=max(0.,log2(238.*uPx/I.w)+.1);vec2 uf=s*.36+.5+vec2(J.y-.9,J.x*.03)*.12;const vec3 lw=vec3(.6,.3,.1);float t=.0075,e=1./512.;vec3 sk=tri(uSkin,nn,cc,ld);float l=dot(sk,lw);vec2 gs=vec2(dot(tri(uSkin,nrm(s+vec2(t,0),Q),cc,ld),lw)-l,dot(tri(uSkin,nrm(s+vec2(0,t),Q),cc,ld),lw)-l)/t;float f=lf(uf);vec2 gf=vec2(lf(uf+vec2(e,0))-f,lf(uf+vec2(0,e))-f)/e*.36;
float nz=texture(uNz,(s*2.6+I.xy*0.+vec2(J.x*2.,J.y*5.)+8.)/16.).z;float ex=J.z<=0.?0.:smoothstep(.0,.22,J.z*1.35-.10+(nz-.5)*.9-rr*.22);
vec3 a=pow(sk,vec3(2.2))*J.y*(J.z>0.?.72:1.);vec3 b=pow(texture(uFlesh,uf).rgb,vec3(2.2))*uFMul+uFAdd;a=mix(a,b*mix(1.,.72,J.z),ex);
vec2 mg=mix(gs*uSkB,gf*uFBump,ex);G+=vec2(dot(dx,mg),dot(dy,mg))/uPx;o0=vec4(D*m,G,J.z>0.?.8:.1);o1=vec4(sqrt(a),.55);}`;
const VS_CB=BAG+`layout(location=0) in vec2 aS;layout(location=1) in vec2 aC;layout(location=2) in vec2 aI;layout(location=3) in float aB;
uniform sampler2D uCell;out vec2 s;out float m;out float dist;flat out float bk;flat out vec4 A,B,C,I,J,Q;flat out vec2 sc;
void main(){s=aS;sc=aC;dist=aI.y;bk=aB;int i=int(aI.x+.5);A=texelFetch(uCell,ivec2(i,0),0);B=texelFetch(uCell,ivec2(i,1),0);C=texelFetch(uCell,ivec2(i,2),0);int b=int(C.w+.5);vec4 w=mapB(b,s,I);J=bt(b,25);Q=bt(b,26);m=w.z;
if(C.x<-.5){gl_Position=vec4(9,9,9,1);return;}vec2 p;float h;if(A.w<.5){p=w.xy;h=domeB(s,I.w)*m+uTh;}else{vec2 r=(s-aC)*I.w;float c=cos(A.z),n=sin(A.z);r=vec2(r.x*c-r.y*n,r.x*n+r.y*c);p=A.xy+r/sqrt(1.+B.yz*B.yz*.35);h=B.x+uTh+dot(r,B.yz)-dot(r,r)*1.6;}
gl_Position=vec4(p,.8-1.5*h,1.);}`;
const FS_CB=BAG+GOUT+`in vec2 s;in float m;in float dist;flat in float bk;flat in vec4 A,B,C,I,J,Q;flat in vec2 sc;uniform sampler2D uSkin;uniform vec4 uSk;uniform vec3 uInner,uCandy;
void main(){float ed=9.,j=(vn(s*17.)-.5)*.035+(vn(s*47.)-.5)*.014;if(bk>.5){ed=dist+j-(.005+.018*C.x);if(ed<0.)discard;}vec2 sg=vec2(0);if(C.y>.03){vec2 P=s*10.+vec2(vn(s*13.),vn(s*13.+5.))*.7,i=floor(P),f=P-i;float a=9.,b=9.;vec2 id=i;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),c=o+.5+.42*(vec2(hash(i+o),hash(i+o+37.3))*2.-1.)-f;float d=dot(c,c);if(d<a){b=a;a=d;id=i+o;}else if(d<b)b=d;}float q=hash(id+3.1),e=sqrt(b)-sqrt(a)-C.y*.18;if(q<C.y*.55-.08||e<0.)discard;sg=(vec2(q,hash(id+9.7))-.5)*C.y;}
vec2 dx=dFdx(s),dy=dFdy(s),G;float h;if(A.w<.5){float D=domeB(s,I.w);vec2 g=dDome(s,I.w)*m;G=vec2(dot(dx,g),dot(dy,g))/uPx+D*vec2(dFdx(m),dFdy(m))/uPx;h=D*m+uTh;}
else{vec2 r=(s-sc)*I.w;float c=cos(A.z),n=sin(A.z);r=vec2(r.x*c-r.y*n,r.x*n+r.y*c);h=B.x+uTh+dot(r,B.yz)-dot(r,r)*1.6;G=B.yz-r*3.2;}
G*=min(1.,3./max(length(G),.001));vec3 nn=nrm(s,Q);if(A.w<.5&&dot(s,s)>.90+.10*edgeN(nn))discard;vec2 cc=ctr(J.x);const vec3 lw=vec3(.6,.3,.1);float t=.0075,ld=max(0.,log2(238.*uPx/I.w));vec3 sk=tri(uSkin,nn,cc,ld);float l=dot(sk,lw);vec2 mg=vec2(dot(tri(uSkin,nrm(s+vec2(t,0),Q),cc,ld),lw)-l,dot(tri(uSkin,nrm(s+vec2(0,t),Q),cc,ld),lw)-l)/t;
vec3 a=pow(sk,vec3(2.2))*J.y*uSk.x;float mat=.25;
// 脱开的碎片是薄糖壳：透出糖色，只留一点果皮的印子
if(A.w>.5){a=mix(uCandy*(.75+.5*vn(s*9.)),a,.62);mg*=.6;}if(B.w>.5){a=uInner*.8;mg*=.3;G*=.6;mat=.12;}
G+=vec2(dot(dx,mg),dot(dy,mg))/uPx*uSk.y;
if(bk>.5){float w=uSk.z*1.6,k=1.-smoothstep(0.,w,ed);vec2 de=vec2(dFdx(dist),dFdy(dist))/uPx;G+=de*k*.16;G+=sg;a=mix(a,uInner*(.7+.5*vn(s*30.)),smoothstep(w*.6,w*.15,ed)*(.25+.45*smoothstep(-.3,.7,dot(normalize(de+1e-4),vec2(.63,-.78)))));h-=uTh*.6*k*k;}
o0=vec4(h,G,C.z);o1=vec4(sqrt(a),mat);}`;
// ---- 拉丝
const VS_STR=COMMON+`layout(location=0) in vec4 aP;layout(location=1) in vec4 aQ;out vec4 q;out float zz;void main(){q=aQ;zz=aP.z;gl_Position=vec4(aP.xy,.8-1.5*aP.z,1.);}`;
const FS_STR=COMMON+GOUT+`in vec4 q;in float zz;uniform sampler2D uGoo;uniform vec3 uStr;void main(){float v=q.x;if(abs(v)>1.)discard;float k=sqrt(1.-v*v);vec2 g=-q.zw*v/max(k,.3)*1.3;
vec3 a=pow(texture(uGoo,vec2(q.y,.3+v*.02)).rgb,vec3(2.2));a=mix(a*.8,a*1.5+uStr,k*k);o0=vec4(zz+k*.012,g,1.);o1=vec4(sqrt(min(a,1.)),.9);}`;
const VS_Q=`#version 300 es
layout(location=0) in vec2 aS;out vec2 v;void main(){v=aS*.5+.5;gl_Position=vec4(aS,0,1);}`;
// ---- 流心高度
const FS_GOO=COMMON+`in vec2 v;out vec4 o;uniform sampler2D uG,uBase,uGooT;uniform float uKind;
float det(vec2 p){return dot(texture(uGooT,p*.42+.5).rgb,vec3(.4,.6,0.));}
float hv(vec2 u){float g=bic(uG,u,${GG}.).x;float d=smoothstep(.0,.03,bic(uBase,u,${GB}.).x);if(uKind==1.){float n=vn(u*46.)*.55+vn(u*97.)*.45;return max(g,0.)*.85*smoothstep(.004,.03,g)*(.72+.56*n);}return mix(.42,.30,d)*sqrt(max(g,0.)*mix(.16,.10,d)+1e-6)*smoothstep(mix(.012,.004,d),.03,g)+g*mix(.75,.45,d);}
void main(){float e=1./256.;float Hx=bic(uBase,v,${GB}.).x;float t=hv(v);
float tx=hv(v+vec2(e,0))-hv(v-vec2(e,0)),ty=hv(v+vec2(0,e))-hv(v-vec2(0,e));
float bx=bic(uBase,v+vec2(e*2.,0),${GB}.).x-bic(uBase,v-vec2(e*2.,0),${GB}.).x,by=bic(uBase,v+vec2(0,e*2.),${GB}.).x-bic(uBase,v-vec2(0,e*2.),${GB}.).x;
vec2 g=vec2(tx,ty)/(4.*e)+clamp(vec2(bx,by)/(8.*e),-2.5,2.5);
o=vec4(Hx+t,g,t);}`;
const FS_FILM=COMMON+`in vec2 v;out vec4 o;uniform sampler2D uBase;void main(){vec2 u=v;float e=.012;vec4 b0=bic(uBase,u,${GB}.);
  o=vec4(vec2(bic(uBase,u+vec2(e,0),${GB}.).y-bic(uBase,u-vec2(e,0),${GB}.).y,bic(uBase,u+vec2(0,e),${GB}.).y-bic(uBase,u-vec2(0,e),${GB}.).y)/(4.*e),b0.y-b0.x,b0.x);}`;
const FS_NZ=COMMON+`in vec2 v;out vec4 o;void main(){vec2 p=v*16.-8.;float c=fbm(p);o=vec4(fbm(p+vec2(.05,0))-c,fbm(p+vec2(0,.05))-c,c,1.);}`;
// 揉皱的薄膜：一块块小平面，只有一部分交线是亮折痕。左右上下能接上
const FS_CRZ=COMMON+`in vec2 v;out vec4 o;float hp(vec2 p,float n){return hash(mod(p,n)+n*.37);}
void main(){vec2 p=v*10.;p+=.20*vec2(sin(p.y*1.2566+1.)+.5*sin(p.y*3.1416+p.x*.62832),sin(p.x*1.2566+2.)+.5*sin(p.x*2.5133-p.y*.62832));p*=vec2(1.,1.);const float N=10.;vec2 i=floor(p),f=p-i;float a=9.,b=9.;vec2 ia=i,ib=i,ca=vec2(0),cb=vec2(0);
for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 o2=vec2(x,y),k=i+o2,c=o2+.5+.48*(vec2(hp(k,N),hp(k+3.,N))*2.-1.)-f;float an=hp(k+7.,N)*3.14;vec2 dd=vec2(cos(an),sin(an));float d=dot(c,c)-.55*dot(c,dd)*dot(c,dd);if(d<a){b=a;ib=ia;cb=ca;a=d;ia=k;ca=c;}else if(d<b){b=d;ib=k;cb=c;}}
float e=(b-a)/max(length(ca-cb)*2.,.3),h=hash(mod(ia,N)+mod(ib,N)*1.0+.5);float show=smoothstep(.56,.62,h);float ln=(exp(-e*e*2600.)*1.25+.10*exp(-e*e*160.))*show*(.15+.95*smoothstep(.25,.75,vn(p*1.7+3.)));
vec2 g=(vec2(hp(ia+1.,N),hp(ia+5.,N))-.5)*1.1;o=vec4(g,ln,h);}`;
// ---- 成像
const FS_FINAL=COMMON+`in vec2 v;out vec4 o;
uniform sampler2D uG0,uG1,uGooH,uG,uBase,uGooT,uDesk,uBag;uniform vec2 uRes,uCen;uniform vec3 uThin,uWet,uGT,uGT2;uniform vec2 uSf,uOff;uniform float uS,uLodS,uBg;uniform sampler2D uFilm,uNz,uCrz;uniform vec4 uCl;uniform float uKind,uTime,uMilk;uniform vec4 uF[4];uniform vec2 uBagOff[4];uniform vec2 uSwell;uniform vec4 uExt;uniform vec2 uMid;
// 汽水泡：一格一个，鼓大、破掉、换个地方再来
vec3 bub(vec2 p,float dens){vec3 r=vec3(0);vec2 i=floor(p),f=p-i;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),k=i+o;float h=hash(k),sp=.12+.30*hash(k+4.7),ph=uTime*sp+h*7.,n=floor(ph),t=ph-n;if(hash(k+n*1.7)>dens)continue;vec2 c=o+.5+.36*(vec2(hash(k+n),hash(k-n+8.))*2.-1.)-f;float R=(.10+.34*hash(k+n*3.1))*smoothstep(0.,.75,t),d=length(c)/max(R,.02);if(d<1.&&t<.97){float z=sqrt(1.-d*d);r=vec3(-c/R*.9,smoothstep(1.,.82,d)*.25+smoothstep(.70,.96,d)*smoothstep(1.,.96,d)*.75);}}return r;}
const vec3 L=normalize(vec3(-.50,.62,.72));
vec3 sky(vec3 r){vec2 p=r.xy-vec2(-.42,.52);float w=smoothstep(.30,.22,abs(p.x))*smoothstep(.27,.19,abs(p.y));w*=1.-.8*smoothstep(.035,.018,abs(p.x+.02));w*=1.-.6*smoothstep(.030,.015,abs(p.y));
float fill=smoothstep(.75,.25,length(r.xy-vec2(.6,-.3)))*.10;return vec3(1.,.96,.90)*(w*2.6+fill)+vec3(.20,.21,.23)*(.35+.65*smoothstep(-.8,.9,r.y));}
vec2 bagWarp(vec2 p){vec2 q=p;for(int i=0;i<4;i++){float f=uF[i].z;if(f<=0.)continue;vec2 d=p-uF[i].xy;float w=exp(-dot(d,d)*2.6);q-=uBagOff[i]*w*.55;q+=d*w*f*-.045;}
q/=1.-uSwell.x*.03+uSwell.y*.062;vec2 m=p-uMid;float ky=exp(-m.y*m.y*3.5),kx=exp(-m.x*m.x*3.5);q.x-=(uExt.y*smoothstep(.15,.85,p.x)-uExt.x*smoothstep(.15,.85,-p.x))*ky;q.y-=(uExt.w*smoothstep(.15,.85,p.y)-uExt.z*smoothstep(.15,.85,-p.y))*kx;return q;}
vec2 bagUv(vec2 q){return vec2(q.x/.86*.468+.499,q.y/.86*.472+.503);}
vec3 desk(vec2 fr){vec2 u=fr/uRes;float ra=uRes.x/uRes.y;vec2 q=u;if(ra<.6667)q.x=(u.x-.5)*ra/.6667+.5;else{float k=.6667/ra;q.y=(u.y-.5)*k+.5;}vec3 c=pow(texture(uDesk,q).rgb,vec3(2.2));return c*vec3(.93,.86,.80)*.88;}
float shadowAt(vec2 u,float h){float s=0.;vec2 d=L.xy/L.z;for(int i=1;i<=7;i++){float t=float(i)*.028*(.6+.12*float(i));float hs=textureLod(uG0,u+d*t*.5,uLodS+float(i)*.42).x;s=max(s,clamp((hs-h-t)*9.-.12,0.,1.)*(1.-float(i)*.07));}return 1.-s;}
float aoAt(vec2 u,float h){float a=0.;a+=clamp((textureLod(uG0,u,uLodS+2.).x-h)*9.,0.,.5);a+=clamp((textureLod(uG0,u,uLodS+3.5).x-h)*6.,0.,.5);a+=clamp((textureLod(uG0,u,uLodS+5.2).x-h)*2.6,0.,.55);return exp(-a*1.5);}
float ggx(vec3 n,vec3 vv,float r){vec3 h=normalize(L+vv);float a=r*r,d=max(dot(n,h),0.);d=d*d*(a*a-1.)+1.;return a*a/(3.14*d*d)*.25;}
void main(){
 vec2 fr=gl_FragCoord.xy+uOff;vec2 p=(fr-uCen)/uS;vec3 D=desk(fr);float mask=0.;vec3 col=D;if(uBg<.5){
 vec2 q=bagWarp(p);vec2 bu=bagUv(q);bool inb=max(abs(bu.x-.5),abs(bu.y-.5))<.5;
 mask=inb?texture(uBag,bu).g:0.;mask=smoothstep(.35,.65,mask);
 // 袋子在桌上的投影
 vec2 sp=bagUv(bagWarp(p-vec2(.045,-.06)));vec2 sq=abs(sp-.5)-.44;float sd=length(max(sq,0.))+min(max(sq.x,sq.y),0.);
 float sh=smoothstep(.075,-.05,sd);vec2 bp=p-vec2(.10,-.13);float bh=max(abs(bp.x),abs(bp.y))<1.?textureLod(uG0,bp*.5+.5,uLodS+5.).x:0.;
 float edge=smoothstep(.02,.0,abs(sd-.004))*.10;
 col=D*(1.-.34*sh-.45*smoothstep(0.,.3,bh)*(1.-sh*.4)+edge);
 if(mask>.002){
  vec2 u=p*.5+.5;vec4 fm=texture(uFilm,u);vec2 fg=fm.xy;
  // 照片里的褶皱 -> 膜的起伏
  float t=1./512.;vec2 wg=vec2(texture(uBag,bu+vec2(t,0)).b-texture(uBag,bu-vec2(t,0)).b,texture(uBag,bu+vec2(0,t)).b-texture(uBag,bu-vec2(0,t)).b)*2.4;
  // 绷紧时手指周围拉出放射褶
  float cr=0.;vec2 cg=vec2(0);for(int i=0;i<4;i++){float f=uF[i].z;if(f<=0.)continue;vec2 d=p-uF[i].xy;float r=length(d)+1e-4;float an=atan(d.y,d.x);float n1=an*3.+2.2*sin(an*2.+uF[i].w)+vn(p*5.+uF[i].w)*3.;float env=f*smoothstep(.07,.17,r)*exp(-r*6.5)*smoothstep(.35,.75,vn(vec2(an*2.2+uF[i].w,1.)));float s1=sin(n1);cr+=env*pow(abs(s1),22.);cg+=vec2(-d.y,d.x)/r*cos(n1)*pow(abs(s1),6.)*sign(s1)*env*1.3;}
  // 软塑料膜的细碎折光
  vec2 fine=texture(uNz,(q*5.+11.)/16.).xy*2.4;
  // 贴身折痕：跟着手走，揉一段就换一批
  float onb=smoothstep(.012,.055,fm.w),nf=0.;for(int i=0;i<4;i++){vec2 d=p-uF[i].xy;nf+=uF[i].z*exp(-dot(d,d)*7.);}
  float ph=uCl.w,pa=fract(ph),n0=floor(ph);vec2 kq=q+uCl.yz;vec4 c1=texture(uCrz,kq*.46+vec2(.137,.291)*n0),c2=texture(uCrz,kq.yx*vec2(-.46,.46)+vec2(.137,.291)*(n0+1.)+.5);
  vec4 cz=c1*(1.-smoothstep(.35,.95,pa))+c2*smoothstep(.05,.65,pa);float cw=onb*uCl.x*(.55+.45*vn(p*2.6+n0))*(1.+.8*min(nf,1.))*(1.-uSwell.y*.75);vec2 czg=cz.xy*cw;
  vec2 fN=fg*mix(.85,1.0,uSwell.y)+wg+cg+fine*.5+czg*.55-wg*uSwell.y*.45-p*uSwell.y*.42;vec3 fn=normalize(vec3(-fN,1.));
  float contact=smoothstep(.085,.02,fm.z)*smoothstep(.02,.06,fm.w);
  float gc0=smoothstep(.03,.08,texture(uGooH,u).w)*.9;contact=max(contact,gc0);fN*=1.-.62*gc0;fn=normalize(vec3(-fN,1.)); // 馅贴着袋子：反光收住，不发白
  vec2 ru=u-(wg+cg+czg*.35)*.010*(1.-contact*.6);
  vec4 a0=textureLod(uG0,ru,0.),a1=textureLod(uG1,ru,0.);float h=a0.x;vec3 V=vec3(0,0,1);
  vec3 c;float sdw=shadowAt(ru,h),ao=aoAt(ru,h);
  if(a1.a<.03){vec2 dd=(p-uF[0].xy);c=desk(fr-(wg+cg)*uS*.02)*(.55+.45*sdw)*mix(.55,1.,ao);c=mix(c,vec3(.62,.58,.53),.10);}
  else{vec3 a=a1.rgb*a1.rgb;vec3 n=normalize(vec3(-a0.yz,1.));float nl=dot(n,L);bool shell=a1.a<.4&&a1.a>.18,rim=a1.a<=.18,str=a1.a>.8;
   float wrap=shell?.12:(str?.5:.38);float df=max((nl+wrap)/(1.+wrap),0.);float hemi=.5+.5*n.y*.6+.2*n.z;
   vec3 sun=vec3(1.0,.95,.87)*1.75,amb=vec3(.60,.62,.66)*(.35+.65*hemi);
   vec3 sss=a*a*(shell||rim?vec3(0):uKind==1.?vec3(.14):vec3(.30,.16,.06))*(1.-df*.5);
   c=a*(sun*df*mix(.22,1.,sdw)+amb*mix(.30,1.,ao))+sss;c*=mix(vec3(1),mix(vec3(1.02,.86,.72),vec3(1),ao),.6);
   if(a0.w>.02&&(shell||rim)&&!(str)){c=mix(c,c*uWet,a0.w*.35);}
   float ro=shell?uSf.x:(rim?.7:.30);ro=mix(ro,.22,a0.w*(shell?.5:.2));float fz=.04+.5*pow(1.-n.z,4.);
   vec3 R=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);float gl=(shell?uSf.y:(rim?.08:.85));
   c+=ggx(n,V,ro)*sdw*.55*gl*vec3(1,.96,.9)+sky(R)*fz*gl*ao*.9;}
  // 稠流心：盖在下面的东西上，越厚越不透
  vec4 gh=texture(uGooH,ru);float th=gh.w;float over=gh.x-h,cov=uKind==1.?texture(uBase,ru).w:0.;if(uKind==1.)over=th+.02;float al=smoothstep(.0,.012,over)*smoothstep(.006,.03,th);
  if(a1.a>.8)al*=.0;if(uKind==1.)al*=mix(.38,1.,smoothstep(.014,.052,th))*(a1.a<.03?1.:1.-smoothstep(.12,.62,cov+(vn(ru*70.)-.5)*.5*step(.02,cov)*step(cov,.98)));
  if(al>.002){vec4 gd=bic(uG,ru,${GG}.);vec2 gu=(ru+gd.zw*(uKind==1.?.16:.5))*1.05;vec3 gt=texture(uGooT,gu).rgb;float gl=dot(gt,vec3(.4,.6,0.));float tt=1./400.;
   vec2 mg=vec2(dot(texture(uGooT,gu+vec2(tt,0)).rgb,vec3(.4,.6,0.))-gl,dot(texture(uGooT,gu+vec2(0,tt)).rgb,vec3(.4,.6,0.))-gl)/tt*.010;
   vec3 bb=vec3(0);if(uKind==2.){bb=bub(ru*30.+gd.zw*8.,.80);vec3 b2=bub(ru*64.+9.,.75);if(bb.z<=0.)bb=b2;}
   vec3 n=normalize(vec3(-gh.yz*(uKind==1.?1.9:1.7)-mg*(uKind==1.?3.4:2.2)+bb.xy*1.1,1.));vec3 ga=pow(gt,vec3(2.2));if(uKind==1.){float dy=smoothstep(.01,.50,gd.y+(vn(ru*60.)-.5)*.22*smoothstep(0.,.2,gd.y));ga=mix(ga*uGT,ga*uGT2*(.72+.5*vn(ru*38.)),dy);}else{ga*=uGT;ga=mix(ga,ga*uGT2,gd.y*.6);}ga=mix(ga,ga*.55+vec3(.50),bb.z*.62);
   float nl=dot(n,L),df=max((nl+.35)/1.35,0.);float offB=1.-smoothstep(.0,.03,h);float thin=exp(-max(over,0.)*mix(22.,75.,offB));
   vec3 gc=ga*(vec3(1.,.95,.86)*1.15*df*df*mix(.40,1.,sdw)+vec3(.46,.44,.44)*mix(.40,1.,ao))+ga*ga*vec3(.20,.08,.02);
   gc=mix(gc,c*uThin+ga*.35,uKind==1.?0.:thin*uMilk);
   vec3 R=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);float fz=.045+.6*pow(1.-n.z,4.);gc+=sky(R)*fz*1.35+ggx(n,V,.20)*.26*vec3(1.,.96,.9);if(uKind==1.){float sp=vn(ru*330.)*vn(ru*190.+7.);gc+=vec3(1.,.99,.97)*smoothstep(.56,.80,sp)*.5*sdw;}
   c=mix(c,gc,al);
  }
  {float gn=textureLod(uGooH,ru+vec2(-.012,.016),0.).x-h;c*=1.-.34*(1.-al)*smoothstep(.015,.09,gn)*step(h,.02);} // 流心在桌上的影子
  // 透明膜本身
  vec3 R=vec3(2.*fn.z*fn.xy,2.*fn.z*fn.z-1.);float fr2=.035+.55*pow(1.-fn.z,2.6);
  float photo=texture(uBag,bu).r;photo=photo*photo;float inner=smoothstep(.0,.14,.47-max(abs(bu.x-.5),abs(bu.y-.5)));
  float haze=mix(.085,.020,contact);c=mix(c,vec3(.80,.79,.77),haze);
  c+=sky(R)*fr2*mix(.75,1.,contact);
  c+=vec3(1.,.98,.95)*photo*mix(.95,.55,inner);
  c+=vec3(1.,.97,.93)*cr*.30;c+=vec3(1.,.97,.92)*cz.z*cw*(.45+.55*max(0.,dot(normalize(cz.xy+1e-3),L.xy)));
  float seam=1.-inner;c=mix(c,vec3(.86,.84,.81),seam*.13);
  col=mix(col,c,mask);
 }}
 col*=1.02;col=col*(1.+col*.10)/(1.+col*.42);col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,1.10);
 o=vec4(pow(max(col*1.18,0.),vec3(1./2.2))+(hash(fr)-.5)/255.,1);
}`;
class Renderer{
 constructor(cv){this.cv=cv;const gl=this.gl=cv.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
  if(!gl)throw Error('这台设备的浏览器不支持 WebGL2');
  if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))throw Error('显卡不支持浮点画布');
  const P=(v,f,sh)=>{const p=gl.createProgram();for(let[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);if(sh)s=s.replace(`#define NL ${NL}.`,`#define NL ${NLS}.\n#define SHAPE`);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
   const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i).name;u[a.replace('[0]','')]=gl.getUniformLocation(p,a)}return{p,u}};
  this.pBody=P(VS_BODY,FS_BODY);this.pCell=P(VS_CELL,FS_CELL);if(Object.keys(ITEMS).some(k=>ITEMS[k].shape.from==='image')){this.pBodyS=P(VS_BODY,FS_BODY,1);this.pCellS=P(VS_CELL,FS_CELL,1)}this.pCrz=P(VS_Q,FS_CRZ);if(window.Bag&&Object.keys(ITEMS).some(k=>ITEMS[k].bag)){this.pBB=P(VS_BB,FS_BB);this.pCB=P(VS_CB,FS_CB)}this.pStr=P(VS_STR,FS_STR);this.pGoo=P(VS_Q,FS_GOO);this.pFin=P(VS_Q,FS_FINAL);this.pFilm=P(VS_Q,FS_FILM);this.pNz=P(VS_Q,FS_NZ);this.F=new Float32Array(16);this.B=new Float32Array(8);this.q=0;
  const T=(w,h,filter,ifmt=gl.RGBA16F)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,ifmt,w,h);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,filter);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return t};this.T=T;
  this.tLat=T(NL,NL,gl.LINEAR);this.tLatS=T(NLS,NLS,gl.LINEAR);this.tSha={};this.tCell=T(512,3,gl.NEAREST,gl.RGBA32F);this.tBer=T(32,12,gl.NEAREST,gl.RGBA32F);this.tG=T(GG,GG,gl.LINEAR);this.tBase=T(GB,GB,gl.LINEAR);
  const RT=n=>{const t=T(n,n,gl.LINEAR),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,n}};this.goos=[RT(512),RT(384),RT(256)];this.film=RT(192);this.nz=RT(512);this.crz=RT(1024);gl.bindTexture(gl.TEXTURE_2D,this.crz.t);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.REPEAT);this.cl=[0,0,0,0];this.t00=performance.now();
  const V=[],I=[],n=72;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){let x=i/n*2-1,y=j/n*2-1;const X=x*Math.sqrt(1-y*y/2),Y=y*Math.sqrt(1-x*x/2);V.push(X*1.001,Y*1.001)}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;I.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1)}this.nI=I.length;
  this.vBody=gl.createVertexArray();gl.bindVertexArray(this.vBody);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(V),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),gl.STATIC_DRAW);
  {const V3=[],I3=[],n3=84;for(let j=0;j<=n3;j++)for(let i=0;i<=n3;i++)V3.push((i/n3*2-1)*1.04,(j/n3*2-1)*1.04);for(let j=0;j<n3;j++)for(let i=0;i<n3;i++){const a=j*(n3+1)+i;I3.push(a,a+1,a+n3+1,a+1,a+n3+2,a+n3+1)}this.nI3=I3.length;this.vBodyS=gl.createVertexArray();gl.bindVertexArray(this.vBodyS);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(V3),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I3),gl.STATIC_DRAW)}
  {const V2=[],I2=[],n2=20;for(let j=0;j<=n2;j++)for(let i=0;i<=n2;i++){const x=i/n2*2-1,y=j/n2*2-1;V2.push(x*Math.sqrt(1-y*y/2),y*Math.sqrt(1-x*x/2))}for(let j=0;j<n2;j++)for(let i=0;i<n2;i++){const a=j*(n2+1)+i;I2.push(a,a+1,a+n2+1,a+1,a+n2+2,a+n2+1)}this.nI2=I2.length;this.vBB=gl.createVertexArray();gl.bindVertexArray(this.vBB);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(V2),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I2),gl.STATIC_DRAW)}
  this.vQ=gl.createVertexArray();gl.bindVertexArray(this.vQ);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  this.vCell=gl.createVertexArray();gl.bindVertexArray(this.vCell);this.bCell=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.bCell);for(let k=0;k<3;k++){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,2,gl.FLOAT,false,24,k*8)}this.bBrk=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.bBrk);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,1,gl.FLOAT,false,0,0);
  this.vStr=gl.createVertexArray();gl.bindVertexArray(this.vStr);this.bStr=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.bStr);for(let k=0;k<2;k++){gl.enableVertexAttribArray(k);gl.vertexAttribPointer(k,4,gl.FLOAT,false,32,k*16)}
  gl.bindVertexArray(this.vQ);gl.bindFramebuffer(gl.FRAMEBUFFER,this.nz.f);gl.viewport(0,0,512,512);gl.useProgram(this.pNz.p);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindFramebuffer(gl.FRAMEBUFFER,this.crz.f);gl.viewport(0,0,1024,1024);gl.useProgram(this.pCrz.p);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindVertexArray(null);this.strV=new Float32Array(80*12*6*8);this.gs=0;this.swell=0}
 async load(){const gl=this.gl;this.img={};await Promise.all(Object.entries(ASSETS).map(async([k,src])=>{const im=new Image();im.src=src;await im.decode();const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,im);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);for(const w of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,w,k==='bag'||k==='desk'?gl.CLAMP_TO_EDGE:gl.MIRRORED_REPEAT);this.img[k]=t}));window.ASSETS=null;for(const k in window.SHAPES||{}){const t=this.tSha[k]=this.T(GS,GS,gl.LINEAR);gl.bindTexture(gl.TEXTURE_2D,t);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,GS,GS,gl.RGBA,gl.FLOAT,SHAPES[k].T);SHAPES[k].T=null}}
 gbuf(n){const gl=this.gl;if(this.gs===n)return;this.gs=n;if(this.fG){gl.deleteFramebuffer(this.fG);gl.deleteTexture(this.t0);gl.deleteTexture(this.t1);gl.deleteRenderbuffer(this.rb)}
  const lv=Math.floor(Math.log2(n))+1;const mk=(f,l,min)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,l,f,n,n);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,min);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t};
  this.t0=mk(gl.RGBA16F,lv,gl.LINEAR_MIPMAP_LINEAR);this.t1=mk(gl.RGBA8,1,gl.LINEAR);this.rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,this.rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,n,n);
  this.fG=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fG);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.t0,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,this.t1,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.rb);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('画布创建失败')}
 setSim(s){const gl=this.gl;this.full=1;gl.bindBuffer(gl.ARRAY_BUFFER,this.bCell);gl.bufferData(gl.ARRAY_BUFFER,s.verts,gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,this.bBrk);gl.bufferData(gl.ARRAY_BUFFER,s.brk,gl.DYNAMIC_DRAW);s.brkDirty=false;this.sim=s}
 strands(s){const V=this.strV;let o=0;const N=11;for(const t of s.strands){if(!t.A||o>V.length-N*48)continue;const[ax,ay]=t.A,[bx,by]=t.B,dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy);if(L<.008)continue;const nx=-dy/L,ny=dx/L;const thin=1/(1+L*(t.b?14:5)),r0=t.r;let pv=null;const lim=t.ret?(t.mid?.5*(1-t.ret):1):1;
   const bow=(t.c-.5)*.34*L;
   for(let i=0;i<=N;i++){const u=i/N;let skip=false,uu=u;if(t.ret&&t.mid){uu=u<.5?u*2*lim:1-(1-u)*2*lim;if(i===((N+1)>>1))skip=true}else if(t.ret)uu=u*(1-t.ret*.92);
    const e=Math.pow(Math.abs(2*u-1),3),w=r0*(thin+(1-thin)*e)*(t.ret&&t.mid?1.15-.8*(u<.5?u*2:2-2*u):1)*Math.sqrt(Math.min(1,.04+Math.min(u,1-u)*7))*(1+.18*Math.sin(u*17+t.c*40)),b=Math.sin(uu*Math.PI)*bow,x=ax+dx*uu+nx*b,y=ay+dy*uu+ny*b;
    const z=s.grid(s.Hb,GB,x,y)*.7+.3*Math.max(s.grid(s.Hb,GB,ax,ay),s.grid(s.Hb,GB,bx,by))+.055+s.grid(s.q_g,GG,x,y)*.6;
    const c=[x,y,z,w];if(pv&&!skip){const q=(P,v,k)=>{V[o++]=P[0]+nx*P[3]*v;V[o++]=P[1]+ny*P[3]*v;V[o++]=P[2];V[o++]=0;V[o++]=v;V[o++]=t.c*3+k*L*1.2;V[o++]=nx;V[o++]=ny};const k0=(i-1)/N,k1=u;q(pv,-1,k0);q(pv,1,k0);q(c,-1,k1);q(pv,1,k0);q(c,1,k1);q(c,-1,k1)}pv=c}}
  return o/8}
 draw(L,bg){const gl=this.gl,s=this.sim,I=this.img,f=s.f,O=ITEMS[s.id],goo=this.goos[Math.min(2,this.q)];
  const n=Math.min(1100,Math.round(L.S*2/8)*8);this.gbuf(n);
  const up=(t,w,h,d)=>{gl.bindTexture(gl.TEXTURE_2D,t);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.FLOAT,d)};
  if(s.multi)up(this.tBer,32,12,s.btx);else up(s.sh?this.tLatS:this.tLat,s.NL,s.NL,s.latA);up(this.tCell,512,3,s.cellTex);if(s.baseNew||this.full){up(this.tBase,GB,GB,s.baseTex);s.baseNew=0}
  // 流心只传有变化的那几行
  if(s.gooNew||this.full){const a=this.full?0:s.gj0,b=this.full?GG-1:s.gj1;if(b>=a){gl.bindTexture(gl.TEXTURE_2D,this.tG);gl.texSubImage2D(gl.TEXTURE_2D,0,0,a,GG,b-a+1,gl.RGBA,gl.FLOAT,s.gooTex,a*GG*4)}s.gooNew=0}this.full=0;
  if(s.brkDirty){gl.bindBuffer(gl.ARRAY_BUFFER,this.bBrk);if(s.b1>s.b0)gl.bufferSubData(gl.ARRAY_BUFFER,s.b0*4,s.brk,s.b0,s.b1-s.b0);s.b0=1e9;s.b1=0;s.brkDirty=false}
  const use=(p,tx)=>{gl.useProgram(p.p);const u=p.u;if(u.uShape)gl.uniform4f(u.uShape,f.ax,f.ay,f.k,0);if(u.uRot)gl.uniform2f(u.uRot,s.cr,s.sr);if(u.uH)gl.uniform1f(u.uH,f.H);if(u.uTh)gl.uniform1f(u.uTh,f.th);if(u.uPx)gl.uniform1f(u.uPx,2/n);let k=0;for(const a in tx){gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,tx[a]);gl.uniform1i(u[a],k++)}gl.activeTexture(gl.TEXTURE0);return u};
  const K=s.id;gl.activeTexture(gl.TEXTURE0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.fG);gl.viewport(0,0,n,n);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clearBufferfv(gl.COLOR,0,[0,0,0,0]);gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]);gl.clearBufferfv(gl.DEPTH,0,[1]);
  if(s.multi){const g=O.bag;let u=use(this.pBB,{uBer:this.tBer,uSkin:I[K+'Skin'],uFlesh:I[K+'Flesh'],uNz:this.nz.t});gl.uniform3fv(u.uFMul,O.flesh.mul);gl.uniform3fv(u.uFAdd,O.flesh.add);gl.uniform1f(u.uFBump,O.flesh.bump);gl.uniform1f(u.uSkB,O.shell.bump);gl.bindVertexArray(this.vBB);gl.drawElementsInstanced(gl.TRIANGLES,this.nI2,gl.UNSIGNED_SHORT,0,s.nb);
   u=use(this.pCB,{uBer:this.tBer,uCell:this.tCell,uSkin:I[K+'Skin']});const h=O.shell;gl.uniform4f(u.uSk,h.bright,h.bump,h.rim,0);gl.uniform3fv(u.uInner,h.inner);gl.uniform3fv(u.uCandy,g.candy);gl.bindVertexArray(this.vCell);gl.drawArrays(gl.TRIANGLES,0,s.brk.length)}
  else{
  const pB=s.sh?this.pBodyS:this.pBody,pC=s.sh?this.pCellS:this.pCell,tL=s.sh?this.tLatS:this.tLat,xs=s.sh?{uSha:this.tSha[K]}:{};use(pB,{uLat:tL,uFlesh:I[K+'Flesh'],uNz:this.nz.t,...xs});gl.uniform3fv(pB.u.uFMul,O.flesh.mul);gl.uniform3fv(pB.u.uFAdd,O.flesh.add);gl.uniform1f(pB.u.uFBump,O.flesh.bump);gl.bindVertexArray(s.sh?this.vBodyS:this.vBody);gl.drawElements(gl.TRIANGLES,s.sh?this.nI3:this.nI,gl.UNSIGNED_SHORT,0);
  use(pC,{uLat:tL,uCell:this.tCell,uSkin:I[K+'Skin'],...xs});{const c=pC.u,h=O.shell;gl.uniform1f(c.uGr,h.crumb||24);gl.uniform4fv(c.uSkUv,h.uv);gl.uniform4f(c.uSk,h.bright,h.bump,h.rim,0);gl.uniform3fv(c.uInner,h.inner)}gl.bindVertexArray(this.vCell);gl.drawArrays(gl.TRIANGLES,0,s.brk.length);
  }
  const m=this.strands(s);if(m){gl.bindBuffer(gl.ARRAY_BUFFER,this.bStr);gl.bufferData(gl.ARRAY_BUFFER,this.strV.subarray(0,m*8),gl.DYNAMIC_DRAW);use(this.pStr,{uGoo:I[K+'Goo']});gl.uniform3fv(this.pStr.u.uStr,O.goo.strand||[.16,.07,.01]);gl.bindVertexArray(this.vStr);gl.drawArrays(gl.TRIANGLES,0,m)}
  gl.disable(gl.DEPTH_TEST);gl.bindTexture(gl.TEXTURE_2D,this.t0);gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindVertexArray(this.vQ);gl.bindFramebuffer(gl.FRAMEBUFFER,goo.f);gl.viewport(0,0,goo.n,goo.n);gl.uniform1f(use(this.pGoo,{uG:this.tG,uBase:this.tBase}).uKind,s.kind);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.film.f);gl.viewport(0,0,192,192);use(this.pFilm,{uBase:this.tBase});gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,bg?L.W:L.w,bg?L.H:L.h);const u=use(this.pFin,{uG0:this.t0,uG1:this.t1,uGooH:goo.t,uG:this.tG,uFilm:this.film.t,uNz:this.nz.t,uCrz:this.crz.t,uBase:this.tBase,uGooT:I[K+'Goo'],uDesk:I.desk,uBag:I.bag});
  gl.uniform2f(u.uRes,L.W,L.H);gl.uniform2f(u.uOff,bg?0:L.ox,bg?0:L.oy);gl.uniform1f(u.uBg,bg?1:0);gl.uniform2f(u.uCen,L.cx+(L.jx||0),L.H-L.cy+(L.jy||0));gl.uniform1f(u.uS,L.S);gl.uniform3fv(u.uWet,O.goo.wet);gl.uniform3fv(u.uThin,O.goo.thin||[1.05,.62,.22]);gl.uniform3fv(u.uGT,O.goo.tint);gl.uniform3fv(u.uGT2,O.goo.tint2);gl.uniform2f(u.uSf,O.shell.rough,O.shell.gloss);gl.uniform1f(u.uLodS,Math.log2(n/760));
  const F=this.F,B=this.B;F.fill(0);B.fill(0);let i=0;for(const g of s.fs){if(i>3)break;F[i*4]=g.x;F[i*4+1]=g.y;F[i*4+2]=g.F;F[i*4+3]=g.rays[0];if(!g.sx&&g.sx!==0){g.sx=g.x;g.sy=g.y}g.sx+=(g.x-g.sx)*.06;g.sy+=(g.y-g.sy)*.06;B[i*2]=Math.max(-.16,Math.min(.16,g.x-g.sx))*g.F;B[i*2+1]=Math.max(-.16,Math.min(.16,g.y-g.sy))*g.F;i++}
  this.swell+=((s.act||0)*(s.fs.length?1:0)-this.swell)*.15;gl.uniform4fv(u.uF,F);gl.uniform2fv(u.uBagOff,B);gl.uniform2f(u.uSwell,this.swell,s.gas);
  {const c=this.cl,g=Math.min(1,.10+s.broken/Math.max(1,s.bonds.length)*1.5+s.trv*.05+(s.act||0)*(s.fs.length?.22:0));if(this.clS!==s){this.clS=s;c[0]=.1;s.ph0=Math.random()*50}c[0]+=(g-c[0])*.08;gl.uniform4f(u.uCl,c[0]*(O.shape.cling===undefined?1:O.shape.cling),Math.max(-9,Math.min(9,-s.kx*.12)),-s.ky*.12,s.ph0+s.trv*.55)}gl.uniform1f(u.uKind,s.kind);gl.uniform1f(u.uMilk,O.goo.milky?.12:.60);gl.uniform1f(u.uTime,(performance.now()-this.t00)/1000);
  if(!s.ext0){s.ext0=s.bb.slice();s.ext=[0,0,0,0];s.extT=[0,0,0,0]}{const e=s.bb,o=s.ext0,t=s.extT;for(let i=0;i<4;i++)t[i]=Math.max(-.07,Math.min(.075,(e[i]-o[i])*(i&1?.34:-.34)))}for(let i=0;i<4;i++)s.ext[i]+=(s.extT[i]-s.ext[i])*.2;gl.uniform4fv(u.uExt,s.ext);gl.uniform2f(u.uMid,s.cx,s.cy);
  gl.drawArrays(gl.TRIANGLES,0,3);gl.bindVertexArray(null)}
}
window.Renderer=Renderer;
})();
