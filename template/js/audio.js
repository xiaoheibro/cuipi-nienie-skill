// 解码只在准备阶段做。每次落指只启动缓存的短声，低能力设备才走限频媒体播放。
(function(){
'use strict';
const AudioEngine=window.AudioContext||window.webkitAudioContext;
let ctx,out,pause=false,mute=false,current=null,rub=null,loopGain=null;
let serial=0,unlockId=0,wait=null,legacy=false;
const voices=new Set(),cache=new Map(),queue=[];
function init(){
 if(!AudioEngine)return;
 try{
  ctx=new AudioEngine();
  out=ctx.createGain();out.gain.value=.64;out.connect(ctx.destination);
 }catch(error){ctx=null}
}
init();
function decode(name){
 if(cache.has(name))return cache.get(name);
 const p=(async()=>{
  try{
   if(!ctx||!ctx.decodeAudioData||!ctx.createBufferSource)return null;
   let bytes;
   if(window.SAMPLE_BYTES&&SAMPLE_BYTES[name]){
    const raw=atob(SAMPLE_BYTES[name]),b=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);
    bytes=b.buffer;
   }else{
    if(!window.fetch)return null;
    const res=await fetch('audio/'+name+'.mp3',{mode:'same-origin',redirect:'error',credentials:'omit'});
    if(!res.ok)return null;bytes=await res.arrayBuffer();
   }
   return await new Promise((ok,no)=>ctx.decodeAudioData(bytes,ok,no));
  }catch(e){return null}
 })();
 cache.set(name,p);return p;
}
async function prepare(item){
 const files=[...new Set([].concat(...Object.values(item.sound).filter(Array.isArray)))],pending=files.slice();
 const bank={set:item.sound,clips:{},idx:{},last:{},fallback:!ctx,files};
 const batch=async()=>{while(pending.length){const name=pending.shift();bank.clips[name]=await decode(name)}};
 let tid;
 await Promise.race([Promise.all([batch(),batch(),batch()]),new Promise(ok=>{tid=setTimeout(ok,950)})]);
 clearTimeout(tid);
 bank.fallback=files.some(f=>!bank.clips[f]);
 return bank;
}
let media=null,mediaAt=-1000;
function stop(){
 serial++;queue.length=0;clearTimeout(unlockId);unlockId=0;
 for(const v of voices)try{v.stop();v.disconnect()}catch(ignore){}
 voices.clear();if(rub){try{rub.stop();rub.disconnect()}catch(ignore){}rub=null}
 if(loopGain){loopGain.disconnect();loopGain=null}
 if(media)media.pause();
 if(current)current.last={};
}
function select(bank){
 stop();current=bank;
 legacy=bank.fallback;mediaAt=-1000;
 for(const name of cache.keys())if(!bank.files.includes(name))cache.delete(name);
}
function fallback(){
 if(!current||legacy||pause||mute)return;
 const first=queue.find(e=>e.key==='glass'||e.key==='crust')||queue[0];
 stop();legacy=true;
 if(first)mediaPlay(first);
}
function mediaPlay(note){
 if(mute||pause||document.hidden||note.key==='press'||note.key==='bag'||note.key==='grain')return;
 const t=performance.now();if(t-mediaAt<155)return;
 try{
  if(!media)media=new Audio();
  mediaAt=t;media.src=window.inlineClip?window.inlineClip(note.file):'audio/'+note.file+'.mp3';
  media.volume=Math.min(1,note.vol*.66);media.play().catch(()=>{});
 }catch(ignore){}
}
function start(note){
 if(!current||mute||pause)return;
 try{
  if(voices.size>=10){const old=voices.values().next().value;old.stop();voices.delete(old)}
  const src=ctx.createBufferSource(),g=ctx.createGain();
  src.buffer=current.clips[note.file];src.playbackRate.value=note.rate;
  g.gain.value=note.vol;src.connect(g);g.connect(out);
  src.onended=()=>{voices.delete(src);src.disconnect();g.disconnect()};
  voices.add(src);src.start(ctx.currentTime);
 }catch(error){fallback()}
}
function flush(){
 if(!ctx||ctx.state!=='running'||legacy)return;
 clearTimeout(unlockId);unlockId=0;
 const now=performance.now();
 for(const note of queue.splice(0))if(now-note.when<215)start(note);
}
function unlock(release){
 if(!ctx||legacy||pause||mute||document.hidden)return;
 if(ctx.state==='running'){flush();return}
 const id=serial;
 try{
   // iOS 需要在真实触摸内解锁，抬指再试一次。
   if(!wait||release)wait=ctx.resume().then(flush,()=>{}).then(()=>{wait=null});
   if(release&&!unlockId)unlockId=setTimeout(()=>{
    unlockId=0;if(id===serial&&ctx.state!=='running'&&queue.length)fallback();
   },470);
 }catch(error){fallback()}
}
function play(key,vol,gap,rate){
 if(mute||pause||!current||document.hidden)return;
 const t=performance.now(),options=current.set[key];
 if(!options||t-(current.last[key]||-1000)<gap)return;
 current.last[key]=t;
 const i=current.idx[key]||0;current.idx[key]=(i+1)%options.length;
 const event={key,file:options[i],vol,rate:(rate||1)*(current.set.pitch||1)*(.963+.074*Math.random()),when:t};
 if(legacy){mediaPlay(event);return}
 if(ctx.state==='running')start(event);
 else if(queue.length<5)queue.push(event);
}
function motion(speed){
 if(mute||pause||!current||legacy||ctx.state!=='running'||!current.set.loop)return;
 if(!rub&&speed>.05){
  rub=ctx.createBufferSource();rub.buffer=current.clips[current.set.loop[0]];rub.loop=true;
  loopGain=ctx.createGain();loopGain.gain.value=0;rub.connect(loopGain);loopGain.connect(out);
  rub.start();
 }
 if(!rub)return;
 const now=ctx.currentTime;
 if(loopGain.gain.cancelAndHoldAtTime){
  loopGain.gain.cancelAndHoldAtTime(now);rub.playbackRate.cancelAndHoldAtTime(now);
 }
 loopGain.gain.setTargetAtTime(.75*Math.min(1,speed*.61),now,speed>.02?.026:.047);
 rub.playbackRate.setTargetAtTime(.83+Math.min(.43,speed*.135),now,.06);
}
function events(s){
 const o=ITEMS[s.id],dry=o.flesh.dry,soft=!!o.flesh.rise;let hit=false;
 for(const e of s.events){
  if(e.t==='snap'){
   if(soft)play('rise',.26,80);
   else{play('glass',.73,54,1);if(s.multi||s.popped&&!dry)play('wet',.31,85,.87);hit=true}
  }
  if(e.t==='crack'&&!hit&&!soft)play('grain',.23,116,.91);
  if(e.t==='bend'||e.t==='strain')play('bend',.41,190,.81);
  if(e.t==='release'&&soft)play('rise',.49,140,.68);
  if(e.t==='tear'||e.t==='stretch')play('fold',.71,146,e.t==='tear'?.76:1.15);
  if(e.t==='foam')play('foam',.70,480);
  if(e.t==='pop')play('pop',.86,72,1.24);
  if(e.t==='hiss')play('hiss',.75,421);
  if(e.t==='glass'){play('glass',.67,52,1.02);play('grain',.34,121,1.12)}
  if(e.t==='crust'){play('crust',.68,53,.79);if(!o.look.matte)play('wet',.39,94,.82);play('grain',.40,104,.81)}
  if(e.t==='grind')play('grain',.26,157,.93);
  if(e.t==='land')play('press',.77,60,.68);
  if(e.t==='press'){
   if(s.kind===2&&s.gas>.12)play('hiss',.68,408);
   if(e.goo>.009&&!dry)play('wet',.36,108,.86);
   else play('press',.29,72,.87);
   play('bag',.14,163,1.04);
  }
 }
 if(s.kind===2&&s.broken&&!s.sparkling){s.sparkling=true;play('foam',.25,490)}
 const rubbing=s.fs.some(f=>f.on)&&s.gooTouch>.018;
 if(rubbing&&s.kind===1&&s.speed>.18&&s.fs[0]){
  const f=s.fs[0];if(s.prevDx*f.vx<-.05)play('spark',.32,145);s.prevDx=f.vx;
 }
 motion(rubbing&&!dry?s.speed*(s.kind===1?.41:.88):0);
}
window.TrialSound={prepare,select,unlock,events,stop,motion,
 mute(v){mute=v;if(v)stop();else unlock()},
 pause(){pause=true;stop();if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{})},
 resume(){pause=false;wait=null},
 get muted(){return mute},get legacy(){return legacy},
 get stats(){return {mode:legacy?'media':'buffer',count:current?Object.values(current.clips).filter(Boolean).length:0,voices:voices.size,state:ctx&&ctx.state}}
};
})();
