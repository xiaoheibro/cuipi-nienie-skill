// 在 v6 Sim 内推进。相邻的 Voronoi 小片合成可剥的区域，两次破裂共享同一张形变网格。
(function(){
'use strict';
const {GG,GB,GS,SR}=SIMC,base=window.makeSim;
const cap=(a,l=0,h=1)=>Math.min(h,Math.max(l,a));
const ease=t=>{t=cap(t);return t*t*(3-2*t)};
const sq=(x,y)=>x*x+y*y;

// 从实体内部均匀选种，沿相邻的壳边扩张，孔洞两边不直接相连。
function partition(sim,count){
 const cells=sim.cells,edges=sim.bonds,n=cells.length;
 count=Math.min(n,count);
 const dist=new Float32Array(n).fill(1e5),owner=new Int16Array(n).fill(-1);
 const regions=[];
 for(let i=0;i<count;i++){
  let best=-1,j=0;
  for(const c of cells){
   const score=dist[c.i]*(.93+Math.min(.35,c.r*3));
   if(score>best){best=score;j=c.i}
  }
  const group={i,cells:[],state:0,x:0,y:0,area:0,adj:[],opened:0};
  regions.push(group);dist[j]=0;owner[j]=i;
  const queue=[j];
  for(let k=0;k<queue.length;k++){
   const a=queue[k];
   for(const e of sim.adj[a]){
    const b=e.a===a?e.b:e.a;
    const d=dist[a]+Math.sqrt(sq(cells[a].x-cells[b].x,cells[a].y-cells[b].y));
    if(d+.00001<dist[b]){dist[b]=d;owner[b]=i;queue.push(b)}
   }
  }
 }
 for(const c of cells){
  const g=c.group=regions[Math.max(0,owner[c.i])];g.cells.push(c);
  g.x+=c.area*c.x;g.y+=c.area*c.y;g.area+=c.area;
 }
 for(const g of regions){
  g.x/=g.area;g.y/=g.area;g.restX=g.x;g.restY=g.y;
 }
 for(const e of edges){
  const a=cells[e.a].group,b=cells[e.b].group;
  if(a!==b&&!a.adj.includes(b)){a.adj.push(b);b.adj.push(a)}
 }
 return regions;
}
class Layered extends Sim{
 constructor(id,seed){
  super(id,seed);
  this.item=ITEMS[id];this.layers=this.item.layers;
  this.patches=partition(this,this.layers.regions);
  this.area=this.patches.reduce((a,g)=>a+g.area,0);
  this.released=[];this.units=0;this.maxUnits=this.patches.length*(this.layers.two?1:2);
  this.flavor=this.item.feel;this.pearls=[];this.pops=0;this.foam=0;this.oozeAt=-10;this.mixed=0;
  if(this.item.look.glow)this.hide=new Float32Array(GB*GB);
  this.peeled=0;this.popped=0;this.crushed=0;this.shards=0;
  this.target=new Float32Array(GG*GG);
  this.pressR2=.036;this.drag=1.23;this.maxSilk=50;this.maxArea=this.item.flesh.maxArea;
  this.sink=0;this.twist=0;this.swirl=0;this.total=0;this.lastCrush=-9;
  this.centerX=0;this.centerY=0;this.settleX=0;this.settleY=0;
  this.cutAt=(x,y)=>{
   if(!this.popped||!this.cellAt)return false;
   const i=this.cellAt[Math.floor((y/SR+1)*GS*.25)*(GS>>1)+Math.floor((x/SR+1)*GS*.25)];
   return i&&this.cells[i-1].group.state===2;
  };
  if(this.nAll>512)throw Error('当前壳片数量超过绘制容量');
  this.frags.length=0;for(const c of this.cells)c.fr=null;
  this.pack();
 }
 hit(x,y){
  if(Math.max(Math.abs(x),Math.abs(y))>.821)return false;
  if(this.units<this.maxUnits&&this.grid(this.Hb,GB,x,y)>.007)return true;
  if(this.grid(this.q_g,GG,x,y)>.006)return true;
  if(!this.units)return false;
  if(this.pearls.some(b=>!b.burst&&sq(x-b.x,y-b.y)<(b.r+.033)**2))return true;
  for(const p of this.al||[])if(sq(x-p.x,y-p.y)<sq(.025+(p.cells?p.r*p.scale:p.r*p.size),0))return true;
  return false;
 }
 down(id,x,y){
  if(!this.hit(x,y))return false;
  super.down(id,x,y);
  const f=this.fingers.get(id);
  f.arm=0;f.F=this.layers.pressure?.18:.41;f.kick=.56;
  if(this.layers.pressure)this.events.push({t:'bend'});f.side=0;
  f.lx=x;f.ly=y;f.next=this.layers.delay;f.first=true;f.dragAt=this.layers.dragFirst;
  return true;
 }
 up(id,cancel){
  const f=this.fingers.get(id);if(!f)return;
  super.up(id);
  if(cancel||this.layers.pressure||this.layers.pull){
   f.hold=0;f.first=false;if(cancel){f.F=0;f.q.length=0}
  }
  else if(f.first)f.hold=Math.max(f.hold,this.layers.delay+.024-f.t);
 }
 soft(dt){
  if(this.units<this.maxUnits){
   super.soft(dt);
   // 刚开始只有指下塌陷。大片失去支撑时向下松垂，随软体一起参与命中。
   const sag=ease((this.popped/this.patches.length-.42)/.58);
   const old=this.sink;this.sink+=(sag-this.sink)*(1-Math.exp(-dt*6));
   const shift=(this.sink-old)*.165;
   for(const i of this.il){
    this.n_dy[i]-=shift;
    for(const f of this.fs){
     const x=this.n_rx[i]+this.n_dx[i]-f.x,y=this.n_ry[i]+this.n_dy[i]-f.y;
     const d=x*x+y*y;
     if(d<.12)this.n_e[i]-=(.50+this.n_e[i])*Math.exp(-d/.026)*dt*17*f.F;
    }
   }
  }else{
   this.cx=this.centerX;this.cy=this.centerY;
   for(const f of this.fs){f.sd=0;f.side=0;f.nx=f.ny=0}
  }
 }
 cover(){
  if(!this.layers||this.units<this.maxUnits)return super.cover();
  this.Hb.fill(0);this.bvx.fill(0);this.bvy.fill(0);this.bD.fill(0);
 }
 film(){
  if(!this.popped)return super.film();
  // 袋膜有馅托住，流心自身不再垫着完整旧轮廓。
  if(!this.support)this.support=new Float32Array(GB*GB);
  this.support.set(this.Hb);
  for(let y=0,k=0;y<GB;y++)for(let x=0;x<GB;x++,k++){
   const q=y*2*GG+x*2;
   this.Hb[k]=Math.max(this.Hb[k],(this.q_g[q]+this.q_g[q+1]+this.q_g[q+GG]+this.q_g[q+GG+1])*.24);
  }
  super.film();this.Hb.set(this.support);
 }
 // 与糖衣用同一批三角形，露出的中层保留真实裂边，破中层才切断内部连接。
 breakEdge(b){
  if(b.br)return;
  b.br=1;b.t=this.time;this.broken++;
  for(const v of b.v){
   this.brk[v]=this.brk[v+1]=this.brk[v+2]=1;
   this.b0=Math.min(this.b0,v);this.b1=Math.max(this.b1,v+3);
  }
  this.brkDirty=true;
 }
 open(g,f){
  const rand=this.R;g.state=this.layers.two?2:g.state+1;
  this.units++;
  if(g.state===1){
   this.peeled++;
   for(const c of g.cells)for(const b of this.adj[c.i]){
    if(this.cells[b.a].group!==this.cells[b.b].group)this.breakEdge(b);
    else this.hair(b,.41);
   }
   for(let i=0;i<2&&this.shards<this.nCr;i++){
    const p=this.crumbs[this.shards++],dir=Math.atan2(g.y-f.y,g.x-f.x)+(rand()-.5)*2.8;
    p.on=1;p.root=g;p.age=0;p.x=g.x;p.y=g.y;
    p.size=cap((i===0?.108:.060+rand()*.021)*this.item.look.chips/p.r,2.1,6.2);
    p.vx=Math.cos(dir)*(1.25+rand()*.89);p.vy=Math.sin(dir)*1.13+.32;
    p.vl=1.18+rand()*.36;p.a=rand()*6;p.va=(rand()-.5)*25;p.loose=.78;
    p.offsetX=(rand()-.5)*.22;p.offsetY=(rand()-.5)*.20;
    p.float=rand();p.lay=rand();
   }
   return;
  }
  this.popped++;
  if(this.popped===1){this.oozeAt=this.time;if(this.flavor==='snow')this.events.push({t:'foam'})}
  if(this.layers.beads && this.pearls.length<Math.ceil((this.popped-.15)*this.layers.beads/this.patches.length)){
   const angle=rand()*Math.PI*2;
   this.pearls.push({root:g,x:g.x,y:g.y,dx:.084*Math.cos(angle),dy:.084*Math.sin(angle),
    r:.055+rand()*.017,born:this.time,burst:0,age:0});
  }
  g.opened=this.time;g.mx=g.x;g.my=g.y;g.vx=0;g.vy=0;g.lift=0;
  g.share=g.area/this.area;this.released.push(g);
  for(const c of g.cells){
   for(const b of this.adj[c.i])this.breakEdge(b);
   const xy=this.cellMap(c,c.w[0],c.w[1]);
   const dir=Math.atan2(xy[1]-f.y,xy[0]-f.x)+(rand()-.5)*1.45;
   const p={cells:[c.i],x:xy[0],y:xy[1],rc:c.w,r:c.r,a:0,va:(rand()-.5)*15,
    vx:Math.cos(dir)*.98,vy:Math.sin(dir)*.95+.27,
    glue:0,loose:.65,dmg:0,root:g,age:0,offsetX:(rand()-.5)*.20,offsetY:(rand()-.5)*.20,
    lift:.01,vl:.62,tx:(rand()-.5)*.72,ty:(rand()-.5)*.66,z:0,gx:0,gy:0,lay:rand(),
    flip:0,scale:1,float:rand(),formed:rand()};
   c.fr=p;this.frags.push(p);
  }
  const amount=Math.min(this.volMax-this.vol,g.share*this.volMax);
  this.deposit(g.x,g.y,amount,cap(.95*Math.sqrt(g.share),.105,.27),rand());
  this.res=.45;
 }
 locate(){
  for(const g of this.patches){
   if(g.state===2)continue;
   let x=0,y=0;
   for(const c of g.cells){
    const a=c.s,b=c.w;
    x+=(b[0]+this.lat(this.n_dx,a[0],a[1]))*c.area;
    y+=(b[1]+this.lat(this.n_dy,a[0],a[1]))*c.area;
   }
   g.x=x/g.area;g.y=y/g.area;
  }
 }
 strike(f){
  this.locate();
  const candidates=this.patches.filter(g=>g.state<2);
  if(!candidates.length)return;
  for(const g of candidates){
   const dx=g.x-f.x,dy=g.y-f.y;
   g.dist=this.layers.pressure?Math.max(dx*dx,dy*dy):dx*dx+dy*dy;
  }
  candidates.sort((a,b)=>a.dist-b.dist);
  const root=candidates[0];
  for(const g of candidates)if(g!==root&&!g.adj.includes(root))g.dist+=.029;
  candidates.sort((a,b)=>a.dist-b.dist);
  const was=this.units,outer=this.peeled,inner=this.popped;
  const limit=Math.min(this.maxUnits,was+this.layers.perHit);
  for(let n=0;n<2;n++)for(const g of candidates){
   if(this.units>=limit)break;
   if(g.state<2)this.open(g,f);
  }
  f.F=1;f.kick=1;
  if(this.peeled!==outer)this.events.push({t:'glass',n:this.peeled-outer});
  if(this.popped!==inner)this.events.push({t:this.layers.pull?'tear':'crust',n:this.popped-inner});
  if(this.units===this.maxUnits){
   this.fullAt=this.time;
   this.Hb.fill(0);this.bvx.fill(0);this.bvy.fill(0);
   this.events.push({t:'land'});
  }
 }
 fract(){
  if(this.units===this.maxUnits)return;
  for(const f of this.fs){
   if(!f.on&&!f.first)continue;
   const travel=sq(f.x-f.lx,f.y-f.ly);
   if(f.first&&this.layers.pressure&&f.t<f.next){
    f.F=.27+.54*f.t/f.next;
    if(f.t>.046)for(const b of this.bonds)if(!b.br&&sq(b.w[0]-f.x,b.w[1]-f.y)<.029)this.hair(b,f.t/f.next);
    continue;
   }
   const slide=f.on&&f.t>=f.dragAt&&(travel>this.layers.travel**2||this.layers.pull&&travel>.009);
   if(f.first&&this.layers.pull&&f.t>.13&&travel>.007)f.next=f.t;
   if(f.t<f.next&&!slide)continue;
   if(f.first||this.hit(f.x,f.y)){
    this.strike(f);
    f.lx=f.x;f.ly=f.y;f.dragAt=f.t+this.layers.dragGap;
    f.next=f.first?this.layers.hold:f.t+(slide?.30:this.layers.repeat);
    f.first=false;
   }
  }
 }
 ooze(dt){this.res*=Math.exp(-dt*5)}
 // 破口在原位置挤出。把这一份的质量缓慢拉回所黏的馅团，其余仍由 v6 流速场搬运。
 goo(dt){
  if(!this.popped)return;
  const N=GG,buf=this.target;
  const fraction=this.vol/this.volMax;
  const closed=this.units===this.maxUnits;
  const slump=ease((fraction-.28)/.72);
  const age=closed?this.time-this.fullAt:0;
  let sx=0,sy=0,weight=0;
  for(const f of this.fs){
   if(!f.on)continue;
   const r2=sq(f.x-this.centerX,f.y-this.centerY);
   if(r2>.53)continue;
   const grip=cap(f.F)*cap(1.47-r2*2);
   this.settleX=cap(this.settleX+dt*grip*f.vx*.31,-.18,.18);
   this.settleY=cap(this.settleY+dt*grip*f.vy*.28,-.09,.26);
   this.twist+=dt*(f.vy*(f.x-this.centerX)-f.vx*(f.y-this.centerY))*grip*1.67;
  }
  this.settleX*=Math.exp(-dt*.36);this.settleY*=Math.exp(-dt*.49);
  const cs=Math.cos(this.twist),sn=Math.sin(this.twist);
  const compact=(1-.12*slump)*(1+this.foam*.23);
  for(const g of this.released){
   const x=g.restX*cs-g.restY*sn,y=g.restX*sn+g.restY*cs;
   const len=Math.sqrt(x*x+y*y);
   const k=compact*Math.min(1,.54/(len+.0001));
   const dx=(x*k+this.settleX-g.mx),dy=(y*k*(1-.392*slump)-this.layers.settle*slump+this.settleY-g.my);
   let ax=0,ay=0,push=0;
   for(const f of this.fs){
    const u=g.mx-f.x,v=g.my-f.y,m=u*u+v*v;
    if(m>.26||!f.on)continue;
    const w=cap(f.F)*(1-m/.26)**2;
    const radial=(.23+Math.min(1,this.speed)*.30)/Math.sqrt(.004+m);
    ax+=(cap(f.vx,-5,5)*1.32+u*radial)*w;
    ay+=(cap(f.vy,-5,5)*1.32+v*radial)*w;
    push+=w;weight+=w;
   }
   if(this.layers.pull||this.flavor==='paste'){ax*=.70;ay*=.70}
   g.vx+=(ax-g.vx)*(1-Math.exp(-dt*23));
   g.vy+=(ay-g.vy)*(1-Math.exp(-dt*23));
   const rejoin=(this.flavor==='paste'?1.1:this.flavor==='glow'?3.7:closed?2.39:1.53)/(1+push*2);
   g.mx+=dt*(g.vx+dx*rejoin);g.my+=dt*(g.vy+dy*rejoin);
   // 封口是圆角的。受挤时手指能带起整团，松开后边缘不沿四条直线排队。
   const radius=Math.sqrt(sq(g.mx,g.my*.92)),bound=.576;
   if(radius>bound){
    const k=(bound+.09*Math.tanh((radius-bound)/.09))/radius;
    g.mx*=k;g.my*=k;
   }
   g.lift+=(cap(push)*.34-g.lift)*(1-Math.exp(-dt*11));
   sx+=g.mx*g.share;sy+=g.my*g.share;
  }
  this.centerX=sx/fraction;this.centerY=sy/fraction;
  super.goo(dt);
  if(this.flavor==='paste')for(const f of this.fs)if(f.on&&this.speed>.06)this.plow(f,dt*.36);
  buf.fill(0);
  // 紧挨的小团互相连成软团。末段只收拢一次，玩家重新拉扯仍可留下压痕。
  for(const g of this.released){
   const x=(g.mx+1)*N*.5-.5,y=(g.my+1)*N*.5-.5;
   const r=cap(.208+g.share*2.46+.03*slump,.19,.37)*(1+g.lift)*N*.5;
   const rx=r*1.14,ry=r*.983;
   const j0=Math.max(1,Math.ceil(y-ry)),j1=Math.min(N-2,Math.floor(y+ry));
   const i0=Math.max(1,Math.ceil(x-rx)),i1=Math.min(N-2,Math.floor(x+rx));
   const volume=this.volMax*g.share*3/(Math.PI*rx*ry);
   for(let j=j0;j<=j1;j++){
    const h=1-(j-y)*(j-y)/(ry*ry);
    for(let i=i0;i<=i1;i++){
     const v=h-(i-x)*(i-x)/(rx*rx);if(v<=0)continue;
     buf[j*N+i]+=volume*v*v;
    }
   }
  }
  const mix=1-Math.exp(-dt*(this.flavor==='paste'?4.2:closed&&age<.79?9:weight?5.6:3.4));
  const liquid=this.q_g;
  let sum=0;
  for(let k=0;k<buf.length;k++){
   let h=liquid[k]+(buf[k]-liquid[k])*mix;
   const i=k%N,j=k/N|0;
   const a=i-63.5,b=j-63.5,edge=a*a*a*a+b*b*b*b;
   if(edge>4.4e6)h*=cap(1-(edge-4.4e6)*.00000023);
   liquid[k]=h<.00008?0:Math.min(.29,h);sum+=liquid[k];
  }
  if(sum>0){
   const factor=this.vol/sum;
   for(let i=0;i<buf.length;i++)liquid[i]*=factor;
  }
  this.gk=1;this.pj0=0;this.pj1=N-1;
 }
 spread(dt){
  // 从外面看见的是不规则碎屑，水下部分能叠放。用缩小的碰撞半径避免排成方框。
  const list=this.frags;
  for(let i=0;i<list.length;i++){
   const a=list[i],ar=a.r*a.scale;
   for(let j=0;j<i;j++){
    const b=list[j],dx=b.x-a.x,dy=b.y-a.y,m=(ar+b.r*b.scale)*.65;
    if(Math.abs(dx)>m||Math.abs(dy)>m)continue;
    const d=Math.sqrt(dx*dx+dy*dy);
    if(d<m&&d>.00001){
     const k=(m-d)/d*.105;
     a.x-=dx*k;a.y-=dy*k;b.x+=dx*k;b.y+=dy*k;
    }
   }
  }
 }
 fragStep(dt){
  this.extras(dt);
  super.fragStep(dt);
  let crunch=0;
  for(const p of this.al){
   const g=p.root;if(!g)continue;
   p.age+=dt;
   const soaked=g.state===2;
   if(soaked){
    const slip=ease((p.age-.06)/.31);
    const pull=1-Math.exp(-dt*this.layers.cling*slip*6.6);
    p.x+=(g.mx+p.offsetX-p.x)*pull+g.vx*dt*slip*.69;
    p.y+=(g.my+p.offsetY-p.y)*pull+g.vy*dt*slip*.69;
    p.va+=(g.vy*p.offsetX-g.vx*p.offsetY)*dt*45;
   }else{
    p.vy-=dt*1.8;
   }
   p.x=cap(p.x,-.716,.716);p.y=cap(p.y,-.705,.701);
   const mass=this.grid(this.q_g,GG,p.x,p.y),wet=ease((p.age-.17)/.36);
   const surface=.42*Math.sqrt(Math.max(0,mass)*.16)+mass*.75;
   const low=p.cells?.53+1.18*p.float:.49+1.25*p.float;
   const base=Math.max(0,surface*(low-.14*wet)-.011);
   // 糖衣还未入馅时在弧面上滑走，压开的糖心会托住多数厚片。
   const skin=soaked?0:this.grid(this.Hb,GB,p.x,p.y);
   p.z=Math.max(0,p.z+(Math.max(base,skin+(soaked?.002:.037))-p.z)*wet*.68);
   const exposed=1-.15*wet;
   if(p.cells){
    let force=0;
    for(const f of this.fs)if(f.on&&p.age>.26){
     const m=sq(f.x-p.x,f.y-p.y);
     if(m<.032)force+=cap(f.F)*(1-m/.032)*(1+cap(this.speed,0,2));
    }
    const old=p.dmg;
    p.dmg=cap(old+force*dt*.83,0,.96);
    if((old*4|0)<(p.dmg*4|0))crunch++;
    const scale=cap((this.layers.pressure?.84:this.layers.pull?.51:.50)+.46*p.formed,.30,1.05)*this.item.look.chips;
    p.scale=(1+ease(p.age/.35)*(scale-1))*exposed*(1-p.dmg*.43);
    if(this.layers.pull||this.flavor==='paste'){p.z*=1-.88*wet;p.scale*=1-.84*wet}
   }else if(p.age>.34){
    p.size=Math.max(1.83,p.size-dt*.14);
   }
  }
  if(crunch&&this.time-this.lastCrush>.099){
   this.crushed+=crunch;this.lastCrush=this.time;
   this.events.push({t:'grind',n:crunch});
  }
 }
 doStrands(dt){
  if(this.flavor==='skin'||this.flavor==='paste'||this.flavor==='glass'||this.flavor==='snow')return;
  super.doStrands(dt);
  if(this.flavor!=='mochi')return;
  for(const s of this.strands)if(!s.fat){
   s.fat=true;s.lim=.98;s.r*=2.1;
  }
  for(const f of this.fs){
   if(!f.on||!this.popped)continue;
   if(f.drawn&&!this.strands.some(t=>t.f===f&&t.long&&!t.ret)){f.drawn=false;f.grip=null}
   if(!f.grip&&this.grid(this.q_g,GG,f.x,f.y)>.012)f.grip=[f.x,f.y];
   if(!f.grip||f.drawn||sq(f.x-f.grip[0],f.y-f.grip[1])<.013)continue;
   f.drawn=true;this.drawn=true;this.events.push({t:'stretch'});
   for(let k=-1;k<=1;k++)this.strands.push({fat:true,long:true,f,ax:f.grip[0]+k*.09,ay:f.grip[1],off:[k*.018,0],
    r:k===0?.071:.035,lim:1.16,ret:0,c:this.R(),life:-1.3});
  }
 }
 extras(dt){
  if(this.flavor==='snow'&&this.popped){
   const t=this.time-this.oozeAt;
   this.foam=ease(t/1.1)*(.40+.6*Math.exp(-Math.max(0,t-1.2)*.59));
   this.mixed+=dt*this.speed;
  }
  if(this.hide){
   const k=Math.exp(-dt*1.64);
   for(let q=0;q<this.hide.length;q++)this.hide[q]*=k;
   for(const f of this.fs)if(f.on){
    const x=(f.x+1)*GB*.5,y=(f.y+1)*GB*.5;
    for(let j=Math.max(0,y-7|0);j<Math.min(GB,y+7);j++)for(let i=Math.max(0,x-7|0);i<Math.min(GB,x+7);i++){
     const q=j*GB+i;
     this.hide[q]=Math.max(this.hide[q],Math.exp(-sq(i-x,j-y)/7.5));
    }
   }
  }
  for(const b of this.pearls){
   if(b.burst){b.age+=dt;continue}
   b.x+=(b.root.mx+b.dx-b.x)*dt*11;b.y+=(b.root.my+b.dy-b.y)*dt*11;
   for(const f of this.fs)if(f.on&&this.time-b.born>.41&&sq(b.x-f.x,b.y-f.y)<(b.r+.047)**2&&
     (f.t<.19||this.speed>.46)&&this.time-(this.popTime||-1)>.077){
    this.popTime=this.time;b.burst=1;this.pops++;this.events.push({t:'pop'});
    b.root.lift=.57;b.root.vy=.45;
    const x=(b.x+1)*GG*.5,y=(b.y+1)*GG*.5;
    for(let j=Math.max(0,y-13|0);j<Math.min(GG,y+13);j++)for(let i=Math.max(0,x-13|0);i<Math.min(GG,x+13);i++){
     const q=j*GG+i;this.q_c[q]=Math.min(2.45,this.q_c[q]+2.25*Math.exp(-sq(x-i,y-j)/43));
    }
    break;
   }
  }
  for(let i=0;i<this.pearls.length;i++)for(let j=0;j<i;j++){
   const a=this.pearls[i],b=this.pearls[j];if(a.burst||b.burst)continue;
   const x=a.x-b.x,y=a.y-b.y,d=Math.sqrt(x*x+y*y)+.00001;
   const force=cap((a.r+b.r+.017-d)/d,0,1)*.36;
   a.x+=x*force;b.x-=x*force;a.y+=y*force;b.y-=y*force;
  }
 }
 pack(){
  super.pack();
  if(!this.layers)return;
  const T=this.cellTex,start=512*8+3;
  for(const c of this.cells)T[start+c.i*4]=c.fr?-c.fr.scale:c.group.state;
  for(let i=0;i<this.shards;i++){
   const p=this.crumbs[i];T[start+p.i*4]=p.size;
  }
 }
}
window.makeSim=(id,seed)=>ITEMS[id].layers?new Layered(id,seed):base(id,seed);
})();
