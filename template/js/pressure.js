// 厚壳单品。断键、塑性、碎片锚点、流体搬运与拉丝都来自 Sim。
(function(){
'use strict';
const {GG,GB}=SIMC,base=window.makeSim,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
class Charged extends Sim{
 constructor(id,seed){
  super(id,seed);
  this.item=ITEMS[id];
  this.shell=Object.assign({stressMs:42,reach:.44,grind:1,tapCrackOnly:true},this.item.shell);
  this.perf=this.item.performance||{};this.fineStep=false;
  this.popped=false;this.grindRate=this.shell.grind;
  const film=this.wrap=Object.assign({press:.16,bound:.716,carry:0},this.item.film);
  this.pressR2=film.press*film.press;this.drag=this.item.goo.drag;
  this.maxArea=this.item.flesh.maxArea;this.maxSilk=this.item.goo.strands||24;this.tempSpread=this.item.flesh.spring;this.bound=film.bound;
  // 预先计算出界液体对应的袋内格。回流时保留体积，避免堆积在角上。
  this.wall=[];this.pool=[];this.edge=new Float32Array(GG*GG);
  if(this.bound)for(let y=0;y<GG;y++)for(let x=0;x<GG;x++){
   const a=(x+.5)*2/GG-1,b=(y+.5)*2/GG-1;
   const r=Math.pow(Math.pow(a,4)+Math.pow(b,4),.25),i=y*GG+x;
   if(r<this.bound){
    this.edge[i]=Math.min(1,(this.bound-r)*10);
    if(r<this.bound-.1)this.pool.push(i);
    continue;
   }
   const k=(this.bound-.085)/r;
   this.wall.push(y*GG+x,Math.floor((b*k+1)*GG/2)*GG+Math.floor((a*k+1)*GG/2));
  }
 }
 down(id,x,y){
  if(!this.popped&&this.grid(this.Hb,GB,x,y)<.009)return false;
  super.down(id,x,y);const f=this.fingers.get(id);
  f.arm=this.popped?0:1;f.start=performance.now();f.stroke=0;
  if(this.popped)f.side*=.55;
  return true;
 }
 up(id,cancel){
  const f=this.fingers.get(id);
  if(!f||!f.on)return;
  if(!cancel&&!this.popped&&!f.out){
   if(performance.now()-f.start>=this.shell.chargeMs)this.burst(f);
   else if(this.shell.tapCrackOnly){
    this.whiten(f,.6);
    if(this.shell.previewFizz&&!this.beads){
     // 从落点最近的真实应力缝出泡，不推进爆裂或消耗汽水量。
     const points=[],dist=b=>Math.hypot(b.w[0]-f.x,b.w[1]-f.y);
     for(const b of this.bonds.filter(b=>b.hl&&dist(b)<.22).sort((a,b)=>dist(a)-dist(b))){
      if(points.every(q=>Math.hypot(q[0]-b.w[0],q[1]-b.w[1])>.071))points.push(b.w);
      if(points.length===5)break;
     }
     this.beads={at:this.time,points};
    }
   }
  }
  super.up(id);f.hold=0;
 }
 move(id,x,y){
  const f=this.fingers.get(id);
  if(f&&!this.popped){
   const out=this.grid(this.Hb,GB,x,y)<.006;
   if(out||f.out)f.start=performance.now();
   f.out=out;
  }
  super.move(id,x,y);
 }
 whiten(f,p){
  // 沿离指腹最近的放射方向，在尚未断开的真实壳缝上留下应力纹。
  const radius=this.shell.reach*(.23+.48*p);
  for(const b of this.bonds){
   const x=b.w[0]-f.x,y=b.w[1]-f.y,d=Math.hypot(x,y);
   if(d>radius)continue;
   const angle=Math.atan2(y,x);
   if(d<.085||f.rays.some(a=>Math.abs(Math.sin(angle-a))*d<.023))this.hair(b,.95-.42*d/radius);
  }
 }
 charge(f){
  const age=performance.now()-f.start,p=clamp(age/this.shell.chargeMs,0,1);
  f.F=.27+(.72*this.shell.snapAt)*p;
  if(!f.on||f.out)return;
  if(age>=this.shell.stressMs&&p>f.stroke+.08){this.whiten(f,p);f.stroke=p}
  if(p>=1)this.burst(f);
 }
 burst(f){
  if(this.popped)return;
  this.popped=true;this.start=performance.now();this.origin=[f.x,f.y];
  for(const g of this.fingers.values())g.arm=0;
  f.kick=1;f.F=1;this.snap(f);
  // 同一批 Voronoi 键按距离与角度依次失稳。外围仍有完整大片可碾。
  for(const b of this.bonds){
   const x=b.w[0]-f.x,y=b.w[1]-f.y,d=Math.hypot(x,y),a=Math.atan2(y,x);
   const hit=f.rays.some(r=>Math.abs(Math.sin(a-r))*d<.043);
   if(this.shell.scored){
    const u=b.w[0],v=b.w[1],seam=Math.abs(v-this.shell.cutY-u*this.shell.slope+.20*u*u);
    if(seam<this.shell.seamWidth||d<.21)b.k=.005;
    else if(d<.34)b.k*=.52;
    continue;
   }
   if(d<this.shell.reach*(hit?1.2:.58))b.k*=.035;
   if(d<this.shell.reach&&d>.075&&hit)this.deposit(b.w[0],b.w[1],.6,.043,this.R());
  }
  const amount=this.item.goo.surge||0;
  if(amount)this.deposit(f.x,f.y,amount,.32,.65);
  this.res=1;this.lastPop=this.time;
 }
 fizz(){
  const cfg=this.item.goo;
  if(!this.popped||!cfg.fizzMs){this.gas=0;return}
  const t=(performance.now()-this.start)/cfg.fizzMs;
  this.gas=clamp(Math.min(t*6,(1-t)*3),0,1);
 }
 fract(dt){if(this.popped)super.fract(dt)}
 soft(dt){
  super.soft(dt);
  if(!this.bound)return;
  // 袋壁约束在实际网格上，法向速度碰壁衰减，切向仍可拖动。
  const m=this.bound;
  for(const k of ['x','y']){
   const rest=this['n_r'+k],dd=this['n_d'+k],vv=this['n_v'+k];
   for(let i=0;i<dd.length;i++)if(this.inn[i]){
    const x=rest[i]+dd[i];
    if(Math.abs(x)>m){dd[i]=Math.sign(x)*m-rest[i];if(vv[i]*x>0)vv[i]*=-.18}
   }
  }
 }
 plastic(dt,fs,fmax,crp){
  super.plastic(dt,this.popped?fs:[],this.popped?fmax:0,crp);
 }
 goo(dt){
  if(!this.popped||this.item.flesh.dry)return;
  super.goo(dt);
  const g=this.q_g,c=this.q_c,U=this.q_u,V=this.q_v;
  // 让挤开的液体在指腹边缘堆起，离开后留下沟纹。只搬运已有的液体。
  for(const f of this.fs){
   const x=(f.x+1)*GG/2-.5,y=(f.y+1)*GG/2-.5,R=(this.wrap.press||.16)*GG*.5;
   for(let j=Math.max(1,Math.floor(y-R));j<=Math.min(GG-2,y+R);j++)
   for(let i=Math.max(1,Math.floor(x-R));i<=Math.min(GG-2,x+R);i++){
    const a=i-x,b=j-y,r=Math.hypot(a,b),q=j*GG+i;
    if(r>=R||g[q]<.0003)continue;
    const k=clamp(f.F*dt*16*(1-r/R),0,.5),z=g[q]*k;
    const u=Math.round(x+(a/(r||1))*R+clamp(f.vx,-2,2)),v=Math.round(y+(b/(r||1))*R+clamp(f.vy,-2,2)),o=v*GG+u;
    if(o<0||o>=g.length||o===q)continue;
    c[o]=(c[o]*g[o]+c[q]*z)/(g[o]+z);g[q]-=z;g[o]+=z;
   }
  }
  for(let i=0;i<this.wall.length;i+=2){
   const q=this.wall[i],z=g[q];if(!z)continue;
   const o=this.wall[i+1];c[o]=(c[o]*g[o]+c[q]*z)/(g[o]+z);
   g[o]+=z;g[q]=U[q]=V[q]=this.q_g2[q]=0;
  }
  // 流心受膜厚限制。超出的体积回到薄处，避免满袋后在角上积成黑块。
  const cap=this.item.goo.ceiling||.21;
  let excess=0,space=0;
  for(let q=0;q<g.length;q++){
   const max=cap*this.edge[q];
   if(g[q]>max){excess+=g[q]-max;g[q]=max}
   if(this.edge[q]>=1)space+=cap-g[q];
  }
  if(excess>0&&space>0){
   const ratio=Math.min(1,excess/space);
   for(const q of this.pool)g[q]+=(cap-g[q])*ratio;
  }
  this.pj0=0;this.pj1=GG-1;
 }
 doStrands(dt){if(!this.item.flesh.dry)super.doStrands(dt)}
 fragStep(dt){
  super.fragStep(dt);
  if(!this.popped)return;
  for(const F of this.al){
   // 推开指腹下的蜡片，扣住一部分位移，不会松手就弹回去。
   if(this.shell.scored&&F.cells){
    const age=this.time-F.born;
    if(age<.3){
     const side=Math.sign(F.rc[1]-this.shell.cutY-F.rc[0]*this.shell.slope+.2*F.rc[0]*F.rc[0]);
     F.oy=clamp(F.oy+dt*side*.27,-.12,.12);
     F.ox=clamp(F.ox+dt*Math.sign(F.rc[0])*.17,-.12,.12);
     F.da+=dt*side*.48;
    }
   }
   if(F.glue){
    for(const f of this.fs){
     const x=F.x-f.x,y=F.y-f.y,r=Math.hypot(x,y)+.001;
     const k=Math.max(0,1-r/.23)*f.F*dt;
     if(!k)continue;
     F.ox=clamp(F.ox+k*(x/r*.43+f.vx*.18),-.13,.13);
     F.oy=clamp(F.oy+k*(y/r*.43+f.vy*.18),-.13,.13);
    }
   }
   if(!F.glue&&F.cells){
    // 已脱离锚点的蜡屑仍随揉动继续翻转、磨碎。
    for(const f of this.fs){
     const a=F.x-f.x,b=F.y-f.y,w=Math.max(0,1-(a*a+b*b)/.0625)*f.F;
     if(!w)continue;
     F.dmg=Math.min(1,F.dmg+dt*w*this.grindRate);
     F.a+=dt*w*(a*f.vy-b*f.vx)*6;
    }
   }
   if(!F.glue&&this.wrap.carry&&this.fs.length){
    // 蜡屑跟着流心的速度场，流到薄边时受表面张力拉回，避免四角积渣。
    const x=F.x,y=F.y,carry=this.wrap.carry;
    const liquid=this.grid(this.q_g,GG,x,y);
    const r=Math.hypot(x-this.cx,y-this.cy);
    const edge=Math.min(1,Math.max(0,(r-.52)*6));
    const a=clamp(this.grid(this.q_vx,GG,x,y),-2,2),b=clamp(this.grid(this.q_vy,GG,x,y),-2,2);
    const pull=edge*(liquid<.012?1.25:.37);
    F.x+=dt*carry*(a*.53+(this.cx-x)*pull);
    F.y+=dt*carry*(b*.53+(this.cy-y)*pull);
    F.a+=dt*carry*(x*b-y*a);
   }
   if(this.bound){
    const m=Math.max(.12,this.bound-F.r*.64),r=Math.pow(Math.pow(F.x,4)+Math.pow(F.y,4),.25);
    if(r>m){F.x*=m/r;F.y*=m/r}
   }
  }
 }
}
window.makeSim=function(id,seed){
 const o=ITEMS[id];
 return !o.bag&&o.shell.chargeMs>0?new Charged(id,seed):base(id,seed);
};
})();