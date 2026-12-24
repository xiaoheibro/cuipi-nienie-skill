/* 一袋多颗：每颗是一圈 24 个点的软体（有自己的留形、面积、厚度），互相推挤、不穿过去。
   壳、碎片、流心、袋膜、拉丝沿用单颗那套。参数全在 items.js 的 bag 段 */
(function(){
const {GB,GG}=SIMC,NB=24,NT=48,TAU=Math.PI*2,cos=Math.cos,sin=Math.sin,sqrt=Math.sqrt,exp=Math.exp;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t;const WR=.775,WP=2.7;
const wall=(x,y)=>{const ax=Math.abs(x),ay=Math.abs(y+.02);return ax+ay<WR?0:Math.pow(Math.pow(ax,WP)+Math.pow(ay,WP),1/WP)};
class Bag extends Sim{
 buildSoft(){
  const o=this.o=ITEMS[this.id].bag,R=this.R,n=this.nb=Math.min(12,o.count);this.keep=5;this.bs=[];this.multi=1;this.lastPop=-9;this.popped=0;this.cx=0;this.cy=0;
  const N=n*NB;for(const k of['X','Y','VX','VY','OX','OY','QX','QY'])this[k]=new Float32Array(N);this.btx=new Float32Array(32*12*4);
  // 先当圆球撒进去，再推开，自然堆成一袋
  const P=[];for(let i=0;i<n;i++)P.push([(R()-.5)*1.0,(R()-.5)*1.0,mix(o.size[0],o.size[1],n>1?((i*7)%n)/(n-1)*.8+R()*.2:.5)]);
  for(let it=0;it<260;it++){for(const p of P){p[1]-=.0022;p[0]*=.9985;const w=wall(p[0]*(1+p[2]/(Math.hypot(p[0],p[1])+.01)),p[1]*(1+p[2]/(Math.hypot(p[0],p[1])+.01)));if(w>WR-.01){const l=Math.hypot(p[0],p[1])+1e-5,d=Math.min(.03,w-WR+.01);p[0]-=p[0]/l*d;p[1]-=p[1]/l*d}}
   for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=P[i],b=P[j],X=b[0]-a[0],Y=b[1]-a[1],d=Math.hypot(X,Y)+1e-5,m=(a[2]+b[2])*1.0-d;if(m>0){const k=m*.5/d;a[0]-=X*k;a[1]-=Y*k;b[0]+=X*k;b[1]+=Y*k}}}
  for(let i=0;i<n;i++){const[r,x,y]=[P[i][2],P[i][0],P[i][1]],b={i,rad:r,x,y,vx:0,vy:0,a:0,w:0,A0:0,A:0,At:0,sp:1,se:0,sc:1,m:1,pop:0,mash:0,load:0,s:0,st:0,j:0,juice:1,rmax:r,he:new Float32Array(NB+1),hp:new Float32Array(NB+1),RT:new Float32Array(NT),RU:new Float32Array(NT),
    lim:mix(o.rubTime[0],o.rubTime[1],R()),sq:mix(o.squeeze[0],o.squeeze[1],R()),q:[R()-.5,R()-.5,R()-.5,R()-.5],v:i%o.variants,tint:.80+R()*.32,hx:0,hy:0,Rc:0,bonds:[],cells:[]};
   const l=Math.hypot(...b.q);b.q=b.q.map(v=>v/l);const p1=R()*6,p2=R()*6;
   for(let k=0;k<NB;k++){const t=k/NB*TAU,rr=r*(1+.028*sin(2*t+p1)+.016*sin(3*t+p2)),q=i*NB+k;this.QX[q]=rr*cos(t);this.QY[q]=rr*sin(t);this.X[q]=x+this.QX[q];this.Y[q]=y+this.QY[q]}
   this.bs.push(b);b.A0=b.A=this.areaOf(b);b.At=b.A0}
  for(let i=0;i<40;i++)this.solve(1/120,3);this.VX.fill(0);this.VY.fill(0)
 }
 areaOf(b){const X=this.X,Y=this.Y,o=b.i*NB;let A=0;for(let k=0,p=o+NB-1;k<NB;k++){const q=o+k;A+=X[p]*Y[q]-X[q]*Y[p];p=q}return A/2}
 // 每颗一张“各方向半径”表，给碰撞和铺高度用
 table(b){const X=this.X,Y=this.Y,o=b.i*NB,T=b.RT,U=b.RU;let mx=0,cx=0,cy=0;for(let k=0;k<NB;k++){cx+=X[o+k];cy+=Y[o+k]}b.x=cx/=NB;b.y=cy/=NB;
  let t0=Math.atan2(Y[o]-cy,X[o]-cx),r0=Math.hypot(X[o]-cx,Y[o]-cy);
  for(let k=1;k<=NB;k++){const q=o+k%NB,dx=X[q]-cx,dy=Y[q]-cy,r1=sqrt(dx*dx+dy*dy);let t1=Math.atan2(dy,dx),d=t1-t0;if(d<-Math.PI)d+=TAU;else if(d>Math.PI)d-=TAU;if(r1>mx)mx=r1;
   if(d>1e-4){const a=t0/TAU*NT,e=(t0+d)/TAU*NT;for(let i=Math.ceil(a);i<=e;i++){const f=(i-a)/(e-a),z=((i%NT)+NT)%NT;T[z]=r0+(r1-r0)*f;U[z]=k-1+f}}t0=t1;r0=r1}
  b.rmax=mx}
 rAt(b,t){let a=t/TAU*NT;a-=Math.floor(a/NT)*NT;const i=a|0,f=a-i;return b.RT[i%NT]*(1-f)+b.RT[(i+1)%NT]*f}
 solve(dt,its){
  const{X,Y,VX,VY,OX,OY,QX,QY,bs,fs}=this,o=this.o,n=X.length,idle=this.time-(this.busyT||0),g=.16*(fs.length?1:exp(-idle*1.6));
  let pinch=0;const f0=fs[0],f1=fs[1];for(const f of fs)f.sd=0;
  if(f0&&f1){const l0=Math.hypot(f0.ox0-f1.ox0,f0.oy0-f1.oy0),l=Math.hypot(f0.x-f1.x,f0.y-f1.y);pinch=clamp((l0-l-.02)/.10,0,1);if(pinch>0){f0.nx=(f1.x-f0.x)/l;f0.ny=(f1.y-f0.y)/l;f1.nx=-f0.nx;f1.ny=-f0.ny;f0.sd=f1.sd=pinch;f0.arm=f1.arm=0;f0.tb=f1.tb=null}}
  this.pinch=pinch;
  for(const b of bs){const e=b.i*NB,dm=exp(-dt*(b.pop?o.slip*2.6:o.slip)),wd=b.w*(1-exp(-dt*(b.pop?26:7)));b.st=0; // 贴着袋子，转不久
   for(let q=e;q<e+NB;q++){let vx=VX[q]*dm+wd*(Y[q]-b.y),vy=VY[q]*dm-wd*(X[q]-b.x)-g*dt;
    for(const f of fs){if(f.sd>.5)continue;const dx=X[q]-f.x,dy=Y[q]-f.y,r2=dx*dx+dy*dy;if(r2>.16)continue;
     if(f.tb){ // 单按：目标那颗往外鼓，旁边的只被它挤开
      if(f.tb!==b)continue;const w=exp(-r2/.05)*f.F,r=sqrt(r2)+1e-4;vx+=dx/r*w*.9*dt;vy+=dy/r*w*.9*dt}
     else{const w=exp(-r2/.026)*Math.min(1,f.F),k=1-exp(-w*13*dt),r=sqrt(r2)+1e-4;vx+=(f.vx*.92-vx)*k+dx/r*w*3.6*dt;vy+=(f.vy*.92-vy)*k+dy/r*w*3.6*dt}}
    const s=sqrt(vx*vx+vy*vy);if(s>3.5){vx*=3.5/s;vy*=3.5/s}
    OX[q]=X[q];OY[q]=Y[q];X[q]+=vx*dt;Y[q]+=vy*dt}
   b.At=b.A0*(b.sp+b.se)}
  for(const b of bs)this.table(b);
  for(let it=0;it<its;it++){
   // 自己的形状和面积
   for(const b of bs){const e=b.i*NB;let cx=0,cy=0;for(let q=e;q<e+NB;q++){cx+=X[q];cy+=Y[q]}cx/=NB;cy/=NB;let s=0,c=0;for(let q=e;q<e+NB;q++){const x=X[q]-cx,y=Y[q]-cy;c+=QX[q]*x+QY[q]*y;s+=QX[q]*y-QY[q]*x}
    const l=sqrt(s*s+c*c)+1e-9;c/=l;s/=l;b.c=c;b.sn=s;b.x=cx;b.y=cy;const al=b.pop?o.soft:o.firm,sc=b.sc;for(let q=e;q<e+NB;q++){const gx=cx+(QX[q]*c-QY[q]*s)*sc,gy=cy+(QX[q]*s+QY[q]*c)*sc;X[q]+=(gx-X[q])*al;Y[q]+=(gy-Y[q])*al}
    const A=b.A=this.areaOf(b),k=clamp((b.At-A)/(TAU*b.rad)*(b.pop?.30:.5),-.02,.02);for(let k0=0;k0<NB;k0++){const q=e+k0,p=e+(k0+NB-1)%NB,r=e+(k0+1)%NB,nx=Y[r]-Y[p],ny=X[p]-X[r],m=sqrt(nx*nx+ny*ny)+1e-6;X[q]+=nx/m*k;Y[q]+=ny/m*k}}
   // 互相顶住
   for(let i=0;i<bs.length;i++)for(let j=0;j<bs.length;j++){if(i===j)continue;const a=bs[i],b=bs[j],dx=a.x-b.x,dy=a.y-b.y,m=a.rmax+b.rmax+.01;if(dx*dx+dy*dy>m*m)continue;const e=i*NB,rm=b.rmax*b.rmax;
    for(let q=e;q<e+NB;q++){const x=X[q]-b.x,y=Y[q]-b.y,d2=x*x+y*y;if(d2>rm)continue;const d=sqrt(d2)+1e-5,pen=this.rAt(b,Math.atan2(y,x))-d;if(pen<=0)continue;const k=Math.min(.028,pen*.5),z=k/d;X[q]+=x*z;Y[q]+=y*z;a.st+=k;b.st+=k;
     // 反作用推给对面最近的点
     const h=j*NB+((Math.round(this.uAt(b,Math.atan2(y,x)))%NB)+NB)%NB;X[h]-=x*z*.5;Y[h]-=y*z*.5}}
   // 袋壁
   for(let q=0;q<n;q++){const w=wall(X[q],Y[q]);if(w>WR){const l=Math.hypot(X[q],Y[q]),k=(w-WR)*.8/l;X[q]-=X[q]*k;Y[q]-=Y[q]*k;bs[q/NB|0].st+=(w-WR)*.3}}
   // 两指往里拢：每个指腹是一段圆弧，两头的会从旁边滑出去
   if(pinch>0)for(let v=0;v<2;v++){const f=fs[v],Rr=.36,cx=f.x-f.nx*(Rr-.035),cy=f.y-f.ny*(Rr-.035);for(let q=0;q<n;q++){const x=X[q]-cx,y=Y[q]-cy,d2=x*x+y*y;if(d2>Rr*Rr||x*f.nx+y*f.ny<-.05)continue;const d=sqrt(d2)+1e-5,k=Math.min(.02,(Rr-d)*.5)*pinch;X[q]+=x/d*k;Y[q]+=y/d*k;bs[q/NB|0].st+=k*.35}}
  }
  // 速度、留形
  for(const b of bs){const e=b.i*NB,y=(b.pop?o.yield[1]:o.yield[0])*b.rad,rt=1-exp(-dt*(b.pop?15:1.2)),c=b.c,s=b.sn;let vx=0,vy=0,w=0,mx=0,my=0,Aq=0;
   for(let q=e;q<e+NB;q++){VX[q]=(X[q]-OX[q])/dt;VY[q]=(Y[q]-OY[q])/dt;vx+=VX[q];vy+=VY[q];const x=X[q]-b.x,yy=Y[q]-b.y;w+=x*VY[q]-yy*VX[q];
    const lx=(x*c+yy*s)/b.sc,ly=(-x*s+yy*c)/b.sc,dx=lx-QX[q],dy=ly-QY[q],l=sqrt(dx*dx+dy*dy);if(l>y){const k=(1-y/l)*rt;QX[q]+=dx*k;QY[q]+=dy*k}{const L=sqrt(QX[q]*QX[q]+QY[q]*QY[q])+1e-6,h=b.rad*1.42,g=b.rad*.62;if(L>h){QX[q]*=h/L;QY[q]*=h/L}else if(L<g){QX[q]*=g/L;QY[q]*=g/L}}mx+=QX[q];my+=QY[q]} // 不许拉成尖角
   mx/=NB;my/=NB;for(let k=0,p=e+NB-1;k<NB;k++){const q=e+k;QX[q]-=mx;QY[q]-=my}if(b.pop)for(let k=0;k<NB;k++){const q=e+k,p=e+(k+NB-1)%NB,r=e+(k+1)%NB;QX[q]+=((QX[p]+QX[r])*.5-QX[q])*dt*7;QY[q]+=((QY[p]+QY[r])*.5-QY[q])*dt*7}
   for(let k=0,p=e+NB-1;k<NB;k++){const q=e+k;Aq+=QX[p]*QY[q]-QX[q]*QY[p];p=q}b.sc=clamp(sqrt(b.At/(Aq/2)),.6,1.7);
   b.vx=vx/NB;b.vy=vy/NB;b.w=w/NB/(b.rad*b.rad);b.a=Math.atan2(s,c);b.m=clamp((1-.22*(1-b.juice))*b.A0/b.A,.36,1.5);b.s+=(b.st/b.rad-b.s)*.18;
   // 没碎的会滚
   if(!b.pop){const v=Math.hypot(b.vx,b.vy);if(v>.01){const t=Math.min(.2,v*dt/b.rad*o.roll),vx=b.vx*c+b.vy*s,vy=-b.vx*s+b.vy*c,S=sin(t/2)/v,x=-vy*S,y2=vx*S,W=cos(t/2),q=b.q,Q=[W*q[0]+x*q[3]+y2*q[2],W*q[1]+y2*q[3]-x*q[2],W*q[2]+x*q[1]-y2*q[0],W*q[3]-x*q[0]-y2*q[1]],l=Math.hypot(Q[0],Q[1],Q[2],Q[3]);b.q[0]=Q[0]/l;b.q[1]=Q[1]/l;b.q[2]=Q[2]/l;b.q[3]=Q[3]/l}}}
 }
 uAt(b,t){let a=t/TAU*NT;a-=Math.floor(a/NT)*NT;return b.RU[(a+.5|0)%NT]}
 local(b,x,y){const dx=x-b.x,dy=y-b.y,d=Math.hypot(dx,dy)+1e-6,t=Math.atan2(dy,dx),r=d/this.rAt(b,t),u=this.uAt(b,t)/NB*TAU;return[r*cos(u),r*sin(u),r]}
 hitB(x,y,pad){let best=null,bd=9;for(const b of this.bs){const d=Math.hypot(x-b.x,y-b.y),k=d-this.rAt(b,Math.atan2(y-b.y,x-b.x));if(k<bd){bd=k;best=b}}return bd<pad?best:null}
 down(id,x,y){super.down(id,x,y);const f=this.fingers.get(id),b=this.hitB(x,y,.05);f.side=f.sd=0;f.tb=b;f.arm=b&&!b.pop?1:0;f.gone=0;const e=this.events[this.events.length-1];e.on=!!b}
 snap(f){const b=f.tb;if(!b||b.pop)return;this.burst(b,f.x,f.y,0);b.Rc=.62;}
 // 碎一颗：只动这一颗
 burst(b,x,y,chain){const s=this.local(b,x,y);const k=s[2]>.8?.8/s[2]:1;b.hx=s[0]*k;b.hy=s[1]*k;b.pop=1;b.Rc=.50;b.t=this.time;b.sp+=this.o.burst;b.j=1;this.popped++;this.lastPop=this.time;this.res=Math.min(1,this.res+.25);
  for(let i=0;i<=NB;i++){const u=i/NB*TAU,r=i<NB?.62:0,d=(r*cos(u)-b.hx)**2+(r*sin(u)-b.hy)**2;b.hp[i]-=.20*exp(-d/.35)}
  this.deposit(b.x+(x-b.x)*.6,b.y+(y-b.y)*.6,(this.volMax-(this.volB||0))/this.nb*(this.kind===1?.16:.10),this.kind===1?.07:.105,this.kind===1?1:this.R());b.juice-=.10;this.events.push({t:'snap',x:b.x,y:b.y,chain,size:b.rad})}
 soft(dt){
  const fs=this.fs,o=this.o;
  for(const f of fs){if(f.tb&&!f.gone&&Math.hypot(f.x-f.ox0,f.y-f.oy0)>.075){f.gone=1;f.tb=null;f.arm=0}}
  this.solve(dt,3);const free=this.time-this.lastPop>o.chainGap;let cand=null,cv=1;
  for(const b of this.bs){let pr=0,near=0;const he=b.he,hp=b.hp;let lx=0,ly=0,ff=0;
   for(const f of fs){if(f.sd>.5||(f.tb&&f.tb!==b))continue;const d=Math.hypot(f.x-b.x,f.y-b.y);if(d>b.rmax+.10)continue;const s=this.local(b,f.x,f.y);if(s[2]>1.42)continue;const w=f.F*clamp(1.25-s[2]*.75,0,1);if(w>pr){pr=w;lx=s[0];ly=s[1]}if(!f.tb)near=Math.max(near,f.F*(s[2]<1.1?1:.8))}
   // 手指底下的坑：弹回一部分，留下一部分
   const amp=b.pop?.62:.20,k1=1-exp(-dt*22),k0=1-exp(-dt*8);for(let i=0;i<=NB;i++){let tg=0;if(pr>.05){const u=i/NB*TAU,r=i<NB?.62:0;tg=-amp*pr*exp(-((r*cos(u)-lx)**2+(r*sin(u)-ly)**2)/.38)}he[i]+=(tg-he[i])*(tg<he[i]?k1:k0);if(b.pop&&he[i]<hp[i])hp[i]+=(he[i]*.75-hp[i])*Math.min(1,dt*7)*(he[i]*.75<hp[i]?1:0);hp[i]=Math.max(hp[i],-.55)}
   const sq=this.pinch*clamp((b.s-.03)*7,0,1),hard=Math.max(pr,sq);
   b.se+=((b.pop?.17:.045)*pr-b.se)*(1-exp(-dt*(pr>.05?12:16)));
   if(b.pop){b.sp+=dt*hard*(fs[0]&&fs[0].tb===b?.42:.95)*clamp((o.squash-b.sp)/.6,0,1);b.mash=Math.min(1,b.mash+dt*hard*(this.kind===1?1.8:1)*(.55+.5*Math.min(2,this.speed)));b.Rc=Math.min(2.2,b.Rc+dt*hard*(.30+1.9*Math.min(1.5,this.speed)+(sq>.3?.8:0)));b.press=hard}
   else{b.load=near?b.load+dt*near:b.load*exp(-dt*6);const mx=fs.length>1?(fs[0].x+fs[1].x)/2-b.x:0,my=fs.length>1?(fs[0].y+fs[1].y)/2-b.y:0;const v=near?b.load/b.lim:this.pinch>.3?b.s/b.sq*exp(-(mx*mx+my*my)/.11):0; // 挤：离中间越近、受力越大越先爆
    if(v>cv){cv=v;cand=b}}}
  if(cand&&free){let x=cand.x,y=cand.y,bd=9;for(const f of fs){const d=Math.hypot(f.x-x,f.y-y);if(d<bd){bd=d;x=cand.x+clamp(f.x-cand.x,-.1,.1);y=cand.y+clamp(f.y-cand.y,-.1,.1)}}this.burst(cand,x,y,1)}
 }
 buildCells(){
  const o=this.o,R=this.R,bs=this.bs;this.wk=0;this.cells=[];this.bonds=[];const V=[],T=[];
  // 做三种裂法，转个角度分给每颗
  for(let i=0;i<3;i++){const t=Object.create(Sim.prototype);t.R=R;t.sh=null;t.cr=1;t.sr=0;t.f=Object.assign({},this.f,{ax:1,ay:1,k:0,cells:o.cells,clusters:this.f.clusters});Sim.prototype.buildCells.call(t);T.push(t)}
  for(const b of bs){const t=T[b.i%3],a=R()*TAU,c=cos(a),s=sin(a),rot=(x,y)=>[x*c-y*s,x*s+y*c],c0=this.cells.length,v0=V.length/6,n=t.nc;b.c0=c0;let ve=0;
   for(const k of t.cells){const S=rot(k.s[0],k.s[1]),C={i:c0+k.i,b:b.i,s:S,w:[S[0]*b.rad,S[1]*b.rad],area:k.area,x:0,y:0,fr:null};this.cells.push(C);b.cells.push(C)}
   const lim=t.verts.length;for(let q=0;q<lim;q+=6){if(t.verts[q+4]>=n)break;const p=rot(t.verts[q],t.verts[q+1]),e=rot(t.verts[q+2],t.verts[q+3]);V.push(p[0],p[1],e[0],e[1],c0+t.verts[q+4],t.verts[q+5])}
   for(const k of t.bonds){const S=rot(k.s[0],k.s[1]),B={a:c0+k.a,b:c0+k.b,s:S,w:[S[0]*b.rad,S[1]*b.rad],L:k.L*b.rad,k:this.f.strength*(.42+.75*R())*(k.k>this.f.strength*1.2?1.5:1),br:0,hl:0,open:0,str:0,v:k.v.map(q=>q+v0)};this.bonds.push(B);b.bonds.push(B)}}
  const n=this.nc=this.cells.length,nc=this.nCr=Math.min(120,510-n);this.crumbs=[];const Bv=[];
  for(let i=0;i<nc;i++){const a=R()*TAU,r=sqrt(R())*.7,s=[cos(a)*r,sin(a)*r],sz=.035+.075*R()*R(),m=3+(R()*3|0),pp=[];for(let k=0;k<m;k++){const t=(k+R()*.6)/m*TAU,q=sz*(.7+.6*R());pp.push([s[0]+cos(t)*q,s[1]+sin(t)*q])}
   for(let k=0;k<m;k++){Bv.push(V.length/6);const A=pp[k],B=pp[(k+1)%m];V.push(s[0],s[1],s[0],s[1],n+i,sz*.6,A[0],A[1],s[0],s[1],n+i,0,B[0],B[1],s[0],s[1],n+i,0)}
   this.crumbs.push({on:0,b:i%bs.length,r:sz*.2,x:9,y:9,vx:0,vy:0,a:R()*6,va:0,z:0,lift:0,vl:0,tx:R()-.5,ty:R()-.5,flip:R()<.3?1:0,loose:1,i:n+i})}
  this.verts=new Float32Array(V);this.brk=new Float32Array(V.length/6);for(const q of Bv)this.brk.fill(1,q,q+3);this.brkDirty=true;this.b0=1e9;this.b1=0;this.nAll=n+nc;this.cellTex=new Float32Array(512*3*4);
  this.adj=this.cells.map(()=>[]);for(const b of this.bonds){this.adj[b.a].push(b);this.adj[b.b].push(b)}
 }
 anchor(F){const b=this.bs[this.cells[F.cells[0]].b],p=this.mapB(b,F.rc[0]/b.rad,F.rc[1]/b.rad);F.ax=p[0];F.ay=p[1];F.aa=b.a}
 // 冰沙袋：碎冰先铺满一袋，果子埋在里面；c 是染色深浅
 fill(){if(this.kind!==1)return;const B=ITEMS[this.id].goo.base,h=B===undefined?.075:B,R=this.R,a=R()*6,b=R()*6;if(!h)return;let v=0;for(let q=0;q<GG*GG;q++){const x=(q%GG+.5)/GG*2-1,y=((q/GG|0)+.5)/GG*2-1,w=wall(x,y);if(w>WR+.005)continue;const g=h*clamp((WR+.02-Math.max(w,Math.hypot(x,y)*.84))/.07,.35,1)*(1+.22*sin(x*7+a)*cos(y*6+b)+.12*sin(x*15+y*11+b));this.q_g[q]=g;this.q_c[q]=0;v+=g}this.vol+=v;this.volMax+=v;this.volB=v;this.pj0=0;this.pj1=GG-1;this.gk=1;this.hide=new Float32Array(GB*GB)}
 angOf(c){return this.bs[c.b].a}
 scaleOf(c){return this.bs[c.b].rad}
 mapB(b,sx,sy){const r=sqrt(sx*sx+sy*sy);let u=Math.atan2(sy,sx)/TAU*NB;u-=Math.floor(u/NB)*NB;const i=u|0,f=u-i,e=b.i*NB,p=e+i%NB,q=e+(i+1)%NB;return[b.x+r*(this.X[p]*(1-f)+this.X[q]*f-b.x),b.y+r*(this.Y[p]*(1-f)+this.Y[q]*f-b.y)]}
 cellMap(c,wx,wy){if(c.fr)return super.cellMap(c,wx,wy);const b=this.bs[c.b];return this.mapB(b,wx/b.rad,wy/b.rad)}
 fract(dt){
  let n=0,cx=0,cy=0;const hit=this.hitL||(this.hitL=[]),CAP=7;hit.length=0;
  for(const b of this.bs){if(!b.pop||n>=CAP||b.done===b.bonds.length)continue;if(b.Rc===b.Rl&&this.time-b.t>.3)continue;b.Rl=b.Rc;const R2=b.Rc*b.Rc;b.done=0;
   for(const k of b.bonds){if(k.br){b.done++;continue}if(n>=CAP){b.Rl=-1;break}const dx=k.s[0]-b.hx,dy=k.s[1]-b.hy,ld=1.75*exp(-(dx*dx+dy*dy)/R2);if(ld<k.k)continue;k.br=1;k.t=this.time;hit.push(k);n++;cx+=b.x;cy+=b.y;for(const s of k.v){this.brk[s]=this.brk[s+1]=this.brk[s+2]=1;if(s<this.b0)this.b0=s;if(s+3>this.b1)this.b1=s+3}}}
  if(!n)return;for(const b of this.bs)if(b.pop)for(const c of b.cells){const p=this.cellMap(c,c.w[0],c.w[1]);c.x=p[0];c.y=p[1]}
  this.broken+=n;this.brkDirty=true;this.rebuild();const R=this.R;
  for(const b of hit)if(R()<.24){const k=this.crumbs.find(c=>!c.on);if(k){const c=this.cells[b.a];k.on=1;k.b=c.b;k.x=c.x;k.y=c.y;const a=R()*TAU,v=.12+R()*.6;k.vx=cos(a)*v;k.vy=sin(a)*v;k.va=(R()-.5)*14;k.lift=.015;k.vl=.3+R()*.5}}
  this.events.push({t:'crack',n,x:cx/n,y:cy/n,s:1})
 }
 fragStep(dt){if(this.tick&1)super.fragStep(dt*2)}
 spread(dt){ // 碎片互相让开：只看同格的
  const L=this.frags,G=this.sg||(this.sg=new Map());G.clear();for(const A of L){if(A.loose<.1)continue;const k=((A.x+1)*9|0)*20+((A.y+1)*9|0);let l=G.get(k);if(!l)G.set(k,l=[]);if(l.length<9)l.push(A)}
  for(const l of G.values())for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){const A=l[i],B=l[j],X=B.x-A.x,Y=B.y-A.y,m=(A.r+B.r)*.8,d2=X*X+Y*Y;if(d2>m*m||d2<1e-9)continue;const d=sqrt(d2),p=(m-d)*.06;A.x-=X/d*p;A.y-=Y/d*p;B.x+=X/d*p;B.y+=Y/d*p}}
 goo(dt){super.goo(dt);let M=this.wm;if(!M){M=[];for(let q=0;q<GG*GG;q++)if(wall((q%GG+.5)/GG*2-1,((q/GG|0)+.5)/GG*2-1)>WR+.012)M.push(q);M=this.wm=Uint16Array.from(M)}const g=this.q_g;for(let i=0;i<M.length;i++)g[M[i]]=0;if(this.kind===1)this.stir(dt)}
 // 揉到哪里，颜色就往哪里化开；爆开的果子慢慢混进冰里
 stir(dt){const c=this.q_c,g=this.q_g;for(const f of this.fs){const r=.17,i0=Math.max(1,((f.x-r)*.5+.5)*GG|0),i1=Math.min(GG-2,((f.x+r)*.5+.5)*GG|0),j0=Math.max(1,((f.y-r)*.5+.5)*GG|0),j1=Math.min(GG-2,((f.y+r)*.5+.5)*GG|0),k=Math.min(.22,dt*(3+16*Math.min(2,this.speed))*f.F*.25);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const q=j*GG+i;c[q]+=((c[q-1]+c[q+1]+c[q-GG]+c[q+GG])*.25-c[q])*k*4*(g[q]>1e-4?1:0)}}
  for(const b of this.bs)if(b.pop&&b.press>.05){const n=6;for(let z=0;z<n;z++){const t=this.R()*TAU,r=this.rAt(b,t)*sqrt(this.R())*1.12,i=((b.x+cos(t)*r)*.5+.5)*GG|0,j=((b.y+sin(t)*r)*.5+.5)*GG|0;if(i>1&&j>1&&i<GG-2&&j<GG-2)for(const q of[j*GG+i,j*GG+i+1,j*GG+GG+i,j*GG+i-1,j*GG-GG+i])c[q]=Math.min(1,c[q]+.10*b.press)}}} // 汁水不漫过封边
 ooze(dt){this.res*=exp(-dt*1.1);const R=this.R,per=(this.volMax-(this.volB||0))/this.nb;for(const b of this.bs){if(!b.pop||b.juice<=.02)continue;b.j*=exp(-dt*2.2);const am=Math.min(b.juice,dt*((b.press||0)*.85+b.j*.35));if(am<1e-4)continue;b.juice-=am;const k=b.bonds[R()*b.bonds.length|0],q=k.br?k.s:[b.hx,b.hy],p=this.mapB(b,q[0],q[1]);this.deposit(p[0],p[1],am*per,this.kind===1?.06:.034,this.kind===1?1:R())}}
 cover(){const Hb=this.Hb,H=this.f.H/this.f.ax,bX=this.bvx,bY=this.bvy,bD=this.bD,hd=this.hide;Hb.fill(0);if(hd)hd.fill(0);for(let q=0;q<GB*GB;q++){bX[q]*=.85;bY[q]*=.85;bD[q]=0}
  for(const b of this.bs){this.table(b);const m=b.rmax,x0=Math.max(0,Math.ceil(((b.x-m)*.5+.5)*GB-.5)),x1=Math.min(GB-1,((b.x+m)*.5+.5)*GB-.5|0),y0=Math.max(0,Math.ceil(((b.y-m)*.5+.5)*GB-.5)),y1=Math.min(GB-1,((b.y+m)*.5+.5)*GB-.5|0),he=b.he,hp=b.hp,hc=1+he[NB]+hp[NB];
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const dx=(x+.5)/GB*2-1-b.x,dy=(y+.5)/GB*2-1-b.y,d2=dx*dx+dy*dy;if(d2>m*m)continue;const t=Math.atan2(dy,dx),r=sqrt(d2)/this.rAt(b,t);if(r>=1)continue;const k=(this.uAt(b,t)+.5|0)%NB,h=H*b.rad*sqrt(1-r*r)*Math.max(.2,b.m*mix(hc,1+he[k]+hp[k],Math.min(1,r/.7))),q=y*GB+x;if(h>Hb[q]){Hb[q]=h;bX[q]=b.vx-b.w*.35*dy;bY[q]=b.vy+b.w*.35*dx;bD[q]=b.pop;if(hd)hd[q]=b.pop?1-.95*Math.min(1,b.mash*1.25):1}}}}
 pack(){
  const T=this.btx;for(const b of this.bs){const e=b.i*32*4,o=b.i*NB;for(let k=0;k<NB;k++){T[e+k*4]=this.X[o+k]-b.x;T[e+k*4+1]=this.Y[o+k]-b.y;T[e+k*4+2]=b.m*(1+b.he[k]+b.hp[k])}
   let z=e+NB*4;T[z]=b.x;T[z+1]=b.y;T[z+2]=b.m*(1+b.he[NB]+b.hp[NB]);T[z+3]=b.rad;z+=4;T[z]=b.v;T[z+1]=b.tint;T[z+2]=b.pop?.12+.88*b.mash:0;T[z+3]=0;z+=4;T[z]=b.q[0];T[z+1]=b.q[1];T[z+2]=b.q[2];T[z+3]=b.q[3]}
  super.pack();const W=512*8,C=this.cellTex;for(const c of this.cells){C[W+c.i*4+3]=c.b;if(!c.fr)C[W+c.i*4+2]=Math.min(1,this.grid(this.q_g,GG,this.bs[c.b].x+c.s[0]*this.bs[c.b].rad,this.bs[c.b].y+c.s[1]*this.bs[c.b].rad)*16)}for(const k of this.crumbs)C[W+k.i*4+3]=k.b
 }
 stage(){return this.popped<1?0:this.popped<this.nb*.55?1:2}
}
window.Bag=Bag;
})();
