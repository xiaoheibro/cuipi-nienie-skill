/* MIT License

Copyright (c) 2026 小黑AGI

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
 */
/* 物理：软体网格 + 壳的断键 + 碎片刚体 + 稠流心 + 拉丝。坐标系 [-1,1]，y 向上 */
(function(){
const NL0=29, NLS=((ITEMS[CURRENT].performance||{}).grid||37), GS=192, SR=1.15, GB=64, GG=128, TAU=Math.PI*2;
const clamp=(x,a,b)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t;
const FRUITS={};for(const k in ITEMS){const t=ITEMS[k],a=t.shape,b=t.shell;if(a.from==='image'){a.ax=a.ay=a.size||.68;a.taper=a.rot=0}const g=t.goo.type||'';FRUITS[k]={type:/slush|冰沙/.test(g)?1:/soda|汽水/.test(g)?2:0,back:t.flesh.back===undefined?.5:t.flesh.back,name:t.name,ax:a.ax,ay:a.ay,k:a.taper||0,rot:a.rot||0,H:a.height,th:b.thick,cells:b.cells,clusters:b.clusters,strength:b.strength,snapAt:b.snapAt,visc:t.goo.thick,amount:t.goo.amount,hold:t.flesh.hold,grain:t.grain,hint:t.hint}}
function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

class Sim{
 constructor(id,seed){
  this.id=id;const f=this.f=FRUITS[id];const sh=this.sh=ITEMS[id].shape.from==='image'?(window.SHAPES||{})[id]:null,NL=this.NL=sh?NLS:NL0;this.kind=f.type;this.gas=0;this.trv=0;this.kx=0;this.ky=0;this.R=rng(seed||(Math.random()*1e9));
  this.cr=Math.cos(f.rot);this.sr=Math.sin(f.rot);
  const n=NL*NL;
  for(const k of ['dx','dy','vx','vy','px','py','e','M','mu','D','rx','ry','rh','ax','ay','t1'])this['n_'+k]=new Float32Array(n);
  for(let j=0;j<NL;j++)for(let i=0;i<NL;i++){const q=j*NL+i,s=[(i/(NL-1)*2-1)*SR,(j/(NL-1)*2-1)*SR],p=this.S(s[0],s[1]);
   this.n_rx[q]=p[0];this.n_ry[q]=p[1];}
  this.latA=new Float32Array(n*4);this.latB=new Float32Array(n*4);
  this.Hb=new Float32Array(GB*GB);this.Hf=new Float32Array(GB*GB);this.bvx=new Float32Array(GB*GB);this.bvy=new Float32Array(GB*GB);this.bD=new Float32Array(GB*GB);
  this.baseTex=new Float32Array(GB*GB*4);
  const m=GG*GG;for(const k of ['g','c','u','v','g2','c2','u2','v2','hh','vx','vy'])this['q_'+k]=new Float32Array(m);
  this.gooTex=new Float32Array(m*4);
  this.fingers=new Map();this.fs=[];this.tick=0;this.pj0=GG;this.pj1=0;this.lastHit=-9;this.strands=[];this.res=0;this.vol=0;this.volMax=f.amount;this.broken=0;this.events=[];this.time=0;this.speed=0;this.gooTouch=0;
  this.buildSoft();this.buildCells();this.rebuild(true);if(this.kind)this.fill();this.raster();this.pack();
 }
 S(x,y){const f=this.f,X=f.ax*x*(1+f.k*y),Y=f.ay*y;return[X*this.cr-Y*this.sr,X*this.sr+Y*this.cr]}
 Si(X,Y){const f=this.f,a=X*this.cr+Y*this.sr,b=-X*this.sr+Y*this.cr,y=b/f.ay;return[a/(f.ax*(1+f.k*clamp(y,-1.6,1.6))),y]}
 lat(arr,sx,sy){const NL=this.NL;let a=clamp((sx/SR*.5+.5)*(NL-1),0,NL-1.001),b=clamp((sy/SR*.5+.5)*(NL-1),0,NL-1.001);const i=a|0,j=b|0;a-=i;b-=j;const q=j*NL+i;
  return (arr[q]*(1-a)+arr[q+1]*a)*(1-b)+(arr[q+NL]*(1-a)+arr[q+NL+1]*a)*b}
 grid(arr,N,x,y){let a=clamp((x*.5+.5)*N-.5,0,N-1.001),b=clamp((y*.5+.5)*N-.5,0,N-1.001);const i=a|0,j=b|0;a-=i;b-=j;const q=j*N+i;
  return (arr[q]*(1-a)+arr[q+1]*a)*(1-b)+(arr[q+N]*(1-a)+arr[q+N+1]*a)*b}
 sd(x,y){return this.shp(this.sh.d,x,y)}
 shp(A,x,y){let a=clamp((x/SR*.5+.5)*GS-.5,0,GS-1.001),b=clamp((y/SR*.5+.5)*GS-.5,0,GS-1.001);const i=a|0,j=b|0;a-=i;b-=j;const q=j*GS+i;return(A[q]*(1-a)+A[q+1]*a)*(1-b)+(A[q+GS]*(1-a)+A[q+GS+1]*a)*b}
 any(){const R=this.R;if(!this.sh){const a=R()*TAU,r=Math.sqrt(R());return[Math.cos(a)*r,Math.sin(a)*r]}for(let i=0;i<400;i++){const x=R()*2.1-1.05,y=R()*2.1-1.05;if(this.sd(x,y)>.015)return[x,y]}return[0,0]}
 fill(){}
 warp(p){ // 只跟位置有关的扰动：相邻两片共用，边缘自然毛糙又严丝合缝
  const x=p[0],y=p[1],k=this.wk,r=x*x+y*y,a=this.sh?1:clamp((1-r)*4,0,1);
  const wx=.026*Math.sin(y*9+k)+.012*Math.sin(x*23+y*17+k*2)+.006*Math.sin(y*61-x*37+k);
  const wy=.026*Math.sin(x*8+k*3)+.012*Math.sin(y*21-x*19+k)+.006*Math.sin(x*57+y*43+k*2);
  return[x+wx*a,y+wy*a]}
 buildCells(){
  const R=this.R,f=this.f,N=f.cells;this.wk=R()*10;
  // 疏密不均的种子：碎片天然大小不一
  const hs=[];const sh=this.sh,ks=sh?Math.sqrt(sh.area/Math.PI):1;for(let i=0;i<7;i++){const q=this.any();hs.push([q[0]*.95,q[1]*.95])}
  const pts=[];let guard=0;
  while(pts.length<N&&guard++<60000){const q=this.any(),x=q[0]*(sh?1:.985),y=q[1]*(sh?1:.985);
   let d=9;for(const h of hs)d=Math.min(d,Math.hypot(x-h[0],y-h[1]));
   const md=(.045+.10*clamp(d/.55,0,1)*(.6+.6*R()))*(1-guard/90000)*ks;let ok=true;
   for(const p of pts)if((p[0]-x)**2+(p[1]-y)**2<md*md){ok=false;break}
   if(ok)pts.push([x,y])}
  const n=this.nc=pts.length;const cells=this.cells=[];const bondMap=new Map();this.bonds=[];
  const disc=[];if(sh)for(const[x,y]of[[-1.1,-1.1],[1.1,-1.1],[1.1,1.1],[-1.1,1.1]])disc.push({x,y,n:-1});else for(let i=0;i<72;i++){const a=i/72*TAU;disc.push({x:Math.cos(a),y:Math.sin(a),n:-1})}
  // 外形从图里来：每片真正落在轮廓里的面积和重心，按格子数出来
  const index=sh&&ITEMS[this.id]&&ITEMS[this.id].layers?(this.cellAt=new Uint16Array(GS*GS/4)):null;
  let sa=null;if(sh){sa=pts.map(()=>[0,0,0]);const e=2*SR/GS,B=new Map(),K=12,key=(a,b)=>a*64+b;pts.forEach((p,i)=>{const k=key((p[0]+1.2)*K/2.4|0,(p[1]+1.2)*K/2.4|0);B.has(k)?B.get(k).push(i):B.set(k,[i])});for(let j=1;j<GS;j+=2)for(let i=1;i<GS;i+=2){if(sh.d[j*GS+i]<=0)continue;const x=(i+.5)*e-SR,y=(j+.5)*e-SR,I=(x+1.2)*K/2.4|0,J=(y+1.2)*K/2.4|0;let bd=9,b=-1;for(let r=1;r<4&&(b<0||r<3);r++)for(let a=-r;a<=r;a++)for(let c=-r;c<=r;c++){const l=B.get(key(I+a,J+c));if(l)for(const k of l){const d=(pts[k][0]-x)**2+(pts[k][1]-y)**2;if(d<bd){bd=d;b=k}}}if(b>=0){if(index)index[(j>>1)*(GS>>1)+(i>>1)]=b+1;const s=sa[b];s[0]+=x;s[1]+=y;s[2]++}}for(const s of sa){s[0]/=s[2]||1;s[1]/=s[2]||1;s[2]*=e*e*4}}
  for(let i=0;i<n;i++){let poly=disc;const[p,q]=pts[i];
   const near=[];for(let j=0;j<n;j++){const a=pts[j][0]-p,b=pts[j][1]-q,e=a*a+b*b;if(j!==i&&(sh||e<.5))near.push([e,j])}near.sort((a,b)=>a[0]-b[0]);let far=9;
   for(const[dd,j]of near){if(dd>far)break;const dx=pts[j][0]-p,dy=pts[j][1]-q;
    const mx=p+dx/2,my=q+dy/2;const out=[];let cut=false;
    for(let k=0;k<poly.length;k++){const A=poly[k],B=poly[(k+1)%poly.length];const da=(A.x-mx)*dx+(A.y-my)*dy,db=(B.x-mx)*dx+(B.y-my)*dy;
     if(da<=0){out.push(A);if(db>0){const t=da/(da-db);out.push({x:mix(A.x,B.x,t),y:mix(A.y,B.y,t),n:j});cut=true}}
     else if(db<=0){const t=da/(da-db);out.push({x:mix(A.x,B.x,t),y:mix(A.y,B.y,t),n:A.n});cut=true}}
    if(cut){poly=out;far=0;for(const P of poly)far=Math.max(far,(P.x-p)**2+(P.y-q)**2);far*=4.01}if(!poly.length)break}
   let area=0,cx=0,cy=0;for(let k=0;k<poly.length;k++){const A=poly[k],B=poly[(k+1)%poly.length],c=A.x*B.y-B.x*A.y;area+=c;cx+=(A.x+B.x)*c;cy+=(A.y+B.y)*c}
   cx/=3*area;cy/=3*area;area/=2;if(sa){area=Math.max(1e-4,sa[i][2]);if(sa[i][2]>0){cx=sa[i][0];cy=sa[i][1]}else{cx=p;cy=q}}
   const W=this.S(cx,cy);
   cells.push({i,s:[cx,cy],w:W,poly,r:Math.sqrt(area/Math.PI)*f.ax,area,dmg:0,flip:0,clu:0,x:W[0],y:W[1]});
  }
  // 簇：簇内粘得更牢，裂开时先成大片、再碎成小片
  const K=f.clusters,seeds=[];for(let i=0;i<K;i++)seeds.push(pts[(R()*n)|0]);
  for(const c of cells){let b=9;seeds.forEach((s,k)=>{const d=Math.hypot(c.s[0]-s[0],c.s[1]-s[1])*(.7+.5*((k*37%11)/11));if(d<b){b=d;c.clu=k}})}
  const V=[],Bv=[];const push=(s,c,d,b)=>V.push(s[0],s[1],c.s[0],c.s[1],c.i,d);
  this.edgeVerts=[];
  for(const c of cells){const C=c.s;
   for(let k=0;k<c.poly.length;k++){const A=c.poly[k],B=c.poly[(k+1)%c.poly.length],L=Math.hypot(B.x-A.x,B.y-A.y);if(L<1e-5)continue;
    let bi=-1,inn=1;if(sh){inn=0;for(let t=0;t<=4;t++)if(this.sd(mix(A.x,B.x,t/4),mix(A.y,B.y,t/4))>.004)inn++}if(A.n>=0&&inn){const key=c.i<A.n?c.i*1000+A.n:A.n*1000+c.i;if(!bondMap.has(key)){bondMap.set(key,this.bonds.length);let mt=.5;if(sh){let bd=-9;for(let t=1;t<8;t++){const d=this.sd(mix(A.x,B.x,t/8),mix(A.y,B.y,t/8));if(d>bd){bd=d;mt=t/8}}}const m=this.warp([mix(A.x,B.x,mt),mix(A.y,B.y,mt)]);const same=cells[A.n]&&c.clu===cells[A.n].clu;
      this.bonds.push({a:Math.min(c.i,A.n),b:Math.max(c.i,A.n),s:m,w:this.S(m[0],m[1]),L,k:f.strength*(.42+.75*R())*(same?1.75:1),br:0,hl:0,open:0,str:0,v:[]})}
      bi=bondMap.get(key)}
    const seg=A.n<0?1:Math.max(1,Math.min(5,Math.ceil(L/.03)));let P=A.n<0?[A.x,A.y]:this.warp([A.x,A.y]);const cc=C;
    for(let t=1;t<=seg;t++){const Q0=[mix(A.x,B.x,t/seg),mix(A.y,B.y,t/seg)],Q=A.n<0?Q0:this.warp(Q0);
     const h=Math.abs((Q[0]-P[0])*(cc[1]-P[1])-(Q[1]-P[1])*(cc[0]-P[0]))/Math.max(1e-5,Math.hypot(Q[0]-P[0],Q[1]-P[1]));
     const st=V.length/6;push(cc,c,h);push(P,c,0);push(Q,c,0);if(bi>=0)this.bonds[bi].v.push(st);P=Q}}
  }
  // 碎屑
  this.nCr=130;this.crumbs=[];
  for(let i=0;i<this.nCr;i++){const s=this.any().map(v=>sh?v:v*.8),sz=(.010+.026*R()*R())/f.ax,m=3+(R()*3|0),id=n+i,c={s,i:id};const pp=[];
   for(let k=0;k<m;k++){const t=(k+R()*.6)/m*TAU,q=sz*(.7+.6*R());pp.push([s[0]+Math.cos(t)*q,s[1]+Math.sin(t)*q])}
   for(let k=0;k<m;k++){const st=V.length/6;push(s,c,sz*.6);push(pp[k],c,0);push(pp[(k+1)%m],c,0);Bv.push(st)}
   this.crumbs.push({on:0,r:sz*f.ax,x:9,y:9,vx:0,vy:0,a:R()*6,va:0,z:0,lift:0,vl:0,tx:(R()-.5),ty:(R()-.5),flip:R()<.35?1:0,loose:1,i:id})}
  this.verts=new Float32Array(V);this.brk=new Float32Array(V.length/6);for(const s of Bv)this.brk.fill(1,s,s+3);this.brkDirty=true;this.b0=1e9;this.b1=0;
  this.nAll=n+this.nCr;this.cellTex=new Float32Array(512*3*4);
  this.adj=cells.map(()=>[]);this.bonds.forEach(b=>{this.adj[b.a].push(b);this.adj[b.b].push(b)});
  for(const c of cells){c.fr=null}
 }
 rebuild(first){
  const n=this.nc,comp=new Int32Array(n).fill(-1),lists=[];
  for(let i=0;i<n;i++){if(comp[i]>=0)continue;const L=[i];comp[i]=lists.length;for(let h=0;h<L.length;h++)for(const b of this.adj[L[h]]){if(b.br)continue;const o=b.a===L[h]?b.b:b.a;if(comp[o]<0){comp[o]=lists.length;L.push(o)}}lists.push(L)}
  const R=this.R,old=this.frags||[];this.frags=[];
  for(const L of lists){const c0=this.cells[L[0]],P=c0.fr;
   if(!P&&L.length>(this.keep||9)){for(const i of L)this.cells[i].fr=null;continue}
   if(P&&P.cells.length===L.length){this.frags.push(P);continue}
   let ax=0,ay=0,A=0,px=0,py=0,sx=0,sy=0;for(const i of L){const c=this.cells[i];ax+=c.w[0]*c.area;ay+=c.w[1]*c.area;px+=c.x*c.area;py+=c.y*c.area;sx+=c.s[0]*c.area;sy+=c.s[1]*c.area;A+=c.area}
   const F={cells:L,rc:[ax/A,ay/A],s:[sx/A,sy/A],x:px/A,y:py/A,vx:P?P.vx:0,vy:P?P.vy:0,a:(P?P.a:this.angOf(c0)),va:0,r:Math.sqrt(A/Math.PI)*this.scaleOf(c0),b:c0.b,loose:P?P.loose:0,
     lift:P?P.lift:0,vl:0,tx:(R()-.5)*.22,ty:(R()-.5)*.22,lay:R(),flip:P?P.flip:0,curv:P?P.curv:1,z:0,born:this.time,glue:1,ad:R(),rub:0,dmg:P?P.dmg||0:0,ox:0,oy:0,da:0,ax:0,ay:0,aa:0};
   if(!first){this.anchor(F);F.ox=clamp(F.x-F.ax,-.05,.05);F.oy=clamp(F.y-F.ay,-.05,.05);F.da=P?F.a-F.aa+(R()-.5)*.10:(R()-.5)*.14;if(P&&!P.glue)F.glue=0}
   if(!first)F.vl=.12*R();
   for(const i of L)this.cells[i].fr=F;this.frags.push(F)}
 }
 // 这块碎片底下的软芯现在在哪、转了多少
 anchor(F){const w=F.rc,e=.05,S=F.sa||(F.sa=[this.Si(w[0],w[1]),this.Si(w[0]+e,w[1]),this.Si(w[0],w[1]+e)]),X=this.n_dx,Y=this.n_dy,[a,b,c]=S,x=this.lat(X,a[0],a[1]),y=this.lat(Y,a[0],a[1]),xx=this.lat(X,b[0],b[1])-x,yx=this.lat(Y,b[0],b[1])-y,xy=this.lat(X,c[0],c[1])-x,yy=this.lat(Y,c[0],c[1])-y;F.ax=w[0]+x;F.ay=w[1]+y;F.aa=Math.atan2(yx-xy,Math.max(.02,2*e+xx+yy))}
 angOf(){return 0}
 scaleOf(){return this.f.ax}
 cellMap(c,wx,wy){ // 静止坐标 -> 当前坐标
  const F=c.fr;if(!F){const s=this.Si(wx,wy);return[wx+this.lat(this.n_dx,s[0],s[1]),wy+this.lat(this.n_dy,s[0],s[1])]}
  const a=wx-F.rc[0],b=wy-F.rc[1],C=Math.cos(F.a),S=Math.sin(F.a);return[F.x+a*C-b*S,F.y+a*S+b*C]}
 down(id,x,y){const f={x,y,vx:0,vy:0,tx:x,ty:y,ox:x,oy:y,F:.26,t:0,tap:1,rays:[],on:1,id,q:[],st0:0,kick:0};const k=3+(this.R()*3|0),a0=this.R()*TAU;for(let i=0;i<k;i++)f.rays.push(a0+(i+this.R()*.6)*TAU/k);
  f.anch=[];for(let i=0;i<4;i++){f.anch.push([(this.R()-.5)*.24,(this.R()-.5)*.24,.55+this.R()*.45,this.R()])}
  const u=this.rimAt(x,y),X=this.cx-x,Y=this.cy-y,l=Math.hypot(X,Y)+1e-4;f.side=clamp((u-.66)/.2,0,1);f.ix=X/l;f.iy=Y/l;if(this.sh){f.side=0;if(this.grid(this.Hb,GB,x,y)<.012){let bd=.3;f.side=1;for(let i=0;i<16;i++){const c=Math.cos(i/16*TAU),n=Math.sin(i/16*TAU);for(let r=.03;r<bd;r+=.02)if(this.grid(this.Hb,GB,x+c*r,y+n*r)>.03){bd=r;f.ix=c;f.iy=n;break}}}}f.ox0=x;f.oy0=y;f.sd=f.side;
  {const s=this.Si(x,y),D0=this.lat(this.n_D,clamp(s[0],-1,1),clamp(s[1],-1,1));f.arm=D0<.35&&f.side<1&&this.grid(this.Hb,GB,x,y)>.02?1:0;f.lim=this.f.snapAt*(.94+.12*this.R())} // 壳还硬着：先顶住，过了临界点再塌
  this.fingers.set(id,f);this.hitGoo=this.grid(this.q_g,GG,x,y);this.events.push({t:'press',x,y,on:this.grid(this.Hb,GB,x,y)>.02,goo:this.hitGoo})}
 move(id,x,y){const f=this.fingers.get(id);if(f&&f.on)f.q.push(x,y)}
 up(id){const f=this.fingers.get(id);if(f&&f.on){f.on=0;f.hold=Math.max((f.arm?.17:.13)-f.t,0);const q=f.q;if(q.length){f.tx=q[q.length-2];f.ty=q[q.length-1];q.length=0}if(f.F>.45&&f.t>.12)this.events.push({t:'release',F:f.F})}}
 deposit(x,y,amt,rad,c){const i0=Math.max(1,((x-rad)*.5+.5)*GG|0),i1=Math.min(GG-2,((x+rad)*.5+.5)*GG+1|0),j0=Math.max(1,((y-rad)*.5+.5)*GG|0),j1=Math.min(GG-2,((y+rad)*.5+.5)*GG+1|0);
  let W=0;const r2=rad*rad;for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const X=(i+.5)/GG*2-1-x,Y=(j+.5)/GG*2-1-y,w=1-(X*X+Y*Y)/r2;if(w>0)W+=w}
  if(!W)return;for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const X=(i+.5)/GG*2-1-x,Y=(j+.5)/GG*2-1-y,w=1-(X*X+Y*Y)/r2;if(w>0){const q=j*GG+i,a=amt*w/W,g=this.q_g[q];this.q_c[q]=(this.q_c[q]*g+c*a)/(g+a);this.q_g[q]=g+a}}
  this.vol+=amt;if(j0<this.pj0)this.pj0=j0;if(j1>this.pj1)this.pj1=j1}
 /* 固定 1/120 秒一小步。软体每步都算；栅格和流心隔步轮流算，工作量摊平 */
 step(dt,k=0,n=1){
  this.time+=dt;let act=0,spd=0;const fs=this.fs;
  for(const[id,f]of this.fingers){f.t+=dt;const q=f.q;if(q.length){const m=Math.max(1,Math.ceil(q.length/2/(n-k)));f.tx=q[m*2-2];f.ty=q[m*2-1];q.splice(0,m*2)}
   const ox=f.x,oy=f.y,s=1-Math.exp(-dt*95);f.x+=(f.tx-f.x)*s;f.y+=(f.ty-f.y)*s;
   f.vx=mix(f.vx,(f.x-ox)/dt,.3);f.vy=mix(f.vy,(f.y-oy)/dt,.3);const sp=Math.hypot(f.vx,f.vy);f.kick=Math.max(0,f.kick-dt*9);
   if(f.on||f.hold>0){if(!f.on)f.hold-=dt;
    if(this.charge&&!this.popped)this.charge(f,dt);else if(f.arm){f.F+=dt*3.8;if(!f.st0&&f.F>f.lim*.72){f.st0=1;this.events.push({t:'strain'})}
     if(Math.hypot(f.x-f.ox0,f.y-f.oy0)>.07)f.arm=0;else if(f.F>=f.lim){f.arm=0;f.kick=1;f.F+=.22;f.t=Math.max(f.t,.12);this.snap(f)}}
    else{const goal=.66+.55*(1-Math.exp(-Math.max(0,f.t-.12)*1.9))+Math.min(.2,sp*.08);f.F+=(goal-f.F)*(1-Math.exp(-dt*(f.F>goal?5:26)))}}
   else{f.F-=dt*7;if(f.F<=0){this.release(f);this.fingers.delete(id);continue}}
   act=Math.max(act,f.F);spd=Math.max(spd,sp)}
  fs.length=0;for(const f of this.fingers.values())fs.push(f);
  this.speed=mix(this.speed,spd,.134);this.act=act;if(fs.length)this.busyT=this.time;
  if(fs.length){const f=fs[0];this.trv+=spd*dt;this.kx+=f.vx*dt;this.ky+=f.vy*dt}if(this.fizz)this.fizz(dt);else if(this.kind===2){this.gas+=dt*(Math.min(1,this.broken/40)*.16*(1-this.gas)-Math.min(this.gas,1)*act*.9*(fs.length?1:0));this.gas=clamp(this.gas,0,1)}
  this.soft(dt);this.fract(dt);
  if(this.tick++&1){this.raster();this.rk=1}else{this.goo(dt*2);this.doStrands(dt*2)}
  this.fragStep(dt)
 }
 // 塌的那一下：手指底下的馅当场被压扁一块，外形立刻看得见变化
 snap(f){const{tri,tB,tS,n_rx:rx,n_ry:ry,n_dx:dx,n_dy:dy,tJ}=this;for(let t=0;t<this.nt;t++){const q=tri[t*3],r2=(rx[q]+dx[q]-f.x)**2+(ry[q]+dy[q]-f.y)**2,w=Math.exp(-r2/.075)*clamp((1.9-tJ[t])/.9,0,1);if(w<.02)continue;const k=1-.115*w*tS[t];for(let i=0;i<4;i++)tB[t*4+i]*=k}this.events.push({t:'snap',x:f.x,y:f.y})}
 /* 软体：三角形有限元 + 塑性。没有任何力把它拉回原来的圆；
    超过屈服的那部分应变直接记进新的静止形状，剩下的弹性负责松手后的晃动和小幅回弹。
    厚度 = 原厚度 / 面积变化，所以这边挤少了、那边就鼓起来。 */
 buildSoft(){const NL=this.NL,sh=this.sh;
  const n=NL*NL,In=this.inn=new Uint8Array(n),sx=i=>(i/(NL-1)*2-1)*SR;this.ghost=[];
  const rho=q=>Math.hypot(sx(q%NL),sx(q/NL|0));const T=[];
  for(let j=0;j<NL-1;j++)for(let i=0;i<NL-1;i++){const q=j*NL+i,c=Math.hypot((sx(i)+sx(i+1))/2,(sx(j)+sx(j+1))/2);if(sh?this.sd((sx(i)+sx(i+1))/2,(sx(j)+sx(j+1))/2)<-.012:c>1.0)continue;
   if((i+j)&1)T.push(q,q+1,q+NL,q+1,q+NL+1,q+NL);else T.push(q,q+1,q+NL+1,q,q+NL+1,q+NL)}
  this.tri=new Uint16Array(T);const m=this.nt=T.length/3;for(const q of T)In[q]=1;
  this.tB=new Float32Array(m*4);this.tA=new Float32Array(m);this.tJ=new Float32Array(m).fill(1);this.tD=new Float32Array(m);this.nm=new Float32Array(n);this.fx=new Float32Array(n);this.fy=new Float32Array(n);this.jw=new Float32Array(n);
  for(let t=0;t<m;t++){const[a,b,c]=[T[t*3],T[t*3+1],T[t*3+2]],x=this.n_rx,y=this.n_ry,p=x[b]-x[a],q=x[c]-x[a],r=y[b]-y[a],s=y[c]-y[a],D=p*s-q*r;
   this.tB.set([s/D,-q/D,-r/D,p/D],t*4);this.tA[t]=Math.abs(D)/2;for(const k of[a,b,c])this.nm[k]+=Math.abs(D)/6}
  const adjacent=[];
  for(let j=1;j<NL-1;j++)for(let i=1;i<NL-1;i++){
   const q=j*NL+i;if(!In[q])continue;
   const near=[q-1,q+1,q-NL,q+NL].filter(k=>In[k]);
   if(near.length)adjacent.push(q,near.length,...near);
  }
  this.neighbors=Uint16Array.from(adjacent);
  this.tB0=this.tB.slice();this.tE=new Float32Array(m);this.tS=new Float32Array(m);
  {const k=[...Array(6)].map(()=>[this.R()*7-3.5,this.R()*7-3.5,this.R()*6.3]);for(let t=0;t<m;t++){const q=T[t*3],x=sx(q%NL),y=sx(q/NL|0);let v=0;for(const c of k)v+=Math.sin(c[0]*x+c[1]*y+c[2]);this.tS[t]=clamp(1+v*.38,.25,2.1)}} // 每一颗软硬分布都不同

  if(sh){ // 轮廓外的一圈：用最近的 8 个点按斜率外推，凹进去的地方也不会乱
   const L=[];for(let q=0;q<n;q++)if(In[q])L.push(q);
   if(!sh.gh){sh.gh=[];for(let q=0;q<n;q++){if(In[q])continue;const X=sx(q%NL),Y=sx(q/NL|0),d=this.sd(X,Y);if(d<-.30)continue;const N=[];for(const k of L){const a=sx(k%NL)-X,b=sx(k/NL|0)-Y,e=a*a+b*b;if(e<.2)N.push([e,k,a,b])}N.sort((a,b)=>a[0]-b[0]);N.length=Math.min(8,N.length);if(!N.length)continue;
     let s=0,mx=0,my=0;const w=N.map(o=>1/(o[0]+.002));N.forEach((o,i)=>{s+=w[i];mx+=w[i]*o[2];my+=w[i]*o[3]});mx/=s;my/=s;let a=.0015*s,b=0,c=.0015*s;N.forEach((o,i)=>{const x=o[2]-mx,y=o[3]-my;a+=w[i]*x*x;b+=w[i]*x*y;c+=w[i]*y*y});const D=a*c-b*b,gx=(-mx*c+my*b)/D,gy=(-my*a+mx*b)/D;
     sh.gh.push([q,N.map(o=>o[1]),N.map((o,i)=>w[i]/s+.8*w[i]*((o[2]-mx)*gx+(o[3]-my)*gy))])}}
   this.gh=sh.gh}
  else for(let q=0;q<n;q++)if(!In[q]){const r=rho(q);if(r<1.45)this.ghost.push([q,r])}this.ghost.sort((a,b)=>a[1]-b[1]);
  // 果肉有纹理方向：压扁时顺着它摊得更远，每一颗方向不同
  const g=(this.f.grain==='any'&&this.R()<.5?Math.PI/2:0)+(this.R()-.5)*.8;this.gc=Math.cos(2*g);this.gs=Math.sin(2*g);
  this.cx=0;this.cy=0}
 rimAt(x,y){ // 从中心到这个方向的轮廓半径
  const X=x-this.cx,Y=y-this.cy,l=Math.hypot(X,Y)+1e-5;let r=.05;for(;r<1;r+=.02)if(this.grid(this.Hb,GB,this.cx+X/l*r,this.cy+Y/l*r)<.012)break;return l/r}
 plastic(dt,fs,fmax,crp){const {n_dx:dx,n_dy:dy,n_D:D,n_rx:rx,n_ry:ry,tri,tB,tA,tD,tJ}=this,m=this.nt,sh=this.sh;
  for(let t=0;t<m;t++){const a=tri[t*3],b=tri[t*3+1],c=tri[t*3+2],o=t*4;const dd=tD[t]=(D[a]+D[b]+D[c])/3;
   const xa=rx[a]+dx[a],ya=ry[a]+dy[a],p=rx[b]+dx[b]-xa,q=rx[c]+dx[c]-xa,r=ry[b]+dy[b]-ya,s=ry[c]+dy[c]-ya;
   const Jr=(p*s-q*r)/(2*tA[t]),J=tJ[t]=Math.max(.3,Jr);if(Jr<.12)continue;
   const z0=this.tB0[o],z1=this.tB0[o+1],z2=this.tB0[o+2],z3=this.tB0[o+3],a0=p*z0+q*z2,a1=p*z1+q*z3,a2=r*z0+s*z2,a3=r*z1+s*z3,asp=(a0*a0+a1*a1+a2*a2+a3*a3)/(2*Jr),soft=clamp(((sh?1.75:2.3)-asp)/(sh?.6:.8),0,1),hv=this.tS[t];
   const A=p*tB[o]+q*tB[o+2],B=p*tB[o+1]+q*tB[o+3],C=r*tB[o]+s*tB[o+2],E=r*tB[o+1]+s*tB[o+3];
   const c11=A*A+C*C,c12=A*B+C*E,c22=B*B+E*E,tr=(c11+c22)/2,df=(c11-c22)/2,rt=Math.sqrt(df*df+c12*c12),l1=Math.max(.01,tr+rt),l2=Math.max(.01,tr-rt);
   const e1=.5*Math.log(l1),e2=.5*Math.log(l2),de=(e1-e2)/2,me=(e1+e2)/2;let w=0;
   if(fs.length){const X=xa+(p+q)/3,Y=ya+(r+s)/3;for(const f of fs){const r2=(X-f.x)**2+(Y-f.y)**2;w+=f.F*(1-f.sd)*Math.exp(-r2/(f.R1*f.R1))}}
   const act=Math.min(1,fmax*1.4)*crp,Y1=mix(.9,this.f.hold*(1-.18*dd),soft),Y2=.15-.05*dd;let d2=de*Math.exp(-dt*act*soft*(1.6+4.1*dd)*hv),m2=me;
   if(m2<-.02&&J>1.02)m2*=Math.exp(-dt*act*2.6*dd);if(m2>0)m2*=Math.exp(-dt*act*.25*dd);
   d2=Math.min(d2,Y1);m2=clamp(m2,J<.62?-.9:-Y2*1.4,Y2*2.2);
   m2-=dt*w*(.30+.62*dd)*hv*clamp(((this.maxArea||1.95)-J)/.9,0,1);
   {const o1=this.tE[t],tg=(this.tempSpread||.20)*Math.min(1,w)*(.3+.7*dd),n1=o1+(tg-o1)*(1-Math.exp(-dt*(tg>o1?9:20)));this.tE[t]=n1;m2-=n1-o1} // 只在按着时摊开的那一份，松手弹回 // 往下压：这里要变薄、往外摊
   const ep=dt*w*(.30+.62*dd)*hv*clamp(((this.maxArea||1.95)-J)/.9,0,1)*soft*1.35;
   const k1=Math.exp(m2+d2-e1),k2=Math.exp(m2-d2-e2);if(Math.abs(k1-1)+Math.abs(k2-1)+ep<1e-6)continue;
   let vxx=c12,vyy=l1-c11;if(Math.abs(vxx)+Math.abs(vyy)<1e-7){vxx=c11>=c22?1:0;vyy=c11>=c22?0:1}const L=Math.hypot(vxx,vyy);vxx/=L;vyy/=L;
   const g11=k1*vxx*vxx+k2*vyy*vyy,g12=(k1-k2)*vxx*vyy,g22=k1*vyy*vyy+k2*vxx*vxx,b0=tB[o],b1=tB[o+1],b2=tB[o+2],b3=tB[o+3];
   const q0=1-ep*this.gc,q1=-ep*this.gs,q3=1+ep*this.gc,c0=b0*q0+b1*q1,c1=b0*q1+b1*q3,c2=b2*q0+b3*q1,c3=b2*q1+b3*q3;
   tB[o]=c0*g11+c1*g12;tB[o+1]=c0*g12+c1*g22;tB[o+2]=c2*g11+c3*g12;tB[o+3]=c2*g12+c3*g22}
 }
 force(){const g0=22*2.7,g1=22*(this.sh?1.05:1.7),{n_dx:dx,n_dy:dy,n_rx:rx,n_ry:ry,tri,tB,tA,tD,fx,fy}=this,m=this.nt;fx.fill(0);fy.fill(0);
   for(let t=0;t<m;t++){const a=tri[t*3],b=tri[t*3+1],c=tri[t*3+2],o=t*4,xa=rx[a]+dx[a],ya=ry[a]+dy[a],p=rx[b]+dx[b]-xa,q=rx[c]+dx[c]-xa,r=ry[b]+dy[b]-ya,s=ry[c]+dy[c]-ya,b0=tB[o],b1=tB[o+1],b2=tB[o+2],b3=tB[o+3];
    const A=p*b0+q*b2,B=p*b1+q*b3,C=r*b0+s*b2,E=r*b1+s*b3,J=A*E-B*C,Jc=Math.max(J,.25),G=g0-g1*tD[t],k=(-G/Jc+3*G*(J-1));
    const P0=G*A+k*E,P1=G*B-k*C,P2=G*C-k*B,P3=G*E+k*A,W=tA[t];
    const f1x=W*(P0*b0+P1*b1),f2x=W*(P0*b2+P1*b3),f1y=W*(P2*b0+P3*b1),f2y=W*(P2*b2+P3*b3);
    fx[b]-=f1x;fy[b]-=f1y;fx[c]-=f2x;fy[c]-=f2y;fx[a]+=f1x+f2x;fy[a]+=f1y+f2y}
 }
 move1(h,damp,gx,gy,BW,kc,pp,np){const {n_dx:dx,n_dy:dy,n_vx:vx,n_vy:vy,n_rx:rx,n_ry:ry,nm,fx,fy,GA,GU,GV}=this,list=this.il,nq=list.length;
   for(let z=0;z<nq;z++){const q=list[z],im=1/nm[q];let VX=(vx[q]+(fx[q]*im+gx)*h)*damp,VY=(vy[q]+(fy[q]*im+gy)*h)*damp;let x=rx[q]+dx[q],y=ry[q]+dy[q];
    if(GA[q]>0){const k=h/(1+h*GA[q]);VX=VX+(GU[q]-GA[q]*VX)*k;VY=VY+(GV[q]-GA[q]*VY)*k}
    for(let v=0;v<np;v++){const f=pp[v];
     if(f.sd>.02){ // 侧推：隔着袋子的指腹，是一段宽弧面
      const R=1.05,ad=f.wall?0:.125*f.F,cx=f.x+f.nx*(ad-R),cy=f.y+f.ny*(ad-R),U=x-cx,Z=y-cy,rr=Math.sqrt(U*U+Z*Z)+1e-4,pen=R-rr;if(pen>0&&U*f.nx+Z*f.ny>-.1){let ux=U/rr*.35+f.nx*.65,uy=Z/rr*.35+f.ny*.65;const vn=VX*ux+VY*uy,want=Math.max(0,f.vx*f.nx+f.vy*f.ny)+Math.min(1.1,pen*16)*f.F;if(want>vn){const g=(want-vn)*f.sd*Math.min(1,f.F*1.3)*kc;VX+=ux*g;VY+=uy*g}}}}
    {const ay=Math.abs(y+.02),ax=Math.abs(x);if(ax+ay>.78){const r=Math.pow(Math.pow(ax,2.7)+Math.pow(ay,2.7),1/2.7);if(r>BW+.015){const l=Math.hypot(x,y),k=(r-BW-.015)*900*h;VX-=x/l*k+VX*.1;VY-=y/l*k+VY*.1}}}
    const sp=Math.sqrt(VX*VX+VY*VY);if(sp>6){VX*=6/sp;VY*=6/sp}
    vx[q]=VX;vy[q]=VY;dx[q]+=VX*h;dy[q]+=VY*h}
 }
 // 拓扑固定，预存上面同一张网格的四邻接表。维持原来逐行、左右上下、原位写回的次序。
 damp1(iv){
  const vx=this.n_vx,vy=this.n_vy,A=this.neighbors;
  for(let i=0;i<A.length;){
   const q=A[i++],c=A[i++],end=i+c;
   let X=0,Y=0;
   while(i<end){const o=A[i++];X+=vx[o];Y+=vy[o]}
   vx[q]+=(X/c-vx[q])*iv;vy[q]+=(Y/c-vy[q])*iv;
  }
 }
 soft(dt){
  const NL=this.NL,{n_dx:dx,n_dy:dy,n_vx:vx,n_vy:vy,n_e:e,n_mu:mu,n_D:D,n_rx:rx,n_ry:ry,n_t1:t1,tri,tB,tA,tD,tJ,nm,fx,fy,inn}=this,n=NL*NL,m=this.nt,fs=this.fs;
  let fmax=0;for(const f of fs)fmax=Math.max(fmax,f.F);
  // 每根手指：点在中间=往下压；点在边上、或两指靠拢=从侧面推
  for(const f of fs){f.sd=f.side;f.nx=f.ix;f.ny=f.iy;
   if(fs.length>1){const o=fs.find(k=>k!==f),X=o.x-f.x,Y=o.y-f.y,l=Math.hypot(X,Y)+1e-4,l0=Math.hypot(o.ox0-f.ox0,o.oy0-f.oy0),c=clamp((l0-l-.02)/.10,0,1);if(c>0){f.sd=Math.max(f.sd,c);f.nx=X/l;f.ny=Y/l}}
   f.R1=.20+.10*Math.min(1,f.F)+.14*Math.min(1,f.t*.7)}
  // 单侧推时，对面被袋子兜住：在远端轮廓处放一面不动的袋壁
  const ps=this.ps||(this.ps=[]);ps.length=0;for(const f of fs)ps.push(f);if(fs.length===1&&fs[0].side>.02){const f=fs[0];if(f.wx===undefined){const sh=this.sh,x0=sh?f.x:this.cx,y0=sh?f.y:this.cy;let r=sh?.3:.05;for(;r<1.4;r+=.02)if(this.grid(this.Hb,GB,x0+f.ix*r,y0+f.iy*r)<.012)break;f.wx=x0+f.ix*r;f.wy=y0+f.iy*r}ps.push({wall:1,x:f.wx,y:f.wy,vx:0,vy:0,nx:-f.nx,ny:-f.ny,sd:f.sd,F:f.F})}
  const crp=Math.min(1.2,Math.pow(.135/this.f.hold,1.6));
  // 塑性：把超出的应变记成新形状
  this.plastic(dt,fs,fmax,crp);
  let sx=0,sy=0,sm=0;for(let q=0;q<n;q++)if(inn[q]){sx+=nm[q]*(rx[q]+dx[q]);sy+=nm[q]*(ry[q]+dy[q]);sm+=nm[q]}this.cx=sx/sm;this.cy=sy/sm;if(this.popped&&fs.some(f=>f.on)){
    const k=1-Math.exp(-dt*9),lim=.119;
    this.homeX=clamp((this.homeX||0)*(1-k)+this.cx*k,-lim,lim);
    this.homeY=clamp((this.homeY||0)*(1-k)+this.cy*k,-lim,lim);
   }
   const stay=this.item?this.item.flesh.stay||0:0,kc0=fs.length?16:24,gx=((this.homeX||0)*stay-this.cx)*kc0,gy=((this.homeY||0)*stay-this.cy)*kc0;this.recover(dt);
  const N=Math.max(4,Math.ceil(dt/.00175)),h=dt/N,damp=Math.exp(-h*(fs.length?10:3.4)),iv=fs.length?.030:.021,BW=.755;
  // 手指对每个点的影响一帧算一次就够
  const list=this.il||(this.il=Uint16Array.from([...Array(n).keys()].filter(q=>inn[q]))),nq=list.length,GA=this.GA||(this.GA=new Float32Array(n)),GU=this.GU||(this.GU=new Float32Array(n)),GV=this.GV||(this.GV=new Float32Array(n)),gr=this.sh?11:13;GA.fill(0);GU.fill(0);GV.fill(0);
  for(const f of ps){if(f.sd>=1||f.wall)continue;const lm=Math.min(1,(this.sh?.55:.70)/(Math.hypot(f.vx,f.vy)+1e-4));for(let z=0;z<nq;z++){const q=list[z],X=rx[q]+dx[q]-f.x,Y=ry[q]+dy[q]-f.y,w=Math.exp(-(X*X+Y*Y)/.040);if(w>.01){const g=w*f.F*(1-f.sd)*gr;GA[q]+=g;GU[q]+=g*f.vx*lm;GV[q]+=g*f.vy*lm}}}
  const th=this.turn(),tq=(fs.length?1.2:9)*th;if(Math.abs(th)>.02)for(let z=0;z<nq;z++){const q=list[z];vx[q]+=(ry[q]+dy[q]-this.cy)*tq*dt;vy[q]-=(rx[q]+dx[q]-this.cx)*tq*dt} // 揉歪了，松手慢慢转正
  const pp=ps.filter(f=>f.sd>.02),np=pp.length,kc=1-Math.exp(-h*240);
  for(let it=0;it<N;it++){this.force();this.move1(h,damp,gx,gy,BW,kc,pp,np);if(it%2===0)this.damp1(iv)}
  // 轮廓外一圈只给贴图取样用：顺着里面外推
  for(const[q,r]of this.ghost){const s0=(q%NL/(NL-1)*2-1)*SR/r,s1=((q/NL|0)/(NL-1)*2-1)*SR/r,a=.93,b=2*a-r;for(const A of[dx,dy,vx,vy])A[q]=2*this.lat(A,s0*a,s1*a)-this.lat(A,s0*b,s1*b)}
  if(this.gh)for(const[q,I,W]of this.gh){let a=0,b=0,c=0,d=0;for(let i=0;i<I.length;i++){const k=I[i],w=W[i];a+=dx[k]*w;b+=dy[k]*w;c+=vx[k]*w;d+=vy[k]*w}dx[q]=a;dy[q]=b;vx[q]=c;vy[q]=d}
  // 厚度、手指下的浅窝、揉烂程度
  const M=this.n_M,jw=this.jw;M.fill(0);if(!this.weightsReady){jw.fill(0);for(let t=0;t<m;t++)for(let k=0;k<3;k++)jw[tri[t*3+k]]+=tA[t];this.weightsReady=true}
  for(let t=0;t<m;t++){const v=1/clamp(tJ[t],.42,3)-1;for(let k=0;k<3;k++){const q=tri[t*3+k];M[q]+=v*tA[t]}}for(let q=0;q<n;q++)if(jw[q])M[q]/=jw[q];for(const[q,r]of this.ghost){const s0=(q%NL/(NL-1)*2-1)*SR/r,s1=((q/NL|0)/(NL-1)*2-1)*SR/r;M[q]=this.lat(M,s0*.92,s1*.92)}
  if(this.gh)for(const[q,I]of this.gh)M[q]=(M[I[0]]+M[I[Math.min(1,I.length-1)]])/2;
  for(let j=0;j<NL;j++)for(let i=0;i<NL;i++){const q=j*NL+i;t1[q]=e[i?q-1:q]+e[i<NL-1?q+1:q]+e[j?q-NL:q]+e[j<NL-1?q+NL:q]-4*e[q]}
  for(let q=0;q<n;q++){let E=e[q]+t1[q]*Math.min(.2,5*dt)-e[q]*dt*3.2;const wx=rx[q]+dx[q],wy=ry[q]+dy[q];
   for(let v=0;v<fs.length;v++){const f=fs[v],r=Math.sqrt((wx-f.x)*(wx-f.x)+(wy-f.y)*(wy-f.y));if(r>.8)continue;const R=.215+.06*f.F,w=Math.exp(-r*r/(R*R)),so=(f.arm?.26:.46+.54*D[q])*(1-.6*f.sd),tg=-.60*w*Math.min(1.1,f.F)*so+.20*f.F*so*Math.exp(-(((r-1.62*R)/(.5*R))**2)),a=clamp((16+60*f.kick)*dt*(w+.25*(r<2.6*R?1:0)),0,1);E+=(tg-E)*a*(tg<E||tg>0?1:.25);
    if(D[q]>.3)mu[q]=Math.min(1,mu[q]+dt*w*f.F*(.22+.55*Math.min(2,Math.sqrt(f.vx*f.vx+f.vy*f.vy))))}
   e[q]=E}
 }
 // 松手后慢慢鼓回来：把记下的压扁形状往原样还一部分，越往后越慢
 turn(){const{inn,n_rx:x,n_ry:y,n_dx:dx,n_dy:dy,cx,cy,nm}=this;let s=0,c=0;for(let q=this.tick%3;q<inn.length;q+=3)if(inn[q]){const a=x[q]+dx[q]-cx,b=y[q]+dy[q]-cy;s+=nm[q]*(x[q]*b-y[q]*a);c+=nm[q]*(x[q]*a+y[q]*b)}return this.th=mix(this.th||0,Math.atan2(s,c),.2)}
 recover(dt){const B=this.tB,Z=this.tB0,t=this.time-(this.busyT||-9);if(t>5)return;const k=this.fs.length?(this.sh?1.5:.45):1.25*Math.exp(-t/1.7),r=Math.min(.2,dt*8*this.f.back*k),m=this.nt;for(let i=this.tick&7;i<m;i+=8)for(let k=i*4;k<i*4+4;k++)B[k]+=(Z[k]-B[k])*r}
 // 还没断的缝：受力越大越发白
 hair(b,v){if(v<b.hl+.12)return;b.hl=Math.min(1,v);const g=.48*b.hl;for(const s of b.v){this.brk[s]=this.brk[s+1]=this.brk[s+2]=g;if(s<this.b0)this.b0=s;if(s+3>this.b1)this.b1=s+3}this.brkDirty=true}
 fract(dt){const NL=this.NL;
  const fs=this.fs,nf=fs.length;if(!nf)return;let n=0,cx=0,cy=0,str=0;const R=this.R,hit=this.hitL||(this.hitL=[]),cells=this.cells,CAP=9;hit.length=0; // 一小步最多裂 9 处，剩下的下一步接着裂，不会卡一下
  for(const c of cells){const F=c.fr;if(F){const a=c.w[0]-F.rc[0],b=c.w[1]-F.rc[1],C=Math.cos(F.a),S=Math.sin(F.a);c.x=F.x+a*C-b*S;c.y=F.y+a*S+b*C}else{const s=c.sw||(c.sw=this.Si(c.w[0],c.w[1]));c.x=c.w[0]+this.lat(this.n_dx,s[0],s[1]);c.y=c.w[1]+this.lat(this.n_dy,s[0],s[1])}}
  if(this.broken===this.bonds.length)return;const B0=this.bonds,m=B0.length,off=this.bo=((this.bo||0)+97)%m;
  for(let z=0;z<m&&n<CAP;z++){const b=B0[(z+off)%m];if(b.br)continue;const A=cells[b.a],B=cells[b.b],x=(A.x+B.x)/2,y=(A.y+B.y)/2,l0=b.l0||(b.l0=Math.hypot(A.w[0]-B.w[0],A.w[1]-B.w[1]));const ex=A.x-B.x,ey=A.y-B.y,st=Math.abs(Math.sqrt(ex*ex+ey*ey)/l0-1);let go=0,mxl=0;
   for(let v=0;v<nf;v++){const f=fs[v],X=x-f.x,Y=y-f.y,r2=X*X+Y*Y;if(r2>1.2)continue;if(f.arm&&r2<.09){const w=f.F/f.lim*Math.exp(-r2/.022)*(.45+.55*b.k/this.f.strength);if(w>mxl)mxl=w}let load=st>.07?Math.min(.6,st-.07)*4.2*Math.exp(-r2/.30):0;
    if(!f.arm&&r2<.36){const r=Math.sqrt(r2),th=Math.atan2(Y,X);let ray=0;for(const a of f.rays){let d=Math.abs(th-a)%TAU;if(d>Math.PI)d=TAU-d;d*=r/.035;if(d<2.5)ray=Math.max(ray,Math.exp(-d*d))}
     const RR=(.085+.115*f.F)*(1+.75*ray);load+=f.F*(1.55+.5*f.kick)*Math.exp(-r2/(RR*RR))}
    if(load>b.k||(this.shell&&this.shell.scored&&b.k<.01)){go=1;break}if(load>.3*b.k)b.k-=load*dt*.16;if(load/b.k>mxl)mxl=load/b.k}
   if(!go&&mxl>.34)this.hair(b,(mxl-.26)*1.15);
   // 贴着的大片随形弯，绷过头才裂；脱开的大片是硬的，底下的馅变了形它就再碎
   if(!go){if(!A.fr)go=st>.13+b.k*.17;else if(A.fr.cells.length>3){const u=this.grid(this.bvx,GB,A.x,A.y)-this.grid(this.bvx,GB,B.x,B.y),v=this.grid(this.bvy,GB,A.x,A.y)-this.grid(this.bvy,GB,B.x,B.y);b.str+=Math.sqrt(u*u+v*v)/l0*dt;go=b.str>.20+b.k*.22}}
   if(go){b.br=1;b.t=this.time;hit.push(b);n++;cx+=x;cy+=y;str+=b.k;for(const s of b.v){this.brk[s]=this.brk[s+1]=this.brk[s+2]=1;if(s<this.b0)this.b0=s;if(s+3>this.b1)this.b1=s+3}}}
  if(!n)return;this.broken+=n;this.brkDirty=true;cx/=n;cy/=n;this.rebuild();
  this.res=Math.min(1,this.res+n*.02+(this.time-this.lastHit>.1?.1:0));this.lastHit=this.time;const H=2*SR/(NL-1);
  for(const b of hit){const s=b.s,I=Math.round((s[0]+SR)/H),J=Math.round((s[1]+SR)/H);for(let j=Math.max(0,J-3);j<=Math.min(NL-1,J+3);j++)for(let i=Math.max(0,I-3);i<=Math.min(NL-1,I+3);i++){const X=i*H-SR-s[0],Y=j*H-SR-s[1],d=X*X+Y*Y;if(d<.05){const q=j*NL+i;this.n_D[q]=Math.min(1,this.n_D[q]+.42*Math.exp(-d/.012))}}
   if(R()<.42){const k=this.crumbs.find(c=>!c.on);if(k){const c=cells[b.a];k.on=1;k.x=(c.x+cells[b.b].x)/2;k.y=(c.y+cells[b.b].y)/2;const a=R()*TAU,v=.15+R()*.75;k.vx=Math.cos(a)*v;k.vy=Math.sin(a)*v;k.va=(R()-.5)*14;k.lift=.02;k.vl=.4+R()*.7}}}
  this.events.push({t:'crack',n,x:cx,y:cy,s:str/n});
 }
 raster(){this.cover();this.film()}
 cover(){const NL=this.NL,sh=this.sh;
  const D1=this.n_dx,D2=this.n_dy;const H=this.f.H;let maxf=0;const Hb=this.Hb,Hf=this.Hf;
  Hb.fill(0);for(let q=0;q<GB*GB;q++){this.bvx[q]*=.85;this.bvy[q]*=.85;this.bD[q]=0}
  const nM=this.n_M,nE=this.n_e,nU=this.n_mu,nX=this.n_vx,nY=this.n_vy,nD=this.n_D,bX=this.bvx,bY=this.bvy,bE=this.bD,PT=this.PT||(this.PT=[new Float64Array(4),new Float64Array(4),new Float64Array(4)]);
  const GX=this.GX||(this.GX=new Float32Array(NL*NL)),GY=this.GY||(this.GY=new Float32Array(NL*NL));for(let q=0;q<NL*NL;q++){GX[q]=((this.n_rx[q]+D1[q])*.5+.5)*GB-.5;GY[q]=((this.n_ry[q]+D2[q])*.5+.5)*GB-.5}
  const xs=(i)=>(i/(NL-1)*2-1)*SR,set=(P,q)=>{P[0]=GX[q];P[1]=GY[q];P[2]=xs(q%NL);P[3]=xs(q/NL|0)},put=(q0,q1,q2)=>{const A=PT[0],B=PT[1],C=PT[2];set(A,q0);set(B,q1);set(C,q2);const de=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]);if(Math.abs(de)<1e-6)return;
   const x0=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0]))),x1=Math.min(GB-1,Math.floor(Math.max(A[0],B[0],C[0]))),y0=Math.max(0,Math.ceil(Math.min(A[1],B[1],C[1]))),y1=Math.min(GB-1,Math.floor(Math.max(A[1],B[1],C[1])));
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const v=((x-A[0])*(C[1]-A[1])-(C[0]-A[0])*(y-A[1]))/de,w=((B[0]-A[0])*(y-A[1])-(x-A[0])*(B[1]-A[1]))/de,u=1-v-w;if(u<-1e-4||v<-1e-4||w<-1e-4)continue;const sx=A[2]*u+B[2]*v+C[2]*w,sy=A[3]*u+B[3]*v+C[3]*w,r=sh?1-this.shp(sh.u,sx,sy):sx*sx+sy*sy;if(r>=1||(sh&&this.sd(sx,sy)<0))continue;if(this.cutAt&&this.cutAt(sx,sy))continue;const q=y*GB+x,h=H*Math.sqrt(1-r)*Math.max(.16,1+nM[q0]*u+nM[q1]*v+nM[q2]*w+nE[q0]*u+nE[q1]*v+nE[q2]*w-.08*(nU[q0]*u+nU[q1]*v+nU[q2]*w));if(h>Hb[q]){Hb[q]=h;bX[q]=nX[q0]*u+nX[q1]*v+nX[q2]*w;bY[q]=nY[q0]*u+nY[q1]*v+nY[q2]*w;bE[q]=nD[q0]*u+nD[q1]*v+nD[q2]*w}}};
  for(let j=0;j<NL-1;j++)for(let i=0;i<NL-1;i++){const q=j*NL+i;if(!(this.inn[q]||this.inn[q+1]||this.inn[q+NL]||this.inn[q+NL+1]))continue;put(q,q+1,q+NL+1);put(q,q+NL+1,q+NL)}
 }
 film(){const Hb=this.Hb,Hf=this.Hf;
  {const X=this.bvx,Y=this.bvy,k=this.gm||(this.gm=new Uint8Array(GB*GB));for(let q=0;q<k.length;q++)k[q]=Hb[q]>0?1:0;for(let it=2;it<8;it++)for(let j=1;j<GB-1;j++)for(let i=1;i<GB-1;i++){const q=j*GB+i;if(k[q])continue;let c=0,a=0,b=0;let o=q-1;if(k[o]&&k[o]<it){c++;a+=X[o];b+=Y[o]}o=q+1;if(k[o]&&k[o]<it){c++;a+=X[o];b+=Y[o]}o=q-GB;if(k[o]&&k[o]<it){c++;a+=X[o];b+=Y[o]}o=q+GB;if(k[o]&&k[o]<it){c++;a+=X[o];b+=Y[o]}if(c){k[q]=it;X[q]=a/c*.97;Y[q]=b/c*.97}}}
  {let a=GB,b=0,c=GB,e=0;for(let j=0,q=0;j<GB;j++)for(let i=0;i<GB;i++,q++)if(Hb[q]>.02){if(i<a)a=i;if(i>b)b=i;if(j<c)c=j;if(j>e)e=j}const E=this.bb||(this.bb=[0,0,0,0]);E[0]=a/GB*2-1;E[1]=(b+1)/GB*2-1;E[2]=c/GB*2-1;E[3]=(e+1)/GB*2-1}
  // 袋膜：绷在内容物上的薄膜
  const fl=this.fs;for(let it=0;it<3;it++)for(let j=0;j<GB;j++)for(let i=0;i<GB;i++){const q=j*GB+i,x=(i+.5)/GB*2-1,y=(j+.5)/GB*2-1;
   if(i<5||j<5||i>GB-6||j>GB-6){Hf[q]=.01;continue}
   const a=(Hf[q-1]+Hf[q+1]+Hf[q-GB]+Hf[q+GB])*.25-.0009;let h=Math.max(Hb[q]+.035,a,.012);
   for(let k=0;k<fl.length;k++){const f=fl[k],d2=(x-f.x)*(x-f.x)+(y-f.y)*(y-f.y);if(d2<.09)h=Math.min(h,Hb[q]+.035+Math.max(0,1.1-f.F)*.05+d2*3.2)}
   Hf[q]=mix(Hf[q],h,.75)}
 }
 fragStep(dt){
  const all=this.al||(this.al=[]);all.length=0;for(const F of this.frags)all.push(F);for(const c of this.crumbs)if(c.on)all.push(c);
  const e=2/GB,fs=this.fs;
  let grind=0;
  for(const F of all){const crumb=!F.cells;
   if(!crumb&&F.glue){this.anchor(F);const n=F.cells.length;let gx=0,gy=0,x=F.ax+F.ox,y=F.ay+F.oy;
    for(const f of fs){const X=x-f.x,Y=y-f.y,R=.13+F.r*.6,w=Math.exp(-(X*X+Y*Y)/(R*R))*f.F*(1-.7*(f.sd||0));if(w<.03||f.arm)continue;const sp=Math.hypot(f.vx,f.vy);
     F.ox=clamp(F.ox+f.vx*w*dt*.10/n,-.06,.06);F.oy=clamp(F.oy+f.vy*w*dt*.10/n,-.06,.06);F.da=clamp(F.da+(F.lay-.5)*w*sp*dt*2.4/n,-.9,.9);F.loose=Math.min(.5,F.loose+w*dt*(.4+sp)*.5/n);F.tx=clamp(F.tx+(F.ad-.5)*w*sp*dt*1.2,-.4,.4);F.ty=clamp(F.ty+(F.lay-.5)*w*sp*dt*1.2,-.4,.4);F.rub+=w*sp*dt/n;
     if(n<6){const d0=F.dmg;F.dmg=Math.min(1,d0+w*dt*(.16+.75*Math.min(2.5,sp))*(this.grindRate||1)*(.5+F.lay)/Math.sqrt(n));if((F.dmg*4|0)>(d0*4|0))grind++}
     if(n<3&&F.rub>.8+F.ad*5){F.glue=0;F.lift+=.015;F.loose=.6;F.vx=f.vx*.3;F.vy=f.vy*.3;break}}
    const k=1-Math.exp(-dt*70);x=F.ax+F.ox;y=F.ay+F.oy;F.vx=(x-F.x)*k/dt;F.vy=(y-F.y)*k/dt;F.x+=(x-F.x)*k;F.y+=(y-F.y)*k;let da=F.aa+F.da-F.a;da-=Math.round(da/TAU)*TAU;F.a+=da*k;F.va=0;
    F.vl-=5*dt;F.lift+=F.vl*dt;if(F.lift<0){F.lift=0;F.vl*=-.25}
    const hb=this.grid(this.Hb,GB,F.x,F.y);gx=(this.grid(this.Hb,GB,F.x+e,F.y)-this.grid(this.Hb,GB,F.x-e,F.y))/(2*e);gy=(this.grid(this.Hb,GB,F.x,F.y+e)-this.grid(this.Hb,GB,F.x,F.y-e))/(2*e);const g=this.grid(this.q_g,GG,F.x,F.y),hz=hb+Math.min(this.multi&&this.kind===1?0:.05,g*.40);F.z=F.z?mix(F.z,hz,.35):hz;const cl=1/(1+F.r*2);F.gx=mix(F.gx||gx,clamp(gx,-1.8,1.8)*cl,.25);F.gy=mix(F.gy||gy,clamp(gy,-1.8,1.8)*cl,.25);F.wet=this.kind===1?g*.2:g;continue}
   const hb=this.grid(this.Hb,GB,F.x,F.y),gx=(this.grid(this.Hb,GB,F.x+e,F.y)-this.grid(this.Hb,GB,F.x-e,F.y))/(2*e),gy=(this.grid(this.Hb,GB,F.x,F.y+e)-this.grid(this.Hb,GB,F.x,F.y-e))/(2*e);
   const g=this.grid(this.q_g,GG,F.x,F.y),bx=this.grid(this.bvx,GB,F.x,F.y),by=this.grid(this.bvy,GB,F.x,F.y);
   const big=crumb?0:F.r*F.r*60;const fr=1-Math.exp(-dt*(hb>.02?(crumb?7:15-6*F.loose+big*8):6));F.vx+=(bx-F.vx)*fr;F.vy+=(by-F.vy)*fr;
   const sl=Math.hypot(gx,gy);const lo=F.loose;
   if(hb>.012&&sl>.55&&lo>.15){const k=Math.min(sl,2.2)*1.5*lo*dt/(1+g*10+big);F.vx-=gx/sl*k;F.vy-=gy/sl*k;F.vy-=.55*lo*dt}
   for(const f of fs){const X=F.x-f.x,Y=F.y-f.y,r=Math.hypot(X,Y)+1e-4,R=.16+F.r*.7,w=Math.exp(-r*r/(R*R))/(1+big);if(w<.02)continue;
    const a=1-Math.exp(-w*f.F*22*dt);F.vx+=(f.vx-F.vx)*a;F.vy+=(f.vy-F.vy)*a;const p=w*f.F*dt*(crumb?1.5:1.6)*(r/R+.15);F.vx+=X/r*p;F.vy+=Y/r*p;
    F.va+=((X*f.vy-Y*f.vx)*14+(F.lay?F.lay-.5:0)*6)*w*f.F*dt;F.loose=Math.min(1,lo+w*f.F*dt*(.5+1.6*Math.hypot(f.vx,f.vy))/(1+F.r*22));
    if(!crumb){F.tx+=clamp(-X/r*w*f.F*1.4*dt,-.1,.1);F.ty+=clamp(-Y/r*w*f.F*1.4*dt,-.1,.1);if(F.cells.length<4&&!F.flip&&F.loose>.35&&this.R()<dt*w*Math.hypot(f.vx,f.vy)*.35){F.flip=1;F.lift+=.02}}}
   F.va*=Math.exp(-dt*7);F.x+=F.vx*dt;F.y+=F.vy*dt;F.a+=F.va*dt;
   F.vl-=5*dt;F.lift+=F.vl*dt;if(F.lift<0){F.lift=0;F.vl*=-.25}
   F.tx=clamp(F.tx*(1-dt*.5),-.5,.5);F.ty=clamp(F.ty*(1-dt*.5),-.5,.5);
   const B=.735-F.r*.4;if(F.x>B){F.x=B;F.vx*=-.2}if(F.x<-B){F.x=-B;F.vx*=-.2}if(F.y>B-.03){F.y=B-.03;F.vy*=-.2}if(F.y<-B){F.y=-B;F.vy*=-.2}
   const hz=hb+Math.min(.075,g*.55);F.z=F.z?mix(F.z,hz,.3):hz;const cl=crumb?.6:1/(1+F.r*2);F.gx=mix(F.gx||gx,clamp(gx,-1.8,1.8)*cl,.2);F.gy=mix(F.gy||gy,clamp(gy,-1.8,1.8)*cl,.2);F.wet=g}
  if(grind)this.events.push({t:'grind',n:grind});
  this.spread(dt)
 }
 spread(dt){
  const L=this.frags;for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const A=L[i],B=L[j];if(A.glue&&B.glue)continue;const lo=Math.max(A.loose,B.loose);if(lo<.12)continue;const X=B.x-A.x,Y=B.y-A.y,m=(A.r+B.r)*.80,d2=X*X+Y*Y;if(d2>=m*m||d2<1e-9)continue;const d=Math.sqrt(d2),p=(m-d)*.06*lo,wa=B.r*B.r/(A.r*A.r+B.r*B.r);A.x-=X/d*p*wa;A.y-=Y/d*p*wa;B.x+=X/d*p*(1-wa);B.y+=Y/d*p*(1-wa)}
 }
 ooze(dt){const fs=this.fs;
  const press=(x,y)=>{let p=this.res*.22;for(const f of fs){const d=(x-f.x)**2+(y-f.y)**2;p+=f.F*Math.exp(-d/.06)}return p};
  this.res*=Math.exp(-dt*1.1);

  if(this.res>.01||fs.length){for(const b of this.bonds){if(!b.br)continue;const A=this.cells[b.a],B=this.cells[b.b],p=this.cellMap(A,b.w[0],b.w[1]),q=this.cellMap(B,b.w[0],b.w[1]);b.open=Math.hypot(p[0]-q[0],p[1]-q[1]);b.p=p;b.q=q;
    if(this.vol>this.volMax)continue;const x=(p[0]+q[0])/2,y=(p[1]+q[1])/2;if(this.grid(this.Hb,GB,x,y)<.03)continue;
    const P=press(x,y);if(P<.02||this.time-b.t<.05)continue;const am=P*dt*b.L*(5+90*Math.min(.08,b.open))*(1-this.vol/this.volMax*.7);this.deposit(x,y,am,.022+.02*Math.min(1,b.open*12),.5+.5*Math.sin(b.a*7.3+this.time*.6))}}
 }
 goo(dt){
  const N=GG,{q_g:g,q_c:c,q_u:U,q_v:V,q_g2:g2,q_c2:c2,q_u2:u2,q_v2:v2,q_hh:hh,q_vx:VX,q_vy:VY}=this,fs=this.fs;
  this.ooze(dt);
  if(this.vol<.01)return;
  let touch=0,i0=N,i1=0,j0=N,j1=0;for(let j=0,q=0;j<N;j++)for(let i=0;i<N;i++,q++)if(g[q]>1e-5){if(i<i0)i0=i;if(i>i1)i1=i;if(j<j0)j0=j;if(j>j1)j1=j}
  i0=Math.max(1,i0-6);j0=Math.max(1,j0-6);i1=Math.min(N-2,i1+6);j1=Math.min(N-2,j1+6);const HB=this.Hb,sl=this.kind===1,hk=sl&&this.multi?0:.55,gk=sl?.004:.035;this.gk=1;if(j0-1<this.pj0)this.pj0=j0-1;if(j1+1>this.pj1)this.pj1=j1+1;
  for(let j=j0-1;j<=j1+1;j++)for(let i=i0-1;i<=i1+1;i++){const q=j*N+i,x=(i+.5)/N*2-1,y=(j+.5)/N*2-1;let a=0,b=0;const gb=((j>>1)*GB+(i>>1));a=this.bvx[gb]*.9;b=this.bvy[gb]*.9;
   for(const f of fs){const X=x-f.x,Y=y-f.y,r2=X*X+Y*Y;if(r2<.12){const w=Math.exp(-r2/(this.pressR2||.017))*Math.min(1,f.F),r=Math.sqrt(r2)+1e-4;const rd=f.F*(sl?.95:.55)*Math.exp(-((r-.09)**2)/.004)*(1-(f.sd||0));a+=(f.vx*(this.drag||.85)-a)*w+X/r*rd;b+=(f.vy*(this.drag||.85)-b)*w+Y/r*rd;touch+=w*g[q]}
    if(f.sd>.02&&g[q]>.001){const dn=X*f.nx+Y*f.ny,la=Math.abs(X*f.ny-Y*f.nx),pn=clamp(.06-dn-la*la*.8,0,.1)*10*f.sd*f.F;if(pn>0){const v=pn*(.25+Math.max(0,f.vx*f.nx+f.vy*f.ny));a+=(f.nx*v-a)*pn;b+=(f.ny*v-b)*pn}}}
   VX[q]=a;VY[q]=b;{const oi=i&1?(i<N-1?1:0):(i?-1:0),oj=j&1?(j<N-1?GB:0):(j?-GB:0);hh[q]=(HB[gb]*.5625+(HB[gb+oi]+HB[gb+oj])*.1875+HB[gb+oi+oj]*.0625)*hk+g[q]+y*gk}}
  this.gooTouch=mix(this.gooTouch,touch,.3);if(sl)for(const f of fs)this.plow(f,dt);
  // 半拉格朗日搬运
  const mv=fs.length||this.speed>.01||true;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const q=j*N+i,a=VX[q],b=VY[q];if(a*a+b*b<1e-6){g2[q]=g[q];c2[q]=c[q];u2[q]=U[q];v2[q]=V[q];continue}
   const X=clamp(i-a*dt*N/2,1,N-2.01),Y=clamp(j-b*dt*N/2,1,N-2.01),I=X|0,J=Y|0,s=X-I,t=Y-J,k=J*N+I,w0=(1-s)*(1-t),w1=s*(1-t),w2=(1-s)*t,w3=s*t;
   g2[q]=g[k]*w0+g[k+1]*w1+g[k+N]*w2+g[k+N+1]*w3;c2[q]=c[k]*w0+c[k+1]*w1+c[k+N]*w2+c[k+N+1]*w3;
   u2[q]=(U[k]*w0+U[k+1]*w1+U[k+N]*w2+U[k+N+1]*w3)-a*dt;v2[q]=(V[k]*w0+V[k+1]*w1+V[k+N]*w2+V[k+N+1]*w3)-b*dt}
  // 有屈服力的稠浆：坡度不够就不流
  let sum=0;const kf=dt*62/this.f.visc,tau=sl?.016:.0042;
  g.set(g2);c.set(c2);const uk=Math.exp(-dt*.7);for(let q=0;q<U.length;q++){U[q]=clamp(u2[q]*uk,-.16,.16);V[q]=clamp(v2[q]*uk,-.16,.16)}
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const q=j*N+i;const G=g2[q];sum+=G;
   for(let k=0;k<2;k++){const o=k?q+N:q+1,G2=g2[o];if(G<.0004&&G2<.0004)continue;let d=hh[q]-hh[o];const s=d<0?-1:1;d=Math.abs(d)-tau;{const m0=s>0?G:G2,hq=HB[(j>>1)*GB+(i>>1)],ho=k?HB[((j+1)>>1)*GB+(i>>1)]:HB[(j>>1)*GB+((i+1)>>1)];if(s>0?(ho<.02&&hq>=.02):(hq<.02&&ho>=.02))d-=this.multi?.05:.32;else if(hq<.02&&ho<.02&&m0<(this.multi?.018:.075))continue;}if(d<=0)continue;const m=s>0?G:G2,fl=Math.min(m*.2,d*Math.min(.115,Math.min(1,m*m*160+m*3)*kf*.22));if(fl<=0)continue;const src=s>0?q:o,dst=s>0?o:q,gd=g[dst];c[dst]=(c[dst]*gd+c[src]*fl)/(gd+fl+1e-9);U[dst]=(U[dst]*gd+U[src]*fl)/(gd+fl+1e-9);V[dst]=(V[dst]*gd+V[src]*fl)/(gd+fl+1e-9);g[src]-=fl;g[dst]+=fl}}
  if(sum>1){const k=clamp(this.vol/sum,.97,1.03);for(let q=0;q<g.length;q++)g[q]*=k}
  // 出袋边的收回来
  g.fill(0,0,2*N);g.fill(0,(N-1)*N);
  for(let q=2*N;q<(N-1)*N;q+=N)g[q]=g[q+N-1]=0;
 }
 // 冰沙：手指犁过去，中间挖出沟，两边和前面堆起来
 plow(f,dt){const g=this.q_g,c=this.q_c,px=f.px===undefined?f.x:f.px,py=f.py===undefined?f.y:f.py,L=Math.hypot(f.x-px,f.y-py),n=Math.min(8,1+(L/.035|0)),r0=.085,r1=.15,ux=(f.x-px)/(L+1e-4),uy=(f.y-py)/(L+1e-4);f.px=f.x;f.py=f.y;
  for(let s=1;s<=n;s++){const x=px+(f.x-px)*s/n,y=py+(f.y-py)*s/n,k=Math.min(.6,(L/n/.05*.9+dt*2.5)*Math.min(1,f.F*1.4)),i0=Math.max(2,((x-r1)*.5+.5)*GG|0),i1=Math.min(GG-3,((x+r1)*.5+.5)*GG|0),j0=Math.max(2,((y-r1)*.5+.5)*GG|0),j1=Math.min(GG-3,((y+r1)*.5+.5)*GG|0);let v=0,vc=0,W=0;
   for(let pass=0;pass<2;pass++){if(pass&&(!W||!v))break;if(pass)vc/=v;for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const X=(i+.5)/GG*2-1-x,Y=(j+.5)/GG*2-1-y,r=Math.sqrt(X*X+Y*Y),q=j*GG+i;if(r<r0){if(!pass){const t=Math.max(0,g[q]-.034)*k*(1-(r/r0)**2);g[q]-=t;v+=t;vc+=t*c[q]}}
     else if(r<r1&&g[q]>.004){const w=(1-(r-r0)/(r1-r0))*(1+.7*(X*ux+Y*uy)/r);if(!pass)W+=w;else{const a=v*w/W;c[q]=(c[q]*g[q]+vc*a)/(g[q]+a);g[q]+=a}}}}
   if(j0<this.pj0)this.pj0=j0;if(j1>this.pj1)this.pj1=j1}}
 shape(body){let x0=9,x1=-9,y0=9,y1=-9,n=0,V=0;const N=GG;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i+.5)/N*2-1,y=(j+.5)/N*2-1,h=this.grid(this.Hb,GB,x,y);V+=h;if(h>.02||(!body&&this.q_g[j*N+i]>.03)){n++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}}return{w:x1-x0,h:y1-y0,x0,x1,y0,y1,area:n*4/N/N,vol:V*4/N/N}}
 release(f){for(const s of this.strands)if(s.f===f){s.f=null;s.end=[f.x,f.y];s.ret=.001}}
 doStrands(dt){
  const S=this.strands,R=this.R;
  for(const f of this.fingers.values()){if(this.kind===1)break;const mvd=Math.hypot(f.x-f.ox,f.y-f.oy);if(!f.st&&mvd>.07&&this.grid(this.q_g,GG,f.ox,f.oy)>.018){f.st=1;for(const a of f.anch)S.push({f,ax:f.ox+a[0],ay:f.oy+a[1],off:[a[0]*.25,a[1]*.25],r:.009+.017*a[3]*a[3],lim:a[2]*.62,ret:0,c:a[3]})}
   if(f.st&&mvd>.5){f.ox=f.x;f.oy=f.y;f.st=0}else if(!f.st&&mvd>.12){f.ox=mix(f.ox,f.x,.2);f.oy=mix(f.oy,f.y,.2)}}
  if(this.kind!==1&&this.fingers.size&&this.res>.02)for(const b of this.bonds){if(!b.br||b.st||!b.p||S.length>(this.maxSilk||70))continue;if(b.open>.022&&b.open<.07&&R()<.07){const g=this.grid(this.q_g,GG,(b.p[0]+b.q[0])/2,(b.p[1]+b.q[1])/2);if(g>.006){b.st=1;S.push({b,r:.006+.010*R(),lim:.10+.16*R(),ret:0,c:R()})}}}
  for(let i=S.length-1;i>=0;i--){const s=S[i];let A,B;
   if(s.b){A=this.cellMap(this.cells[s.b.a],s.b.w[0],s.b.w[1]);B=this.cellMap(this.cells[s.b.b],s.b.w[0],s.b.w[1])}
   else{const vx=this.grid(this.bvx,GB,s.ax,s.ay),vy=this.grid(this.bvy,GB,s.ax,s.ay);s.ax+=vx*dt;s.ay+=vy*dt;A=[s.ax,s.ay];B=s.f?[s.f.x+s.off[0],s.f.y+s.off[1]]:s.end}
   const L=Math.hypot(A[0]-B[0],A[1]-B[1]);s.L=L;
   if(this.maxSilk){s.life=(s.life||0)+dt;if(!s.ret&&s.life>(s.b?.28:.50)+s.c*.16)s.ret=.001}
   if(!s.ret&&L>s.lim){s.ret=.001;s.mid=1}
   if(!s.ret&&!this.fingers.size&&this.time-(this.busyT||0)>.25+s.c*1.1)s.ret=.001; // 松手后，丝慢慢缩回去
   if(s.ret){s.ret+=dt*(s.mid?3.2:1.6);if(s.ret>=1){if(s.b)s.b.st=0;S.splice(i,1);continue}}
   s.A=A;s.B=B}
 }
 pack(){const NL=this.NL;
  const n=NL*NL;for(let q=0;q<n;q++){const o=q*4;this.latA[o]=this.n_dx[q];this.latA[o+1]=this.n_dy[q];this.latA[o+2]=this.n_M[q]+this.n_e[q];this.latA[o+3]=this.n_mu[q];}
  const W=512*4,T=this.cellTex,put=(i,F,x,y,z,loose,dmg)=>{const o=i*4;T[o]=x;T[o+1]=y;T[o+2]=F?F.a:0;T[o+3]=F?1:0;T[W+o]=z;T[W+o+1]=F?(F.gx||0)*(F.flip?.5:1)+F.tx:0;T[W+o+2]=F?(F.gy||0)*(F.flip?.5:1)+F.ty:0;T[W+o+3]=F?F.flip:0;T[2*W+o]=loose;T[2*W+o+1]=dmg;T[2*W+o+2]=F?Math.min(1,(F.wet||0)*14):0;T[2*W+o+3]=0};
  for(const c of this.cells){const F=c.fr;if(!F){put(c.i,null,0,0,0,0,0);continue}const p=this.cellMap(c,c.w[0],c.w[1]);c.x=p[0];c.y=p[1];const X=p[0]-F.x,Y=p[1]-F.y;
   // 大片保留原来的弧度
   put(c.i,F,p[0],p[1],F.z+F.lift+F.lay*.012+X*((F.gx===undefined?0:F.gx)+F.tx)+Y*((F.gy===undefined?0:F.gy)+F.ty)-(X*X+Y*Y)*.55,F.loose,F.dmg)}
  for(const k of this.crumbs){if(k.on)put(k.i,k,k.x,k.y,k.z+k.lift+.006,1,0);else put(k.i,null,9,9,-1,-1,0)}
  if(this.gk||!this.packed){this.gk=0;this.gooNew=1;const a=this.packed?this.pj0:0,b=this.packed?this.pj1:GG-1;this.gj0=a;this.gj1=b;const g=this.gooTex;for(let q=a*GG,o=q*4;q<(b+1)*GG;q++,o+=4){g[o]=this.q_g[q];g[o+1]=this.q_c[q];g[o+2]=this.q_u[q];g[o+3]=this.q_v[q]}this.pj0=GG;this.pj1=0}
  if(this.rk||!this.packed){this.rk=0;this.baseNew=1;const b=this.baseTex;for(let q=0,o=0;q<GB*GB;q++,o+=4){b[o]=this.Hb[q];b[o+1]=this.Hf[q];b[o+2]=this.bD[q];b[o+3]=this.hide?this.hide[q]:0}}this.packed=1;
 }
}
window.Sim=Sim;window.makeSim=(id,seed)=>new(ITEMS[id].bag?Bag:Sim)(id,seed);window.FRUITS=FRUITS;window.SIMC={NL:NL0,NLS,GS,SR,GB,GG};
})();
