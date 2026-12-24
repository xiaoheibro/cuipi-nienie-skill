(function(){
const V='E1',$=i=>document.getElementById(i),cv=$('c'),bg=$('b'),st=$('s');let R,sim,L,id=Object.keys(ITEMS)[0],hintStep=0;
const UA=navigator.userAgent,IOS=/iP(hone|ad|od)/.test(UA)||(/Macintosh/.test(UA)&&navigator.maxTouchPoints>1),TOUCH=matchMedia('(pointer:coarse)').matches||/Android/.test(UA),TEST=/[?&]test=1/.test(location.search);
const snd=new Snd();
/* 抖音小站分支：只用官方文档写明的全局 dy 接口，普通浏览器里没有就跳过 */
const D=typeof dy!=='undefined'?dy:null;let feed=false,safe=null;
if(D){try{if(D.onLifecycleChange)D.onLifecycleChange(e=>{if(e&&e.type==='scene'||e&&e.scene){feed=e.scene!=='detail'}if(e&&e.type==='hide')end()});if(D.watchSafeArea)D.watchSafeArea(s=>{safe=s&&s.safeArea;layout()})}catch(e){}}

/* ---------- 震动。网页只能控制时长，轻重靠长短和间隔做出来。单位毫秒，都可以改 ---------- */
const VIB=window.VIB={strain:12,main:26,mainMax:58,after:[22,16,12],gap:28,knead:12,kneadEvery:.17,kneadGap:95,rebound:16,chain:105,chainMs:20};
const canVib=!!(D&&D.vibrateShort)||(!IOS&&'vibrate'in navigator&&TOUCH);
// iOS 18 起有个系统开关控件，切换时会带触感；没在真机验证，有就顺手用，没有也不影响
let tick=null;if(IOS&&!canVib&&'switch'in HTMLInputElement.prototype){const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.setAttribute('switch','');i.tabIndex=-1;l.setAttribute('aria-hidden','true');l.style.cssText='position:fixed;left:-99px;top:0;opacity:0;pointer-events:none';l.appendChild(i);document.body.appendChild(l);tick=()=>l.click()}
const hap={on:true,busy:0,last:0,owed:0,trav:0,calls:0,jolt:0,jx:0,jy:0,
 fire(p,total){this.calls++;this.busy=performance.now()+total;if(D&&D.vibrateShort)D.vibrateShort({});else if(canVib)navigator.vibrate(p);else if(tick)try{tick()}catch(e){tick=null}},
 crack(n,snap){if(!this.on)return;const t=performance.now();
  // 画面跟着抖一下；没有震动的手机抖得更明显
  this.jolt=Math.max(this.jolt,(canVib?1.4:4.2)*Math.min(1,.35+n*.05+(snap?.4:0)));const a=Math.random()*6.28;this.jx=Math.cos(a);this.jy=Math.sin(a);
  if(!snap&&t-this.last<110){this.owed+=n;return} // 上一下还没震完：先攒着，别打断
  n+=this.owed;this.owed=0;this.last=t;const m=Math.round(Math.min(VIB.mainMax,VIB.main+n*2.2+(snap?12:0))),p=[m];let s=m;const k=snap?3:n>7?2:n>3?1:0;for(let i=0;i<k;i++){p.push(VIB.gap+i*8,VIB.after[i]);s+=VIB.gap+i*8+VIB.after[i]}this.fire(p,s)},
 // 一袋多颗：一串碎给几下分开的短震，间隔至少 VIB.chain，不连成一片
 pop(chain){if(!this.on)return;if(!chain){this.crack(6,true);return}const t=performance.now();this.jolt=Math.max(this.jolt,canVib?.8:2);if(t-this.last<VIB.chain){this.wait=1;return}this.wait=0;this.last=t;const m=VIB.chainMs+Math.random()*10|0;this.fire([m],m)},
 light(ms){if(this.on&&performance.now()>this.busy+20)this.fire(ms,ms)},
 frame(speed,F,dt){if(this.wait&&performance.now()-this.last>=VIB.chain)this.pop(true);if(this.owed>5&&performance.now()-this.last>110)this.crack(0,false);else if(performance.now()-this.last>400)this.owed=0;
  if(F){this.trav+=speed*dt;if(this.trav>VIB.kneadEvery){this.trav=0;if(performance.now()-this.busy>VIB.kneadGap)this.light(VIB.knead)}}
  this.jolt*=Math.exp(-dt*26);if(this.jolt<.05)this.jolt=0;const w=Math.cos(performance.now()*.11)*this.jolt*scale;L.jx=this.jx*w;L.jy=this.jy*w}};
function vibUI(){const b=$('vib');b.setAttribute('aria-pressed',hap.on);b.textContent=(canVib||tick?'震动':'抖动')+(hap.on?'：开':'：关')}
$('vib').onclick=()=>{hap.on=!hap.on;try{localStorage.setItem('nie_vib',hap.on?1:0)}catch(e){}if(!hap.on&&navigator.vibrate&&canVib)navigator.vibrate(0);vibUI();hap.light(30)};
try{hap.on=localStorage.getItem('nie_vib')!=='0'}catch(e){}
let noteT=0;function note(t,ms){$('note').textContent=t;clearTimeout(noteT);if(ms)noteT=setTimeout(()=>$('note').textContent=base,ms)}
let base=canVib||!TOUCH?'':IOS?'':'这个浏览器不支持震动，换 Chrome 试试';

/* ---------- 声音解锁：微信和苹果都要碰过一次才放声，切出去回来可能断 ---------- */
let quiet=null,told=false;function unlock(gesture){if(!snd.c)return;
 if(gesture&&IOS){try{if(navigator.audioSession)navigator.audioSession.type='playback';else if(!quiet){ // 老系统：放一段无声的音频，让网页声音不受侧边静音键影响
   const n=800,b=new Uint8Array(44+n),d=new DataView(b.buffer),w=(o,s)=>{for(let i=0;i<s.length;i++)b[o+i]=s.charCodeAt(i)};w(0,'RIFF');d.setUint32(4,36+n,true);w(8,'WAVEfmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,8000,true);d.setUint16(32,1,true);d.setUint16(34,8,true);w(36,'data');d.setUint32(40,n,true);b.fill(128,44);quiet=new Audio(URL.createObjectURL(new Blob([b],{type:'audio/wav'})));quiet.loop=true;quiet.setAttribute('playsinline','')}
   if(quiet&&quiet.paused){const p=quiet.play();if(p)p.catch(()=>{})}}catch(e){}}
 snd.start(gesture);
 if(gesture&&!told){told=true;if(IOS)note('听不到声音？看看侧边静音键和音量',9000);setTimeout(()=>{if(snd.c.state!=='running'){told=false;note('声音还没打开，再点一下')}},900)}}
for(const n of['touchend','click','pointerup'])addEventListener(n,()=>unlock(true),{passive:true,capture:true});
const wx=()=>{try{WeixinJSBridge.invoke('getNetworkType',{},()=>unlock(false))}catch(e){}};if(typeof WeixinJSBridge!=='undefined')wx();else document.addEventListener('WeixinJSBridgeReady',wx);

/* ---------- 画面大小。先降看不出来的：流心贴图、内部分辨率。手指跟随不降 ---------- */
const TIER=[[1,0],[.875,1],[.75,1],[.625,2],[.5,2]];let tier=TOUCH?1:0,scale=1;
function layout(){if(!R)return;const W=innerWidth,H=innerHeight,mx=Math.max(1.5,Math.min(2,devicePixelRatio||1));scale=Math.max(1,mx*TIER[tier][0]);R.q=TIER[tier][1];
 const S=Math.min(W*.545,H*.30,360),cy=H*.445,FW=Math.round(W*scale),FH=Math.round(H*scale),x0=Math.max(0,Math.floor((W/2-S*1.1)*scale)),x1=Math.min(FW,Math.ceil((W/2+S*1.1)*scale)),y0=Math.max(0,Math.floor((cy-S*1.1)*scale)),y1=Math.min(FH,Math.ceil((cy+S*1.1)*scale));
 L={W:FW,H:FH,w:x1-x0,h:y1-y0,ox:x0,oy:FH-y1,S:S*scale,cx:W/2*scale,cy:cy*scale,s:S,x:W/2,y:cy,jx:0,jy:0};
 if(sim){cv.width=FW;cv.height=FH;R.draw(L,1);bg.width=FW;bg.height=FH;bg.getContext('2d').drawImage(cv,0,0)}
 cv.width=L.w;cv.height=L.h;cv.style.cssText=`left:${x0/scale}px;top:${y0/scale}px;width:${L.w/scale}px;height:${L.h/scale}px`;if(sim)R.draw(L);
 const top=safe&&safe.top?Math.max(safe.top,0):0;$('top').style.top=Math.max(top+6,cy-S*.93-104)+'px';$('bot').style.top=cy+S*.93+8+'px'}
const spare={};
function reset(k){id=k||id;sim=(spare[id]&&spare[id].pop())||makeSim(id);R.setSim(sim);snd.fill(sim.kind);hintStep=0;pts.clear();for(const b of document.querySelectorAll('[data-k]'))b.setAttribute('aria-pressed',b.dataset.k===id);hint()}
function hint(){$('again').textContent=ITEMS[id].again||'再来一颗';$('hint').textContent=ITEMS[id].hint[hintStep]}
const pts=new Map(),cl=v=>Math.max(-.84,Math.min(.84,v)),PX=e=>(e.clientX-L.x)/L.s,PY=e=>-(e.clientY-L.y)/L.s;
function end(){for(const i of pts.keys())sim.up(i);pts.clear()}
st.addEventListener('pointerdown',e=>{if(!sim)return;unlock(e.pointerType==='mouse');const x=PX(e),y=PY(e);if(Math.max(Math.abs(x),Math.abs(y))>.88||pts.size>=4)return;e.preventDefault();try{st.setPointerCapture(e.pointerId)}catch(_){}pts.set(e.pointerId,1);sim.down(e.pointerId,x,y);if(feed){sim.up(e.pointerId);pts.delete(e.pointerId)}});
st.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;const l=e.getCoalescedEvents?e.getCoalescedEvents():null;if(l&&l.length>1)for(const c of l)sim.move(e.pointerId,cl(PX(c)),cl(PY(c)));else sim.move(e.pointerId,cl(PX(e)),cl(PY(e)))});
for(const n of['pointerup','pointercancel','lostpointercapture'])st.addEventListener(n,e=>{if(pts.delete(e.pointerId))sim.up(e.pointerId)});
for(const n of['touchstart','touchmove','gesturestart','contextmenu'])st.addEventListener(n,e=>e.preventDefault(),{passive:false});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(sim)end();if(snd.c)snd.c.suspend().catch(()=>{});if(quiet)quiet.pause()}else{told=false;unlock(false);last=0}});
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(layout,80)});
$('again').onclick=()=>reset();

/* ---------- 主循环：物理固定 1/120 秒一步，和屏幕刷新率分开 ---------- */
const H=1/120;let last=0,acc=0,fn=0,ft=0,best=99,skip=30,idleT=0,wasBad=false;
const stat=window.__stat={fps:0,scale:0,q:0,frames:[],cracks:0,phys:0,draw:0,max:0,n:0};
function frame(t){requestAnimationFrame(frame);let dt=last?(t-last)/1000:H;last=t;if(dt>.25){dt=H;fn=ft=0;skip=20}
 stat.frames.push(dt*1000);if(stat.frames.length>1200)stat.frames.shift();stat.n++;stat.max=Math.max(stat.max,dt*1000);
 if(!sim.fingers.size&&sim.time-(sim.busyT||0)>(sim.kind===2&&sim.broken?16:4)){if(snd.fg)snd.soda(0,false,false);fn=ft=0;skip=10;idle(t);return} // 没人捏、也静下来了：不算不画，省电不发烫
 if(skip>0)skip--;else{fn++;ft+=dt*1000;if(fn>=20){const m=ft/fn;best=Math.min(best,m);fn=ft=0;stat.fps=1000/m;const bad=m>19.5||(best<10.5&&m>13&&tier<2);const d=m>30?2:bad&&wasBad?1:0;wasBad=bad;if(d&&tier<TIER.length-1){tier=Math.min(TIER.length-1,tier+d);layout();skip=8}}}
 stat.scale=scale;stat.q=tier;if(!sim.fingers.size&&sim.time-(sim.busyT||0)>1.3)idle(t);
 acc+=dt;let n=Math.floor(acc/H+.25);acc=Math.max(-H*.5,acc-n*H);if(n>4){n=4;acc=0}if(!n)return;
 const t0=performance.now();for(let i=0;i<n;i++)sim.step(H,i,n);sim.pack();const t1=performance.now();
 let cn=0,snap=false,pops=0,chain=false,gr=0;for(const e of sim.events){if(e.t==='grind')gr+=e.n;if(e.t==='crack'){cn+=e.n;stat.cracks++}else if(e.t==='snap'){if(sim.multi){pops++;chain=chain||e.chain;snd.pop(ITEMS[id].sound,e.size/ITEMS[id].shape.ax,e.chain,e.x);if(!e.chain)snap=true}else snap=true}else if(e.t==='strain'){snd.strain();hap.light(VIB.strain)}else if(e.t==='press')snd.press(e.goo,e.on);else if(e.t==='release')hap.light(VIB.rebound)}sim.events.length=0;
 const F=sim.fs.length;if(sim.multi){if(cn&&!pops)snd.crumble(ITEMS[id].sound,cn);if(pops)hap.pop(chain)}else if(cn||snap){snd.crack(ITEMS[id].sound,snap?Math.max(9,cn):cn,snap);hap.crack(cn,snap)}
 if(gr&&!cn&&!snap){snd.grind(ITEMS[id].sound,gr);if(gr>2)hap.light(VIB.knead)}if(sim.kind===2)snd.soda(sim.gas,F>0,sim.broken>0);
 snd.frame(sim.gooTouch,sim.speed,F,n*H);hap.frame(sim.speed,F,n*H);
 const s2=sim.stage?sim.stage():sim.broken>sim.bonds.length*.16?2:sim.broken>12?1:0;if(s2!==hintStep){hintStep=s2;hint()}
 const t2=performance.now();R.draw(L);const t3=performance.now();stat.phys+=(t1-t0-stat.phys)*.05;stat.draw+=(t3-t2-stat.draw)*.05}
// 闲的时候先把下一颗造好，点“再来一颗”不卡
function idle(t){if(t-idleT<250)return;idleT=t;for(const k in ITEMS)if(spare[k].length<3){spare[k].push(makeSim(k));return}}

function diag(){const el=document.createElement('div');el.id='diag';document.body.appendChild(el);const g=R.gl,ex=g.getExtension('WEBGL_debug_renderer_info');
 const name=/MicroMessenger/i.test(UA)?'微信':/MiuiBrowser/i.test(UA)?'小米浏览器':/UCBrowser/i.test(UA)?'UC':/Quark/i.test(UA)?'夸克':/Edg/.test(UA)?'Edge':/Chrome/.test(UA)?'Chrome':/Safari/.test(UA)?'Safari':'其他',os=IOS?'iOS':/Android/.test(UA)?'Android':'电脑',gpu=ex?g.getParameter(ex.UNMASKED_RENDERER_WEBGL):'';
 let n0=0,t0=performance.now(),k=0,mx=0;setInterval(()=>{const t=performance.now(),fps=(stat.n-n0)*1000/(t-t0);n0=stat.n;t0=t;mx=Math.max(mx,stat.max);
  el.textContent=`${fps.toFixed(0)}帧 最慢${stat.max.toFixed(0)}ms 物理${stat.phys.toFixed(1)} 绘制${stat.draw.toFixed(1)}\n震动${canVib?'支持':tick?'iOS开关':'不支持'} 调用${hap.calls} 声音${snd.c?snd.c.state:'无'}\n档位${tier} 清晰${scale.toFixed(2)} ${os} ${name} v${V}`;stat.max=0;
  mx=0},1000)}

(async()=>{try{
 for(const k in ITEMS){const b=document.createElement('button');b.dataset.k=k;b.textContent=ITEMS[k].name;b.onclick=()=>reset(k);$('tabs').appendChild(b)}
 R=new Renderer(cv);await R.load();
 // 先在后台把代码跑热、着色器编好，第一下就不会卡
 {let e=performance.now()+(TOUCH?520:300);for(const k in ITEMS){const w=sim=makeSim(k,1);R.setSim(w);layout();for(let i=0;i<330&&performance.now()<e;i++){const a=i%165;if(a===0)w.down(1,.1,.1);if(a===70)w.down(2,-.6,0);if(a===120){w.up(1);w.up(2)}w.move(1,.1+.3*Math.sin(i/12),.25*Math.sin(i/9));w.move(2,-.6+.3*Math.min(1,(a-70)/40),0);w.step(H,i&1,2);if(i%6===5){w.pack();R.draw(L)}}e+=TOUCH?150:100}}
 for(const k in ITEMS)spare[k]=[makeSim(k),makeSim(k),makeSim(k)];reset(id);layout();vibUI();$('note').textContent=base;document.body.classList.add('ok');window.__g={get sim(){return sim},snd,reset,hap,get tier(){return tier}};if(TEST)diag();requestAnimationFrame(frame)}catch(e){$('hint').textContent='打不开：'+e.message;console.error(e)}})();
})();
