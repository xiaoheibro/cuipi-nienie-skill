// 网页入口：沿用 v6 的固定步进、动态分辨率、有效触点与上下文恢复。
(function(){
'use strict';
const $=id=>document.getElementById(id),pad=$('pad'),cv=$('c'),q=QUALITY,audio=TrialSound;
const points=new Map(),film=new Map(),steps=document.querySelectorAll('#layers span');
let R,s,L,box,active,prepared=null,building=null,epoch=0;
let covered=false,hidden=document.hidden,busy=false,lost=false,failed=false,last=0,acc=0,raf=0,tier=0;
let preparation=0,quietUntil=0,timer=0,recoveries=0,slow=0,ticks=0,elapsed=0;
let phase=-1,hint=-1,start=0,stamp=0;
const counters={draw:0,ms:0,n:0,frames:[],warming:0,first:0,swaps:0};
const debug=/[?&]test=1/.test(location.search);
function pauseWork(){return covered||busy||hidden||lost||failed||!s}
function wake(){if(!raf&&!pauseWork())raf=requestAnimationFrame(frame)}
function layout(){
 const w=innerWidth,h=innerHeight;if(!w||!h||hidden)return;
 const top=Math.max(Platform.safe.top,h*.046,Math.min(54,h*.074)),bot=Math.max(Platform.safe.bottom,Math.min(40,h*.051));
 const room=h-top-bot,side=Math.min(w,room/1.68,575),mid=top+room*.509;
 const css=document.documentElement.style;
 for(const e of [['size',side],['unit',side*.01],['head',(top+mid-side*.5)*.5],['mid',mid],['foot',(mid+side*.5+h-bot)*.5-.012*side]])
  css.setProperty('--'+e[0],e[1]+'px');
 box=pad.getBoundingClientRect();
 const px=Math.min(devicePixelRatio||1,q.dpr[tier]),n=Math.min(q.maxSide,Math.round(box.width*px)),scale=n/box.width;
 const fixed=Math.min(q.maxSide,Math.round(box.width*Math.min(devicePixelRatio||1,q.dpr[0])));
 if(cv.width!==fixed||cv.height!==fixed)cv.width=cv.height=fixed;
 L={W:w*scale,H:h*scale,w:n,h:n,cx:(box.left+box.width/2)*scale,cy:(box.top+box.height/2)*scale,ox:box.left*scale,oy:(h-box.bottom)*scale,S:n*.518};
 wake();
}
function feedback(){
 const state=Play.state(s);
 if(phase!==state.stage){
  phase=state.stage;steps.forEach((b,i)=>{b.className=i<phase?'done':i===phase?'active':''});
 }
 if(hint!==state.tip){hint=state.tip;$('tip').textContent=hint}
 if(state.star)Book.award(s.id);
}
function cancel(){
 for(const id of points.keys())s.up(id,true);
 points.clear();film.clear();if(s){s.filmOnly=null;s.events.length=0}
 audio.stop();cancelAnimationFrame(raf);raf=last=acc=elapsed=ticks=slow=0;
 clearTimeout(preparation);preparation=0;
}
function fail(e){
 busy=false;failed=true;cancel();
 $('message').textContent=/WebGL2|浮点画布|画布创建/.test(String(e))?'当前浏览器无法绘制糖心，请换浏览器试试':String(e.message||'这一袋没装好').slice(0,85);
 $('retry').hidden=false;$('status').hidden=false;
 if(debug)console.error(e.stack||e);
}
function slotFor(id,sim,sound,res){return {id,sim,sound,res}}
function dispose(slot){
 if(!slot||!R||lost)return;
 for(const t of new Set(Object.values(slot.res.img).concat(Object.values(slot.res.tSha))))R.gl.deleteTexture(t);
}
function bind(slot){
 R.img=slot.res.img;R.tSha=slot.res.tSha;R.setSim(slot.sim);R.swell=0;
}
function createSim(id,shapes){
 window.SHAPES=shapes;
 return makeSim(id,ITEMS[id].seed);
}
async function load(id,old){
 const token=epoch;
 const shape=loadItem(id);
 if(!R)R=new Renderer(cv);
 // 首次编译在部分手机上偏慢，不挤占音频解码的限时。
 const sounds=audio.prepare(ITEMS[id]);
 const engine=R;
 await shape;
 if(epoch!==token)return null;
 const shapes=window.SHAPES;
 const renderer=Object.create(engine);
 renderer.img={};renderer.tSha={};
 await renderer.load();
 if(epoch!==token)return null;
 const sound=await sounds;
 if(epoch!==token)return null;
 return slotFor(id,old||createSim(id,shapes),sound,{img:renderer.img,tSha:renderer.tSha,shapes});
}
function prime(){
 if(pauseWork()||points.size||film.size||!active||prepared||building)return;
 const id=ORDER[(ORDER.indexOf(active.id)+1)%ORDER.length],token=epoch;
 const launch=async()=>{
  let next;
  if(id===active.id){
   next=slotFor(id,createSim(id,active.res.shapes),active.sound,active.res);
  }else next=await load(id);
  if(!next||token!==epoch)return;
  prepared=next;
  // 空闲时把下一只真正绘进离屏目标。保留屏幕当前一帧和当前模拟，不创建第二上下文。
  const warm=()=>{
   preparation=0;if(token!==epoch||prepared!==next)return;
   if(pauseWork()||points.size||film.size||performance.now()<quietUntil){
    if(!hidden&&!lost)preparation=setTimeout(warm,260);
    return;
   }
   const oldCl=R.cl.slice(),swell=R.swell;
   try{
    bind(next);next.sim.pack();R.draw(L,false,true);
    next.warm=true;counters.warming++;
   }finally{
    bind(active);R.cl=oldCl;R.clS=s;R.swell=swell;
   }
  };
  next.prepare=warm;preparation=setTimeout(warm,45);
 };
 building=launch().catch(e=>{if(debug)console.warn('预备失败',String(e))}).then(()=>{building=null});
}
function queueNext(){
 if(!active||preparation||pauseWork())return;
 if(prepared){if(!prepared.warm)preparation=setTimeout(prepared.prepare,70);return}
 preparation=setTimeout(()=>{
  preparation=0;if(pauseWork())return;
  if(points.size||film.size||performance.now()<quietUntil){queueNext();return}
  prime();
 },435);
}
async function select(id,restore){
 if(busy||!ITEMS[id]||lost)return false;
 cancel();busy=true;failed=false;
 const token=++epoch;
 $('retry').hidden=true;
 if(!s){$('message').textContent='正在装袋…';$('status').hidden=false}
 try{
  let slot=null;
  if(prepared&&prepared.id===id&&!restore){slot=prepared;counters.swaps++}
  else if(active&&active.id===id&&!restore)slot=slotFor(id,createSim(id,active.res.shapes),active.sound,active.res);
  else slot=await load(id,restore?s:null);
  if(!slot||token!==epoch)return false;
  if(prepared&&prepared.res!==slot.res&&(!active||prepared.res!==active.res))dispose(prepared);
  prepared=null;
  if(active&&active.res!==slot.res)dispose(active);
  active=slot;s=slot.sim;
  audio.select(slot.sound);bind(slot);
  phase=hint=-1;$('title').textContent=document.title=ITEMS[id].name;Book.title(ITEMS[id],id);feedback();
  layout();s.pack();if(!hidden)R.draw(L);
  if(R.gl.isContextLost())throw Error('绘图中断');
  busy=false;pad.dataset.ready='yes';$('reset').disabled=false;$('status').hidden=true;
  if(!counters.first)counters.first=performance.now();
  start=performance.now();queueNext();wake();return true;
 }catch(e){if(token===epoch)fail(e);return false}
}
function frame(t){
 raf=0;if(pauseWork())return;
 if(last&&t-last<1000/q.fps-1.4){wake();return}
 const ms=last?Math.max(0,t-last):1000/q.fps;last=t;
 const h=1/120,begin=performance.now();
 acc+=Math.min(.05,ms*.001);
 const n=Math.max(1,Math.min(6,Math.floor(acc/h+.25)));acc=Math.max(-h*.5,acc-h*n);
 for(let k=0;k<n;k++)s.step(h,k,n);
 s.pack();const mid=performance.now();
 feedback();R.draw(L);
 audio.events(s);
 if(s.events.some(e=>e.t==='glass'||e.t==='crust'||e.t==='grind'||e.t==='pop'||e.t==='crack'||e.t==='snap'&&!ITEMS[s.id].flesh.rise)&&t-stamp>112){
  stamp=t;Book.pulse();
 }
 s.events.length=0;
 if(debug){
  const end=performance.now();counters.ms=mid-begin;counters.draw=end-mid;counters.n++;
  if(points.size&&counters.frames.length<5000)counters.frames.push([ms,mid-begin,end-mid,tier]);
 }
 if(points.size&&t-start>q.warmMs){
  elapsed+=ms;ticks++;
  if(elapsed>=q.windowMs){
   slow=1000*ticks/elapsed<q.slow?slow+1:0;
   if(slow>=q.windows&&tier<q.dpr.length-1){tier++;layout();slow=0}
   ticks=elapsed=0;
  }
 }
 if(film.size||points.size||s.fingers.size||s.time-(s.busyT||0)<(s.kind===2?16:ITEMS[s.id].flesh.rise?Math.max(4,4.7/ITEMS[s.id].flesh.rise):q.rest))wake();
 else{last=acc=0;audio.stop()}
}
function action(id,e,down){
 if(pauseWork())return;
 let x=(e.clientX-box.left-box.width*.5)/(.518*box.width),y=(box.top+box.height*.5-e.clientY)/(.518*box.width);
 if(down&&Math.max(Math.abs(x),Math.abs(y))>.88)return;
 if(down&&(points.size+film.size>=q.maxTouches||points.has(id)||film.has(id)))return;
 if(!down&&!points.has(id)&&!film.has(id))return;
 if(down||film.has(id)){
  if(!s.hit(x,y)){
   if(down)film.set(id,{x,y,F:.9,rays:[x*7+y*13]});
   else{film.get(id).x=x;film.get(id).y=y}
   s.filmOnly=film;wake();return;
  }
  film.delete(id);down=true;
 }
 x=Math.max(-.82,Math.min(.82,x));y=Math.max(-.82,Math.min(.82,y));
 if(down){
  if(s.down(id,x,y)===false)return;
  Play.mark(s);Book.touch(s.id);
  points.set(id,{x,y,start:performance.now()});audio.unlock(false);wake();
 }else{
  const f=points.get(id);
  s.action.path+=Math.min(.21,Math.hypot(x-f.x,y-f.y));f.x=x;f.y=y;s.move(id,x,y);
 }
}
function up(id,cancelled){
 if(film.delete(id)){wake();return}
 const f=points.get(id);if(!points.delete(id))return;
 if(!cancelled)s.action.release=Math.max(s.action.release,(performance.now()-f.start)/1000);
 s.up(id,cancelled);
 if(!cancelled)audio.unlock(true);
 quietUntil=performance.now()+390;
 if(!points.size){audio.motion(0);queueNext()}
 wake();
}
if(window.PointerEvent){
 pad.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;e.preventDefault();
  try{pad.setPointerCapture(e.pointerId)}catch(ignore){}
  action(e.pointerId,e,true);
 });
 pad.addEventListener('pointermove',e=>{
  const a=e.getCoalescedEvents&&e.getCoalescedEvents();
  if(a&&a.length)for(const c of a)action(e.pointerId,c,false);else action(e.pointerId,e,false);
 });
 for(const n of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(n,e=>up(e.pointerId,n!=='pointerup'));
}else{
 for(const n of ['touchstart','touchmove','touchend','touchcancel'])pad.addEventListener(n,e=>{
  e.preventDefault();for(let i=0;i<e.changedTouches.length;i++){
   const a=e.changedTouches[i];if(n==='touchstart'||n==='touchmove')action(a.identifier,a,n==='touchstart');
   else up(a.identifier,n==='touchcancel');
  }
 },{passive:false});
}
pad.addEventListener('touchend',()=>{if(!pauseWork())audio.unlock(true)},{passive:true});
pad.addEventListener('contextmenu',e=>e.preventDefault());
function hide(){hidden=true;cancel();audio.pause()}
function show(){hidden=document.hidden;if(!pauseWork()){audio.resume();layout();queueNext();wake()}}
window.addEventListener('pagehide',hide);window.addEventListener('pageshow',show);
document.addEventListener('visibilitychange',()=>document.hidden?hide():show());
window.addEventListener('blur',()=>{cancel();wake()});
window.addEventListener('resize',layout);
cv.addEventListener('webglcontextlost',e=>{
 e.preventDefault();lost=true;epoch++;busy=false;cancel();audio.pause();active=prepared=null;
 $('message').textContent='正在恢复…';$('status').hidden=false;
 timer=setTimeout(()=>{if(lost)fail(Error('画布创建失败'))},3700);
});
cv.addEventListener('webglcontextrestored',async()=>{
 lost=false;clearTimeout(timer);R=null;
 if(++recoveries>2){fail(Error('画布创建失败'));return}
 if(await select(s?s.id:CURRENT,!!s))show();
});
$('retry').onclick=()=>{if(lost)location.reload();else{recoveries=0;select(s?s.id:CURRENT,!!s).then(show)}};
function reset(){return select(s?s.id:CURRENT)}
$('reset').onclick=reset;
$('next').hidden=ORDER.length<2;
$('next').onclick=()=>select(ORDER[(ORDER.indexOf(s.id)+1)%ORDER.length]);
window.Toy={select,reset,layout,warn:Book.warn,cover(v){covered=v;if(v)cancel();else show()},get current(){return s&&s.id}};
if(debug)window.__g={get sim(){return s},get stats(){return counters},get audio(){return audio.stats},
 get gl(){return R.gl},get warm(){return prepared&&prepared.warm},get idle(){return !raf},get touch(){return points.size}};
layout();Book.boot().then(select).catch(fail);
})();
