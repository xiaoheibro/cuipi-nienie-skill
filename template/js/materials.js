// 专属材质只改变在配置里显式启用的款式。
(function(){
'use strict';
const original=window.makeSim,cap=(x,a,b)=>Math.min(b,Math.max(a,x));
class Crisp extends Sim{
 constructor(id,seed){super(id,seed);this.spec=ITEMS[id].shell;this.grindRate=this.spec.grind}
 down(id,x,y){
  if(!this.broken&&this.grid(this.Hb,SIMC.GB,x,y)<.002)return false;
  super.down(id,x,y);const f=this.fingers.get(id);
  f.arm=0;f.side=0;f.F=.92;f.kick=1;
  // 厚切脆片沿波纹的短轴先崩，连续揉才碾成小粒。
  const slope=this.spec.ridge;
  for(const b of this.bonds){
   if(b.br)continue;
   const dx=b.w[0]-x,dy=b.w[1]-y;
   if(Math.abs(dy-slope*dx)<.076&&dx*dx+dy*dy<.365)b.k*=.045;
  }
  this.events.push({t:'snap',x,y});
 }
 goo(){}
 doStrands(){}
 plastic(){}
 spread(dt){
  // 破碎后只用剩余实心面积参与接触，磨成小渣后可以互相堆叠。
  for(const a of this.frags){a.fullR=a.r;a.r*=.71-.32*a.dmg}
  super.spread(dt);
  for(const a of this.frags)a.r=a.fullR;
 }
 fragStep(dt){
  super.fragStep(dt);
  if(!this.broken)return;
  if(this.frags.length>this.cells.length*.40)this.fine=true;
  for(const F of this.al){
   if(F.cells){
    F.glue=0;F.loose=.32;
    for(const f of this.fs){
     const x=F.x-f.x,y=F.y-f.y,r=Math.hypot(x,y)+.001,w=cap(1-r/(this.spec.crush+F.r*.55),0,1)*f.F;
     if(!w)continue;
     const old=F.dmg;
     F.dmg=cap(old+dt*w*this.spec.grind*(1.4+Math.min(2,Math.hypot(f.vx,f.vy))),0,1);
     if((old*5|0)<(F.dmg*5|0))this.events.push({t:'grind',n:1});
     F.vx+=dt*w*(x/r*4+f.vx*7);F.vy+=dt*w*(y/r*4+f.vy*7);
     F.va+=w*dt*12*(F.lay-.5);
    }
   }
   // 越细的碎渣越会沉到袋底。指腹扫向中央时，把接触到的一小撮一起兜住。
   const fine=this.fine||!F.cells||F.dmg>.35;
   const r=Math.hypot(F.x,F.y)+1e-5;
   const edge=Math.max(0,r-.48);
   const drag=Math.exp(-dt*(fine?19+edge*65:11));
   const pull=fine?Math.max(0,r-.29)*(1.2+edge*67):0;
   F.vx=F.vx*drag-dt*pull*F.x/r;
   F.vy=F.vy*drag-dt*pull*F.y/r;
   if(fine){
    for(const f of this.fs){
     const x=f.x-F.x,y=f.y-F.y,d=Math.hypot(x,y);
     if(!f.on||d>.255)continue;
     const inward=-(f.vx*f.x+f.vy*f.y),sweep=inward>.02;
     const w=Math.min(1,(.255-d)*8)*Math.min(1,f.F*1.6);
     if(sweep)F.caught=f.id;
     if(!sweep&&inward<-.12)F.caught=null;
     if(F.caught===f.id&&d>.058+.075*(F.lay||.4)){
      const k=1-Math.exp(-dt*w*29);
      F.vx+=(f.vx*.93+x*13-F.vx)*k;F.vy+=(f.vy*.93+y*13-F.vy)*k;
      F.x+=x*k*.25;F.y+=y*k*.25;
     }
    }
    if(!this.fs.length)F.caught=null;
   }
   // 圆弧封边回弹，避免每粒都贴在同一条硬边上。
   const radius=Math.max(.16,.735-F.r*.52);
   const d=Math.hypot(F.x,F.y);
   if(d>radius){
    const v=Math.max(0,(F.vx*F.x+F.vy*F.y)/d);
    F.vx-=1.55*v*F.x/d;F.vy-=1.55*v*F.y/d;
    F.x*=radius/d;F.y*=radius/d;
   }
   F.z=.018+F.lay*.009||.021;F.gx=F.gy=0;
  }
 }
}
class Pearls extends Bag{
 // 手指快速滑过时也取途经的那颗。每次最多触发一颗，优先消化已压到的珍珠。
 soft(dt){
  super.soft(dt);
  if(this.time-this.lastPop<this.o.chainGap)return;
  for(const f of this.fs){
   if(!f.on||f.tb||f.sd>.5||Math.hypot(f.vx,f.vy)<.3)continue;
   const b=this.hitB(f.x,f.y,.012);
   if(b&&!b.pop){this.burst(b,f.x,f.y,1);break}
  }
 }
 burst(b,x,y,chain){
  super.burst(b,x,y,chain);
  // 薄啫喱皮迅速开口，约四分之一糖浆先溢出，余量仍随按揉流出。
  b.Rc=.76;
  this.deposit(b.x,b.y,this.volMax/this.nb*.15,.108,this.R());
  b.juice-=.15;
 }
}
// 整块慢回弹面包。仍用三角形计算推挤，松手时各节点从压缩位置逐步恢复。
class Bread extends Sim{
 constructor(id,seed){
  super(id,seed);this.rise=ITEMS[id].flesh.rise;this.tempSpread=.27;this.maxArea=1.34;
 }
 down(id,x,y){
  if(this.grid(this.Hb,SIMC.GB,x,y)<.006)return false;
  super.down(id,x,y);
  const f=this.fingers.get(id);f.arm=0;f.kick=.61;
  this.events.push({t:'snap',x,y});
  this.pressed=true;
 }
 fract(){}
 goo(){}
 doStrands(){}
 recover(dt){
  const B=this.tB,Z=this.tB0,a=1-Math.exp(-dt*(this.fs.length?.72:2.9));
  for(let i=0;i<B.length;i++)B[i]+=(Z[i]-B[i])*a;
 }
 soft(dt){
  if(this.fs.length){
   super.soft(dt);
   // 海绵在指腹底下排气，周围鼓起。压力越大，压窝越深。
   for(const f of this.fs)for(const i of this.il){
    const x=this.n_rx[i]+this.n_dx[i]-f.x,y=this.n_ry[i]+this.n_dy[i]-f.y;
    const w=Math.exp(-(x*x+y*y)/.032)*Math.min(1,f.F);
    this.n_e[i]+=(-.81-this.n_e[i])*(1-Math.exp(-dt*49*w));
    this.n_dx[i]+=x*w*dt*2.3;this.n_dy[i]+=y*w*dt*2.3;
   }
   return;
  }
  // 未受力时形状与厚度随空气回填一起回到零位，保留每个手指留下的局部凹陷。
  const k=Math.exp(-dt*this.rise),v=Math.exp(-dt*18);
  for(let i=0;i<this.n_dx.length;i++){
   this.n_dx[i]*=k;this.n_dy[i]*=k;this.n_vx[i]*=v;this.n_vy[i]*=v;
   this.n_e[i]*=k;this.n_M[i]*=k;
  }
  this.cx=(this.cx||0)*k;this.cy=(this.cy||0)*k;this.th=(this.th||0)*k;
  for(let j=0;j<this.tE.length;j++)this.tE[j]*=k;
  this.recover(dt);
 }
}
// 从酥皮一端推向中心时，奶油从受力一侧的断口挤出来。
class Pastry extends Sim{
 ooze(dt){
  super.ooze(dt);
  if(!this.broken||this.fs.length!==1||this.vol>=this.volMax)return;
  const f=this.fs[0],dir=Math.sign(f.ox0),inward=-f.vx*dir;
  if(!f.on||Math.abs(f.ox0)<.24||inward<.025)return;
  const x=f.x+dir*.052,y=f.y-.054;
  if(this.grid(this.Hb,SIMC.GB,x,y)<.008)return;
  const amount=Math.min(this.volMax-this.vol,dt*Math.min(2,inward)*155*Math.min(1,f.F));
  this.deposit(x,y,amount,.138,.62);
  this.creamPush=(this.creamPush||0)+amount;
 }
}
class BerryIce extends Bag{
 stir(dt){
  super.stir(dt);
  if(!this.popped||!this.fs.length)return;
  const N=SIMC.GG,c=this.q_c,g=this.q_g;
  // 将已破的蓝莓汁带进指腹划过的沟里，换方向时也带得动。
  for(const f of this.fs){
   const x=(f.x+1)*N*.5-.5,y=(f.y+1)*N*.5-.5;
   const wet=this.bs.some(b=>b.pop&&Math.hypot(b.x-f.x,b.y-f.y)<b.rmax+.14);
   f.dye=wet?1:(f.dye||0)*Math.exp(-dt*1.9);
   if(!f.on||f.dye<.01)continue;
   if(this.speed>.15)this.iceDyed=true;
   const rate=dt*f.dye*Math.min(1,this.speed*1.8)*5;
   for(let j=Math.max(1,Math.floor(y-17));j<=Math.min(N-2,y+17);j++)
    for(let i=Math.max(1,Math.floor(x-17));i<=Math.min(N-2,x+17);i++){
     const q=j*N+i,d=((x-i)**2+(y-j)**2)/289;
     if(d<1&&g[q]>.002)c[q]+=Math.max(0,.78-c[q])*rate*(1-d);
    }
  }
 }
}
// 薄皮撑开时，裂口绑在受力网格上。只从收口挤出一份液体，始终保留能继续揉的皮。
class Dough extends Sim{
 constructor(id,seed){super(id,seed);this.item=ITEMS[id];this.tears=[];this.popped=0;this.maxArea=1.37}
 down(id,x,y){
  super.down(id,x,y);const f=this.fingers.get(id);f.arm=0;f.kick=.32;f.F=.27;
 }
 fract(dt){
  for(const f of this.fs){
   if(!f.on)continue;
   const distance=Math.hypot(f.x-f.ox0,f.y-f.oy0);
   if(!f.slit&&(f.t>=this.item.loadMs/1000||distance>.105)){
    if(this.grid(this.Hb,SIMC.GB,f.x,f.y)<.014)continue;
    let x=f.x,y=f.y;
    for(let n=0;n<3;n++){
     const uv=this.Si(x,y);x=f.x-this.lat(this.n_dx,uv[0],uv[1]);y=f.y-this.lat(this.n_dy,uv[0],uv[1]);
    }
    let slit=this.tears.find(t=>Math.hypot(t.x-x,t.y-y)<.18);
    if(!slit&&this.tears.length<5){
     slit={x,y,r:.04,a:(this.R()-.5)*1.5};this.tears.push(slit);
     this.popped++;this.events.push({t:'tear'});
    }
    f.slit=slit||this.tears[this.tears.length-1];
   }
   if(!f.slit)continue;
   const slit=f.slit;slit.r=Math.min(.315,slit.r+dt*(.23+Math.min(1,this.speed)*.49));
   if(distance>.09)slit.a+=(Math.atan2(f.y-f.oy0,f.x-f.ox0)-slit.a)*.036;
   const uv=this.Si(slit.x,slit.y);
   const x=slit.x+this.lat(this.n_dx,uv[0],uv[1]),y=slit.y+this.lat(this.n_dy,uv[0],uv[1]);
   if(this.vol<this.volMax){
    this.deposit(x,y,Math.min(this.volMax-this.vol,dt*(42+64*cap(this.speed,0,1))),.071+slit.r*.46,.51);
   }
  }
 }
 ooze(){}
 doStrands(){}
}
// 金属壁在折线处改写其静止形状。短压只留折印，不走碎壳，挤到一定时间才释放汽水。
class Foil extends Sim{
 constructor(id,seed){super(id,seed);this.item=ITEMS[id];this.creases=[];this.popped=0;this.dent=0;this.start=-10}
 down(id,x,y){
  super.down(id,x,y);const f=this.fingers.get(id);f.arm=0;f.F=.42;f.kick=.53;
  f.fold={x,y,k:(this.R()-.5)*.82,p:0};
  this.creases.push(f.fold);if(this.creases.length>10)this.creases.shift();
  this.events.push({t:'bend'});
 }
 fract(){
  for(const f of this.fs){
   const e=f.fold;if(!e||!f.on)continue;
   e.p=Math.min(.82,e.p+.022+.034*Math.min(1,this.speed));this.dent=Math.max(this.dent,e.p);
   if(Math.abs(f.x-e.x)>.095)e.k=Math.max(-1,Math.min(1,(f.y-e.y)/(f.x-e.x)));
   if(this.volMax&&f.t*1000>this.item.loadMs&&this.vol<this.volMax){
    if(!this.popped){this.events.push({t:'hiss'});this.start=this.time;this.popped=1}
    const a=Math.min(this.volMax-this.vol,this.vol===0?34:1.44);
    this.deposit(Math.max(-.59,Math.min(.59,f.x)),Math.max(-.59,Math.min(.59,f.y)),a,.155,this.R());
   }
  }
 }
 soft(dt){
  super.soft(dt);
  for(const i of this.il){
   const x=this.n_rx[i],y=this.n_ry[i];let crease=0;
   for(const m of this.creases){
    const d=Math.abs(y-m.y-(x-m.x)*m.k);
    if(d>.108)continue;
    const k=m.p/(1+9*(x-m.x)**2);crease+=k*(d<.049?1-d/.049:-.28*(1-(d-.049)/.059));
   }
   const k=Math.max(-.18,Math.min(.66,crease));
   this.n_e[i]+=(-k-this.n_e[i])*.42;
   this.n_dx[i]-=k*x*.022;
  }
 }
 fizz(){this.gas=Math.max(0,1-(this.time-this.start)*.50)}
 ooze(){}
 doStrands(){}
}
window.makeSim=(id,seed)=>{
 const o=ITEMS[id];
 if(o.shell.tear)return new Dough(id,seed);
 if(o.shell.fold)return new Foil(id,seed);
 if(o.shell.crispOnly)return new Crisp(id,seed);
 if(o.flesh.rise)return new Bread(id,seed);
 if(o.bag&&o.feel==='slush')return new BerryIce(id,seed);
 if(o.bag&&o.feel==='bag'&&!o.builtin)return new Pearls(id,seed);
 if(o.feel==='cream')return new Pastry(id,seed);
 return original(id,seed);
};
Sim.prototype.hit=function(x,y){
 if(Math.abs(x)>.86||Math.abs(y)>.86)return false;
 if(this.multi)return !!this.hitB(x,y,-.004)||this.popped>0&&this.grid(this.q_g,SIMC.GG,x,y)>.012;
 const thin=ITEMS[this.id].shell.crispOnly;
 if(thin&&this.broken){
  if(this.frags.some(f=>Math.hypot(f.x-x,f.y-y)<f.r+.034)||this.crumbs.some(f=>f.on&&Math.hypot(f.x-x,f.y-y)<.054))return true;
  if(this.frags.length>this.cells.length*.48)return false;
 }
 return this.grid(this.Hb,SIMC.GB,x,y)>.008||this.grid(this.q_g,SIMC.GG,x,y)>.006||
  this.frags.some(f=>Math.hypot(f.x-x,f.y-y)<Math.min(f.r,.085));
};
})();
